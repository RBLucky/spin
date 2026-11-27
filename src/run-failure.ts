import type { CarState } from './physics.ts';
import { createTricks } from './tricks.ts';

export interface RunFailure {
  active: boolean; elapsed: number; reason: 'wall' | 'obstacle' | 'friend';
  driver: boolean; friend: boolean; lostScore: number; lostCred: number;
  vx: number; vz: number; yaw: number;
}
export const createFailure = (): RunFailure => ({
  active:false,elapsed:0,reason:'wall',driver:false,friend:false,
  lostScore:0,lostCred:0,vx:0,vz:0,yaw:0,
});
/** The friend is standing on the ground during a grounded show, clear of the car.
 * The car hitting a wall elsewhere can't hurt them; only direct contact can. */
export const friendOnFoot = (s: CarState) =>
  s.special.active&&s.special.foot.active&&s.special.foot.exposed;
export function cookRun(s: CarState, reason: RunFailure['reason']) {
  if(s.failure.active)return;
  const onFoot=friendOnFoot(s);
  Object.assign(s.failure,{
    active:true,elapsed:0,reason,driver:s.perch.phase!=='driving'&&s.perch.pose>0,
    friend:reason==='friend'||(!onFoot&&(s.duo.phase!=='riding'||s.special.active||s.friend.phase==='exiting'||s.friend.phase==='entering')),
    lostScore:Math.floor(s.score),lostCred:s.streetCred,vx:s.vx,vz:s.vz,yaw:s.yaw,
  });
  s.score=0;s.streetCred=0;s.hype=0;s.combo=1;s.rotation=0;s.driftTime=0;
  s.special.queued=0;
  if(s.failure.driver){s.perch.failed++;s.perch.bailed=true;}
  s.perch.pending=0;s.perch.stable=0;s.perch.totalBonus=0;
  s.friend.totalBonus=0;s.tricks=createTricks();s.duo.clean=0;s.duo.ready=0;
  if(s.failure.friend){s.friend.phase='fallen';s.friend.outcome='contact';s.friend.failed++;}
  s.vx=0;s.vz=0;s.speed=0;s.yawRate=0;s.rpm=0;s.slip=0;s.hit=true;
  s.event='COOKED';s.eventTime=4;
}
