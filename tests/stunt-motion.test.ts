import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Box3,Vector3} from 'three';
import {loadModelNode} from '../scripts/load-model-node.mjs';
import {FriendRig} from '../src/friend.ts';
import {DriverRig} from '../src/driver.ts';
import {FallMotion} from '../src/fall-motion.ts';
import {createCar} from '../src/physics.ts';

const {scene:model,animations}=await loadModelNode('manuel');model.animations=animations;
const driverModel=(await loadModelNode('people/Male_Adult_12')).scene;
const names=['Head','Pelvis','LHand','RHand','LFoot','RFoot'];
const positions=(rig:DriverRig)=>names.map(n=>rig.rig.bone(n).getWorldPosition(new Vector3()));
function near(a:Vector3[],b:Vector3[],limit:number,label:string){
  a.forEach((p,i)=>assert.ok(p.distanceTo(b[i])<limit,`${label} ${names[i]}: ${p.distanceTo(b[i])}`));
}
for(const carId of ['e30','e36','bmw-2002','e34','e30-pandem'])test(`${carId}: all crew stunts preserve seat endpoints, reverse and share the bonnet`,async()=>{
  const car=(await loadModelNode(carId)).scene,friend=new FriendRig(model),driver=new DriverRig(driverModel),world=new Group();
  world.add(car,friend.root);const socket=car.getObjectByName('DriverSocket')!;
  socket.add(driver.root);friend.attach(socket);car.position.set(3,0,-2);car.rotation.y=.7;
  const s=createCar();s.yaw=.7;
  for(let routine=0;routine<5;routine++){
    friend.update(s,0,false);const seated=positions(friend.performer);
    s.duo.phase='climbing';s.duo.routine=routine;
    const outward:Vector3[][]=[];let previous=seated;
    for(let i=0;i<=240;i++){
      s.duo.pose=i/240;friend.update(s,0,false);const current=positions(friend.performer);
      near(current,previous,.16,`routine ${routine} frame ${i}`);previous=current;outward.push(current);
    }
    if(routine===4){
      s.perch.phase='climbing';s.perch.pose=1;driver.update(s.perch,true,routine);
      const a=driver.rig.bone('Pelvis').getWorldPosition(new Vector3()),b=friend.performer.rig.bone('Pelvis').getWorldPosition(new Vector3());
      assert.ok(a.distanceTo(b)>.8,'separate halves of the bonnet');
    }
    s.duo.phase='returning';
    for(let i=240;i>=0;i--){
      s.duo.pose=i/240;friend.update(s,0,false);
      near(positions(friend.performer),outward[i],1e-5,'reverse');
    }
    s.duo.phase='riding';friend.update(s,0,false);
    near(positions(friend.performer),seated,1e-5,'seat');
  }
});
for(const passenger of [false,true])test(`${passenger?'passenger':'driver'} fall preserves impact pose, grounds the skin, freezes and restores parent`,async()=>{
  const car=(await loadModelNode('e30')).scene,world=new Group();world.add(car);
  const s=createCar();car.rotation.y=.6;car.position.set(2,0,4);
  const friend=new FriendRig(model),driver=new DriverRig(driverModel),socket=car.getObjectByName('DriverSocket')!;
  socket.add(driver.root);friend.attach(socket);world.add(friend.root);
  s.perch.phase='climbing';s.perch.pose=1;s.perch.routine=3;
  driver.update(s.perch,true,3);s.duo.phase='holding';s.duo.pose=1;s.duo.routine=3;friend.update(s,0,false);
  const actor=passenger?friend.performer:driver,parent=actor.root.parent;
  const before=positions(actor);
  const fall=new FallMotion(actor.rig,world,4,-3,passenger?-1:1,.6);
  near(positions(actor),before,1e-5,'detach');
  fall.update(0);near(positions(actor),before,1e-5,'impact');
  for(let i=1;i<=80;i++){
    fall.update(i/20);
    const bounds=new Box3().setFromObject(actor.root,true);
    assert.ok(bounds.min.y>=.017,'skin above ground');assert.ok(Number.isFinite(bounds.max.length()));
  }
  const end=positions(actor);fall.update(4);near(positions(actor),end,1e-5,'frozen');
  const bounds=new Box3().setFromObject(actor.root,true);
  assert.ok(bounds.max.y<1,'body lies down');
  fall.reset();assert.equal(actor.root.parent,parent);assert.equal(fall.pivot.parent,null);
  if(passenger)friend.update(s,0,false);else driver.update(s.perch,true,3);
  near(positions(actor),before,1e-5,'restart pose');
});
