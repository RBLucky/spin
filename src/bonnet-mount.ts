import type { Object3D } from 'three';
import type { CharacterRig } from './character-rig.ts';
import { carSurfaces } from './car-surfaces.ts';

/** Coordinates in the friend's unmirrored local frame, in socket units, as in
 * DriverRig. The car's nose is +Z. */
export type Point=[number,number,number];
type XZ={x:number;z:number};
/** Panel height under a point, searching surfaces from `low` up. */
type Support=(x:number,z:number,low?:number)=>number|undefined;
export interface MountTarget { hips:Point; lf:Point; rf:Point; lh:Point; rh:Point }
/** lp/rp: 0 keeps a shoe flat and pointing ahead, 1 points its toes down and
 * back, as when kneeling on the bonnet or hanging from it. */
interface Key { at:number; hips:Point; yaw:number; lean:Point; lf:Point; rf:Point; lh:Point; rh:Point; plant:number; lp?:number; rp?:number }

/** Seconds from standing at the bumper to the crouch on the passenger wing. */
// Keys are authored over KEYED seconds and played PACE times slower, so every
// limb moves at a human speed on every car.
const KEYED=5.3,PACE=1.1;
export const MOUNT_SECONDS=KEYED*PACE;
// Ankle height above a planted sole, palm-centre height above a planted hand,
// the lowest a pelvis may sit above the panel beneath it, and the lowest
// surface counted as bumper when finding how far the nose stands out.
const ANKLE=.11,PALM=.055,SEAT=.42,BUMPER=.3;
// Fraction of a limb's length over which its reach eases into full extension.
const SOFT=.12;
const ease=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(t*6-15)+10);};
const mix=(a:Point,b:Point,t:number):Point=>a.map((v,i)=>v+(b[i]-v)*t) as Point;
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const forward=(yaw:number):XZ=>({x:Math.sin(yaw),z:Math.cos(yaw)});
const leftOf=(yaw:number):XZ=>({x:Math.cos(yaw),z:-Math.sin(yaw)});
/** A point beside (lateral, + is the body's left) and ahead of c for a body facing yaw. */
function body(c:XZ,yaw:number,lateral:number,ahead:number,y:number):Point {
  const f=forward(yaw),l=leftOf(yaw);
  return [c.x+l.x*lateral+f.x*ahead,y,c.z+l.z*lateral+f.z*ahead];
}

const supports=new WeakMap<Object3D,Support>();
/** Bonnet and wing height under a point in the friend's frame, or undefined off the car. */
export function bonnetSupport(socket:Object3D):Support {
  let support=supports.get(socket);
  if(!support) {
    const surfaces=carSurfaces(socket);
    support=(x,z,low=.7)=>surfaces.highest(-x,z,low,1.45)?.height;
    supports.set(socket,support);
  }
  return support;
}
/** Highest panel under a shoe from heel to toe. */
function under(support:Support,p:Point,yaw:number) {
  const f=forward(yaw);let h=-Infinity;
  for(const d of [-.1,0,.15]){const v=support(p[0]+f.x*d,p[2]+f.z*d);if(v!==undefined)h=Math.max(h,v);}
  return h>-Infinity?h:undefined;
}

/** The bonnet is about hip height, so it is climbed like a ledge: walk up to
 * the bumper in two steps, plant both hands, push up onto straight arms with
 * the legs hanging clear of the bumper, swing one knee and then the other onto
 * the bonnet, step each foot forward into a crouch, then turn round in short
 * crouched steps across to the wing crouch where the window route begins. The
 * knees only come over the edge once the hips are above it. */
