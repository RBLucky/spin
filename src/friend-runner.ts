import type { CarState } from './physics.ts';
import { groundedShow, runnerWindow, BONNET_HOLD } from './crew-special.ts';
import { pointClearance } from './collision.ts';
import { cookRun } from './run-failure.ts';
import { piratesRoute } from './crew-routes.ts';
import { gaitCycle } from './gait.ts';

export { groundedShow, runnerWindow };
/** World metres and seconds. The friend's socket is scaled by .8 and mirrored
 * across the car, so socket +X is the car's passenger side (car-local -X). */
// Speeds suit this performer's leg length: about 2 steps/s walking and
// 3 steps/s running (see gait.ts), not a sprint after a drifting car. A startled
// dodge is quicker to react and briefly faster, as a person jumping clear is.
export const RUNNER = {
  scale:.8, radius:.4, jog:2.6, run:2.9, dodge:3.6,
  accel:3, dodgeAccel:6, brake:4.5, turn:5, dodgeTurn:9,
  horizon:1.6, margin:1.1,
  // Car speed the friend can jump in beside as the door rolls past, door reach,
  // and the gap they keep from a car moving faster than that.
  board:4, reach:.6, standoff:2.4,
  // A route goal farther than recall means the car has left: they head for it.
  recall:9,
  // Heading for a moving car they aim up to lead seconds ahead of the door. A fit
  // person sprints at sprint (m/s), falls in alongside within alongside metres,
  // and hops in through the window once within hop of the door and keeping its
  // pace to within match. grab is the reach used to judge how hard the car first
  // meets them; a car spinning faster than grabYaw is too wild to run beside.
  lead:2, sprint:5.5, sprintAccel:5, alongside:3, hop:.7, match:1.5, grab:1.2, grabYaw:3,
  // Fastest the body may come at them, relative to their own pace (m/s), before
  // it is a hit; they flinch clear if it would reach them within flinch seconds.
  catchClosing:4, flinch:.4,
  // A door faster than they can sprint: they read its track up to foresee seconds
  // ahead, wait on it, and break into a sprint early seconds before the ideal
  // start, aiming look metres along it, so it draws level at no more than
  // catchRel (m/s) faster than them. Touching the body slower than brush,
  // relative to their own pace, is a nudge, not a hit.
  foresee:5, early:.2, look:3, catchRel:6, brush:2.5,
} as const;
/** Smoke & Mirrors: dance in front of the car from arrival until the smoke covers it. */
export const FINALE_DANCE = { from:4.9, to:7.15 } as const;
type P = {x:number;z:number};
type Pose = {x:number;z:number;yaw:number};
type Runner = CarState['special']['foot'];
// Car-local: where the friend steps off the sill, and where they climb back in.
const DOOR: P = {x:-1.45,z:.06}, KERB: P = {x:-1.65,z:.06};
// Finale: in front of the passenger-side headlight, and the front of the door.
const STAGE: P = {x:-1.15,z:3.2}, FINALE_KERB: P = {x:-1.65,z:.3};
function world(s: Pose, p: P): P {
  const c=Math.cos(s.yaw),n=Math.sin(s.yaw);
  return {x:s.x+c*p.x+n*p.z,z:s.z-n*p.x+c*p.z};
}
function route(index: number, t: number): P {
  const k=RUNNER.scale;
  if(index===2){const p=piratesRoute(t).point;return {x:-p.x*k,z:p.z*k};}
  if(index===4)return STAGE;
  return {x:-2.5*k,z:Math.sin((t-3)*1.6)*1.1*k};
}
const wrap = (a: number) => Math.atan2(Math.sin(a),Math.cos(a));
const clamp = (v: number, a: number, b: number) => Math.max(a,Math.min(b,v));

/** First swept fraction at which the car body comes within reach of the runner, or -1. */
function sweepHit(s: CarState, previous: Pose, x: number, z: number, reach=0) {
  const yaw=wrap(s.yaw-previous.yaw);
  const steps=Math.max(1,Math.ceil((Math.hypot(s.x-previous.x,s.z-previous.z)+Math.abs(yaw)*3)/.1));
  for(let i=0;i<=steps;i++) {
    const t=i/steps;
    const pose={x:previous.x+(s.x-previous.x)*t,z:previous.z+(s.z-previous.z)*t,yaw:previous.yaw+yaw*t};
    if(pointClearance(pose,s.footprint,x,z,RUNNER.radius)<=reach)return Math.max(0,(i-1)/steps);
  }
  return -1;
}
/** How fast the nearest point of the car body is coming at (x,z), in m/s,
 * including the swing of a turning or spinning car. Negative means receding. */
