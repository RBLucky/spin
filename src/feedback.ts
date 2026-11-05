import { RUN_SECONDS, perchBlockReason, type CarState, type Input } from './physics.ts';
import { SWITCHBACK } from './tricks.ts';
import { routineTiming } from './routines.ts';
import { friendTransfer } from './friend-challenge.ts';
import { solidClearance } from './collision.ts';
import { specialLocked, specialBurnout } from './crew-special.ts';

export type ControlSource = 'keyboard' | 'touch' | 'gamepad';

/** Conservative travel budget: warning includes the time required for full re-entry. */
export function perchSafety(state: CarState, timed: boolean) {
  const p = state.perch;
  const clearance = Math.max(0, solidClearance(state,state.footprint,state.obstacles,state.boundary));
  const timing = routineTiming(p.routine);
  const remaining = Math.max(0, Math.min(timing.limit - p.hold, timed ? RUN_SECONDS - state.time : Infinity));
  const returnSeconds = p.pose * timing.return;
  const travel = (state.speed + 0.25 + p.hold * 0.32) * (returnSeconds + 0.45);
  return {
    clearance, remaining,
    wallWarning: clearance < travel,
    timeWarning: remaining <= returnSeconds + 1,
  };
}

/** Display the actual driving command, including the stunt's control latch. */
export function effectiveInput(state: CarState, input: Input): Input {
  if (state.failure.active || friendTransfer(state.friend)) return { throttle: 0, brake: 1, steer: 0, handbrake: true };
  if (specialLocked(state)) return {throttle:specialBurnout(state)?1:0,brake:1,steer:0,handbrake:false};
  if (state.perch.phase === 'driving' || state.perch.bailed) return input;
  return {
    throttle: 1, brake: 0, handbrake: true,
    steer: state.perch.lockedSteer * (1 - 0.25 * Math.min(1, state.perch.hold / routineTiming(state.perch.routine).limit)),
  };
}

export function drivingTip(state: CarState, source: ControlSource, timed: boolean): { title: string; text: string } {
  const safety = perchSafety(state, timed);
  const spin = source === 'gamepad' ? 'RT + left stick + A / cross'
    : source === 'touch' ? 'GO + a steering arrow + SPIN' : 'W + A or D + Space';
  const stunt = source === 'gamepad' ? 'X / square' : source === 'touch' ? 'GET BACK IN' : 'E';
  if (state.perch.phase !== 'driving') {
    if (state.perch.bailed) return { title: 'REGAIN CONTROL', text: 'Bonus lost. Find a fresh circle once you are inside.' };
    if (state.perch.phase === 'returning') return { title: 'RETURNING', text: 'The bonus banks only when you are fully inside.' };
    if (safety.timeWarning) return { title: 'BANK YOUR STUNT', text: `Tap ${stunt} to return before the deadline.` };
    if (safety.clearance < 5) return { title: 'EDGE BONUS', text: 'Danger earns more. Keep the line clean; contact still ends an exposed run.' };
    return { title: 'MAKE IT COUNT', text: `Controls are latched. Tap ${stunt} to return and bank the bonus.` };
  }
  if (specialLocked(state)) return {title:'CREW TAKEOVER',text:'Burnout, dance, smoke, reveal. The wheel returns after the roll-out.'};
  if (state.special.active) return {title:'FRIEND EXCLUSIVE',text:'Keep your line. Your friend is handling the show and the moving re-entry.'};
  if (friendTransfer(state.friend)) return { title: 'CREW TRANSFER', text: 'The car is held still while your friend climbs in or out.' };
  if (state.friend.phase === 'dancing') return { title: 'CIRCLE YOUR FRIEND', text: 'Keep a sliding orbit inside the green rings. Two clean laps bank the circle.' };
  if (state.friend.phase === 'waiting') return { title: 'BRING THE CREW HOME', text: 'Stop 3–6m away with the passenger side facing your friend, then use pickup.' };
  if (state.collisionCooldown > 0) return { title: 'RESET YOUR LINE', text: 'Brake, then hold brake to reverse away from the wall.' };
  if (safety.clearance < 5 && state.speed > 3) return { title: 'EDGE BONUS', text: 'Close, clean drifts earn danger points. Hold your line.' };
  if (state.speed < 3) return { title: 'FIND YOUR FIRST SPIN', text: `Hold ${spin} together to break traction.` };
  if (state.burst) return { title: 'ON THE RIMS', text: 'Grip is reduced. Ease your inputs and finish the show.' };
  if (perchBlockReason(state, timed) === null) return { title: 'YOUR SIGNATURE IS READY', text: 'Climb out with the perch button, or switch direction for a link.' };
  if (state.tricks.lastDirection && state.tricks.direction !== state.tricks.lastDirection) {
    return { title: 'FINISH THE OTHER CIRCLE', text: 'Hold this direction through a full rotation to bank a Switchback.' };
  }
  if (state.tricks.lastDirection && state.tricks.sinceLoop < SWITCHBACK.window) {
    return { title: 'LINK THE OTHER DIRECTION', text: 'Reverse the steering and complete a full circle. Keep moving.' };
  }
  if (state.slip > 0.18) return { title: 'HOLD YOUR LINE', text: 'Keep a clean circle to charge your perch and build crowd hype. Give the neighbours something to discuss.' };
  return { title: 'LET THE REAR STEP OUT', text: `Use ${spin}. Release the handbrake to regain grip.` };
}
