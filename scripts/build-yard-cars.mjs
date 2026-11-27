/** Yard parked and traffic cars: Blender-prepared GLBs -> compressed web assets with licence records.
 * Full textured cars come from assets-source/yard-cars/prepared (scripts/prepare-yard-cars.py);
 * vertex-coloured mid/far LODs come from assets-source/yard-cars/lod (scripts/bake-yard-car-lods.py).
 * Usage: node scripts/build-yard-cars.mjs [ids...]
 */
import {NodeIO,TextureInfo,getBounds} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,prune,weld,flatten,join,simplify,textureCompress,meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
/** Far LODs simplify the mid LOD with a bounded error; Blender's collapse tore them into spikes. */
const FAR_TRIANGLES=1500,FAR_ERROR=.02;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const intake=JSON.parse(await readFile('assets-source/intake/downloads.json','utf8')).assets;
/** Prepared id -> original Downloads file (its intake record holds author, licence and source). */
const SOURCES={
 'csl':'1973_bmw_3.0_csl.glb','golf-mk1':'1974_volkswagen_golf_mk1_lp.glb','m1':'1979_bmw_m1.glb',
 'e30-evo2':'1988_bmw_m3_evolution_ii_e30.glb','e30-sport-evo':'1990_bmw_m3_sport_evolution_e30.glb',
 'e30-dtm':'2010_dtm_fiberwerkz_bmw_m3_e30_widebody_kit.glb','e30-pandem-kit':'2017_pandem_bmw_e30_v1.5_bodykit.glb',
 'm2-adro':'2023_bmw_m2_g87_adro_carbon_fiber_aero_body_kit.glb','m2-vorsteiner':'2024_vorsteiner_bmw_g87_m2_vrs_aero_body_kit.glb',
 'm2-cs':'2026_bmw_m2_cs.glb','e34-zomboid':'bmw_525i_e34__project_zomboid.glb','e30-baur':'bmw_cabriolet_baur.glb',
 'e24':'bmw_e24_635csi.glb','e39':'bmw_e39_free.glb','e30-1986':'bmw_m3_coupe_e30_1986.glb','m5-e34':'bmw_m5_e34.glb',
 '2002-turbo':'bmw_test_1972_2002ti_turbo_special.glb','crafter':'volkswagen_crafter.glb','golf-gti':'volkswagen_golf_gti_2025.glb',
 'hiace-2005':'2005_toyota_hiace.glb','hiace-2013':'low_poly_2013_toyota_hiace.glb','hiace-h100':'1990_toyota_hiace_h100.glb',
 'hiace-ambulance':'toyota_hiace_ambulance.glb','hilux':'toyota_hilux.glb','hilux-1983':'toyota_hilux_1983.glb',
 'corolla-e80':'low-poly_toyota_corolla_e80_sedan.glb','lowpoly-sedan':'lowpoly_sedan__wagon.glb','lowpoly-wagon':'lowpoly_sedan__wagon.glb',
 'isuzu-elf':'2006_isuzu_elf.glb','defender-130':'land_rover_defender_130_outbound_custom_2024.glb',
 'range-rover-svr':'2016_mansory_range_rover_sport_svr.glb','triple-e':'triple_e_commander.glb',
 'land-cruiser':'4x4_off-_road_hajwala_pack.glb','patrol':'4x4_off-_road_hajwala_pack.glb',
 'g65':'4x4_off-_road_hajwala_pack.glb','sierra':'4x4_off-_road_hajwala_pack.glb',
};
const LODS=['mid','far'];
/** Finish per baked LOD material group (colour comes from COLOR_0). */
const GROUP_FINISH={YardPaint:{metal:.1,rough:.42},YardChrome:{metal:1,rough:.12},YardGlass:{metal:0,rough:.05}};
const exists=path=>access(path).then(()=>true,()=>false);
const ids=process.argv.slice(2).length?process.argv.slice(2):Object.keys(SOURCES);
await mkdir('public/assets/models/yard-cars',{recursive:true});
const manifest=JSON.parse(await readFile('public/assets/models/manifest.json','utf8'));

const triangleCount=doc=>{let n=0;
 for(const m of doc.getRoot().listMeshes())for(const p of m.listPrimitives())n+=(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3;
 return n;};
/** [min xyz, max xyz] of vertices still used by triangles; accessor min/max do not shrink when indices drop. */
const usedBounds=doc=>{const b=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],v=[0,0,0];
 for(const m of doc.getRoot().listMeshes())for(const p of m.listPrimitives()){
  const pos=p.getAttribute('POSITION'),idx=p.getIndices();
  for(let i=0,n=idx?idx.getCount():pos.getCount();i<n;i++){
   pos.getElement(idx?idx.getScalar(i):i,v);
   for(let k=0;k<3;k++){b[k]=Math.min(b[k],v[k]);b[k+3]=Math.max(b[k+3],v[k]);}
  }
 }
 return b;};

