import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,prune,weld,textureCompress,meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
import sharp from 'sharp';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder,
});
const ids=process.argv.slice(2);
if(!ids.length)throw Error('Pass prepared performer IDs');
const manifest=JSON.parse(await readFile('public/assets/models/manifest.json','utf8'));
for(const id of ids){
  if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid ID');
  const source=`assets-source/performers/prepared/${id}.glb`,doc=await io.read(source);
  await doc.transform(dedup(),weld(),prune({keepLeaves:true}),
    textureCompress({encoder:sharp,targetFormat:'webp',resize:[2048,2048],quality:94}),
    meshopt({encoder:MeshoptEncoder,level:'medium'}));
  const license=id==='performer-manuel'?'Source terms not recorded; local prototype asset':'Renderpeople standard license; local game prototype; no standalone redistribution';
  doc.getRoot().getAsset().copyright=`Renderpeople; ${license}. Adapted for SPIN.`;
  const bytes=await io.writeBinary(doc),path=`assets/models/${id}.glb`;
  await writeFile(`public/${path}`,bytes);
  let triangles=0;
  for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives())
    triangles+=(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3;
  const entry={id,source,path,author:'Renderpeople',license,
    url:'https://renderpeople.com/free-3d-people/',bytes:bytes.length,triangles,
    animations:0,textures:doc.getRoot().listTextures().length,
    sha256:createHash('sha256').update(bytes).digest('hex')};
  manifest.assets=manifest.assets.filter(a=>a.id!==id);manifest.assets.push(entry);
  console.log(entry);
}
await writeFile('public/assets/models/manifest.json',JSON.stringify(manifest,null,2)+'\n');
