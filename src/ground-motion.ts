import { Vector3 } from 'three';
import type { CharacterRig } from './character-rig.ts';
import { doorSupportHips, type DoorContacts } from './performer-contacts.ts';
import { GAIT_STEP, gaitRun, gaitStance } from './gait.ts';

type Point=[number,number,number];
export const ease=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(t*6-15)+10);};

/** Phase-driven walking/running; `phase` counts full gait cycles and the caller
 * advances it by distance / gaitCycle(speed). During stance the foot travels
 * backwards at body speed; the swing foot lifts, passes and plants. */
export function poseGround(rig:CharacterRig,phase:number,speed:number,cross=false) {
  rig.reset();
  const restHip=rig.position('Pelvis').y;
  const ankles=['L','R'].map(side=>rig.position(`${side}Foot`).y);
  const moving=ease(Math.min(1,speed/.5));
  const run=gaitRun(speed),stance=gaitStance(speed);
  // Walking vaults over a straight stance leg: lowest at heel strike, highest
  // mid-stance. Running compresses mid-stance and rises during flight.
  const walkBob=-Math.cos(phase*Math.PI*4)*.014*(1-run);
  const runBob=-Math.cos((phase-stance/2)*Math.PI*4)*.028*run;
  const hipY=restHip-.045-run*.05+(walkBob+runBob)*moving;
  rig.moveHips([0,hipY,0]);
  rig.torso([0,hipY,0],[0,.44,.02+run*.08],Math.cos(phase*Math.PI*2)*.05*moving);
  for(const [i,side] of ['L','R'].entries()) {
    const sign=side==='L'?1:-1;
    const cycle=((phase+i*.5)%1+1)%1;
    // A complete planted interval covers exactly one step of body travel.
    const u=cycle<stance?cycle/stance:(cycle-stance)/(1-stance);
    const z=(cycle<stance?.5-u:-.5+ease(u))*GAIT_STEP*moving;
    const lift=cycle<stance?0:Math.sin(Math.PI*u)*(.09+run*.17)*moving;
    const ankle=ankles[i];
    rig.limb(`${side}Thigh`,`${side}Calf`,`${side}Foot`,[sign*.115,ankle+lift,z],[sign*.18,hipY-.25,.65]);
    rig.foot(side,[0,-.015,1]);
    // Each arm swings opposite its own leg: forward as that foot pushes off.
    const swing=-z/(GAIT_STEP*.5)*(.13+run*.12);
    const hand:Point=cross?[-sign*.17,hipY+.54,.28+i*.04]:[sign*(.25+run*.02),hipY-.03+run*.2,swing+.04];
    rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,hand,[sign*.42,hipY+.13,swing-.06]);
    if(cross)rig.palm(side,[-sign*.45,.7,.1],[0,0,-1]);
  }
  const head=rig.position('Head');
  rig.aim('Head','MNose',[head.x,head.y,head.z+2]);
  rig.finishPose();
}

/** Reversible, staggered step off the sill, retaining a palm until both feet land.
 * Coordinates use the same unreflected car socket as DriverRig. */
export function poseStepDown(rig:CharacterRig,t:number,groundY:number,contacts?:DoorContacts) {
  rig.reset();
  const restHip=rig.position('Pelvis').y;
  const ankleL=rig.position('LFoot').y,ankleR=rig.position('RFoot').y;
  const start=doorSupportHips(contacts);
  const hips:Point=[start[0]+(1.85-start[0])*ease(t),start[1]+(groundY+restHip-.045-start[1])*ease(t),.08];
  rig.moveHips(hips);rig.turn('Pelvis',[0,1,0],-Math.PI/2+Math.PI*ease(t));
  rig.torso(hips,[-.4*(1-ease(t)),.32+.12*ease(t),.025*ease(t)]);
  const starts=contacts?.feet??[[1.04,.43,.38],[1.06,.43,-.14]];
  const feet:Point[]=starts.map((start,i)=>{
    const u=ease(i===0?t/.6:(t-.3)/.7);
    return [start[0]+(1.85-start[0])*u,start[1]+(groundY+(i===0?ankleL:ankleR)-start[1])*u,
      start[2]+(.08+(i===0?-.115:.115)-start[2])*u] as Point;
  });
  for(const [i,side] of ['L','R'].entries()) {
    const sign=side==='L'?1:-1;
    const foot=feet[i];
    rig.limb(`${side}Thigh`,`${side}Calf`,`${side}Foot`,foot,[hips[0]+.55,hips[1]-.18,hips[2]-sign*.2]);
    rig.foot(side,[1,-.015,0]);
    const release=ease((t-(i===0?.2:.6))/(i===0?.8:.4));
    const hand=new Vector3(...(contacts?.hands[i]??[1.06,1.29,i===0?.36:-.2]) as Point)
      .lerp(new Vector3(hips[0]+.05,hips[1]-.02,hips[2]-sign*.27),release);
    rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,hand.toArray() as Point,
      [hips[0]+.12,hips[1]+.2,hips[2]-sign*.42]);
    rig.palm(side,[-1,-.08,0],[0,-1,0],1-release);
  }
  rig.finishPose();
}
