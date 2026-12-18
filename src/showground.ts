import * as THREE from 'three';
import { box, cylinder, line } from './geometry.ts';
import { BILLS_TYRE_WALLS, MARSHAL_POSTS } from './venue-layout.ts';

type Finish=THREE.MeshStandardMaterial;

export function buildShowground(root:THREE.Group,board:THREE.Texture,ink:Finish,steel:Finish,coral:Finish,gold:Finish){
  const light=(color:number,intensity=1.2)=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity});
  const amber=light(0xff930d),pink=light(0xff172a),white=light(0xfff2dc,3);
  const feed=new THREE.MeshBasicMaterial({map:board,toneMapped:false});
  function beam(parent:THREE.Group,a:number[],b:number[],radius=.065,mat=steel){
    return line(parent,new THREE.Vector3().fromArray(a),new THREE.Vector3().fromArray(b),radius,mat);
  }
  function frame(parent:THREE.Group,x:number,y:number,h:number){
    for(const dx of [-.48,.48])for(const z of [-.48,.48])
      cylinder(parent,.075,.075,h,steel,[x+dx,y+h/2,z],6);
    for(let i=0;i<Math.floor(h/1.35);i++){
      const a=y+i*1.35,d=i%2?.48:-.48;
      for(const side of [-.48,.48])beam(parent,[x+d,a,side],[x-d,a+1.35,side],.05);
    }
    box(parent,[.13,h,.13],[x,y+h/2,.56],amber);
  }
  // Opposite ends carry a second pair of screens for the chase camera.
  for(const side of [-1,1])for(const end of [false,true]){
    const stage=new THREE.Group();root.add(stage);
    stage.name='Broadcast / '+(end?'east-west':'north-south');
    stage.position.set(end?side*88:0,0,end?0:side*70);
    stage.rotation.y=end?-side*Math.PI/2:side>0?Math.PI:0;
    const w=end?28:35,h=w*3/8,base=end?9:10;
    for(const s of [-1,1]){
      const x=s*(w/2+1.28);
      frame(stage,x,0,base+h+1.5);
      for(let k=0;k<6;k++){
        const speaker=box(stage,[1.85,1.02,1.14],[x,base+2.6+k*1.13,1.23],ink);
        speaker.rotation.x=.27-.047*k;
      }
      box(stage,[1.4,h+1,.8],[s*(w/2+3),base+h/2,0],coral);
      for(let k=0;k<7;k++)box(stage,[1.45,.3,.12],[s*(w/2+3),base+k*.65,.42],amber).rotation.z=s*.34;
    }
    box(stage,[w+.9,h+.9,1.2],[0,base+h/2,0],ink);
    for(const y of [base-.25,base+h+.25])box(stage,[w+.6,.16,.1],[0,y,.64],pink);
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(w,h),feed);
    screen.position.set(0,base+h/2,.63);screen.name='Live / crowd score';stage.add(screen);
  }
  for(const x of [-68,-23,23,68])for(const side of [-1,1]){
    const mast=new THREE.Group();mast.position.set(x,0,side*53);mast.lookAt(0,0,0);root.add(mast);
    frame(mast,0,0,18);
    const head=new THREE.Group();mast.add(head);head.position.y=18;head.rotation.x=.37;
    box(head,[6,3,.62],[0,0,0],ink);
    for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++){
      box(head,[.66,.68,.24],[i*.81,j*.91,.38],white).castShadow=false;
    }
    for(const dx of [-1,1])beam(mast,[0,15,0],[dx*2.75,18,0],.12);
  }

  // Fluorescent sleeves and numbered refuges keep the racing line legible at speed.
  for(const wall of BILLS_TYRE_WALLS){
    const trim=new THREE.Group();root.add(trim);
    trim.position.set(wall.x,0,wall.z);trim.rotation.y=wall.yaw;
    for(const s of [-1,1]){
      box(trim,[.08,.34,wall.halfLength*2-.6],[s*.591,.58,0],ink);
      for(const end of [-1,1])for(let i=0;i<3;i++){
        const band=box(trim,[.09,.36,.38],[s*.6,.58,end*(wall.halfLength-.8-i*.65)],i===0?gold:coral);
        band.rotation.x=.35*end;
      }
    }
  }
  for(const post of MARSHAL_POSTS){
    const x=post.x+.62*Math.sign(post.x);
    for(const dz of [-2.46,2.46]){
      cylinder(root,.048,.062,2.1,steel,[x,1.05,post.z+dz],8);
      cylinder(root,.088,.088,.35,amber,[x,2.12,post.z+dz],8);
    }
    box(root,[.53,.57,1],[x-1.24*Math.sign(x),.285,post.z+1.2],ink);
    cylinder(root,.136,.14,.68,coral,[x-1.24*Math.sign(x),.34,post.z-1.15],12);
  }
  for(const side of [-1,1])for(const x of [-43,43]){
    const stand=new THREE.Group();root.add(stand);
    stand.position.set(x,0,side*54);stand.rotation.y=side>0?0:Math.PI;
    for(const px of [-17,-8.5,0,8.5,17]){
      beam(stand,[px,0,7.6],[px,10,9],.21,coral);
      beam(stand,[px,5,8.2],[px,8,-2.3],.15);
      beam(stand,[px,10,9],[px,8,-2.3],.115);
      beam(stand,[px,10,9],[px,7,8.5],.14,steel);
    }
    box(stand,[36,.3,13],[0,7.48,3.7],ink).rotation.x=.089;
    box(stand,[36,.18,.19],[0,8,-2.78],pink);
    box(stand,[35,.11,.1],[0,6.41,-2.75],amber);
    for(const col of [-14,-7,0,7,14])box(stand,[4,.08,.19],[col,7.55,.32],white);
    for(let row=0;row<6;row++){
      box(stand,[34,.38,.17],[0,.12+row*.45,row*1.4-.52],ink);
      for(const px of [-8.5,8.5])box(stand,[1,.08,1.25],[px,.5+row*.45,row*1.4],gold);
    }
    // Raised members' suites behind the raked seating.
    box(stand,[34,6,3],[0,3,10.2],ink);
    for(let k=-7;k<=7;k++){
      box(stand,[2.15,2.1,.13],[k*2.23,4.8,8.65],steel);
      box(stand,[2.15,.08,.13],[k*2.23,5.92,8.6],amber);
    }
  }

  // Tensioned racing pennants line the exposed ends of the venue.
  for(const side of [-1,1])for(const z of [-32,-27,-22,-17,-12,12,17,22,27,32]){
    const pole=new THREE.Group();root.add(pole);pole.position.set(side*78,0,z);pole.rotation.y=-side*Math.PI/2;
    cylinder(pole,.044,.078,8,steel,[0,4,0],7);
    box(pole,[1.55,4.8,.06],[.8,5.57,0],Math.abs(z)%2?ink:coral);
    for(let i=0;i<3;i++)box(pole,[1.36,.25,.09],[.78,6.52-i*.52,0],gold).rotation.z=.32;
  }
  // Sponsor portals on both short sides. Keep all truss supports outside the track.
  for(const side of [-1,1]){
    const portal=new THREE.Group();root.add(portal);portal.position.set(side*79,0,0);
    portal.rotation.y=-side*Math.PI/2;
    for(const s of [-1,1]){
      beam(portal,[s*10,0,0],[s*7,8,0],.55,coral);
      beam(portal,[s*9.65,0,.5],[s*6.65,8,.5],.095,pink);
    }
    box(portal,[15,.64,1.5],[0,8,0],ink);
    box(portal,[14,.14,.18],[0,7.77,.82],amber);
  }
}

