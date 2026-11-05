import * as THREE from 'three';
import { box, cylinder, material } from './geometry.ts';
import { boundaryEdges, boundaryExtents } from './collision.ts';
import { BILLS_BOUNDARY, BILLS_ISLANDS } from './venue-layout.ts';
import { buildTyreWalls } from './venue-tyres.ts';

type VenueSurfaces = { asphalt: THREE.Material; concrete: THREE.Material[] };
export type SignPainter = (title: string, subtitle: string, background: string, ink: string) => THREE.Texture;

/** Original calf/spoon identity, painted locally and cached per line of copy. */
export const paintVenueSign: SignPainter = (title, subtitle, background, ink) => {
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle=background;ctx.fillRect(0,0,1024,256);
  ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
  const brand=title==='MADBULL';
  if(brand){
    ctx.save();ctx.translate(120,116);
    ctx.lineWidth=12;ctx.strokeStyle=ink;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(-28,-18);ctx.quadraticCurveTo(-65,-30,-59,-63);
    ctx.moveTo(28,-18);ctx.quadraticCurveTo(65,-30,59,-63);ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,0,43,48,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=background;ctx.fillRect(-21,-12,10,10);ctx.fillRect(11,-12,10,10);
    ctx.beginPath();ctx.ellipse(0,21,25,12,0,0,Math.PI*2);ctx.fill();
    ctx.restore();ctx.fillStyle=ink;
    ctx.fillRect(940,108,9,65);ctx.beginPath();ctx.ellipse(945,89,15,24,0,0,Math.PI*2);ctx.fill();
  }
  ctx.font=`900 ${brand?116:96}px sans-serif`;
  ctx.fillText(title,brand?553:512,105,brand?695:960);
  ctx.font='600 29px monospace';ctx.fillText(subtitle,512,209,940);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=8;return texture;
};

/** Shape and UVs use the exact simulation outline; rubber marks use its bounding rectangle. */
export function billsGroundGeometry() {
  if(BILLS_BOUNDARY.kind!=='polygon')throw new Error('Bill$ N Smoke needs a polygon');
  const shape=new THREE.Shape(BILLS_BOUNDARY.points.map(p=>new THREE.Vector2(p.x,-p.z)));
  const geometry=new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI/2);
  const p=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
  const extent=boundaryExtents(BILLS_BOUNDARY);
  for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/(2*extent.halfWidth),.5-p.getZ(i)/(2*extent.halfLength));
  return geometry;
}

