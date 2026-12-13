import type { CarState } from './physics.ts';
import { solidClearance, sweepCollision } from './collision.ts';

/** Point rewards are a separate FIFO from the three-clean-doughnut reward. */
export const CREW_SPECIALS = [
  { name: 'ROOF RECLINER', seconds: 8, cred: 15 },
  { name: 'RUNNING BOARDS', seconds: 9, cred: 20 },
  { name: 'PIRATES LAP', seconds: 11, cred: 30 },
  { name: 'UPSIDE-DOWN VIP', seconds: 10, cred: 40 },
  { name: 'SMOKE & MIRRORS', seconds: 16, cred: 60 },
] as const;
/** Shows where the friend gets off and goes on foot, and their timeline. */
export const groundedShow = (index: number) => index===1||index===2||index===4;
export function runnerWindow(index: number) {
  const end=CREW_SPECIALS[index].seconds;
  // The finale walks back from the front of the car under full smoke.
  return {leave:2,land:3,returnAt:index===4?9.2:end-2.5,attachAt:index===4?9.6:end-1.5};
}
/** Extra seconds a front pickup holds the show at the climb-in, so the climb
 * over the bonnet and back through the window plays at a human pace. */
export const BONNET_HOLD = 9.1;
export const SPECIAL_INTERVAL = 1000;
// Four-second acceleration to 36 km/h; reserve the full twenty-metre corridor.
export const SPECIAL_LAUNCH = { at:12, acceleration:2.5, distance:20, speed:10 } as const;
/** The friend on foot during a grounded show, in world metres. Owned by the
 * simulation so the car can collide with them; the renderer only reads it. */
export interface SpecialRunner {
  show: number; active: boolean; exposed: boolean; hold: boolean; home: boolean;
  x: number; z: number; yaw: number; speed: number; phase: number;
  /** Waiting out of walking range, and the 0–1 blend into the on-the-spot dance. */
  dancing: boolean; groove: number;
  /** Hopped in through the window of a moving car; the climb-in follows. */
  aboard: boolean;
  /** Front pickup: mount the bonnet, then follow the window route back inside. */
  bonnet: boolean;
  /** Seconds of the bonnet climb spent while the show holds at the climb-in. */
  climb: number;
}
export interface CrewSpecial {
  active: boolean; index: number; elapsed: number; nextScore: number;
  queued: number; started: number; completed: number; cooldown: number;
  originX: number; originZ: number; yaw: number; vx: number; vz: number;
  foot: SpecialRunner;
}
export const createCrewSpecial = (): CrewSpecial => ({
  active:false,index:0,elapsed:0,nextScore:SPECIAL_INTERVAL,queued:0,started:0,completed:0,cooldown:0,
  originX:0,originZ:0,yaw:0,vx:0,vz:0,
  foot:{show:-1,active:false,exposed:false,hold:false,home:false,x:0,z:0,yaw:0,speed:0,phase:0,dancing:false,groove:0,aboard:false,bonnet:false,climb:0},
});
export const specialLocked = (s: CarState) => s.special.active && s.special.index === 4;
const smooth = (t: number, a: number, b: number) => {
  const v=Math.max(0,Math.min(1,(t-a)/(b-a)));return v*v*(3-2*v);
};
export function specialSmoke(s: CarState) {
  if(!s.special.active || s.special.index!==4)return 0;
  // Full cover by 7.2s: the friend dances until then and walks back unseen.
  return smooth(s.special.elapsed,1.2,7.2)*(1-smooth(s.special.elapsed,9.6,11.4));
}
export function specialBurnout(s: CarState) {
  return specialLocked(s) && s.special.elapsed>=1.2 && s.special.elapsed<10;
}