async function build(id,ref,source,name,textured,far=false){
 let doc=await io.read(source);
 if(far){
  // A simplify that drops the wheel bottoms leaves the car floating; retry tighter until it is grounded.
  const ground=getBounds(doc.getRoot().listScenes()[0]).min[1];
  let lift=Infinity;
  for(const [error,target] of [[FAR_ERROR,1],[FAR_ERROR/2,1],[FAR_ERROR/4,1],[FAR_ERROR/4,2],[FAR_ERROR/8,3]]){
   doc=await io.read(source);
   await doc.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:Math.min(1,FAR_TRIANGLES*target/triangleCount(doc)),error}),prune());
   lift=getBounds(doc.getRoot().listScenes()[0]).min[1]-ground;
   if(lift<.03)break;
  }
  if(lift>=.03)console.warn(`${name} floats ${lift.toFixed(3)} m above the ground`);
  // Per-face baked colours split nearly every vertex, so seam-aware simplify can stall near the mid count.
  // Sloppy simplify ignores seams; keep it only while the used bounds stay within 3 cm of the mid LOD.
  if(triangleCount(doc)>FAR_TRIANGLES*1.5){
   const mid=usedBounds(await io.read(source));
   for(const error of [FAR_ERROR*2,FAR_ERROR]){
    const trial=await io.read(source),before=triangleCount(trial);
    for(const m of trial.getRoot().listMeshes())for(const p of m.listPrimitives()){
     const idx=p.getIndices();if(!idx)continue;
     const indices=new Uint32Array(idx.getArray());
     const share=Math.min(indices.length,Math.max(3,Math.round(indices.length*FAR_TRIANGLES/before/3)*3));
     idx.setArray(MeshoptSimplifier.simplifySloppy(indices,new Float32Array(p.getAttribute('POSITION').getArray()),3,null,share,error)[0]);
    }
    if(usedBounds(trial).every((v,i)=>Math.abs(v-mid[i])<.03)){doc=trial;break;}
   }
  }
 }
 for(const edge of doc.getGraph().listEdges()){
  const info=edge.getChild();if(info instanceof TextureInfo&&info.getTexCoord()<0)info.setTexCoord(0);
 }
 // Unlit source materials would ignore the yard lighting.
 for(const extension of doc.getRoot().listExtensionsUsed())
  if(extension.extensionName==='KHR_materials_unlit')extension.dispose();
 // Baked LOD groups export with identical default settings, so dedup() would merge them.
 // Give each group its real finish first; distinct materials then survive dedup() and join().
 if(!textured)for(const material of doc.getRoot().listMaterials()){
  const finish=GROUP_FINISH[material.getName()];
  if(!finish)throw Error(`Unexpected LOD material ${material.getName()} in ${source}`);
  material.setMetallicFactor(finish.metal).setRoughnessFactor(finish.rough);
 }
 // Static props: flatten the hierarchy and join parts sharing a material to cut draw calls.
 const steps=[dedup(),flatten(),join(),weld(),prune()];
 if(textured)steps.push(textureCompress({encoder:sharp,targetFormat:'webp',resize:[1024,1024],quality:85}));
 steps.push(meshopt({encoder:MeshoptEncoder,level:'medium'}));
 await doc.transform(...steps);
 const commercial=!/-NC\b/.test(ref.license);
 doc.getRoot().getAsset().copyright=`${ref.author}; ${ref.license}. Adapted for SPIN.`;
 const bytes=await io.writeBinary(doc),path=`assets/models/yard-cars/${name}.glb`;
 await writeFile(`public/${path}`,bytes);
 let triangles=0;
 for(const n of doc.getRoot().listNodes())for(const p of n.getMesh()?.listPrimitives()??[])triangles+=(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3;
 const entry={id:`yard-cars/${name}`,source,path,title:ref.title,author:ref.author,license:ref.license,url:ref.source,commercial,
  bytes:bytes.length,triangles,materials:doc.getRoot().listMaterials().length,textures:doc.getRoot().listTextures().length,
  sha256:createHash('sha256').update(bytes).digest('hex')};
 manifest.assets=manifest.assets.filter(a=>a.id!==entry.id);manifest.assets.push(entry);
 console.log(entry.id,(bytes.length/1048576).toFixed(2)+'MB',triangles,'tris',entry.materials,'mats',commercial?'commercial-ok':'NON-COMMERCIAL');
}

for(const id of ids){
 const file=SOURCES[id];
 if(!file)throw Error(`Unknown yard car: ${id}`);
 const ref=intake.find(a=>a.file===file);
 if(!ref)throw Error(`No intake record for ${file}`);
 await build(id,ref,`assets-source/yard-cars/prepared/${id}.glb`,id,true);
 const source=`assets-source/yard-cars/lod/${id}-mid.glb`;
 if(!await exists(source)){console.warn(`Missing LOD ${source}; run scripts/bake-yard-car-lods.py`);continue;}
 for(const lod of LODS)await build(id,ref,source,`${id}-${lod}`,false,lod==='far');
}
await writeFile('public/assets/models/manifest.json',JSON.stringify(manifest,null,2)+'\n');
