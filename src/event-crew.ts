import * as THREE from 'three';
import { CharacterRig } from './character-rig.ts';
import { box, cylinder, material } from './geometry.ts';
import { MARSHAL_POSTS } from './venue-layout.ts';
import type { CarState } from './physics.ts';

type Motion = Pick<CarState,'x'|'z'|'vx'|'vz'>;

/** Look ahead along the car's line, then stay low until it has cleared the post. */
export function coverLevel(x:number,z:number,car:Motion) {
  const dx=x-car.x,dz=z-car.z;
  const t=THREE.MathUtils.clamp((dx*car.vx+dz*car.vz)/(1+car.vx**2+car.vz**2),0,.65);
  return 1-THREE.MathUtils.smoothstep(Math.hypot(dx-t*car.vx,dz-t*car.vz),5,12);
}

/** The working lane is the single tyre-width gap between the two stacks. */
export class EventCrew {
  readonly root=new THREE.Group();
  private time=0;
  private debt=0;
  private workers: ReturnType<typeof worker>[]=[];
  constructor(model:THREE.Object3D){
    this.root.name='Infield / media and flag marshals';
    MARSHAL_POSTS.forEach((post,i)=>{
      const person=worker(model,i%2===0);
      this.workers.push(person);
      this.root.add(person.rig.root);
      person.rig.root.position.set(post.x-.62*Math.sign(post.x),0,post.z);
    });
    this.reset();
  }
  reset(){
    this.time=this.debt=0;
    this.workers.forEach(w=>{w.duck=0;w.yaw=0;});
    this.pose({x:0,z:0,vx:0,vz:0},0);
  }
  update(dt:number,car:Motion){
    this.debt+=dt;
    if(this.debt<1/24)return;
    this.time+=this.debt;
    this.pose(car,this.debt);
    this.debt=0;
  }
  private pose(car:Motion,dt:number){
    this.workers.forEach((w,i)=>{
      const {rig,media,prop,vest,helmet}=w;
      const {x,z}=rig.root.position;
      const phase=this.time*2+i*1.7;
      const target=coverLevel(x,z,car);
      w.duck=THREE.MathUtils.damp(w.duck,target,target>w.duck?12:3,dt);
      const d=w.duck, face=-Math.sign(x)*Math.PI/2;
      const bearing=Math.atan2(car.x-x,car.z-z)-face;
      const turn=Math.atan2(Math.sin(bearing),Math.cos(bearing));
      w.yaw=THREE.MathUtils.damp(w.yaw,THREE.MathUtils.clamp(turn,-1.2,1.2),8,dt);
      rig.root.rotation.y=face+w.yaw;
      rig.spectator(0);
      const hip=rig.position('Pelvis').y-.54*d+.008*Math.sin(phase);
      rig.moveHips([0,hip,-.13*d]);
      rig.aim('Spine','Spine1',[0,hip+.4,.17*d]);
      for(const side of ['L','R']){
        const sign=side==='L'?1:-1;
        rig.limb(side+'Thigh',side+'Calf',side+'Foot',[sign*.16,.10,sign*.07],[sign*.22,.42,.6]);
        const foot=rig.position(side+'Foot');
        rig.aim(side+'Foot',side+'Toe0',[foot.x,foot.y-.09,foot.z+.16]);
      }
      const head=rig.position('Head');
      helmet.position.copy(head);helmet.position.y+=.14;
      vest.position.set(0,hip+.285,.012);
      vest.rotation.x=.56*d;
      prop.position.set(media?0:.38,media?head.y-.025:hip+.49+(.23+.18*Math.sin(phase))*(1-d),media?.37:.31);
      prop.rotation.z=media?0:-.55+.35*Math.cos(phase);
      for(const side of ['L','R']){
        const sign=side==='L'?1:-1;
        const hand: [number,number,number]=media?[sign*.105,prop.position.y-.09,.32]:
          sign>0?[prop.position.x,prop.position.y,prop.position.z]:[-.19,hip+.31,.21];
        rig.limb(side+'UpperArm',side+'Forearm',side+'Hand',hand,[sign*.43,hip+.14,.08]);
      }
    });
  }
}

function worker(model:THREE.Object3D,media:boolean){
  const rig=new CharacterRig(model),ink=material(0x10131f),hiVis=material(media?0xff6624:0xdcff28);
  const vest=new THREE.Group(),prop=new THREE.Group();
  rig.root.add(vest,prop);
  cylinder(vest,.257,.207,.47,hiVis,[0,0,0],12).scale.z=.65;
  for(const y of [-.13,.05])cylinder(vest,.247+y*.105,.244+y*.105,.046,material(0xfafee7),[0,y,0],12).scale.z=.66;
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.145,12,8,0,Math.PI*2,0,1.7),hiVis);
  helmet.name='Crew helmet';
  helmet.scale.set(.92,.83,1.17);rig.root.add(helmet);
  box(helmet,[.23,.018,.17],[0,0,.107],hiVis);
  if(media){
    box(prop,[.25,.19,.26],[0,0,0],ink);
    cylinder(prop,.078,.083,.18,ink,[0,0,.2],12).rotation.x=Math.PI/2;
    box(prop,[.035,.022,.01],[.09,.061,.134],material(0xff2534));
  }else{
    cylinder(prop,.014,.014,.78,ink,[0,.23,0],6);
    box(prop,[.41,.28,.018],[.21,.475,0],material(0xffc20c));
  }
  return {rig,prop,vest,helmet,media,duck:0,yaw:0};
}
