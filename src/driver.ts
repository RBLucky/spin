import * as THREE from 'three';
import type { PerchState } from './physics.ts';
import { CharacterRig } from './character-rig.ts';
import { doorContacts, fitPerformerContacts, type DoorContacts } from './performer-contacts.ts';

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
  { at: .72, hips: [.90,1.32,.06], lean: [.36,.30,.03], left: [1.06,1.28,-.20], right: [.98,1.28,.37], lf: [.50,.97,.25], rf: [.34,.94,.27] },
  { at: 1, hips: [.96,1.33,.05], lean: [.15,.44,0], left: [1.35,2.12,-.22], right: [.92,1.29,.36], lf: [.52,1.00,.23], rf: [.36,.98,.25] },
];

// Both new routes clear the sill before swinging the legs outside. Bonnet travel
// stays outboard of the A-pillar, then steps inward over the front wing.
const DOOR_POSES: Pose[] = [
  ...EXIT_POSES.slice(0,5).map(p => ({...p, at:p.at*.56})),
  // Sit on the sill with both palms planted. Lift the leading knee over first.
  {at:.52,hips:[1.12,1.40,.08],lean:[-.13,.39,0],left:[1.06,1.29,-.20],right:[1.06,1.29,.36],lf:[1.40,1.30,-.12],rf:[.38,1.01,.27]},
  {at:.64,hips:[1.37,1.39,.08],lean:[-.22,.39,0],left:[1.06,1.29,-.20],right:[1.06,1.29,.36],lf:[1.45,.67,-.14],rf:[1.40,1.29,.36]},
  // Only after the trailing ankle clears, lower weight onto the outside door ledge.
  {at:.82,hips:[1.47,1.14,.08],lean:[-.25,.40,0],left:[1.06,1.29,-.20],right:[1.06,1.29,.36],lf:[1.45,.28,-.14],rf:[1.48,.65,.38]},
  {at:1,hips:[1.50,.94,.08],lean:[-.28,.40,0],left:[1.06,1.29,-.20],right:[1.06,1.29,.36],lf:[1.04,.43,-.14],rf:[1.06,.43,.38]},
];
const BONNET_POSES: Pose[] = [
  ...DOOR_POSES.slice(0,6).map(p=>({...p,at:p.at*.60})),
  // Three-point support: rear palm stays at the sill while the front palm takes the roof rail.
  {at:.39,hips:[1.30,1.42,.20],lean:[-.20,.32,.17],left:[1.06,1.29,-.20],right:[.97,1.70,.54],lf:[1.06,1.28,-.08],rf:[1.40,1.30,.52]},
  {at:.50,hips:[1.28,1.46,.58],lean:[-.16,.26,.28],left:[.97,1.70,.54],right:[1.05,1.30,1.30],lf:[1.06,1.28,-.08],rf:[1.03,1.27,1.24]},
  // Crawl around the pillar. The leading foot plants before the trailing leg follows.
  {at:.62,hips:[1.14,1.49,1.22],lean:[-.14,.24,.30],left:[.97,1.70,.54],right:[1.05,1.30,1.70],lf:[1.08,1.30,.70],rf:[1.03,1.27,1.24]},
  {at:.73,hips:[.91,1.55,1.58],lean:[-.10,.28,.25],left:[.65,1.28,1.50],right:[1.05,1.30,1.70],lf:[.90,1.22,1.40],rf:[1.03,1.27,1.24]},
  {at:.84,hips:[.66,1.62,1.65],lean:[-.10,.31,.18],left:[.65,1.28,1.50],right:[.90,1.28,2.00],lf:[.90,1.22,1.40],rf:[.37,1.22,1.97]},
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
  private palms:[THREE.Vector3[],THREE.Vector3[]];
  private fittedContacts=new WeakMap<THREE.Object3D,Map<number,DoorContacts>>();

  fitTo(socket:THREE.Object3D,side=1) {
    this.fittedSocket=socket;
    let sides=this.fittedContacts.get(socket);
    if(!sides){sides=new Map();this.fittedContacts.set(socket,sides);}
    let contactsForSide=sides.get(side);
    if(!contactsForSide){
      contactsForSide=fitPerformerContacts(socket,side,doorContacts(socket,side),this.soles,this.palms);
      sides.set(side,contactsForSide);
    }
    this.contacts=contactsForSide;
    const contacts=this.contacts;
    this.doorPoses=DOOR_POSES.map(p=>p.at<.52?p:{
      ...p,hips:mix(p.hips,[1.20,.84,.08],THREE.MathUtils.smoothstep(p.at,.64,1)),
      left:contacts.hands[0],right:contacts.hands[1],
      lf:p.at>=.82?contacts.feet[0]:p.lf,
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
    this.soles = this.rig.shoeSoles();
    this.palms = this.rig.palmUndersides();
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
    const inward = this.routine>=3 ? THREE.MathUtils.smoothstep(p,.42,.82) : 0;
    const turn = THREE.MathUtils.smoothstep(p, 0, .18) * 1.45 - inward * (1.45+Math.PI/2);
    // The hips follow after the upper body has cleared the opening. Leaving the
    // pelvis forward while twisting both thighs sideways corkscrews the trousers.
    const faceForward=this.routine===4?THREE.MathUtils.smoothstep(p,.42,.84):0;
    const hipTurn = (THREE.MathUtils.smoothstep(p,.30,.76)*.60*(1-inward)-inward*Math.PI/2)*(1-faceForward);
    this.rig.turn('Pelvis',[0,1,0],hipTurn);
    this.rig.torso(hips,lean,turn*(1-faceForward)-hipTurn);
    const head = this.rig.position('Head');
    // Look toward the crowd without dragging the chin down toward the pelvis.
    this.rig.aim('Head','MNose',[head.x+flourish*.9*(1-inward)-inward*(1-faceForward),
      head.y-.025,head.z+1.5*(1-inward*(1-faceForward))]);
    for (const [side,hand,foot] of [['L',left,mix(a.lf,b.lf,t)],['R',right,mix(a.rf,b.rf,t)]] as const) {
      const s = side === 'L' ? 1 : -1;
      const brace = THREE.MathUtils.smoothstep(p, 0, .18);
      this.rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,hand,
        [hips[0]+s*.43*Math.cos(turn)+.28*Math.sin(turn),
          hips[1]+.23+brace*.35,hips[2]+.28*Math.cos(turn)-s*.43*Math.sin(turn)]);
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
      // Fold the knees upward and into the cabin as the pelvis crosses the sill.
      // Door and bonnet routes compress the window climb into their first segment.
      // Tuck on that segment's clock, before the knee crosses the solid door.
      const exitProgress = this.routine===3 ? p/.56 : this.routine===4 ? p/.336 : p;
      const tuck = THREE.MathUtils.smoothstep(exitProgress,side==='L'?.32:.42,side==='L'?.70:.80);
      const tuckedPole = mix([hips[0]+s*.12,hips[1]-.1,hips[2]+.8],
        [hips[0]-.6,hips[1]+.12,hips[2]+.52+s*.07],tuck);
      const kneePole = this.routine >= 3
        ? mix(tuckedPole,[hips[0]-.65,hips[1]-.18,hips[2]+s*.24],THREE.MathUtils.smoothstep(p,.60,.86))
        : tuckedPole;
      // Lift each ankle over the sill before carrying it outboard; a straight
      // interpolation between inside/outside contacts cuts through the door.
      if(this.routine===3 || this.routine===4) {
        const from=side==='L'?a.lf:a.rf,to=side==='L'?b.lf:b.rf;
        if(from[0]<.8 && to[0]>1.2)foot[1]+=Math.sin(Math.PI*t)*.30;
      }
      if(this.routine===4) {
        for(let i=0;i<3;i++)kneePole[i]+=( [hips[0]+s*.22,hips[1]-.12,hips[2]+.8][i]-kneePole[i])*faceForward;
        // A moving ankle lifts clear instead of sliding through the wing/bonnet.
        const from=side==='L'?a.lf:a.rf,to=side==='L'?b.lf:b.rf;
        const travel=Math.hypot(to[0]-from[0],to[2]-from[2]);
        if(p>.31)foot[1]+=Math.sin(Math.PI*t)*Math.min(.15,travel*.2);
      }
      this.rig.limb(`${side}Thigh`,`${side}Calf`,`${side}Foot`,foot,kneePole);
      const footInward=this.routine===3?inward:0;
      this.rig.foot(side,[-.18*footInward,-.03,.18*(1-footInward)]);
    }
    this.rig.finishPose();
  }
}
