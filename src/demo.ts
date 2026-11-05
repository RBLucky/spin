import { perchBlockReason, requestPerch, type CarState, type Input } from './physics.ts';
import { routineTiming } from './routines.ts';
import { solidClearance } from './collision.ts';

/** Called at simulation frequency so the demo makes the same decisions at any frame rate. */
export function demoInput(state: CarState): Input {
  const p = state.perch;
  const clearance=solidClearance(state,state.footprint,state.obstacles,state.boundary);
  if (p.phase === 'driving' && state.time > 7 && p.completed + p.failed < 3 && perchBlockReason(state) === null &&
      clearance>state.speed*(routineTiming(p.routine).return+.65)+3) {
    requestPerch(state);
  } else if (p.phase === 'climbing' || p.phase === 'perched') {
    // Leave enough distance for re-entry even while travelling toward the wall.
    const clearance = solidClearance(state,state.footprint,state.obstacles,state.boundary);
    const timing=routineTiming(p.routine);
    const returnDistance = (state.speed + 0.25 + p.hold * 0.32) * (timing.return + 0.45);
    if (p.hold >= Math.min(timing.exit+2.7,timing.limit-timing.return-.4) || clearance < returnDistance) requestPerch(state);
  }
  return { throttle: 1, brake: 0, steer: 1, handbrake: true };
}
