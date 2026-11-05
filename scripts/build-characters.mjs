import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, textureCompress, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
const selection = JSON.parse(await readFile('assets-source/characters/selection.json', 'utf8'));
await mkdir('public/assets/models/people', { recursive: true });
const entries = [];
for (const name of selection.characters) {
  const doc = await io.read(`assets-source/characters/prepared/${name}.glb`);
  for (const material of doc.getRoot().listMaterials()) {
    if (material.getName().includes('opacity')) material.setAlphaMode('MASK').setAlphaCutoff(.4).setDoubleSided(true);
  }
  await doc.transform(dedup(), weld(), prune({ keepLeaves: true }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 88 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  doc.getRoot().getAsset().copyright = 'Microsoft / Rocketbox; MIT; https://github.com/microsoft/Microsoft-Rocketbox. Adapted for SPIN.';
  const bytes = await io.writeBinary(doc);
  const path = `assets/models/people/${name}.glb`;
  await writeFile(`public/${path}`, bytes);
  let triangles = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const primitive of mesh.listPrimitives()) {
    triangles += (primitive.getIndices()?.getCount() ?? primitive.getAttribute('POSITION').getCount()) / 3;
  }
  const entry = { id: name, path, bytes: bytes.length, triangles, textures: doc.getRoot().listTextures().length,
    sha256: createHash('sha256').update(bytes).digest('hex') };
  entries.push(entry);
  console.log(entry);
}
await writeFile('public/assets/models/people/manifest.json', JSON.stringify({
  version: 1, source: selection.repository, revision: selection.revision,
  license: 'MIT', licenseFile: 'assets/licenses/Microsoft-Rocketbox-MIT.txt', assets: entries,
}, null, 2) + '\n');