// The outer hospitality decks wrap the short ends, lit from the fascia.
export function hospitality(root:THREE.Group,ink:Finish,glass:Finish,gold:Finish,coral:Finish){
  for(const side of [-1,1])for(const z of [-26,26]){
    const club=new THREE.Group();root.add(club);
    club.position.set(side*87,0,z);club.rotation.y=-side*Math.PI/2;
    box(club,[25,6,8],[0,3,0],ink);
    for(let i=-5;i<=5;i++){
      box(club,[2.14,2.35,.15],[i*2.22,4.52,4],glass);
      box(club,[2.14,1.93,.15],[i*2.22,1.68,4],glass);
      box(club,[.084,3,.084],[i*2.22,4.4,6.3],gold);
    }
    for(const y of [3,6]){
      box(club,[26,.26,11],[0,y,1.5],ink);
      box(club,[26,.12,.09],[0,y,7.04],y===3?coral:gold);
    }
    box(club,[25,.07,.07],[0,4.04,6.33],gold);
    for(let i=-3;i<=3;i++){
      const roof=new THREE.Mesh(new THREE.ConeGeometry(2.54,1.59,4),i%2?coral:ink);
      roof.position.set(i*3.6,6.91,4);roof.rotation.y=Math.PI/4;club.add(roof);
      cylinder(club,.04,.04,1.4,gold,[i*3.6,7.45,4],6);
    }
  }
}

/** Distant fans fill gaps between the fully rigged spectators. One draw per body part. */
export function gallery(root:THREE.Group){
  const seats:THREE.Vector3[]=[];
  for(const side of [-1,1])for(const x of [-43,43])for(let row=0;row<6;row++){
    for(let col=1;col<40;col++){
      const dx=(col-20)*.8;
      const offset=dx-(row%2?.44:-.44)-1.6;
      const distanceToActor=Math.abs(offset-3.2*Math.round(offset/3.2));
      if(Math.abs(Math.abs(dx)-8.5)<.72 || distanceToActor<.52)continue;
      seats.push(new THREE.Vector3(x+dx,.47+row*.45,side*(54+row*1.4)));
    }
  }
  const palette=[0xef512f,0x1e2034,0xffcc53,0xe7d4aa,0x526aa7,0x15151e,0xa53121,0xd5dee6];
  const skin=[0x4a291d,0x874737,0xab6446,0xe4a47b];
  const cloth=new THREE.MeshStandardMaterial({roughness:.92});
  const dummy=new THREE.Object3D();
  for(const part of ['head','shirt','jeans','arm']){
    const geo=part==='head'?new THREE.IcosahedronGeometry(.14,0):
      new THREE.CylinderGeometry(part==='arm'?.061:.235,part==='arm'?.064:.17,part==='arm'?.64:part==='shirt'?.65:.9,6);
    const fans=new THREE.InstancedMesh(geo,cloth,seats.length);
    seats.forEach((seat,i)=>{
      const h=.92+.15*Math.abs(Math.sin(i*53));
      const raised=i%5===0||i%11===0;
      dummy.position.copy(seat);
      dummy.position.y+=h*(part==='head'?1.64:part==='arm'?(raised?1.64:1.15):part==='shirt'?1.18:.45);
      if(part==='arm')dummy.position.x+=(i%2?1:-1)*.28;
      dummy.rotation.z=part==='arm'?(i%2?1:-1)*(raised?-.4:.21):0;
      dummy.scale.set(1,h,.78);dummy.updateMatrix();
      fans.setMatrixAt(i,dummy.matrix);
      const index=Math.floor(Math.abs(Math.sin(53*i))*937);
      fans.setColorAt(i,new THREE.Color(part==='shirt'?palette[index%8]:part==='jeans'?0x242433:skin[index%4]));
    });
    fans.name='Grandstand / '+part;fans.receiveShadow=true;root.add(fans);
  }
}
