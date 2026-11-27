import { Object3D, Vector3 } from 'three';
import { carSurfaces } from './car-surfaces.ts';
import { carSideSurfaces } from './car-side-surfaces.ts';

type Point=[number,number,number];
export interface DoorContacts {
  hands:[Point,Point];
  feet:[Point,Point];
  bonnetFeet:[Point,Point];
  roofHands:[Point,Point];
  roofNormals:[Point,Point];
}
const cache=new WeakMap<Object3D,Map<number,DoorContacts>>();

/** A supported lean with enough leg extension to keep the knees outside the door. */
export function doorSupportHips(contacts?:DoorContacts):Point {
  const feet=contacts?.feet??[[1.04,.43,.38],[1.06,.43,-.14]];
  return [Math.max(feet[0][0],feet[1][0])+.38,Math.min(feet[0][1],feet[1][1])+.58,.08];
}

/** Low ledges need a more upright chest; high trim needs the lower rail within reach. */
export function doorSupportLean(contacts?:DoorContacts):Point {
  const height=Math.min(...(contacts?.feet??[[1.04,.43,.38],[1.06,.43,-.14]]).map(p=>p[1]));
  return [-.4,.32+Math.min(.04,Math.max(0,.5-height)*.4),0];
}

/** Fit skinned shoe and palm undersides, once per actor/car/side. */
export function fitPerformerContacts(socket:Object3D,side:number,contacts:DoorContacts,
  soles:[Vector3[],Vector3[]],palms:[Vector3[],Vector3[]],doorPalms:[Vector3[],Vector3[]],
  shoeTriangles:[Vector3[],Vector3[]]=[[],[]]):DoorContacts {
  const surfaces=carSurfaces(socket),shell=carSideSurfaces(socket,side);
  const fit=(targets:[Point,Point],yaw:number,low:number,high:number,
    samples=soles,normals?:[Point,Point],maxInset=0,
    extraSamples:[Vector3[],Vector3[]]=[[],[]]):[Point,Point]=>targets.map((target,index)=>{
    const clearance=[...samples[index],...extraSamples[index]];
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const normal=normals?new Vector3(...normals[index]):new Vector3(0,1,0);
    const forward=new Vector3(0,0,1).addScaledVector(normal,-normal.z).normalize();
    const right=normal.clone().cross(forward).normalize();
    // Move bonnet shoes inward until the whole shoe clears steep wing surfaces
    // and several sole samples remain close to real upward-facing support.
    for(let inset=0;inset<=maxInset+1e-6;inset+=.005) {
      let height=-Infinity;
      const support:{y:number;height:number}[]=[];
      for(const [i,sample] of clearance.entries()) {
        const sole=normals?right.clone().multiplyScalar(sample.x).addScaledVector(normal,sample.y)
          .addScaledVector(forward,sample.z):sample;
        const dx=c*sole.x+s*sole.z,dz=-s*sole.x+c*sole.z;
        const hit=surfaces.highest(side*(target[0]-inset+dx),target[2]+dz,low,high);
        if(hit) {
          height=Math.max(height,hit.height-sole.y+.002);
          if(i<samples[index].length)support.push({y:sole.y,height:hit.height});
        }
      }
      if(support.filter(p=>height+p.y-p.height<.015).length<(maxInset?3:1))continue;
      if(maxInset && target[0]>=.6 && !clearance.every(p=>{
        const outer=shell.outermost(height+p.y,target[2]+p.z);
        return outer===undefined || target[0]-inset+p.x-outer>=.0005;
      }))continue;
      return [target[0]-inset,height,target[2]] as Point;
    }
    return [...target] as Point;
  }) as [Point,Point];
  const feet=contacts.feet.map((target,index)=>{
    // A sole can sit above a ledge while the upper shoe cuts through its trim.
    // Search complete shoes, retaining real upward support on the chosen band.
    for(const [low,high] of [[.24,.52],[.6,.9]])for(const dz of [0,.04,-.04,.08,-.08,.12,-.12]) {
      const z=target[2]+dz,points=soles[index].map(p=>new Vector3(-p.z,p.y,z+p.x));
      const triangles=shoeTriangles[index].map(p=>new Vector3(-p.z,p.y,z+p.x));
      for(let x=target[0]-.04;x<=target[0]+.35;x+=.00025) {
        let height=-Infinity;
        const supported:{y:number;height:number}[]=[];
        for(const p of points) {
          const hit=surfaces.highest(side*(x+p.x),p.z,low,high);
          if(hit){height=Math.max(height,hit.height-p.y);supported.push({y:p.y,height:hit.height});}
        }
        if(supported.length<3)continue;
        for(const p of triangles) {
          const hit=surfaces.highest(side*(x+p.x),p.z,low,high);
          if(hit)height=Math.max(height,hit.height-p.y);
        }
        for(const lift of [.001,.003,.005,.007]) {
          const y=height+lift;
          if(supported.filter(p=>y+p.y-p.height<.015).length<3)continue;
          if([...points,...triangles].every(p=>{
            const outer=shell.outermost(y+p.y,p.z);
            return outer===undefined || x+p.x-outer>=.0005;
          }))return [x,y,z] as Point;
        }
      }
    }
    return [...target] as Point;
  }) as [Point,Point];
  const hands=fit(contacts.hands,0,1,1.35,doorPalms);
  // A quarter-window above the leading rail can block the approaching forearm.
  // Keep the wrist on the rail, behind that obstruction, then refit palm height.
  const [x,y,z]=hands[0];
  if([.03,.06,.09].some(dy=>[0,.04,.08].some(dz=>{
    const outer=shell.outermost(y+dy,z+dz);
    return outer!==undefined && outer>x+.03;
  })))hands[0]=fit([[x,y,z-.16],hands[1]],0,1,1.35,doorPalms)[0];
  // The thumb can meet the rounded outer rail where an upward ray misses it.
  // Search small outboard offsets while retaining a supported palm underside.
  for(const index of [0,1]) {
    const target=hands[index];
    let found=false;
    for(let dx=0;dx<=.04 && !found;dx+=.002) {
      const targets=hands.map((p,i)=>i===index?[target[0]+dx,target[1],target[2]]:p) as [Point,Point];
      const fitted=fit(targets,0,1,1.35,doorPalms)[index];
      for(const dy of [0,.002,.004,.006,.008,.01]) {
        if(!doorPalms[index].every(p=>{
          const outer=shell.outermost(fitted[1]+dy+p.y,fitted[2]+p.z);
          return outer===undefined || fitted[0]+p.x-outer>=.0005;
        }))continue;
        hands[index]=[fitted[0],fitted[1]+dy,fitted[2]];found=true;break;
      }
    }
  }
  return {...contacts,hands,
    feet,bonnetFeet:fit(contacts.bonnetFeet,0,.8,1.35,soles,undefined,.12,shoeTriangles),
    roofHands:fit(contacts.roofHands,0,1.4,1.95,palms,contacts.roofNormals)};
}

