import * as THREE from 'three';
import { box, cylinder, material } from './geometry.ts';
import { CARS, YARD, seeded, type Prop, type YardLayout } from './yard-layout.ts';

// The four market blocks each have a clear 20 m pedestrian loop around the stalls.
export const MARKET_BLOCKS = [-1,1].flatMap(side=>[-32,32].map(x=>({x,z:side*80})));

export function districtLayout(): YardLayout {
  const rand=seeded(417),props:Prop[]=[];
  function add(kind:Prop['kind'],x:number,z:number,yaw:number,colour:number,variant=0){
    props.push({kind,x,z,yaw,colour,variant,r:0,scale:kind==='tree'?(variant?1.65:1.6+rand()*1.28):1});
  }
  for(const {x,z} of MARKET_BLOCKS){
    const side=Math.sign(z),yaw=side>0?Math.PI:0;
    for(let k=-1;k<=1;k++){
      add('gazebo',x+5*k,z-side*4,yaw,[0xbc322c,0xffe9b7,0x242335][k+1],1);
      add('car',x+5*k,z+side*4.5,yaw+.08*rand(),CARS[k+1]);
    }
    add('braai',x+2.5,z,0,0x333333);
    add('speakers',x-5,z,yaw,0x171721);
  }
  for(const side of [-1,1]){
    // Staff parking behind the stage and a second bank of vehicles at the gate.
    for(let k=-5;k<=5;k++){
      if(Math.abs(k)===2)continue;
      add('car',k*3.35,side*(84+rand()*.7),side>0?Math.PI:0,CARS[Math.floor(rand()*CARS.length)]);
    }
    for(let k=-7;k<=7;k++){
      if(Math.abs(k)<2)continue;
      add('car',side*97,k*3.45,-side*Math.PI/2+.05*rand(),CARS[Math.floor(rand()*CARS.length)]);
    }
    // Mature broadleaf windbreaks, interrupted for access lanes and the jar.
    for(const end of [-1,1]){
      for(let j=0;j<12;j++){
        const x=side*(45+rand()*21),z=end*(67+rand()*8);
        if(Math.hypot(x,z)<99)add('tree',x,z,rand()*6,0x748149,j%5===1?1:0);
      }
      for(let j=0;j<8;j++){
        const x=side*Math.max(77,75+rand()*10),z=end*(41+rand()*13);
        if(Math.hypot(x+79,z+48)>9)add('tree',x,z,rand()*6,0x607a44);
      }
      for(const x of [13,18,47])add('tree',side*x,end*((x===47?85:94)+rand()*4),rand()*6,0x879856);
      for(let i=0;i<5;i++)add('tree',side*(8+i*2.77),end*(72+rand()*5),rand()*6,0x6a863e);
    }
  }
  // Leave the outer belt for apartments. The streets and their overhead cables
  // share a grid with the small plots, traffic keeps left on the connecting road.
  const streets=YARD.streets.filter(s=>Math.hypot(s.x,s.z)<209);
  return { props, spots:[], mesas:YARD.mesas, lines:YARD.lines, streets,
    plots:YARD.plots.filter(p=>Math.hypot(p.x,p.z)<187) };
}

/** A skyline that breaks above the stadium roofs, with a broadcast tower and rooftop plant. */
export function buildSkyline(root:THREE.Group){
  const rand=seeded(805),district=new THREE.Group();
  district.name='Highveld / city horizon';
  root.add(district);
  const concrete=material(0xb9b3a7),slate=material(0x474651),light=material(0xef4731);
  light.emissive.setHex(0xff2512);
  const map=typeof document==='undefined'?null:facadeMap();
  const walls=[0x8293a3,0xd09c7e,0xadc3ce,0xc4b4ab].map(color=>new THREE.MeshStandardMaterial({map,color}));
  // Continuous bands of recessed glass, sunbreaks and parapets. Shared materials
  // let World.batchArena combine the complete skyline into a few draws.
  for(const [direction,count] of [[-.53,13],[.58,8],[1.5,5],[2.57,9],[3.77,7],[4.48,4]]){
    for(let i=0;i<count;i++){
      const angle=direction+(i-count/2)*.081;
      const r=222+rand()*14+(i%2)*32;
      const block=new THREE.Group();
      block.position.set(Math.sin(angle)*r,0,-Math.cos(angle)*r);
      block.rotation.y=rand()*.47;district.add(block);
      const floors=4+Math.floor(rand()*(direction===-.53?14:9)),h=floors*3.1;
      const w=13+rand()*13,d=12+rand()*9;
      const facade=walls[i%walls.length];
      const uv=box(block,[w,h,d],[0,h/2,0],facade).geometry.getAttribute('uv');
      for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j),uv.getY(j)*floors/4);
      for(let j=1;j<=floors;j++)box(block,[w+.5,.72,d+.5],[0,j*3.1,0],i%3?concrete:slate);
      for(const side of [-1,1])box(block,[1.7,h+1,d+.65],[side*(w/2-1),h/2,0],concrete);
      box(block,[w*.42,2.8,d*.65],[w*.12,h+1.4,0],slate);
      if(i%4===1)cylinder(block,.12,.32,7,slate,[0,h+6,0],6);
    }
  }
  const mast=new THREE.Group();mast.position.set(-86,0,-197);district.add(mast);
  cylinder(mast,2.4,4.5,76,concrete,[0,38,0],16);
  cylinder(mast,7.2,3,5,slate,[0,74,0],24);
  cylinder(mast,7.2,7.2,10,slate,[0,81,0],24);
  for(let k=0;k<=5;k++)cylinder(mast,7.6,7.6,.85,concrete,[0,76+k*2,0],24);
  cylinder(mast,.35,1.4,26,concrete,[0,99,0],10);
  cylinder(mast,.41,.45,2,light,[0,112,0],8);
  district.traverse(o=>{if(o instanceof THREE.Mesh)o.castShadow=o.receiveShadow=false;});
}

