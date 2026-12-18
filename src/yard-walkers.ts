import * as THREE from 'three';
import { RING_ROAD, TOWN, YARD, nearLandmark, seeded, type YardLayout } from './yard-layout.ts';

const TAU = Math.PI * 2;
/**
 * Township pedestrians walking loops around their blocks, on the street edge just outside the plots.
 * Speeds are m/s. One stride cycle (two steps) covers `cycle` metres at full scale, matching the baked
 * step length so planted feet barely slide. `lift` is how far a full stride raises the feet, so the body
 * dips by that much while the legs are apart. `inset` is the walking line's distance from the street centre.
 */
export const WALK = { count: 84, slow: .9, fast: 1.2, cycle: 1.05, lift: .036, inset: 2.2, corner: 1.2 } as const;
const S = TOWN.spacing, HALF = S / 2 - WALK.inset, STRAIGHT = 2 * (HALF - WALK.corner);
const SIDE = STRAIGHT + Math.PI * WALK.corner / 2;
export const LOOP = 4 * SIDE;

/** Point and heading `u` metres along a rounded square of half-size HALF about the block centre. */
export function loopPoint(u: number) {
  u = (u % LOOP + LOOP) % LOOP;
  const k = Math.floor(u / SIDE), t = u - k * SIDE, r = WALK.corner;
  let x: number, z: number, heading: number;
  if (t < STRAIGHT) { x = -HALF + r + t; z = -HALF; heading = 0; }
  else { const a = (t - STRAIGHT) / r; x = HALF - r + Math.sin(a) * r; z = -HALF + r - Math.cos(a) * r; heading = a; }
  // Each side is the previous one turned a quarter: (x, z) -> (-z, x).
  for (let i = 0; i < k; i++) [x, z] = [-z, x];
  heading += k * Math.PI / 2;
  return { x, z, dx: Math.cos(heading), dz: Math.sin(heading) };
}

/** Township blocks whose whole walking loop stays clear of the ring road, landmarks and the town edge. */
export function walkBlocks(layout: YardLayout = YARD) {
  const blocks = new Map<string, { x: number; z: number }>();
  for (const p of layout.plots) {
    const x = Math.floor(p.x / S) * S + S / 2, z = Math.floor(p.z / S) * S + S / 2;
    blocks.set(`${x},${z}`, { x, z });
  }
  return [...blocks.values()].filter(b => {
    const near = Math.hypot(Math.max(Math.abs(b.x) - HALF, 0), Math.max(Math.abs(b.z) - HALF, 0));
    const far = Math.hypot(Math.abs(b.x) + HALF, Math.abs(b.z) + HALF);
    return near > RING_ROAD.radius + RING_ROAD.width / 2 + 3.5 && far < TOWN.outer && !nearLandmark(b.x, b.z, HALF);
  });
}

interface Walker { cx: number; cz: number; direction: number; speed: number; scale: number; start: number; s: number; person: number; index: number }
interface Part { mesh: THREE.InstancedMesh; local: THREE.Matrix4 }
const placed = new THREE.Matrix4();

/** Instanced, unrigged people: one InstancedMesh per part, stride blended through two morph targets. */
export class YardWalkers {
  readonly root = new THREE.Group();
  private walkers: Walker[] = [];
  private parts: Part[][] = [];
  private carriers: (THREE.Mesh | null)[] = [];
  private positions: { x: number; z: number; yaw: number; stride: [number, number] }[] = [];
  private dummy = new THREE.Object3D();

  /** `people`: one object per person, nose on +Z and feet at y = 0. */
  constructor(people: THREE.Object3D[], layout: YardLayout = YARD, blocks = walkBlocks(layout), count: number = WALK.count) {
    this.root.name = 'Yard pedestrians';
    const rand = seeded(5150);
    if (!people.length || !blocks.length) return;
    for (let i = 0; i < count; i++) {
      const b = blocks[Math.floor(rand() * blocks.length)];
      this.walkers.push({ cx: b.x, cz: b.z, direction: rand() < .5 ? 1 : -1, speed: WALK.slow + rand() * (WALK.fast - WALK.slow),
        scale: .92 + rand() * .08, start: rand() * LOOP, s: 0, person: i % people.length, index: Math.floor(i / people.length) });
    }
    people.forEach((person, k) => {
      const count = this.walkers.filter(w => w.person === k).length, parts: Part[] = [];
      person.updateMatrixWorld(true);
      const inverse = person.matrixWorld.clone().invert();
      person.traverse(o => {
        if (!(o instanceof THREE.Mesh) || !count) return;
        const mesh = new THREE.InstancedMesh(o.geometry, o.material, count);
        mesh.name = `Yard pedestrian ${k + 1}`; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        parts.push({ mesh, local: inverse.clone().multiply(o.matrixWorld) });
        this.root.add(mesh);
      });
      this.parts.push(parts);
      // All parts of one person share the same two stride targets, so one carrier drives them all.
      const morphed = parts.find(p => (p.mesh.geometry.morphAttributes.position?.length ?? 0) >= 2);
      this.carriers.push(morphed ? new THREE.Mesh(morphed.mesh.geometry) : null);
    });
    this.pose();
  }
  update(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(dt, .1);
    for (const w of this.walkers) w.s += w.speed * dt;
    this.pose();
  }
  reset() { for (const w of this.walkers) w.s = 0; this.pose(); }
  /** Current pedestrian positions, headings and stride weights. */
  people() { return this.positions.map(p => ({ ...p, stride: [...p.stride] as [number, number] })); }
  private pose() {
    this.positions = this.walkers.map(w => {
      const p = loopPoint(w.start + w.direction * w.s), x = w.cx + p.x, z = w.cz + p.z;
      const yaw = Math.atan2(p.dx * w.direction, p.dz * w.direction);
      const step = Math.sin(w.s / (WALK.cycle * w.scale) * TAU), stride: [number, number] = [Math.max(0, step), Math.max(0, -step)];
      this.dummy.position.set(x, -WALK.lift * w.scale * Math.abs(step), z);
      this.dummy.rotation.set(0, yaw, 0); this.dummy.scale.setScalar(w.scale); this.dummy.updateMatrix();
      const carrier = this.carriers[w.person];
      if (carrier?.morphTargetInfluences) { carrier.morphTargetInfluences[0] = stride[0]; carrier.morphTargetInfluences[1] = stride[1]; }
      for (const part of this.parts[w.person]) {
        part.mesh.setMatrixAt(w.index, placed.multiplyMatrices(this.dummy.matrix, part.local));
        if (carrier && (part.mesh.geometry.morphAttributes.position?.length ?? 0) >= 2) part.mesh.setMorphAt(w.index, carrier);
      }
      return { x, z, yaw, stride };
    });
    for (const parts of this.parts) for (const { mesh } of parts) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.morphTexture) mesh.morphTexture.needsUpdate = true;
    }
  }
}

/** Split the citizens asset into one object per person (`citizen-NN` nodes, head and body parts). */
export function splitCitizens(scene: THREE.Object3D) {
  const people = new Map<string, THREE.Group>();
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const match = /citizen-\d+/.exec(o.name) ?? /citizen-\d+/.exec(o.parent?.name ?? '');
    if (!match) return;
    let person = people.get(match[0]);
    if (!person) { person = new THREE.Group(); person.name = match[0]; people.set(match[0], person); }
    const part = new THREE.Mesh(o.geometry, o.material);
    part.name = o.name; part.matrixAutoUpdate = false; part.matrix.copy(o.matrixWorld);
    person.add(part);
  });
  return [...people.keys()].sort().map(k => people.get(k)!);
}
