import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

import type { CharacterId } from './characters';
import type { CarId } from './garage';
export type ModelId = CarId | 'performer-eric' | 'performer-manuel' | 'concrete-barrier' | 'old-tyre' | 'manuel' | 'nathan' | 'sophia' | 'tool-cabinet' | 'compressor' | 'shop' | 'apartments-low' | 'apartments-mid' | `people/${CharacterId}` | `yard-cars/${string}` | `yard-people/${string}` | `yard-scenery/${string}`;
export type AssetProgress = (loaded: number, total: number, label: string) => void;

/** Embedded textures and bundled decoder: no runtime third-party asset dependencies. */
export async function loadModel(id: ModelId, anisotropy: number, progress?: AssetProgress) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}assets/models/${id}.glb`,
    event => progress?.(event.loaded, event.total, id));
  configureModel(gltf.scene, anisotropy);
  gltf.scene.animations = gltf.animations;
  return gltf.scene;
}

export function setTextureQuality(root: THREE.Object3D, anisotropy: number) {
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture && value.anisotropy !== anisotropy) {
          value.anisotropy = anisotropy; value.needsUpdate = true;
        }
      }
    }
  });
}

export function configureModel(root: THREE.Object3D, anisotropy: number) {
  setTextureQuality(root, anisotropy);
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    object.castShadow = !materials.every(m => m.transparent);
    object.receiveShadow = true;
    for (const material of materials) {
      if (material.transparent) material.depthWrite = false;
    }
  });
}