/** Reference-led long straights, clipped corners, internal tyre runs and fenced grandstands. */
export function buildBillsAndSmoke(surfaces: VenueSurfaces, rubber: THREE.Texture, paint: SignPainter = paintVenueSign) {
  const root=new THREE.Group();root.name='Bill$ N Smoke / MadBull showground';
  const lime=material(0xd6ef78),plum=material(0x37243d),cream=material(0xf0dfb9);
  const steel=material(0x58605b,.55,.55),dark=material(0x252723),red=material(0xb9392c);
  const white=material(0xe5e0d5),yellow=material(0xdfb42c),brick=material(0xa28765);
  const mats=new Map<string,THREE.MeshStandardMaterial>();
  function sign(parent:THREE.Object3D,title:string,subtitle:string,w:number,h:number,pos:number[],yaw=0){
    const key=`${title}|${subtitle}`;
    let mat=mats.get(key);
    if(!mat){mat=new THREE.MeshStandardMaterial({map:paint(title,subtitle,'#37243d','#d6ef78'),roughness:.8});mats.set(key,mat);}
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
    mesh.name=`Sign / ${title}`;mesh.position.set(pos[0],pos[1],pos[2]);mesh.rotation.y=yaw;
    parent.add(mesh);return mesh;
  }
  const earth=new THREE.Mesh(new THREE.PlaneGeometry(1400,1400),material(0x89835d));
  earth.rotation.x=-Math.PI/2;earth.position.y=-.045;earth.receiveShadow=true;root.add(earth);
  const apron=new THREE.Mesh(new THREE.PlaneGeometry(172,112),material(0x9b8b70));
  apron.rotation.x=-Math.PI/2;apron.position.y=-.018;apron.receiveShadow=true;root.add(apron);
  const asphalt=surfaces.asphalt.clone() as THREE.MeshStandardMaterial;
  if(asphalt.map){
    asphalt.map=asphalt.map.clone();
    const ext=boundaryExtents(BILLS_BOUNDARY);
    asphalt.map.repeat.set(ext.halfWidth*2/3,ext.halfLength*2/3);
    for(const key of ['normalMap','roughnessMap'] as const)if(asphalt[key]){
      asphalt[key]=asphalt[key]!.clone();asphalt[key]!.repeat.copy(asphalt.map.repeat);
    }
  }
  const tarmac=new THREE.Mesh(billsGroundGeometry(),asphalt);
  tarmac.name='Bill$ N Smoke / playable asphalt';tarmac.receiveShadow=true;root.add(tarmac);
  const tracks=new THREE.Mesh(billsGroundGeometry(),new THREE.MeshStandardMaterial({
    map:rubber,transparent:true,depthWrite:false,roughness:.96,polygonOffset:true,polygonOffsetFactor:-1,
  }));
  tracks.position.y=.007;tracks.receiveShadow=true;root.add(tracks);
  root.add(buildTyreWalls());

  // Red/white barrier line behind the perimeter tyres; wire fencing behind the solid barrier.
  const wire:number[]=[];
  const segment=(a:number[],b:number[])=>wire.push(...a,...b);
  for(const edge of boundaryEdges(BILLS_BOUNDARY)){
    const dx=(edge.b.x-edge.a.x)/edge.length,dz=(edge.b.z-edge.a.z)/edge.length;
    const count=Math.ceil(edge.length/3),width=edge.length/count;
    for(let i=0;i<count;i++){
      const along=(i+.5)*width;
      const part=new THREE.Group();
      part.position.set(edge.a.x+dx*along-edge.nx*1.55,0,edge.a.z+dz*along-edge.nz*1.55);
      part.rotation.y=Math.atan2(-dz,dx);
      box(part,[width-.035,.9,.42],[0,.45,0],i%2?red:white);
      if(i%9===4){
        const front=Math.sin(part.rotation.y)*edge.nx+Math.cos(part.rotation.y)*edge.nz;
        sign(part,'MADBULL','SMALL MOUTHS. BIG MARGINS.',width-.12,.7,[0,.52,front>0?.218:-.218],front>0?0:Math.PI);
      }
      root.add(part);
    }
    const at=(t:number,h:number)=>[edge.a.x+dx*t-edge.nx*2.25,h,edge.a.z+dz*t-edge.nz*2.25];
    for(let t=0;t<=edge.length;t+=3){
      const p=at(t,1.6);cylinder(root,.055,.055,3.2,steel,p,6);
    }
    for(let h=.3;h<=3.2;h+=.3)segment(at(0,h),at(edge.length,h));
    for(let t=0;t<=edge.length;t+=.32)segment(at(t,.2),at(t,3.2));
  }
  const wireGeometry=new THREE.BufferGeometry();
  wireGeometry.setAttribute('position',new THREE.Float32BufferAttribute(wire,3));
  const fence=new THREE.LineSegments(wireGeometry,new THREE.LineBasicMaterial({color:0x777e75,transparent:true,opacity:.5}));
  fence.name='Spectator mesh fencing';root.add(fence);

  for(const obstacle of BILLS_ISLANDS){
    const island=new THREE.Group();island.name=obstacle.id;
    island.position.set(obstacle.x,0,obstacle.z);island.rotation.y=obstacle.yaw;
    box(island,[obstacle.halfWidth*2,.55,obstacle.halfLength*2],[0,.275,0],dark,.08);
    for(const z of [-2,0,2]){
      cylinder(island,.65,.65,1.1,yellow,[0,1.1,z],16);
      cylinder(island,.66,.66,.28,dark,[0,1.1,z],16);
    }
    for(const side of [-1,1])sign(island,'MADBULL','BABY FOOD. BIG MONEY.',5,.65,[side*2.21,.6,0],side*Math.PI/2);
    root.add(island);
  }

  // Long, low grandstands and shade roofs match the reference venue's scale.
  for(const side of [-1,1])for(const x of [-43,43]){
    const stand=new THREE.Group();stand.name='Fenced spectator grandstand';
    stand.position.set(x,0,side*54);stand.rotation.y=side>0?0:Math.PI;
    for(let row=0;row<6;row++){
      box(stand,[34,.24,1.25],[0,.35+row*.45,row*1.4],surfaces.concrete[1]);
      for(const px of [-16,-8,0,8,16])box(stand,[.12,.5+row*.45,.12],[px,(.5+row*.45)/2,row*1.4],steel);
    }
    for(const px of [-17,0,17])cylinder(stand,.1,.13,6,steel,[px,3,3],8);
    box(stand,[36,.17,11],[0,6.05,3.5],side>0?cream:plum);
    sign(stand,'BILL$ N SMOKE','BIG SHOW. SMALL PRINT.',28,1.2,[0,5.15,-2.05],Math.PI);
    root.add(stand);
  }

  // A modest clubhouse and a conspicuously well-appointed upstairs balcony.
  const vip=new THREE.Group();vip.name='MadBull / controlling interest';vip.position.set(0,0,-65);
  box(vip,[29,3.3,10],[0,1.65,0],brick);
  box(vip,[32,.28,13],[0,3.5,1],cream);
  box(vip,[24,2.8,6],[0,5.05,-1.2],plum);
  const glass=new THREE.MeshStandardMaterial({color:0x658c80,metalness:.55,roughness:.2});
  box(vip,[23,2,.06],[0,5.05,1.85],glass);
  for(let x=-11;x<=11;x+=2.75)box(vip,[.09,2.3,.12],[x,5.05,1.94],steel);
  box(vip,[31,.2,11],[0,6.55,.5],plum);
  for(let x=-15;x<=15;x+=3)box(vip,[.05,1.1,.05],[x,4.2,6.3],steel);
  box(vip,[30,.05,.05],[0,4.72,6.3],steel);
  sign(vip,'MADBULL','GALAXY LEADER. LOCALLY INVOICED.',25,2.5,[0,1.7,5.04]);
  sign(vip,'MAJORITY SHARE','HOSPITALITY / INHERITED ACCESS',22,1.2,[0,7.3,1]);
  for(const x of [-10,-5,5,10]){
    cylinder(vip,.65,.65,.1,cream,[x,4.65,4.2],16);
    cylinder(vip,.07,.1,1.05,steel,[x,4.1,4.2],8);
  }
  root.add(vip);

  const jar=new THREE.Group();jar.name='MadBull / giant baby-food jar';jar.position.set(-79,0,-48);jar.rotation.y=.65;
  const profile=[[0,0],[2.7,0],[3,.4],[3,5.3],[2.7,6],[2.4,6.5],[2.4,7],[0,7]].map(p=>new THREE.Vector2(p[0],p[1]));
  const body=new THREE.Mesh(new THREE.LatheGeometry(profile,40),material(0xdbaf65,.3,.08));
  body.castShadow=body.receiveShadow=true;jar.add(body);
  cylinder(jar,2.65,2.65,.55,plum,[0,7.1,0],40);
  cylinder(jar,3.03,3.03,2.9,cream,[0,3.5,0],40);
  sign(jar,'MADBULL','BABY FOOD. BIG MONEY.',5.2,1.5,[0,3.65,3.05]);
  const spoon=new THREE.Group();spoon.position.set(4,4.8,0);spoon.rotation.z=-.28;
  cylinder(spoon,.13,.16,7.5,steel,[0,0,0],12);
  const bowl=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),steel);
  bowl.scale.set(1,1.65,.23);bowl.position.y=4.1;spoon.add(bowl);jar.add(spoon);root.add(jar);

  // Entry beyond the east fence, with a closed event gate along the live arena boundary.
  const gate=new THREE.Group();gate.position.set(82,0,0);gate.rotation.y=-Math.PI/2;
  for(const x of [-5,5])cylinder(gate,.18,.18,7,steel,[x,3.5,0],8);
  box(gate,[11,.3,1.2],[0,7,.5],plum);
  sign(gate,'BILL$ N SMOKE','YOUR WEEKEND. OUR WRITE-OFF.',10,2,[0,6,0]);
  box(gate,[4,3,4],[8,1.5,0],brick);
  sign(gate,'PAY HERE','EXPOSURE CANNOT BUY PREPAID.',3.6,.9,[8,3.7,2.05]);
  root.add(gate);

  for(const [i,title,subtitle] of [[0,'SPOON ME','PEAS. CARROTS. MARKET SHARE.'],[1,'LIQUIDITY','CASH ONLY. PROGRESS CAN WAIT.']] as const){
    const shop=new THREE.Group();shop.position.set(i===0?-12:12,0,64);shop.rotation.y=Math.PI;
    box(shop,[10,3.2,5],[0,1.6,0],i===0?cream:plum);
    box(shop,[8,1.4,.1],[0,1.85,2.56],dark);box(shop,[11,.2,3],[0,3.4,2.1],lime);
    sign(shop,title,subtitle,9,1.5,[0,4.3,2.57]);root.add(shop);
  }

  // Open Highveld surroundings, low service buildings, tents and scattered trees.
  for(let i=0;i<5;i++){
    const x=-64+i*32,z=-87-(i%2)*10;
    box(root,[20,3.2,9],[x,1.6,z],i%2?cream:brick);
    box(root,[21,.22,10],[x,3.3,z],steel);
  }
  for(let i=0;i<10;i++){
    const tent=new THREE.Group();tent.position.set(-70+i*15,0,76);
    for(const x of [-2.3,2.3])for(const z of [-2.3,2.3])cylinder(tent,.035,.035,2.7,steel,[x,1.35,z],6);
    const roof=new THREE.Mesh(new THREE.ConeGeometry(3.5,1.4,4),i%3?cream:plum);
    roof.rotation.y=Math.PI/4;roof.position.y=3.1;roof.castShadow=true;tent.add(roof);root.add(tent);
  }
  const leaves=material(0x626d40),bark=material(0x635444);
  for(let i=0;i<24;i++){
    const a=i/24*Math.PI*2,r=112+(i%4)*13,x=Math.sin(a)*r,z=Math.cos(a)*r;
    cylinder(root,.24,.48,5,bark,[x,2.5,z],7);
    const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1,1),leaves);
    crown.position.set(x,6,z);crown.scale.set(4+i%3,3.3,4.4);crown.castShadow=true;root.add(crown);
  }
  for(let i=0;i<7;i++){
    const mound=new THREE.Mesh(new THREE.SphereGeometry(1,24,10),material(i%2?0x858463:0x7b805c));
    mound.position.set((i-3)*160,-12,-300-(i%2)*80);mound.scale.set(130,32+i%3*9,75);root.add(mound);
  }
  const bulb=new THREE.MeshStandardMaterial({color:0xffeed6,emissive:0xffda9e,emissiveIntensity:1.5});
  for(const x of [-71,-25,25,71])for(const z of [-51,51]){
    cylinder(root,.12,.2,12,steel,[x,6,z],8);box(root,[2.5,.18,.35],[x,11.8,z],steel);
    for(const dx of [-.8,0,.8])box(root,[.6,.45,.2],[x+dx,11.6,z],bulb);
  }
  root.updateMatrixWorld(true);return root;
}
