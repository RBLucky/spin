/** Yard houses and trees: CC0 / CC BY originals -> flat-shaded, vertex-coloured, instanceable web assets.
 * Each model is split per triangle (by sampled base colour) into white, tintable parts named by material
 * (YardWall, YardRoof, YardLeaves) and fixed-colour parts (YardTrim, YardWood), centred on x/z with its base
 * at y = 0 and its front on +Z. Normals are dropped, so three.js shades the facets flat.
 * Usage: node scripts/build-yard-scenery.mjs [preview-dir]
 */
import {Document,NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,prune,meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const preview=process.argv[2];

const CITY={title:'City Kit (Suburban) 2.0',author:'Kenney (www.kenney.nl)',license:'CC0-1.0',url:'https://kenney.nl/assets/city-kit-suburban'};
const NATURE={title:'Nature Kit 2.1',author:'Kenney (www.kenney.nl)',license:'CC0-1.0',url:'https://kenney.nl/assets/nature-kit'};
const ACACIA={title:'Acacia',author:'Poly by Google',license:'CC-BY-3.0',url:'https://poly.pizza/m/0j86RMO4kQC'};
/** `triangles` caps the shipped mesh: about 1,000 houses and 380 trees share the Yard's budget. */
const MODELS=[
 // building-type-q is left out: its facade is mostly dark cladding, which ignores the plot wall colour.
 ...['c','h','i','m'].map(k=>({id:`house-${k}`,dir:'yard-houses',file:`building-type-${k}.glb`,ref:CITY,kind:'house',triangles:360})),
 ...['tree_default','tree_oak','tree_detailed'].map(t=>({id:t.replace('_','-'),dir:'yard-trees',file:`${t}.glb`,ref:NATURE,kind:'tree',triangles:400})),
 {id:'acacia',dir:'yard-trees',file:'acacia.glb',ref:ACACIA,kind:'tree',triangles:700},
];
/** Parts the runtime tints per instance stay white. */
const TINTED=new Set(['YardWall','YardRoof','YardLeaves']);
const BARK=[0x5b,0x47,0x33];
const PREVIEW={YardWall:0xd9b48f,YardRoof:0x6c7072,YardLeaves:0x56683a};

const toSrgb=c=>255*(c<=.0031308?c*12.92:1.055*c**(1/2.4)-.055);
const toLinear=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};
/** Kenney houses: green roofs, near-white plaster walls, everything else is trim. Trees: leaves or wood. */
function classify(kind,[r,g,b],material){
 if(kind==='house'){
  if(g>r+18&&g>b+5)return 'YardRoof';
  if(Math.min(r,g,b)>195&&Math.max(r,g,b)-Math.min(r,g,b)<25)return 'YardWall';
  return 'YardTrim';
 }
 return /lea[fv]/i.test(material)||(g>r*1.05&&g>=b*.9)?'YardLeaves':'YardWood';
}
async function pixels(texture){
 const {data,info}=await sharp(Buffer.from(texture.getImage())).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 return {data,w:info.width,h:info.height};
}
const wrap=t=>t-Math.floor(t);
function sample(img,u,v){
 const x=Math.min(img.w-1,Math.floor(wrap(u)*img.w)),y=Math.min(img.h-1,Math.floor(wrap(v)*img.h)),i=(y*img.w+x)*4;
 return [img.data[i],img.data[i+1],img.data[i+2]];
}

const manifest=JSON.parse(await readFile('public/assets/models/manifest.json','utf8'));
await mkdir('public/assets/models/yard-scenery',{recursive:true});
if(preview)await mkdir(preview,{recursive:true});