export function closingSpeed(pose: Pose, vx: number, vz: number, yawRate: number, footprint: CarState['footprint'], x: number, z: number, rvx=0, rvz=0) {
  const c=Math.cos(pose.yaw),n=Math.sin(pose.yaw),dx=x-pose.x,dz=z-pose.z;
  const lx=clamp(dx*c-dz*n,-footprint.halfWidth,footprint.halfWidth);
  const lz=clamp(dx*n+dz*c,-footprint.halfLength,footprint.halfLength);
  const rx=c*lx+n*lz,rz=-n*lx+c*lz;
  // Relative to the runner's own velocity (rvx,rvz) when they are moving too.
  const px=vx+yawRate*rz-rvx,pz=vz-yawRate*rx-rvz;
  const ux=dx-rx,uz=dz-rz,length=Math.hypot(ux,uz);
  // Already inside the body: any motion at all is a hit.
  if(length<1e-6)return Math.hypot(px,pz);
  return (px*ux+pz*uz)/length;
}
/** Closest approach of the car body over the next horizon, holding its current
 * velocity and turn rate. This is what a bystander can read from the car. */
export function runnerThreat(s: CarState, x: number, z: number) {
  const h=.1;
  let px=s.x,pz=s.z,yaw=s.yaw,vx=s.vx,vz=s.vz;
  let best={clearance:Infinity,x:px,z:pz,vx,vz},contact=NaN,hitIn=Infinity;
  for(let i=0;i*h<=RUNNER.horizon+1e-9;i++) {
    const clearance=pointClearance({x:px,z:pz,yaw},s.footprint,x,z,RUNNER.radius);
    // Seconds until the body would first touch them.
    if(hitIn===Infinity&&clearance<=0)hitIn=i*h;
    // How hard the car is coming at them the moment it first gets within reach.
    if(Number.isNaN(contact)&&clearance<=RUNNER.grab)
      contact=closingSpeed({x:px,z:pz,yaw},vx,vz,s.yawRate,s.footprint,x,z);
    if(clearance<best.clearance)best={clearance,x:px,z:pz,vx,vz};
    const d=s.yawRate*h,c=Math.cos(d),n=Math.sin(d);
    [vx,vz]=[vx*c+vz*n,-vx*n+vz*c];
    px+=vx*h;pz+=vz*h;yaw+=d;
  }
  return {...best,contact:Number.isNaN(contact)?Infinity:contact,hitIn};
}
/** Jump sideways out of the car's line, not along it. */
function escape(f: Runner, threat: ReturnType<typeof runnerThreat>): P {
  let dx=f.x-threat.x,dz=f.z-threat.z;
  const v=Math.hypot(threat.vx,threat.vz);
  if(v>1) {
    const ux=threat.vx/v,uz=threat.vz/v,along=dx*ux+dz*uz;
    dx-=along*ux;dz-=along*uz;
    if(Math.hypot(dx,dz)<.05){dx=uz;dz=-ux;}
  }
  const length=Math.hypot(dx,dz)||1;
  return {x:dx/length,z:dz/length};
}
function advance(f: Runner, ux: number, uz: number, travel: number) {
  f.x+=ux*travel;f.z+=uz*travel;
  f.phase+=travel/RUNNER.scale/gaitCycle(f.speed/RUNNER.scale);
}
/** Move along a unit direction, turning at a limited rate. Walkers slow to
 * turn rather than moonwalking; a startled dodge side-steps away at once. */
