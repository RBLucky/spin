import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, DataTexture, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { VENUES, venueById, venueObstacles } from '../src/venues.ts';
import { buildBillsAndSmoke, billsGroundGeometry } from '../src/venue-scene.ts';
import { BILLS_BOUNDARY, BILLS_ISLANDS, BILLS_TYRE_WALLS, ORIGINAL_VENUE_AREA } from '../src/venue-layout.ts';
import { buildTyreWalls, replaceTyreFallback, tyrePlacements } from '../src/venue-tyres.ts';
import { createCar, stepCar, perchBlockReason, FIXED_STEP } from '../src/physics.ts';
import { boundaryEdges, boundaryExtents, DEFAULT_FOOTPRINT, solidClearance, sweepCollision, wallClearance } from '../src/collision.ts';
import { CrowdLife } from '../src/crowd-life.ts';
import { FRIEND, friendBlockReason, requestFriend } from '../src/friend-challenge.ts';
import { demoInput } from '../src/demo.ts';
import { loadModelNode } from '../scripts/load-model-node.mjs';

const idle={throttle:0,brake:0,steer:0,handbrake:false};
function stateFor(id:'the-yard'|'bills-smoke') {
  const s=createCar();s.obstacles=venueObstacles(id);s.boundary=venueById(id).boundary;return s;
}
test('both venues support three clean doughnuts without obstruction in either direction',()=>{
  for(const venue of VENUES)for(const direction of [-1,1]){
    const s=stateFor(venue.id);
    for(let i=0;i<3600 && s.duo.phase==='riding';i++){
      stepCar(s,{throttle:1,brake:0,steer:.85*direction,handbrake:true},FIXED_STEP,true,false);
      assert.equal(s.hit,false,`${venue.id}: central spin must stay clear`);
      assert.equal(s.failure.active,false);
    }
    assert.ok(s.doughnuts>=3);assert.equal(s.duo.phase,'climbing');
  }
});
test('Bill$ N Smoke asphalt is noncircular and exactly four times the former area',()=>{
  assert.equal(BILLS_BOUNDARY.kind,'polygon');
  if(BILLS_BOUNDARY.kind!=='polygon')return;
  const points=BILLS_BOUNDARY.points;
  const area=points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p.x*q.z-q.x*p.z;},0)/2;
  assert.ok(Math.abs(area/ORIGINAL_VENUE_AREA-4)<1e-10);
  const geometry=billsGroundGeometry(),p=geometry.getAttribute('position'),uv=geometry.getAttribute('uv'),n=geometry.getAttribute('normal');
  const ext=boundaryExtents(BILLS_BOUNDARY),index=geometry.index!;
  let renderedArea=0;
  for(let i=0;i<index.count;i+=3){
    const a=new Vector3().fromBufferAttribute(p,index.getX(i));
    const b=new Vector3().fromBufferAttribute(p,index.getX(i+1));
    const c=new Vector3().fromBufferAttribute(p,index.getX(i+2));
    renderedArea+=b.sub(a).cross(c.sub(a)).length()/2;
  }
  assert.ok(Math.abs(renderedArea-area)<.01);
  for(let i=0;i<p.count;i++){
    assert.ok(n.getY(i)>.999);
    assert.ok(Math.abs(uv.getX(i)-(.5+p.getX(i)/(2*ext.halfWidth)))<1e-6);
    assert.ok(Math.abs(uv.getY(i)-(.5-p.getZ(i)/(2*ext.halfLength)))<1e-6);
  }
  geometry.dispose();
});
test('all straight and clipped boundary edges stop swept cars with inward normals',()=>{
  for(const edge of boundaryEdges(BILLS_BOUNDARY)){
    const x=(edge.a.x+edge.b.x)/2,z=(edge.a.z+edge.b.z)/2;
    const from={x:x+edge.nx*8,z:z+edge.nz*8,yaw:.37},to={x:x-edge.nx*8,z:z-edge.nz*8,yaw:.9};
    const hit=sweepCollision(from,to,DEFAULT_FOOTPRINT,[],BILLS_BOUNDARY);
    assert.equal(hit?.kind,'wall');assert.ok(hit);
    assert.ok(hit.nx*edge.nx+hit.nz*edge.nz>.99);
    assert.ok(wallClearance(hit,DEFAULT_FOOTPRINT,BILLS_BOUNDARY)>=-1e-6);
  }
  // Valid space beyond the former circular wall, including a rectangular corner.
  for(const p of [{x:45,z:0,yaw:0},{x:59,z:32,yaw:.4}])
    assert.equal(sweepCollision(p,p,DEFAULT_FOOTPRINT,venueObstacles('bills-smoke'),BILLS_BOUNDARY),null);
});
test('internal tyre walls catch fast sweeps and exposed contact still forfeits the run',()=>{
  for(const wall of BILLS_TYRE_WALLS){
    const nx=Math.cos(wall.yaw),nz=-Math.sin(wall.yaw);
    const from={x:wall.x+nx*8,z:wall.z+nz*8,yaw:wall.yaw};
    const to={x:wall.x-nx*8,z:wall.z-nz*8,yaw:wall.yaw};
    assert.equal(sweepCollision(from,to,DEFAULT_FOOTPRINT,[wall],BILLS_BOUNDARY)?.kind,'obstacle');
    const s=stateFor('bills-smoke');
    Object.assign(s,{x:wall.x+nx*(wall.halfWidth+s.footprint.halfWidth-.01),
      z:wall.z+nz*(wall.halfWidth+s.footprint.halfWidth-.01),yaw:wall.yaw,score:4200,streetCred:90});
    s.duo.phase='holding';s.duo.pose=1;
    stepCar(s,idle,FIXED_STEP,true,false);
    assert.equal(s.failure.active,true);assert.equal(s.failure.reason,'obstacle');
    assert.equal(s.score,0);assert.equal(s.streetCred,0);
  }
});
test('venue collider lists are isolated and internal walls affect stunt clearance',()=>{
  const copy=venueObstacles('bills-smoke');copy[0].x=0;
  assert.notEqual(venueObstacles('bills-smoke')[0].x,0);assert.deepEqual(venueObstacles('the-yard'),[]);
  const s=stateFor('bills-smoke');
  Object.assign(s,{x:-30,z:0,speed:8,slip:.3,yawRate:1});
  s.perch.stable=3;
  assert.ok(solidClearance(s,s.footprint,s.obstacles,s.boundary)<8);
  assert.equal(perchBlockReason(s,false),null);
});
test('dance-circle placement clears the full orbit and rejects internal dividers',()=>{
  for(const pose of [{x:22,z:8,yaw:0},{x:-20,z:-8,yaw:Math.PI}]){
    const s=stateFor('bills-smoke');Object.assign(s,pose);
    assert.equal(friendBlockReason(s),null);
    assert.equal(requestFriend(s),true);
    for(let i=0;i<72;i++){
      const a=i/72*Math.PI*2,b=(i+1)/72*Math.PI*2;
      assert.equal(sweepCollision(
        {x:s.friend.x+FRIEND.maxRadius*Math.cos(a),z:s.friend.z+FRIEND.maxRadius*Math.sin(a),yaw:-a},
        {x:s.friend.x+FRIEND.maxRadius*Math.cos(b),z:s.friend.z+FRIEND.maxRadius*Math.sin(b),yaw:-b},
        s.footprint,s.obstacles,s.boundary),null);
    }
  }
  for(const pose of [{x:-29,z:0,yaw:0},{x:55,z:24,yaw:Math.PI/2},{x:69,z:0,yaw:Math.PI}]){
    const s=stateFor('bills-smoke');Object.assign(s,pose);
    assert.equal(requestFriend(s),false);
    assert.equal(s.friend.phase,'seated');
  }
});
test('enlarged venue demo completes without wall or obstacle failure',()=>{
  const s=stateFor('bills-smoke');
  for(let i=0;i<90/FIXED_STEP;i++)stepCar(s,demoInput(s),FIXED_STEP,true,false);
  assert.equal(s.failure.active,false);
  assert.ok(s.perch.completed>0);
  assert.equal(s.perch.phase,'driving');
});
test('polygon corner contact resolves both adjoining boundary planes',()=>{
  if(BILLS_BOUNDARY.kind!=='polygon')return;
  for(const corner of BILLS_BOUNDARY.points)for(const yaw of [0,.7,1.5,2.3]){
    const length=Math.hypot(corner.x,corner.z),dx=corner.x/length,dz=corner.z/length;
    const hit=sweepCollision({x:corner.x-dx*8,z:corner.z-dz*8,yaw},
      {x:corner.x+dx*8,z:corner.z+dz*8,yaw},DEFAULT_FOOTPRINT,[],BILLS_BOUNDARY);
    assert.ok(hit);assert.equal(hit.kind,'wall');
    assert.ok(wallClearance(hit,DEFAULT_FOOTPRINT,BILLS_BOUNDARY)>=-1e-6);
  }
});
test('all five cars fit central space and the connecting passages',async()=>{
  for(const id of ['e30','e36','bmw-2002','e34','e30-pandem']){
    const car=(await loadModelNode(id)).scene,size=new Box3().setFromObject(car).getSize(new Vector3());
    const footprint={halfWidth:size.x/2,halfLength:size.z/2};
    for(let i=0;i<72;i++){
      const a=i/72*Math.PI*2,b=(i+1)/72*Math.PI*2;
      assert.equal(sweepCollision({x:23*Math.cos(a),z:23*Math.sin(a),yaw:-a},
        {x:23*Math.cos(b),z:23*Math.sin(b),yaw:-b},footprint,venueObstacles('bills-smoke'),BILLS_BOUNDARY),null,id);
    }
    for(const z of [-37,37])
      assert.equal(sweepCollision({x:-60,z,yaw:Math.PI/2},{x:60,z,yaw:Math.PI/2},
        footprint,venueObstacles('bills-smoke'),BILLS_BOUNDARY),null,`${id}: cross-arena passage`);
  }
});
test('crowd and security stay behind the enlarged perimeter and reset to the Yard',()=>{
  const life=new CrowdLife(true),car=stateFor('bills-smoke');
  for(let i=0;i<1600;i++)life.update(.05,car,true);
  for(const p of life.people){
    const position=life.position(p);
    assert.ok(wallClearance({...position,yaw:0},{halfWidth:0,halfLength:0},BILLS_BOUNDARY)<-2.3);
  }
  for(const g of life.incidents)for(const guard of [false,true]){
    const p=life.incidentPosition(g,guard);
    assert.ok(wallClearance({...p,yaw:0},{halfWidth:0,halfLength:0},BILLS_BOUNDARY)<-1.5);
  }
  const yard=new CrowdLife();const p=yard.position(yard.people[0]);
  assert.ok(Math.abs(Math.hypot(p.x,p.z)-yard.people[0].radius)<1e-8);
});
test('scanned tyre walls replace the fallback at identical instance positions',async()=>{
  const root=buildTyreWalls(),placements=tyrePlacements();
  const fallback=root.children[0] as InstancedMesh;
  assert.equal(fallback.count,placements.length);
  const source=(await loadModelNode('old-tyre')).scene;
  const rotation=source.rotation.clone();replaceTyreFallback(root,source);
  assert.ok(!root.getObjectByName('Tyre wall fallback'));
  assert.ok(source.rotation.equals(rotation),'loading does not rotate the original scan');
  let meshes=0;
  root.traverse(o=>{
    if(!(o instanceof InstancedMesh))return;meshes++;
    assert.equal(o.count,placements.length);
    const matrix=new Matrix4();o.getMatrixAt(50,matrix);
    matrix.elements.forEach((v,i)=>assert.ok(Math.abs(v-placements[50].elements[i])<1e-5));
  });
  assert.ok(meshes>0);
});
test('geometry and signs match the layout without circular scenery',()=>{
  const mat=new MeshStandardMaterial(),rubber=new DataTexture(),signs:string[]=[];
  const scene=buildBillsAndSmoke({asphalt:mat,concrete:[mat,mat,mat]},rubber,(title,subtitle)=>{
    signs.push(`${title}|${subtitle}`);return new DataTexture();
  });
  for(const obstacle of BILLS_ISLANDS){
    const island=scene.getObjectByName(obstacle.id)!;
    const solid=island.children[0] as Mesh;
    assert.ok(solid);assert.equal(island.position.x,obstacle.x);
    assert.ok(Math.abs((solid.geometry as any).parameters.width-obstacle.halfWidth*2)<1e-6);
  }
  assert.equal(new Set(signs).size,signs.length);assert.ok(signs.length<15);
  const stands=scene.getObjectsByProperty('name','Fenced spectator grandstand');
  assert.equal(stands.length,4);
  for(const stand of stands){
    const banner=stand.getObjectByName('Sign / Smoke Wheels Not Drugs') as Mesh;
    assert.ok(banner);
    const uv=banner.geometry.getAttribute('uv');
    assert.equal(Math.max(...Array.from({length:uv.count},(_,i)=>uv.getX(i))),1);
  }
  assert.ok(!signs.some(s=>/50[×x]|markup/i.test(s)));
  assert.ok(scene.getObjectByName('Spectator mesh fencing'));
  assert.ok(scene.getObjectByName('Bill$ N Smoke / tyre walls'));
  assert.ok(scene.getObjectByName('MadBull / controlling interest'));
});
