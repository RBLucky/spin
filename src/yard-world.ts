import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GATE_ANGLES } from './gates.ts';
import {
  YARD, CARS, RING_ROAD, TOWN, PLOT, PITCH, CELL_MAST, WATER_TOWER, seeded,
  type Plot, type Prop, type PowerLine, type YardLayout,
} from './yard-layout.ts';

/**
 * The Yard's lived-in surroundings: township, event field, roads, power lines and horizon.
 * Static pieces are baked into a handful of vertex-coloured meshes; only traffic and braai smoke move.
 */
const TAU = Math.PI * 2;
/** Edge length of the earth plane; fog hides its rim. */
export const EARTH_SIZE = 1200;
const SMOKE_LIFE = 4.5, SMOKE_PER_BRAAI = 6, WIND = { x: .42, z: .18 };

const template = (geometry: THREE.BufferGeometry) => {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.deleteAttribute('uv');
  return flat;
};
/** Unit shapes, scaled into place. */
const SHAPE = {
  box: template(new THREE.BoxGeometry(1, 1, 1)),
  drum: template(new THREE.CylinderGeometry(.5, .5, 1, 12)),
  pole: template(new THREE.CylinderGeometry(.5, .5, 1, 6)),
  dump: template(new THREE.CylinderGeometry(.36, .5, 1, 28)),
  canopy: template(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4)),
  // Faceted clumps of leaves; several per tree read as foliage, one smooth ball as a lollipop.
  crown: template(new THREE.IcosahedronGeometry(.5, 0)),
};
const GLASS = 0x27323a, DOOR = 0x4a3426, TAR = 0x3b3b39, GRAVEL = 0x8b7a62, WOOD = 0x5b4733, JACARANDA = 0x8d74c4;
const LAUNDRY = [0xd23a3a, 0xf2f0ea, 0x2f6db0, 0xe3b12c, 0x3c8a4a, 0xe07fae, 0x1f1f22];
const CHAIRS = [0x2c4e8a, 0x2a6a3a, 0xb02a24, 0x1e1e1e, 0xe2b23a];

const tint = new THREE.Color(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), turn = new THREE.Quaternion();
const offset = new THREE.Vector3(), size = new THREE.Vector3(), local = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const IDENTITY = new THREE.Matrix4(), placed = new THREE.Matrix4();
const pick = <T,>(rand: () => number, list: readonly T[]) => list[Math.floor(rand() * list.length)];
/** Brightness-scaled colour, for weathering and variety. */
const shade = (hex: number, factor: number) => tint.setHex(hex).multiplyScalar(factor).getHex();
const frame = (x: number, z: number, yaw = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), ONE);

function paint(geometry: THREE.BufferGeometry, hex: number) {
  tint.setHex(hex);
  const count = geometry.getAttribute('position').count, colours = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i += 3) { colours[i] = tint.r; colours[i + 1] = tint.g; colours[i + 2] = tint.b; }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

/** Collects coloured, transformed copies of shapes and merges them into one geometry. */
class Baker {
  private parts: THREE.BufferGeometry[] = [];
  add(shape: THREE.BufferGeometry, hex: number, at: THREE.Matrix4, x: number, y: number, z: number,
    sx = 1, sy = 1, sz = 1, yaw = 0, pitch = 0, roll = 0) {
    euler.set(pitch, yaw, roll); turn.setFromEuler(euler);
    local.compose(offset.set(x, y, z), turn, size.set(sx, sy, sz)).premultiply(at);
    const part = shape.clone().applyMatrix4(local);
    if (!part.getAttribute('color')) paint(part, hex);
    this.parts.push(part);
  }
  merge() {
    if (!this.parts.length) return null;
    const geometry = mergeGeometries(this.parts);
    this.parts.forEach(part => part.dispose()); this.parts = [];
    geometry?.computeBoundingSphere();
    return geometry;
  }
}

