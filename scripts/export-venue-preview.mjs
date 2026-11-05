/** Actual venue geometry; offline signage/font and lighting approximation, not browser verification. */
import { mkdir, writeFile } from 'node:fs/promises';
import { InstancedMesh, LineSegments, Matrix4, Mesh, MeshStandardMaterial, Texture, Vector3 } from 'three';
import sharp from 'sharp';
import { buildBillsAndSmoke } from '../src/venue-scene.ts';

const out = 'assets-source/venues/preview/bills-smoke';
await mkdir(out, { recursive: true });
const signJobs = [];
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const paint = (title, subtitle, background, ink) => {
  const texture = new Texture(), file = `sign-${signJobs.length}.png`;
  const brand = title === 'MADBULL';
  const mark = brand ? `<g transform="translate(120 116)" fill="${ink}" stroke="${ink}" stroke-width="12" stroke-linecap="round">
    <path d="M-28-18 Q-65-30-59-63 M28-18 Q65-30 59-63" fill="none"/>
    <ellipse rx="43" ry="48" stroke="none"/><g fill="${background}" stroke="none"><rect x="-21" y="-12" width="10" height="10"/><rect x="11" y="-12" width="10" height="10"/><ellipse cy="21" rx="25" ry="12"/></g></g>
    <rect x="940" y="108" width="9" height="65" fill="${ink}"/><ellipse cx="945" cy="89" rx="15" ry="24" fill="${ink}"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256">
    <rect width="1024" height="256" fill="${background}"/>${mark}
    <text x="${brand ? 553 : 512}" y="145" font-family="sans-serif" font-weight="900" font-size="${brand ? 112 : 84}" text-anchor="middle" fill="${ink}" textLength="${brand ? 695 : 940}" lengthAdjust="spacingAndGlyphs">${escape(title)}</text>
    <text x="512" y="220" font-family="monospace" font-weight="600" font-size="29" text-anchor="middle" fill="${ink}">${escape(subtitle)}</text></svg>`;
  signJobs.push(sharp(Buffer.from(svg)).png().toFile(`${out}/${file}`));
  texture.userData.previewFile = file;
  return texture;
};
const asphaltMap = new Texture(); asphaltMap.userData.sourceFile = 'asphalt-color.jpg';
asphaltMap.repeat.setScalar(64 / 3);
const concreteMap = new Texture(); concreteMap.userData.sourceFile = 'concrete-color.jpg';
const asphalt = new MeshStandardMaterial({ color: 0xb4b4b4, map: asphaltMap, roughness: .92 });
const concrete = [0xd6d3ca, 0xbcbeb8, 0xe7e2d8].map(color => new MeshStandardMaterial({ color, map: concreteMap, roughness: 1 }));
const rubber = new Texture();
const scene = buildBillsAndSmoke({ asphalt, concrete }, rubber, paint);
await Promise.all(signJobs);
for (const file of ['asphalt-color.jpg', 'concrete-color.jpg'])
  await sharp(`public/assets/surfaces/${file}`).png().toFile(`${out}/${file}.png`);
const materials = new Map(), meshes = [];
function materialId(mat) {
  if (!materials.has(mat.uuid)) {
    materials.set(mat.uuid, {
      id: materials.size, color: mat.color?.toArray() ?? [1, 1, 1],
      roughness: mat.roughness ?? 1, metalness: mat.metalness ?? 0,
      opacity: mat.opacity ?? 1, emissive: mat.emissive?.toArray() ?? [0, 0, 0],
      emission: mat.emissiveIntensity ?? 0,
      texture: mat.map?.userData.previewFile ?? (mat.map?.userData.sourceFile ? `${mat.map.userData.sourceFile}.png` : null),
      repeat: mat.map?.repeat.toArray() ?? [1, 1],
    });
  }
  return materials.get(mat.uuid).id;
}
scene.updateMatrixWorld(true);
const lines=[];
let instances=0;
scene.traverse(mesh => {
  if(mesh instanceof LineSegments){
    const p=mesh.geometry.getAttribute('position'),point=new Vector3(),positions=[];
    for(let i=0;i<p.count;i++)positions.push(point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).toArray());
    lines.push({name:mesh.name,positions,material:materialId(mesh.material)});
    return;
  }
  if (!(mesh instanceof Mesh) || mesh.material.map === rubber) return;
  const geometry = mesh.geometry, p = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  const positions = [], uvs = [], faces = [], indices = geometry.index, point = new Vector3();
  for (let i = 0; i < p.count; i++) {
    positions.push(point.fromBufferAttribute(p, i).toArray());
    uvs.push(uv ? [uv.getX(i), uv.getY(i)] : [0, 0]);
  }
  for (let i = 0, count = indices?.count ?? p.count; i < count; i += 3)
    faces.push([0, 1, 2].map(j => indices ? indices.getX(i + j) : i + j));
  const transforms=[];
  if(mesh instanceof InstancedMesh){
    const matrix=new Matrix4();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      transforms.push(mesh.matrixWorld.clone().multiply(matrix).toArray());
    }
    instances+=mesh.count;
  } else transforms.push(mesh.matrixWorld.toArray());
  meshes.push({ name: mesh.name || 'Venue mesh', positions, uvs, faces, transforms,
    materials: (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map(materialId), groups: geometry.groups });
});
await writeFile(`${out}/venue.json`, JSON.stringify({ meshes, lines, materials: [...materials.values()] }));
console.log(`Exported ${meshes.length} mesh prototypes, ${instances} tyre instances and ${lines.length} fence line batches. Offline preview uses the exact fallback tyre geometry; streamed scan, crowd, rubber overlay and game UI are excluded.`);
