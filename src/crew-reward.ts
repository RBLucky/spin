import type { CarState } from './physics.ts';
import { routineTiming } from './routines.ts';
import { solidClearance } from './collision.ts';

export const CREW_REWARD = { donuts: 3, hold: 3, gap: 1.75, window: 8 } as const;
export interface CrewReward {
  phase: 'riding' | 'climbing' | 'holding' | 'returning';
  clean: number; gap: number; ready: number; pose: number; elapsed: number;
  routine: number; completed: number; available: boolean; earned: boolean;
}
export const createCrewReward = (): CrewReward => ({
  phase:'riding', clean:0, gap:0, ready:0, pose:0, elapsed:0,
  routine:0, completed:0, available:true, earned:false,
});
export const crewOutside = (s: CarState) => s.duo.phase !== 'riding';
export function stepCrewReward(s: CarState, dt: number, drifting: boolean, doughnut: boolean, remaining: number) {
  const d=s.duo;
  if(s.failure.active||!Number.isFinite(dt)||dt<=0)return;
  if(d.phase!=='riding') {
    d.elapsed+=dt;
    const timing=routineTiming(d.routine);
    if(!drifting||s.burst||remaining<=timing.return*d.pose+.15) {
      d.phase='returning';d.earned=false;
    }
    if(d.phase==='climbing') {
      d.pose=Math.min(1,d.pose+dt/timing.exit);
      if(d.pose===1){d.phase='holding';d.elapsed=0;}
    } else if(d.phase==='holding') {
      if(d.elapsed>=CREW_REWARD.hold){d.phase='returning';d.elapsed=0;d.earned=true;}
    } else {
      d.pose=Math.max(0,d.pose-dt/timing.return);
      if(d.pose===0){
        d.phase='riding';d.clean=0;d.ready=0;d.gap=0;
        if(d.earned){d.completed++;s.streetCred+=30;}
        s.event=d.earned?'CREW BACK IN · +30 STREET CRED':'CREW BACK IN · SHOW CUT SHORT';
        s.eventTime=2;d.earned=false;
      }
    }
    return;
  }
  if(s.friend.phase!=='seated'||s.hit||s.collisionCooldown>0||s.burst) {
    d.clean=0;d.gap=0;d.ready=0;return;
  }
  d.gap=drifting?0:d.gap+dt;
  if(d.gap>CREW_REWARD.gap||s.speed<2){d.clean=0;d.ready=0;}
  if(d.ready>0 && !s.special.active)d.ready=Math.max(0,d.ready-dt);
  if(doughnut&&d.ready===0){
    d.clean++;
    if(d.clean>=CREW_REWARD.donuts){d.clean=0;d.ready=CREW_REWARD.window;}
  }
  const timing=routineTiming(s.perch.routine);
  if(d.ready>0&&d.available&&!s.special.active&&drifting&&(s.boundary.kind==='circle' ? Math.hypot(s.x,s.z)<23
    : solidClearance(s,s.footprint,s.obstacles,s.boundary)>=8)
    &&s.speed<=18&&remaining>timing.exit+CREW_REWARD.hold+timing.return+.2) {
    d.phase='climbing';d.routine=s.perch.routine;d.pose=0;d.elapsed=0;d.ready=0;
    s.event='THREE CLEAN · CREW SHOWTIME';s.eventTime=3;
  }
}
