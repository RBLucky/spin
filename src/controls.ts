/** The car faces +Z; positive yaw turns toward the driver's left in a rear chase view. */
export function digitalSteering(left: boolean, right: boolean): number {
  return Number(left) - Number(right);
}

/** Standard gamepad X is negative to the left. Rescale the dead zone for a smooth onset. */
export function stickSteering(axis: number, deadZone = 0.15): number | null {
  if (!Number.isFinite(axis) || Math.abs(axis) <= deadZone) return null;
  return -Math.sign(axis) * (Math.min(1, Math.abs(axis)) - deadZone) / (1 - deadZone);
}

/** Convert the simulation's yaw command to a left-to-right display percentage. */
export function steeringPercent(steer: number): number {
  return 50 - Math.max(-1, Math.min(1, steer)) * 46;
}