function steer(f: Runner, ux: number, uz: number, top: number, accel: number, turnRate: number, dt: number, sidestep: boolean, limit=Infinity) {
  const turn=wrap(Math.atan2(ux,uz)-f.yaw);
  const want=top*Math.max(sidestep?.45:0,Math.cos(turn));
  f.speed=f.speed<want?Math.min(want,f.speed+accel*dt):Math.max(want,f.speed-RUNNER.brake*dt);
  f.yaw=wrap(f.yaw+clamp(turn,-turnRate*dt,turnRate*dt));
  advance(f,ux,uz,Math.min(limit,f.speed*dt));
}
/** Slow to a stop along the current heading. */
function coast(f: Runner, dt: number) {
  f.speed=Math.max(0,f.speed-RUNNER.brake*dt);
  advance(f,Math.sin(f.yaw),Math.cos(f.yaw),f.speed*dt);
}
/** Whether segment a→b passes through the interior of a car-local box. */
function crosses(a: P, b: P, hw: number, hl: number) {
  let t0=0,t1=1;
  const dx=b.x-a.x,dz=b.z-a.z;
  for(const [p,q] of [[-dx,a.x+hw],[dx,hw-a.x],[-dz,a.z+hl],[dz,hl-a.z]]) {
    if(Math.abs(p)<1e-12){if(q<=0)return false;continue;}
    const r=q/p;
    if(p<0){if(r>t1)return false;if(r>t0)t0=r;}
    else{if(r<t0)return false;if(r<t1)t1=r;}
  }
  return t1-t0>1e-6;
}
/** Next waypoint on the shortest walk to the goal around the car's corners,
 * so a friend on the far side walks round instead of into the body. */
function detour(s: CarState, f: P, goal: P): P {
  const c=Math.cos(s.yaw),n=Math.sin(s.yaw);
  const local=(p: P): P=>({x:(p.x-s.x)*c-(p.z-s.z)*n,z:(p.x-s.x)*n+(p.z-s.z)*c});
  const hw=s.footprint.halfWidth+RUNNER.radius,hl=s.footprint.halfLength+RUNNER.radius;
  const a=local(f),b=local(goal);
  if((Math.abs(b.x)<hw&&Math.abs(b.z)<hl)||!crosses(a,b,hw,hl))return goal;
  const pad=.35,d=(p: P,q: P)=>Math.hypot(q.x-p.x,q.z-p.z),clear=(p: P,q: P)=>!crosses(p,q,hw,hl);
  const corners=[-1,1].flatMap(x=>[-1,1].map(z=>({x:x*(hw+pad),z:z*(hl+pad)})));
  // Go round behind a moving car rather than across its bonnet's path.
  const fwd=s.vx*n+s.vz*c,toll=(k: P)=>fwd>.5&&k.z>0||fwd<-.5&&k.z<0?4:0;
  let best=Infinity,next: P|null=null;
  for(const k1 of corners) {
    // A corner already reached is passed; head for the next one.
    if(d(a,k1)<.15||!clear(a,k1))continue;
    let cost=clear(k1,b)?d(a,k1)+toll(k1)+d(k1,b):Infinity;
    for(const k2 of corners)if(k2!==k1&&clear(k1,k2)&&clear(k2,b))
      cost=Math.min(cost,d(a,k1)+toll(k1)+d(k1,k2)+toll(k2)+d(k2,b));
    if(cost<best){best=cost;next=k1;}
  }
  return next?world(s,next):goal;
}
/** The runner steps around the car; they never walk through the body. */
function pushOut(s: CarState, f: Runner) {
  const c=Math.cos(s.yaw),n=Math.sin(s.yaw),dx=f.x-s.x,dz=f.z-s.z;
  let lx=dx*c-dz*n,lz=dx*n+dz*c;
  const hw=s.footprint.halfWidth+RUNNER.radius+.01,hl=s.footprint.halfLength+RUNNER.radius+.01;
  const ox=hw-Math.abs(lx),oz=hl-Math.abs(lz);
  if(ox<=0||oz<=0)return;
  if(ox<oz)lx=(lx<0||lx===0?-1:1)*hw; else lz=(lz<0?-1:1)*hl;
  f.x=s.x+lx*c+lz*n;f.z=s.z-lx*n+lz*c;
}

/** Seconds to ease into, or out of, a dance on the spot. */
const GROOVE=.4;
/** World position and velocity of a car-local point (the kerb by the passenger
 * door by default), including the swing of a turning or spinning car. */
export function doorMotion(s: CarState, local: P = KERB) {
  const at=world(s,local),rx=at.x-s.x,rz=at.z-s.z;
  const vx=s.vx+s.yawRate*rz,vz=s.vz-s.yawRate*rx;
  return {x:at.x,z:at.z,vx,vz,speed:Math.hypot(vx,vz)};
}
type Door = ReturnType<typeof doorMotion>;
/** Fastest a door can be moving for a person to run alongside it and hop in. */
export const DOOR_LIMIT = RUNNER.sprint+RUNNER.catchRel;
const velocity = (f: Runner): P => ({x:Math.sin(f.yaw)*f.speed,z:Math.cos(f.yaw)*f.speed});
/** Run for the passenger door of a moving car: sprint to intercept where it is
 * going, then fall in alongside it and match its pace, the way a person catches
 * a rolling car. Human speed, acceleration and turning; never through the body. */
