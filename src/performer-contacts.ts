import { Object3D, Vector3 } from 'three';
import { carSurfaces } from './car-surfaces.ts';

type Point=[number,number,number];
export interface DoorContacts {
  hands:[Point,Point];
  feet:[Point,Point];
  bonnetFeet:[Point,Point];
  roofHands:[Point,Point];
  roofNormals:[Point,Point];
}
const cache=new WeakMap<Object3D,Map<number,DoorContacts>>();

/** Fit skinned shoe and palm undersides, once per actor/car/side. */
export function fitPerformerContacts(socket:Object3D,side:number,contacts:DoorContacts,
  soles:[Vector3[],Vector3[]],palms:[Vector3[],Vector3[]]):DoorContacts {
  const surfaces=carSurfaces(socket);
  const fit=(targets:[Point,Point],yaw:number,low:number,high:number,
    samples=soles,normals?:[Point,Point]):[Point,Point]=>targets.map((target,index)=>{
    let height=-Infinity;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const normal=normals?new Vector3(...normals[index]):new Vector3(0,1,0);
    const forward=new Vector3(0,0,1).addScaledVector(normal,-normal.z).normalize();
    const right=normal.clone().cross(forward).normalize();
    for(const sample of samples[index]) {
      const sole=normals?right.clone().multiplyScalar(sample.x).addScaledVector(normal,sample.y)
        .addScaledVector(forward,sample.z):sample;
      const dx=c*sole.x+s*sole.z,dz=-s*sole.x+c*sole.z;
      const hit=surfaces.highest(side*(target[0]+dx),target[2]+dz,low,high);
      if(hit)height=Math.max(height,hit.height-sole.y+.002);
    }
    return [target[0],Number.isFinite(height)?height:target[1],target[2]] as Point;
  }) as [Point,Point];
  return {...contacts,feet:fit(contacts.feet,-Math.PI/2,.24,.52),bonnetFeet:fit(contacts.bonnetFeet,0,.8,1.35),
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
  const hands=[-.2,.36].map(z=>{
    const p=surface(z,1,1.27,.88);
    // Palm centre lies inward from the wrist; place it on the sampled rail.
    return p?[p.x+.075,p.y+.045,z] as Point:[1.06,1.29,z] as Point;
  }) as [Point,Point];
  const feet=[-.14,.38].map(z=>{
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