function keys(support:Support,start:{x:number;y:number;z:number},yaw0:number,rest:{hip:number;ankle:number},target:MountTarget):Key[] {
  // Climb where they stand; the crouched steps carry them across to the wing.
  const face=Math.PI,xc=clamp(start.x,-.4,.4);
  let nose=2.6;
  for(let z=3.4;z>1.6;z-=.01)if(support(xc,z)!==undefined){nose=z;break;}
  // The bumper can stand proud of the bonnet's leading edge, most at the corners.
  let front=nose;
  for(let z=3.4;z>nose;z-=.01)if([-.18,0,.18].some(d=>support(xc+d,z,BUMPER)!==undefined)){front=z;break;}
  const proud=Math.max(0,front-nose);
  const top=(x:number,z:number)=>support(x,z)??support(xc,nose)??1;
  const g=start.y,stand=g+rest.hip-.045,ankle=g+rest.ankle,T=top(xc,nose-.15);
  const stoodOff=Math.max(.4,proud+.34);
  const S={x:start.x,z:start.z},E={x:xc,z:nose},B={x:xc,z:nose+stoodOff};
  const from=Math.PI+wrap(yaw0-Math.PI);
  // Relative to the bonnet's leading edge: positive ahead is over the bonnet.
  const edge=(lat:number,ahead:number,y:number)=>body(E,face,lat,ahead,y);
  const onTop=(c:XZ,yaw:number,lat:number,ahead:number):Point=>{
    const p=body(c,yaw,lat,ahead,0);p[1]=(under(support,p,yaw)??top(p[0],p[2]))+ANKLE;return p;
  };
  const palm=(lat:number,ahead:number):Point=>{const p=edge(lat,ahead,0);p[1]=top(p[0],p[2])+PALM;return p;};
  const crouch=(c:XZ,lift=.48):Point=>[c.x,top(c.x,c.z)+lift,c.z];
  // Hands loose beside the knees while crouch-walking on the bonnet.
  const free=(h:Point,yaw:number,s:number):Point=>body({x:h[0],z:h[2]},yaw,s*.28,.18,h[1]-.12);
  // Standing farther back for a proud bumper, plant the hands nearer the edge.
  const handAhead=Math.max(.12,.3-(stoodOff-.4)*.6);
  const lh=palm(.24,handAhead),rh=palm(-.24,handAhead);
  const lf0=body(S,from,.115,0,ankle),rf0=body(S,from,-.115,0,ankle);
  const lh0=body(S,from,.25,.04,stand-.03),rh0=body(S,from,-.25,.04,stand-.03);
  const lfB=body(B,face,.13,0,ankle),rfB=body(B,face,-.13,0,ankle);
  const h0:Point=[S.x,stand,S.z],hB=body(B,face,0,0,stand);
  const hM=mix(h0,hB,.55),yawM=from+(face-from)*.6;
  const lhM=body({x:hM[0],z:hM[2]},yawM,.25,.04,stand-.03),rhM=body({x:hM[0],z:hM[2]},yawM,-.25,.04,stand-.03);
  const reachUp=(p:Point,q:Point):Point=>{const m=mix(p,q,.5);m[1]+=.1;return m;};
  // Hanging feet stay in front of the bumper, but under the hips enough that
  // the hip never reaches full extension (where the knee solver snaps).
  const trail=-Math.max(.4,proud+.2);
  const lfKneel=edge(.12,-.22,T+.12),rfKneel=edge(-.12,-.22,T+.12);
  const rfDown=onTop(E,face,-.13,.32),lfDown=onTop(E,face,.13,.28);
  // Turn round over the outboard side in short steps, leading with the
  // outboard (right) foot, to the wide fore/aft wing stance of the route.
  const c5={x:xc,z:nose-.25},ct={x:target.hips[0],z:target.hips[2]};
  const along=(t:number):XZ=>({x:c5.x+(ct.x-c5.x)*t,z:c5.z+(ct.z-c5.z)*t});
  const h5=crouch(c5,.5),turns=[3*Math.PI/4,Math.PI/2,Math.PI/4];
  const centres=[.25,.5,.75].map(along),hips=centres.map(c=>crouch(c));
  const rf6=onTop(centres[0],turns[0],-.13,0),lf7=onTop(centres[1],turns[1],.13,0),rf8=onTop(centres[2],turns[2],-.13,0);
  const fr=(h:Point,yaw:number)=>({lh:free(h,yaw,1),rh:free(h,yaw,-1)});
  return [
    {at:0,hips:h0,yaw:from,lean:[0,.44,.02],lf:lf0,rf:rf0,lh:lh0,rh:rh0,plant:0},
    // Two walking steps up to the bumper, reaching for the bonnet on the second.
    {at:.45,hips:hM,yaw:yawM,lean:[0,.44,.05],lf:lfB,rf:rf0,lh:lhM,rh:rhM,plant:0},
    {at:.9,hips:hB,yaw:face,lean:[0,.44,.1],lf:lfB,rf:rfB,lh:reachUp(lhM,lh),rh:reachUp(rhM,rh),plant:.3},
    // Hands planted; dip to spring.
    {at:1.15,hips:body(B,face,0,-.04,stand-.1),yaw:face,lean:[0,.40,.30],lf:lfB,rf:rfB,lh,rh,plant:1},
    // Up onto straight arms, legs hanging clear of the bumper.
    {at:1.5,hips:edge(0,-.12,T+.28),yaw:face,lean:[0,.32,.30],lf:edge(.12,trail,T-.52),rf:edge(-.12,trail,T-.52),lh,rh,plant:1,lp:.6,rp:.6},
    // Hips over the edge first, legs still hanging in front.
    {at:1.75,hips:edge(-.02,.1,T+.44),yaw:face,lean:[0,.32,.30],lf:edge(.12,trail+.02,T-.32),rf:edge(-.12,trail+.04,T-.3),lh,rh,plant:1,lp:.6,rp:.6},
    // Right knee onto the bonnet, then the left.
    {at:2.05,hips:edge(-.03,.17,T+.52),yaw:face,lean:[0,.34,.28],lf:edge(.12,trail+.02,T-.34),rf:rfKneel,lh,rh,plant:1,lp:.6,rp:1},
    {at:2.4,hips:edge(0,.2,T+.52),yaw:face,lean:[0,.36,.26],lf:lfKneel,rf:rfKneel,lh,rh,plant:1,lp:1,rp:1},
    // Feet forward one at a time into a crouch.
    {at:2.75,hips:edge(-.02,.24,T+.55),yaw:face,lean:[0,.40,.2],lf:lfKneel,rf:rfDown,lh,rh,plant:1,lp:1,rp:0},
    {at:3.1,hips:h5,yaw:face,lean:[0,.42,.16],lf:lfDown,rf:rfDown,lh,rh,plant:.6},
    {at:3.4,hips:h5,yaw:face,lean:[0,.42,.14],lf:lfDown,rf:rfDown,...fr(h5,face),plant:0},
    // Each crouched step takes 0.4s so the knees and shoes move at a human pace.
    {at:3.8,hips:hips[0],yaw:turns[0],lean:[0,.43,.12],lf:lfDown,rf:rf6,...fr(hips[0],turns[0]),plant:0},
    {at:4.2,hips:hips[1],yaw:turns[1],lean:[0,.43,.12],lf:lf7,rf:rf6,...fr(hips[1],turns[1]),plant:0},
    {at:4.6,hips:hips[2],yaw:turns[2],lean:[0,.43,.12],lf:lf7,rf:rf8,...fr(hips[2],turns[2]),plant:0},
    {at:5.0,hips:mix(hips[2],target.hips,.6),yaw:.1,lean:[-.01,.36,.14],lf:target.lf,rf:rf8,
      lh:mix(free(hips[2],.1,1),target.lh,.5),rh:mix(free(hips[2],.1,-1),target.rh,.5),plant:.4},
    {at:KEYED,hips:target.hips,yaw:0,lean:[-.02,.32,.16],lf:target.lf,rf:target.rf,lh:target.lh,rh:target.rh,plant:1},
  ];
}

