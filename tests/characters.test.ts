import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, InstancedMesh, Mesh, SkinnedMesh, Vector3 } from 'three';
import { loadModelNode } from '../scripts/load-model-node.mjs';
import { CHARACTER_IDS, DRIVER_ID } from '../src/characters.ts';
import { CharacterRig, bakeCharacter } from '../src/character-rig.ts';
import { Crowd, CROWD_COUNT } from '../src/crowd.ts';
import { DriverRig, PERCH_ROUTINES } from '../src/driver.ts';
import { crowdPose, CROWD_POSES } from '../src/crowd-poses.ts';
import { createCar } from '../src/physics.ts';

const models = new Map(await Promise.all(CHARACTER_IDS.map(async id =>
  [id, (await loadModelNode(`people/${id}`)).scene] as const)));

test('all eight authored characters decode with weighted skins, textures, and metre-scale proportions', () => {
  for (const [id, model] of models) {
    const rig = new CharacterRig(model);
    const bounds = new Box3().setFromObject(rig.root, true);
    assert.ok(Math.abs(bounds.max.y - 1.72) < .01, `${id} height ${bounds.max.y}`);
    assert.ok(Math.abs(bounds.min.y) < .01, `${id} ground ${bounds.min.y}`);
    let skins = 0;
    rig.root.traverse(object => {
      if (!(object instanceof SkinnedMesh)) return;
      skins++;
      assert.ok(object.skeleton.bones.length > 20);
      const weights = object.geometry.getAttribute('skinWeight');
      for (let i = 0; i < weights.count; i++) {
        const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
        assert.ok(Math.abs(sum - 1) < .002, `${id} weights ${sum}`);
      }
      for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
        assert.ok(mat.map?.image.width > 0, `${id} decoded texture`);
        if (mat.name.includes('opacity')) assert.ok(mat.alphaTest > 0 && !mat.transparent);
      }
    });
    assert.ok(skins >= 2, `${id} body/head`);
    const head = rig.position('Head'), nose = rig.position('MNose');
    assert.ok(nose.z > head.z, `${id} faces +Z`);
  }
});

test('crowd blends ten finite poses per character and instances the full crowd outside the wall', () => {
  const crowd = new Crowd();
  for (const [id, model] of models) {
    crowd.addCharacter(id, model);
    const rig = new CharacterRig(model);
    for (let pose = 0; pose < CROWD_POSES; pose++) {
      crowdPose(rig, pose);
      const baked = bakeCharacter(rig);
      const group = new Group(); group.add(...baked);
      const bounds = new Box3().setFromObject(group);
      assert.ok(bounds.max.y < 2.2 && bounds.min.y > -.02, `${id} pose ${pose}`);
      for (const mesh of baked) {
        assert.ok(!mesh.geometry.getAttribute('skinWeight'));
        const p = mesh.geometry.getAttribute('position'), n = mesh.geometry.getAttribute('normal');
        for (let i = 0; i < p.count; i++) {
          assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)));
          const length = new Vector3().fromBufferAttribute(n, i).length();
          assert.ok(Math.abs(length - 1) < .001, `${id} baked normal`);
        }
      }
    }
  }
  const unique = new Map<string, InstancedMesh>();
  for (const child of crowd.spectators.children) {
    assert.ok(child instanceof InstancedMesh);
    unique.set(child.userData.characterId, child);
    assert.equal(child.geometry.morphAttributes.position.length, CROWD_POSES);
    assert.ok(child.morphTexture);
    const a = child.instanceMatrix.array;
    for (let i = 0; i < child.count; i++) assert.ok(Math.hypot(a[i * 16 + 12], a[i * 16 + 14]) > 35);
  }
  assert.equal(unique.size, 8);
  assert.equal([...unique.values()].reduce((n, mesh) => n + mesh.count, 0), CROWD_COUNT);
  const count = crowd.spectators.children.length;
  crowd.addCharacter(DRIVER_ID, models.get(DRIVER_ID)!);
  assert.equal(crowd.spectators.children.length, count);
  const car = createCar(); car.hype = 100;
  for(let i=0;i<60;i++)crowd.update(1/30,car,true);
  for(const mesh of unique.values()) {
    const data = mesh.morphTexture!.image.data;
    for(let i=0;i<mesh.count;i++) {
      const stride = CROWD_POSES+1;
      const weights = Array.from(data.slice(i*stride+1,(i+1)*stride));
      assert.ok(weights.every(w => Number.isFinite(w) && w>=0 && w<=1));
      assert.ok(Math.abs(weights.reduce((a,b)=>a+b,0)-1)<1e-5);
    }
  }
  const snapshots=[...unique.values()].map(mesh=>Array.from(mesh.morphTexture!.image.data));
  crowd.update(0,car,true);
  assert.deepEqual([...unique.values()].map(mesh=>Array.from(mesh.morphTexture!.image.data)),snapshots);
  crowd.addSecurity(models.get(DRIVER_ID)!);
  for(let i=0;i<600;i++)crowd.update(1/30,car,true);
  crowd.setQuality(false);
  crowd.root.traverse(o=>{if(o instanceof Mesh)assert.equal(o.castShadow,false);});
  crowd.reset();
  assert.ok(crowd.life.incidents.every(g=>g.phase==='waiting' && g.strikes===0));
});