/** Gable roof prism: ridge along X, wall-coloured triangular ends, roof-coloured slopes. */
function gable(w: number, rise: number, d: number, wall: number, roof: number) {
  const x = w / 2, z = d / 2;
  const A = [-x, 0, -z], B = [-x, 0, z], C = [-x, rise, 0], D = [x, 0, -z], E = [x, 0, z], F = [x, rise, 0];
  const faces: [number[][], number][] = [
    [[A, B, C], wall], [[D, F, E], wall], [[B, E, F], roof], [[B, F, C], roof], [[A, C, F], roof], [[A, F, D], roof],
  ];
  const position: number[] = [], colour: number[] = [];
  for (const [corners, hex] of faces) {
    tint.setHex(hex);
    for (const corner of corners) { position.push(...corner); colour.push(tint.r, tint.g, tint.b); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  return geometry;
}
/** A straight thin bar between two points (wires, washing lines). */
function rod(b: Baker, ax: number, ay: number, az: number, cx: number, cy: number, cz: number, thick: number, hex: number,
  at = IDENTITY) {
  const dx = cx - ax, dy = cy - ay, dz = cz - az, flat = Math.hypot(dx, dz);
  b.add(SHAPE.box, hex, at, (ax + cx) / 2, (ay + cy) / 2, (az + cz) / 2,
    thick, thick, Math.hypot(flat, dy), Math.atan2(dx, dz), -Math.atan2(dy, flat));
}

/** Sedan facing local +Z; an open boot lifts the lid behind the cabin. */
function car(b: Baker, at: THREE.Matrix4, colour: number, boot = false) {
  b.add(SHAPE.box, 0x1b1c1d, at, 0, .36, 0, 1.66, .46, 3.7);
  b.add(SHAPE.box, colour, at, 0, .74, 0, 1.78, .52, 4.2);
  b.add(SHAPE.box, GLASS, at, 0, 1.22, -.25, 1.58, .46, 2.1);
  b.add(SHAPE.box, colour, at, 0, 1.47, -.3, 1.5, .06, 1.8);
  if (boot) {
    b.add(SHAPE.box, 0x111213, at, 0, 1.01, -1.75, 1.5, .02, 1);
    b.add(SHAPE.box, colour, at, 0, 1.45, -1.6, 1.6, .05, 1, 0, 1.1);
  }
}
/** Minibus taxi with the familiar gold stripe. */
function taxi(b: Baker, at: THREE.Matrix4) {
  b.add(SHAPE.box, 0x1b1c1d, at, 0, .36, 0, 1.8, .46, 4.6);
  b.add(SHAPE.box, 0xeeeeea, at, 0, 1.2, 0, 1.95, 1.7, 5);
  b.add(SHAPE.box, GLASS, at, 0, 1.55, .1, 1.98, .55, 3.9);
  b.add(SHAPE.box, 0xc69a39, at, 0, .9, 0, 1.99, .12, 4.9);
}
/** A leaning trunk forks into limbs, each carrying shaded clumps of leaves. */
function tree(b: Baker, at: THREE.Matrix4, x: number, z: number, colour: number, wide: boolean, scale = 1) {
  // Seeded from the position, so trees do not shift the rest of the Yard's random stream.
  const r = seeded(Math.floor(Math.abs((at.elements[12] + x) * 977 + (at.elements[14] + z) * 131)) + 1);
  // Jacarandas always spread; a round purple crown reads as a balloon.
  const s = scale, spread = wide || colour === JACARANDA;
  const lean = r() * TAU, tilt = (.15 + r() * .25) * s;
  const fx = x + Math.sin(lean) * tilt, fz = z + Math.cos(lean) * tilt, fy = (spread ? 2 : 2.3 + r() * .6) * s;
  rod(b, x, 0, z, fx, fy, fz, .3 * s, WOOD, at);
  const limbs = spread ? 4 : 3, first = r() * TAU;
  for (let k = 0; k < limbs; k++) {
    const a = first + k * TAU / limbs + (r() - .5) * .8;
    const reach = (spread ? 1.6 + r() * .9 : .7 + r() * .6) * s, rise = (spread ? 1 + r() * .5 : 1.2 + r() * .8) * s;
    const lx = fx + Math.sin(a) * reach, ly = fy + rise, lz = fz + Math.cos(a) * reach;
    rod(b, fx, fy, fz, lx, ly, lz, .16 * s, WOOD, at);
    for (let c = 0; c < 2; c++) {
      const size = (spread ? 1.8 + r() * .8 : 1.5 + r() * .9) * s;
      b.add(SHAPE.crown, shade(colour, .82 + r() * .3), at,
        lx + (r() - .5) * size * .7, ly + ((c ? .5 : -.1) + (r() - .3) * .4) * s, lz + (r() - .5) * size * .7,
        size, size * (spread ? .45 : .8), size, r() * TAU);
    }
  }
  if (!spread) b.add(SHAPE.crown, shade(colour, 1.1), at, fx, fy + 2.4 * s, fz, 1.8 * s, 1.5 * s, 1.8 * s, r() * TAU);
}
/** Houses and trees bake as stand-ins until their real models load (YardWorld.useScenery). */
interface HouseSpot { at: THREE.Matrix4; w: number; d: number; wall: number; roof: number; seed: number }
interface TreeSpot { at: THREE.Matrix4; colour: number; wide: boolean; scale: number; seed: number }
interface Scenery { houses: Baker; trees: Baker; homes: HouseSpot[]; plants: TreeSpot[] }
/** Position hash, so choosing a model does not shift the Yard's random stream. */
const spotSeed = (at: THREE.Matrix4) => Math.floor(Math.abs(at.elements[12] * 977 + at.elements[14] * 131));
function plant(s: Scenery, at: THREE.Matrix4, x: number, z: number, colour: number, wide: boolean, scale = 1) {
  tree(s.trees, at, x, z, colour, wide, scale);
  const spot = at.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0, z));
  s.plants.push({ at: spot, colour, wide, scale, seed: spotSeed(spot) });
}

const DOORS = [0x4a3426, 0x2a2b2d, 0x6b2c22, 0x2f4a5e, 0x8c8a82, 0x3d5a3a];
/** What years of living do to a house: a splashed plinth, bars and a sill on the window, a gutter
 *  and downpipe, patched paint, a rusted sheet roof weighted with bricks, and a built-on side room. */
function weather(b: Baker, p: Plot, rand: () => number, at: THREE.Matrix4, side: number, hz: number, front: number, half: number) {
  b.add(SHAPE.box, shade(p.wall, .68), at, 0, .22, hz, p.w + .03, .44, p.d + .03);
  const bars = rand() < .6 ? 0x2a2b2c : 0xe6e3da, wx = p.w * .2;
  for (const dx of [-.42, 0, .42]) b.add(SHAPE.box, bars, at, wx + dx, 1.45, front + .09, .035, .96, .035);
  b.add(SHAPE.box, bars, at, wx, 1.45, front + .09, 1.36, .035, .035);
  b.add(SHAPE.box, 0xcfc8b8, at, wx, .97, front + .1, 1.46, .06, .16);
  const zinc = shade(0x9c9d98, .8 + rand() * .3);
  b.add(SHAPE.box, zinc, at, 0, p.h + (p.gable ? -.03 : .1), front + .32, p.w + .45, .1, .1);
  b.add(SHAPE.box, zinc, at, side * (p.w / 2 - .12), p.h / 2, front + .1, .07, p.h, .07);
  if (rand() < .55) b.add(SHAPE.box, shade(p.wall, rand() < .5 ? .84 : 1.1), at, -side * (p.w / 2 + .012), .7 + rand() * 1.1,
    hz + (rand() - .5) * p.d * .5, .02, .5 + rand() * .8, .8 + rand() * 1.4);
  if (!p.gable) {
    // The flat roof's top surface, which rises towards the front.
    const roof = (dz: number) => p.h + .2 + dz * .07;
    for (let k = 0; k < 4; k++) b.add(SHAPE.box, shade(p.roof, 1.12), at, (k - 1.5) / 4 * p.w + (rand() - .5) * .3,
      roof(0) + .025, hz, .06, .05, p.d + .6, 0, -.07);
    const rx = (rand() - .5) * (p.w - 1.5), rz = (rand() - .5) * (p.d - 1.5);
    b.add(SHAPE.box, shade(0x8a4a2e, .8 + rand() * .3), at, rx, roof(rz) + .008, hz + rz, 1 + rand(), .02, 1.2 + rand(), 0, -.07);
    if (rand() < .45) for (let k = 0; k < 2; k++) {
      const bx = (rand() - .5) * (p.w - 1), bz = (rand() - .5) * (p.d - 1);
      b.add(SHAPE.box, 0x9a5b3e, at, bx, roof(bz) + .06, hz + bz, .22, .1, .11, rand() * TAU);
    }
  }
  if (!p.tree && p.w / 2 + 1.5 < half && rand() < .45) {
    const ex = -side * (p.w / 2 + .7), eh = p.h - .45, ez = hz - p.d * .1, ed = p.d * .55;
    b.add(SHAPE.box, rand() < .5 ? 0xa59e90 : shade(p.wall, .93), at, ex, eh / 2, ez, 1.4, eh, ed);
    b.add(SHAPE.box, shade(0x9a9c99, .8 + rand() * .3), at, ex, eh + .08, ez, 1.7, .06, ed + .3, 0, 0, side * .1);
    b.add(SHAPE.box, pick(rand, DOORS), at, ex, .95, ez + ed / 2 + .02, .75, 1.9, .05);
  }
}

