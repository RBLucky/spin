import { perchBlockReason, requestPerch, type CarState, type Input } from './physics.ts';
import { routineTiming } from './routines.ts';
import { solidClearance } from './collision.ts';
import { groundedShow, runnerWindow } from './friend-runner.ts';

/** Called at simulation frequency so the demo makes the same decisions at any frame rate. */
export function demoInput(state: CarState): Input {
  const p = state.perch;
  // During a grounded crew show, stop so the friend can step off, walk their
  // route and climb back in, and stay stopped until they are inside.
  const show = state.special;
  if (p.phase === 'driving' && show.active && groundedShow(show.index)
      && show.elapsed >= runnerWindow(show.index).leave - 1.5) {
    const forward = state.vx * Math.sin(state.yaw) + state.vz * Math.cos(state.yaw);
    return { throttle: 0, brake: forward > .6 ? 1 : 0, steer: 0, handbrake: false };
  }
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
  // Keep the current spin direction. From a stop, circle toward the arena
  // centre (positive yaw turns toward the car's right) so a restart stays clear.
  const away = Math.cos(state.yaw) * state.x - Math.sin(state.yaw) * state.z;
  const steer = Math.abs(state.yawRate) > .3 ? Math.sign(state.yawRate)
    : Math.hypot(state.x, state.z) > 4 && away > 0 ? -1 : 1;
  return { throttle: 1, brake: 0, steer, handbrake: true };
}
