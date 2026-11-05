import { Object3D, SkinnedMesh, Vector3 } from 'three';
import type { CharacterRig } from './character-rig.ts';
import { carSurfaces } from './car-surfaces.ts';
import { poseCrewSpecial } from './crew-special-motion.ts';

/** Fit the reclined skin once per passenger/car, in socket metres. Applying one
 * translation to every contact retains the authored pose and limb lengths. */
export function fitRoofRecliner(rig:CharacterRig,socket:Object3D,side=-1) {
  poseCrewSpecial(rig,0,4.5);
  rig.root.updateWorldMatrix(true,true);
  const inverse=rig.root.matrixWorld.clone().invert(),surfaces=carSurfaces(socket);
  const point=new Vector3();
  let lift=-Infinity;
  rig.root.traverse(object=>{
    if(!(object instanceof SkinnedMesh))return;
    object.skeleton.update();
    const transform=inverse.clone().multiply(object.matrixWorld);
    for(let i=0;i<object.geometry.getAttribute('position').count;i++){
      object.getVertexPosition(i,point).applyMatrix4(transform);
      const roof=surfaces.highest(side*point.x,point.z,1.4,1.95);
      if(roof)lift=Math.max(lift,roof.height-point.y+.003);
    }
  });
  rig.reset();
  return Number.isFinite(lift)?lift:0;
}
