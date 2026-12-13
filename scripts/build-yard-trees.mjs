/** Yard broadleaf trees: Quaternius Stylized Nature MegaKit (CC0) CommonTree_1-5 -> textured, instanceable web assets.
 * Bark keeps its texture (material YardWood). Leaves are alpha-masked cards whose texture is converted to near-white
 * greyscale, so each plot's crown colour tints them (material YardLeaves). About 390 trees share the Yard's budget,
 * so leaf cards are thinned (survivors grow to keep the crown full) and the bark is simplified.
 * Centred on x/z with the base at y = 0. Retires the Kenney broadleaf trees these replace.
 * Usage: node scripts/build-yard-trees.mjs
 */
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,prune,meshopt,compactPrimitive} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
import {readFile,writeFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});

const DIR='assets-source/yard-trees/original/quaternius';
const REF={title:'Stylized Nature MegaKit (Standard)',author:'Quaternius',license:'CC0-1.0',url:'https://quaternius.com/packs/stylizednaturemegakit.html'};
const LEAF_CARDS=420,BARK_TRIANGLES=700,TEXTURE=512;
const RETIRED=['tree-default','tree-oak','tree-detailed'];

const bark=await sharp(`${DIR}/Bark_NormalTree.png`).resize(TEXTURE,TEXTURE).jpeg({quality:82}).toBuffer();
// Leaves: greyscale with the opaque average near white, so the per-instance crown colour sets the hue.
const {data,info}=await sharp(`${DIR}/Leaves_NormalTree_C.png`).resize(TEXTURE,TEXTURE).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const lum=new Float32Array(info.width*info.height);let sum=0,opaque=0;
for(let i=0,p=0;i<data.length;i+=4,p++){lum[p]=.3*data[i]+.59*data[i+1]+.11*data[i+2];if(data[i+3]>=128){sum+=lum[p];opaque++;}}
const gain=225/(sum/opaque);
for(let i=0,p=0;i<data.length;i+=4,p++)data[i]=data[i+1]=data[i+2]=Math.min(255,Math.round(lum[p]*gain));
const leaves=await sharp(data,{raw:{width:info.width,height:info.height,channels:4}}).png().toBuffer();

/** Keep an even spread of at most LEAF_CARDS cards, enlarging each to cover for the ones dropped. */
function thinCards(p){
 const indices=p.getIndices(),idx=indices.getArray(),pos=p.getAttribute('POSITION'),P=pos.getArray();
 const parent=new Int32Array(pos.getCount()).map((_,i)=>i);
 const find=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i;};
 for(let t=0;t<idx.length;t+=3){const a=find(idx[t]);parent[find(idx[t+1])]=a;parent[find(idx[t+2])]=a;}
 const cards=new Map();
 for(let t=0;t<idx.length;t+=3){const r=find(idx[t]);let c=cards.get(r);if(!c)cards.set(r,c=[]);c.push(t);}
 const list=[...cards.values()],step=Math.max(1,list.length/LEAF_CARDS),grow=Math.min(1.5,Math.sqrt(step));
 const out=[];
 for(let i=0;i<Math.min(LEAF_CARDS,list.length);i++){
  const tris=list[Math.floor(i*step)],verts=new Set(tris.flatMap(t=>[idx[t],idx[t+1],idx[t+2]]));
  const c=[0,0,0];for(const v of verts)for(let k=0;k<3;k++)c[k]+=P[v*3+k]/verts.size;
  for(const v of verts)for(let k=0;k<3;k++)P[v*3+k]=c[k]+(P[v*3+k]-c[k])*grow;
  for(const t of tris)out.push(idx[t],idx[t+1],idx[t+2]);
 }
 pos.setArray(P);indices.setArray(new Uint32Array(out));compactPrimitive(p);
}
function simplifyBark(p){
 const indices=p.getIndices(),idx=new Uint32Array(indices.getArray()),P=p.getAttribute('POSITION').getArray();
 if(idx.length<=BARK_TRIANGLES*3)return;
 // The bark is many seamed pieces, which stalls regular simplification near its source count; sloppy
 // simplification reaches the budget with a comparable error (~0.02 of the tree's size).
 const [out]=MeshoptSimplifier.simplifySloppy(idx,P,3,null,BARK_TRIANGLES*3,.05);
 indices.setArray(out);compactPrimitive(p);
}