/** One township stand: house or shop, backyard life, boundary wall and the car parked outside. */
function plot(b: Baker, p: Plot, rand: () => number, cars: Baker, parked: ParkedCar[], scenery: Scenery) {
  const at = frame(p.x, p.z, p.yaw), side = rand() < .5 ? -1 : 1;
  const church = p.kind === 'church', shack = p.kind === 'shack';
  const half = (church ? TOWN.spacing - TOWN.street : PLOT) / 2 - .1;
  const hz = church ? 0 : -.5, front = hz + p.d / 2;
  if (p.kind === 'empty') {
    b.add(SHAPE.box, 0x8f7e63, at, 0, .005, 0, PLOT - .6, .03, PLOT - .6);
    for (let i = 0; i < 4; i++) b.add(SHAPE.box, shade(0x9a8f80, .8 + rand() * .3), at,
      (rand() - .5) * 6, .15, (rand() - .5) * 6, .4 + rand() * .8, .3, .4 + rand() * .6, rand() * TAU);
    return;
  }
  // House bodies, with their doors, windows, weathering and dishes, stand in for the real house models.
  const home = p.kind === 'house' ? scenery.houses : b;
  if (p.kind === 'house') {
    const spot = at.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, hz));
    scenery.homes.push({ at: spot, w: p.w, d: p.d, wall: p.wall, roof: p.roof, seed: spotSeed(spot) });
  }
  home.add(SHAPE.box, p.wall, at, 0, p.h / 2, hz, p.w, p.h, p.d);
  if (church) b.add(gable(p.d + .6, 3, p.w + .4, p.wall, p.roof), 0, at, 0, p.h, hz, 1, 1, 1, Math.PI / 2);
  else if (p.gable) home.add(gable(p.w + .1, 1.25, p.d + .6, p.wall, p.roof), 0, at, 0, p.h, hz);
  else home.add(SHAPE.box, p.roof, at, 0, p.h + .14, hz, p.w + .45, .12, p.d + .6, 0, -.07);
  if (shack) {
    b.add(SHAPE.box, shade(p.wall, .7), at, 0, .95, front + .02, .8, 1.9, .04);
    b.add(SHAPE.box, 0x9a8d74, at, side * (p.w / 2 + .02), 1, hz, .04, 1.2, 1.4);
    // Old tyres hold the sheeting down.
    for (const x of [-.8, .9]) b.add(SHAPE.drum, 0x1c1c1c, at, x, p.h + .32, hz + (rand() - .5), .62, .2, .62);
  } else {
    home.add(SHAPE.box, church ? DOOR : pick(rand, DOORS), at, -p.w * .22, 1, front + .03, .9, 2, .06);
    home.add(SHAPE.box, GLASS, at, p.w * .2, 1.45, front + .03, 1.3, .9, .06);
    home.add(SHAPE.box, GLASS, at, side * (p.w / 2 + .03), 1.45, hz - p.d * .15, .06, .9, 1.1);
    home.add(SHAPE.box, rand() < .4 ? 0x8e3b2f : 0xa39a8a, at, -p.w * .1, .09, front + .6, p.w * .7, .18, 1.2);
  }
  if (!shack && !church) weather(home, p, rand, at, side, hz, front, half);
  if (p.kind === 'spaza') {
    b.add(SHAPE.box, 0xe9e5da, at, 0, 2.35, front + .8, p.w + .3, .08, 1.7, 0, .12);
    b.add(SHAPE.box, 0xf3f0e7, at, 0, p.h - .35, front + .06, p.w * .8, .55, .06);
    b.add(SHAPE.box, shade(p.wall, .6), at, 0, p.h - .35, front + .1, p.w * .8, .12, .02);
    b.add(SHAPE.box, 0xc23a2a, at, p.w * .3, .35, front + 1.2, .5, .7, .4);
  }
  if (church) {
    b.add(SHAPE.box, p.wall, at, 0, 4.8, front - 1.3, 2.6, 9.6, 2.6);
    b.add(gable(2.7, 1.6, 2.8, p.wall, p.roof), 0, at, 0, 9.6, front - 1.3);
    b.add(SHAPE.box, 0xf4f1ea, at, 0, 12.2, front - 1.3, .14, 1.8, .14);
    b.add(SHAPE.box, 0xf4f1ea, at, 0, 12.5, front - 1.3, .9, .14, .14);
  }
  if (p.room) {
    const rx = side * (half - 1.35), rz = -half + 1.35;
    b.add(SHAPE.box, shade(p.wall, .9), at, rx, 1.15, rz, 2.5, 2.3, 2.5);
    b.add(SHAPE.box, 0x77797a, at, rx, 2.36, rz, 2.8, .1, 2.8, 0, .06);
    b.add(SHAPE.box, DOOR, at, rx, .95, rz + 1.27, .8, 1.9, .05);
  }
  if (p.tank) {
    const tx = side * Math.min(p.w / 2 + .9, half - .75), tz = front - .9;
    b.add(SHAPE.box, 0x9b5b3e, at, tx, .4, tz, 1.3, .8, 1.3);
    b.add(SHAPE.drum, p.tank, at, tx, 1.65, tz, 1.3, 1.7, 1.3);
  }
  if (p.tree) plant(scenery, at, -side * (half - 1.4), -half + 1.4, p.tree, rand() < .3, .75);
  if (p.washing) {
    const z = -half + .9;
    for (const x of [-1.6, 1.6]) b.add(SHAPE.pole, 0x8e9294, at, x, 1, z, .08, 2, .08);
    b.add(SHAPE.box, 0xd0d0cc, at, 0, 1.92, z, 3.2, .02, .02);
    for (const x of [-1.05, 0, 1.05]) b.add(SHAPE.box, pick(rand, LAUNDRY), at, x + (rand() - .5) * .3, 1.5, z,
      .5 + rand() * .2, .6 + rand() * .3, .03);
  }
  if (p.dish) home.add(SHAPE.drum, 0xdcdcd8, at, -side * (p.w / 2 - .5), p.h + .5, front - .4, .8, .06, .8, 0, -1);
  if (p.fence) {
    const h = p.fence === 1 ? 1.1 : 1.7, t = p.fence === 1 ? .18 : .06;
    const hex = p.fence === 2 ? 0x3b3e40 : rand() < .5 ? 0x9c5a3c : shade(p.wall, .88), run = half - 1.3;
    b.add(SHAPE.box, hex, at, 0, h / 2, -half, half * 2, h, t);
    for (const s of [-1, 1]) {
      b.add(SHAPE.box, hex, at, s * half, h / 2, 0, t, h, half * 2);
      b.add(SHAPE.box, hex, at, s * (half + 1.3) / 2, h / 2, half, run, h, t);
    }
  }
  if (p.car) {
    const spot = at.clone().multiply(frame(side * 1.4, half + 1.5, Math.PI / 2));
    car(cars, spot, p.car); parked.push({ at: spot, lod: 'far' });
  }
}

