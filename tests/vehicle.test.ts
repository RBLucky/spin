import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Mesh, Vector3 } from 'three';
import { Vehicle } from '../src/vehicle.ts';
import { createCar } from '../src/physics.ts';
import { loadModelNode } from '../scripts/load-model-node.mjs';

const { scene } = await loadModelNode('e30');

for (const id of ['e36', 'bmw-2002', 'e34', 'e30-pandem']) test(`${id} preserves scale, wheel pivots, paint and texture coordinates after optimisation`, async () => {
  const car = new Vehicle((await loadModelNode(id)).scene);
  const bounds = new Box3().setFromObject(car.root), size = bounds.getSize(new Vector3());
  assert.ok(size.z > 4.1 && size.z < 4.8);
  assert.ok(size.x > 1.65 && size.x < 2);
  assert.ok(Math.abs(bounds.min.y) < .01);
  assert.ok(car.root.getObjectByName('PerchWindow'));
  assert.ok(car.driverSocket.parent === car.body);
  const hubs = car.wheels.map(w => w.steer.getWorldPosition(new Vector3()));
  car.setPaint('#962f24');
  const state = createCar();
  Object.assign(state, {speed:8, vz:8, steering:1, yawRate:1});
  car.update(state,.016);
  for (const [i,w] of car.wheels.entries()) {
    assert.ok(w.steer.getWorldPosition(new Vector3()).distanceTo(hubs[i]) < 1e-6);
    assert.ok(Math.abs(hubs[i].y - w.radius) < .01);
    assert.ok(i < 2 ? hubs[i].z > 1.2 : hubs[i].z < -1.2);
    assert.ok(w.roll.rotation.x > 0);
    assert.equal(w.roll.parent,w.steer);
    // These source models contain front calipers only.
    if (i < 2 && id !== 'e34') assert.ok(w.steer.children.some(child => child !== w.roll && child instanceof Mesh), 'fixed front brake geometry');
    w.roll.traverse(object => {
      if (!(object instanceof Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      assert.ok(materials.every(mat => !/Caliper|Material\.002/.test(mat.name)), 'calipers never roll with tyres');
    });
    const facing = new Vector3(0,0,1).applyQuaternion(w.steer.quaternion);
    assert.ok(i < 2 ? facing.x > .3 : Math.abs(facing.x) < 1e-6);
  }
  car.root.traverse(object => {
    if (!(object instanceof Mesh)) return;
    for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
      if (mat.name === 'SPIN_PAINT') assert.equal(mat.color.getHexString(),'962f24');
      for (const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap'] as const) {
        const texture = mat[key];
        if (texture) assert.ok(object.geometry.getAttribute(texture.channel ? `uv${texture.channel}` : 'uv'), `${mat.name}: ${key} has UVs`);
      }
    }
  });
  assert.ok(car.rearContacts.every(p => p.z < -1.2 && p.y === .025));
  car.reset();
  assert.ok(car.wheels.every(w => w.roll.rotation.x === 0));
});

test('authored E30 loads with correct scale, facing, four wheel pivots and textured paint', () => {
  const car = new Vehicle(scene.clone(true));
  const bounds = new Box3().setFromObject(car.root), size = bounds.getSize(new Vector3());
  assert.ok(size.z > 4.2 && size.z < 4.5, `length ${size.z}`);
  assert.ok(size.x > 1.7 && size.x < 2, `width ${size.x}`);
  assert.ok(bounds.min.y >= -0.005 && bounds.min.y < 0.02, `ground ${bounds.min.y}`);
  assert.ok(car.root.getObjectByName('FrontReference')!.getWorldPosition(new Vector3()).z > 1.8);
  for (const [i, w] of car.wheels.entries()) {
    const p = w.steer.getWorldPosition(new Vector3());
    assert.ok(i < 2 ? p.z > 1.2 : p.z < -1.1);
    assert.ok(Math.abs(p.x) > 0.65 && Math.abs(p.x) < 0.8);
    assert.ok(Math.abs(p.y - w.radius) < 0.01);
    assert.equal(w.roll.parent, w.steer);
  }
  car.setPaint('#962f24');
  let found = false;
  car.root.traverse(object => {
    if (!(object instanceof Mesh)) return;
    for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
      if (mat.name === 'BMW_E30_M3_PAINT') {
        assert.equal(mat.color.getHexString(), '962f24');
        assert.ok(mat.aoMap); assert.ok(mat.clearcoat > 0);
        found = true;
      }
      if (mat.normalMap) assert.ok(object.geometry.getAttribute('tangent'));
    }
  });
  assert.ok(found);
});

test('steering and wheel roll keep hubs fixed and calipers out of the rolling hierarchy', () => {
  const car = new Vehicle(scene.clone(true)), state = createCar();
  const positions = car.wheels.map(w => w.steer.getWorldPosition(new Vector3()));
  Object.assign(state, { speed: 8, vz: 8, steering: 1, yawRate: 1 });
  car.update(state, 0.016); car.root.updateMatrixWorld(true);
  for (const [i, w] of car.wheels.entries()) {
    assert.ok(w.steer.getWorldPosition(new Vector3()).distanceTo(positions[i]) < 1e-6);
    assert.ok(w.roll.rotation.x > 0);
    const facing = new Vector3(0, 0, 1).applyQuaternion(w.steer.quaternion);
    assert.ok(i < 2 ? facing.x > 0.3 : Math.abs(facing.x) < 1e-6);
    assert.ok(w.steer.children.some(child => child.name.startsWith('Caliper')));
  }
  const rotation = car.wheels[0].roll.rotation.x;
  car.update(state, 0);
  assert.equal(car.wheels[0].roll.rotation.x, rotation);
  car.reset();
  Object.assign(state, { vz: -2, speed: 2, steering: 0, yawRate: 0 });
  car.update(state, 0.016);
  assert.ok(car.wheels[0].roll.rotation.x < 0, 'reverse rolls wheels backwards');
  car.reset();
  assert.equal(car.body.rotation.z, 0);
  assert.ok(car.wheels.every(w => w.roll.rotation.x === 0));
});

test('rear smoke/skid contacts follow the authored axle and sockets survive compression', () => {
  const car = new Vehicle(scene.clone(true));
  assert.ok(car.rearContacts[0].x > 0.6 && car.rearContacts[1].x < -0.6);
  assert.ok(car.rearContacts.every(p => p.z < -1.1 && p.y > 0 && p.y < 0.03));
  const window = car.root.getObjectByName('PerchWindow')!;
  assert.ok(window && car.driverSocket);
  const p = window.getWorldPosition(new Vector3());
  assert.ok(p.x > 0.5 && p.y > 0.8 && p.y < 1.1);
});
