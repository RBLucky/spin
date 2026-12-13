import * as THREE from 'three';
import type { PerchState } from './physics.ts';
import { CharacterRig } from './character-rig.ts';
import { doorContacts, doorSupportHips, doorSupportLean, fitPerformerContacts, type DoorContacts } from './performer-contacts.ts';

type Point = [number, number, number];
type Pose = { at: number; hips: Point; lean: Point; left: Point; right: Point; lf: Point; rf: Point };
import { PERCH_ROUTINES } from './routines.ts';
export { PERCH_ROUTINES } from './routines.ts';
const mix = (a: Point, b: Point, t: number): Point => a.map((v, i) => v + (b[i] - v) * t) as Point;
// Socket-local coordinates. The sill is y=1.156, roof y=1.66, open side x≈.82.
// Tuck the head through first, then raise the pelvis onto the sill; legs stay inside.
export const EXIT_POSES: Pose[] = [
  { at: 0, hips: [.43,.72,.12], lean: [0,.4,-.045], left: [.58,1,.63], right: [.28,1,.63], lf: [.56,.29,.70], rf: [.30,.29,.70] },
  { at: .09, hips: [.43,.76,.11], lean: [.02,.40,0], left: [.60,1.32,.26], right: [.40,1.32,.36], lf: [.56,.32,.68], rf: [.30,.32,.68] },
  { at: .18, hips: [.44,.82,.10], lean: [.18,.32,.025], left: [.83,1.24,-.18], right: [.83,1.24,.36], lf: [.56,.36,.66], rf: [.30,.34,.66] },
  { at: .43, hips: [.52,1.12,.08], lean: [.38,.25,.025], left: [1.05,1.25,-.20], right: [1.05,1.25,.36], lf: [.56,.55,.55], rf: [.34,.49,.58] },
  { at: .72, hips: [.88,1.32,.06], lean: [.36,.30,.03], left: [1.06,1.28,-.20], right: [.98,1.28,.37], lf: [.56,.97,.36], rf: [.36,.94,.42] },
  { at: 1, hips: [.92,1.33,.05], lean: [.15,.44,0], left: [1.35,2.12,-.22], right: [.92,1.29,.36], lf: [.58,1.00,.36], rf: [.38,.98,.42] },
];

