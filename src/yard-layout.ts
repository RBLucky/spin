import { gatePathDistance } from './gates.ts';

/**
 * Seeded, renderer-free plan of the Yard's surroundings: the event field behind the crowd,
 * grandstand standing spots and the township beyond the ring road. Distances are metres.
 */
const TAU = Math.PI * 2;
export const STAND_ANGLES = [2.2, 3.05, 3.9] as const;
export const STAND = { radius: 40, rows: 4, step: 1.6, rise: .5, width: 19, depth: 1.7 } as const;
/** Top of a grandstand step, matching the boxes built in `World.buildArena`. */
export const stepTop = (row: number) => .45 + row * STAND.rise + .12;
export const LIGHT_MASTS = { count: 7, radius: 43 } as const;
export const RING_ROAD = { radius: 110, width: 7 } as const;
export const TOWN = { inner: 120, outer: 265, spacing: 24, street: 6 } as const;
export const PLOT = (TOWN.spacing - TOWN.street) / 2;
export const COOLING_TOWERS = [{ x: -80, z: -160 }, { x: -52, z: -160 }] as const;
export const PITCH = { x: 75, z: -15, width: 44, length: 26 } as const;
export const CELL_MAST = { x: 150, z: 62 } as const;
export const WATER_TOWER = { x: -140, z: 112 } as const;

export const WALLS = [0xe8dcc2, 0xd9b48f, 0xc9d3b4, 0xe3c46f, 0xb9c9d6, 0xd7a08a, 0xf0ece2, 0xa8a596, 0xb8704c] as const;
export const SPAZA = [0xc8372d, 0xe8c13a, 0x2f6db0, 0x3c8a4a] as const;
export const ROOFS = [0x6c7072, 0x8f4a32, 0x3f5b4e, 0x5a5049, 0x9a9c99, 0x7b3d2e] as const;
export const CARS = [0xe9e8e3, 0xbfc2c4, 0x1d1f22, 0xa8261f, 0x2b4f8c, 0x6d6f73, 0xd8cfb8, 0x335c3a, 0xe9e8e3] as const;
export const TANKS = [0x3d5a35, 0x2a2a28] as const;
export const CROWNS = [0x56683a, 0x4b5e33, 0x6a7744, 0x8d74c4, 0x3f5230] as const;
export const CANOPIES = [0xeeeeea, 0xb8322a, 0x2f5fa8, 0x3d7d48, 0xe0b52a, 0x23262b] as const;

export type PlotKind = 'house' | 'spaza' | 'shack' | 'church' | 'empty';
/** One township stand. `yaw` turns the house front (+Z) towards its street. Zero means absent. */
export interface Plot {
  kind: PlotKind; x: number; z: number; yaw: number; w: number; d: number; h: number;
  wall: number; roof: number; gable: boolean; room: boolean; tank: number; tree: number;
  fence: 0 | 1 | 2; washing: boolean; dish: boolean; car: number;
}
/** A street segment; yaw 0 runs along Z. */
export interface Street { x: number; z: number; length: number; yaw: number; tar: boolean }
export type PropKind = 'gazebo' | 'braai' | 'speakers' | 'loo' | 'car' | 'tree';
export interface Prop { kind: PropKind; x: number; z: number; yaw: number; r: number; colour: number; variant: number; scale?: number }
export interface YardSpot { kind: 'stand' | 'mingle'; x: number; z: number; y: number; yaw: number }
export interface PowerLine { poles: { x: number; z: number }[]; closed: boolean }
export interface Mesa { x: number; z: number; radius: number; height: number }
export interface YardLayout {
  plots: Plot[]; streets: Street[]; props: Prop[]; spots: YardSpot[]; lines: PowerLine[]; mesas: readonly Mesa[];
}

/** Flat-topped mine dumps on the horizon, clear of the cooling towers' sight line. */
export const MESAS: readonly Mesa[] = [[.35, 300, 60, 24], [1.2, 315, 48, 18], [2.25, 295, 70, 28], [4.75, 310, 55, 20], [5.6, 300, 45, 16]]
  .map(([a, r, radius, height]) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r, radius, height }));

export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickFrom = <T,>(rand: () => number, list: readonly T[]) => list[Math.floor(rand() * list.length)];

const LANDMARKS = [
  { x: -60, z: 40, r: 14 }, { x: 66, z: -64, r: 14 }, // apartment blocks
  { x: 39, z: -25, r: 10 }, { x: -39, z: -28, r: 4.5 }, // pit workshop and the parked minibus
  ...COOLING_TOWERS.map(t => ({ ...t, r: 14 })),
  { ...CELL_MAST, r: 6 }, { ...WATER_TOWER, r: 7 },
];
const SHOP = { minX: 52, maxX: 92, minZ: 10, maxZ: 50 };