function pursue(s: CarState, f: Runner, door: Door, dt: number) {
  const d=Math.hypot(door.x-f.x,door.z-f.z);
  // Too fast to chase: meet it on its track instead of turning back toward it.
  if(door.speed>RUNNER.sprint){meet(s,f,door,dt);return;}
  if(d>RUNNER.alongside) {
    const lead=Math.min(RUNNER.lead,d/RUNNER.sprint);
    const via=detour(s,f,{x:door.x+door.vx*lead,z:door.z+door.vz*lead});
    const dx=via.x-f.x,dz=via.z-f.z,leg=Math.hypot(dx,dz)||1;
    steer(f,dx/leg,dz/leg,RUNNER.sprint,RUNNER.sprintAccel,RUNNER.turn,dt,false);
    return;
  }
  // Alongside: close on the door first, then match as much of its pace as a
  // sprint allows, so a door faster than them still comes level within reach.
  const via=detour(s,f,door),ux=via.x-f.x,uz=via.z-f.z,ul=Math.hypot(ux,uz)||1;
  const close=Math.min(RUNNER.sprint,2*d),cx=ux/ul*close,cz=uz/ul*close;
  // Largest k in [0,1] with |close + k·door velocity| within a sprint.
  const qa=door.vx*door.vx+door.vz*door.vz,qb=2*(cx*door.vx+cz*door.vz);
  const qc=cx*cx+cz*cz-RUNNER.sprint*RUNNER.sprint;
  const k=qa<1e-9?0:clamp((-qb+Math.sqrt(Math.max(0,qb*qb-4*qa*qc)))/(2*qa),0,1);
  const wx=cx+door.vx*k,wz=cz+door.vz*k;
  const v=velocity(f);
  let ax=wx-v.x,az=wz-v.z;
  const al=Math.hypot(ax,az),max=RUNNER.sprintAccel*dt;
  if(al>max){ax*=max/al;az*=max/al;}
  const nx=v.x+ax,nz=v.z+az,want=Math.hypot(nx,nz);
  if(want>.05)f.yaw=wrap(f.yaw+clamp(wrap(Math.atan2(nx,nz)-f.yaw),-RUNNER.dodgeTurn*dt,RUNNER.dodgeTurn*dt));
  // Run where they face: a sharp change of direction slows them first.
  f.speed=want>.05?want*Math.max(0,Math.cos(wrap(Math.atan2(nx,nz)-f.yaw))):want;
  advance(f,Math.sin(f.yaw),Math.cos(f.yaw),f.speed*dt);
}
/** At the door and keeping pace with it closely enough to hop in through the window. */
function canHop(f: Runner, door: Door) {
  const v=velocity(f);
  // At full sprint beside a faster door they grab the window frame as it draws level.
  const tolerance=clamp(door.speed-RUNNER.sprint+RUNNER.match,RUNNER.match,RUNNER.catchRel);
  return Math.hypot(door.x-f.x,door.z-f.z)<RUNNER.hop&&Math.hypot(door.vx-v.x,door.vz-v.z)<tolerance;
}
type Track = {tau:number;x:number;z:number};
/** Where the passenger door will travel over the next few seconds, holding the
 * car's current speed and turn: the track a person waits beside to board. */
function doorTrack(s: CarState): Track[] {
  const h=.05,track: Track[]=[];
  let px=s.x,pz=s.z,yaw=s.yaw,vx=s.vx,vz=s.vz;
  for(let i=0;i*h<=RUNNER.foresee+1e-9;i++) {
    const d=world({x:px,z:pz,yaw},KERB);
    track.push({tau:i*h,x:d.x,z:d.z});
    const a=s.yawRate*h,c=Math.cos(a),n=Math.sin(a);
    [vx,vz]=[vx*c+vz*n,-vx*n+vz*c];px+=vx*h;pz+=vz*h;yaw+=a;
  }
  return track;
}
/** A door faster than they can sprint, as in a doughnut: go to the soonest spot
 * on its track they can reach, dance while the car comes round, then sprint
 * along the track in time for the door to draw level, the way a person boards
 * a moving tram. They follow the track, so a curving door still passes within reach. */