test('driver poses preserve limb lengths, clear the roof while seated, and reset after perch', async () => {
  const model = models.get(DRIVER_ID)!;
  const driver = new DriverRig(model), other = new CharacterRig(model);
  const car = (await loadModelNode('e30')).scene;
  car.getObjectByName('DriverSocket')!.add(driver.root);
  const state = createCar();
  const limbLength = () => driver.rig.position('LUpperArm').distanceTo(driver.rig.position('LForearm'));
  const length = limbLength();
  driver.update(state.perch, true);
  car.updateMatrixWorld(true);
  const seated = driver.rig.bone('Head').getWorldPosition(new Vector3());
  assert.ok(seated.y < 1.27 && seated.y > .9, `seated head ${seated.y}`);
  assert.ok(seated.x > .2 && seated.x < .6);
  const otherHead = other.position('Head').clone();
  for (const pose of [.25, .5, .75, 1]) {
    state.perch.pose = pose; state.perch.phase = 'perched';
    driver.update(state.perch, true);
    assert.ok(Math.abs(limbLength() - length) < 1e-5, 'no stretched limbs');
    const group = new Group(); group.add(...bakeCharacter(driver.rig));
    const bounds = new Box3().setFromObject(group);
    assert.ok(Number.isFinite(bounds.max.length()));
    assert.ok(bounds.max.y < 2.4 && bounds.min.y > -.1);
  }
  const outside = driver.rig.bone('Head').getWorldPosition(new Vector3());
  assert.ok(outside.x > .8 && outside.y > 1.3, 'head outside at perch');
  assert.ok(other.position('Head').distanceTo(otherHead) < 1e-6, 'independent cloned skeletons');
  state.perch.pose = 0; state.perch.phase = 'driving';
  driver.update(state.perch, true);
  assert.ok(driver.rig.bone('Head').getWorldPosition(new Vector3()).distanceTo(seated) < 1e-6);
});

for (const carId of ['e30','e36','bmw-2002','e34','e30-pandem']) test(`${carId}: all five reversible routines keep the head above the sill and preserve hip sockets`, async () => {
  const driver = new DriverRig(models.get(DRIVER_ID)!);
  const car = (await loadModelNode(carId)).scene;
  car.getObjectByName('DriverSocket')!.add(driver.root);
  const window = car.getObjectByName('PerchWindow')!.getWorldPosition(new Vector3());
  const state = createCar(), finishes: Vector3[] = [];
  const hipOffsets = ['L','R'].map(side => driver.rig.bone(`${side}Thigh`).position.clone());
  for(let routine=0;routine<PERCH_ROUTINES.length;routine++) {
    state.perch.phase='climbing';state.perch.pose=0;driver.update(state.perch,true);
    assert.equal(driver.routine,routine);
    const joints = ['Head','Pelvis','LHand','RHand','LFinger1','RFinger1','LCalf','RCalf','LFoot','RFoot'];
    const outward: Vector3[][]=[];
    for(let step=0;step<=100;step++) {
      state.perch.pose=step/100;driver.update(state.perch,true);
      const head=driver.rig.bone('Head').getWorldPosition(new Vector3());
      if(head.x>window.x-.1)assert.ok(head.y>window.y+.08,`routine ${routine} step ${step} below sill`);
      for(const [i,side] of ['L','R'].entries()) {
        const thigh=driver.rig.bone(`${side}Thigh`),pelvis=driver.rig.bone('Pelvis');
        assert.equal(thigh.parent,pelvis);
        assert.ok(thigh.position.distanceTo(hipOffsets[i])<1e-5,'hip sockets fixed in pelvis space');
      }
      outward.push(joints.map(name => driver.rig.position(name).clone()));
    }
    finishes.push(driver.rig.position('LHand').clone());
    state.perch.phase='returning';
    for(let step=100;step>=0;step--) {
      state.perch.pose=step/100;driver.update(state.perch,true);
      for (const [index, name] of joints.entries()) {
        assert.ok(driver.rig.position(name).distanceTo(outward[step][index])<1e-5,
          `routine ${routine} step ${step} ${name} reverses exactly`);
      }
    }
    state.perch.phase='driving';driver.update(state.perch,true);
  }
  for(let i=1;i<finishes.length;i++)assert.ok(finishes[i].distanceTo(finishes[i-1])>.1);
  driver.reset();
  state.perch.phase='climbing';driver.update(state.perch,true);
  assert.equal(driver.routine,0);
});
