import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Mesh,SkinnedMesh,Raycaster,Matrix3} from 'three';
import {loadModelNode} from '../scripts/load-model-node.mjs';
import {FriendRig} from '../src/friend.ts';
import {createCar} from '../src/physics.ts';
import {carSurfaces} from '../src/car-surfaces.ts';

test('reclined passenger skin rests above each roof, including after car movement and reattachment',async()=>{
  const donor=await loadModelNode('manuel');donor.scene.animations=donor.animations;
  const friend=new FriendRig((await loadModelNode('performer-manuel')).scene,donor.scene);
  for(const id of ['e30','e36','bmw-2002','e34','e30-pandem']){
    const car=(await loadModelNode(id)).scene,world=new Group();world.add(car,friend.root);
    const socket=car.getObjectByName('DriverSocket')!;
    friend.attach(socket);
    const s=createCar();Object.assign(s.special,{active:true,index:0,elapsed:4.5});
    friend.update(s,0,false);world.updateMatrixWorld(true);
    const surfaces=carSurfaces(socket),points:{point:Vector3;gap:number}[]=[];
    friend.performer.root.traverse(o=>{
      if(!(o instanceof SkinnedMesh))return;o.skeleton.update();
      for(let i=0;i<o.geometry.getAttribute('position').count;i++){
        const point=socket.worldToLocal(o.localToWorld(o.getVertexPosition(i,new Vector3())));
        const roof=surfaces.highest(point.x,point.z,1.4,1.95);
        if(roof)points.push({point,gap:point.y-roof.height});
      }
    });
    assert.ok(points.length>10000,`${id}: meaningful full-skin coverage`);
    points.sort((a,b)=>a.gap-b.gap);
    assert.ok(points[0].gap>=.0029 && points[0].gap<.0031,`${id}: supported without penetration (${points[0].gap})`);
    // Independently check the nearest skin points against Three.js triangles.
    const meshes:Mesh[]=[];car.traverse(o=>{if(o instanceof Mesh && !(o instanceof SkinnedMesh))meshes.push(o);});
    const up=new Vector3(0,1,0).transformDirection(socket.matrixWorld);
    for(const {point} of points.slice(0,12)){
      const start=socket.localToWorld(new Vector3(point.x,2.1,point.z));
      const hits=new Raycaster(start,up.clone().negate(),0,1).intersectObjects(meshes,false);
      const roof=hits.find(hit=>{
        if(!hit.face)return false;
        const mesh=hit.object as Mesh,mat=Array.isArray(mesh.material)?mesh.material[hit.face.materialIndex]:mesh.material;
        const y=socket.worldToLocal(hit.point.clone()).y;
        const normal=hit.face.normal.clone().applyNormalMatrix(new Matrix3().getNormalMatrix(mesh.matrixWorld));
        return !mat.transparent && normal.dot(up)>.65 && y>=1.4 && y<=1.95;
      });
      assert.ok(roof,`${id}: independent roof ray coverage`);
      const gap=socket.localToWorld(point.clone()).sub(roof.point).dot(up);
      assert.ok(gap>=.001 && gap<.008,`${id}: independent supported skin (${gap})`);
    }
    const before=friend.performer.rig.position('Pelvis');
    car.position.set(12,.2,-8);car.rotation.set(.05,.7,-.03);world.updateMatrixWorld(true);
    friend.attach(socket);friend.update(s,0,false);
    assert.ok(friend.performer.rig.position('Pelvis').distanceTo(before)<1e-5,`${id}: cached fit survives movement`);
  }
});
