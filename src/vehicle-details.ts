import * as THREE from 'three';
import { box, cylinder, line, material } from './geometry.ts';

const TAU = Math.PI * 2;

/** Bevelled side profile with actual open arches, extruded across the sedan. */
export function buildLowerBody(body: THREE.Group, paint: THREE.Material, trim: THREE.Material) {
  const profile = new THREE.Shape();
  const radius = 0.455, bottom = 0.47, angle = Math.asin((bottom - 0.39) / radius);
  profile.moveTo(-2.06, bottom);
  for (const axle of [-1.32, 1.35]) {
    profile.lineTo(axle - Math.cos(angle) * radius, bottom);
    profile.absarc(axle, 0.39, radius, Math.PI - angle, angle, true);
  }
  profile.lineTo(2.12, bottom); profile.lineTo(2.12, 0.94);
  profile.lineTo(1.96, 1.035); profile.lineTo(-1.95, 1.005);
  profile.lineTo(-2.06, 0.94); profile.closePath();
  const geometry = new THREE.ExtrudeGeometry(profile, {
    depth: 1.72, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018,
    bevelSegments: 3, steps: 1, curveSegments: 28,
  });
  geometry.translate(0, 0, -0.86); geometry.rotateY(-Math.PI / 2);
  const panel = new THREE.Mesh(geometry, paint);
  panel.name = 'Bevelled body with open wheel arches'; panel.castShadow = panel.receiveShadow = true;
  body.add(panel);
  box(body, [1.38, 0.15, 3.9], [0, 0.46, 0], trim, 0.04);
  for (const side of [-1, 1]) for (const z of [-1.32, 1.35]) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.026, 10, 48, Math.PI), paint);
    lip.rotation.y = Math.PI / 2; lip.position.set(side * 0.875, 0.39, z);
    lip.castShadow = true; body.add(lip);
    const liner = new THREE.Mesh(new THREE.TorusGeometry(0.432, 0.022, 8, 40, Math.PI), trim);
    liner.rotation.y = Math.PI / 2; liner.position.set(side * 0.855, 0.39, z); body.add(liner);
  }
}

export function buildWheels(car: THREE.Group, bump: THREE.Texture) {
  const wheels: THREE.Group[] = [], rolls: THREE.Group[] = [];
  const rubber = new THREE.MeshStandardMaterial({
    color: 0x252729, roughness: 0.87, bumpMap: bump, bumpScale: 0.007,
  });
  const sidewall = material(0x1b1e21, 0.78), alloy = material(0xc6ccd1, 0.23, 0.9);
  const dark = material(0x262b2e, 0.54, 0.6), steel = material(0x7a8288, 0.42, 0.88);
  const caliper = material(0x8c3027, 0.52, 0.45);
  const profile = [
    [0.255, -0.112], [0.305, -0.132], [0.347, -0.119], [0.365, -0.091],
    [0.371, -0.06], [0.371, 0.06], [0.365, 0.091], [0.347, 0.119],
    [0.305, 0.132], [0.255, 0.112],
  ].map(([r, h]) => new THREE.Vector2(r, h));
  const tyreGeometry = new THREE.LatheGeometry(profile, 80);
  const rimGeometry = new THREE.TorusGeometry(0.248, 0.016, 12, 64);
  for (const z of [1.35, -1.32]) for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.87, 0.39, z);
    const roll = new THREE.Group(); pivot.add(roll);
    const tyre = new THREE.Mesh(tyreGeometry, rubber);
    tyre.rotation.z = Math.PI / 2; tyre.castShadow = tyre.receiveShadow = true; roll.add(tyre);
    for (const edge of [-1, 1]) {
      const lip = new THREE.Mesh(rimGeometry, alloy);
      lip.rotation.y = Math.PI / 2; lip.position.x = edge * 0.124; roll.add(lip);
      for (const r of [0.283, 0.316, 0.337]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0025, 4, 64), sidewall);
        rib.rotation.y = Math.PI / 2; rib.position.x = edge * 0.128; roll.add(rib);
      }
    }
    const barrel = cylinder(roll, 0.235, 0.235, 0.20, dark, [0, 0, 0], 64);
    barrel.rotation.z = Math.PI / 2;
    const disc = cylinder(roll, 0.198, 0.198, 0.014, steel, [side * 0.107, 0, 0], 64);
    disc.rotation.z = Math.PI / 2;
    box(pivot, [0.06, 0.16, 0.075], [side * 0.113, 0.03, -0.17], caliper, 0.015);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU;
      const spoke = box(roll, [0.025, 0.17, 0.032], [side * 0.139, Math.cos(a) * 0.15, Math.sin(a) * 0.15], alloy, 0.008);
      spoke.rotation.x = a;
    }
    const hub = cylinder(roll, 0.07, 0.07, 0.032, alloy, [side * 0.15, 0, 0], 40);
    hub.rotation.z = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU;
      const bolt = cylinder(roll, 0.009, 0.009, 0.009, dark, [side * 0.171, Math.cos(a) * 0.048, Math.sin(a) * 0.048], 6);
      bolt.rotation.z = Math.PI / 2;
    }
    wheels.push(pivot); rolls.push(roll); car.add(pivot);
  }
  return { wheels, rolls };
}