export function inStand(x: number, z: number, margin = 0) {
  return STAND_ANGLES.some(a => {
    const dx = x - Math.sin(a) * STAND.radius, dz = z - Math.cos(a) * STAND.radius;
    const lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a);
    return Math.abs(lx) < STAND.width / 2 + margin && lz > -STAND.depth / 2 - margin
      && lz < (STAND.rows - 1) * STAND.step + STAND.depth / 2 + margin;
  });
}
export function nearLandmark(x: number, z: number, r: number) {
  if (LANDMARKS.some(c => Math.hypot(x - c.x, z - c.z) < c.r + r)) return true;
  if (x + r > SHOP.minX && x - r < SHOP.maxX && z + r > SHOP.minZ && z - r < SHOP.maxZ) return true;
  return Math.abs(x - PITCH.x) < PITCH.width / 2 + r + 1 && Math.abs(z - PITCH.z) < PITCH.length / 2 + r + 1;
}
/** True when a circle would intrude on the pit and crowd, a landmark, a gate walkway or the ring road. */
export function blocked(x: number, z: number, r: number) {
  const d = Math.hypot(x, z);
  if (d - r < 41 || nearLandmark(x, z, r) || inStand(x, z, r + 1)) return true;
  for (let i = 0; i < LIGHT_MASTS.count; i++) {
    const a = i / LIGHT_MASTS.count * TAU;
    if (Math.hypot(x - Math.sin(a) * LIGHT_MASTS.radius, z - Math.cos(a) * LIGHT_MASTS.radius) < r + 1.5) return true;
  }
  if (d < RING_ROAD.radius && gatePathDistance(x, z) < r + 3.5) return true;
  return Math.abs(d - RING_ROAD.radius) < RING_ROAD.width / 2 + r + 1;
}

/** Gazebos and braais behind the crowd, a boot sound system, toilets and rows of parked cars. */
function eventField(rand: () => number) {
  const props: Prop[] = [];
  const place = (kind: PropKind, a: number, radius: number, r: number, yaw: number, colour: number, variant = 0) => {
    const x = Math.sin(a) * radius, z = Math.cos(a) * radius;
    if (blocked(x, z, r)) return null;
    // Parked cars sit shoulder to shoulder; everything else keeps its own space.
    if (props.some(p => !(kind === 'car' && p.kind === 'car') && Math.hypot(p.x - x, p.z - z) < p.r + r)) return null;
    const prop = { kind, x, z, yaw, r, colour, variant };
    props.push(prop); return prop;
  };
  for (let k = 0; k < 15; k++) {
    const a = .25 + k * .42;
    if (place('gazebo', a, 47.6, 2.2, a + Math.PI, CANOPIES[k % CANOPIES.length], k % 3))
      place('braai', a + .095, 47.8, 2.1, a + Math.PI / 2, 0x2b2725);
  }
  place('speakers', .97, 48.5, 1.6, .97 + Math.PI, 0x1b1b1c);
  place('car', 1.04, 49, 2.2, 1.04, CARS[2], 1);
  for (let k = 0; k < 4; k++) place('loo', 5.05 + k * 1.45 / 66, 66, .85, 5.05 + Math.PI, 0x2a62b8);
  for (const [row, radius] of [54, 61, 68].entries()) {
    const step = 2.7 / radius;
    for (let a = rand() * step; a < TAU; a += step) {
      if (rand() < .28) continue;
      const backed = rand() < .3, boot = backed && row === 0 && rand() < .4;
      place('car', a, radius, 2.2, backed ? a : a + Math.PI, pickFrom(rand, CARS), boot ? 1 : 0);
    }
  }
  for (let i = 0, trees = 0; i < 80 && trees < 18; i++)
    if (place('tree', rand() * TAU, 74 + rand() * 28, 3.2, rand() * TAU, pickFrom(rand, CROWNS), rand() < .5 ? 1 : 0)) trees++;
  return props;
}

function standSpots(rand: () => number): YardSpot[] {
  const spots: YardSpot[] = [], columns = [-6.9, -5.1, -3.3, -1.4, 1.4, 3.3, 5.1, 6.9];
  for (const a of STAND_ANGLES) for (let row = 0; row < STAND.rows; row++) for (const column of columns) {
    // Jitter stays clear of the posts at x = -8, 0 and 8 and on the step.
    const lx = column + (rand() - .5) * .5, lz = row * STAND.step + (rand() - .5) * .5;
    spots.push({ kind: 'stand', y: stepTop(row), yaw: a + Math.PI + (rand() - .5) * .3,
      x: Math.sin(a) * STAND.radius + lx * Math.cos(a) + lz * Math.sin(a),
      z: Math.cos(a) * STAND.radius - lx * Math.sin(a) + lz * Math.cos(a) });
  }
  return spots;
}
const mingleSpots = (props: Prop[]): YardSpot[] => props.filter(p => p.kind === 'braai').flatMap((b, i) =>
  [0, 1, 2, 3].map(k => {
    const a = b.yaw + k * TAU / 4 + .4 + i * .3, x = b.x + Math.sin(a) * 1.35, z = b.z + Math.cos(a) * 1.35;
    return { kind: 'mingle' as const, x, z, y: 0, yaw: Math.atan2(b.x - x, b.z - z) };
  }));

