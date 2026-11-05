import {NodeIO,TextureInfo} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,prune,weld,resample,textureCompress,meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
import sharp from 'sharp';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const intake=JSON.parse(await readFile('assets-source/intake/downloads.json','utf8')).assets;
const refs={'e34':'bmw_525i_e34__project_zomboid.glb','e30-pandem':'2017_pandem_bmw_e30_v1.5_bodykit.glb','compressor':'patriot_wo_6-180_air_compressor.glb','tool-cabinet':'tool_cabinet.glb'};
const ids=process.argv.slice(2);
if(!ids.length)throw Error('Pass prepared asset IDs');
const manifest=JSON.parse(await readFile('public/assets/models/manifest.json','utf8'));
for(const id of ids){
 const source=`assets-source/expansion/prepared/${id}.glb`,doc=await io.read(source);
 for(const edge of doc.getGraph().listEdges()){
  const info=edge.getChild();if(info instanceof TextureInfo&&info.getTexCoord()<0)info.setTexCoord(0);
 }
 // The isometric E34 uses unlit materials; adapt them to the yard lighting.
 if(id==='e34')for(const extension of doc.getRoot().listExtensionsUsed())
  if(extension.extensionName==='KHR_materials_unlit')extension.dispose();
 const animated=['manuel','sophia','nathan'].includes(id);
 if(animated){
  const clips=doc.getRoot().listAnimations();
  if(!clips.length)throw Error(`Missing animation: ${id}`);
  const main=clips.reduce((a,b)=>a.listChannels().length>=b.listChannels().length?a:b);
  // FBX can export an end-bone track as a separate action. Fold unique channels
  // into the performance so the supplied animation stays intact.
  for(const clip of clips)if(clip!==main){
   for(const channel of clip.listChannels()){
    if(!main.listChannels().some(c=>c.getTargetNode()===channel.getTargetNode()&&c.getTargetPath()===channel.getTargetPath())){
     main.addSampler(channel.getSampler());
     main.addChannel(channel);
    }
   }
   clip.dispose();
  }
  main.setName({manuel:'Dance',sophia:'Idle',nathan:'Walk'}[id]);
 }
 await doc.transform(dedup(),weld(),resample(),prune({keepLeaves:true}),
  textureCompress({encoder:sharp,targetFormat:'webp',resize:id==='manuel'?[2048,2048]:[1024,1024],quality:id==='manuel'?94:88}),
  meshopt({encoder:MeshoptEncoder,level:'medium'}));
 const ref=intake.find(a=>a.file===refs[id]);
 const author=ref?.author??(animated?'Renderpeople':'Downloaded archive; author not recorded');
 const license=ref?.license??'Source terms not recorded; local prototype asset';
 const url=ref?.source??(animated?'https://renderpeople.com/':'');
 doc.getRoot().getAsset().copyright=`${author}; ${license}. Adapted for SPIN.`;
 const bytes=await io.writeBinary(doc),path=`assets/models/${id}.glb`;
 await writeFile(`public/${path}`,bytes);
 let triangles=0;
 for(const n of doc.getRoot().listNodes())for(const p of n.getMesh()?.listPrimitives()??[])triangles+=(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3;
 const entry={id,source,path,author,license,url,bytes:bytes.length,triangles,animations:doc.getRoot().listAnimations().length,textures:doc.getRoot().listTextures().length,sha256:createHash('sha256').update(bytes).digest('hex')};
 manifest.assets=manifest.assets.filter(a=>a.id!==id);manifest.assets.push(entry);
 console.log(entry);
}
await writeFile('public/assets/models/manifest.json',JSON.stringify(manifest,null,2)+'\n');
