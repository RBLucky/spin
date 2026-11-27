import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Mesh,SkinnedMesh,Raycaster,Matrix3} from 'three';
import {loadModelNode} from '../scripts/load-model-node.mjs';
import {FriendRig} from '../src/friend.ts';
import {createCar} from '../src/physics.ts';
import {CREW_SPECIALS} from '../src/crew-special.ts';

test('five exclusive sequences have finite continuous joints, seated endpoints and pause stability on all cars',async()=>{
  const model=await loadModelNode('manuel');model.scene.animations=model.animations;
  const friend=new FriendRig((await loadModelNode('performer-manuel')).scene,model.scene);
  const names=['Head','Pelvis','LHand','RHand','LFoot','RFoot'];
  for(const id of ['e30','e36','bmw-2002','e34','e30-pandem']){
    const car=(await loadModelNode(id)).scene,world=new Group();world.add(car,friend.root);
    friend.attach(car.getObjectByName('DriverSocket')!);
    const s=createCar();friend.update(s,0,false);
    const sample=()=>names.map(n=>friend.performer.rig.bone(n).getWorldPosition(new Vector3()));
    const seated=sample();
    for(let index=0;index<5;index++){
      Object.assign(s.special,{active:true,index,elapsed:0});friend.update(s,0,false);
      sample().forEach((v,j)=>assert.ok(v.distanceTo(seated[j])<1e-5,`${id} ${index} start`));
      let previous=sample();
      const duration=CREW_SPECIALS[index].seconds;
      for(let frame=1;frame<=duration*120;frame++){
        s.special.elapsed=frame/120;friend.update(s,0,false);
        const pose=sample();
        pose.forEach((v,j)=>{
          assert.ok(Number.isFinite(v.length()));
          assert.ok(v.distanceTo(previous[j])<.22,`${id} ${index} ${names[j]} jump at ${s.special.elapsed}`);
        });
        const rig=friend.performer.rig;
        const shoulders=rig.position('LUpperArm').sub(rig.position('RUpperArm')).normalize();
        const crossedFlourish=index===2 && s.special.elapsed>3 && s.special.elapsed<8.5;
        if(!crossedFlourish)
          assert.ok(rig.position('LHand').sub(rig.position('RHand')).dot(shoulders)>=-1e-5,
            `${id} ${index}: unintended arm crossing at ${s.special.elapsed}`);
        previous=pose;
      }
      sample().forEach((v,j)=>assert.ok(v.distanceTo(seated[j])<1e-5,`${id} ${index} end`));
      s.special.elapsed=4.5;friend.update(s,0,false);const pose=sample();friend.update(s,0,false);
      sample().forEach((v,j)=>assert.ok(v.distanceTo(pose[j])<1e-5));
      s.special.active=false;
    }
  }
});

test('handstand has two reachable skinned palm supports on every passenger-side roof',async()=>{
  const model=await loadModelNode('manuel');model.scene.animations=model.animations;
  const friend=new FriendRig((await loadModelNode('performer-manuel')).scene,model.scene);
  for(const id of ['e30','e36','bmw-2002','e34','e30-pandem']){
    const car=(await loadModelNode(id)).scene,world=new Group();
    car.position.set(12,0,-8);car.rotation.y=.7;
    world.add(car,friend.root);
    const socket=car.getObjectByName('DriverSocket')!;
    friend.attach(socket);
    const s=createCar();Object.assign(s.special,{active:true,index:3,elapsed:4});
    friend.update(s,0,false);world.updateMatrixWorld(true);
    const rig=friend.performer.rig,contacts=friend.performer.contacts!;
    const surfaces:Mesh[]=[];
    car.traverse(o=>{if(o instanceof Mesh && !(o instanceof SkinnedMesh))surfaces.push(o);});
    const up=new Vector3(0,1,0).transformDirection(socket.matrixWorld);
    const down=up.clone().negate(),scale=socket.getWorldScale(new Vector3()).y;
    assert.ok(rig.position('Pelvis').y>rig.position('Head').y+.4,`${id}: inverted body`);
    for(const [index,side] of ['L','R'].entries()){
      const target=new Vector3(...contacts.roofHands[index]);target.x*=-1;socket.localToWorld(target);
      assert.ok(rig.bone(`${side}Hand`).getWorldPosition(new Vector3()).distanceTo(target)<.002,
        `${id} ${side}: reachable wrist`);
      const bones=new Set();
      rig.bone(`${side}Hand`).traverse(o=>{if(o instanceof SkinnedMesh)return;bones.add(o);});
      let minimum=Infinity,coverage=0;
      rig.root.traverse(o=>{
        if(!(o instanceof SkinnedMesh))return;o.skeleton.update();
        const indices=o.geometry.getAttribute('skinIndex'),weights=o.geometry.getAttribute('skinWeight');
        for(let i=0;i<indices.count;i++){
          let weight=0;
          for(let k=0;k<4;k++)if(bones.has(o.skeleton.bones[indices.getComponent(i,k)]))
            weight+=weights.getComponent(i,k);
          if(weight<.999)continue;
          const point=o.localToWorld(o.getVertexPosition(i,new Vector3()));
          const local=socket.worldToLocal(point.clone());local.y=2.1;
          const ray=new Raycaster(socket.localToWorld(local),down,0,.7*scale);
          for(const hit of ray.intersectObjects(surfaces,false)){
            if(!hit.face)continue;
            const mesh=hit.object as Mesh,mat=Array.isArray(mesh.material)?mesh.material[hit.face.materialIndex]:mesh.material;
            const normal=hit.face.normal.clone().applyNormalMatrix(new Matrix3().getNormalMatrix(mesh.matrixWorld));
            const y=socket.worldToLocal(hit.point.clone()).y;
            if(mat.transparent||normal.dot(up)<.65||y<1.4||y>1.95)continue;
            minimum=Math.min(minimum,point.clone().sub(hit.point).dot(up));coverage++;
          }
        }
      });
      assert.ok(coverage>100,`${id} ${side}: meaningful palm/roof coverage`);
      assert.ok(minimum>=-.003 && minimum<.008,`${id} ${side}: skin gap ${minimum}`);
    }
  }
});