/** Reserve the braking path and the performer's space before an uninterruptible finale. */
function hasStage(s: CarState, index: number) {
  const extra=index===0||index===3 ? .4 : 4;
  const footprint={halfWidth:s.footprint.halfWidth+extra,halfLength:s.footprint.halfLength+extra};
  if(solidClearance(s,footprint,s.obstacles,s.boundary)<=.1)return false;
  if(index!==4)return true;
  const stop={x:s.x+s.vx*.6,z:s.z+s.vz*.6,yaw:s.yaw};
  const end={x:stop.x+Math.sin(s.yaw)*SPECIAL_LAUNCH.distance,z:stop.z+Math.cos(s.yaw)*SPECIAL_LAUNCH.distance,yaw:s.yaw};
  return !sweepCollision(s,stop,footprint,s.obstacles,s.boundary)
    && !sweepCollision(stop,end,footprint,s.obstacles,s.boundary);
}
export function stepCrewSpecial(s: CarState, dt: number, drifting: boolean, remaining: number) {
  if(s.failure.active || !Number.isFinite(dt) || dt<=0)return;
  const p=s.special;
  // A high-water mark prevents penalties followed by re-earning the same points from farming rewards.
  if(s.score>=p.nextScore) {
    const earned=Math.floor((s.score-p.nextScore)/SPECIAL_INTERVAL)+1;
    p.queued+=earned;p.nextScore+=earned*SPECIAL_INTERVAL;
  }
  if(p.active) {
    const end=CREW_SPECIALS[p.index].seconds,w=runnerWindow(p.index);
    // The friend steps off on cue. The show waits at the climb-in until they have
    // hopped in at the door, so a car out of range leaves them on foot.
    const cap=p.foot.hold&&p.elapsed<=w.returnAt&&remaining>end-w.returnAt+.25?w.returnAt:end;
    // A front pickup also waits while the friend climbs over the bonnet.
    const climbing=p.foot.bonnet&&p.foot.climb<BONNET_HOLD
      &&remaining>BONNET_HOLD-p.foot.climb+end-w.returnAt+.25;
    if(!climbing)p.elapsed=Math.min(cap,p.elapsed+dt);
    if(p.elapsed>=end) {
      p.active=false;p.completed++;p.cooldown=1;
      s.streetCred+=CREW_SPECIALS[p.index].cred;
      s.event=`CREW BACK IN · +${CREW_SPECIALS[p.index].cred} STREET CRED`;s.eventTime=2;
    }
    return;
  }
  p.cooldown=Math.max(0,p.cooldown-dt);
  // Existing combo show has priority. Never take its performer or overwrite a selected routine.
  if(!p.queued || p.cooldown>0 || !s.duo.available || s.duo.phase!=='riding'
    || s.duo.ready>0 || s.duo.clean>0 || s.friend.phase!=='seated'
    || s.perch.phase!=='driving' || s.hit || s.collisionCooldown>0 || !drifting)return;
  const index=p.started%CREW_SPECIALS.length;
  if(remaining<=CREW_SPECIALS[index].seconds+.5 || !hasStage(s,index))return;
  Object.assign(p,{active:true,index,elapsed:0,queued:p.queued-1,started:p.started+1,
    originX:s.x,originZ:s.z,yaw:s.yaw,vx:s.vx,vz:s.vz});
  s.event=`1,000 POINT CREW SHOW · ${CREW_SPECIALS[index].name}`;s.eventTime=3;
}

/** Analytic brake / hold / roll-out: no player input, teleport, or score farming. */
export function driveSpecial(s: CarState, dt: number) {
  const p=s.special,t=Math.min(CREW_SPECIALS[4].seconds,p.elapsed+dt);
  const braking=Math.min(t,1.2);
  const travel=braking-braking*braking/2.4;
  const rollTime=Math.max(0,t-SPECIAL_LAUNCH.at);
  const roll=.5*SPECIAL_LAUNCH.acceleration*rollTime*rollTime;
  s.x=p.originX+p.vx*travel+Math.sin(p.yaw)*roll;
  s.z=p.originZ+p.vz*travel+Math.cos(p.yaw)*roll;
  s.yaw=p.yaw;
  const rolling=SPECIAL_LAUNCH.acceleration*rollTime;
  s.vx=p.vx*Math.max(0,1-t/1.2)+Math.sin(p.yaw)*rolling;
  s.vz=p.vz*Math.max(0,1-t/1.2)+Math.cos(p.yaw)*rolling;
  s.speed=Math.hypot(s.vx,s.vz);s.yawRate=0;s.steering=0;s.slip=0;s.hit=false;
  s.rpm=t>=1.2&&t<10?6200:rollTime>0?2800+rolling*180:1800;s.heat=Math.min(125,s.heat+dt*2);
  s.perch.stable=0;s.perch.direction=0;
}
