/** Yard pedestrians: Blender-prepared citizens (scripts/prepare-yard-people.py) -> compressed web asset
 * with a licence record. Each citizen keeps its own node, two materials and the `stride` / `stride-mirror` morph targets.
 * Usage: node scripts/build-yard-people.mjs
 */
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,prune,weld,textureCompress,meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
import sharp from 'sharp';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const FILE='citizen_npc_pack_1_character_lowpoly_mobile.glb',source='assets-source/yard-people/citizens.glb';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const ref=JSON.parse(await readFile('assets-source/intake/downloads.json','utf8')).assets.find(a=>a.file===FILE);
if(!ref)throw Error(`No intake record for ${FILE}`);
const doc=await io.read(source);
// Unlit source materials would ignore the yard lighting.
for(const extension of doc.getRoot().listExtensionsUsed())
 if(extension.extensionName==='KHR_materials_unlit')extension.dispose();
// No flatten/join: each citizen stays a separate node so the runtime can instance them one by one.
await doc.transform(dedup(),weld(),prune(),
 textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512],quality:85}),
 meshopt({encoder:MeshoptEncoder,level:'medium'}));
doc.getRoot().getAsset().copyright=`${ref.author}; ${ref.license}. Adapted for SPIN.`;
const bytes=await io.writeBinary(doc),path='assets/models/yard-people/citizens.glb';
await mkdir('public/assets/models/yard-people',{recursive:true});
await writeFile(`public/${path}`,bytes);
let triangles=0,people=0,morphs=new Set();
for(const n of doc.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;people++;
 for(const p of m.listPrimitives()){triangles+=(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3;morphs.add(p.listTargets().length);}}
const commercial=!/-NC\b/.test(ref.license);
const manifest=JSON.parse(await readFile('public/assets/models/manifest.json','utf8'));
const entry={id:'yard-people/citizens',source,path,title:ref.title,author:ref.author,license:ref.license,url:ref.source,commercial,
 bytes:bytes.length,triangles,materials:doc.getRoot().listMaterials().length,textures:doc.getRoot().listTextures().length,
 sha256:createHash('sha256').update(bytes).digest('hex')};
manifest.assets=manifest.assets.filter(a=>a.id!==entry.id);manifest.assets.push(entry);
await writeFile('public/assets/models/manifest.json',JSON.stringify(manifest,null,2)+'\n');
console.log(entry.id,(bytes.length/1048576).toFixed(2)+'MB',people,'people',triangles,'tris',entry.materials,'mats',
 'morph targets per primitive',[...morphs].join('/'),commercial?'commercial-ok':'NON-COMMERCIAL');
