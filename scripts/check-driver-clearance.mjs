/** Sample actual door thickness; this is an offline audit, not a full collision solver. */
import { Vector3, Raycaster, DoubleSide } from 'three';
import { loadModelNode } from './load-model-node.mjs';
import { DriverRig, PERCH_ROUTINES } from '../src/driver.ts';
import { createCar } from '../src/physics.ts';
import { DRIVER_MODEL } from '../src/characters.ts';

const carId = process.argv[2] ?? 'e30';
const car = (await loadModelNode(carId)).scene;
const region = carId === 'e36' ? {xmin:.62,xmax:.86,ymin:.35,ymax:.825,zmin:-.30,zmax:.32}
  : carId === 'bmw-2002' ? {xmin:.55,xmax:.80,ymin:.35,ymax:.88,zmin:-.30,zmax:.32}
  : {xmin:.60,xmax:.80,ymin:.4,ymax:.87,zmin:-.30,zmax:.32};
const driver = new DriverRig((await loadModelNode(process.env.PERFORMER_MODEL ?? DRIVER_MODEL)).scene);
car.getObjectByName('DriverSocket').add(driver.root);
const shell = [];
car.traverse(mesh => {
  if (!mesh.isMesh || mesh.isSkinnedMesh) return;
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const doorMaterial = name => /PAINT|PLASTIC|BLACKOUT/.test(name)
    || (carId === 'bmw-2002' && name === 'Leather_2');
  if (!materials.some(mat => doorMaterial(mat.name))) return;
  const copies = materials.map(mat => {
    const copy = mat.clone(); copy.side = DoubleSide; return copy;
  });
  mesh.material = Array.isArray(mesh.material) ? copies : copies[0];
  shell.push(mesh);
});
const coverageStats = { verticesInRegion: 0, pairedSurfaceChecks: 0, singleSurfaceSkipped: 0, noSurfaceSkipped: 0 };
const state = createCar(), point = new Vector3(), ray = new Raycaster();
const rows = [], steps = 100;
for (let routine = 0; routine < PERCH_ROUTINES.length; routine++) {
  driver.routine = routine;
  for (let sample = 0; sample < 2 * (steps + 1); sample++) {
    const returning = sample > steps;
    const step = returning ? 2 * steps + 1 - sample : sample;
    state.perch.phase = returning ? 'returning' : 'climbing';
    state.perch.pose = step / steps;
    driver.update(state.perch, true);
    car.updateMatrixWorld(true);
    const regions = {};
    let maxDepth = 0;
    driver.root.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return;
      // Attached skin bindMatrixInverse must be refreshed before CPU skinning.
      mesh.updateMatrixWorld(true); mesh.skeleton.update();
      const indices = mesh.geometry.attributes.skinIndex, weights = mesh.geometry.attributes.skinWeight;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
        if (point.x < region.xmin || point.x > region.xmax || point.z < region.zmin || point.z > region.zmax
          || point.y < region.ymin || point.y > region.ymax) continue;
        coverageStats.verticesInRegion++;
        ray.set(new Vector3(2, point.y, point.z), new Vector3(-1, 0, 0));
        const surfaces = ray.intersectObjects(shell, false).map(hit => hit.point.x)
          .filter(x => x > region.xmin && x < region.xmax)
          .sort((a,b) => a-b).filter((x,i,all) => i === 0 || x-all[i-1] > .0001);
        if (surfaces.length < 2) {
          if (surfaces.length) coverageStats.singleSurfaceSkipped++;
          else coverageStats.noSurfaceSkipped++;
          continue;
        }
        coverageStats.pairedSurfaceChecks++;
        const inner = Math.min(...surfaces), outer = Math.max(...surfaces);
        if (point.x <= inner || point.x >= outer) continue;
        let influence = 0;
        for (let k = 1; k < 4; k++) if (weights.getComponent(i,k) > weights.getComponent(i,influence)) influence = k;
        const key = mesh.skeleton.bones[indices.getComponent(i,influence)].name;
        regions[key] = (regions[key] ?? 0) + 1;
        maxDepth = Math.max(maxDepth, Math.min(point.x - inner, outer - point.x));
      }
    });
    if (driver.routine !== routine) throw new Error('Audit routine changed unexpectedly');
    if (Object.keys(regions).length) rows.push({routine, phase:state.perch.phase, pose:step/steps, maxDepth, regions});
  }
}
console.log(JSON.stringify({
  carId, region, coverageStats,
  coverage: '101 outward and 101 returning poses per routine, reduced-motion setting. Paired inner/outer door surfaces only within the recorded car-specific region. Single-surface and absent-surface samples are explicitly skipped, not cleared. No roof, pillars, triangle-edge or continuous collision coverage.',
  sampledPoses: 2 * (steps + 1) * PERCH_ROUTINES.length,
  maxDepthMetres: Math.max(0, ...rows.map(row => row.maxDepth)),
  rows,
}, null, 2));
