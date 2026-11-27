import { Vector3 } from 'three';
import { piratesRoute } from './crew-routes.ts';
import type { CharacterRig } from './character-rig.ts';
import { EXIT_POSES } from './driver.ts';
import { CREW_SPECIALS } from './crew-special.ts';
import { doorSupportHips, doorSupportLean, type DoorContacts } from './performer-contacts.ts';

type Point=[number,number,number];
type Pose={at:number;hips:Point;lean:Point;left:Point;right:Point;lf:Point;rf:Point;tilt?:number;roll?:number;turn?:number;roofGrip?:number;doorGrip?:number};
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*t*(t*(t*6-15)+10);};
const mix=(a:Point,b:Point,t:number)=>a.map((n,i)=>n+(b[i]-n)*t) as Point;
const door:Pose={at:2,hips:[1.5,.94,.08],lean:[-.28,.4,0],left:[1.06,1.29,.36],right:[1.06,1.29,-.2],lf:[1.04,.43,.38],rf:[1.06,.43,-.14],turn:-Math.PI/2};
export { piratesRoute };
const roof:Pose={at:3,hips:[.4,2.05,0],lean:[0,.3,.25],left:[.65,1.75,.55],right:[.15,1.75,.55],lf:[.65,1.75,-.35],rf:[.2,1.75,-.35]};
const recline:Pose={at:4,hips:[.35,1.85,-.25],lean:[0,.04,.45],left:[.65,1.9,.45],right:[.1,1.9,.45],lf:[.6,1.78,-1.05],rf:[.1,1.78,-1.05],tilt:Math.PI/2};
const invert:Pose={at:4,hips:[.45,2.45,.15],lean:[0,-.43,0],left:[.75,1.74,.15],right:[.15,1.74,.15],lf:[.75,3.2,.2],rf:[.15,3.2,.2],tilt:Math.PI};
// The reveal tips out over the side of the car, around its longitudinal axis.
// Keep pelvis, spine and paired contacts in that same plane.
const hang:Pose={at:10,hips:[1.28,1.28,-.04],lean:[.3,-.33,0],left:[1.91,.18,.23],right:[1.91,.18,-.3],lf:[.58,1.25,.17],rf:[.58,1.25,-.17],turn:-Math.PI/2,roll:-2.4};
function ground(at:number,x:number,z:number,cross=false):Pose {
  return {at,hips:[x,.92,z],lean:[0,.44,.04],
    left:cross?[x-.22,1.48,z+.3]:[x+.35,1.22,z+.15],
    right:cross?[x+.22,1.55,z+.32]:[x-.35,1.22,z-.15],
    lf:[x+.14,.09,z+.18],rf:[x-.14,.09,z-.18]};
}
function path(index:number,contacts?:DoorContacts,reclinerLift=0):Pose[] {
  const supportDoor=contacts?{...door,doorGrip:1,hips:doorSupportHips(contacts),lean:doorSupportLean(contacts),
    left:contacts.hands[0],right:contacts.hands[1],lf:contacts.feet[0],rf:contacts.feet[1]}:door;
  // These exits keep the chest forward; the driver's source poses turn outward.
  // Keep the left grip ahead and outboard until the door-facing turn begins.
  const exitKeys=EXIT_POSES.slice(0,5).map(p=>({...p,at:p.at*1.7,
    ...(p.at>=.18?{left:[p.right[0]+.14,1.34,.08] as Point,
      right:[p.left[0]-.16,1.34,-.20] as Point}:{}),
    // Stay upright inside the opening until the shoulders clear the sill;
    // lower hips, not an outward lean, keep the head below the roof rail.
    // Hold the leading grip inboard of the sill until the shoulder rises above it;
    // reaching outboard from a low shoulder laid the upper arm across the door.
    ...(p.at===.18?{hips:[.44,.80,-.02] as Point,lean:[.12,.34,.025] as Point,
      left:[.78,1.40,.08] as Point}:{}),
    ...(p.at===.43?{hips:[.86,1.42,-.08] as Point,lean:[.40,.16,0] as Point,
      lf:[.50,1.26,-.06] as Point,rf:[.30,1.22,-.10] as Point,turn:-.55,doorGrip:.65}:{})}));
  // Rise inside the opening before moving outboard. Travelling out and up at
  // once put the pelvis beside the sill while still below it, so the leading
  // thigh and arm crossed the door top.
  const early=exitKeys.findIndex(p=>p.at===.18*1.7);
  const exit:Pose[]=early<0||!exitKeys[early+1]?exitKeys:[...exitKeys.slice(0,early+1),(()=>{
    const from=exitKeys[early],to=exitKeys[early+1];
    // Lean partly out as the hips rise. Upright lifted the inboard shoulder
    // into the Pandem's window frame; leaning further put the outboard
    // shoulder on the sill before it had cleared it.
    // Size the rise from the opening: a low roof rail (the Pandem) rises less
    // and leans further out; taller openings keep the best upright rise.
    const rail=contacts?Math.max(...contacts.roofHands.map(p=>p[1])):1.78;
    const riseY=Math.min(1.12,rail-.65),riseLean=.4+(1.12-riseY)*4;
    // A sill further inboard than the E30's (the 2002) shifts the rising pelvis
    // and feet inboard too; shared absolute targets put its knee in the trim.
    const inboard=contacts?Math.max(0,.945-Math.min(contacts.hands[0][0],contacts.hands[1][0])):0;
    const shift=(p:Point):Point=>[p[0]-inboard,p[1],p[2]];
    return {...from,at:(from.at+to.at)*.5,hips:[.52-inboard,riseY,-.04] as Point,
      lean:mix(from.lean,to.lean,riseLean),lf:shift(mix(from.lf,to.lf,.5)),rf:shift(mix(from.rf,to.rf,.5)),
      // Hold the palms just above the sill, not on it: no door palm fit applies
      // before the door-facing turn, so planted fingers curled into the trim.
      // The outward lean drops the left shoulder; keep the left grip lower so
      // the hands stay ordered along the tilted shoulder line.
      left:[.80,1.38,.08] as Point,right:[.62,1.42,-.20] as Point};
  })(),...exitKeys.slice(early+1)];
  const roofY=contacts?Math.max(...contacts.roofHands.map(p=>p[1])):1.78;
  const roofEntry:Pose={...roof,at:2,hips:[.7,roofY+.45,-.32],lean:[-.1,-.1,.44],tilt:.8,
    left:contacts?.roofHands[0]??roof.left,right:contacts?.roofHands[1]??roof.right,
    lf:[1.2,roofY+.15,-.15],rf:[.55,roofY+.22,-.35],roofGrip:1};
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
    let ready=roof;
    if(contacts) {
      const [left,right]=contacts.roofHands;
      const x=(left[0]+right[0])*.5,z=(left[2]+right[2])*.5;
      const y=Math.max(left[1],right[1]);
      // Plant the palms before kicking up; keep the crouched shoes above the roof.
      ready={...roof,hips:[x,y+.58,z-.42],lean:[0,-.12,.44],left,right,
        lf:[x+.2,y+.22,z-.75],rf:[x-.2,y+.22,z-.75],tilt:.8,roofGrip:1};
    }
    const roofExit=exit.map(p=>p.at===.72*1.7?{...p,hips:[1.3,1.5,.08] as Point,
      lean:[-.12,.32,.04] as Point,lf:[1.45,1.35,.12] as Point,rf:[.6,1.3,-.14] as Point}:p);
    const aboveRail:Pose={...roofEntry,at:1.65,hips:[1.3,roofY+.48,-.25],lean:[-.32,-.05,.35],
      left:[.8,roofY,.1],right:[.5,roofY,-.2],lf:[1.4,roofY+.15,-.15],rf:[1.3,roofY+.22,-.35]};
    // Raise both palms above the rail while still outboard. Sweeping directly
    // from the window grip onto the roof carried the upper arm through the rail.
    const lastExit=roofExit[roofExit.length-1];
    const reachOver:Pose={...aboveRail,at:1.44,hips:mix(lastExit.hips,aboveRail.hips,.5),
      lean:mix(lastExit.lean,aboveRail.lean,.5),lf:mix(lastExit.lf,aboveRail.lf,.5),
      rf:mix(lastExit.rf,aboveRail.rf,.5),left:[1.0,roofY+.14,.1],right:[.92,roofY+.14,-.2],
      tilt:.4,roofGrip:.5};
    return [...roofExit,reachOver,aboveRail,roofEntry,ready,peak,{...peak,at:end-3},
      {...ready,at:end-2},{...roofEntry,at:end-1.7},{...aboveRail,at:end-1.5},{...reachOver,at:end-1.44},
      ...roofExit.slice().reverse().map(p=>({...p,at:end-p.at}))];
  }
  if(index===4) {
    // Withdraw the hooked feet through the open window before lowering them.
    // Turning upright at the same time used to sweep the shoes through the door.
    const clearX=Math.max(supportDoor.lf[0],supportDoor.rf[0])+.22;
    const sillY=Math.max(supportDoor.left[1],supportDoor.right[1])+.28;
    const withdraw:Pose={...hang,at:13.4,hips:[clearX+.48,sillY+.05,.08],
      lean:[.4,-.3,0],lf:[clearX,sillY,.35],rf:[clearX,sillY,-.15],
      left:[clearX+.75,sillY-.6,.35],right:[clearX+.75,sillY-.6,-.18]};
    const recover:Pose={...supportDoor,at:13.75,hips:[clearX+.4,sillY,.08],
      lean:[.08,.44,0],lf:[clearX,supportDoor.lf[1]+.15,.38],
      rf:[clearX,supportDoor.rf[1]+.15,-.14],
      left:[clearX+.1,sillY+.25,.36],right:[clearX+.1,sillY+.25,-.2]};
    return [...exit,supportDoor,ground(3,2,.15),ground(4,2,3.6),
      ground(5,.1,3.8),ground(8,.1,3.8),ground(8.8,2,2),
      {...supportDoor,at:9.6},{...recover,at:9.95},{...withdraw,at:10.3},
      {...hang,at:10.65},{...hang,at:13},withdraw,recover,{...supportDoor,at:14},
      ...exit.slice().reverse().map(p=>({...p,at:16-p.at}))];
  }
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
  rig.turn('Pelvis',[0,0,1],(a.roll??0)+((b.roll??0)-(a.roll??0))*t);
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
    const grip=(a.doorGrip??0)+((b.doorGrip??0)-(a.doorGrip??0))*t;
    const roofWeight=(a.roofGrip??0)+((b.roofGrip??0)-(a.roofGrip??0))*t;
    // Keep planted elbows over their own palms during kick-up.
    rig.limb(`${side}UpperArm`,`${side}Forearm`,`${side}Hand`,hand,local(sign*(.43-.25*roofWeight),.16+.42*grip,.38));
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
    if(roofWeight>0 && contacts) {
      const normal=new Vector3(...contacts.roofNormals[side==='L'?0:1]);
      const forward=new Vector3(0,0,1).addScaledVector(normal,-normal.z).normalize();
      rig.palm(side,forward.toArray() as Point,normal.negate().toArray() as Point,roofWeight);
    }
  }
  rig.finishPose();
}
