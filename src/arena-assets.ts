import * as THREE from 'three';
import { PIT_RADIUS } from './physics';
import { loadModel } from './models';
import { inGate } from './crowd-life';

/** Reuse each scanned mesh/material in an instanced draw, keeping the arena affordable. */
function instances(source: THREE.Object3D, placements: THREE.Matrix4[], name: string) {
  source.updateMatrixWorld(true);
  const group = new THREE.Group(); group.name = name;
  source.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
    const mesh = new THREE.InstancedMesh(geometry, object.material, placements.length);
    placements.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere(); group.add(mesh);
  });
  return group;
}

export async function loadArenaAssets(anisotropy: number) {
  const [barrier, tyre] = await Promise.all([
    loadModel('concrete-barrier', anisotropy), loadModel('old-tyre', anisotropy),
  ]);
  const root = new THREE.Group(); root.name = 'Authored arena props';
  const colliders: import('./collision').Obstacle[] = [];
  root.userData.colliders=colliders;
  const dummy = new THREE.Object3D();
  const bounds = new THREE.Box3().setFromObject(barrier), size = bounds.getSize(new THREE.Vector3());
  const scale = 0.95 / size.y;
  // Space from the asset's real dimensions instead of stretching its UVs.
  const radius = PIT_RADIUS + size.z * scale / 2 + 0.06;
  const count = Math.ceil(2 * Math.PI * radius / (size.x * scale * 0.98));
  const placements: THREE.Matrix4[] = [];
  for (let i = 0; i < count; i++) {
    const angle = i / count * Math.PI * 2;
    if (inGate(angle, .07)) continue;
    dummy.position.set(Math.sin(angle) * radius, -bounds.min.y * scale, Math.cos(angle) * radius);
    dummy.rotation.set(0, angle, 0); dummy.scale.setScalar(scale); dummy.updateMatrix();
    placements.push(dummy.matrix.clone());
    colliders.push({id:`barrier-${i}`,x:dummy.position.x,z:dummy.position.z,yaw:angle,
      halfWidth:size.x*scale/2,halfLength:size.z*scale/2});
  }
  root.add(instances(barrier, placements, 'Scanned concrete perimeter'));
  // The scan arrives standing in XY; lay it flat before measuring and instancing.
  tyre.rotateX(-Math.PI / 2);
  tyre.updateMatrixWorld(true);
  const tyreBounds = new THREE.Box3().setFromObject(tyre), tyreSize = tyreBounds.getSize(new THREE.Vector3());
  const tyreScale = 0.68 / Math.max(tyreSize.x, tyreSize.z);
  const stacks: THREE.Matrix4[] = [];
  for (let i = 0; i < 24; i++) {
    const angle = i / 24 * Math.PI * 2, r = PIT_RADIUS + 1.8;
    if (inGate(angle, .10)) continue;
    colliders.push({id:`tyres-${i}`,x:Math.sin(angle)*r,z:Math.cos(angle)*r,yaw:0,halfWidth:.34,halfLength:.34});
    for (let level = 0; level < 3; level++) {
      dummy.position.set(Math.sin(angle) * r, -tyreBounds.min.y * tyreScale + level * tyreSize.y * tyreScale * 0.96, Math.cos(angle) * r);
      dummy.rotation.set(0, angle + level * 0.7, 0); dummy.scale.setScalar(tyreScale); dummy.updateMatrix();
      stacks.push(dummy.matrix.clone());
    }
  }
  root.add(instances(tyre, stacks, 'Worn tyre stacks'));
  return root;
}
