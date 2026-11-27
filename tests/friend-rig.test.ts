import test from 'node:test';
import assert from 'node:assert/strict';
import { AnimationMixer, Box3, Group, Vector3 } from 'three';
import { loadModelNode } from '../scripts/load-model-node.mjs';
import { FriendRig } from '../src/friend.ts';
import { CharacterRig } from '../src/character-rig.ts';
import { createCar } from '../src/physics.ts';
import { requestFriend, FRIEND } from '../src/friend-challenge.ts';

for(const id of ['manuel','sophia','nathan'])test(`${id} has an upright skin, working aliases and authored motion`,async()=>{
  const {scene,animations}=await loadModelNode(id);
  const rig=new CharacterRig(scene),bounds=new Box3().setFromObject(rig.root,true);
  assert.ok(bounds.max.y<1.74&&bounds.max.y>1.7);assert.ok(Math.abs(bounds.min.y)<.01);
  assert.ok(bounds.getSize(new Vector3()).z<1);
  const clip=animations.find(a=>['Dance','Idle','Walk'].includes(a.name))!;
  assert.ok(clip.duration>1);const mixer=new AnimationMixer(rig.root);mixer.clipAction(clip).play();
  const first=rig.position('LHand');mixer.setTime(8);
  assert.ok(rig.position('LHand').distanceTo(first)>.001);
  for(const joint of ['Pelvis','Head','LFoot','RFoot','LFinger1','RFinger1'])assert.ok(Number.isFinite(rig.position(joint).length()));
});
test('friend preserves a continuous reversible path with one skin, stable pause and centred dance',async()=>{
  const {scene,animations}=await loadModelNode('manuel');scene.animations=animations;
  const friend=new FriendRig((await loadModelNode('performer-manuel')).scene,scene),car=(await loadModelNode('e30')).scene;
  const world=new Group();world.add(car,friend.root);
  friend.attach(car.getObjectByName('DriverSocket')!);
  const s=createCar();s.yaw=.8;s.x=2;s.z=-3;
  car.position.set(s.x,0,s.z);car.rotation.y=s.yaw;car.updateMatrixWorld(true);
  friend.update(s,0,false);
  const seated=friend.performer.rig.bone('Head').getWorldPosition(new Vector3());
  const toCar=car.worldToLocal(seated.clone());
  assert.ok(toCar.x<-.15&&toCar.x>-.65);assert.ok(seated.y>.8&&seated.y<1.35);
  requestFriend(s);
  const joints=['Head','Pelvis','LFoot','RFoot','LHand','RHand'];
  const outward: Vector3[][]=[];
  for(let i=0;i<=500;i++) {
    s.friend.progress=i/500;friend.update(s,0,false);
    const pose=joints.map(n=>friend.performer.rig.bone(n).getWorldPosition(new Vector3()));
    assert.ok(pose.every(p=>Number.isFinite(p.length())));
    if(i)for(let j=0;j<pose.length;j++)assert.ok(pose[j].distanceTo(outward[i-1][j])<.12,`${j} discontinuity at ${i/500}`);
    outward.push(pose);
  }
  s.friend.phase='entering';
  // The climb and step-down (first 3.25s of the transfer) reverse exactly. On the
  // walk back the friend faces the car and walks forwards along the same path,
  // instead of moonwalking backwards.
  const walkFrom=3.25/FRIEND.exitSeconds;
  let previous: Vector3[]|null=null;
  for(let i=500;i>=0;i--) {
    s.friend.progress=1-i/500;friend.update(s,0,false);
    const pose=joints.map(n=>friend.performer.rig.bone(n).getWorldPosition(new Vector3()));
    if(i/500<walkFrom-.002)
      for(let j=0;j<joints.length;j++)assert.ok(pose[j].distanceTo(outward[i][j])<1e-5,`reverse ${i} ${j}`);
    else {
      const a=pose[1],b=outward[i][1];
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.1,`walk-back path ${i}`);
    }
    if(previous)for(let j=0;j<pose.length;j++)assert.ok(pose[j].distanceTo(previous[j])<.12,`${j} entering discontinuity at ${i/500}`);
    previous=pose;
  }
  s.friend.phase='dancing';friend.update(s,0,false);
  for(let i=0;i<60;i++)friend.update(s,.1,false);
  const hip=friend.performer.rig.bone('Pelvis').getWorldPosition(new Vector3());
  assert.ok(Math.hypot(hip.x-s.friend.x,hip.z-s.friend.z)<.01);
  const pose=joints.map(n=>friend.performer.rig.bone(n).getWorldPosition(new Vector3()));
  friend.update(s,0,false);
  joints.forEach((n,i)=>assert.ok(friend.performer.rig.bone(n).getWorldPosition(new Vector3()).distanceTo(pose[i])<1e-5));
});