export function detailCar(body: THREE.Group, paint: THREE.Material) {
  const trim = material(0x111619, 0.58), chrome = material(0xd1d4d5, 0.18, 0.95);
  const leather = material(0x29282a, 0.94), stitching = material(0x5f5954, 0.95);
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const side of [-1, 1]) {
    // Side crease and lower rocker stay between the wheel openings.
    box(body, [0.022, 0.085, 1.70], [side * 0.886, 0.5, 0], paint, 0.012);
    line(body, v(side * 0.89, 1.015, -1.18), v(side * 0.89, 1.015, 1.13), 0.006, chrome);
    for (const z of [-0.2, 0.86, -1.08]) {
      line(body, v(side * 0.891, 0.60, z), v(side * 0.891, 1.026, z), 0.004, trim);
    }
    const mirror = box(body, [0.222, 0.092, 0.005], [side * 0.98, 1.172, 0.695], chrome, 0.008);
    mirror.castShadow = false;
    // Front and rear glass gaskets, lower window sills.
    line(body, v(side * 0.805, 1.095, 1.033), v(side * 0.716, 1.592, 0.584), 0.013, trim);
    line(body, v(side * 0.8, 1.095, -1.295), v(side * 0.71, 1.585, -0.915), 0.014, trim);
    box(body, [0.57, 0.15, 0.12], [side * 0.43, 1.33, -0.23], leather, 0.045);
    for (let i = -2; i <= 2; i++) {
      line(body, v(side * 0.43 + i * 0.073, 0.78, 0.35), v(side * 0.43 + i * 0.073, 0.78, -0.18), 0.002, stitching);
    }
    // Parked windscreen wipers sit on the raked glass.
    line(body, v(side * 0.32, 1.115, 1.01), v(side * 0.47, 1.195, 0.942), 0.008, trim);
    line(body, v(side * 0.63, 1.197, 0.94), v(side * 0.2, 1.197, 0.94), 0.01, trim);
    for (let row = 0; row < 5; row++) {
      box(body, [0.44, 0.005, 0.004], [side * 0.59, 0.86 + row * 0.031, -2.101], chrome);
    }
  }
  // Bonnet shut-lines and pressed centre ridges.
  for (const x of [-0.68, 0.68]) {
    line(body, v(x, 1.108, 1.0), v(x, 1.108, 1.98), 0.0035, trim);
  }
  for (const x of [-0.42, 0.42]) box(body, [0.012, 0.007, 1.03], [x, 1.108, 1.46], paint, 0.003);
  for (let x = -0.55; x < 0.6; x += 0.085) box(body, [0.035, 0.005, 0.08], [x, 1.111, 0.83], trim);
  // Lamp lens fluting catches highlights instead of looking like flat glowing discs.
  const lens = material(0xced5d4, 0.18, 0.12);
  for (const x of [-0.72, -0.47, 0.47, 0.72]) for (let i = -3; i <= 3; i++) {
    const h = Math.sqrt(0.083 ** 2 - (i * 0.022) ** 2) * 2;
    const rib = box(body, [0.0035, h, 0.003], [x + i * 0.022, 0.94, 2.215], lens);
    rib.castShadow = false;
  }
  const exhaustInside = cylinder(body, 0.047, 0.047, 0.008, trim, [-0.57, 0.38, -2.286], 24);
  exhaustInside.rotation.x = Math.PI / 2;
}