const manifest=JSON.parse(await readFile('public/assets/models/manifest.json','utf8'));
for(const id of RETIRED){
 manifest.assets=manifest.assets.filter(a=>a.id!==`yard-scenery/${id}`);
 await rm(`public/assets/models/yard-scenery/${id}.glb`,{force:true});
}
for(let k=1;k<=5;k++){
 const id=`tree-common-${k}`,file=`CommonTree_${k}.gltf`,sourcePath=`${DIR}/${file}`;
 const sourceBytes=Buffer.concat([await readFile(sourcePath),await readFile(`${DIR}/CommonTree_${k}.bin`)]);
 const doc=await io.read(sourcePath),root=doc.getRoot();
 await doc.transform(weld());
 for(const t of root.listTextures())t.dispose();
 const barkTex=doc.createTexture('Bark').setImage(bark).setMimeType('image/jpeg');
 const leafTex=doc.createTexture('Leaves').setImage(leaves).setMimeType('image/png');
 const prims=root.listMeshes().flatMap(m=>m.listPrimitives());
 for(const p of prims){
  const mat=p.getMaterial(),leafy=/lea[fv]/i.test(mat.getName());
  mat.setName(leafy?'YardLeaves':'YardWood').setNormalTexture(null).setBaseColorTexture(leafy?leafTex:barkTex)
   .setMetallicFactor(0).setRoughnessFactor(.9).setDoubleSided(true);
  if(leafy){mat.setAlphaMode('MASK').setAlphaCutoff(.4);thinCards(p);}
  else{mat.setAlphaMode('OPAQUE');simplifyBark(p);}
 }
 // Centre on x/z and stand the tree on y = 0 (the source nodes carry no transforms).
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const p of prims){const P=p.getAttribute('POSITION').getArray();for(let i=0;i<P.length;i++){const a=i%3;lo[a]=Math.min(lo[a],P[i]);hi[a]=Math.max(hi[a],P[i]);}}
 const shift=[-(lo[0]+hi[0])/2,-lo[1],-(lo[2]+hi[2])/2];
 for(const p of prims){const a=p.getAttribute('POSITION'),P=a.getArray();for(let i=0;i<P.length;i++)P[i]+=shift[i%3];a.setArray(P);}
 await doc.transform(prune());
 const split={};let triangles=0;
 for(const p of prims){const n=p.getIndices().getCount()/3;split[p.getMaterial().getName()]=n;triangles+=n;}
 await doc.transform(meshopt({encoder:MeshoptEncoder,level:'medium'}));
 root.getAsset().copyright=`${REF.author}; ${REF.license}. Adapted for SPIN.`;
 const bytes=await io.writeBinary(doc),path=`assets/models/yard-scenery/${id}.glb`;
 await writeFile(`public/${path}`,bytes);
 const entry={id:`yard-scenery/${id}`,source:sourcePath,sourceSha256:createHash('sha256').update(sourceBytes).digest('hex'),path,
  title:`${REF.title}: ${file}`,author:REF.author,license:REF.license,url:REF.url,commercial:true,
  bytes:bytes.length,triangles,materials:root.listMaterials().length,textures:root.listTextures().length,
  sha256:createHash('sha256').update(bytes).digest('hex')};
 manifest.assets=manifest.assets.filter(x=>x.id!==entry.id);manifest.assets.push(entry);
 console.log(entry.id,(bytes.length/1024).toFixed(0)+'KB',triangles,'tris','size',hi.map((v,i)=>(v-lo[i]).toFixed(2)).join('x'),JSON.stringify(split));
}
await writeFile('public/assets/models/manifest.json',JSON.stringify(manifest,null,2)+'\n');
