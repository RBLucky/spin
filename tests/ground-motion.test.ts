import test from 'node:test';
import assert from 'node:assert/strict';
import {AnimationMixer,Group,Vector3,SkinnedMesh} from 'three';
import {loadModelNode} from '../scripts/load-model-node.mjs';
import {FriendRig} from '../src/friend.ts';
import {CharacterRig} from '../src/character-rig.ts';
import {poseGround} from '../src/ground-motion.ts';
import {createCar,stepCar} from '../src/physics.ts';

test('refined friend retains weighted twist rig, PBR detail and a working dance donor',async()=>{
  const source=await loadModelNode('manuel');source.scene.animations=source.animations;
  const model=(await loadModelNode('performer-manuel')).scene;
  let triangles=0;
  model.traverse(o=>{
    if(!(o instanceof SkinnedMesh))return;
    triangles+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3;
    assert.equal(o.skeleton.bones.length,69);
    const weights=o.geometry.getAttribute('skinWeight');
    for(let i=0;i<weights.count;i++)assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<.002);
    const mat=Array.isArray(o.material)?o.material[0]:o.material;
    for(const map of [(mat as any).map,(mat as any).normalMap,(mat as any).roughnessMap])assert.equal(map.image.width,2048);
  });
  assert.ok(triangles>23000&&triangles<100000);
  const friend=new FriendRig(model,source.scene),car=(await loadModelNode('e30')).scene;
  const world=new Group();world.add(car,friend.root);friend.attach(car.getObjectByName('DriverSocket')!);
  const s=createCar();s.friend.phase='dancing';s.friend.x=-4.8;
  const reference=new CharacterRig(source.scene),mixer=new AnimationMixer(reference.root);
  const action=mixer.clipAction(source.animations.find(a=>a.name==='Dance')!);action.play();
  const names=['Head','LHand','RHand','LFoot','RFoot'];
  friend.update(s,0,false);
  const first=names.map(n=>friend.performer.rig.position(n));let excursion=0;
  for(let frame=0;frame<=120;frame++){
    friend.update(s,frame===0?0:1/20,false);action.time=2+frame/20;mixer.update(0);
    names.forEach((name,i)=>{
      const actual=friend.performer.rig.bone(name),expected=reference.bone(name);
      // Float32 animation tracks are not exactly unit quaternions.
      assert.ok(actual.quaternion.clone().normalize().angleTo(expected.quaternion.clone().normalize())<1e-6,`${name}: donor rotation`);
      assert.ok(actual.position.distanceTo(expected.position)<1e-6,`${name}: donor translation`);
      excursion=Math.max(excursion,first[i].distanceTo(friend.performer.rig.position(name)));
    });
  }
  assert.ok(excursion>.2,'the full dance must produce substantial limb motion');
});

test('grounded friend ignores car translation, yaw and suspension at a frozen dance time',async()=>{
  const donor=await loadModelNode('manuel');donor.scene.animations=donor.animations;
  const friend=new FriendRig((await loadModelNode('performer-manuel')).scene,donor.scene);
  const car=(await loadModelNode('e30')).scene,world=new Group();
  world.add(car,friend.root);friend.attach(car.getObjectByName('DriverSocket')!);
  const s=createCar();s.friend.phase='dancing';s.friend.x=-4.8;
  friend.update(s,1,false);
  const names=['Head','Pelvis','LFoot','RFoot','LHand','RHand'];
  const before=names.map(n=>friend.performer.rig.bone(n).getWorldPosition(new Vector3()));
  car.position.set(9,.2,3);car.rotation.set(.1,1.7,.13);world.updateMatrixWorld(true);
  friend.update(s,0,false);
  names.forEach((n,i)=>assert.ok(friend.performer.rig.bone(n).getWorldPosition(new Vector3()).distanceTo(before[i])<1e-5));
});

test('running shows keep world heading and position while the car turns underneath them',async()=>{
  const donor=await loadModelNode('manuel');donor.scene.animations=donor.animations;
  const friend=new FriendRig((await loadModelNode('performer-manuel')).scene,donor.scene);
  const car=(await loadModelNode('e30')).scene,world=new Group();
  world.add(car,friend.root);friend.attach(car.getObjectByName('DriverSocket')!);
  for(const index of [1,2,4]){
    friend.reset();const s=createCar();Object.assign(s.special,{active:true,index});
    for(let i=0;i<=480;i++){s.special.elapsed=i/120;friend.update(s,1/120,false);}
    const position=friend.root.position.clone(),rotation=friend.root.quaternion.clone();
    const names=['Head','Pelvis','LHand','RHand','LFoot','RFoot'];
    const pose=names.map(n=>friend.performer.rig.bone(n).getWorldPosition(new Vector3()));
    car.position.set(4,.12,2);car.rotation.set(.1,1.2,.08);world.updateMatrixWorld(true);
    friend.update(s,0,false);
    assert.ok(friend.root.position.distanceTo(position)<1e-5);
    assert.ok(friend.root.quaternion.angleTo(rotation)<1e-5);
    names.forEach((n,i)=>assert.ok(friend.performer.rig.bone(n).getWorldPosition(new Vector3()).distanceTo(pose[i])<1e-5,
      `${index}: ${n} must stay independent of the car`));
    car.position.set(0,0,0);car.rotation.set(0,0,0);world.updateMatrixWorld(true);
  }
});

test('walking feet plant near ground without stretching leg bones',async()=>{
  const rig=new CharacterRig((await loadModelNode('performer-manuel')).scene);
  const rest=['L','R'].map(side=>[rig.position(`${side}Thigh`).distanceTo(rig.position(`${side}Calf`)),
    rig.position(`${side}Calf`).distanceTo(rig.position(`${side}Foot`))]);
  for(let i=0;i<120;i++){
    poseGround(rig,i/60,2);
    for(const [j,side] of ['L','R'].entries()){
      const a=rig.position(`${side}Thigh`),b=rig.position(`${side}Calf`),c=rig.position(`${side}Foot`);
      assert.ok(Math.abs(a.distanceTo(b)-rest[j][0])<1e-5);
      assert.ok(Math.abs(b.distanceTo(c)-rest[j][1])<1e-5);
      assert.ok(c.y>=.07&&c.y<.4);
    }
  }
});

test('new handling accelerates quickly and carries lateral momentum after throttle lift',()=>{
  const s=createCar();s.boundary={kind:'circle',radius:1000};
  for(let i=0;i<120;i++)stepCar(s,{throttle:1,brake:0,steer:0,handbrake:false},1/120);
  assert.ok(s.speed>13&&s.speed<18);
  s.yaw=0;s.vx=8;s.vz=10;s.speed=Math.hypot(8,10);s.steering=0;
  for(let i=0;i<30;i++)stepCar(s,{throttle:0,brake:0,steer:0,handbrake:false},1/120);
  assert.ok(s.vx>5.8,'sideways velocity must survive the first quarter-second of lift');
});
