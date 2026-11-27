import test from 'node:test';
import assert from 'node:assert/strict';
import {SkinnedMesh,Vector3} from 'three';
import {loadModelNode} from '../scripts/load-model-node.mjs';
import {DriverRig} from '../src/driver.ts';
import {poseCrewSpecial} from '../src/crew-special-motion.ts';
import {carSurfaces} from '../src/car-surfaces.ts';
import {reviewSideSurface} from '../scripts/review-side-surface.mjs';

for(const id of ['e30','e36','bmw-2002','e34','e30-pandem'])
test(`${id}: finale entry and recovery carry the feet clear of the door`,async()=>{
  const car=(await loadModelNode(id)).scene,socket=car.getObjectByName('DriverSocket')!;
  const driver=new DriverRig((await loadModelNode('performer-manuel')).scene);
  driver.fitTo(socket,-1);
  const rig=driver.rig,contacts=driver.contacts!,surface=reviewSideSurface(socket),top=carSurfaces(socket);
  const legs=new Set(['LThigh','RThigh','LCalf','RCalf','LThighTwist','RThighTwist','LCalfTwist','RCalfTwist'].map(n=>rig.bone(n)));
  const shoes=['L','R'].map(s=>new Set([rig.bone(`${s}Foot`),rig.bone(`${s}Toe0`)]));
  const samples:{mesh:SkinnedMesh;vertex:number;leg:boolean;shoe:number}[]=[];
  rig.root.traverse(mesh=>{
    if(!(mesh instanceof SkinnedMesh))return;
    const indices=mesh.geometry.getAttribute('skinIndex'),weights=mesh.geometry.getAttribute('skinWeight');
    for(let vertex=0;vertex<indices.count;vertex++) {
      let leg=0;
      const shoeWeights=[0,0];
      for(let k=0;k<4;k++) {
        const bone=mesh.skeleton.bones[indices.getComponent(vertex,k)],weight=weights.getComponent(vertex,k);
        if(legs.has(bone))leg+=weight;
        for(let foot=0;foot<2;foot++)if(shoes[foot].has(bone))shoeWeights[foot]+=weight;
      }
      const shoe=shoeWeights.findIndex(weight=>weight>=.999);
      if(leg>=.5 || shoe>=0)samples.push({mesh,vertex,leg:leg>=.5,shoe});
    }
  });
  let legCoverage=0,shoeCoverage=0,minLeg=Infinity,minShoe=Infinity;
  // Sample both directed paths: entry is staged separately from recovery.
  const times=[...Array.from({length:64},(_,i)=>9.6+i/60),
    ...Array.from({length:61},(_,i)=>13+i/60)];
  for(const time of times) {
    poseCrewSpecial(rig,4,time,contacts);
    rig.root.traverse(mesh=>{if(mesh instanceof SkinnedMesh)mesh.skeleton.update();});
    for(const {mesh,vertex,leg,shoe} of samples) {
      const p=rig.root.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(vertex,new Vector3())));
      // Below the open window, side clearance measures the solid door panel.
      if(leg && p.y>=.52 && p.y<=Math.min(...contacts.hands.map(p=>p[1]))-.08 && Math.abs(p.z)<=.55) {
        const hit=surface(p.y,p.z);
        if(hit) {
          legCoverage++;minLeg=Math.min(minLeg,p.x-hit.x);
          assert.ok(p.x-hit.x>.015,`${time}: leg sweeps through door (${p.x-hit.x})`);
        }
      }
      // Inboard forefeet can be above the ledge without intersecting it.
      if(shoe>=0) {
        const highSupport=contacts.feet[shoe][1]>=.6;
        const hit=top.highest(-p.x,p.z,highSupport?.6:.24,highSupport?.9:.52);
        if(hit) {
          shoeCoverage++;minShoe=Math.min(minShoe,p.y-hit.height);
          assert.ok(p.y-hit.height>=-.003,`${time}: shoe descends through ledge (${p.y-hit.height})`);
        }
      }
    }
  }
  assert.ok(legCoverage>1000,`leg coverage ${legCoverage}, minimum ${minLeg}`);
  assert.ok(shoeCoverage>50,`shoe coverage ${shoeCoverage}, minimum ${minShoe}`);
});