// Both new routes clear the sill before swinging the legs outside. Bonnet travel
// stays outboard of the A-pillar, then steps inward over the front wing.
const DOOR_POSES: Pose[] = [
  {at:0,hips:[.43,.72,.12],lean:[0,.4,-.045],left:[.58,1,.63],right:[.28,1,.63],lf:[.56,.29,.70],rf:[.30,.29,.70]},
  {at:.10,hips:[.44,.80,.10],lean:[.12,.38,0],left:[.78,1.26,.36],right:[.52,1.26,.05],lf:[.56,.36,.66],rf:[.32,.34,.60]},
  {at:.24,hips:[.54,1.12,.08],lean:[.32,.28,0],left:[1.02,1.28,.36],right:[.95,1.28,-.18],lf:[.56,.62,.52],rf:[.36,.56,.44]},
  {at:.40,hips:[1.02,1.38,-.02],lean:[.32,.24,0],left:[1.06,1.29,.24],right:[1.02,1.29,-.20],lf:[.60,1.24,-.10],rf:[.42,1.12,-.20]},
  // Carry the leading knee above the rail before lowering it outside the door.
  {at:.56,hips:[1.42,1.50,.08],lean:[-.30,.25,0],left:[1.06,1.29,.24],right:[1.06,1.29,-.20],lf:[1.62,1.32,.38],rf:[.72,1.30,-.14]},
  {at:.72,hips:[1.64,1.40,.08],lean:[-.40,.22,0],left:[1.06,1.29,.24],right:[1.06,1.29,-.20],lf:[1.62,.78,.38],rf:[1.62,1.24,-.14]},
  // Only after the trailing ankle clears, lower weight onto the outside door ledge.
  {at:.86,hips:[1.42,1.08,.08],lean:[-.25,.40,0],left:[1.06,1.29,.36],right:[1.06,1.29,-.20],lf:[1.04,.43,.38],rf:[1.42,.66,-.14]},
  {at:1,hips:[1.20,.84,.08],lean:[-.28,.40,0],left:[1.06,1.29,.36],right:[1.06,1.29,-.20],lf:[1.04,.43,.38],rf:[1.06,.43,-.14]},
];
const BONNET_POSES: Pose[] = [
  {at:0,hips:[.43,.72,.12],lean:[0,.4,-.045],left:[.58,1,.63],right:[.28,1,.63],lf:[.56,.29,.70],rf:[.30,.29,.70]},
  {at:.10,hips:[.44,.80,.11],lean:[.12,.38,.02],left:[.82,1.26,.22],right:[.42,1.28,.38],lf:[.56,.36,.68],rf:[.30,.34,.68]},
  {at:.22,hips:[.54,1.12,.10],lean:[.34,.26,.04],left:[1.05,1.26,.12],right:[.68,1.28,.40],lf:[.56,.60,.56],rf:[.34,.52,.58]},
  {at:.36,hips:[1.18,1.43,-.02],lean:[.18,.26,0],left:[1.06,1.29,.24],right:[1.02,1.29,-.20],lf:[.60,1.24,-.10],rf:[.42,1.16,-.20]},
  // Clear the opening laterally before advancing either shoe toward the mirror.
  {at:.43,hips:[1.42,1.56,.02],lean:[-.10,.30,.04],left:[1.12,1.40,.16],right:[.90,1.62,-.20],lf:[1.38,1.40,.05],rf:[.85,1.36,-.15]},
  {at:.50,hips:[1.50,1.60,.52],lean:[-.12,.30,.10],left:[1.48,1.58,.80],right:[.80,1.82,.30],lf:[1.55,1.40,.80],rf:[1.25,1.36,.02]},
  // Stay outside the mirror, then carry the trailing shoe above the front wing.
  {at:.62,hips:[1.18,1.64,1.35],lean:[-.06,.28,.24],left:[1.10,1.38,1.55],right:[.72,1.56,1.25],lf:[1.0,1.43,1.43],rf:[1.35,1.40,.85]},
  {at:.73,hips:[.82,1.62,1.48],lean:[-.04,.30,.20],left:[1.05,1.38,1.65],right:[.52,1.38,1.55],lf:[.90,1.22,1.40],rf:[.46,1.42,1.56]},
  {at:.84,hips:[.66,1.62,1.65],lean:[-.02,.32,.16],left:[1.02,1.38,1.68],right:[.34,1.34,1.82],lf:[.90,1.22,1.40],rf:[.37,1.22,1.97]},
  // Rise from a crouch with a wide fore/aft stance; reserve the opposite half for the friend.
  {at:1,hips:[.66,1.94,1.65],lean:[0,.43,.03],left:[1.30,2.16,1.70],right:[.18,2.12,1.70],lf:[.90,1.22,1.40],rf:[.37,1.22,1.97]},
];

/** Choreographed, reversible window, side-door and bonnet paths. */
export class DriverRig {
  readonly root: THREE.Group;
  readonly rig: CharacterRig;
  routine = 0;
  private previousPhase: PerchState['phase'] = 'driving';
  private sequence = 0;
  contacts?: DoorContacts;
  private fittedSocket?: THREE.Object3D;
  private doorPoses=DOOR_POSES;
  private bonnetPoses=BONNET_POSES;
  private soles:[THREE.Vector3[],THREE.Vector3[]];
  private shoeTriangles:[THREE.Vector3[],THREE.Vector3[]]=[[],[]];
  private palms:[THREE.Vector3[],THREE.Vector3[]];
  private doorPalms:[THREE.Vector3[],THREE.Vector3[]];
  private fittedContacts=new WeakMap<THREE.Object3D,Map<number,DoorContacts>>();

  fitTo(socket:THREE.Object3D,side=1) {
    this.fittedSocket=socket;
    let sides=this.fittedContacts.get(socket);
    if(!sides){sides=new Map();this.fittedContacts.set(socket,sides);}
    let contactsForSide=sides.get(side);
    if(!contactsForSide){
      contactsForSide=fitPerformerContacts(socket,side,doorContacts(socket,side),this.soles,this.palms,this.doorPalms,this.shoeTriangles);
      sides.set(side,contactsForSide);
    }
    this.contacts=contactsForSide;
    const contacts=this.contacts;
    this.doorPoses=DOOR_POSES.map(p=>p.at<.40?p:{
      ...p,hips:mix(p.hips,doorSupportHips(contacts),THREE.MathUtils.smoothstep(p.at,.72,1)),
      lean:mix(p.lean,doorSupportLean(contacts),THREE.MathUtils.smoothstep(p.at,.72,1)),
      left:contacts.hands[0],right:contacts.hands[1],
      lf:p.at>=.86?contacts.feet[0]:p.lf,
      rf:p.at===1?contacts.feet[1]:p.rf,
    });
    const delta=Math.min(contacts.bonnetFeet[0][1],contacts.bonnetFeet[1][1])-1.22-.08;
    this.bonnetPoses=BONNET_POSES.map(p=>({
      ...p,
      hips:[p.hips[0],p.hips[1]+delta*THREE.MathUtils.smoothstep(p.at,.62,1),p.hips[2]] as Point,
      lf:p.at>=.73?contacts.bonnetFeet[0]:p.lf,
      rf:p.at>=.84?contacts.bonnetFeet[1]:p.rf,
    }));
  }

