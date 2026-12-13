import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, SkinnedMesh, Vector3, type Object3D } from 'three';
import { loadModelNode } from '../scripts/load-model-node.mjs';
import { carTops } from '../scripts/car-tops.mjs';
import { FriendRig } from '../src/friend.ts';
import { createCar } from '../src/physics.ts';
import { CREW_SPECIALS, BONNET_HOLD } from '../src/crew-special.ts';
import { RUNNER, runnerWindow } from '../src/friend-runner.ts';

const JOINTS = ['Head', 'Pelvis', 'LFoot', 'RFoot', 'LHand', 'RHand', 'LCalf', 'RCalf', 'LForearm', 'RForearm'];
type Tops = ReturnType<typeof carTops>;

/** Deepest skin vertex below the car's top surface ahead of the windscreen
 * (the cabin and footwell are excluded), and the lowest vertex. */
function measure(friend: FriendRig, socket: Object3D, tops: Tops) {
  let depth = -Infinity, where = '', ground = Infinity;
  const p = new Vector3();
  friend.root.updateMatrixWorld(true);
  friend.root.traverse(o => {
    if (!(o instanceof SkinnedMesh)) return;
    o.skeleton.update();
    const count = o.geometry.getAttribute('position').count;
    for (let v = 0; v < count; v += 9) {
      o.getVertexPosition(v, p); o.localToWorld(p);
      ground = Math.min(ground, p.y);
      socket.worldToLocal(p);
      if (p.z < 1.15 || p.y < .3) continue;
      const h = tops.top(p.x, p.z);
      if (h !== undefined && h - p.y > depth) { depth = h - p.y; where = `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`; }
    }
  });
  return { depth, where, ground };
}

/** The show holds at the climb-in for BONNET_HOLD seconds, then runs on. */
export function climbClock(u: number, returnAt: number) {
  return { climb: Math.min(BONNET_HOLD, Math.max(0, u)),
    elapsed: u < 0 ? returnAt + u : returnAt + 1e-6 + Math.max(0, u - BONNET_HOLD) };
}

test('a friend climbing the bonnet never passes through the car and moves continuously', async () => {
  const { scene, animations } = await loadModelNode('manuel'); scene.animations = animations;
  const friend = new FriendRig((await loadModelNode('performer-manuel')).scene, scene);
  const w = runnerWindow(1), end = CREW_SPECIALS[1].seconds, step = 1 / 60;
  const total = BONNET_HOLD + end - w.returnAt;
  const failures: string[] = [];
  for (const id of ['e30', 'e36', 'bmw-2002', 'e34', 'e30-pandem']) {
    const car = (await loadModelNode(id)).scene, world = new Group(); world.add(car, friend.root);
    const socket = car.getObjectByName('DriverSocket')!;
    car.updateMatrixWorld(true); friend.attach(socket); friend.reset();
    const tops = carTops(socket);
    for (const x of [-.6, 0, .6]) {
      const s = createCar();
      Object.assign(s.special, { active: true, index: 1, started: 1, elapsed: w.returnAt - .2 });
      Object.assign(s.special.foot, { show: 1, active: true, home: true, x, z: s.footprint.halfLength + RUNNER.radius + .01,
        yaw: Math.PI, speed: 0, phase: .25, bonnet: true, aboard: true, climb: 0 });
      let previous: Vector3[] | null = null, worst = { depth: -Infinity, where: '', u: 0 }, ground = Infinity;
      let jump = 0, jumpAt = 0, joint = '';
      for (let u = -.2; u < total; u += step) {
        const clock = climbClock(u, w.returnAt);
        s.special.foot.climb = clock.climb; s.special.elapsed = clock.elapsed;
        friend.update(s, step, false);
        const m = measure(friend, socket, tops);
        if (m.depth > worst.depth) worst = { depth: m.depth, where: m.where, u };
        ground = Math.min(ground, m.ground);
        const pose = JOINTS.map(n => friend.performer.rig.bone(n).getWorldPosition(new Vector3()));
        if (previous) for (const [i, q] of pose.entries()) {
          const d = q.distanceTo(previous[i]);
          if (d > jump) { jump = d; jumpAt = u; joint = JOINTS[i]; }
        }
        previous = pose;
      }
      const label = `${id} x=${x}: depth ${worst.depth.toFixed(3)} at ${worst.where} u=${worst.u.toFixed(2)}, ground ${ground.toFixed(3)}, jump ${jump.toFixed(3)} ${joint} u=${jumpAt.toFixed(2)}`;
      console.log(label);
      if (worst.depth >= .03 || ground < -.03 || jump >= .06) failures.push(label);
    }
  }
  assert.deepEqual(failures, []);
});
