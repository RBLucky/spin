import type { CarState } from './physics.ts';
import { cookRun } from './run-failure.ts';
import { DEFAULT_FOOTPRINT, pointClearance, solidClearance, type Footprint } from './collision.ts';

export const FRIEND = { exitSeconds: 7, enterSeconds: 7, seconds: 40, laps: 2, minRadius: 4, maxRadius: 11, bonus: 2400 } as const;
export interface FriendState {
  phase: 'seated' | 'exiting' | 'dancing' | 'waiting' | 'entering' | 'fallen';
  x: number; z: number; carX: number; carZ: number; carYaw: number;
  progress: number; elapsed: number; angle: number; lastBearing: number;
  direction: number; laps: number; completed: number; failed: number; totalBonus: number;
  outcome: 'none' | 'success' | 'contact' | 'timeout' | 'cancelled';
}
export const createFriend = (): FriendState => ({
  phase: 'seated', x: 0, z: 0, carX: 0, carZ: 0, carYaw: 0,
  progress: 0, elapsed: 0, angle: 0, lastBearing: 0, direction: 0,
  laps: 0, completed: 0, failed: 0, totalBonus: 0, outcome: 'none',
});
export const friendTransfer = (f: FriendState) => f.phase === 'exiting' || f.phase === 'entering';
export function friendBlockReason(s: CarState, remaining = Infinity): string | null {
  const f = s.friend;
  if (s.failure.active || f.phase==='fallen') return 'RUN ENDED · COOKED';
  if (s.duo.phase!=='riding' || s.special.active) return 'CREW STUNT IN PROGRESS';
  if (remaining <= 0) return 'SESSION ENDED';
  if (friendTransfer(f)) return 'FRIEND IS CLIMBING';
  if (s.perch.phase !== 'driving') return 'RETURN TO THE WHEEL FIRST';
  if (s.speed > .45 || Math.abs(s.yawRate) > .12) return 'STOP TO LET YOUR FRIEND OUT / IN';
  if (f.phase === 'seated') {
    if (remaining < FRIEND.exitSeconds + 15) return 'NOT ENOUGH SESSION TIME';
    if (s.boundary.kind==='circle') {
      if (Math.hypot(s.x, s.z) > 16) return 'STOP NEAR THE CENTRE OF THE ARENA';
    } else {
      const dancer={x:s.x-Math.cos(s.yaw)*4.8,z:s.z+Math.sin(s.yaw)*4.8,yaw:0};
      const room=FRIEND.maxRadius+Math.hypot(s.footprint.halfWidth,s.footprint.halfLength)+.8;
      if(solidClearance(dancer,{halfWidth:0,halfLength:0},s.obstacles,s.boundary)<room)
        return 'FIND OPEN SPACE AWAY FROM WALLS AND OBSTACLES';
    }
    if (s.burst || s.tyres < 25) return 'FRESH TYRES NEEDED';
  } else {
    const d = Math.hypot(f.x-s.x, f.z-s.z);
    if (d < 3 || d > 6) return 'PARK 3–6m FROM YOUR FRIEND';
    if (remaining < FRIEND.enterSeconds+.1) return 'NOT ENOUGH TIME FOR PICKUP';
    const dx=f.x-s.x,dz=f.z-s.z;
    if (dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw)>-2 || Math.abs(dx*Math.sin(s.yaw)+dz*Math.cos(s.yaw))>2.5)
      return 'PARK WITH YOUR PASSENGER SIDE TOWARD YOUR FRIEND';
  }
  return null;
}
function announce(s: CarState, text: string) { s.event = text; s.eventTime = 3; }
export function requestFriend(s: CarState, remaining = Infinity): boolean {
  if (friendBlockReason(s, remaining)) return false;
  const f = s.friend;
  f.carX=s.x; f.carZ=s.z; f.carYaw=s.yaw; f.progress=0;
  if (f.phase === 'seated') {
    // Passenger-side exit, separate from the driver's window.
    f.x=s.x-Math.cos(s.yaw)*4.8; f.z=s.z+Math.sin(s.yaw)*4.8;
    f.phase='exiting'; f.elapsed=0; f.angle=0; f.laps=0; f.direction=0; f.outcome='none';
    announce(s,'DANCE CIRCLE · LET YOUR FRIEND STEP CLEAR');
  } else {
    if (f.phase==='dancing') { f.outcome='cancelled'; f.angle=0; f.laps=0; }
    f.phase='entering';
    announce(s,'FRIEND GETTING BACK IN');
  }
  return true;
}
/** Distance from dancer to the car's oriented footprint, inflated for limbs/sway. */
export function friendClearance(x: number, z: number, yaw: number, f: FriendState, footprint: Footprint = DEFAULT_FOOTPRINT) {
  return pointClearance({x,z,yaw},footprint,f.x,f.z,.8);
}
export function stepFriend(s: CarState, dt: number, previous: {x:number;z:number;yaw:number}, sessionEnded=false) {
  const f=s.friend;
  if (f.phase==='seated' || f.phase==='fallen' || s.failure.active) return;
  if (!Number.isFinite(dt) || dt<=0) return;
  if (sessionEnded) {
    if (f.phase==='entering') { f.phase='seated';f.progress=1; }
    else if (f.phase==='dancing'||f.phase==='exiting') {
      f.phase='waiting';f.outcome='timeout';f.angle=0;f.laps=0;f.progress=1;f.failed++;
    }
    return;
  }
  if (friendTransfer(f)) {
    f.progress=Math.min(1,f.progress+dt/(f.phase==='exiting'?FRIEND.exitSeconds:FRIEND.enterSeconds));
    if (f.progress>=1-1e-9) {
      f.progress=1;
      if(f.phase==='exiting') {
        f.phase='dancing'; f.lastBearing=Math.atan2(s.z-f.z,s.x-f.x);
        announce(s,'DANCE CIRCLE · TWO CLEAN LAPS · KEEP 4–11m');
      } else { f.phase='seated'; announce(s,'CREW BACK TOGETHER'); }
    }
    return;
  }
  // Sweep translation and yaw; this also catches a rotating bumper crossing the dancer.
  const yawDelta=Math.atan2(Math.sin(s.yaw-previous.yaw),Math.cos(s.yaw-previous.yaw));
  const steps=Math.max(1,Math.ceil((Math.hypot(s.x-previous.x,s.z-previous.z)+Math.abs(yawDelta)*3)/.15));
  let contact=false,contactT=0;
  for(let i=0;i<=steps;i++) {
    const t=i/steps;
    if(friendClearance(previous.x+(s.x-previous.x)*t,previous.z+(s.z-previous.z)*t,previous.yaw+yawDelta*t,f,s.footprint)<=0) {contact=true;contactT=Math.max(0,(i-1)/steps);break;}
  }
  if(contact) {
    s.x=previous.x+(s.x-previous.x)*contactT;s.z=previous.z+(s.z-previous.z)*contactT;
    s.yaw=previous.yaw+yawDelta*contactT;
    cookRun(s,'friend');
    f.angle=0;f.laps=0;
    return;
  }
  if(f.phase!=='dancing')return;
  f.elapsed+=dt;
  if(f.elapsed>=FRIEND.seconds) { f.phase='waiting';f.outcome='timeout';f.angle=0;f.laps=0;f.failed++;announce(s,'DANCE CIRCLE ENDED · PICK UP YOUR FRIEND');return; }
  const radius=Math.hypot(s.x-f.x,s.z-f.z),bearing=Math.atan2(s.z-f.z,s.x-f.x);
  const delta=Math.atan2(Math.sin(bearing-f.lastBearing),Math.cos(bearing-f.lastBearing));
  f.lastBearing=bearing;
  const clean=radius>=FRIEND.minRadius&&radius<=FRIEND.maxRadius&&s.speed>3&&s.slip>.18&&!s.hit&&!s.burst;
  if(!clean) {f.angle=0;f.direction=0;f.laps=0;return;}
  if(!f.direction&&Math.abs(delta)>1e-7)f.direction=Math.sign(delta);
  // Net orbit rather than car yaw: oscillation or spinning on the spot earns no laps.
  f.angle=Math.max(0,f.angle+delta*f.direction);
  f.laps=Math.min(FRIEND.laps,Math.floor((f.angle+1e-6)/(Math.PI*2)));
  if(f.laps>=FRIEND.laps) {
    const bonus=FRIEND.bonus*s.combo;
    s.score+=bonus;s.streetCred+=50;f.totalBonus+=bonus;f.completed++;f.outcome='success';f.phase='waiting';
    s.hype=Math.min(100,s.hype+20);
    announce(s,`DANCE CIRCLE BANKED +${bonus.toLocaleString('en-US')} · PICK UP YOUR FRIEND`);
  }
}
