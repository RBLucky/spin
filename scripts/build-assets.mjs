import { NodeIO, TextureInfo } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, unweld, tangents, simplify, textureCompress, meshopt } from '@gltf-transform/functions';
import * as MikkTSpace from 'three/addons/libs/mikktspace.module.js';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready, MikkTSpace.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
const assets = [
  { id:'e30', source:'assets-source/e30/prepared.glb', ratio:1, error:0, size:2048,
    author:'Martin Trafas', license:'CC-BY-4.0', url:'https://sketchfab.com/3d-models/free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422' },
  { id:'e36', source:'assets-source/e36/prepared.glb', ratio:.6, error:.0005, size:2048,
    author:'Xali', license:'CC-BY (source listing)', url:'https://blendswap.com/blend/24561' },
  { id:'bmw-2002', source:'assets-source/bmw-2002/prepared.glb', ratio:.65, error:.0005, size:2048,
    author:'CloudHubOmniTeam', license:'CC-BY-4.0', url:'https://sketchfab.com/3d-models/bmw-test-1972-2002ti-turbo-special-ab28f3ff2f4049d19b836a412c8c1a9d' },
  { id:'concrete-barrier', source:'assets-source/concrete_road_barrier/concrete_road_barrier.gltf', ratio:.10, error:.003, size:2048,
    author:'Amal Kumar / Poly Haven', license:'CC0-1.0', url:'https://polyhaven.com/a/concrete_road_barrier' },
  { id:'old-tyre', source:'assets-source/old_tyre/old_tyre.gltf', ratio:1, error:0, size:1024,
    author:'MP / Poly Haven', license:'CC0-1.0', url:'https://polyhaven.com/a/old_tyre' },
];
await mkdir('public/assets/models',{recursive:true});
const requested = process.argv.slice(2);
if (requested.some(id => !assets.some(asset => asset.id === id))) throw new Error('Unknown asset ID');
const previous = requested.length ? JSON.parse(await readFile('public/assets/models/manifest.json', 'utf8')).assets : [];
const manifest = previous.filter(asset => !requested.includes(asset.id));
for(const asset of assets.filter(asset => !requested.length || requested.includes(asset.id))) {
  const doc=await io.read(asset.source);
  // Blender's joined 2002 wheel meshes export an implicit active UV as -1.
  // Their authored UVMap is TEXCOORD_0; resolve it before prune removes it.
  for (const edge of doc.getGraph().listEdges()) {
    const info = edge.getChild();
    if (info instanceof TextureInfo && info.getTexCoord() < 0) info.setTexCoord(0);
  }
  await doc.transform(dedup(), weld());
  if(asset.ratio<1) await doc.transform(simplify({simplifier:MeshoptSimplifier,ratio:asset.ratio,error:asset.error}));
  for (const material of doc.getRoot().listMaterials()) {
    const coat = material.getExtension('KHR_materials_clearcoat');
    if (coat && coat.getClearcoatFactor() === 0) material.setExtension('KHR_materials_clearcoat', null);
  }
  await doc.transform(unweld(), tangents({generateTangents:MikkTSpace.generateTangents}));
  // Degenerate UV triangles can yield zero tangents. Supply a unit orthogonal fallback.
  for (const mesh of doc.getRoot().listMeshes()) for (const primitive of mesh.listPrimitives()) {
    const tangent = primitive.getAttribute('TANGENT'), normal = primitive.getAttribute('NORMAL');
    if (!tangent || !normal) continue;
    const t = [], n = [];
    for (let i = 0; i < tangent.getCount(); i++) {
      tangent.getElement(i, t);
      if (Math.hypot(t[0], t[1], t[2]) > 1e-6) continue;
      normal.getElement(i, n);
      const axis = Math.abs(n[0]) < .9 ? [1, 0, 0] : [0, 1, 0];
      const dot = n[0] * axis[0] + n[1] * axis[1] + n[2] * axis[2];
      const v = axis.map((value, j) => value - dot * n[j]);
      const length = Math.hypot(...v);
      tangent.setElement(i, [v[0] / length, v[1] / length, v[2] / length, t[3] < 0 ? -1 : 1]);
    }
  }
  await doc.transform(weld(), prune({keepLeaves:true}),
    textureCompress({encoder:sharp,targetFormat:'webp',resize:[asset.size,asset.size],quality:90}),
    meshopt({encoder:MeshoptEncoder,level:'medium'}));
  doc.getRoot().getAsset().copyright=`${asset.author}; ${asset.license}; ${asset.url}. Adapted for SPIN.`;
  const bytes=await io.writeBinary(doc);
  const path=`assets/models/${asset.id}.glb`;
  await writeFile(`public/${path}`,bytes);
  let triangles=0;
  for(const n of doc.getRoot().listNodes()) for(const p of n.getMesh()?.listPrimitives()??[]) {
    triangles+=(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3;
  }
  const entry={...asset,path,bytes:bytes.byteLength,triangles,materials:doc.getRoot().listMaterials().length,
    textures:doc.getRoot().listTextures().length,sha256:createHash('sha256').update(bytes).digest('hex')};
  manifest.push(entry); console.log(entry);
}
await writeFile('public/assets/models/manifest.json',JSON.stringify({version:1,assets:manifest},null,2)+'\n');
