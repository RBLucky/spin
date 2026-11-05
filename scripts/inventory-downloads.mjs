/** Read-only intake of vehicle GLBs and selected workshop props; originals stay in Downloads. */
import { readFile, readdir, mkdir, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
const folder = process.argv[2];
if (!folder) throw new Error('Usage: node scripts/inventory-downloads.mjs <download-folder>');
const assets = [];
for (const file of (await readdir(folder)).sort()) {
  if (!/^(.*bmw.*|volkswagen.*|1974_volkswagen.*|tool_cabinet|patriot_wo_6-180_air_compressor)\.glb$/i.test(file)) continue;
  const bytes = await readFile(path.join(folder,file));
  if(bytes.readUInt32LE(0)!==0x46546c67 || bytes.readUInt32LE(4)!==2 || bytes.readUInt32LE(8)!==bytes.length)
    throw new Error(`Invalid GLB: ${file}`);
  const json = JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString('utf8'));
  const primitives = (json.meshes??[]).flatMap(m=>m.primitives);
  const source = json.asset.extras??{};
  const externalFiles = ['images','buffers'].flatMap(k=>(json[k]??[]).flatMap(v=>v.uri&&!v.uri.startsWith('data:')?[v.uri]:[]));
  assets.push({file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),
    kind:/tool_cabinet|air_compressor/.test(file)?'prop':'vehicle',...source,
    triangles:primitives.filter(p=>(p.mode??4)===4).reduce((n,p)=>n+json.accessors[p.indices??p.attributes.POSITION].count/3,0),
    meshes:(json.meshes??[]).length,materials:(json.materials??[]).length,
    images:(json.images??[]).length,animations:(json.animations??[]).length,
    externalFiles, status:'intake-only'});
}
const file='Imperfect Black BMW E36.blend';
try {
  const bytes=await readFile(path.join(folder,file));
  assets.push({file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),
    kind:'vehicle',title:'Imperfect Black BMW E36',author:'Xali',
    source:'https://blendswap.com/blend/24561',license:'CC-BY (listing; version not stated)',
    status:'intake-only',note:'Blender geometry and packed textures inspected separately.'});
} catch(error) {if(error.code!=='ENOENT')throw error;}
await mkdir('assets-source/intake',{recursive:true});
await writeFile('assets-source/intake/downloads.json',JSON.stringify({
  inspectedAt:new Date().toISOString(),
  coverage:'Local file headers, embedded attribution, primitive counts and external URI inventory. Not proof of authorship, live rendering performance or vehicle readiness.',
  assets
},null,2)+'\n');
const table=assets.map(a=>`| ${a.title??a.file} | ${(a.bytes/1048576).toFixed(2)} | ${a.triangles?.toLocaleString('en-US')??'See Blender inspection'} | ${a.meshes??'—'} | ${a.license??'Unknown'} |`).join('\n');
await writeFile('assets-source/intake/downloads.md',
  '# SPIN downloaded asset inventory\n\nIntake only; no assets in this inventory are automatically included in the game build. Counts are source mesh triangles and primitives, not measured runtime draw calls. Licence labels come from embedded file metadata except the E36, whose source listing was checked separately.\n\n'+
  '| Asset | MiB | Source triangles | Meshes | Listed licence |\n|---|---:|---:|---:|---|\n'+table+'\n\n'+
  assets.map(a=>`- **${a.title??a.file}** — ${a.author??'Unknown author'}; ${a.source??'Source needed'}; file \`${a.file}\`.`).join('\n')+'\n');
console.log(JSON.stringify({vehicles:assets.filter(a=>a.kind==='vehicle').length,props:assets.filter(a=>a.kind==='prop').length,assets:assets.map(a=>({file:a.file,license:a.license}))},null,2));