function meet(s: CarState, f: Runner, door: Door, dt: number) {
  const track=doorTrack(s),run=RUNNER.sprint,a=RUNNER.sprintAccel;
  // Start so they are near full pace as the door draws level.
  const start=run/a-run*run/(2*a)/door.speed+RUNNER.early;
  const away=(q: P)=>Math.hypot(q.x-f.x,q.z-f.z);
  const sprinting=f.speed>2;
  const pass=track.findIndex(q=>away(q)<(sprinting?2*RUNNER.hop:RUNNER.hop));
  if(pass>=0&&track[pass].tau<=(sprinting?start+1:start)) {
    // Run along the track ahead of them so the door comes up right beside them.
    let j=pass,len=0;
    while(j+1<track.length&&len<RUNNER.look){len+=Math.hypot(track[j+1].x-track[j].x,track[j+1].z-track[j].z);j++;}
    const dx=track[j].x-f.x,dz=track[j].z-f.z,l=Math.hypot(dx,dz)||1;
    steer(f,dx/l,dz/l,run,a,RUNNER.dodgeTurn,dt,false);
    return;
  }
  const spot=track.find(q=>q.tau>=start+.3&&away(q)<=run*.8*(q.tau-start-.3));
  if(!spot){coast(f,dt);return;}
  const via=detour(s,f,spot),dx=via.x-f.x,dz=via.z-f.z,leg=Math.hypot(dx,dz);
  const distance=leg+Math.hypot(spot.x-via.x,spot.z-via.z);
  if(leg>.08)steer(f,dx/leg,dz/leg,Math.min(run,Math.sqrt(2*RUNNER.brake*Math.max(0,distance-.04))),
    a,RUNNER.turn,dt,false,distance);
  else coast(f,dt);
}
/** A gentle front encounter can become a bonnet climb instead of a bumper trap.
 * Check the full relative velocity as well as closing speed, so a fast impact
 * or a side/tail encounter never becomes a pickup. */
function canMountBonnet(s: CarState, f: Runner) {
  const c=Math.cos(s.yaw),n=Math.sin(s.yaw),dx=f.x-s.x,dz=f.z-s.z;
  const x=dx*c-dz*n,z=dx*n+dz*c,front=s.footprint.halfLength;
  if(Math.abs(x)>s.footprint.halfWidth || z<front+RUNNER.radius-.1
    || z>front+RUNNER.radius+.3 || Math.abs(s.yawRate)>RUNNER.grabYaw)return false;
  const v=velocity(f),nose=doorMotion(s,{x,z:front});
  return Math.hypot(nose.vx-v.x,nose.vz-v.z)<RUNNER.catchRel
    && closingSpeed(s,s.vx,s.vz,s.yawRate,s.footprint,f.x,f.z,v.x,v.z)<=RUNNER.brush;
}

/** The friend on foot during a grounded show. They step off on cue whatever the
 * car is doing, walk the show route, then head home for the climb-in. Heading
 * home to a car on the move, they sprint for the passenger door, fall in
 * alongside it and hop in through the window once they are keeping pace, so the
 * car never has to slow for them unless it is too fast for anyone to run beside.
 * Whenever they have to stand still they dance for the crowd. A bumper or tail
 * coming at them hard is dodged; any contact cooks the run.
 * Call after the car has moved this step. */