  constructor(model: THREE.Object3D) {
    this.rig = new CharacterRig(model); this.root = this.rig.root;
    this.soles = this.rig.shoeSoles(undefined,this.shoeTriangles);
    this.palms = this.rig.palmUndersides();
    this.doorPalms = this.rig.palmUndersides([-1,-.08,0]);
    this.root.name = 'Window performer';
  }

  reset() { this.previousPhase = 'driving'; this.sequence = 0; this.routine = 0; }

  update(perch: PerchState, reducedMotion: boolean, selected?: number) {
    if (this.previousPhase === 'driving' && perch.phase === 'climbing') {
      this.routine = selected === undefined ? this.sequence++ % PERCH_ROUTINES.length : Math.max(0, Math.min(PERCH_ROUTINES.length-1, Math.floor(selected)));
    }
    this.previousPhase = perch.phase;
    if(this.root.parent?.name==='DriverSocket' && this.root.parent!==this.fittedSocket)
      this.fitTo(this.root.parent);
    const p = THREE.MathUtils.clamp(perch.pose, 0, 1);
    const poses = this.routine === 3 ? this.doorPoses : this.routine === 4 ? this.bonnetPoses : EXIT_POSES;
    const index = Math.min(poses.length - 2, Math.max(0, poses.findIndex(k => k.at >= p) - 1));
    const a = poses[index], b = poses[index + 1];
    let t = THREE.MathUtils.clamp((p - a.at) / (b.at - a.at), 0, 1);
    // Quintic easing removes acceleration snaps at planted contact transitions.
    t = t * t * t * (t * (t * 6 - 15) + 10);
    const hips = mix(a.hips,b.hips,t), lean = mix(a.lean,b.lean,t);
    const left = mix(a.left,b.left,t), right = mix(a.right,b.right,t);
    const flourish = THREE.MathUtils.smoothstep(p,.76,1);
    const wave = reducedMotion ? 0 : Math.sin(perch.hold * 3.6) * .035 * flourish;
    if (this.routine === 1) {
      const target: Point = [.66,1.77,-.42];
      for(let i=0;i<3;i++) left[i] += (target[i]-EXIT_POSES[EXIT_POSES.length - 1].left[i])*flourish;
      lean[0] -= .09 * flourish; lean[2] -= .09 * flourish;
    } else if (this.routine === 2) {
      const target: Point = [1.58,1.70,.44];
      for(let i=0;i<3;i++) left[i] += (target[i]-EXIT_POSES[EXIT_POSES.length - 1].left[i])*flourish;
      lean[2] += .075 * flourish;
    }
    left[2] += wave;
    this.rig.reset(); this.rig.moveHips(hips);
    const inward = this.routine===3 ? THREE.MathUtils.smoothstep(p,.08,.78) : 0;
    const faceForward = this.routine===4 ? THREE.MathUtils.smoothstep(p,.42,.84) : 0;
    const turn = this.routine===3 ? -inward*(Math.PI/2)
      : this.routine===4 ? -Math.sin(Math.PI*THREE.MathUtils.smoothstep(p,.08,.73))*.8
      : THREE.MathUtils.smoothstep(p, 0, .18) * 1.35;
    // The hips follow after the upper body has cleared the opening. Leaving the
    // pelvis forward while twisting both thighs sideways corkscrews the trousers.
    const hipTurn = this.routine===3 ? -THREE.MathUtils.smoothstep(p,.18,.78)*(Math.PI/2)
      : this.routine===4 ? -Math.sin(Math.PI*THREE.MathUtils.smoothstep(p,.15,.73))*.8
      : THREE.MathUtils.smoothstep(p,.30,.76)*.28;
    this.rig.turn('Pelvis',[0,1,0],hipTurn);
    const spineNames=['Spine','Spine1','Spine2'];
    const neutralSpine=spineNames.map(name=>this.rig.bone(name).quaternion.clone());
    this.rig.torso(hips,lean,turn-hipTurn);
    if(this.routine===3) {
      // Blend into the supported lean once, including its child spine joints.
      // Aiming only the lumbar joint after torso() doubled the passenger's bend.
      const posedSpine=spineNames.map(name=>this.rig.bone(name).quaternion.clone());
      spineNames.forEach((name,i)=>this.rig.bone(name).quaternion.copy(neutralSpine[i]));
      this.rig.bone('Spine').updateWorldMatrix(false,true);
      this.rig.aim('Spine','Spine1',[hips[0]+lean[0],hips[1]+lean[1],hips[2]+lean[2]]);
      const weight=THREE.MathUtils.smoothstep(p,.72,1);
      spineNames.forEach((name,i)=>{
        const bone=this.rig.bone(name);
        bone.quaternion.slerpQuaternions(posedSpine[i],bone.quaternion.clone(),weight);
      });
      this.rig.bone('Spine').updateWorldMatrix(false,true);
    }
    const head = this.rig.position('Head');
    // Look toward the crowd without dragging the chin down toward the pelvis.
    this.rig.aim('Head','MNose',[head.x+flourish*.9*(1-inward)-inward*(1-faceForward),
      head.y-.025,head.z+1.5*(1-inward*(1-faceForward))]);
    for (const [side,hand,foot] of [['L',left,mix(a.lf,b.lf,t)],['R',right,mix(a.rf,b.rf,t)]] as const) {
      const s = side === 'L' ? 1 : -1;
      const brace = THREE.MathUtils.smoothstep(p, 0, .18);
      // On the bonnet route the hand sweeps up to the sill through the rising
      // pole; keep the elbow pointing down meanwhile so its bend never flips.
      const dip = this.routine===4 ? Math.sin(Math.PI*brace)*.18 : 0;
      this.rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,hand,
        [hips[0]+s*.43*Math.cos(turn)+.28*Math.sin(turn),
          hips[1]+.23+brace*.35-dip,hips[2]+.28*Math.cos(turn)-s*.43*Math.sin(turn)]);
      // Flatten the supporting palms across the sill instead of pointing fingers
      // down through the door. Blend from the wheel grip during the initial brace.
      const wrist = this.rig.position(`${side}Hand`);
      const support = this.routine===3?brace:this.routine===4?brace*(1-THREE.MathUtils.smoothstep(p,.84,1))
        : side === 'R' ? brace : brace * (1 - flourish);
      this.rig.palm(side,[Math.cos(Math.PI*inward),-.08,Math.sin(Math.PI*inward)],[0,-1,0],support);
      if (side === 'L' && this.routine === 1) {
        const grip = this.rig.bone('LHand').quaternion.clone();
        this.rig.aim('LHand','LFinger1',[wrist.x-.20,wrist.y-.035,wrist.z]);
        this.rig.bone('LHand').quaternion.slerpQuaternions(grip,this.rig.bone('LHand').quaternion.clone(),flourish);
        this.rig.bone('LHand').updateWorldMatrix(false,true);
      }
      const c = Math.cos(hipTurn), sn = Math.sin(hipTurn);
      const kneePole: Point = [hips[0]+s*.18*c+.68*sn, hips[1]-.10, hips[2]-s*.18*sn+.68*c];
      // Lift each ankle over the sill before carrying it outboard; a straight
      // interpolation between inside/outside contacts cuts through the door.
      if(this.routine===3 || this.routine===4) {
        const from=side==='L'?a.lf:a.rf,to=side==='L'?b.lf:b.rf;
        const crossing=from[0]<.8 && to[0]>1.0;
        const travel=Math.hypot(to[0]-from[0],to[2]-from[2]);
        // Sill and bonnet lifts describe the same step; adding both over-folds
        // the leading hip halfway through the bonnet climb.
        const lift=crossing?.10:this.routine===4 && a.at>=.50?Math.min(.15,travel*.2):0;
        foot[1]+=Math.sin(Math.PI*t)*lift;
      }
      this.rig.limb(`${side}Thigh`,`${side}Calf`,`${side}Foot`,foot,kneePole);
      const footInward=this.routine===3?inward:0;
      this.rig.foot(side,[-.18*footInward,-.03,.18*(1-footInward)]);
    }
    this.rig.finishPose();
  }
}
