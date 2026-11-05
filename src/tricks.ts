/** Recognise complete alternating circles; steering taps alone never earn a link. */
export const SWITCHBACK = { window: 12, gap: 1.75, bonus: 800 } as const;
export interface TrickState {
  direction: number;
  angle: number;
  gap: number;
  lastDirection: number;
  sinceLoop: number;
  links: number;
  totalBonus: number;
}
export function createTricks(): TrickState {
  return { direction: 0, angle: 0, gap: 0, lastDirection: 0, sinceLoop: 0, links: 0, totalBonus: 0 };
}
function breakLink(t: TrickState) {
  t.direction = 0; t.angle = 0; t.gap = 0;
  t.lastDirection = 0; t.sinceLoop = 0;
}
export function stepTricks(t: TrickState, yawRate: number, drifting: boolean, interrupted: boolean, dt: number) {
  const result = { doughnut: false, linked: false };
  if (!Number.isFinite(dt) || dt <= 0) return result;
  if (interrupted) { breakLink(t); return result; }
  if (t.lastDirection) {
    t.sinceLoop += dt;
    if (t.sinceLoop > SWITCHBACK.window) { t.lastDirection = 0; t.sinceLoop = 0; }
  }
  if (!drifting) {
    t.gap += dt;
    if (t.gap > SWITCHBACK.gap) breakLink(t);
    return result;
  }
  t.gap = 0;
  const direction = Math.sign(yawRate);
  if (direction !== t.direction) { t.direction = direction; t.angle = 0; }
  t.angle += Math.abs(yawRate) * dt;
  if (t.angle >= Math.PI * 2) {
    t.angle -= Math.PI * 2;
    result.doughnut = true;
    result.linked = t.lastDirection !== 0 && t.lastDirection !== direction;
    if (result.linked) t.links++;
    t.lastDirection = direction; t.sinceLoop = 0;
  }
  return result;
}
