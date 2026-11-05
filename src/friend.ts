import * as THREE from 'three';
import { DriverRig } from './driver.ts';
import { CharacterRig } from './character-rig.ts';
import { createCar, type CarState } from './physics.ts';
import { FRIEND, type FriendState } from './friend-challenge.ts';
import { poseCrewSpecial, piratesRoute } from './crew-special-motion.ts';
import { CREW_SPECIALS } from './crew-special.ts';
import { poseGround, poseStepDown, ease } from './ground-motion.ts';
import { fitRoofRecliner } from './crew-roof-support.ts';

type JointPose = { position: THREE.Vector3; quaternion: THREE.Quaternion };
const smooth = (t: number, a: number, b: number) => ease((t-a)/(b-a));
const up = new THREE.Vector3(0,1,0);

/** One visible performer. Contact poses use the car frame; feet on asphalt use
 * world-space translation and heading, independent of body roll and car yaw. */
export class FriendRig {
  readonly root = new THREE.Group();
  readonly performer: DriverRig;
  readonly rings = new THREE.Group();
  private dancer: CharacterRig;
  private mixer: THREE.AnimationMixer;
  private action: THREE.AnimationAction;
  private joints: THREE.Bone[] = [];
  private danceJoints: THREE.Bone[] = [];
  private waiting: JointPose[] = [];
  private pickup: JointPose[] = [];
  private pickupRotation = new THREE.Quaternion();
  private idle = createCar().perch;
  private previousPhase: FriendState['phase'] = 'seated';
  private clock = 0;
  private waitClock = 0;
  private socket?: THREE.Object3D;
  private reclinerLift = 0;
  private roofFits = new WeakMap<THREE.Object3D,number>();
  private runner = new THREE.Vector3();
  private runnerYaw = 0;
  private runnerDistance = 0;
  private runnerSpeed = 0;
  private runnerTime = -1;
  private runnerShow = -1;

  constructor(model: THREE.Object3D, danceModel=model) {
    this.root.name='Crew friend';
    this.performer=new DriverRig(model);this.root.add(this.performer.root);
    this.dancer=new CharacterRig(danceModel);
    this.performer.root.traverse(o=>{if(o instanceof THREE.Bone)this.joints.push(o);});
    const byName=new Map<string,THREE.Bone>();
    this.dancer.root.traverse(o=>{if(o instanceof THREE.Bone)byName.set(o.name,o);});
    this.danceJoints=this.joints.map(b=>{
      const donor=byName.get(b.name);
      if(!donor)throw Error(`Crew dance donor is missing ${b.name}`);
      return donor;
    });
    this.mixer=new THREE.AnimationMixer(this.dancer.root);
    const clip=danceModel.animations.find(a=>a.name==='Dance');
    if(!clip)throw Error('Crew asset has no Dance clip');
    this.action=this.mixer.clipAction(clip);this.action.play();
    for(const radius of [FRIEND.minRadius,FRIEND.maxRadius]) {
      const ring=new THREE.Mesh(new THREE.RingGeometry(radius,radius+.06,96),
        new THREE.MeshBasicMaterial({color:0xaace95,transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide}));
      ring.rotation.x=-Math.PI/2;ring.position.y=.025;this.rings.add(ring);
    }
    this.rings.visible=false;
  }
  private snapshot() { return this.joints.map(b=>({position:b.position.clone(),quaternion:b.quaternion.clone()})); }
  private blend(from:JointPose[],weight:number) {
    for(let i=0;i<this.joints.length;i++) {
      const b=this.joints[i];
      b.position.lerpVectors(from[i].position,b.position,weight);
      b.quaternion.slerpQuaternions(from[i].quaternion,b.quaternion.clone(),weight);
    }
    this.performer.root.updateMatrixWorld(true);
  }
  private local() {
    this.root.position.set(0,0,0);this.root.quaternion.identity();this.root.scale.setScalar(1);
    this.root.updateMatrixWorld(true);
  }
  private seated() {
    this.idle.phase='driving';this.idle.pose=0;this.idle.hold=0;
    this.performer.routine=3;this.performer.update(this.idle,true,3);
  }
  private dance(time:number) {
    this.action.time=(2+time)%this.action.getClip().duration;
    this.mixer.update(0);
    for(let i=0;i<this.joints.length;i++) {
      // The refined skin retains this donor's skeleton, bind axes and proportions.
      this.joints[i].position.copy(this.danceJoints[i].position);
      this.joints[i].quaternion.copy(this.danceJoints[i].quaternion);
    }
    this.performer.root.updateMatrixWorld(true);
    const rig=this.performer.rig,hip=rig.position('Pelvis');
    rig.moveHips([0,hip.y,0]);
  }
  private carFrame() {
    this.root.position.copy(this.socket!.getWorldPosition(new THREE.Vector3()));
    this.root.quaternion.copy(this.socket!.getWorldQuaternion(new THREE.Quaternion()));
    const scale=this.socket!.getWorldScale(new THREE.Vector3());
    this.root.scale.set(-scale.x,scale.y,scale.z);this.root.updateMatrixWorld(true);
  }
  attach(socket: THREE.Object3D) {
    this.socket=socket;
    this.local();this.performer.fitTo(socket,-1);
    let lift=this.roofFits.get(socket);
    if(lift===undefined){lift=fitRoofRecliner(this.performer.rig,socket);this.roofFits.set(socket,lift);}
    this.reclinerLift=lift;
    this.runnerTime=-1;
  }
  reset() {
    this.clock=0;this.waitClock=0;this.previousPhase='seated';this.pickup=[];this.waiting=[];
    this.rings.visible=false;this.performer.reset();this.runnerTime=-1;
  }

