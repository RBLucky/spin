/** Crowd entrances on the Yard barrier ring, shared by the crowd, rails and set dressing. */
export const GATE_ANGLES = [.8, 4.3];
export const inGate = (angle: number, width = .07) => GATE_ANGLES.some(g =>
  Math.abs(Math.atan2(Math.sin(angle-g),Math.cos(angle-g))) < width);
/** Sideways distance from the nearest gate's outward walkway; Infinity behind the pit centre. */
export function gatePathDistance(x: number, z: number) {
  return Math.min(...GATE_ANGLES.map(g => {
    const along = x*Math.sin(g)+z*Math.cos(g);
    return along < 0 ? Infinity : Math.abs(x*Math.cos(g)-z*Math.sin(g));
  }));
}
