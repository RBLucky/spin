import { readFile } from 'node:fs/promises';
import { DataTexture, RGBAFormat, UnsignedByteType } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import sharp from 'sharp';

/** Exercise the game's GLTFLoader/decoder in Node. Only image decoding uses sharp;
 * this does not test WebGL shaders, browser image decoding or rendered appearance. */
export async function loadModelNode(id) {
  const bytes = await readFile(new URL(`../public/assets/models/${id}.glb`, import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(parser => {
    parser.loadTextureImage = async (_index, source) => {
      const image = parser.json.images[source];
      if (image.uri) throw new Error('Model must embed all textures');
      const buffer = await parser.getDependency('bufferView', image.bufferView);
      const { data, info } = await sharp(Buffer.from(buffer)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const texture = new DataTexture(new Uint8Array(data), info.width, info.height, RGBAFormat, UnsignedByteType);
      texture.flipY = false;
      texture.needsUpdate = true;
      return texture;
    };
    return {name:'node-image-decoder'};
  });
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}
