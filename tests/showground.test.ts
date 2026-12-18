import test from 'node:test';
import assert from 'node:assert/strict';
import { DataTexture, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import { loadModelNode } from '../scripts/load-model-node.mjs';
import { buildBillsAndSmoke } from '../src/venue-scene.ts';
import { MARSHAL_POSTS, BILLS_OBSTACLES, BILLS_BOUNDARY } from '../src/venue-layout.ts';
import { sweepCollision, DEFAULT_FOOTPRINT } from '../src/collision.ts';
import { coverLevel, EventCrew } from '../src/event-crew.ts';
import { buildTyreWalls, streamWallDetail, tyrePlacements } from '../src/venue-tyres.ts';

test('marshal refuges block approaches from either lane and contain the staff',async()=>{
  const crew=new EventCrew((await loadModelNode('people/Male_Adult_12')).scene);
  assert.equal(crew.root.children.length,4);
  MARSHAL_POSTS.forEach((post,i)=>{
    const {x,z}=crew.root.children[i].position;
    assert.ok(Math.abs(x-post.x)<post.halfWidth && z===post.z);
    for(const side of [-1,1]){
      const from={x:x+side*8,z,yaw:Math.PI/2};
      assert.equal(sweepCollision(from,{x,z,yaw:from.yaw},DEFAULT_FOOTPRINT,BILLS_OBSTACLES,BILLS_BOUNDARY)?.kind,'obstacle');
    }
    const approach={x:x-14,z,vx:18,vz:0};
    assert.equal(coverLevel(x,z,approach),1);
    assert.equal(coverLevel(x,z,{...approach,vx:-18}),0);
    const helmet=crew.root.children[i].getObjectByName('Crew helmet')!;
    const upright=helmet.getWorldPosition(new Vector3());
    crew.update(.5,approach);
    const pose=helmet.getWorldPosition(new Vector3());
    assert.ok(upright.y-pose.y>.5);
    crew.update(0,{x:0,z:0,vx:0,vz:0});
    assert.ok(helmet.getWorldPosition(new Vector3()).equals(pose));
    crew.reset();
    assert.ok(helmet.getWorldPosition(new Vector3()).distanceTo(upright)<1e-5);
  });
});

test('distance tiers preserve every tyre with no duplicates',async()=>{
  const root=buildTyreWalls();
  const update=streamWallDetail(root,(await loadModelNode('old-tyre')).scene);
  const positions=tyrePlacements();
  const matrix=new Matrix4();
  const key=(m:Matrix4)=>m.elements.slice(12,15).map(x=>x.toFixed(3)).join(',');
  for(const high of [true,false]){
    update(new Vector3(30,1,5),high);
    const seen=new Set<string>();
    const near=root.getObjectByName('Scanned tyre walls')!.children[0] as InstancedMesh;
    assert.ok(near.count>0&&near.count<positions.length);
    for(const mesh of [near,root.getObjectByName('Tyre wall fallback') as InstancedMesh]){
      for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);seen.add(key(matrix));}
    }
    assert.deepEqual(seen,new Set(positions.map(key)));
  }
});

test('all four stadium boards share one feed',()=>{
  const mat=new MeshStandardMaterial(),feed=new DataTexture();
  const venue=buildBillsAndSmoke({asphalt:mat,concrete:[mat,mat]},new DataTexture(),()=>new DataTexture(),feed);
  const screens=venue.getObjectsByProperty('name','Live / crowd score');
  assert.equal(screens.length,4);
  for(const screen of screens)assert.equal(screen.material.map,feed);
});
