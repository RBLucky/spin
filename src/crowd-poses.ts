import { CharacterRig } from './character-rig.ts';
type Point = [number,number,number];
export const CROWD_POSES = 10;
/** Skeleton poses for GPU blending, including jump anticipation and flight. */
export function crowdPose(rig:CharacterRig,pose:number) {
  rig.spectator(0);
  const hips=rig.position('Pelvis');
  const targets: [Point,Point][] = [
    [[.24,.79,.09],[-.24,.79,.09]],
    [[.24,1.24,.39],[-.24,1.24,.39]], // clap open
    [[.035,1.25,.43],[-.035,1.25,.43]], // clap closed
    [[.38,1.97,.04],[-.26,1.21,.3]], // cheer
    [[.29,1.76,.18],[-.35,1.93,.06]],
    [[.38,1.23,.25],[-.40,.99,.18]], // dance left
    [[.40,.99,.18],[-.38,1.23,.25]], // dance right
    [[.23,1.49,.28],[-.23,1.48,.28]], // flinch / hands near face
    [[.36,1.20,.28],[-.36,1.20,.28]], // compress before jump / land
    [[.34,1.98,.10],[-.34,1.98,.10]], // both arms overhead in flight
  ];
  if(pose===8||pose===9||pose===5||pose===6) {
    const dip=pose===8?.14:pose===9?.035:.07;
    rig.moveHips([pose===5?.055:pose===6?-.055:0,hips.y-dip,0]);
    for(const side of ['L','R']) {
      const s=side==='L'?1:-1;
      rig.limb(`${side}Thigh`,`${side}Calf`,`${side}Foot`,[s*.12,.10,0],[s*.16,.44,.5]);
      const foot=rig.position(`${side}Foot`);
      rig.aim(`${side}Foot`,`${side}Toe0`,[foot.x,foot.y-.09,foot.z+.16]);
    }
  }
  const [l,r]=targets[pose];
  if(pose===5||pose===6)rig.aim('Spine','Spine1',[pose===5?.04:-.04,hips.y+.45,.015]);
  if(pose===7)rig.aim('Spine','Spine1',[0,hips.y+.42,-.10]);
  for(const [side,hand] of [['L',l],['R',r]] as const) {
    rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,hand,[side==='L'?.45:-.45,1.13,.12]);
  }
}

export function walkPose(rig:CharacterRig,time:number,amount=1) {
  rig.spectator(0);
  const hips=rig.position('Pelvis');
  rig.moveHips([0,hips.y-.018*amount,0]);
  for(const side of ['L','R']) {
    const s=side==='L'?1:-1, phase=time*6+s*Math.PI/2;
    const foot:Point=[s*.11,.10+Math.max(0,Math.sin(phase))*.12*amount,Math.cos(phase)*.25*amount];
    rig.limb(`${side}Thigh`,`${side}Calf`,`${side}Foot`,foot,[s*.12,.48,.6]);
    rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,[s*.23,.80,-Math.cos(phase)*.17*amount],[s*.35,1.05,.1]);
  }
}