/** Sample each car once in its socket frame. Passenger contacts use the actual
 * opposite door, then reflect back into the solver's positive-X working frame. */
export function doorContacts(socket:Object3D,side=1):DoorContacts {
  let sides=cache.get(socket);
  if(!sides){sides=new Map();cache.set(socket,sides);}
  const saved=sides.get(side);
  if(saved)return saved;
  const surfaces=carSurfaces(socket);
  function surface(z:number,low:number,high:number,preferredX:number,range:[number,number]=[.76,1.06]) {
    let best:Vector3|undefined,score=-Infinity;
    for(let x=range[0];x<=range[1]+1e-6;x+=.01) {
      const hit=surfaces.highest(side*x,z,low,high);
      if(!hit)continue;
      const candidate=hit.height-Math.abs(x-preferredX)*.4;
      if(candidate>score){best=new Vector3(x,hit.height,z);score=candidate;}
    }
    return best;
  }
  const hands=[.24,-.2].map(z=>{
    const p=surface(z,1,1.27,.88);
    // Palm centre lies inward from the wrist; place it on the sampled rail.
    return p?[p.x+.075,p.y+.045,z] as Point:[1.06,1.29,z] as Point;
  }) as [Point,Point];
  const feet=[.38,-.14].map(z=>{
    const p=surface(z,.24,.52,.96);
    // Ankle is above and outboard of the planted forefoot.
    return p?[p.x+.12,p.y+.105,z] as Point:[1.04,.43,z] as Point;
  }) as [Point,Point];
  const bonnetFeet=[[.90,1.40],[.37,1.97]].map(([x,z])=>{
    const p=surface(z+.07,.8,1.35,x,[x,x]);
    return [x,p?p.y+.11:1.22,z] as Point;
  }) as [Point,Point];
  const roofNormals:[Point,Point]=[[0,1,0],[0,1,0]];
  // Inverted shoulders retain their left/right order; keep both palms inboard.
  const roofHands=[.55,.15].map((x,index)=>{
    const z=-.12,hit=surfaces.highest(side*x,z+.075,1.4,1.95);
    if(hit) {
      roofNormals[index]=[side*hit.normal.x,hit.normal.y,hit.normal.z];
      return [x,hit.height+.035,z] as Point;
    }
    return [x,1.775,z] as Point;
  }) as [Point,Point];
  const result={hands,feet,bonnetFeet,roofHands,roofNormals};sides.set(side,result);return result;
}
