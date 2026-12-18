import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadModel, type ModelId } from './models';
import { withTimeout } from './loading';
import { YardActor } from './yard-actor';

/** Authored pit equipment, neighbourhood facades and independently animated locals. */
export class YardLife {
  readonly root = new THREE.Group();
  private actors: YardActor[] = [];
  readonly apartments=new Map<string,THREE.Object3D>();
  static async load(anisotropy: number) {
    const yard = new YardLife();
    yard.root.name = 'Authored neighbourhood';
    const placements: { id: ModelId; x: number; z: number; yaw: number; scale?: number }[] = [
      { id:'tool-cabinet',x:36,z:-26,yaw:-.8 },
      { id:'compressor',x:37.7,z:-25,yaw:.4 },
      { id:'shop',x:72,z:30,yaw:-Math.PI/2,scale:.65 },
      { id:'apartments-low',x:-60,z:40,yaw:.4 },
      { id:'apartments-mid',x:66,z:-64,yaw:-.7 },
      { id:'sophia',x:35.8,z:-24,yaw:-1.2 },
      { id:'nathan',x:41,z:-20,yaw:0 },
    ];
    await Promise.all(placements.map(async placement => {
      try {
        const model = await withTimeout(loadModel(placement.id,anisotropy),placement.id);
        if(placement.id==='sophia'||placement.id==='nathan') {
          const actor=new YardActor(model,placement.id==='nathan',placement.x,placement.z,placement.yaw);
          yard.actors.push(actor);yard.root.add(actor.root);
        } else {
          if(placement.id.startsWith('apartments-'))yard.apartments.set(placement.id,model);
          const root = clone(model);
          root.position.set(placement.x,0,placement.z);
          root.rotation.y=placement.yaw;
          root.scale.setScalar(placement.scale??1);
          yard.root.add(root);
        }
      } catch(error) { console.warn(`Yard asset ${placement.id} unavailable.`,error); }
    }));
    return yard;
  }
  reset() { for(const actor of this.actors)actor.reset(); }
  update(dt: number) { for(const actor of this.actors)actor.update(dt); }
}
