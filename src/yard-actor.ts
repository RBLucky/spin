import * as THREE from 'three';
import { CharacterRig } from './character-rig.ts';

/** Authored motion with horizontal root travel removed before world placement. */
export class YardActor {
  readonly rig: CharacterRig;
  readonly root: THREE.Group;
  private mixer: THREE.AnimationMixer;
  private angle = 0;
  private walking: boolean;
  private x: number;
  private z: number;
  private yaw: number;
  constructor(model: THREE.Object3D, walking: boolean, x: number, z: number, yaw: number) {
    this.walking=walking;this.x=x;this.z=z;this.yaw=yaw;
    this.rig = new CharacterRig(model);
    this.root = this.rig.root;
    this.mixer = new THREE.AnimationMixer(this.root);
    const clip = model.animations.find(c => c.name === (walking ? 'Walk' : 'Idle'));
    if (!clip) throw Error('Missing neighbourhood animation');
    this.mixer.clipAction(clip).play();
    this.reset();
  }
  reset() { this.angle=0;this.mixer.setTime(0);this.update(0); }
  update(dt: number) {
    if (this.walking) this.angle += dt*.16;
    const tangent = Math.hypot(3*Math.cos(this.angle),5*Math.sin(this.angle));
    // Nathan's source moves 2.618m in 2.3s. Match cadence to the oval's speed.
    this.mixer.timeScale=this.walking ? tangent*.16/(2.618/2.3) : 1;
    this.mixer.update(dt);
    this.root.position.set(0,0,0);this.root.rotation.set(0,0,0);
    this.root.updateMatrixWorld(true);
    const hip=this.rig.position('Pelvis');
    this.rig.moveHips([this.walking?hip.x:0,hip.y,0]);
    this.root.position.set(this.x+(this.walking?Math.sin(this.angle)*3:0),0,
      this.z+(this.walking?Math.cos(this.angle)*5:0));
    this.root.rotation.y=this.walking?Math.atan2(3*Math.cos(this.angle),-5*Math.sin(this.angle)):this.yaw;
    this.root.updateMatrixWorld(true);
  }
}
