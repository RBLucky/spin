import * as THREE from 'three';
import { BILLS_PERIMETER, BILLS_TYRE_WALLS, POST_WALLS } from './venue-layout.ts';

/** Shared placements for immediate fallback and the streamed, instanced scanned tyre. */
export function tyrePlacements() {
  const placements: THREE.Matrix4[] = [], dummy=new THREE.Object3D();
  for(const wall of [...BILLS_PERIMETER,...BILLS_TYRE_WALLS,...POST_WALLS]){
    const length=wall.halfLength*2,diameter=wall.halfWidth*2;
    const count=Math.max(1,Math.ceil(length/diameter-1e-6));
    for(let i=0;i<count;i++)for(let level=0;level<3;level++){
      const along=-wall.halfLength+wall.halfWidth+i*(length-diameter)/Math.max(1,count-1);
      dummy.position.set(wall.x+Math.sin(wall.yaw)*along,.175+level*.35,wall.z+Math.cos(wall.yaw)*along);
      dummy.rotation.set(0,wall.yaw+level*.7+(i%3)*.23,0);
      dummy.scale.set(1,1,1);dummy.updateMatrix();placements.push(dummy.matrix.clone());
    }
  }
  return placements;
}

export function buildTyreWalls() {
  const root=new THREE.Group();root.name='Bill$ N Smoke / tyre walls';
  const points=[[.29,-.16],[.45,-.175],[.60,-.12],[.62,-.05],[.62,.05],[.60,.12],[.45,.175],[.29,.16],[.29,-.16]];
  const geometry=new THREE.LatheGeometry(points.map(([x,y])=>new THREE.Vector2(x,y)),16);
  const placements=tyrePlacements();
  const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({color:0x232422,roughness:.94}),placements.length);
  mesh.name='Tyre wall fallback';
  placements.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
  mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);
  return root;
}

/** Bake scan transforms once; fit a flat tyre into the same physical 1.24m × .35m envelope. */
export function replaceTyreFallback(root:THREE.Object3D,source:THREE.Object3D) {
  const wallRoot=root.getObjectByName('Bill$ N Smoke / tyre walls');
  if(!wallRoot)return;
  const scan=source.clone(true);
  scan.rotation.x=-Math.PI/2;scan.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(scan),size=bounds.getSize(new THREE.Vector3()),centre=bounds.getCenter(new THREE.Vector3());
  if(Math.min(size.x,size.y,size.z)<=0)return;
  const normalize=new THREE.Matrix4().makeScale(1.24/size.x,.35/size.y,1.24/size.z)
    .multiply(new THREE.Matrix4().makeTranslation(-centre.x,-centre.y,-centre.z));
  const placements=tyrePlacements(),group=new THREE.Group();group.name='Scanned tyre walls';
  scan.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    const geometry=object.geometry.clone().applyMatrix4(normalize.clone().multiply(object.matrixWorld));
    const mesh=new THREE.InstancedMesh(geometry,object.material,placements.length);
    placements.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
  });
  const fallback=wallRoot.getObjectByName('Tyre wall fallback') as THREE.Mesh | undefined;
  if(!group.children.length)return;
  wallRoot.add(group);
  if(fallback){fallback.removeFromParent();fallback.geometry.dispose();(fallback.material as THREE.Material).dispose();}
}

/** Retain the measured positions while limiting expensive scan geometry to nearby stacks. */
export function streamWallDetail(root:THREE.Object3D,source:THREE.Object3D){
  const fallback=root.getObjectByName('Tyre wall fallback') as THREE.InstancedMesh;
  const parent=fallback.parent!;
  fallback.removeFromParent();
  replaceTyreFallback(root,source);
  parent.add(fallback);
  const scans:THREE.InstancedMesh[]=[];
  parent.getObjectByName('Scanned tyre walls')?.traverse(o=>{
    if(o instanceof THREE.InstancedMesh)scans.push(o);
  });
  const placements=tyrePlacements(),last=new THREE.Vector3(Infinity,0,0);
  let previousRadius=0;
  return (camera:THREE.Vector3,high:boolean)=>{
    if(!scans.length)return;
    const radius=high?25:13;
    if(radius===previousRadius && last.distanceToSquared(camera)<4)return;
    previousRadius=radius;
    last.copy(camera);
    let near=0,far=0;
    for(const matrix of placements){
      const m=matrix.elements;
      if((camera.x-m[12])**2+(camera.z-m[14])**2<radius**2){
        for(const mesh of scans)mesh.setMatrixAt(near,matrix);
        near++;
      }else fallback.setMatrixAt(far++,matrix);
    }
    fallback.count=far;fallback.instanceMatrix.needsUpdate=true;
    for(const mesh of scans){mesh.count=near;mesh.instanceMatrix.needsUpdate=true;}
  };
}
