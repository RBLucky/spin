import type { CarState } from './physics.ts';
import { groundedShow, runnerWindow } from './crew-special.ts';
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
  // Car speed the friend can step in beside, door reach, and the gap they keep
  // from a car moving faster than that.
  board:2.5, reach:.6, standoff:2.4,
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

/** First swept fraction at which the car body reaches the runner, or -1. */
function sweepHit(s: CarState, previous: Pose, x: number, z: number) {
  const yaw=wrap(s.yaw-previous.yaw);
  const steps=Math.max(1,Math.ceil((Math.hypot(s.x-previous.x,s.z-previous.z)+Math.abs(yaw)*3)/.1));
  for(let i=0;i<=steps;i++) {
    const t=i/steps;
    const pose={x:previous.x+(s.x-previous.x)*t,z:previous.z+(s.z-previous.z)*t,yaw:previous.yaw+yaw*t};
    if(pointClearance(pose,s.footprint,x,z,RUNNER.radius)<=0)return Math.max(0,(i-1)/steps);
  }
  return -1;
}
/** Closest approach of the car body over the next horizon, holding its current
 * velocity and turn rate. This is what a bystander can read from the car. */
export function runnerThreat(s: CarState, x: number, z: number) {
  const h=.1;
  let px=s.x,pz=s.z,yaw=s.yaw,vx=s.vx,vz=s.vz;
  let best={clearance:Infinity,x:px,z:pz,vx,vz};
  for(let i=0;i*h<=RUNNER.horizon+1e-9;i++) {
    const clearance=pointClearance({x:px,z:pz,yaw},s.footprint,x,z,RUNNER.radius);
    if(clearance<best.clearance)best={clearance,x:px,z:pz,vx,vz};
    const d=s.yawRate*h,c=Math.cos(d),n=Math.sin(d);
    [vx,vz]=[vx*c+vz*n,-vx*n+vz*c];
    px+=vx*h;pz+=vz*h;yaw+=d;
  }
  return best;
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
  let best=Infinity,next: P|null=null;
  for(const k1 of corners) {
    // A corner already reached is passed; head for the next one.
    if(d(a,k1)<.15||!clear(a,k1))continue;
    let cost=clear(k1,b)?d(a,k1)+d(k1,b):Infinity;
    for(const k2 of corners)if(k2!==k1&&clear(k1,k2)&&clear(k2,b))
      cost=Math.min(cost,d(a,k1)+d(k1,k2)+d(k2,b));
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

/** The friend on foot during a grounded show. They walk the show route, then
 * head back for the door in time for the climb-in, always at a human pace. Near
 * a fast car they keep a safe gap and dodge; they climb in once they reach the
 * door of a car slow enough to step into. Any contact cooks the run.
 * Call after the car has moved this step. */
export function stepSpecialRunner(s: CarState, dt: number, previous: Pose) {
  if(s.failure.active||!Number.isFinite(dt)||dt<=0)return;
  const p=s.special,f=p.foot;
  if(!p.active||!groundedShow(p.index)){f.active=f.exposed=f.hold=f.home=false;f.speed=0;return;}
  const w=runnerWindow(p.index),t=p.elapsed;
  if(f.show!==p.started)
    Object.assign(f,{show:p.started,active:false,exposed:false,hold:false,home:false,speed:0,phase:0,yaw:s.yaw-Math.PI/2});
  const carSpeed=Math.hypot(s.vx,s.vz);
  const slow=carSpeed<RUNNER.board&&Math.abs(s.yawRate)<1;
  // They step off only beside a car slow enough to step off; the show waits at the sill.
  if(t<=w.leave) {
    const d=world(s,DOOR);f.x=d.x;f.z=d.z;f.active=false;f.hold=t>=w.leave-.5&&!slow;
    if(f.hold&&s.eventTime<=.2){s.event='EASE OFF · LET YOUR FRIEND OUT';s.eventTime=1.5;}
    return;
  }
  if(t>=w.attachAt){f.active=f.exposed=f.hold=false;f.speed=0;return;}
  f.active=true;
  if(f.exposed) {
    const hit=sweepHit(s,previous,f.x,f.z);
    if(hit>=0) {
      const yaw=wrap(s.yaw-previous.yaw);
      s.x=previous.x+(s.x-previous.x)*hit;s.z=previous.z+(s.z-previous.z)*hit;s.yaw=previous.yaw+yaw*hit;
      cookRun(s,'friend');f.hold=false;f.speed=0;
      return;
    }
  }
  if(t>w.returnAt) {
    // Boarded at the door: they hold on and ride with the car, never glide after it on foot.
    const c=Math.cos(previous.yaw),n=Math.sin(previous.yaw),dx=f.x-previous.x,dz=f.z-previous.z;
    const held=world(s,{x:dx*c-dz*n,z:dx*n+dz*c});
    f.x=held.x;f.z=held.z;f.speed=Math.max(0,f.speed-RUNNER.brake*dt);f.exposed=f.hold=false;
    return;
  }
  const kerb=world(s,p.index===4?FINALE_KERB:KERB);
  const away=(q: P)=>Math.hypot(q.x-f.x,q.z-f.z);
  // Turn for home in time for the climb-in, cutting the route short if needed.
  if(!f.home&&t>=w.land&&(p.index===4?t>=FINALE_DANCE.to:t>=w.returnAt-.8-away(kerb)/RUNNER.jog*1.25))f.home=true;
  let goal=f.home?kerb:world(s,route(p.index,t));
  if(carSpeed>.3) {
    // Walk to where the target will be, not where it is.
    const lead=Math.min(1,away(goal)/RUNNER.jog);
    goal={x:goal.x+s.vx*lead,z:goal.z+s.vz*lead};
  }
  const onFoot=t>=w.land-.3;
  const threat=onFoot&&carSpeed>RUNNER.board?runnerThreat(s,f.x,f.z):null;
  if(threat&&threat.clearance<RUNNER.margin) {
    const out=escape(f,threat);
    steer(f,out.x,out.z,RUNNER.dodge,RUNNER.dodgeAccel,RUNNER.dodgeTurn,dt,true);
  } else if(onFoot) {
    const via=detour(s,f,goal);
    const dx=via.x-f.x,dz=via.z-f.z,leg=Math.hypot(dx,dz);
    const distance=leg+Math.hypot(goal.x-via.x,goal.z-via.z);
    let top=(p.index===2&&!f.home)||p.index===4?RUNNER.run:RUNNER.jog;
    if(!slow&&leg>.08) {
      // Never walk into a moving car's space: close to a safe gap and let it slow.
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
  pushOut(s,f);
  const exposed=t>=w.land&&t<=w.returnAt;
  if(p.index!==4&&exposed&&!f.exposed&&s.eventTime<=1){s.event="FRIEND ON FOOT · DON'T HIT THEM";s.eventTime=2;}
  f.exposed=exposed;
  const ready=away(kerb)<RUNNER.reach&&slow;
  f.hold=t>=w.returnAt-.5&&t<=w.returnAt&&!ready;
  if(f.hold&&t>=w.returnAt&&!slow&&away(kerb)<5&&s.eventTime<=.2){s.event='EASE OFF · LET YOUR FRIEND HOP IN';s.eventTime=1.5;}
}
