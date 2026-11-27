/** Export sampled final skinned vertices, with shared topology, for offline clearance review.
 * node --experimental-strip-types scripts/export-animation-review.mjs [car]
 * Render with scripts/render-animation-review.py. This is not a collision proof.
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {Group,Mesh,SkinnedMesh,Vector3} from 'three';
import {loadModelNode} from './load-model-node.mjs';
import {DriverRig} from '../src/driver.ts';
import {FriendRig} from '../src/friend.ts';
import {createCar} from '../src/physics.ts';

const id=process.argv[2]??'e30',out=`assets-source/characters/animation-review/${id}`;
await mkdir(out,{recursive:true});
const car=(await loadModelNode(id)).scene,donor=await loadModelNode('manuel');
donor.scene.animations=donor.animations;
const driver=new DriverRig((await loadModelNode('performer-eric')).scene);
const friend=new FriendRig((await loadModelNode('performer-manuel')).scene,donor.scene);
const world=new Group();world.add(car,friend.root);
const socket=car.getObjectByName('DriverSocket');socket.add(driver.root);friend.attach(socket);
const skins=[];
for(const [actor,color] of [[driver,[.9,.35,.12]],[friend.performer,[.12,.48,.9]]])
  actor.root.traverse(o=>{if(o instanceof SkinnedMesh)skins.push({mesh:o,color});});
const point=new Vector3();
function positions(mesh) {
  const result=new Float32Array(mesh.geometry.getAttribute('position').count*3);
  if(mesh.isSkinnedMesh)mesh.skeleton.update();
  for(let i=0;i<result.length/3;i++) {
    mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
    result.set(point.toArray(),i*3);
  }
  return result;
}
function topology(mesh) {
  const g=mesh.geometry,n=g.index?.count??g.getAttribute('position').count,faces=[];
  for(let i=0;i<n;i+=3)faces.push([0,1,2].map(j=>g.index?g.index.getX(i+j):i+j));
  return faces;
}
world.updateMatrixWorld(true);
const shell=[];
car.traverse(o=>{
  if(!(o instanceof Mesh)||o instanceof SkinnedMesh)return;
  const mats=Array.isArray(o.material)?o.material:[o.material];
  shell.push({name:o.name,positions:Array.from(positions(o)),faces:topology(o),
    materials:mats.map(m=>({color:m.color?.toArray()??[.4,.4,.4],opacity:m.opacity})),groups:o.geometry.groups});
});
const frames=[];
async function capture(label,passengerOnly=false) {
  world.updateMatrixWorld(true);
  const files=[];
  for(const [i,{mesh}] of skins.entries()) {
    const file=`${String(frames.length).padStart(3,'0')}-${i}.bin`;
    await writeFile(`${out}/${file}`,Buffer.from(positions(mesh).buffer));files.push(file);
  }
  frames.push({label,files,passengerOnly});
}
for(const [routine,poses] of [[3,[.4,.48,.64,.8,1]],[4,[.36,.43,.56,.68,.8,1]]]) {
  const s=createCar();s.yaw=0;driver.reset();friend.reset();
  Object.assign(s.perch,{phase:'climbing'});Object.assign(s.duo,{phase:'climbing',routine});
  for(const pose of poses) {
    s.perch.pose=s.duo.pose=pose;
    driver.update(s.perch,true,routine);friend.update(s,0,false);
    await capture(`${routine===3?'Door':'Bonnet'} ${pose.toFixed(2)}`);
  }
}
for(const [index,times] of [[0,[.6,1.6,2.5,3.5,4.5]],[1,[2,2.3833333333,2.75,7]],[2,[8.25,8.9,9.4]],[3,[3.5,4]],[4,[8.9,9.3,9.6,13.5,14]]]) {
  const s=createCar();s.yaw=0;driver.reset();driver.update(s.perch,true);friend.reset();
  Object.assign(s.special,{active:true,index,started:index+1});
  let frame=0;
  for(const time of times) {
    while(frame/120<time) {s.special.elapsed=frame++/120;friend.update(s,1/120,false);}
    s.special.elapsed=time;friend.update(s,0,false);
    await capture(`Show ${index} ${time.toFixed(2)}s`,true);
  }
}
const s=createCar();s.yaw=0;friend.reset();friend.update(s,0,false);
Object.assign(s.friend,{phase:'exiting',x:-4.8});
for(const progress of [.4,.432,.56,.65,.7]) {
  s.friend.progress=progress;friend.update(s,0,false);
  await capture(`Transfer ${progress.toFixed(3)}`,true);
}
// Additional recovery samples retain the baseline frame numbers above.
friend.reset();
const finale=createCar();finale.yaw=0;
Object.assign(finale.special,{active:true,index:4,started:5});
let finaleFrame=0;
for(const time of [13,13.15,13.3,13.4,13.6,13.75,13.9,14]) {
  while(finaleFrame/120<time) {finale.special.elapsed=finaleFrame++/120;friend.update(finale,1/120,false);}
  finale.special.elapsed=time;friend.update(finale,0,false);
  await capture(`Recovery ${time.toFixed(2)}s`,true);
}
for(const [index,times] of [[3,[2,2.5,3,3.33,3.5,3.67,4]],[4,[9,9.4,9.6,9.8,9.95,10.15,10.3,10.5,10.65]],[0,[.3,.45,.53,.68,.731,.85,1,1.224,1.4,1.65]],[0,[0,.15]]]) {
  friend.reset();
  const state=createCar();state.yaw=0;
  Object.assign(state.special,{active:true,index,started:index+10});
  let frame=0;
  for(const time of times) {
    while(frame/120<time) {state.special.elapsed=frame++/120;friend.update(state,1/120,false);}
    state.special.elapsed=time;friend.update(state,0,false);
    await capture(`Transition ${index} ${time.toFixed(2)}s`,true);
  }
}
await writeFile(`${out}/review.json`,JSON.stringify({car:id,shell,skins:skins.map(({mesh,color})=>({faces:topology(mesh),color})),frames}));
console.log(`${id}: exported ${frames.length} final-skinned poses to ${out}`);