/** The source trees have flared, stylised roots. Narrow the stem below the
 * branches on a private copy, leaving the Yard and shared leaf textures alone. */
export function districtTrees(models: {id:string;model:THREE.Object3D}[]){
  return models.map(source=>{
    if(!source.id.startsWith('tree-'))return source;
    const model=source.model.clone();
    const height=new THREE.Box3().setFromObject(model).max.y;
    model.traverse(o=>{
      if(!(o instanceof THREE.Mesh)||o.material.name!=='YardWood')return;
      o.material=o.material.clone();
      o.material.color.multiplyScalar(.38);
      const geometry=o.geometry.clone();
      o.geometry=geometry;
      const p=geometry.getAttribute('position'),point=new THREE.Vector3();
      const local=o.matrixWorld.clone().invert();
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        const k=.29+.71*THREE.MathUtils.smoothstep(point.y/height,.24,.69);
        point.x*=k;point.z*=k;
        point.applyMatrix4(local);p.setXYZ(i,point.x,point.y,point.z);
      }
      geometry.computeBoundingBox();geometry.computeBoundingSphere();
    });
    return {id:source.id,model};
  });
}

function facadeMap(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const g=canvas.getContext('2d')!,rand=seeded(40);
  g.fillStyle='#e7e0d2';g.fillRect(0,0,256,256);
  for(let floor=0;floor<4;floor++)for(let bay=0;bay<8;bay++){
    const x=bay*32,y=floor*64;
    g.fillStyle=rand()<.12?'#ffde9a':['#4d5966','#333946','#778899','#586777'][Math.floor(rand()*4)];
    g.fillRect(x+2,y+10,28,41);
    g.fillStyle='#14172488';g.fillRect(x+2,y+10,28,5);
    if(rand()<.35){g.fillStyle='#f6f1e1aa';g.fillRect(x+2,y+12,28,8+rand()*23);}
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  return map;
}

/** A single baked contact layer keeps trees and market activity grounded
 * outside the moving sun shadow camera. No extra per-frame shadow draws. */
export function marketGround(props:Prop[]){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
  const g=canvas.getContext('2d')!;
  g.translate(1024,1024);g.scale(2048/216,2048/216);
  const shade=g.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'#150f12aa');shade.addColorStop(.62,'#1c142064');shade.addColorStop(1,'#241a1e00');
  function shadow(x:number,z:number,w:number,d:number,yaw:number){
    g.save();g.translate(x,z);g.rotate(-yaw);g.scale(w,d);
    g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
  }
  for(const {x,z} of MARKET_BLOCKS){
    g.fillStyle='#b4937255';g.fillRect(x-11,z-11,22,22);
    g.strokeStyle='#eacfab88';g.lineWidth=.65;g.strokeRect(x-9.8,z-9.8,19.6,19.6);
  }
  for(const p of props){
    if(p.kind==='tree'){
      const r=(p.scale??1)*2.1;
      shadow(p.x,p.z,1.6,1.6,0);shadow(p.x+r*.65,p.z-r*.52,r*1.35,r,-.9);
    }else if(p.kind==='car'){
      shadow(p.x,p.z,1.65,3.65,p.yaw);
      g.save();g.translate(p.x,p.z);g.rotate(-p.yaw);
      g.strokeStyle='#ffefbe99';g.lineWidth=.12;g.strokeRect(-1.49,-3.18,2.98,6.36);g.restore();
    }else shadow(p.x,p.z,2.9,2.65,0);
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const cover=new THREE.Mesh(new THREE.PlaneGeometry(216,216),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  cover.name='Market / paths and contact shadows';cover.rotation.x=-Math.PI/2;cover.position.y=-.009;
  return cover;
}

/** Apartment clusters in the gap between the small plots and the CBD.
 * Reuse the loaded building meshes and materials, including their original transforms. */
export function addApartments(root:THREE.Group,models:Map<string,THREE.Object3D>){
  const dummy=new THREE.Object3D(),matrix=new THREE.Matrix4();
  for(const [id,model] of models){
    const angles=[-.92,-.36,.35,1.18,2.03,2.94,3.89,4.39];
    model.updateMatrixWorld(true);
    model.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const mesh=new THREE.InstancedMesh(o.geometry,o.material,angles.length);
      mesh.name='District / '+id;
      angles.forEach((a,i)=>{
        const angle=a+(id==='apartments-mid'?.114:0);
        dummy.position.set(201*Math.sin(angle),0,-201*Math.cos(angle));
        dummy.rotation.y=-angle+.07;
        dummy.scale.setScalar(.78+.04*(i%5));dummy.updateMatrix();
        mesh.setMatrixAt(i,matrix.multiplyMatrices(dummy.matrix,o.matrixWorld));
      });
      root.add(mesh);
    });
  }
}
