/** Export actual Three.js decoded/skinned vertices for offline Blender inspection. */
import { mkdir, writeFile } from 'node:fs/promises';
import { Mesh, Matrix4, Vector3, Group } from 'three';
import { FallMotion } from '../src/fall-motion.ts';
import sharp from 'sharp';
import { loadModelNode } from './load-model-node.mjs';
import { CharacterRig, bakeCharacter } from '../src/character-rig.ts';
import { DriverRig } from '../src/driver.ts';
import { FriendRig } from '../src/friend.ts';
import { piratesRoute } from '../src/crew-special-motion.ts';
import { CHARACTER_IDS, DRIVER_MODEL } from '../src/characters.ts';
import { createCar } from '../src/physics.ts';

const kind = process.argv[2] ?? 'cast';
const out = `assets-source/characters/preview/${kind}`;
await mkdir(out, { recursive: true });
const textures = new Map(), materials = new Map();
const meshes = [];
let camera = null;
async function materialId(mat) {
  if (materials.has(mat.uuid)) return materials.get(mat.uuid).id;
  async function textureFile(map) {
    if(!map)return null;
    if(!textures.has(map.uuid)) {
      const image=map.image,path=`texture-${textures.size}.png`;
      await sharp(Buffer.from(image.data),{raw:{width:image.width,height:image.height,channels:4}})
        .png().toFile(`${out}/${path}`);
      textures.set(map.uuid,path);
    }
    return textures.get(map.uuid);
  }
  const file=await textureFile(mat.map);
  const normal=await textureFile(mat.normalMap),roughnessMap=await textureFile(mat.roughnessMap);
  const entry = { id: materials.size, name: mat.name, color: mat.color?.toArray() ?? [1, 1, 1],
    metalness: mat.metalness ?? 0, roughness: mat.roughness ?? .8, opacity: mat.opacity,
    alphaTest: mat.alphaTest, texture: file, normal, roughnessMap, normalScale:mat.normalScale?.toArray() };
  materials.set(mat.uuid, entry);
  return entry.id;
}
async function addMesh(mesh, transform = new Matrix4()) {
  const geometry = mesh.geometry, p = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  const positions = [], uvs = [], faces = [], indices = geometry.index;
  const point = new Vector3();
  for (let i = 0; i < p.count; i++) {
    point.fromBufferAttribute(p, i).applyMatrix4(transform);
    positions.push(point.toArray());
    uvs.push(uv ? [uv.getX(i), 1 - uv.getY(i)] : [0, 0]);
  }
  const count = indices?.count ?? p.count;
  for (let i = 0; i < count; i += 3) faces.push([0, 1, 2].map(j => indices ? indices.getX(i + j) : i + j));
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  meshes.push({ name: mesh.name, positions, uvs, faces, materials: await Promise.all(mats.map(materialId)),
    groups: geometry.groups });
}
if (kind === 'cast') {
  for (let i = 0; i < CHARACTER_IDS.length; i++) {
    const id = CHARACTER_IDS[i], { scene } = await loadModelNode(`people/${id}`);
    const rig = new CharacterRig(scene); rig.spectator(i % 3);
    for (const mesh of bakeCharacter(rig)) await addMesh(mesh, new Matrix4().makeTranslation((i - 3.5) * 1.15, 0, 0));
  }
} else if (kind.startsWith('crew') || kind.startsWith('fall')) {
  const {scene:car}=await loadModelNode(process.argv[5]??'e30');
  const {scene:model,animations}=await loadModelNode('manuel');model.animations=animations;
  const driver=new DriverRig((await loadModelNode(DRIVER_MODEL)).scene);
  const friend=new FriendRig((await loadModelNode('performer-manuel')).scene,model),world=new Group(),state=createCar();
  world.add(car,friend.root);
  const socket=car.getObjectByName('DriverSocket');
  socket.add(driver.root);friend.attach(socket);
  const pose=Number(process.argv[3]??1),routine=Number(process.argv[4]??3);
  state.perch.phase='climbing';state.perch.pose=pose;state.perch.routine=routine;
  state.duo.phase='climbing';state.duo.pose=pose;state.duo.routine=routine;
  driver.update(state.perch,true,routine);friend.update(state,0,false);
  if(kind.startsWith('fall')) {
    const elapsed=Number(process.argv[6]??4);
    for(const [actor,side] of [[driver,1],[friend.performer,-1]])
      new FallMotion(actor.rig,world,2,-1,side,0).update(elapsed);
  }
  world.updateMatrixWorld(true);
  const carMeshes=[];car.traverse(o=>{if(o instanceof Mesh&&!o.isSkinnedMesh)carMeshes.push(o);});
  for(const mesh of carMeshes)await addMesh(mesh,mesh.matrixWorld);
  for(const actor of [driver,friend.performer])
    for(const mesh of bakeCharacter(actor.rig))await addMesh(mesh,actor.root.matrixWorld);
} else if (kind.startsWith('friend')) {
  const {scene:car}=await loadModelNode(process.argv[5]??'e30');
  const {scene:model,animations}=await loadModelNode('manuel');model.animations=animations;
  const friend=new FriendRig((await loadModelNode('performer-manuel')).scene,model),state=createCar();state.yaw=0;
  friend.attach(car.getObjectByName('DriverSocket'));car.updateMatrixWorld(true);
  if(kind.startsWith('friend-special')) {
    const elapsed=Number(process.argv[3]??4);
    Object.assign(state.special,{active:true,elapsed:0,index:Number(process.argv[4]??0)});
    // Pursuit and gait integrate world distance; advance the complete sequence.
    for(let t=0;t<elapsed;t+=1/120) {
      state.special.elapsed=t;friend.update(state,1/120,false);
    }
    state.special.elapsed=elapsed;
    if(state.special.index===2) {
      const route=piratesRoute(state.special.elapsed),socket=car.getObjectByName('DriverSocket');
      const target=socket.localToWorld(new Vector3(-route.point.x,.95,route.point.z));
      const toward=new Vector3(-Math.sin(route.yaw),.28,Math.cos(route.yaw)).normalize();
      camera={position:target.clone().addScaledVector(toward,3.8).toArray(),target:target.toArray()};
    }
  } else {
    state.friend.phase=kind==='friend-dance'?'dancing':'exiting';
    state.friend.progress=Number(process.argv[3]??1);state.friend.x=-4.8;
  }
  friend.update(state,kind.startsWith('friend-special')?0:Number(process.argv[4]??0),false);
  const carMeshes=[];car.traverse(o=>{if(o instanceof Mesh&&!o.isSkinnedMesh)carMeshes.push(o);});
  for(const mesh of carMeshes)await addMesh(mesh,mesh.matrixWorld);
  for(const mesh of bakeCharacter(friend.performer.rig))await addMesh(mesh,friend.performer.root.matrixWorld);
} else {
  const { scene: car } = await loadModelNode(process.argv[5] ?? 'e30');
  const model = (await loadModelNode(process.env.PERFORMER_MODEL ?? DRIVER_MODEL)).scene;
  const driver = new DriverRig(model), socket = car.getObjectByName('DriverSocket');
  socket.add(driver.root);
  const state = createCar();
  state.perch.pose = Number(process.argv[3] ?? (kind === 'perch' ? 1 : kind === 'climb' ? .5 : 0));
  driver.routine = Number(process.argv[4] ?? 0);
  state.perch.phase = 'perched'; driver.update(state.perch, true);
  car.updateMatrixWorld(true);
  const carMeshes = [];
  car.traverse(o => { if (o instanceof Mesh && !o.isSkinnedMesh) carMeshes.push(o); });
  for (const mesh of carMeshes) await addMesh(mesh, mesh.matrixWorld);
  for (const mesh of bakeCharacter(driver.rig)) await addMesh(mesh, driver.root.matrixWorld);
}
await writeFile(`${out}/${kind}.json`, JSON.stringify({ meshes, materials: [...materials.values()], camera }));
console.log(`Exported ${kind}: ${meshes.length} meshes, ${materials.size} materials. Offline art check only.`);