  /** A speed-limited pursuit in world metres. Car rotation can move the target,
   * but never rotates or translates the runner directly after touchdown. */
  private specialGround(s:CarState) {
    const p=s.special,t=p.elapsed,index=p.index,end=CREW_SPECIALS[index].seconds;
    if(index!==1&&index!==2&&index!==4)return;
    const leave=2,land=3,returnAt=index===4?8.6:end-2.5,attachAt=index===4?9.6:end-1.5;
    const weight=smooth(t,leave,land)*(1-smooth(t,returnAt,attachAt));
    if(weight<=0){this.runnerTime=-1;return;}
    const scale=this.socket!.getWorldScale(new THREE.Vector3());
    const route=index===2?piratesRoute(t):{
      point:new THREE.Vector3(index===4?.1:2.5,0,index===4?3.8:Math.sin((t-3)*1.6)*1.1),yaw:0,
    };
    const goal=this.socket!.localToWorld(route.point.clone().setX(-route.point.x));goal.y=0;
    let speed=0;
    if(this.runnerTime<0||t<this.runnerTime||this.runnerShow!==p.started) {
      // The attachment pose supplies an exact initial world location.
      const hip=this.performer.rig.position('Pelvis');
      this.runner.copy(this.socket!.localToWorld(new THREE.Vector3(-hip.x,0,hip.z)));this.runner.y=0;
      this.runnerYaw=s.yaw-Math.PI/2;this.runnerDistance=0;this.runnerShow=p.started;
      this.runnerTime=Math.max(leave,t-1/120);
    }
    const delta=Math.max(0,t-this.runnerTime);
    if(delta>0) {
      const direction=goal.clone().sub(this.runner),distance=direction.length();
      speed=Math.min(index===4?3.6:7.5,distance*4);
      if(distance>.025) {
        const yaw=Math.atan2(direction.x,direction.z);
        const turn=Math.atan2(Math.sin(yaw-this.runnerYaw),Math.cos(yaw-this.runnerYaw));
        this.runnerYaw+=THREE.MathUtils.clamp(turn,-delta*5,delta*5);
        const travel=Math.min(distance,speed*delta);
        this.runner.addScaledVector(direction,travel/distance);
        this.runnerDistance+=travel/scale.y;
      }
      this.runnerTime=t;
    }
    // Cache velocity with simulation time: moving the car during a zero-time
    // update must not change the grounded runner's limbs either.
    if(delta>0)this.runnerSpeed=Math.min(index===4?3.6:7.5,goal.distanceTo(this.runner)*4);
    speed=this.runnerSpeed;
    const rig=this.performer.rig,hip=rig.position('Pelvis');
    const attachedOrigin=this.socket!.localToWorld(new THREE.Vector3(-hip.x,0,hip.z));
    rig.moveHips([0,hip.y,0]);
    const attached=this.snapshot();
    if(index===4&&t>4&&t<8)this.dance(t-4);
    else poseGround(rig,this.runnerDistance,speed/scale.y,index===2);
    this.blend(attached,weight);
    const rotation=this.socket!.getWorldQuaternion(new THREE.Quaternion());
    rotation.slerp(new THREE.Quaternion().setFromAxisAngle(up,this.runnerYaw),weight);
    this.root.position.copy(attachedOrigin).lerp(this.runner,weight);
    this.root.quaternion.copy(rotation);
    this.root.scale.set(-scale.x,scale.y,scale.z);
    this.root.updateMatrixWorld(true);
  }

