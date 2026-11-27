import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshStandardMaterial } from 'three';
import { YardWalkers, WALK, LOOP, loopPoint, walkBlocks } from '../src/yard-walkers.ts';
import { PLOT, RING_ROAD, YARD } from '../src/yard-layout.ts';

/** A stand-in person: body with two relative stride targets, plus a head without morphs. */
function person() {
  const g = new Group(), geometry = new BoxGeometry(.5, 1.5, .3);
  const n = geometry.getAttribute('position').count;
  geometry.morphAttributes.position = [new Float32BufferAttribute(new Float32Array(n * 3), 3), new Float32BufferAttribute(new Float32Array(n * 3), 3)];
  geometry.morphTargetsRelative = true;
  const body = new Mesh(geometry, new MeshStandardMaterial()); body.position.y = .75;
  const head = new Mesh(new BoxGeometry(.3, .3, .3), new MeshStandardMaterial()); head.position.y = 1.65;
  g.add(body, head); return g;
}

test('the walking loop is continuous and its heading follows the path', () => {
  const step = .05;
  for (let u = 0; u < LOOP; u += step) {
    const a = loopPoint(u), b = loopPoint(u + step);
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    assert.ok(d <= step + 1e-9 && d > step * .9, `jump at ${u}: ${d}`);
    assert.ok(((b.x - a.x) * a.dx + (b.z - a.z) * a.dz) / d > .99, `heading at ${u}`);
  }
});

test('pedestrians walk their blocks at walking pace, clear of plots and the ring road', () => {
  const walkers = new YardWalkers([person(), person(), person()]);
  let instances = 0;
  walkers.root.traverse(o => { if (o instanceof InstancedMesh) instances += o.count; });
  assert.equal(instances, WALK.count * 2, 'a body and a head per pedestrian');
  assert.ok(walkBlocks().length > 20, 'enough blocks to spread out');
  const start = walkers.people(), seen = start.map(() => [0, 0]);
  let before = start, dt = .05;
  for (let t = 0; t < 120; t++) {
    walkers.update(dt);
    const now = walkers.people();
    now.forEach((p, i) => {
      const moved = Math.hypot(p.x - before[i].x, p.z - before[i].z);
      assert.ok(moved > 0 && moved <= WALK.fast * dt + 1e-6, `pedestrian ${i} moved ${moved} m in ${dt} s`);
      // Facing the way they walk.
      assert.ok(((p.x - before[i].x) * Math.sin(p.yaw) + (p.z - before[i].z) * Math.cos(p.yaw)) / moved > .98, 'faces forward');
      assert.ok(Math.hypot(p.x, p.z) > RING_ROAD.radius + RING_ROAD.width / 2 + 3, 'off the ring road');
      if (t % 10 === 0) for (const plot of YARD.plots)
        assert.ok(Math.abs(p.x - plot.x) > PLOT / 2 || Math.abs(p.z - plot.z) > PLOT / 2, 'not walking through a stand');
      assert.ok(p.stride[0] === 0 || p.stride[1] === 0, 'one step at a time');
      seen[i][0] = Math.max(seen[i][0], p.stride[0]); seen[i][1] = Math.max(seen[i][1], p.stride[1]);
    });
    before = now;
  }
  for (const s of seen) assert.ok(s[0] > .9 && s[1] > .9, `both legs step: ${s}`);
  walkers.reset();
  assert.deepEqual(walkers.people(), start);
});
