import * as THREE from 'three';
import { CharacterRig } from './character-rig.ts';

/** Pose-preserving ejection: release, gravity, tumble, ground contact and a motionless finish. */
export class FallMotion {
  readonly pivot = new THREE.Group();
  private rig: CharacterRig;
  private parent: THREE.Object3D;
  private position: THREE.Vector3;
  private quaternion: THREE.Quaternion;
  private scale: THREE.Vector3;
  private start: THREE.Vector3;
  private velocity: THREE.Vector3;
  private axis: THREE.Vector3;
  private lastTime = -1;
  private bones: {bone:THREE.Bone;from:THREE.Quaternion;to:THREE.Quaternion}[]=[];
  constructor(rig: CharacterRig, scene: THREE.Object3D, vx:number,vz:number, side:number,yaw:number) {
    this.rig=rig;
    const root=rig.root;
    this.parent=root.parent!;
    this.position=root.position.clone();this.quaternion=root.quaternion.clone();this.scale=root.scale.clone();
    root.updateWorldMatrix(true,true);
    this.start=rig.bone('Pelvis').getWorldPosition(new THREE.Vector3());
    this.pivot.position.copy(this.start);scene.add(this.pivot);this.pivot.attach(root);
    this.velocity=new THREE.Vector3(vx*.35+Math.cos(yaw)*side*1.6,1.1,vz*.35-Math.sin(yaw)*side*1.6);
    this.axis=new THREE.Vector3(this.velocity.z,0,-this.velocity.x).normalize();
    if(this.axis.lengthSq()<.1)this.axis.set(0,0,1);
    root.traverse(o=>{if(o instanceof THREE.Bone)this.bones.push({bone:o,from:o.quaternion.clone(),to:o.quaternion.clone()});});
    // Release the grips into loose, bent limbs, retaining source bone lengths.
    for(const s of ['L','R']){
      rig.turn(`${s}UpperArm`,[0,0,1],s==='L'?.25:-.25);
      rig.turn(`${s}Forearm`,[1,0,0],.35);
      rig.turn(`${s}Calf`,[1,0,0],.45);
    }
    for(const b of this.bones){b.to.copy(b.bone.quaternion);b.bone.quaternion.copy(b.from);}
    root.updateWorldMatrix(true,true);
  }
  update(elapsed:number) {
    const t=Math.min(2.4,Math.max(0,elapsed*.7));
    if(t===this.lastTime)return;
    this.lastTime=t;
    const release=THREE.MathUtils.smoothstep(t,0,.55);
    for(const b of this.bones)b.bone.quaternion.slerpQuaternions(b.from,b.to,release);
    const travel=(1-Math.exp(-t*2))/2;
    this.pivot.position.copy(this.start).addScaledVector(this.velocity,travel);
    this.pivot.position.y=this.start.y+1.1*t-4.9*t*t;
    const roll=THREE.MathUtils.smoothstep(t,0,1.3)*Math.PI*.49;
    this.pivot.quaternion.setFromAxisAngle(this.axis,roll);
    this.pivot.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(this.rig.root,true);
    if(bounds.min.y<.018)this.pivot.position.y+=.018-bounds.min.y;
    this.pivot.updateMatrixWorld(true);
  }
  reset() {
    this.parent.add(this.rig.root);
    this.rig.root.position.copy(this.position);this.rig.root.quaternion.copy(this.quaternion);this.rig.root.scale.copy(this.scale);
    this.pivot.removeFromParent();this.rig.reset();
  }
}
