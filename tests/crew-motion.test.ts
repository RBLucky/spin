import test from 'node:test';
import assert from 'node:assert/strict';
import { AnimationMixer, Box3, Group, Vector3 } from 'three';
import { loadModelNode } from '../scripts/load-model-node.mjs';
import { FriendRig } from '../src/friend.ts';
import { CharacterRig } from '../src/character-rig.ts';
import { YardActor } from '../src/yard-actor.ts';
import { createCar } from '../src/physics.ts';
import { requestFriend } from '../src/friend-challenge.ts';

const {scene:model,animations}=await loadModelNode('manuel');
model.animations=animations;
const names=['Head','Pelvis','LFoot','RFoot','LHand','RHand'];
const pose=(friend:FriendRig)=>names.map(n=>friend.performer.rig.bone(n).getWorldPosition(new Vector3()));
function near(a:Vector3[],b:Vector3[],limit:number,label:string) {
  a.forEach((p,i)=>assert.ok(p.distanceTo(b[i])<limit,`${label}: ${names[i]} ${p.distanceTo(b[i])}`));
}
for(const id of ['e30','e36','bmw-2002','e34','e30-pandem'])test(`${id}: crew transfer endpoints and pickup from a new heading stay continuous`,async()=>{
  const car=(await loadModelNode(id)).scene,friend=new FriendRig(model),world=new Group();
  world.add(car,friend.root);friend.attach(car.getObjectByName('DriverSocket')!);
  const s=createCar();s.yaw=.7;car.rotation.y=s.yaw;car.updateMatrixWorld(true);
  friend.update(s,0,false);assert.ok(requestFriend(s));
  for(let i=0;i<=100;i++){s.friend.progress=i/100;friend.update(s,0,false);}
  const exit=pose(friend);s.friend.phase='dancing';friend.update(s,0,false);
  near(pose(friend),exit,1e-5,'exit to dance');
  friend.update(s,8.7,false);
  s.friend.phase='waiting';friend.update(s,0,false);
  const waiting=pose(friend);friend.update(s,0,false);near(pose(friend),waiting,1e-5,'paused wait');
  friend.update(s,.6,false);
  // Park elsewhere with passenger side toward the dancer.
  s.yaw=-1.2;s.x=s.friend.x+4.8*Math.cos(s.yaw);s.z=s.friend.z-4.8*Math.sin(s.yaw);
  car.position.set(s.x,0,s.z);car.rotation.y=s.yaw;car.updateMatrixWorld(true);
  const before=pose(friend);assert.ok(requestFriend(s));friend.update(s,0,false);
  near(pose(friend),before,1e-5,'pickup start');
  let previous=pose(friend);
  for(let i=1;i<=500;i++){
    s.friend.progress=i/500;friend.update(s,0,false);
    const current=pose(friend);near(current,previous,.12,`pickup ${i}`);previous=current;
  }
  s.friend.phase='seated';friend.update(s,0,false);near(pose(friend),previous,1e-5,'seated endpoint');
});

test('complete delivered dance retains authored vertical motion and remains centred',async()=>{
  assert.equal(animations.length,1);assert.equal(animations[0].tracks.length,208);
  const reference=new CharacterRig(model),mixer=new AnimationMixer(reference.root);
  mixer.clipAction(animations[0]).play();
  const friend=new FriendRig(model),car=(await loadModelNode('e30')).scene;
  friend.attach(car.getObjectByName('DriverSocket')!);
  const s=createCar();s.friend.phase='dancing';s.friend.x=-4.8;
  for(let i=0;i<225;i++){
    friend.update(s,.2,false);mixer.setTime((2+(i+1)*.2)%animations[0].duration);
    reference.root.updateMatrixWorld(true);
    const source=new Box3().setFromObject(reference.root,true);
    const actual=new Box3().setFromObject(friend.root,true);
    assert.ok(Math.abs(source.min.y*.8-actual.min.y)<.001);
    assert.ok(actual.min.y>-.03);
    const hip=friend.performer.rig.bone('Pelvis').getWorldPosition(new Vector3());
    assert.ok(Math.hypot(hip.x-s.friend.x,hip.z-s.friend.z)<.001);
  }
});

for(const id of ['nathan','sophia'])test(`${id}: local stays grounded across loops, pause and reset`,async()=>{
  const {scene,animations}=await loadModelNode(id);scene.animations=animations;
  const actor=new YardActor(scene,id==='nathan',41,-20,.7);
  let previous=actor.rig.bone('Pelvis').getWorldPosition(new Vector3());
  const start=previous.clone();
  for(let i=0;i<1800;i++){
    actor.update(1/60);
    const hip=actor.rig.bone('Pelvis').getWorldPosition(new Vector3());
    assert.ok(hip.distanceTo(previous)<.12,`loop jump at ${i}`);
    assert.ok(Math.hypot(hip.x-41,hip.z+20)<5.2);
    previous=hip;
  }
  actor.update(0);assert.ok(actor.rig.bone('Pelvis').getWorldPosition(new Vector3()).distanceTo(previous)<1e-5);
  actor.reset();assert.ok(actor.rig.bone('Pelvis').getWorldPosition(new Vector3()).distanceTo(start)<1e-5);
});