  update(s: CarState, dt: number, menu: boolean) {
    if(!this.socket)return;
    const f=s.friend,transfer=f.phase==='exiting'||f.phase==='entering';
    if(f.phase==='fallen' && s.duo.phase==='riding') {this.rings.visible=false;return;}
    if(s.special.active) {
      this.rings.visible=false;this.local();this.seated();
      const seated=this.snapshot(),t=s.special.elapsed,end=CREW_SPECIALS[s.special.index].seconds;
      // Blend back toward a single stable contact pose; changing IK bend planes
      // underneath a quaternion blend can flip limbs during the head-down reveal.
      const returning=s.special.index===4&&t>8.6&&t<9.6;
      poseCrewSpecial(this.performer.rig,s.special.index,returning?9.6:t,this.performer.contacts,this.reclinerLift);
      this.blend(seated,smooth(t,0,1.224)*(1-smooth(t,end-1.224,end)));
      this.specialGround(s);
      if(this.runnerTime<0||![1,2,4].includes(s.special.index))this.carFrame();
      return;
    }
    this.runnerTime=-1;
    if(s.duo.phase!=='riding') {
      this.rings.visible=false;this.local();
      const d=s.duo;
      this.idle.phase=d.phase==='climbing'?'climbing':d.phase==='returning'?'returning':'perched';
      this.idle.pose=d.pose;this.idle.hold=d.elapsed;this.performer.routine=d.routine;
      this.performer.update(this.idle,true,d.routine);this.carFrame();return;
    }
    if(f.phase!==this.previousPhase) {
      if(f.phase==='dancing')this.clock=0;
      if(f.phase==='waiting'){this.waiting=this.snapshot();this.waitClock=0;}
      if(f.phase==='entering'){
        this.pickup=(this.previousPhase==='waiting'||this.previousPhase==='dancing')?this.snapshot():[];
        this.pickupRotation.copy(this.root.quaternion);
      }
    }
    this.previousPhase=f.phase;
    this.rings.visible=!menu&&(f.phase==='dancing'||f.phase==='waiting');
    this.rings.position.set(f.x,0,f.z);
    for(const child of this.rings.children)
      (child as THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>).material.color.setHex(f.outcome==='contact'?0xff9393:0xaace95);

    this.local();
    const rig=this.performer.rig,scale=this.socket.getWorldScale(new THREE.Vector3());
    const origin=this.socket.getWorldPosition(new THREE.Vector3());
    const t=f.phase==='seated'?0:f.phase==='exiting'?f.progress:f.phase==='entering'?1-f.progress:1;
    if((transfer||f.phase==='seated')&&t<=.40) {
      this.idle.phase='perched';this.idle.pose=t/.40;this.idle.hold=0;
      this.performer.routine=3;this.performer.update(this.idle,true);this.carFrame();return;
    }
    const landing=this.socket.localToWorld(new THREE.Vector3(-1.85,0,.08));landing.y=0;
    const destination=new THREE.Vector3(f.x,0,f.z);
    const distance=landing.distanceTo(destination);
    const walkYaw=Math.atan2(destination.x-landing.x,destination.z-landing.z);
    const groundRotation=new THREE.Quaternion().setFromAxisAngle(up,walkYaw);
    if(transfer&&t<.65) {
      const step=(t-.40)/.25;
      this.idle.phase='perched';this.idle.pose=1;this.idle.hold=0;
      this.performer.routine=3;this.performer.update(this.idle,true);
      const door=this.snapshot();
      poseStepDown(rig,step,-origin.y/scale.y,this.performer.contacts);
      this.blend(door,smooth(step,0,.18));
      this.carFrame();return;
    }
    if(transfer) {
      const walk=smooth(t,.65,1);
      const speed=distance/(FRIEND.exitSeconds*.35)*30*((t-.65)/.35)**2*(1-(t-.65)/.35)**2;
      poseGround(rig,walk*distance/scale.y,speed/scale.y);
      const walking=this.snapshot();
      // Finish the last planted step before the pelvis starts walking away.
      poseStepDown(rig,1,-origin.y/scale.y,this.performer.contacts);
      rig.moveHips([0,rig.position('Pelvis').y+origin.y/scale.y,0]);
      // Step-down faces socket +X. Ground root's yaw supplies that turn now.
      rig.turn('Pelvis',[0,1,0],-Math.PI/2);
      const landingPose=this.snapshot();
      for(let i=0;i<this.joints.length;i++){
        this.joints[i].position.copy(walking[i].position);
        this.joints[i].quaternion.copy(walking[i].quaternion);
      }
      this.blend(landingPose,smooth(t,.65,.71));
      this.root.position.copy(landing).lerp(destination,walk);
      // Ground heading is fixed by the path, never live car yaw or suspension.
      this.root.quaternion.copy(groundRotation);
      if(t>.94) {
        const before=this.snapshot();this.dance(0);this.blend(before,smooth(t,.94,1));
      }
    } else {
      if(f.phase==='dancing')this.clock+=dt;
      if(f.phase==='waiting')this.waitClock+=dt;
      this.dance(f.phase==='dancing'?this.clock:0);
      if(f.phase==='waiting'&&this.waiting.length)this.blend(this.waiting,smooth(this.waitClock,0,.5));
      this.root.position.copy(destination);
      this.root.quaternion.setFromAxisAngle(up,f.carYaw-Math.PI/2);
    }
    if(transfer&&t>.88) {
      this.root.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(up,f.carYaw-Math.PI/2),smooth(t,.88,1));
    }
    if(f.phase==='entering'&&this.pickup.length&&f.progress<.12) {
      this.blend(this.pickup,smooth(f.progress,0,.12));
      this.root.quaternion.slerpQuaternions(this.pickupRotation,this.root.quaternion.clone(),smooth(f.progress,0,.12));
    }
    this.root.scale.set(-scale.x,scale.y,scale.z);this.root.updateMatrixWorld(true);
  }
}
