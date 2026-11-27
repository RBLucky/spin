import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {loadModelNode} from '../scripts/load-model-node.mjs';
import {DriverRig} from '../src/driver.ts';
import {FriendRig} from '../src/friend.ts';
import type {CharacterRig} from '../src/character-rig.ts';
import {createCar} from '../src/physics.ts';

function checkHips(rig:CharacterRig,label:string) {
  const left=rig.position('LThigh').sub(rig.position('RThigh')).normalize();
  const up=rig.position('Spine').sub(rig.position('Pelvis'));
  up.addScaledVector(left,-up.dot(left)).normalize();
  const forward=left.clone().cross(up);
  for(const side of ['L','R']) {
    const thigh=rig.position(`${side}Calf`).sub(rig.position(`${side}Thigh`)).normalize();
    const flex=Math.atan2(thigh.dot(forward),-thigh.dot(up))*180/Math.PI;
    const abd=Math.asin(Math.max(-1,Math.min(1,(side==='L'?1:-1)*thigh.dot(left))))*180/Math.PI;
    assert.ok(flex>=-35 && flex<=150,`${label} ${side}: hip flexion ${flex}`);
    assert.ok(abd>=-40 && abd<=75,`${label} ${side}: hip abduction ${abd}`);
  }
}

test('door and bonnet climbs and sideways finale retain anatomical hip ranges on all cars',async()=>{
  const donor=await loadModelNode('manuel');donor.scene.animations=donor.animations;
  const friend=new FriendRig((await loadModelNode('performer-manuel')).scene,donor.scene);
  const driver=new DriverRig((await loadModelNode('performer-eric')).scene);
  for(const id of ['e30','e36','bmw-2002','e34','e30-pandem']) {
    const car=(await loadModelNode(id)).scene,world=new Group();
    world.add(car,friend.root);
    const socket=car.getObjectByName('DriverSocket')!;
    socket.add(driver.root);friend.attach(socket);
    const s=createCar();s.yaw=0;
    for(const routine of [3,4]) {
      driver.reset();friend.reset();
      Object.assign(s.duo,{phase:'climbing',routine});
      s.perch.phase='climbing';
      for(let frame=0;frame<=240;frame++) {
        s.perch.pose=s.duo.pose=frame/240;
        driver.update(s.perch,true,routine);friend.update(s,0,false);
        checkHips(driver.rig,`${id} driver ${routine} ${frame}`);
        checkHips(friend.performer.rig,`${id} friend ${routine} ${frame}`);
      }
    }
    Object.assign(s.special,{active:true,index:4});
    for(let frame=0;frame<=16*120;frame++) {
      s.special.elapsed=frame/120;friend.update(s,0,false);
      if(frame>=9.6*120)checkHips(friend.performer.rig,`${id} finale ${frame}`);
    }
  }
});
