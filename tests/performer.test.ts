import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,SkinnedMesh,Vector3,Quaternion} from 'three';
import {loadModelNode} from '../scripts/load-model-node.mjs';
import {CharacterRig,bakeCharacter} from '../src/character-rig.ts';
import {DriverRig} from '../src/driver.ts';
import {createCar} from '../src/physics.ts';

const model=(await loadModelNode('performer-eric')).scene;
test('neutral performer preserves skin weights, twist helpers and three 2K PBR maps',()=>{
  const rig=new CharacterRig(model),bounds=new Box3().setFromObject(rig.root,true);
  assert.ok(Math.abs(bounds.max.y-1.72)<.01);
  let count=0;
  rig.root.traverse(o=>{
    if(!(o instanceof SkinnedMesh))return;
    count++;assert.equal(o.skeleton.bones.length,88);
    const weights=o.geometry.getAttribute('skinWeight');
    for(let i=0;i<weights.count;i++)
      assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<.002);
    const mat=Array.isArray(o.material)?o.material[0]:o.material;
    for(const map of [(mat as any).map,(mat as any).normalMap,(mat as any).roughnessMap])
      assert.equal(map.image.width,2048);
  });
  assert.equal(count,1);
  for(const side of ['L','R'])for(const segment of ['UpperArm','Forearm','Thigh','Calf'])
    assert.ok(rig.bone(`${side}${segment}Twist`));
});
test('head aiming uses a facial forward axis and helper twist leaves contacts fixed',()=>{
  const rig=new CharacterRig(model);
  const head=rig.bone('Head'),before=head.quaternion.clone(),pos=rig.position('Head');
  rig.aim('Head','MNose',[pos.x,pos.y,pos.z+2]);
  assert.ok(head.quaternion.angleTo(before)<.15,'level forward gaze does not pitch the chin down');
  const wrist=rig.position('LHand'),ankle=rig.position('LFoot');
  const armAxis=rig.position('LHand').sub(rig.position('LForearm')).normalize();
  const restHelper=rig.bone('LForearmTwist').quaternion.clone();
  rig.turn('LHand',armAxis.toArray() as [number,number,number],1);
  rig.finishPose();
  assert.ok(rig.position('LHand').distanceTo(wrist)<1e-5);
  assert.ok(rig.position('LFoot').distanceTo(ankle)<1e-5);
  assert.ok(rig.bone('LForearmTwist').quaternion.angleTo(restHelper)>.1);
  rig.reset();
  assert.ok(rig.bone('LForearmTwist').quaternion.angleTo(restHelper)<1e-5);
});
for(const id of ['e30','e36','bmw-2002','e34','e30-pandem'])test(`${id}: replacement driver reverses every route without stretched limbs or nonfinite skin`,async()=>{
  const car=(await loadModelNode(id)).scene,driver=new DriverRig(model),other=new CharacterRig(model);
  car.getObjectByName('DriverSocket')!.add(driver.root);
  const s=createCar(),names=['Head','Pelvis','LHand','RHand','LFoot','RFoot'];
  const sample=()=>names.map(n=>driver.rig.position(n));
  const lengths=['L','R'].map(side=>driver.rig.position(`${side}Thigh`).distanceTo(driver.rig.position(`${side}Calf`)));
  const original=other.position('Head');
  driver.update(s.perch,true);const seated=sample();
  for(let routine=0;routine<5;routine++){
    const out:Vector3[][]=[];
    for(let frame=0;frame<=100;frame++){
      s.perch.phase='climbing';s.perch.pose=frame/100;driver.update(s.perch,true,routine);
      const pose=sample();out.push(pose);
      for(const p of pose)assert.ok(Number.isFinite(p.length()));
      for(const [i,side] of ['L','R'].entries())
        assert.ok(Math.abs(driver.rig.position(`${side}Thigh`).distanceTo(driver.rig.position(`${side}Calf`))-lengths[i])<1e-5);
      if(frame%25===0){
        const group=new Group();group.add(...bakeCharacter(driver.rig));
        const bounds=new Box3().setFromObject(group);
        assert.ok(bounds.min.y>-.15 && bounds.max.y<2.9,'bounded posed skin');
        group.children.forEach(o=>(o as SkinnedMesh).geometry.dispose());
      }
    }
    for(let frame=100;frame>=0;frame--){
      s.perch.phase='returning';s.perch.pose=frame/100;driver.update(s.perch,true,routine);
      sample().forEach((p,i)=>assert.ok(p.distanceTo(out[frame][i])<1e-5));
    }
    s.perch.phase='driving';driver.update(s.perch,true);
    sample().forEach((p,i)=>assert.ok(p.distanceTo(seated[i])<1e-5));
  }
  assert.ok(other.position('Head').distanceTo(original)<1e-5);
});