/** Event-field dressing behind the barrier crowd. */
function prop(b: Baker, p: Prop, rand: () => number, scenery: Scenery) {
  const at = frame(p.x, p.z, p.yaw);
  switch (p.kind) {
    case 'gazebo': {
      for (const x of [-1.45, 1.45]) for (const z of [-1.45, 1.45]) b.add(SHAPE.box, 0xd9d9d6, at, x, 1.3, z, .07, 2.6, .07);
      b.add(SHAPE.canopy, p.colour, at, 0, 3.05, 0, 3.1, .9, 3.1);
      b.add(SHAPE.box, p.colour, at, 0, 2.5, 0, 3.12, .2, 3.12);
      b.add(SHAPE.box, 0xe9e6dc, at, 0, .37, .5, 1.7, .74, .75);
      // Camp chairs behind the table face the pit (local +Z).
      for (let k = 0; k < 2 + p.variant; k++) {
        const x = -.9 + k * .9, hex = pick(rand, CHAIRS);
        b.add(SHAPE.box, hex, at, x, .45, -.6, .52, .1, .5);
        b.add(SHAPE.box, hex, at, x, .75, -.85, .52, .55, .06);
      }
      b.add(SHAPE.box, rand() < .5 ? 0x2f69b3 : 0xe9e9e4, at, 1.2, .21, 1.1, .6, .42, .42);
      return;
    }
    case 'braai':
      for (const x of [-.42, .42]) for (const z of [-.22, .22]) b.add(SHAPE.box, p.colour, at, x, .4, z, .05, .8, .05);
      b.add(SHAPE.box, p.colour, at, 0, .9, 0, 1, .26, .6);
      b.add(SHAPE.box, 0xc4542a, at, 0, 1.035, 0, .9, .03, .5);
      b.add(SHAPE.drum, 0x3c6e47, at, .85, .3, 0, .36, .6, .36);
      b.add(SHAPE.box, 0xb8936a, at, -.95, .37, .3, .8, .74, .5);
      return;
    case 'speakers':
      for (const x of [-.6, .6]) {
        b.add(SHAPE.box, p.colour, at, x, .8, 0, .8, 1.6, .7);
        b.add(SHAPE.box, p.colour, at, x, 1.92, 0, .7, .64, .6);
        b.add(SHAPE.drum, 0x3a3b3d, at, x, .62, .36, .56, .04, .56, 0, Math.PI / 2);
        b.add(SHAPE.drum, 0x3a3b3d, at, x, 1.92, .31, .3, .04, .3, 0, Math.PI / 2);
      }
      b.add(SHAPE.box, 0xd2a321, at, 0, .35, -1.1, 1, .7, .6);
      return;
    case 'loo':
      b.add(SHAPE.box, p.colour, at, 0, 1.1, 0, .95, 2.2, .95);
      b.add(SHAPE.box, 0xeeeeea, at, 0, 2.26, 0, 1.05, .12, 1.05);
      b.add(SHAPE.box, shade(p.colour, .75), at, 0, 1, .48, .62, 1.8, .03);
      return;
    case 'car': car(b, at, p.colour, p.variant === 1); return;
    case 'tree': plant(scenery, at, 0, 0, p.colour, p.variant === 1, p.scale); return;
  }
}

