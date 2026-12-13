import * as THREE from 'three';
import { DriverRig } from './driver.ts';
import { CharacterRig } from './character-rig.ts';
import { createCar, type CarState } from './physics.ts';
import { FRIEND, type FriendState } from './friend-challenge.ts';
import { poseCrewSpecial } from './crew-special-motion.ts';
import { CREW_SPECIALS, BONNET_HOLD } from './crew-special.ts';
import { MOUNT_SECONDS, bonnetSupport, poseBonnetMount, type Point } from './bonnet-mount.ts';
import { poseGround, poseStepDown, ease } from './ground-motion.ts';
import { gaitCycle } from './gait.ts';
import { groundedShow, runnerWindow, FINALE_DANCE } from './friend-runner.ts';
import { fitRoofRecliner } from './crew-roof-support.ts';

type JointPose = { position: THREE.Vector3; quaternion: THREE.Quaternion };
const smooth = (t: number, a: number, b: number) => ease((t-a)/(b-a));
const up = new THREE.Vector3(0,1,0);
// Front pickup: seconds to climb from the bumper onto the bonnet, and the
// bonnet-route pose (a crouch on the wing) where the window climb begins.
const BONNET_MOUNT=MOUNT_SECONDS,BONNET_CROUCH=.84;
// The route swings each leg over the front wing between these poses; spend
// SWING_PACE times as long there so the shoe and knee move at a human speed.
const SWING=[.36,.78] as const,SWING_PACE=2.8;
/** Bonnet-route pose for 0–1 progress back from the wing crouch to the seat. */
function routePose(r:number) {
  const top=BONNET_CROUCH-SWING[1],band=(SWING[1]-SWING[0])*SWING_PACE,rest=SWING[0];
  let time=r*(top+band+rest);
  if(time<top)return BONNET_CROUCH-time;
  time-=top;
  if(time<band)return SWING[1]-time/SWING_PACE;
  return Math.max(0,SWING[0]-(time-band));
}

