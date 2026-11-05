import type { CarState } from './physics.ts';
import { solidClearance } from './collision.ts';

const unit=(n:number)=>Math.max(0,Math.min(1,n));
/** Four equally visible show qualities dominate the small movement base. */
export function showStyle(s: CarState) {
  const clearance=solidClearance(s,s.footprint,s.obstacles,s.boundary);
  const exposed=s.perch.phase!=='driving'&&!s.perch.bailed;
  const danger=unit((7-clearance)/7+(exposed?.3:0));
  const extremeness=unit(s.speed/35+Math.abs(s.yawRate)/4+s.slip/2);
  const ridiculousness=unit((exposed?.45+s.perch.routine*.12:0)
    +(s.special.active?.25+s.special.index*.1:s.duo.phase!=='riding'?.35:0));
  const coolness=unit(s.hype/180+(s.tricks.links>0?.25:0)+(exposed?.2:0)
    +(s.friend.phase==='dancing'?.25:0));
  return {danger,extremeness,ridiculousness,coolness};
}
export function showRate(s: CarState) {
  const q=showStyle(s);
  return 15+q.danger*180+q.extremeness*145+q.ridiculousness*180+q.coolness*150;
}