/** Wooden poles with two sagging wires per span. */
function powerLine(bakerAt: (x: number, z: number) => Baker, line: PowerLine) {
  const n = line.poles.length, top = 8.5;
  for (let i = 0; i < n; i++) {
    const p = line.poles[i], b = bakerAt(p.x, p.z);
    const prev = line.poles[line.closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const next = line.poles[line.closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    b.add(SHAPE.pole, WOOD, IDENTITY, p.x, 4.6, p.z, .24, 9.2, .24);
    b.add(SHAPE.box, WOOD, IDENTITY, p.x, top + .1, p.z, 1.6, .12, .12, Math.atan2(next.x - prev.x, next.z - prev.z));
    if (i === n - 1 && !line.closed) continue;
    const q = line.poles[(i + 1) % n], yaw = Math.atan2(q.x - p.x, q.z - p.z);
    for (const o of [-.65, .65]) {
      const ax = p.x + Math.cos(yaw) * o, az = p.z - Math.sin(yaw) * o;
      const cx = q.x + Math.cos(yaw) * o, cz = q.z - Math.sin(yaw) * o;
      const mx = (ax + cx) / 2, mz = (az + cz) / 2;
      rod(b, ax, top, az, mx, top - .45, mz, .06, 0x1d1d1d);
      rod(b, mx, top - .45, mz, cx, top, cz, .06, 0x1d1d1d);
    }
  }
}

/** Ring road, gate footpaths, the dusty pitch, landmarks and the mine dumps. */
function landmarks(bakerAt: (x: number, z: number) => Baker, layout: YardLayout, yardField: boolean) {
  const event = bakerAt(0, 0), ring = (inner: number, outer: number, y: number, hex: number) =>
    event.add(template(new THREE.RingGeometry(inner, outer, 160, 1).rotateX(-Math.PI / 2)), hex, IDENTITY, 0, y, 0);
  const { radius, width } = RING_ROAD;
  ring(radius - width / 2 - 1.4, radius + width / 2 + 1.4, .004, 0x8f7f66);
  ring(radius - width / 2, radius + width / 2, .012, TAR);
  for (let i = 0; i < 120; i++) {
    const a = i / 120 * TAU;
    event.add(SHAPE.box, 0xd8d2bf, IDENTITY, Math.sin(a) * radius, .025, Math.cos(a) * radius, .14, .02, 2.2, a + Math.PI / 2);
  }
  if (yardField) {
    for (const g of GATE_ANGLES) event.add(SHAPE.box, 0x9a8b70, IDENTITY, Math.sin(g) * 73.5, -.012, Math.cos(g) * 73.5, 3.6, .04, 66, g);
    const pitch = bakerAt(PITCH.x, PITCH.z);
    pitch.add(SHAPE.box, 0xa08766, IDENTITY, PITCH.x, -.012, PITCH.z, PITCH.width, .04, PITCH.length);
    pitch.add(SHAPE.box, 0xd8d2c0, IDENTITY, PITCH.x, .01, PITCH.z, .12, .01, PITCH.length);
    for (const s of [-1, 1]) {
      const x = PITCH.x + s * PITCH.width / 2;
      for (const z of [-3.5, 3.5]) pitch.add(SHAPE.box, 0xeeeeea, IDENTITY, x, 1.1, PITCH.z + z, .1, 2.2, .1);
      pitch.add(SHAPE.box, 0xeeeeea, IDENTITY, x, 2.2, PITCH.z, .1, .1, 7.1);
    }
  }
  const mast = bakerAt(CELL_MAST.x, CELL_MAST.z);
  mast.add(SHAPE.dump, 0x9a9d9e, IDENTITY, CELL_MAST.x, 15, CELL_MAST.z, 1.6, 30, 1.6);
  mast.add(SHAPE.box, 0x8a8d8e, IDENTITY, CELL_MAST.x, 26.5, CELL_MAST.z, 3, .2, 3);
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * TAU;
    mast.add(SHAPE.box, 0xe6e6e2, IDENTITY, CELL_MAST.x + Math.sin(a) * 1.1, 28, CELL_MAST.z + Math.cos(a) * 1.1, .4, 2, .25, a);
  }
  const tower = bakerAt(WATER_TOWER.x, WATER_TOWER.z);
  for (const x of [-3, 3]) for (const z of [-3, 3]) tower.add(SHAPE.box, 0x8c8a84, IDENTITY, WATER_TOWER.x + x, 8, WATER_TOWER.z + z, .4, 16, .4);
  tower.add(SHAPE.drum, 0xd5d2c6, IDENTITY, WATER_TOWER.x, 19, WATER_TOWER.z, 12, 6, 12);
  for (const m of layout.mesas) bakerAt(m.x, m.z).add(SHAPE.dump, 0xcdbb8b, IDENTITY, m.x, m.height / 2, m.z, m.radius * 2, m.height, m.radius * 2);
}

/** Large-scale dry Highveld earth: grass, red soil, a trampled event field and walked-in paths. */
export function paintYardEarth(pixels = 1024) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = pixels;
  const ctx = canvas.getContext('2d')!, rand = seeded(311), metre = pixels / EARTH_SIZE, mid = pixels / 2;
  const px = (v: number) => mid + v * metre;
  ctx.fillStyle = '#786d56'; ctx.fillRect(0, 0, pixels, pixels);
  const tones = [[138, 132, 86], [110, 112, 70], [142, 106, 76], [161, 148, 120], [96, 86, 66]];
  for (let i = 0; i < 520; i++) {
    const x = rand() * pixels, y = rand() * pixels, radius = 6 + rand() ** 2 * 90;
    const [r, g, b] = pick(rand, tones), alpha = .18 + rand() * .3;
    const fill = ctx.createRadialGradient(x, y, 0, x, y, radius);
    fill.addColorStop(0, `rgba(${r},${g},${b},${alpha})`); fill.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = fill; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  const field = ctx.createRadialGradient(mid, mid, 30 * metre, mid, mid, 96 * metre);
  field.addColorStop(0, 'rgba(170,152,121,.7)'); field.addColorStop(.55, 'rgba(160,143,114,.5)');
  field.addColorStop(1, 'rgba(160,143,114,0)');
  ctx.fillStyle = field; ctx.fillRect(0, 0, pixels, pixels);
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const a = rand() * TAU, bend = (rand() - .5) * .5, inner = 44, outer = 108 + rand() * 30, middle = (inner + outer) / 2;
    ctx.strokeStyle = `rgba(176,160,128,${.3 + rand() * .25})`; ctx.lineWidth = 1.6 + rand() * 1.4;
    ctx.beginPath(); ctx.moveTo(px(Math.sin(a) * outer), px(Math.cos(a) * outer));
    ctx.quadraticCurveTo(px(Math.sin(a + bend) * middle), px(Math.cos(a + bend) * middle), px(Math.sin(a) * inner), px(Math.cos(a) * inner));
    ctx.stroke();
  }
  for (let i = 0; i < 30000; i++) {
    ctx.fillStyle = rand() < .5 ? 'rgba(196,182,150,.16)' : 'rgba(58,50,38,.16)';
    ctx.fillRect(rand() * pixels, rand() * pixels, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export interface YardWorldOptions { earth?: THREE.Texture; smoke?: THREE.Texture; layout?: YardLayout; yardField?: boolean }
/** Real house and tree models (public/assets/models/yard-scenery/<id>.glb), built by scripts/build-yard-scenery.mjs
 *  (houses, acacia) and scripts/build-yard-trees.mjs (textured broadleaf trees). */
export const YARD_SCENERY_MODELS = [
  'house-c', 'house-h', 'house-i', 'house-m',
  'tree-common-1', 'tree-common-2', 'tree-common-3', 'tree-common-4', 'tree-common-5', 'acacia',
] as const;
/** A house (house-*), broadleaf tree (tree-*) or the acacia: centred, base at y = 0, front on +Z. */
export interface YardSceneryModel { id: string; model: THREE.Object3D }
/** Prepared Yard car models (public/assets/models/yard-cars/<id>-mid|far.glb). */
export const YARD_CAR_MODELS = [
  'csl', 'golf-mk1', 'm1', 'e30-evo2', 'e30-sport-evo', 'e30-dtm', 'e30-pandem-kit', 'm2-adro', 'm2-vorsteiner',
  'm2-cs', 'e34-zomboid', 'e30-baur', 'e24', 'e39', 'e30-1986', 'm5-e34', '2002-turbo', 'crafter', 'golf-gti',
  'hiace-2005', 'hiace-2013', 'hiace-h100', 'hiace-ambulance', 'hilux', 'hilux-1983', 'corolla-e80',
  'lowpoly-sedan', 'lowpoly-wagon', 'isuzu-elf', 'defender-130', 'range-rover-svr', 'triple-e',
  'land-cruiser', 'patrol', 'g65', 'sierra',
] as const;
/** Mid (event field, traffic) and far (township plots) LODs of one car, nose on +Z, grounded at y = 0. */
export interface YardCarModel { id?: string; mid: THREE.Object3D; far: THREE.Object3D }
/** Minibus models that also drive the ring-road taxi slots. */
export const TAXI_MODELS: ReadonlySet<string> = new Set(['hiace-2005', 'hiace-2013', 'hiace-h100']);
interface ParkedCar { at: THREE.Matrix4; lod: 'mid' | 'far' }
interface Part { mesh: THREE.InstancedMesh; index: number; local?: THREE.Matrix4 }
/** A ring-road vehicle: `s` metres travelled at speed `v`, cruising near `desired` (m/s). */
interface Traveller {
  parts: Part[]; taxi: boolean; lane: number; radius: number; start: number; direction: number;
  length: number; desired: number; phase: number; s: number; v: number;
}
/** Car following (intelligent driver model): gentle acceleration, comfortable braking, a time gap. */
const FOLLOW = { accel: 1.2, brake: 2, headway: 1.4, standstill: 4, hardest: 6, step: 1 / 30 } as const;
/** Largest footprint (m) that fits a parking bay; the Crafter is 5.99 m long. Trucks and motorhomes only drive. */
export const PARK = { length: 6.2, width: 2.5 } as const;
/** Beyond this distance (m) from the pit, a car sits outside the sun's ±38 m shadow box (scene.ts),
 *  even along the light direction, so casting a shadow only costs shadow-pass time. */
const SHADOW_REACH = 108;
/** BMW models that look broken parked up close; they only drive the ring road. */
export const NO_PARK: ReadonlySet<string> = new Set([
  'csl', 'm1', 'e30-evo2', 'e30-sport-evo', 'e30-dtm', 'e30-pandem-kit', 'm2-adro', 'm2-vorsteiner',
  'm2-cs', 'e34-zomboid', 'e30-baur', 'e24', 'e39', 'e30-1986', 'm5-e34', '2002-turbo',
]);

/** One InstancedMesh per sub-mesh of a model, sharing its geometry and material. */
function instance(model: THREE.Object3D, count: number, name: string) {
  model.updateMatrixWorld(true);
  const parts: { mesh: THREE.InstancedMesh; local: THREE.Matrix4 }[] = [];
  model.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const mesh = new THREE.InstancedMesh(o.geometry, o.material, count);
    mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = o.castShadow; mesh.receiveShadow = true;
    parts.push({ mesh, local: o.matrixWorld.clone() });
  });
  return parts;
}

export class YardWorld {
  readonly root = new THREE.Group();
  /** Baked static vertex count, for the performance budget. */
  readonly vertices: number;
  private traffic: Traveller[] = [];
  private trafficMeshes: THREE.InstancedMesh[] = [];
  private parked: ParkedCar[] = [];
  private boxCars?: THREE.Mesh;
  private boxTraffic?: THREE.InstancedMesh;
  private boxTaxis?: THREE.InstancedMesh;
  private carModels?: THREE.Group;
  private homes: HouseSpot[] = [];
  private plants: TreeSpot[] = [];
  private standIns: { houses?: THREE.Mesh; trees?: THREE.Mesh } = {};
  private sceneryModels?: THREE.Group;
  private smoke: { sprite: THREE.Sprite; x: number; z: number; offset: number }[] = [];
  private positions: { x: number; z: number; yaw: number; lane: number; speed: number }[] = [];
  private dummy = new THREE.Object3D();
  private time = 0;

  constructor({ earth, smoke, layout = YARD, yardField = true }: YardWorldOptions = {}) {
    this.root.name = 'Lived-in Yard';
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(EARTH_SIZE, EARTH_SIZE),
      new THREE.MeshStandardMaterial({ map: earth ?? null, color: earth ? 0xffffff : 0x776c55, roughness: .98 }));
    ground.name = 'Yard earth'; ground.rotation.x = -Math.PI / 2; ground.position.y = -.04; ground.receiveShadow = true;
    this.root.add(ground);

    // Chunks let the camera cull the township quarters it is not looking at.
    const bakers = new Map<string, Baker>();
    const bakerAt = (x: number, z: number) => {
      const d = Math.hypot(x, z);
      const key = d > 280 ? 'horizon' : d < 100 ? 'event field'
        : `township ${Math.floor((Math.atan2(x, z) + Math.PI) / (Math.PI / 2)) % 4}`;
      let baker = bakers.get(key);
      if (!baker) { baker = new Baker(); bakers.set(key, baker); }
      return baker;
    };
    const rand = seeded(4242);
    landmarks(bakerAt, layout, yardField);
    for (const s of layout.streets) bakerAt(s.x, s.z).add(SHAPE.box, s.tar ? TAR : GRAVEL, IDENTITY,
      s.x, s.tar ? -.005 : -.01, s.z, TOWN.street, .05, s.length, s.yaw);
    // Parked cars bake separately: the boxes stand in until the real car models load.
    const boxCars = new Baker();
    const scenery: Scenery = { houses: new Baker(), trees: new Baker(), homes: this.homes, plants: this.plants };
    for (const p of layout.plots) plot(bakerAt(p.x, p.z), p, rand, boxCars, this.parked, scenery);
    for (const p of layout.props) {
      if (p.kind !== 'car') { prop(bakerAt(p.x, p.z), p, rand, scenery); continue; }
      const at = frame(p.x, p.z, p.yaw);
      car(boxCars, at, p.colour, p.variant === 1); this.parked.push({ at, lod: 'mid' });
    }
    for (const line of layout.lines) powerLine(bakerAt, line);

    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 });
    let vertices = 0;
    for (const [name, baker] of bakers) {
      const geometry = baker.merge();
      if (!geometry) continue;
      vertices += geometry.getAttribute('position').count;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `Yard ${name}`; mesh.matrixAutoUpdate = false;
      this.root.add(mesh);
    }
    const boxes = boxCars.merge();
    if (boxes) {
      vertices += boxes.getAttribute('position').count;
      this.boxCars = new THREE.Mesh(boxes, material);
      this.boxCars.name = 'Yard parked cars (stand-ins)'; this.boxCars.matrixAutoUpdate = false;
      this.root.add(this.boxCars);
    }
    for (const [key, baker] of [['houses', scenery.houses], ['trees', scenery.trees]] as const) {
      const geometry = baker.merge();
      if (!geometry) continue;
      vertices += geometry.getAttribute('position').count;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = 'Yard ' + key + ' (stand-ins)'; mesh.matrixAutoUpdate = false;
      this.root.add(mesh); this.standIns[key] = mesh;
    }
    this.vertices = vertices;

    // Two lanes of slow ring-road traffic, keeping left. Each driver has their own pace and
    // follows the car ahead, so traffic bunches behind slow taxis instead of turning like a wheel.
    const lanes = [
      { radius: RING_ROAD.radius - 1.75, direction: 1 },
      { radius: RING_ROAD.radius + 1.75, direction: -1 },
    ];
    const plan = lanes.flatMap((lane, l) => Array.from({ length: 7 }, (_, k) => {
      const taxi = k % 3 === 1;
      return { ...lane, lane: l, taxi, start: (k + (rand() - .5) * .4) / 7 * TAU + l * .2, colour: pick(rand, CARS),
        desired: taxi ? 5.2 + rand() * .6 : 5.6 + rand() * 1.2, phase: rand() * TAU };
    }));
    const trafficMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .15 });
    for (const isTaxi of [false, true]) {
      const shapes = new Baker();
      if (isTaxi) taxi(shapes, IDENTITY); else car(shapes, IDENTITY, 0xffffff);
      const riders = plan.filter(v => v.taxi === isTaxi), geometry = shapes.merge()!;
      const mesh = new THREE.InstancedMesh(geometry, trafficMaterial, riders.length);
      mesh.name = isTaxi ? 'Ring-road taxis' : 'Ring-road cars'; mesh.frustumCulled = false;
      riders.forEach((v, index) => {
        mesh.setColorAt(index, tint.setHex(isTaxi ? 0xffffff : v.colour));
        this.traffic.push({ parts: [{ mesh, index }], taxi: isTaxi, lane: v.lane, radius: v.radius, start: v.start,
          direction: v.direction, length: isTaxi ? 5 : 4.6, desired: v.desired, phase: v.phase, s: 0, v: v.desired });
      });
      if (!isTaxi) this.boxTraffic = mesh; else this.boxTaxis = mesh;
      this.trafficMeshes.push(mesh); this.root.add(mesh);
    }

    if (smoke) {
      const braais = layout.props.filter(p => p.kind === 'braai');
      braais.forEach((b, i) => {
        for (let k = 0; k < SMOKE_PER_BRAAI; k++) {
          const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: smoke, transparent: true, depthWrite: false, opacity: 0, color: 0xd8d4cc, rotation: rand() * TAU,
          }));
          sprite.name = 'Braai smoke';
          this.smoke.push({ sprite, x: b.x, z: b.z, offset: k * SMOKE_LIFE / SMOKE_PER_BRAAI + i * 1.37 });
          this.root.add(sprite);
        }
      });
    }
    this.pose();
  }
  /** Swap the box stand-ins for instanced real car models: parked cars and ring-road sedans.
   * Taxis switch to HiAce models (TAXI_MODELS) with a gold stripe when any load; otherwise they stay boxes. */
  useCarModels(models: YardCarModel[]) {
    if (!models.length || this.carModels) return null;
    const group = new THREE.Group(); group.name = 'Yard cars'; this.carModels = group;
    const sizes = models.map(m => new THREE.Box3().setFromObject(m.mid).getSize(new THREE.Vector3()));
    const bays = models.flatMap((model, m) => sizes[m].z <= PARK.length && sizes[m].x <= PARK.width
      && !(model.id && NO_PARK.has(model.id)) ? [m] : []);
    const parkable = bays.length ? bays : models.map((_, m) => m);
    const rand = seeded(7319), choice = this.parked.map(() => parkable[Math.floor(rand() * parkable.length)]);
    for (const [m, model] of models.entries()) for (const lod of ['mid', 'far'] as const) {
      const spots = this.parked.filter((p, i) => choice[i] === m && p.lod === lod);
      if (!spots.length) continue;
      for (const { mesh, local } of instance(model[lod], spots.length, `Parked cars (${lod})`)) {
        spots.forEach((s, i) => mesh.setMatrixAt(i, placed.multiplyMatrices(s.at, local)));
        if (lod === 'far' || spots.every(s => Math.hypot(s.at.elements[12], s.at.elements[14]) > SHADOW_REACH)) mesh.castShadow = false;
        group.add(mesh);
      }
    }
    if (this.boxCars) this.boxCars.visible = false;
    const sedans = this.traffic.filter(v => !v.taxi), pickModel = sedans.map(() => Math.floor(rand() * models.length));
    for (const [m, model] of models.entries()) {
      const riders = sedans.filter((_, i) => pickModel[i] === m);
      if (!riders.length) continue;
      // Following distance uses the real body length, so a truck does not swallow the car behind it.
      for (const v of riders) { v.parts = []; v.length = sizes[m].z; }
      for (const { mesh, local } of instance(model.mid, riders.length, 'Ring-road cars')) {
        mesh.castShadow = RING_ROAD.radius - 1.75 <= SHADOW_REACH;
        riders.forEach((v, index) => v.parts.push({ mesh, index, local }));
        this.trafficMeshes.push(mesh); group.add(mesh);
      }
    }
    if (this.boxTraffic) this.boxTraffic.visible = false;
    const vans = models.filter(m => m.id && TAXI_MODELS.has(m.id));
    if (vans.length) {
      const taxis = this.traffic.filter(v => v.taxi), pickVan = taxis.map(() => Math.floor(rand() * vans.length));
      const gold = new THREE.MeshStandardMaterial({ color: 0xc69a39, roughness: .5, metalness: .3 });
      for (const [m, van] of vans.entries()) {
        const riders = taxis.filter((_, i) => pickVan[i] === m);
        if (!riders.length) continue;
        for (const v of riders) v.parts = [];
        for (const { mesh, local } of instance(van.mid, riders.length, 'Ring-road taxis')) {
          mesh.castShadow = RING_ROAD.radius - 1.75 <= SHADOW_REACH;
          riders.forEach((v, index) => v.parts.push({ mesh, index, local }));
          this.trafficMeshes.push(mesh); group.add(mesh);
        }
        // The familiar gold stripe along the flanks, at belt height.
        const box = new THREE.Box3().setFromObject(van.mid), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
        const band = new THREE.InstancedMesh(new THREE.BoxGeometry(size.x + .03, .12, size.z * .86), gold, riders.length);
        band.name = 'Ring-road taxi stripes'; band.frustumCulled = false;
        const local = new THREE.Matrix4().makeTranslation(centre.x, box.min.y + size.y * .45, centre.z);
        riders.forEach((v, index) => v.parts.push({ mesh: band, index, local }));
        this.trafficMeshes.push(band); group.add(band);
      }
      if (this.boxTaxis) this.boxTaxis.visible = false;
    }
    this.root.add(group);
    this.pose();
    return group;
  }
  /** Swap the stand-in houses and trees for instanced models. Parts named YardWall, YardRoof and YardLeaves are
   *  white and take each plot's colours; other parts keep their own. A set with no loaded model keeps its stand-ins. */
  useScenery(models: YardSceneryModel[]) {
    if (this.sceneryModels) return null;
    const homes = models.filter(m => m.id.startsWith('house-')), leafy = models.filter(m => m.id.startsWith('tree-'));
    const acacia = models.find(m => m.id === 'acacia');
    if (!homes.length && !leafy.length) return null;
    const group = new THREE.Group(); group.name = 'Yard scenery'; this.sceneryModels = group;
    const sizeOf = (m: YardSceneryModel) => new THREE.Box3().setFromObject(m.model).getSize(new THREE.Vector3());
    const fill = (model: YardSceneryModel, spots: { at: THREE.Matrix4; tints: Record<string, number> }[], name: string) => {
      if (!spots.length) return;
      for (const { mesh, local } of instance(model.model, spots.length, name)) {
        const part = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).name;
        spots.forEach((s, i) => {
          mesh.setMatrixAt(i, placed.multiplyMatrices(s.at, local));
          const hex = s.tints[part];
          if (hex !== undefined) mesh.setColorAt(i, tint.setHex(hex));
        });
        mesh.castShadow = false;
        group.add(mesh);
      }
    };
    if (homes.length) {
      const sizes = homes.map(sizeOf);
      homes.forEach((home, m) => fill(home, this.homes.flatMap(h => {
        if (h.seed % homes.length !== m) return [];
        // Fit the stand's footprint; height follows the width so the roof keeps its pitch.
        const s = sizes[m], k = h.w / s.x;
        return [{ at: h.at.clone().multiply(new THREE.Matrix4().makeScale(k, k, h.d / s.z)),
          tints: { YardWall: h.wall, YardRoof: h.roof } }];
      }), 'Yard houses'));
      if (this.standIns.houses) this.standIns.houses.visible = false;
    }
    if (leafy.length) {
      const kinds = acacia ? [...leafy, acacia] : leafy, sizes = kinds.map(sizeOf);
      kinds.forEach((kind, m) => fill(kind, this.plants.flatMap(t => {
        const choice = t.wide && acacia ? kinds.length - 1 : t.seed % leafy.length;
        if (choice !== m) return [];
        // The acacia's flat crown already spreads; the rounder broadleaf trees get a wider stance.
        const tall = kind === acacia ? 4.5 : 6, spread = kind === acacia ? 1 : 1.4, k = tall * t.scale / sizes[m].y;
        const at = t.at.clone().multiply(new THREE.Matrix4().makeRotationY(t.seed % 628 / 100))
          .multiply(new THREE.Matrix4().makeScale(k * spread, k, k * spread));
        return [{ at, tints: { YardLeaves: t.colour } }];
      }), 'Yard trees'));
      if (this.standIns.trees) this.standIns.trees.visible = false;
    }
    this.root.add(group);
    return group;
  }
  update(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(dt, .1);
    const steps = Math.ceil(dt / FOLLOW.step - 1e-9);
    for (let i = 0; i < steps; i++) { this.time += dt / steps; this.drive(dt / steps); }
    this.pose();
  }
  reset() {
    this.time = 0;
    for (const v of this.traffic) { v.s = 0; v.v = v.desired; }
    this.pose();
  }
  /** Current ring-road vehicle positions and speeds. */
  vehicles() { return this.positions.map(p => ({ ...p })); }
  /** Metres along the lane in the direction of travel. */
  private along(v: Traveller) { return v.direction * v.start * v.radius + v.s; }
  private drive(dt: number) {
    const accel = this.traffic.map(v => {
      // Each driver's pace drifts slowly, as people ease off and speed up again.
      const want = v.desired * (1 + .12 * Math.sin(this.time * .07 + v.phase));
      const lap = TAU * v.radius;
      let gap = Infinity, closing = 0;
      for (const o of this.traffic) {
        if (o === v || o.lane !== v.lane) continue;
        const d = ((this.along(o) - this.along(v)) % lap + lap) % lap - (o.length + v.length) / 2;
        if (d < gap) { gap = d; closing = v.v - o.v; }
      }
      const wanted = FOLLOW.standstill + v.v * FOLLOW.headway + v.v * closing / (2 * Math.sqrt(FOLLOW.accel * FOLLOW.brake));
      const a = FOLLOW.accel * (1 - (v.v / want) ** 4 - (Math.max(0, wanted) / Math.max(.1, gap)) ** 2);
      return Math.max(-FOLLOW.hardest, a);
    });
    this.traffic.forEach((v, i) => { v.v = Math.max(0, v.v + accel[i] * dt); v.s += v.v * dt; });
  }
  private pose() {
    this.positions = this.traffic.map(v => {
      const a = v.start + v.direction * v.s / v.radius;
      const x = Math.sin(a) * v.radius, z = Math.cos(a) * v.radius, yaw = a + v.direction * Math.PI / 2;
      this.dummy.position.set(x, 0, z); this.dummy.rotation.set(0, yaw, 0); this.dummy.updateMatrix();
      for (const part of v.parts)
        part.mesh.setMatrixAt(part.index, part.local ? placed.multiplyMatrices(this.dummy.matrix, part.local) : this.dummy.matrix);
      return { x, z, yaw, lane: v.lane, speed: v.v };
    });
    for (const mesh of this.trafficMeshes) mesh.instanceMatrix.needsUpdate = true;
    for (const s of this.smoke) {
      const t = (this.time + s.offset) % SMOKE_LIFE, age = t / SMOKE_LIFE;
      s.sprite.position.set(s.x + WIND.x * t, 1.15 + t * .5, s.z + WIND.z * t);
      s.sprite.scale.setScalar(.5 + age * 2.8);
      s.sprite.material.opacity = Math.sin(age * Math.PI) * .3;
    }
  }
}