for(const m of MODELS){
 const sourcePath=`assets-source/${m.dir}/original/${m.file}`,sourceBytes=await readFile(sourcePath);
 const src=await io.read(sourcePath),scene=src.getRoot().getDefaultScene()??src.getRoot().listScenes()[0];
 const prims=[];
 scene.traverse(node=>{const mesh=node.getMesh();if(mesh)for(const p of mesh.listPrimitives())prims.push({p,world:node.getWorldMatrix()});});
 const groups=new Map(),images=new Map(),a=[0,0,0],uvs=[0,0];
 for(const {p,world:w} of prims){
  if(p.getMode()!==4)continue;
  const mat=p.getMaterial(),factor=mat?.getBaseColorFactor()??[1,1,1,1],tex=mat?.getBaseColorTexture()??null;
  if(tex&&!images.has(tex))images.set(tex,await pixels(tex));
  const img=tex?images.get(tex):null,uv=p.getAttribute(`TEXCOORD_${mat?.getBaseColorTextureInfo()?.getTexCoord()??0}`);
  const pos=p.getAttribute('POSITION'),idx=p.getIndices(),n=idx?idx.getCount():pos.getCount();
  for(let t=0;t+2<n;t+=3){
   const ids=[0,1,2].map(k=>idx?idx.getScalar(t+k):t+k);
   let rgb=factor.slice(0,3).map(toSrgb);
   if(img&&uv){
    let u=0,v=0;for(const i of ids){uv.getElement(i,uvs);u+=uvs[0]/3;v+=uvs[1]/3;}
    const s=sample(img,u,v);rgb=rgb.map((c,k)=>c*s[k]/255);
   }
   const name=classify(m.kind,rgb,mat?.getName()??'');
   const colour=TINTED.has(name)?[1,1,1]:(name==='YardWood'&&!img?BARK:rgb).map(toLinear);
   let g=groups.get(name);if(!g)groups.set(name,g={pos:[],col:[]});
   for(const i of ids){
    pos.getElement(i,a);
    g.pos.push(w[0]*a[0]+w[4]*a[1]+w[8]*a[2]+w[12],w[1]*a[0]+w[5]*a[1]+w[9]*a[2]+w[13],w[2]*a[0]+w[6]*a[1]+w[10]*a[2]+w[14]);
    g.col.push(...colour);
   }
  }
 }
 // Centre on x/z and stand the model on y = 0.
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const g of groups.values())for(let i=0;i<g.pos.length;i++){const k=i%3;lo[k]=Math.min(lo[k],g.pos[i]);hi[k]=Math.max(hi[k],g.pos[i]);}
 const shift=[-(lo[0]+hi[0])/2,-lo[1],-(lo[2]+hi[2])/2];
 const doc=new Document(),buffer=doc.createBuffer(),mesh=doc.createMesh(m.id);
 const split={};
 for(const [name,g] of [...groups].sort(([x],[y])=>x.localeCompare(y))){
  const position=new Float32Array(g.pos.map((v,i)=>v+shift[i%3]));
  split[name]=position.length/9;
  const material=doc.createMaterial(name).setBaseColorFactor([1,1,1,1]).setMetallicFactor(0).setRoughnessFactor(.9).setDoubleSided(m.kind==='house');
  mesh.addPrimitive(doc.createPrimitive().setMaterial(material)
   .setAttribute('POSITION',doc.createAccessor().setType('VEC3').setArray(position).setBuffer(buffer))
   .setAttribute('COLOR_0',doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.col)).setBuffer(buffer)));
 }
 doc.createScene().addChild(doc.createNode(m.id).setMesh(mesh));
 const before=Object.values(split).reduce((x,y)=>x+y,0);
 await doc.transform(weld());
 if(before>m.triangles)await doc.transform(simplify({simplifier:MeshoptSimplifier,ratio:m.triangles/before,error:m.kind==='house'?.03:.01}));
 await doc.transform(prune());
 let triangles=0;for(const p of mesh.listPrimitives())triangles+=p.getIndices().getCount()/3;
 if(preview){
  // Preview copies show the tinted parts in typical Yard colours; the shipped asset keeps them white.
  const saved=[];
  for(const p of mesh.listPrimitives()){
   const hex=PREVIEW[p.getMaterial().getName()];if(hex==null)continue;
   const c=p.getAttribute('COLOR_0'),arr=c.getArray();saved.push([c,arr.slice()]);
   const rgb=[hex>>16,hex>>8&255,hex&255].map(toLinear);
   for(let i=0;i<arr.length;i+=3)arr.set(rgb,i);
  }
  await writeFile(`${preview}/${m.id}.glb`,await io.writeBinary(doc));
  for(const [c,arr] of saved)c.setArray(arr);
 }
 await doc.transform(meshopt({encoder:MeshoptEncoder,level:'medium'}));
 doc.getRoot().getAsset().copyright=`${m.ref.author}; ${m.ref.license}. Adapted for SPIN.`;
 const bytes=await io.writeBinary(doc),path=`assets/models/yard-scenery/${m.id}.glb`;
 await writeFile(`public/${path}`,bytes);
 const entry={id:`yard-scenery/${m.id}`,source:sourcePath,sourceSha256:createHash('sha256').update(sourceBytes).digest('hex'),path,
  title:`${m.ref.title}: ${m.file}`,author:m.ref.author,license:m.ref.license,url:m.ref.url,commercial:true,
  bytes:bytes.length,triangles,materials:doc.getRoot().listMaterials().length,textures:0,
  sha256:createHash('sha256').update(bytes).digest('hex')};
 manifest.assets=manifest.assets.filter(x=>x.id!==entry.id);manifest.assets.push(entry);
 console.log(entry.id,(bytes.length/1024).toFixed(0)+'KB',before,'->',triangles,'tris','size',hi.map((v,i)=>(v-lo[i]).toFixed(2)).join('x'),JSON.stringify(split));
}
await writeFile('public/assets/models/manifest.json',JSON.stringify(manifest,null,2)+'\n');
