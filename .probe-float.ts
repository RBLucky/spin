import { Group, SkinnedMesh, Vector3 } from 'three';
import { loadModelNode } from './scripts/load-model-node.mjs';
import { carTops } from './scripts/car-tops.mjs';
import { FriendRig } from './src/friend.ts';
import { createCar } from './src/physics.ts';
import { CREW_SPECIALS, BONNET_HOLD } from './src/crew-special.ts';
import { RUNNER, runnerWindow } from './src/friend-runner.ts';

// Per frame: the smallest gap between any skin vertex and the surface under it
// (car top or ground). A large gap means nothing is supporting the body.
const { scene, animations } = await loadModelNode('manuel'); scene.animations = animations;
const friend = new FriendRig((await loadModelNode('performer-manuel')).scene, scene);
const id = process.argv[2] ?? 'e30';
const car = (await loadModelNode(id)).scene, world = new Group(); world.add(car, friend.root);
const socket = car.getObjectByName('DriverSocket')!;
car.updateMatrixWorld(true); friend.attach(socket); friend.reset();
const tops = carTops(socket);
const w = runnerWindow(1), end = CREW_SPECIALS[1].seconds, step = 1 / 60, s = createCar();
const total = BONNET_HOLD + end - w.returnAt;
Object.assign(s.special, { active: true, index: 1, started: 1, elapsed: w.returnAt - .2 });
Object.assign(s.special.foot, { show: 1, active: true, home: true, x: Number(process.argv[3] ?? 0),
  z: s.footprint.halfLength + RUNNER.radius + .01, yaw: Math.PI, speed: 0, phase: .25, bonnet: true, aboard: true, climb: 0 });
const p = new Vector3(), local = new Vector3();
const bones = ['Pelvis', 'LFoot', 'RFoot', 'LHand', 'RHand'];
let n = 0;
for (let u = 0; u < total; u += step, n++) {
  s.special.foot.climb = Math.min(BONNET_HOLD, u);
  s.special.elapsed = w.returnAt + 1e-6 + Math.max(0, u - BONNET_HOLD);
  friend.update(s, step, false);
  if (n % 6) continue;
  friend.root.updateMatrixWorld(true);
  let gap = Infinity, where = '';
  friend.root.traverse(o => {
    if (!(o instanceof SkinnedMesh)) return;
    o.skeleton.update();
    const count = o.geometry.getAttribute('position').count;
    for (let v = 0; v < count; v += 7) {
      o.getVertexPosition(v, p); o.localToWorld(p);
      local.copy(p); socket.worldToLocal(local);
      const h = tops.top(local.x, local.z);
      const g = h === undefined ? p.y : Math.min(p.y, local.y - h < -.05 ? Infinity : local.y - h);
      if (g < gap) { gap = g; where = local.toArray().map(x => x.toFixed(2)).join(','); }
    }
  });
  const b = bones.map(name => {
    const q = socket.worldToLocal(friend.performer.rig.bone(name).getWorldPosition(new Vector3()));
    return `${name}(${q.toArray().map(x => x.toFixed(2)).join(',')})`;
  });
  console.log(u.toFixed(2), 'gap', gap.toFixed(3), 'at', where, b.join(' '));
}
