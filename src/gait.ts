/** Gait timing shared by the simulation and the pose code, in rig units
 * (the friend's socket scale is removed). One stance covers a fixed foot
 * excursion, which is the most this leg can reach without overstretching. Faster
 * gaits get longer cycles from a shorter stance and a flight phase, instead of
 * quicker steps. */
export const GAIT_STEP = .64;
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const gaitRun = (speed: number) => ease((speed - 1.8) / 2);
export const gaitStance = (speed: number) => .5 - .22 * gaitRun(speed);
/** Body travel per full left-right cycle. */
export const gaitCycle = (speed: number) => GAIT_STEP / gaitStance(speed);