// Transfer timeline in seconds: climb out, step off the sill, then walk at a
// natural pace. Entering plays the same timeline in reverse.
const CLIMB_SECONDS=2,STEP_SECONDS=1.25,WALK_ACCEL=2;
const WALK_SECONDS=FRIEND.exitSeconds-CLIMB_SECONDS-STEP_SECONDS;
/** Maps transfer progress onto the pose timeline: climb .00–.40, step .40–.65, walk .65–1. */
function transferPhase(progress:number) {
  const e=THREE.MathUtils.clamp(progress,0,1)*FRIEND.exitSeconds;
  if(e<CLIMB_SECONDS)return e/CLIMB_SECONDS*.40;
  if(e<CLIMB_SECONDS+STEP_SECONDS)return .40+(e-CLIMB_SECONDS)/STEP_SECONDS*.25;
  return .65+(e-CLIMB_SECONDS-STEP_SECONDS)/WALK_SECONDS*.35;
}
/** Accelerate, cruise and decelerate over a fixed time: walking pace, never a sprint. */
function walkProfile(time:number,duration:number,distance:number) {
  time=THREE.MathUtils.clamp(time,0,duration);
  let accel=WALK_ACCEL,cruise:number;
  const disc=duration*duration-4*distance/accel;
  if(disc>=0)cruise=(duration-Math.sqrt(disc))*accel/2;
  else {accel=4*distance/(duration*duration);cruise=accel*duration/2;}
  const ramp=cruise/accel;
  if(time<ramp)return {travel:.5*accel*time*time,speed:accel*time};
  if(time>duration-ramp){const r=duration-time;return {travel:distance-.5*accel*r*r,speed:accel*r};}
  return {travel:.5*accel*ramp*ramp+cruise*(time-ramp),speed:cruise};
}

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
  private runnerTime = -1;
  // Where they stepped off a grounded show, so a moving car doesn't carry them.
  private release = { show: -1, origin: new THREE.Vector3(), rotation: new THREE.Quaternion() };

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
    this.rings.visible=false;this.performer.reset();this.runnerTime=-1;this.release.show=-1;
  }

  /** The simulation owns the runner's world position, heading, speed and gait
   * phase (friend-runner.ts) so the car can collide with them. Car rotation
   * never rotates or translates the runner after touchdown. */
  private specialGround(s:CarState) {
    const p=s.special,t=p.elapsed,index=p.index,foot=p.foot;
    if(!groundedShow(index))return;
    const {leave,land,returnAt,attachAt}=runnerWindow(index);
    const weight=smooth(t,leave,land)*(1-smooth(t,returnAt,attachAt));
    if(weight<=0){this.runnerTime=-1;return;}
    this.runnerTime=t;
    const scale=this.socket!.getWorldScale(new THREE.Vector3());
    this.runner.set(foot.x,0,foot.z);
    const speed=foot.speed/scale.y;
    const rig=this.performer.rig,hip=rig.position('Pelvis');
    const attachedOrigin=this.socket!.localToWorld(new THREE.Vector3(-hip.x,0,hip.z));
    const rotation=this.socket!.getWorldQuaternion(new THREE.Quaternion());
    // Stepping off a moving car: blend from where they let go, not from a door
    // that keeps driving away. Boarding blends to the live door again.
    if(t<returnAt) {
      if(this.release.show!==p.started)
        Object.assign(this.release,{show:p.started,origin:attachedOrigin.clone(),rotation:rotation.clone()});
      attachedOrigin.copy(this.release.origin);rotation.copy(this.release.rotation);
    }
    rig.moveHips([0,hip.y,0]);
    const attached=this.snapshot();
    // Release the rail into a quiet landing stance before starting the arm swing.
    // A moving shoulder can cross the grip's shortest-arc branch mid-blend.
    const gait=smooth(t,2.7,3);
    poseGround(rig,foot.phase,speed*gait);
    if(index===2) {
      // Unfold the crossed-arm flourish before reaching for the door.
      const open=this.snapshot();
      poseGround(rig,foot.phase,speed*gait,true);
      this.blend(open,smooth(t,3,3.5)*(1-smooth(t,returnAt-.5,returnAt)));
    }
    if(index===4) {
      // Dance on the spot in front of the car once there, until the smoke covers
      // it. Never while still walking, which slid a dancing body over the ground.
      const dancing=smooth(t,FINALE_DANCE.from,FINALE_DANCE.from+.35)
        *(1-smooth(t,FINALE_DANCE.to-.3,FINALE_DANCE.to))*(1-Math.min(1,foot.speed/.6));
      if(dancing>0){const walking=this.snapshot();this.dance(t-FINALE_DANCE.from);this.blend(walking,dancing);}
    }
    // Left behind by a car out of walking range: dance on the spot for the crowd.
    const groove=foot.groove*(1-Math.min(1,foot.speed/.6));
    if(groove>0){const walking=this.snapshot();this.dance(s.time);this.blend(walking,groove);}
    this.blend(attached,weight);
    rotation.slerp(new THREE.Quaternion().setFromAxisAngle(up,foot.yaw),weight);
    this.root.position.copy(attachedOrigin).lerp(this.runner,weight);
    this.root.quaternion.copy(rotation);
    this.root.scale.set(-scale.x,scale.y,scale.z);
    this.root.updateMatrixWorld(true);
  }

  /** Front pickup: step up from the ground onto the bonnet, then run the bonnet
   * route in reverse, back through the passenger window and into the seat. */
  private bonnetClimb(s:CarState,seated:JointPose[]) {
    const p=s.special,t=p.elapsed,foot=p.foot,end=CREW_SPECIALS[p.index].seconds;
    const {returnAt}=runnerWindow(p.index),rig=this.performer.rig;
    // Climb time runs on while the show holds at the climb-in, then with the show.
    const u=foot.climb+Math.max(0,t-returnAt),routeEnd=BONNET_HOLD+end-returnAt-.3;
    this.runnerTime=t;
    this.idle.phase='perched';this.idle.hold=0;this.performer.routine=4;
    this.idle.pose=routePose(THREE.MathUtils.clamp((u-BONNET_MOUNT)/(routeEnd-BONNET_MOUNT),0,1));
    this.performer.update(this.idle,true,4);
    if(u>=BONNET_MOUNT){this.blend(seated,1-smooth(t,end-.3,end));this.carFrame();return;}
    const route=this.snapshot(),at=(n:string)=>rig.position(n).toArray() as Point;
    const target={hips:at('Pelvis'),lf:at('LFoot'),rf:at('RFoot'),lh:at('LHand'),rh:at('RHand')};
    // Where they stood at the bumper and which way they faced, in the car frame.
    this.carFrame();
    const here=this.root.worldToLocal(new THREE.Vector3(foot.x,0,foot.z));
    const ahead=this.root.worldToLocal(new THREE.Vector3(foot.x+Math.sin(foot.yaw),0,foot.z+Math.cos(foot.yaw))).sub(here);
    const yaw=Math.atan2(ahead.x,ahead.z);
    // Pose in the unmirrored local frame like every other path: the car frame's
    // mirror flips the cross products the IK, torso and foot-roll solvers rely on.
    this.local();
    const standing=(pose:()=>void)=>{
      pose();const hip=rig.position('Pelvis');
      rig.moveHips([here.x,hip.y+here.y,here.z]);rig.turn('Pelvis',[0,1,0],yaw);rig.finishPose();
    };
    // Start exactly as they stood on the ground, then climb.
    standing(()=>poseGround(rig,foot.phase,0));
    const ground=this.snapshot();
    poseBonnetMount(rig,u,bonnetSupport(this.socket!),{x:here.x,y:here.y,z:here.z},yaw,target);
    this.blend(ground,smooth(u,0,.3));
    if(foot.groove>0){const climbing=this.snapshot();standing(()=>this.dance(s.time));this.blend(climbing,foot.groove);}
    // Settle into the route's own crouch so the window climb starts seamlessly.
    this.blend(route,1-smooth(u,BONNET_MOUNT-.3,BONNET_MOUNT));
    this.carFrame();
  }

  update(s: CarState, dt: number, menu: boolean) {
    if(!this.socket)return;
    const f=s.friend,transfer=f.phase==='exiting'||f.phase==='entering';
    if(f.phase==='fallen' && s.duo.phase==='riding') {this.rings.visible=false;return;}
    if(s.special.active) {
      this.rings.visible=false;this.local();this.seated();
      const seated=this.snapshot(),t=s.special.elapsed,end=CREW_SPECIALS[s.special.index].seconds;
      // Blend ground motion against a fixed attachment pose. Moving the car-space
      // IK target during this blend can cross the quaternion's 180-degree branch
      // and snap a shoulder even though each source pose is continuous.
      const grounded=groundedShow(s.special.index);
      const {returnAt,attachAt}=runnerWindow(s.special.index);
      const contactTime=grounded&&t>2&&t<3?2
        : grounded&&t>returnAt&&t<attachAt?attachAt:t;
      poseCrewSpecial(this.performer.rig,s.special.index,contactTime,this.performer.contacts,this.reclinerLift);
      // Match the seat during the first grip key only. Blending the entire
      // window climb against sitting sweeps the forearms through each other.
      this.blend(seated,smooth(t,0,.153)*(1-smooth(t,end-.153,end)));
      if(grounded&&s.special.foot.bonnet&&t>returnAt){this.bonnetClimb(s,seated);return;}
      this.specialGround(s);
      if(this.runnerTime<0||!grounded)this.carFrame();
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
    const entering=f.phase==='entering';
    const t=f.phase==='seated'?0:transfer?transferPhase(entering?1-f.progress:f.progress):1;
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
      const {travel,speed}=walkProfile((t-.65)/.35*WALK_SECONDS,WALK_SECONDS,distance);
      // Gait phase always advances with time, so entering walks forwards to the car.
      const covered=entering?distance-travel:travel;
      poseGround(rig,covered/scale.y/gaitCycle(speed/scale.y),speed/scale.y);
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
      this.root.position.copy(landing).lerp(destination,distance>0?travel/distance:1);
      // Ground heading is fixed by the path, never live car yaw or suspension.
      this.root.quaternion.copy(groundRotation);
      // Walk back facing the car, turning round at the door to climb in.
      if(entering)this.root.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(up,walkYaw+Math.PI),smooth(t,.65,.75));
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
    if(entering&&this.pickup.length&&f.progress<.12) {
      this.blend(this.pickup,smooth(f.progress,0,.12));
      this.root.quaternion.slerpQuaternions(this.pickupRotation,this.root.quaternion.clone(),smooth(f.progress,0,.12));
    }
    this.root.scale.set(-scale.x,scale.y,scale.z);this.root.updateMatrixWorld(true);
  }
}
