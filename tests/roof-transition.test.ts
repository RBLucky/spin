import test from 'node:test';
import assert from 'node:assert/strict';
import {SkinnedMesh,Vector3} from 'three';
import {loadModelNode} from '../scripts/load-model-node.mjs';
import {DriverRig} from '../src/driver.ts';
import {poseCrewSpecial} from '../src/crew-special-motion.ts';
import {carSurfaces} from '../src/car-surfaces.ts';
import {CREW_SPECIALS} from '../src/crew-special.ts';
import {fitRoofRecliner} from '../src/crew-roof-support.ts';

for(const id of ['e30','e36','bmw-2002','e34','e30-pandem'])
test(`${id}: roof entry, recliner, handstand and return keep the final skin above the roof`,async()=>{
  const car=(await loadModelNode(id)).scene,socket=car.getObjectByName('DriverSocket')!;
  const driver=new DriverRig((await loadModelNode('performer-manuel')).scene);
  driver.fitTo(socket,-1);
  const rig=driver.rig,surface=carSurfaces(socket),meshes:SkinnedMesh[]=[];
  rig.root.traverse(o=>{if(o instanceof SkinnedMesh)meshes.push(o);});
  const reclinerLift=fitRoofRecliner(rig,socket);
  for(const index of [0,3])for(const [start,end] of [[2,4],[CREW_SPECIALS[index].seconds-3,CREW_SPECIALS[index].seconds-1.7]]) {
    const frames=Math.round((end-start)*30);
    for(let frame=0;frame<=frames;frame++) {
      const time=start+(end-start)*frame/frames,label=`special ${index} at ${time}`;
      poseCrewSpecial(rig,index,time,driver.contacts,reclinerLift);
      if(index===3 || time<=3 || time>=CREW_SPECIALS[index].seconds-2)
        for(const [i,side] of ['L','R'].entries())
          assert.ok(rig.position(`${side}Hand`).distanceTo(new Vector3(...driver.contacts!.roofHands[i]))<.002,
            `${label} ${side}: planted palm remains reachable`);
      let minimum=Infinity,coverage=0;
      for(const mesh of meshes) {
        mesh.skeleton.update();
        const transform=rig.root.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
        for(let vertex=0;vertex<mesh.geometry.attributes.position.count;vertex++) {
          const p=mesh.getVertexPosition(vertex,new Vector3()).applyMatrix4(transform);
          const hit=surface.highest(-p.x,p.z,1.4,1.95);
          if(hit){coverage++;minimum=Math.min(minimum,p.y-hit.height);}
        }
      }
      assert.ok(coverage>10000,`${label}: full-skin roof coverage ${coverage}`);
      assert.ok(minimum>=0,`${label}: skin/roof gap ${minimum}`);
    }
  }
});
