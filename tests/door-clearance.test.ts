import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,SkinnedMesh,Vector3,Raycaster,DoubleSide} from 'three';
import {loadModelNode} from '../scripts/load-model-node.mjs';
import {DriverRig} from '../src/driver.ts';
import {createCar} from '../src/physics.ts';
import {carSurfaces} from '../src/car-surfaces.ts';
import {poseCrewSpecial} from '../src/crew-special-motion.ts';
import {reviewSideSurface} from '../scripts/review-side-surface.mjs';

for(const id of ['e30','e36','bmw-2002','e34','e30-pandem'])
test(`${id}: supported door poses keep leg skin outside the door and soles on the ledge`,async()=>{
  const car=(await loadModelNode(id)).scene,socket=car.getObjectByName('DriverSocket')!;
  const shell:Mesh[]=[];
  car.updateMatrixWorld(true);
  car.traverse(o=>{if(o instanceof Mesh && !(o instanceof SkinnedMesh))shell.push(o);});
  const actors=[];
  for(const [model,side] of [['performer-eric',1],['performer-manuel',-1]] as const) {
    const driver=new DriverRig((await loadModelNode(model)).scene);
    driver.fitTo(socket,side);actors.push({driver,model,side});
  }
  // Contact fitting must see shipped materials. Only the independent clearance
  // measurement uses both triangle sides, so reversed normals cannot hide a hit.
  for(const mesh of shell) {
    // Preserve single-material meshes: array materials raycast geometry groups only.
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(m=>m.clone()):mesh.material.clone();
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])
      material.side=DoubleSide;
  }
  for(const {driver,model,side} of actors) {
    const rig=driver.rig,contacts=driver.contacts!,state=createCar(),surface=reviewSideSurface(socket,side);
    state.perch.phase='perched';state.perch.pose=1;driver.routine=3;
    const legs=new Set(['LThigh','RThigh','LCalf','RCalf','LThighTwist','RThighTwist','LCalfTwist','RCalfTwist'].map(n=>rig.bone(n)));
    const arms=new Set(['L','R'].flatMap(s=>['UpperArm','Forearm','UpperArmTwist','ForearmTwist'].map(n=>rig.bone(`${s}${n}`))));
    const direction=new Vector3(-side,0,0).transformDirection(socket.matrixWorld);
    for(const pose of ['door','special'] as const) {
      if(pose==='door')driver.update(state.perch,true);
      else poseCrewSpecial(rig,4,2,contacts);
      for(const [i,name] of ['L','R'].entries()) {
        const label=`${model} ${pose} ${name}`;
        assert.ok(rig.position(`${name}Hand`).distanceTo(new Vector3(...contacts.hands[i]))<.002,`${label}: reachable grip`);
        assert.ok(rig.position(`${name}Foot`).distanceTo(new Vector3(...contacts.feet[i]))<.002,`${label}: reachable foot`);
      }
      let coverage=0,minimum=Infinity;
      const shoeBones=['L','R'].map(s=>new Set([rig.bone(`${s}Foot`),rig.bone(`${s}Toe0`)]));
      const soles=shoeBones.map(()=>({coverage:0,near:0,minimum:Infinity}));
      rig.root.traverse(mesh=>{
        if(!(mesh instanceof SkinnedMesh))return;
        mesh.skeleton.update();
        const indices=mesh.geometry.getAttribute('skinIndex'),weights=mesh.geometry.getAttribute('skinWeight');
        for(let vertex=0;vertex<indices.count;vertex++) {
          let leg=0,arm=0;const shoe=[0,0];
          for(let k=0;k<4;k++) {
            const bone=mesh.skeleton.bones[indices.getComponent(vertex,k)],weight=weights.getComponent(vertex,k);
            if(legs.has(bone))leg+=weight;
            if(arms.has(bone))arm+=weight;
            shoeBones.forEach((bones,i)=>{if(bones.has(bone))shoe[i]+=weight;});
          }
          const sampleLeg=vertex%15===0 && leg>=.5;
          if(!sampleLeg && arm<.5 && !shoe.some(w=>w>=.999))continue;
          const p=rig.root.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(vertex,new Vector3())));
          if(arm>=.5) {
            const outer=surface(p.y,p.z);
            if(outer)assert.ok(p.x-outer.x>=0,`${model} ${pose}: arm/window gap ${p.x-outer.x}`);
          }
          shoe.forEach((weight,i)=>{
            if(weight<.999)return;
            const outer=surface(p.y,p.z);
            if(outer)assert.ok(p.x-outer.x>=0,`${model} ${pose} ${i}: whole shoe/door gap ${p.x-outer.x}`);
            const [low,high]=contacts.feet[i][1]>=.6?[.6,.9]:[.24,.52];
            const hit=carSurfaces(socket).highest(side*p.x,p.z,low,high);
            if(!hit)return;
            const gap=p.y-hit.height;
            soles[i].coverage++;soles[i].minimum=Math.min(soles[i].minimum,gap);
            if(gap>=-.003 && gap<.015)soles[i].near++;
          });
          // Bounded door panel region; this is not a whole-body collision test.
          if(!sampleLeg || p.y<.52 || p.y>1.18 || Math.abs(p.z)>.55)continue;
          const hits=new Raycaster(socket.localToWorld(new Vector3(side*2,p.y,p.z)),direction)
            .intersectObjects(shell,false).map(h=>side*socket.worldToLocal(h.point.clone()).x)
            .filter(x=>x>.6 && x<1.4);
          if(!hits.length)continue;
          coverage++;minimum=Math.min(minimum,p.x-Math.max(...hits));
        }
      });
      assert.ok(coverage>50,`${model} ${pose}: door coverage ${coverage}`);
      assert.ok(minimum>.015,`${model} ${pose}: leg/door gap ${minimum}`);
      soles.forEach((sole,i)=>{
        assert.ok(sole.coverage>=3 && sole.near>=3,`${model} ${pose} ${i}: sole coverage ${JSON.stringify(sole)}`);
        assert.ok(sole.minimum>=-.003 && sole.minimum<.008,`${model} ${pose} ${i}: sole gap ${sole.minimum}`);
      });
    }
  }
});
