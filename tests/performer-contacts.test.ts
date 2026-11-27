import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Group,SkinnedMesh,Raycaster,Mesh,Matrix3} from 'three';
import {loadModelNode} from '../scripts/load-model-node.mjs';
import {CharacterRig} from '../src/character-rig.ts';
import {DriverRig} from '../src/driver.ts';
import {doorContacts} from '../src/performer-contacts.ts';
import {createCar} from '../src/physics.ts';
import {reviewSideSurface} from '../scripts/review-side-surface.mjs';

type Point=[number,number,number];
test('palm and shoe roll follow surface normals without moving contact joints',async()=>{
  const rig=new CharacterRig((await loadModelNode('performer-eric')).scene);
  for(const side of ['L','R']){
    const wrist=rig.position(`${side}Hand`),ankle=rig.position(`${side}Foot`);
    rig.palm(side,[-1,0,0],[0,-1,0]);
    const finger=rig.position(`${side}MiddleKnuckle`).sub(wrist).normalize();
    const palm=rig.position(`${side}Finger1`).sub(wrist)
      .cross(rig.position(`${side}PinkyKnuckle`).sub(wrist))
      .multiplyScalar(side==='L'?-1:1).normalize();
    assert.ok(finger.dot(new Vector3(-1,0,0))>.999);
    assert.ok(palm.dot(new Vector3(0,-1,0))>.98);
    rig.foot(side,[0,-.03,.18]);
    assert.ok(rig.position(`${side}Hand`).distanceTo(wrist)<1e-5);
    assert.ok(rig.position(`${side}Foot`).distanceTo(ankle)<1e-5);
  }
});

test('upper and lower twist helpers retain endpoints and reset independently',async()=>{
  const rig=new CharacterRig((await loadModelNode('performer-eric')).scene);
  const saved=['LUpperArmTwist','LThighTwist'].map(n=>rig.bone(n).quaternion.clone());
  for(const [start,end] of [['LUpperArm','LForearm'],['LThigh','LCalf']]){
    const axis=rig.position(end).sub(rig.position(start)).normalize().toArray() as Point;
    rig.turn(start,axis,.8);
  }
  const endpoints=['LHand','LFoot'].map(n=>rig.position(n));
  rig.finishPose();
  ['LHand','LFoot'].forEach((n,i)=>assert.ok(rig.position(n).distanceTo(endpoints[i])<1e-5));
  ['LUpperArmTwist','LThighTwist'].forEach((n,i)=>assert.ok(rig.bone(n).quaternion.angleTo(saved[i])>.1));
  rig.reset();
  ['LUpperArmTwist','LThighTwist'].forEach((n,i)=>assert.ok(rig.bone(n).quaternion.angleTo(saved[i])<1e-5));
});

for(const id of ['e30','e36','bmw-2002','e34','e30-pandem'])test(`${id}: both door grips and bonnet feet are reachable on both sides`,async()=>{
  const car=(await loadModelNode(id)).scene;
  const socket=car.getObjectByName('DriverSocket')!;
  for(const [model,side] of [['performer-eric',1],['performer-eric',-1],['performer-manuel',-1]] as const){
    const driver=new DriverRig((await loadModelNode(model)).scene);driver.fitTo(socket,side);
    const state=createCar();state.perch.phase='perched';state.perch.pose=1;
    for(const routine of [3,4]){
      driver.routine=routine;driver.update(state.perch,true);
      const contacts=driver.contacts!;
      ['L','R'].forEach((s,i)=>{
        if(routine===3)assert.ok(driver.rig.position(`${s}Hand`).distanceTo(new Vector3(...contacts.hands[i]))<.002,`${s} hand`);
        const foot=(routine===3?contacts.feet:contacts.bonnetFeet)[i];
        assert.ok(driver.rig.position(`${s}Foot`).distanceTo(new Vector3(...foot))<.002,`${s} foot`);
      });
      if(routine===4) {
        const sideSurface=reviewSideSurface(socket,side);
        const surfaces:Mesh[]=[];
        car.updateMatrixWorld(true);
        car.traverse(o=>{if(o instanceof Mesh && !(o instanceof SkinnedMesh))surfaces.push(o);});
        const down=new Vector3(0,-1,0).transformDirection(socket.matrixWorld),up=down.clone().negate();
        for(const s of ['L','R']) {
          const shoe=new Set([driver.rig.bone(`${s}Foot`),driver.rig.bone(`${s}Toe0`)]);
          let minimum=Infinity,coverage=0;
          driver.root.traverse(o=>{
            if(!(o instanceof SkinnedMesh))return;
            o.skeleton.update();
            const indices=o.geometry.getAttribute('skinIndex'),weights=o.geometry.getAttribute('skinWeight');
            for(let j=0;j<indices.count;j++){
              let weight=0;
              for(let k=0;k<4;k++)if(shoe.has(o.skeleton.bones[indices.getComponent(j,k)]))
                weight+=weights.getComponent(j,k);
              if(weight<.999)continue;
              const local=driver.root.worldToLocal(o.localToWorld(o.getVertexPosition(j,new Vector3())));
              if(contacts.bonnetFeet[s==='L'?0:1][0]>=.6) {
                const outer=sideSurface(local.y,local.z);
                if(outer)assert.ok(local.x-outer.x>=0,`${model} ${s}: whole shoe/wing gap ${local.x-outer.x}`);
              }
              const point=socket.localToWorld(new Vector3(side*local.x,local.y,local.z));
              const ray=new Raycaster(socket.localToWorld(new Vector3(side*local.x,1.39,local.z)),down,0,.7);
              for(const hit of ray.intersectObjects(surfaces,false)) {
                if(!hit.face)continue;
                const mesh=hit.object as Mesh,mat=Array.isArray(mesh.material)?mesh.material[hit.face.materialIndex]:mesh.material;
                const normal=hit.face.normal.clone().applyNormalMatrix(new Matrix3().getNormalMatrix(mesh.matrixWorld));
                const height=socket.worldToLocal(hit.point.clone()).y;
                if(mat.transparent || normal.dot(up)<.65 || height<.8 || height>1.35)continue;
                minimum=Math.min(minimum,point.clone().sub(hit.point).dot(up));coverage++;
              }
            }
          });
          assert.ok(coverage>50,`${s}: meaningful shoe/bodywork coverage`);
          assert.ok(minimum>=-.003 && minimum<.008,`${s}: skinned sole gap ${minimum}`);
        }
      }
    }
  }
  // A different world placement must produce the same socket-local fit.
  const fresh=(await loadModelNode(id)).scene,world=new Group();world.add(fresh);
  world.position.set(12,3,-8);world.quaternion.setFromAxisAngle(new Vector3(0,1,0),1.2);
  const a=doorContacts(socket),b=doorContacts(fresh.getObjectByName('DriverSocket')!);
  for(const key of ['hands','feet','bonnetFeet'] as const)
    a[key].forEach((p,i)=>assert.ok(new Vector3(...p).distanceTo(new Vector3(...b[key][i]))<1e-5));
});
