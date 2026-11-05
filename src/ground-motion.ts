import { Vector3 } from 'three';
import type { CharacterRig } from './character-rig.ts';
import type { DoorContacts } from './performer-contacts.ts';

type Point=[number,number,number];
export const ease=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(t*6-15)+10);};

/** Distance-driven walking/running. During stance the foot travels backwards at
 * body speed; the swing foot lifts, passes and plants before taking weight. */
export function poseGround(rig:CharacterRig,distance:number,speed:number,cross=false) {
  rig.reset();
  const restHip=rig.position('Pelvis').y;
  const ankles=['L','R'].map(side=>rig.position(`${side}Foot`).y);
  // Keep cycle length fixed while accelerating; rescaling accumulated distance
  // with speed would skip phases and snap the swing foot across the body.
  const stride=.64;
  const moving=ease(Math.min(1,speed/.7));
  const run=ease((speed-1.8)/3);
  const stance=.5;
  const phase=distance*stance/stride;
  const hipY=restHip-.045+Math.sin(phase*Math.PI*4)*.015*moving-run*.055;
  rig.moveHips([0,hipY,0]);
  rig.torso([0,hipY,0],[0,.44,.025+run*.07],Math.sin(phase*Math.PI*2)*.055*moving);
  for(const [i,side] of ['L','R'].entries()) {
    const sign=side==='L'?1:-1;
    const cycle=((phase+i*.5)%1+1)%1;
    // A complete planted interval covers exactly one stride of body travel.
    const u=cycle<stance?cycle/stance:(cycle-stance)/(1-stance);
    const z=(cycle<stance?.5-u:-.5+ease(u))*stride*moving;
    const lift=cycle<stance?0:Math.sin(Math.PI*u)*(.12+run*.16)*moving;
    const ankle=ankles[i];
    rig.limb(`${side}Thigh`,`${side}Calf`,`${side}Foot`,[sign*.115,ankle+lift,z],[sign*.18,hipY-.25,.65]);
    rig.foot(side,[0,-.015,1]);
    const swing=Math.sin(phase*Math.PI*2+i*Math.PI)*(.15+run*.14)*moving;
    const hand:Point=cross?[-sign*.17,hipY+.54,.28+i*.04]:[sign*.27,hipY-.02+run*.19,-swing+.05];
    rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,hand,[sign*.42,hipY+.13,.04-swing]);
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
  const hips:Point=[1.20+.65*ease(t),.84+(groundY+restHip-.045-.84)*ease(t),.08];
  rig.moveHips(hips);rig.turn('Pelvis',[0,1,0],-Math.PI/2+Math.PI*ease(t));
  rig.torso(hips,[-.28*(1-ease(t)),.44,.025*ease(t)]);
  const starts=contacts?.feet??[[1.04,.43,-.14],[1.06,.43,.38]];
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
    const hand=new Vector3(1.06,1.29,i===0?-.2:.36)
      .lerp(new Vector3(hips[0]+.05,hips[1]-.02,hips[2]-sign*.27),release);
    rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,hand.toArray() as Point,
      [hips[0]+.12,hips[1]+.2,hips[2]-sign*.42]);
    rig.palm(side,[-1,-.08,0],[0,-1,0],1-release);
  }
  rig.finishPose();
}