/** Street grid with four stands per block, a couple of church halls and roadside power lines. */
function township(rand: () => number) {
  const S = TOWN.spacing, span = Math.ceil((TOWN.outer + S) / S);
  const plots: Plot[] = [], streets: Street[] = [], lines: PowerLine[] = [];
  let churches = 0;
  for (let gx = -span; gx < span; gx++) for (let gz = -span; gz < span; gz++) {
    const bx = gx * S, bz = gz * S, cx = bx + S / 2, cz = bz + S / 2, r = Math.hypot(cx, cz);
    if (r < TOWN.inner || r > TOWN.outer) continue;
    if (churches < 2 && r > 150 && rand() < .03 && !blocked(cx, cz, S / 2 - TOWN.street / 2)) {
      plots.push({ kind: 'church', x: cx, z: cz, yaw: rand() < .5 ? 0 : Math.PI / 2, w: 10, d: 16, h: 5.5,
        wall: 0xeeeae0, roof: pickFrom(rand, ROOFS), gable: true, room: false, tank: 0, tree: 0, fence: 1,
        washing: false, dish: false, car: pickFrom(rand, CARS) });
      churches++; continue;
    }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = bx + TOWN.street / 2 + PLOT * (i + .5), z = bz + TOWN.street / 2 + PLOT * (j + .5);
      const roll = rand(), w = 5.2 + rand() * 1.8, d = 5 + rand() * 1.6, h = 2.5 + rand() * .4;
      const wall = pickFrom(rand, WALLS), roof = pickFrom(rand, ROOFS), gable = rand() < .55, room = rand() < .45;
      const tank = rand() < .3 ? pickFrom(rand, TANKS) : 0, tree = rand() < .32 ? pickFrom(rand, CROWNS) : 0;
      const fence = rand() < .62 ? (rand() < .6 ? 1 : 2) : 0, washing = !room && rand() < .35;
      const dish = rand() < .3, car = rand() < .22 ? pickFrom(rand, CARS) : 0, sign = pickFrom(rand, SPAZA);
      if (blocked(x, z, PLOT * .72)) continue;
      const kind: PlotKind = roll < .04 ? 'empty' : roll < .11 ? 'shack' : roll < .16 ? 'spaza' : 'house';
      const shack = kind === 'shack';
      plots.push({ kind, x, z, yaw: i === 0 ? -Math.PI / 2 : Math.PI / 2,
        w: shack ? 3.4 : w, d: shack ? 3 : d, h: shack ? 2.2 : h,
        wall: shack ? 0x7d7469 : kind === 'spaza' ? sign : wall, roof: shack ? 0x8a5a3c : roof,
        gable: !shack && gable, room: !shack && room, tank, tree, fence: shack ? 0 : fence, washing, dish: !shack && dish, car });
    }
  }
  const keep = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    return r >= TOWN.inner - 4 && r <= TOWN.outer + 8 && !nearLandmark(x, z, 3);
  };
  for (let a = -span; a <= span; a++) for (let b = -span; b < span; b++) {
    const along = b * S + S / 2, line = a * S, tar = a % 3 === 0;
    if (keep(line, along)) streets.push({ x: line, z: along, length: S, yaw: 0, tar });
    if (keep(along, line)) streets.push({ x: along, z: line, length: S, yaw: Math.PI / 2, tar });
  }
  for (let a = -span; a <= span; a++) {
    if (a % 3 !== 0) continue;
    let run: { x: number; z: number }[] = [];
    for (let b = -span; b <= span; b++) {
      const z = b * S + S / 2;
      if (b < span && keep(a * S, z)) { run.push({ x: a * S + TOWN.street / 2 - .5, z }); continue; }
      if (run.length > 1) lines.push({ poles: run, closed: false });
      run = [];
    }
  }
  const ring = RING_ROAD.radius + RING_ROAD.width / 2 + 1.8;
  lines.push({ closed: true, poles: Array.from({ length: 40 }, (_, i) =>
    ({ x: Math.sin(i / 40 * TAU) * ring, z: Math.cos(i / 40 * TAU) * ring })) });
  return { plots, streets, lines };
}

export function yardLayout(): YardLayout {
  const rand = seeded(1976);
  const props = eventField(rand);
  const spots = [...standSpots(rand), ...mingleSpots(props)];
  return { ...township(rand), props, spots, mesas: MESAS };
}
export const YARD = yardLayout();
