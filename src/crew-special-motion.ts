import { CatmullRomCurve3, Vector3 } from 'three';
import type { CharacterRig } from './character-rig.ts';
import { EXIT_POSES } from './driver.ts';
import { CREW_SPECIALS } from './crew-special.ts';
import type { DoorContacts } from './performer-contacts.ts';

type Point=[number,number,number];
type Pose={at:number;hips:Point;lean:Point;left:Point;right:Point;lf:Point;rf:Point;tilt?:number;turn?:number;roofGrip?:number};
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(t*6-15)+10);};
const mix=(a:Point,b:Point,t:number)=>a.map((n,i)=>n+(b[i]-n)*t) as Point;
const door:Pose={at:2,hips:[1.5,.94,.08],lean:[-.28,.4,0],left:[1.06,1.29,-.2],right:[1.06,1.29,.36],lf:[1.04,.43,-.14],rf:[1.06,.43,.38],turn:-Math.PI/2};
const lap=new CatmullRomCurve3([[2.6,0,.2],[2.6,0,3.6],[0,0,4.5],[-2.6,0,3.6],
  [-2.6,0,-3.6],[0,0,-4.5],[2.6,0,-3.6]].map(p=>new Vector3(...p)),true,'centripetal');
/** Arc-length sampling keeps the runner moving through rounded corners. */
export function piratesRoute(elapsed:number) {
  const u=Math.max(0,Math.min(1,(elapsed-3)/5.5));
  const point=lap.getPointAt(u),tangent=lap.getTangentAt(u);
  return {point,yaw:Math.atan2(tangent.x,tangent.z)};
}
const roof:Pose={at:3,hips:[.4,2.05,0],lean:[0,.3,.25],left:[.15,1.75,.55],right:[.65,1.75,.55],lf:[.2,1.75,-.35],rf:[.65,1.75,-.35]};
const recline:Pose={at:4,hips:[.35,1.85,-.25],lean:[0,.04,.45],left:[.1,1.9,.45],right:[.65,1.9,.45],lf:[.1,1.78,-1.05],rf:[.6,1.78,-1.05],tilt:Math.PI/2};
const invert:Pose={at:4,hips:[.45,2.45,.15],lean:[0,-.43,0],left:[.15,1.74,.15],right:[.75,1.74,.15],lf:[.15,3.2,.2],rf:[.75,3.2,.2],tilt:Math.PI};
const hang:Pose={at:10,hips:[1.12,1.42,.08],lean:[.3,-.33,0],left:[1.75,.18,-.18],right:[1.75,.18,.35],lf:[.42,1.39,-.15],rf:[.42,1.39,.35],tilt:-2.15};
function ground(at:number,x:number,z:number,cross=false):Pose {
  return {at,hips:[x,.92,z],lean:[0,.44,.04],
    left:cross?[x-.22,1.48,z+.3]:[x+.35,1.22,z+.15],
    right:cross?[x+.22,1.55,z+.32]:[x-.35,1.22,z-.15],
    lf:[x+.14,.09,z+.18],rf:[x-.14,.09,z-.18]};
}
function path(index:number,contacts?:DoorContacts,reclinerLift=0):Pose[] {
  const supportDoor=contacts?{...door,hips:[1.32,.94,.08] as Point,left:contacts.hands[0],right:contacts.hands[1],
    lf:contacts.feet[0],rf:contacts.feet[1]}:door;
  const exit=EXIT_POSES.slice(0,5).map(p=>({...p,at:p.at*1.7}));
  const roofEntry:Pose={...roof,at:2,hips:[1.03,1.85,.08],lf:[1.08,1.29,-.15],rf:[.65,1.7,.3]};
  if(index===0||index===3) {
    const lift=(p:Point):Point=>[p[0],p[1]+reclinerLift,p[2]];
    let peak=index===0?{...recline,hips:lift(recline.hips),left:lift(recline.left),
      right:lift(recline.right),lf:lift(recline.lf),rf:lift(recline.rf)}:invert;
    if(index===3 && contacts) {
      const [left,right]=contacts.roofHands;
      const x=(left[0]+right[0])*.5,z=(left[2]+right[2])*.5+.05;
      const y=Math.max(left[1],right[1])+.94;
      peak={...invert,hips:[x,y,z],left,right,lf:[x+.18,y+.72,z],rf:[x-.18,y+.72,z],roofGrip:1};
    }
    const end=CREW_SPECIALS[index].seconds;
    return [...exit,roofEntry,roof,peak,{...peak,at:end-3},
      {...roof,at:end-2},{...roofEntry,at:end-1.35},
      ...exit.slice().reverse().map(p=>({...p,at:end-p.at}))];
  }
  if(index===4)return [...exit,supportDoor,ground(3,2,.15),ground(4,2,3.6),
    ground(5,.1,3.8),ground(8,.1,3.8),ground(8.8,2,2),
    {...hang,at:9.6},{...hang,at:13},{...supportDoor,at:14},
    ...exit.slice().reverse().map(p=>({...p,at:16-p.at}))];
  const end=CREW_SPECIALS[index].seconds;
  const running=index===2
    ? [ground(3,2.6,.2,true),ground(4,2.6,4.2,true),ground(5,-2.6,4.2,true),
      ground(6.5,-2.6,-4.2,true),ground(7.5,2.6,-4.2,true),ground(8.5,2.6,.2,true)]
    : [ground(3,2.3,.2),ground(4.5,2.3,1),ground(end-3,2.3,-1)];
  return [...exit,supportDoor,...running,
    {...supportDoor,at:end-1.5},...exit.slice().reverse().map(p=>({...p,at:end-p.at}))];
}
export function poseCrewSpecial(rig:CharacterRig,index:number,elapsed:number,contacts?:DoorContacts,reclinerLift=0) {
  const keys=path(index,contacts,reclinerLift);
  const i=Math.max(0,keys.findIndex(p=>p.at>=elapsed)-1);
  const a=elapsed>=keys[keys.length-1].at?keys[keys.length-1]:keys[i];
  const b=elapsed>=keys[keys.length-1].at?a:keys[i+1];
  const t=a===b?0:smooth((elapsed-a.at)/(b.at-a.at));
  const hips=mix(a.hips,b.hips,t),lean=mix(a.lean,b.lean,t);
  const left=mix(a.left,b.left,t),right=mix(a.right,b.right,t),lf=mix(a.lf,b.lf,t),rf=mix(a.rf,b.rf,t);
  const running=(index===1||index===2)&&elapsed>2&&elapsed<CREW_SPECIALS[index].seconds-1.5;
  const dancing=index===4&&elapsed>4&&elapsed<8.8;
  const weight=smooth((elapsed-2)/1)*smooth((CREW_SPECIALS[index].seconds-1.5-elapsed)/1);
  if(running) {
    const stride=Math.sin(elapsed*12)*.38*weight;
    lf[2]+=stride;rf[2]-=stride;lf[1]+=Math.max(0,stride)*.65;rf[1]+=Math.max(0,-stride)*.65;
    hips[1]+=Math.abs(Math.sin(elapsed*12))*.06*weight;
    if(index===1){left[2]-=stride;right[2]+=stride;}
  }
  if(dancing) {
    const w=smooth((elapsed-4)/1)*(1-smooth((elapsed-8)/.8));
    hips[0]+=Math.sin(elapsed*5)*.16*w;hips[1]+=Math.sin(elapsed*10)*.06*w;
    left[1]+=(.35+Math.sin(elapsed*6)*.25)*w;right[1]+=(.35+Math.cos(elapsed*6)*.25)*w;
    lf[1]+=Math.max(0,Math.sin(elapsed*7))*.2*w;rf[1]+=Math.max(0,-Math.sin(elapsed*7))*.2*w;
  }
  let facing=(a.turn??0)+((b.turn??0)-(a.turn??0))*t;
  let runnerWeight=0;
  if(index===2 && running) {
    runnerWeight=weight;
    const route=piratesRoute(elapsed),c=Math.cos(route.yaw),s=Math.sin(route.yaw);
    const phase=(elapsed-3)*12,stride=Math.sin(phase)*.38;
    const point=(x:number,y:number,z:number):Point=>[route.point.x+c*x+s*z,y,route.point.z-s*x+c*z];
    const blend=(out:Point,to:Point)=>{for(let j=0;j<3;j++)out[j]+=(to[j]-out[j])*weight;};
    blend(hips,point(0,.94+Math.abs(Math.sin(phase))*.045,0));
    blend(left,point(-.17,1.47,.25));blend(right,point(.17,1.51,.31));
    blend(lf,point(.14,.12+Math.max(0,stride)*.7,stride));
    blend(rf,point(-.14,.12+Math.max(0,-stride)*.7,-stride));
    blend(lean,[s*.07,.44,c*.07]);
    facing+=Math.atan2(Math.sin(route.yaw-facing),Math.cos(route.yaw-facing))*weight;
  }
  rig.reset();rig.moveHips(hips);
  rig.turn('Pelvis',[0,1,0],facing);
  rig.turn('Pelvis',[1,0,0],(a.tilt??0)+((b.tilt??0)-(a.tilt??0))*t);
  rig.aim('Spine','Spine1',[hips[0]+lean[0],hips[1]+lean[1],hips[2]+lean[2]]);
  if(runnerWeight>0) {
    const head=rig.bone('Head'),before=head.quaternion.clone(),p=rig.position('Head');
    rig.aim('Head','MNose',[p.x+Math.sin(facing)*2,p.y,p.z+Math.cos(facing)*2]);
    head.quaternion.slerpQuaternions(before,head.quaternion.clone(),runnerWeight);
    head.updateWorldMatrix(false,true);
  }
  for(const [side,hand,foot] of [['L',left,lf],['R',right,rf]] as const) {
    const sign=side==='L'?1:-1;
    const c=Math.cos(facing),s=Math.sin(facing);
    const local=(x:number,y:number,z:number):Point=>[hips[0]+c*x+s*z,hips[1]+y,hips[2]-s*x+c*z];
    rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,hand,local(sign*.43,.16,.38));
    rig.limb(`${side}Thigh`,`${side}Calf`,`${side}Foot`,foot,local(sign*.22,-.2,.65));
    if(runnerWeight>0) {
      const wrist=rig.position(`${side}Hand`);
      const direction=new Vector3(-sign*.45,.7,.1).normalize();
      const target:Point=[wrist.x+c*direction.x+s*direction.z,wrist.y+direction.y,
        wrist.z-s*direction.x+c*direction.z];
      rig.palm(side,[target[0]-wrist.x,target[1]-wrist.y,target[2]-wrist.z],[-s,0,-c],runnerWeight);
    }
    const doorWeight=1-Math.min(1,Math.abs(facing+Math.PI/2)/.5);
    if(doorWeight>0 && !running)rig.palm(side,[-1,-.08,0],[0,-1,0],doorWeight);
    if(doorWeight>0 && !running)rig.foot(side,[-.18,-.03,0],doorWeight);
    if(running)rig.foot(side,[s*.18,-.035,c*.18],weight);
    const roofWeight=(a.roofGrip??0)+((b.roofGrip??0)-(a.roofGrip??0))*t;
    if(roofWeight>0 && contacts) {
      const normal=new Vector3(...contacts.roofNormals[side==='L'?0:1]);
      const forward=new Vector3(0,0,1).addScaledVector(normal,-normal.z).normalize();
      rig.palm(side,forward.toArray() as Point,normal.negate().toArray() as Point,roofWeight);
    }
  }
  rig.finishPose();
}