/** Pose the friend u seconds into the bonnet climb. start is where they stood
 * (y is the ground height), yaw0 the way they faced, target the route's crouch. */
export function poseBonnetMount(rig:CharacterRig,u:number,support:Support,
  start:{x:number;y:number;z:number},yaw0:number,target:MountTarget) {
  rig.reset();
  const rest={hip:rig.position('Pelvis').y,ankle:rig.position('LFoot').y};
  const k=keys(support,start,yaw0,rest,target);
  u/=PACE;
  const next=k.findIndex(q=>q.at>u),i=next<0?k.length-2:Math.max(0,next-1);
  const a=k[i],b=k[i+1],t=ease((u-a.at)/(b.at-a.at));
  const hips=mix(a.hips,b.hips,t),yaw=a.yaw+(b.yaw-a.yaw)*t,lean=mix(a.lean,b.lean,t);
  const plant=a.plant+(b.plant-a.plant)*t;
  const points=[(a.lp??0)+((b.lp??0)-(a.lp??0))*t,(a.rp??0)+((b.rp??0)-(a.rp??0))*t];
  // A stepping foot lifts in an arc and never sinks into the panel beneath it.
  const step=(p:Point,q:Point)=>{
    const out=mix(p,q,t),travel=Math.hypot(q[0]-p[0],q[2]-p[2]);
    if(travel>.03)out[1]+=Math.sin(Math.PI*t)*Math.min(.14,.05+travel*.25);
    const h=under(support,out,yaw);if(h!==undefined)out[1]=Math.max(out[1],h+ANKLE);
    return out;
  };
  const reach=(p:Point,q:Point)=>{
    const out=mix(p,q,t);
    if(Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])>.03)out[1]+=Math.sin(Math.PI*t)*.06;
    const h=support(out[0],out[2]);if(h!==undefined)out[1]=Math.max(out[1],h+PALM);
    return out;
  };
  const feet=[step(a.lf,b.lf),step(a.rf,b.rf)],hands=[reach(a.lh,b.lh),reach(a.rh,b.rh)];
  const seat=support(hips[0],hips[2]);if(seat!==undefined)hips[1]=Math.max(hips[1],seat+SEAT);
  const f=forward(yaw),l=leftOf(yaw);
  rig.moveHips(hips);rig.turn('Pelvis',[0,1,0],yaw);
  rig.torso(hips,[l.x*lean[0]+f.x*lean[2],lean[1],l.z*lean[0]+f.z*lean[2]],0);
  const head=rig.position('Head');
  // Watch the hands and feet on the bonnet.
  rig.aim('Head','MNose',[head.x+f.x*1.5,head.y-.4,head.z+f.z*1.5]);
  for(const [i,side] of ['L','R'].entries()) {
    const s=side==='L'?1:-1;
    // Arms and legs straighten fast pushing up and kneeling on; soften full reach.
    rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,hands[i],
      [hips[0]+l.x*s*.45-f.x*.15,hips[1]+.35,hips[2]+l.z*s*.45-f.z*.15],SOFT);
    rig.palm(side,[f.x,-.08,f.z],[0,-1,0],plant);
    // Knees bend forward and slightly down, onto the bonnet when kneeling.
    rig.limb(`${side}Thigh`,`${side}Calf`,`${side}Foot`,feet[i],
      [hips[0]+f.x*.68+l.x*s*.18,hips[1]-.1,hips[2]+f.z*.68+l.z*s*.18],SOFT);
    const p=points[i];
    rig.foot(side,[f.x*(1-p)-f.x*.3*p,-.015*(1-p)-p,f.z*(1-p)-f.z*.3*p]);
  }
  rig.finishPose();
}
