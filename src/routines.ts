/** Renderer-independent timings: long routes need time for each planted step. */
export const PERCH_ROUTINES = ['SILL SALUTE', 'ROOF BRACE', 'CROWD POINT', 'DOOR HANG', 'BONNET SURF'] as const;
export function routineTiming(routine = 0) {
  return routine === 4 ? { exit: 4.4, return: 3.8, limit: 15 }
    : routine === 3 ? { exit: 3, return: 2.6, limit: 12 }
    : { exit: .8, return: .65, limit: 7 };
}