export function stepSpecialRunner(s: CarState, dt: number, previous: Pose) {
  if(s.failure.active||!Number.isFinite(dt)||dt<=0)return;
  const p=s.special,f=p.foot;
  const off={active:false,exposed:false,hold:false,dancing:false,aboard:false,bonnet:false,climb:0,groove:0,speed:0};
  if(!p.active||!groundedShow(p.index)){Object.assign(f,off,{home:false});return;}
  const w=runnerWindow(p.index),t=p.elapsed;
  if(f.show!==p.started)Object.assign(f,off,{show:p.started,home:false,phase:0,yaw:s.yaw-Math.PI/2});
  const carSpeed=Math.hypot(s.vx,s.vz);
  const slow=carSpeed<RUNNER.board&&Math.abs(s.yawRate)<1;
  // On the sill until the cue to step off; the car never has to ease off for it.
  if(t<=w.leave){const d=world(s,DOOR);f.x=d.x;f.z=d.z;f.active=f.hold=false;return;}
  // Keep the bonnet flag until the show ends so the window climb plays out.
  if(t>=w.attachAt){Object.assign(f,off,{bonnet:f.bonnet,climb:f.climb});return;}
  if(!f.active) {
    // Hop off along the car's heading, keeping only the speed a person can run off.
    if(carSpeed>.3)f.yaw=Math.atan2(s.vx,s.vz);
    f.speed=Math.min(RUNNER.run,carSpeed);
  }
  f.active=true;
  if(f.exposed) {
    const hit=sweepHit(s,previous,f.x,f.z);
    const v=velocity(f);
    // Brushing the car while keeping pace with it to hop in is a nudge, not a hit.
    const nudge=hit>=0&&p.index!==4&&f.home
      &&closingSpeed(previous,s.vx,s.vz,s.yawRate,s.footprint,f.x,f.z,v.x,v.z)<=RUNNER.brush;
    if(hit>=0&&!nudge) {
      const yaw=wrap(s.yaw-previous.yaw);
      s.x=previous.x+(s.x-previous.x)*hit;s.z=previous.z+(s.z-previous.z)*hit;s.yaw=previous.yaw+yaw*hit;
      cookRun(s,'friend');f.hold=false;f.speed=0;
      return;
    }
  }
  if(t>w.returnAt) {
    // Boarded: they hold on at the door and ride with the car as they climb in.
    const c=Math.cos(previous.yaw),n=Math.sin(previous.yaw),dx=f.x-previous.x,dz=f.z-previous.z;
    const held=world(s,{x:dx*c-dz*n,z:dx*n+dz*c});
    f.x=held.x;f.z=held.z;f.yaw=wrap(f.yaw+wrap(s.yaw-previous.yaw));
    f.speed=Math.max(0,f.speed-RUNNER.brake*dt);f.exposed=f.hold=f.dancing=false;
    f.groove=Math.max(0,f.groove-dt/GROOVE);
    if(f.bonnet)f.climb=Math.min(BONNET_HOLD,f.climb+dt);
    return;
  }
  const pickup=t>=w.returnAt-.5&&t<=w.returnAt;
  const door=doorMotion(s,p.index===4?FINALE_KERB:KERB),kerb={x:door.x,z:door.z};
  const away=(q: P)=>Math.hypot(q.x-f.x,q.z-f.z);
  // Turn for home in time for the climb-in, cutting the route short if needed.
  // A car that has driven off beyond the route sends them home straight away.
  if(!f.home&&t>=w.land&&(p.index===4?t>=FINALE_DANCE.to
    :t>=w.returnAt-.8-Math.min(away(kerb),RUNNER.recall)/RUNNER.jog*1.25
      ||away(world(s,route(p.index,t)))>RUNNER.recall))f.home=true;
  f.dancing=false;
  const boarding=p.index!==4&&f.home&&t>=w.land;
  const moving=carSpeed>.3||Math.abs(s.yawRate)>.3;
  // A door a person can run alongside: not too fast, not spinning too hard.
  const catchable=boarding&&moving&&door.speed<=DOOR_LIMIT&&Math.abs(s.yawRate)<=RUNNER.grabYaw;
  let goal=f.home?kerb:world(s,route(p.index,t));
  if(carSpeed>.3) {
    // Walk to where the target will be, not where it is.
    const lead=Math.min(f.home?RUNNER.lead:1,away(goal)/RUNNER.jog);
    goal={x:goal.x+s.vx*lead,z:goal.z+s.vz*lead};
  }
  const onFoot=t>=w.land-.3;
  const threat=onFoot&&(carSpeed>RUNNER.board||Math.abs(s.yawRate)>1)?runnerThreat(s,f.x,f.z):null;
  // Judge the nearest part of the body relative to their own pace, so running
  // beside the door isn't mistaken for being run down.
  const v=velocity(f),gapNow=pointClearance(s,s.footprint,f.x,f.z,RUNNER.radius);
  // Running toward the car never counts against it; running away from it (keeping
  // pace beside the door) eases how hard it is really coming at them.
  const closingNow=Math.min(closingSpeed(s,s.vx,s.vz,s.yawRate,s.footprint,f.x,f.z),
    closingSpeed(s,s.vx,s.vz,s.yawRate,s.footprint,f.x,f.z,v.x,v.z));
  // Heading for the door they still dodge a car driving straight at them that
  // will reach them faster than anyone could catch hold of it. A turning car
  // (a doughnut) is boarded along the door's track instead.
  const struck=onFoot&&(closingNow>RUNNER.catchClosing&&gapNow<closingNow*RUNNER.flinch
    ||threat!==null&&threat.clearance<RUNNER.margin
      &&(!catchable||threat.hitIn<Infinity&&threat.contact>RUNNER.catchRel&&Math.abs(s.yawRate)<1));
  if(struck) {
    const out=escape(f,threat??runnerThreat(s,f.x,f.z));
    steer(f,out.x,out.z,RUNNER.dodge,RUNNER.dodgeAccel,RUNNER.dodgeTurn,dt,true);
  } else if(onFoot&&catchable) pursue(s,f,door,dt);
  else if(onFoot) {
    const via=detour(s,f,goal);
    const dx=via.x-f.x,dz=via.z-f.z,leg=Math.hypot(dx,dz);
    const distance=leg+Math.hypot(goal.x-via.x,goal.z-via.z);
    let top=(p.index===2&&!f.home)||p.index===4?RUNNER.run:RUNNER.jog;
    if(!slow&&leg>.08) {
      // Never walk into the space of a car too fast to run beside: keep a safe gap.
      const here=pointClearance(s,s.footprint,f.x,f.z,RUNNER.radius);
      const ahead=pointClearance(s,s.footprint,f.x+dx/leg*.25,f.z+dz/leg*.25,RUNNER.radius);
      if(ahead<here)top*=clamp((here-RUNNER.margin)/(RUNNER.standoff-RUNNER.margin),0,1);
    }
    // Arrive without overshooting.
    if(leg>.08)steer(f,dx/leg,dz/leg,Math.min(top,Math.sqrt(2*RUNNER.brake*Math.max(0,distance-.04))),
      RUNNER.accel,RUNNER.turn,dt,false,distance);
    else {
      coast(f,dt);
      // On the finale stage, turn to face the car (and the camera behind it).
      if(p.index===4&&!f.home&&f.speed<.3)f.yaw=wrap(f.yaw+clamp(wrap(s.yaw+Math.PI-f.yaw),-3*dt,3*dt));
    }
  } else coast(f,dt);
  // Never just stand about: heading home, any moment standing still is a dance.
  const groove=p.index!==4&&t>=w.land&&f.speed<.3&&f.home;
  f.groove=groove?Math.min(1,f.groove+dt/GROOVE):Math.max(0,f.groove-dt/GROOVE);
  pushOut(s,f);
  const exposed=t>=w.land&&t<=w.returnAt;
  if(p.index!==4&&exposed&&!f.exposed&&s.eventTime<=1){s.event="FRIEND ON FOOT · DON'T HIT THEM";s.eventTime=2;}
  f.exposed=exposed;
  // Pinned gently against the front bumper: climb onto the bonnet and go in
  // through the window instead of being pushed along in front of the car.
  if(boarding&&(moving||pickup)&&canMountBonnet(s,f)) {
    Object.assign(f,{aboard:true,bonnet:true,climb:0,exposed:false,hold:false,dancing:false,speed:0});
    p.elapsed=Math.max(p.elapsed,w.returnAt+1e-6);
    if(s.eventTime<=1){s.event='FRIEND CLIMBING THE BONNET';s.eventTime=1.5;}
    return;
  }
  // At the door and keeping pace with it, they hop in through the window and
  // the show moves straight on to the climb-in.
  // A parked car keeps the show's timeline: they hop in during the pickup window.
  if(boarding&&(moving||pickup)&&Math.abs(s.yawRate)<=RUNNER.grabYaw&&canHop(f,door)) {
    Object.assign(f,{aboard:true,exposed:false,hold:false,dancing:false});
    p.elapsed=Math.max(p.elapsed,w.returnAt+1e-6);
    return;
  }
  // The finale climbs in at the parked car's door.
  const ready=p.index===4&&away(kerb)<RUNNER.reach&&slow;
  f.hold=pickup&&!ready;
  if(f.hold&&t>=w.returnAt&&p.index!==4&&moving&&s.eventTime<=.2) {
    s.event=door.speed>DOOR_LIMIT?`UNDER ${Math.round(DOOR_LIMIT*3.6)} KM/H · FRIEND CAN HOP IN`
      :Math.abs(s.yawRate)>RUNNER.grabYaw?'STRAIGHTEN OUT · FRIEND CAN HOP IN':'FRIEND RUNNING FOR THE DOOR';
    s.eventTime=1.5;
  }
}
