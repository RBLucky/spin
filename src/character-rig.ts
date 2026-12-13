import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

type Point = [number, number, number];

/** Pose the artist's weighted skeleton; geometry and skinning stay intact. */
export class CharacterRig {
  readonly root = new THREE.Group();
  private bones = new Map<string, THREE.Bone>();
  private rest: { bone: THREE.Bone; position: THREE.Vector3; quaternion: THREE.Quaternion }[] = [];
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private target = new THREE.Vector3();
  private rotation = new THREE.Quaternion();
  private parentRotation = new THREE.Quaternion();
  private worldRotation = new THREE.Quaternion();
  private headForward?: THREE.Vector3;
  private footUp=new Map<string,THREE.Vector3>();
  private bindRotations = new Map<THREE.Bone, THREE.Quaternion>();

  constructor(model: THREE.Object3D) {
    this.root.name = 'Authored character';
    this.root.add(clone(model));
    this.root.traverse(object => {
      if (object instanceof THREE.Bone) {
        // GLTFLoader sanitises spaces in node names.
        const aliases: Record<string,string> = {hip:'Pelvis',spine_01:'Spine',spine_02:'Spine1',spine_03:'Spine2',
          head:'Head',neck:'Neck',jaw:'MNose',shoulder_l:'LClavicle',shoulder_r:'RClavicle',
          upperarm_twist_l:'LUpperArmTwist',lowerarm_twist_l:'LForearmTwist',
          upperarm_twist_r:'RUpperArmTwist',lowerarm_twist_r:'RForearmTwist',
          upperleg_twist_l:'LThighTwist',lowerleg_twist_l:'LCalfTwist',
          upperleg_twist_r:'RThighTwist',lowerleg_twist_r:'RCalfTwist',
          upperarm_l:'LUpperArm',lowerarm_l:'LForearm',hand_l:'LHand',index_01_l:'LFinger1',
          upperarm_r:'RUpperArm',lowerarm_r:'RForearm',hand_r:'RHand',index_01_r:'RFinger1',
          middle_01_l:'LMiddleKnuckle',pinky_01_l:'LPinkyKnuckle',
          middle_01_r:'RMiddleKnuckle',pinky_01_r:'RPinkyKnuckle',
          upperleg_l:'LThigh',lowerleg_l:'LCalf',foot_l:'LFoot',ball_l:'LToe0',
          upperleg_r:'RThigh',lowerleg_r:'RCalf',foot_r:'RFoot',ball_r:'RToe0'};
        const suffix=object.name.replace(/^rp_.*?_(?:dancing|walking|idling)_/,'');
        this.bones.set(aliases[suffix] ?? object.name.replace(/[_ ]/g, '').replace(/^Bip01/, ''), object);
        this.rest.push({ bone: object, position: object.position.clone(), quaternion: object.quaternion.clone() });
      }
      if (object instanceof THREE.SkinnedMesh) {
        object.castShadow = true; object.receiveShadow = true;
        // Animated bounds differ substantially from the source A-pose.
        object.frustumCulled = false;
      }
    });
    for (const name of ['Pelvis', 'Head', 'LUpperArm', 'RUpperArm', 'LThigh', 'RThigh']) this.bone(name);
    this.root.updateMatrixWorld(true);
    // Rocketbox's Biped export parents the thighs under Spine. Torso lean must
    // not orbit the hip sockets: reparent in-place, preserving the bind skin.
    for (const side of ['L', 'R']) {
      const thigh = this.bone(`${side}Thigh`);
      if (thigh.parent === this.bone('Spine')) this.bone('Pelvis').attach(thigh);
    }
    this.rest = this.rest.map(({ bone }) => ({
      bone, position: bone.position.clone(), quaternion: bone.quaternion.clone(),
    }));
    this.root.updateMatrixWorld(true);
    for (const {bone,quaternion} of this.rest) this.bindRotations.set(bone,quaternion.clone());
    for(const side of ['L','R'])this.footUp.set(side,new THREE.Vector3(0,1,0)
      .applyQuaternion(this.bone(`${side}Foot`).getWorldQuaternion(new THREE.Quaternion()).invert()));
    // Renderpeople's jaw pivot is not a nose tip. Derive the forward axis
    // from the eye centres, preserving the head's authored rest orientation.
    if (this.bones.get('MNose')?.name.endsWith('jaw')) {
      const eyes = [...this.bones.values()].filter(b=>/eye_[lr]$/.test(b.name));
      if (eyes.length===2) {
        const forward=eyes[0].getWorldPosition(new THREE.Vector3())
          .add(eyes[1].getWorldPosition(new THREE.Vector3())).multiplyScalar(.5)
          .sub(this.bone('Head').getWorldPosition(new THREE.Vector3()));
        // The head pivot is not centred behind the face. Use the eye line
        // for yaw; pivot-to-eye-centre alone introduces an artificial head turn.
        const eyeLine=eyes[0].getWorldPosition(new THREE.Vector3())
          .sub(eyes[1].getWorldPosition(new THREE.Vector3()));
        const facialForward=eyeLine.cross(new THREE.Vector3(0,1,0)).normalize();
        if(facialForward.dot(forward)<0)facialForward.negate();
        this.headForward=facialForward.applyQuaternion(
          this.bone('Head').getWorldQuaternion(new THREE.Quaternion()).invert());
      }
    }
  }

  bone(name: string) {
    const bone = this.bones.get(name);
    if (!bone) throw new Error(`Character asset is missing ${name}`);
    return bone;
  }

  reset() {
    for (const { bone, position, quaternion } of this.rest) {
      bone.position.copy(position); bone.quaternion.copy(quaternion);
    }
    this.root.updateWorldMatrix(true, true);
  }

  position(name: string): THREE.Vector3 {
    return this.root.worldToLocal(this.bone(name).getWorldPosition(new THREE.Vector3()));
  }

  moveHips(point: Point) {
    const hips = this.bone('Pelvis');
    this.target.set(...point); this.root.localToWorld(this.target);
    hips.position.copy(hips.parent!.worldToLocal(this.target));
    hips.updateWorldMatrix(false, true);
  }

  /** Aim the actual joint-to-child vector rather than guessing FBX bone axes. */
  aim(name: string, child: string, point: Point) {
    const bone = this.bone(name);
    bone.getWorldPosition(this.a); this.bone(child).getWorldPosition(this.b);
    this.b.sub(this.a).normalize();
    if(name==='Head' && child==='MNose' && this.headForward)
      this.b.copy(this.headForward).applyQuaternion(bone.getWorldQuaternion(this.worldRotation));
    this.target.set(...point); this.root.localToWorld(this.target);
    this.target.sub(this.a).normalize();
    this.rotation.setFromUnitVectors(this.b, this.target);
    bone.getWorldQuaternion(this.worldRotation);
    bone.parent!.getWorldQuaternion(this.parentRotation);
    bone.quaternion.copy(this.parentRotation.invert()).multiply(this.rotation).multiply(this.worldRotation);
    bone.updateWorldMatrix(false, true);
  }

  /** Constrain palm roll as well as finger direction, using the authored knuckles.
   * Models without individual knuckles retain the existing direction-only aim. */
  palm(side: string, direction: Point, normal: Point, weight=1) {
    const hand=this.bone(`${side}Hand`),before=hand.quaternion.clone();
    const middle=this.bones.get(`${side}MiddleKnuckle`);
    const pinky=this.bones.get(`${side}PinkyKnuckle`);
    const wrist=this.position(`${side}Hand`),axis=new THREE.Vector3(...direction).normalize();
    this.aim(`${side}Hand`,middle?`${side}MiddleKnuckle`:`${side}Finger1`,
      wrist.clone().add(axis).toArray() as Point);
    if(middle && pinky) {
      const index=this.position(`${side}Finger1`).sub(wrist);
      const edge=this.position(`${side}PinkyKnuckle`).sub(wrist);
      const current=index.cross(edge).multiplyScalar(side==='L'?-1:1);
      current.addScaledVector(axis,-current.dot(axis)).normalize();
      const desired=new THREE.Vector3(...normal);
      desired.addScaledVector(axis,-desired.dot(axis)).normalize();
      const roll=Math.atan2(axis.dot(current.clone().cross(desired)),
        THREE.MathUtils.clamp(current.dot(desired),-1,1));
      this.turn(`${side}Hand`,axis.toArray() as Point,roll);
    }
    hand.quaternion.slerpQuaternions(before,hand.quaternion.clone(),weight);
    hand.updateWorldMatrix(false,true);
  }

  /** Keep the shoe upright around its toe axis after the leg's IK rotation. */
  foot(side:string,direction:Point,weight=1) {
    const bone=this.bone(`${side}Foot`),before=bone.quaternion.clone();
    const ankle=this.position(`${side}Foot`),axis=new THREE.Vector3(...direction).normalize();
    this.aim(`${side}Foot`,`${side}Toe0`,ankle.add(axis).toArray() as Point);
    const rootInverse=this.root.getWorldQuaternion(new THREE.Quaternion()).invert();
    const current=this.footUp.get(side)!.clone()
      .applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(rootInverse);
    current.addScaledVector(axis,-current.dot(axis)).normalize();
    const desired=new THREE.Vector3(0,1,0).addScaledVector(axis,-axis.y).normalize();
    const roll=Math.atan2(axis.dot(current.clone().cross(desired)),
      THREE.MathUtils.clamp(current.dot(desired),-1,1));
    this.turn(`${side}Foot`,axis.toArray() as Point,roll);
    bone.quaternion.slerpQuaternions(before,bone.quaternion.clone(),weight);
    bone.updateWorldMatrix(false,true);
  }

  /** Sample rigid shoe vertices once for car fitting; never run CPU skinning per frame. */
  shoeSoles(direction:Point=[0,-.03,.18],
    triangleSamples?:[THREE.Vector3[],THREE.Vector3[]]): [THREE.Vector3[],THREE.Vector3[]] {
    this.reset();
    const soles=[[],[]] as [THREE.Vector3[],THREE.Vector3[]];
    for(const [index,side] of ['L','R'].entries()) {
      this.foot(side,direction);
      const ankle=this.position(`${side}Foot`);
      const shoe=new Set([this.bone(`${side}Foot`),this.bone(`${side}Toe0`)]);
      const seen=new Set<string>();
      this.root.traverse(object=>{
        if(!(object instanceof THREE.SkinnedMesh))return;
        object.skeleton.update();
        const indices=object.geometry.getAttribute('skinIndex'),weights=object.geometry.getAttribute('skinWeight');
        for(let i=0;i<indices.count;i++) {
          let weight=0;
          for(let k=0;k<4;k++)if(shoe.has(object.skeleton.bones[indices.getComponent(i,k)]))
            weight+=weights.getComponent(i,k);
          if(weight<.999)continue;
          const point=this.root.worldToLocal(object.localToWorld(object.getVertexPosition(i,new THREE.Vector3()))).sub(ankle);
          // Retain the upper shoe too: it can meet the sloping door above a ledge.
          const key=point.toArray().map(n=>n.toFixed(4)).join(',');
          if(!seen.has(key)){seen.add(key);soles[index].push(point);}
        }
        // Vertices alone can straddle a narrow trim ridge. Sample triangle edges
        // and centres too, so the fitted rigid shoe clears the intervening skin.
        const faces=object.geometry.index,positions=object.geometry.getAttribute('position');
        for(let f=0;f<(faces?.count??positions.count);f+=3) {
          const vertices=[0,1,2].map(k=>faces?faces.getX(f+k):f+k);
          if(!vertices.every(v=>{
            let weight=0;
            for(let k=0;k<4;k++)if(shoe.has(object.skeleton.bones[indices.getComponent(v,k)]))
              weight+=weights.getComponent(v,k);
            return weight>=.999;
          }))continue;
          const points=vertices.map(v=>this.root.worldToLocal(object.localToWorld(
            object.getVertexPosition(v,new THREE.Vector3()))).sub(ankle));
          for(const bary of [[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3,1/3,1/3]]) {
            const point=new THREE.Vector3();
            points.forEach((p,k)=>point.addScaledVector(p,bary[k]));
            const key=point.toArray().map(n=>n.toFixed(4)).join(',');
            if(!seen.has(key)){seen.add(key);triangleSamples?.[index].push(point);}
          }
        }
      });
    }
    this.reset();
    return soles;
  }

  /** Neutral, flattened palm/finger undersides for one-time roof fitting. */
  palmUndersides(direction:Point=[0,0,1]): [THREE.Vector3[],THREE.Vector3[]] {
    this.reset();
    const palms=[[],[]] as [THREE.Vector3[],THREE.Vector3[]];
    for(const [index,side] of ['L','R'].entries()) {
      this.palm(side,direction,[0,-1,0]);
      const wrist=this.position(`${side}Hand`),handBones=new Set<THREE.Bone>();
      this.bone(`${side}Hand`).traverse(o=>{if(o instanceof THREE.Bone)handBones.add(o);});
      const seen=new Set<string>();
      this.root.traverse(object=>{
        if(!(object instanceof THREE.SkinnedMesh))return;
        object.skeleton.update();
        const indices=object.geometry.getAttribute('skinIndex'),weights=object.geometry.getAttribute('skinWeight');
        for(let i=0;i<indices.count;i++) {
          let weight=0;
          for(let k=0;k<4;k++)if(handBones.has(object.skeleton.bones[indices.getComponent(i,k)]))
            weight+=weights.getComponent(i,k);
          if(weight<.999)continue;
          const point=this.root.worldToLocal(object.localToWorld(object.getVertexPosition(i,new THREE.Vector3()))).sub(wrist);
          if(point.y>0)continue;
          const key=point.toArray().map(n=>n.toFixed(4)).join(',');
          if(!seen.has(key)){seen.add(key);palms[index].push(point);}
        }
      });
    }
    this.reset();
    return palms;
  }

  /** Share torso rotation across the lumbar, thoracic and upper spine.
   * Concentrating it at one waist joint pinches the shirt and folds the abdomen. */
  torso(_hips: Point, lean: Point, yaw=0) {
    const sections=['Spine','Spine1','Spine2'];
    for(const [i,name] of sections.entries())this.turn(name,[0,1,0],yaw*[.3,.4,.3][i]);
    const current=this.position('Spine2').sub(this.position('Spine')).normalize();
    const wanted=new THREE.Vector3(...lean).normalize();
    const delta=new THREE.Quaternion().setFromUnitVectors(current,wanted);
    const angle=2*Math.acos(THREE.MathUtils.clamp(delta.w,-1,1));
    const axis=new THREE.Vector3(delta.x,delta.y,delta.z);
    if(axis.lengthSq()>1e-10) {
      axis.normalize();
      for(const [i,name] of sections.entries())this.turn(name,axis.toArray() as Point,angle*[.3,.4,.3][i]);
    }
  }

  /** Two-bone IK with a pole target: anchors hands/feet without changing bone lengths.
   * soft (a fraction of the limb's length, 0 = off) eases the last stretch of reach
   * so a limb straightening quickly doesn't snap its elbow or knee. */
  limb(start: string, middle: string, end: string, goal: Point, pole: Point, soft=0) {
    const a = this.position(start), b = this.position(middle), c = this.position(end);
    const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
    const target = new THREE.Vector3(...goal), axis = target.clone().sub(a);
    let reach = axis.length();
    const knee = (l1 + l2) * (1 - soft), band = (l1 + l2) * soft;
    if (soft > 0 && reach > knee) reach = knee + band * (1 - Math.exp(-(reach - knee) / band));
    const distance = THREE.MathUtils.clamp(reach, Math.abs(l1 - l2) + .0001, l1 + l2 - .0001);
    axis.normalize();
    const bend = new THREE.Vector3(...pole).sub(a);
    bend.addScaledVector(axis, -bend.dot(axis));
    if (bend.lengthSq() < 1e-8) bend.set(0, 0, 1).addScaledVector(axis, -axis.z);
    bend.normalize();
    const along = (l1 * l1 - l2 * l2 + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    if ((start === 'LThigh' || start === 'RThigh') && height > 1e-5) {
      const left = this.position('LThigh').sub(this.position('RThigh')).normalize();
      const up = this.position('Spine').sub(this.position('Pelvis'));
      up.addScaledVector(left, -up.dot(left)).normalize();
      const forward = left.clone().cross(up);
      const anat = axis.clone().cross(left);
      if (anat.lengthSq() < 1e-8) anat.copy(forward).addScaledVector(axis, -forward.dot(axis));
      anat.normalize();
      const lat = axis.clone().cross(anat).normalize();
      const outward = start === 'LThigh' ? 1 : -1;
      const phi0 = THREE.MathUtils.clamp(Math.atan2(bend.dot(lat), bend.dot(anat)), -.9, .9);
      const score = (phi: number) => {
        const dir = anat.clone().multiplyScalar(Math.cos(phi)).addScaledVector(lat, Math.sin(phi));
        const thigh = axis.clone().multiplyScalar(along / l1).addScaledVector(dir, height / l1).normalize();
        const flex = Math.atan2(thigh.dot(forward), -thigh.dot(up)) * 180 / Math.PI;
        const abd = Math.asin(THREE.MathUtils.clamp(outward * thigh.dot(left), -1, 1)) * 180 / Math.PI;
        return Math.min(flex - -33, 148 - flex, abd - -38, 73 - abd) - Math.abs(phi - phi0) * 4;
      };
      let bestPhi = phi0, bestScore = score(phi0);
      if (bestScore < 2) {
        for (let i = -12; i <= 12; i++) {
          const candidate = i * .08;
          const s = score(candidate);
          if (s > bestScore) { bestScore = s; bestPhi = candidate; }
        }
      }
      bend.copy(anat).multiplyScalar(Math.cos(bestPhi)).addScaledVector(lat, Math.sin(bestPhi)).normalize();
    }
    const joint = a.clone().addScaledVector(axis, along).addScaledVector(bend, height);
    const endpoint = a.clone().addScaledVector(axis, distance);
    this.aim(start, middle, joint.toArray() as Point);
    // Aim alone leaves axial twist unconstrained. Rotate the whole limb's bend
    // plane before flexing its hinge so knees/elbows and their skin agree.
    const upper = joint.clone().sub(a).normalize();
    const currentNormal = this.position(middle).sub(a).cross(
      this.position(end).sub(this.position(middle))).normalize();
    const desiredNormal = joint.clone().sub(a).cross(endpoint.clone().sub(joint)).normalize();
    if (currentNormal.lengthSq() > .5 && desiredNormal.lengthSq() > .5) {
      const twist = Math.atan2(upper.dot(currentNormal.clone().cross(desiredNormal)),
        THREE.MathUtils.clamp(currentNormal.dot(desiredNormal), -1, 1));
      this.turn(start, upper.toArray() as Point, twist);
    }
    this.aim(middle, end, endpoint.toArray() as Point);
  }

  /** Absolute local pose variation; the source bind pose supplies the bone axes. */
  turn(name: string, axis: Point, radians: number) {
    const bone = this.bone(name);
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axis).normalize(), radians);
    bone.getWorldQuaternion(this.worldRotation);
    this.root.getWorldQuaternion(this.parentRotation);
    rotation.premultiply(this.parentRotation).multiply(this.parentRotation.invert());
    bone.parent!.getWorldQuaternion(this.parentRotation);
    bone.quaternion.copy(this.parentRotation.invert()).multiply(rotation).multiply(this.worldRotation);
    bone.updateWorldMatrix(false, true);
  }

  /** Distribute wrist/ankle axial rotation into the supplied weighted twist
   * helpers. Helpers are leaf branches, so hand/foot contact locations stay fixed. */
  finishPose() {
    // Upper helpers soften axial rotation inherited from shoulder/hip IK.
    // They are leaf branches: counter-twist changes the weighted skin only.
    for(const side of ['L','R'])for(const [segment,end] of [['UpperArm','Forearm'],['Thigh','Calf']]) {
      const helper=this.bones.get(`${side}${segment}Twist`);
      if(!helper)continue;
      const joint=this.bone(`${side}${segment}`);
      const delta=this.bindRotations.get(joint)!.clone().invert().multiply(joint.quaternion);
      const axis=this.bone(`${side}${end}`).position.clone().normalize();
      const projected=axis.multiplyScalar(new THREE.Vector3(delta.x,delta.y,delta.z).dot(axis));
      const twist=new THREE.Quaternion(projected.x,projected.y,projected.z,delta.w);
      if(twist.lengthSq()<1e-8)continue;
      twist.normalize().invert();
      helper.quaternion.copy(new THREE.Quaternion().slerp(twist,.5))
        .multiply(this.bindRotations.get(helper)!);
    }
    for(const side of ['L','R'])for(const [segment,end] of [['Forearm','Hand'],['Calf','Foot']]) {
      const helper=this.bones.get(`${side}${segment}Twist`);
      if(!helper)continue;
      const joint=this.bone(`${side}${end}`),rest=this.bindRotations.get(joint)!;
      const delta=joint.quaternion.clone().multiply(rest.clone().invert());
      const axis=joint.position.clone().normalize();
      const projected=axis.clone().multiplyScalar(new THREE.Vector3(delta.x,delta.y,delta.z).dot(axis));
      const twist=new THREE.Quaternion(projected.x,projected.y,projected.z,delta.w);
      if(twist.lengthSq()<1e-8)continue;
      twist.normalize();
      helper.quaternion.copy(new THREE.Quaternion().slerp(twist,.5))
        .multiply(this.bindRotations.get(helper)!);
    }
    this.root.updateWorldMatrix(true,true);
  }

  spectator(variant: number) {
    this.reset();
    const hips = this.position('Pelvis'), shoulder = this.position('LUpperArm');
    for (const side of ['L', 'R']) {
      const s = side === 'L' ? 1 : -1;
      const raised = variant === 2 && side === 'L';
      const elbow: Point = raised ? [s * .37, 1.60, .02]
        : variant === 1 ? [s * .38, 1.02, .03] : [s * .25, 1.06, .035];
      const hand: Point = raised ? [s * .42, 1.96, .08]
        : variant === 1 ? [s * .17, hips.y + .08, .15] : [s * .24, .78, .10];
      this.aim(`${side}UpperArm`, `${side}Forearm`, elbow);
      this.aim(`${side}Forearm`, `${side}Hand`, hand);
    }
    this.aim('Head', 'MNose', [variant === 1 ? .25 : 0, shoulder.y + .28, 2]);
    this.root.updateWorldMatrix(true, true);
  }
}

/** Skin once into a static mesh for cheap crowd instancing; retain artist UVs/materials. */
export function bakeCharacter(rig: CharacterRig): THREE.Mesh[] {
  rig.root.updateWorldMatrix(true, true);
  const inverse = rig.root.matrixWorld.clone().invert();
  const result: THREE.Mesh[] = [];
  rig.root.traverse(object => {
    if (!(object instanceof THREE.SkinnedMesh)) return;
    object.updateMatrixWorld(true);
    object.skeleton.update();
    const boneMatrices = object.skeleton.boneMatrices;
    if (!boneMatrices) throw new Error('Character skin has no bone matrices');
    const geometry = object.geometry.clone();
    // Meshopt positions are normalized Int16s: world metres must use new float buffers.
    const count = geometry.getAttribute('position').count;
    const positions = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3);
    const normals = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3);
    geometry.setAttribute('position', positions);
    geometry.setAttribute('normal', normals);
    const indices = geometry.getAttribute('skinIndex');
    const weights = geometry.getAttribute('skinWeight');
    const toRoot = inverse.clone().multiply(object.matrixWorld);
    const point = new THREE.Vector3(), normal = new THREE.Vector3();
    const skin = new THREE.Matrix4(), joint = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3();
    const sourcePositions = object.geometry.getAttribute('position'), sourceNormals = object.geometry.getAttribute('normal');
    // Morph targets need the full per-vertex path; otherwise reuse the skin matrix built for the normal.
    const morphed = (object.geometry.morphAttributes.position?.length ?? 0) > 0;
    for (let i = 0; i < positions.count; i++) {
      skin.elements.fill(0);
      for (let k = 0; k < 4; k++) {
        joint.fromArray(boneMatrices, indices.getComponent(i, k) * 16);
        const weight = weights.getComponent(i, k);
        for (let j = 0; j < 16; j++) skin.elements[j] += joint.elements[j] * weight;
      }
      skin.premultiply(object.bindMatrixInverse).multiply(object.bindMatrix).premultiply(toRoot);
      if (morphed) object.getVertexPosition(i, point).applyMatrix4(toRoot);
      else point.fromBufferAttribute(sourcePositions, i).applyMatrix4(skin);
      positions.setXYZ(i, point.x, point.y, point.z);
      normalMatrix.getNormalMatrix(skin);
      normal.fromBufferAttribute(sourceNormals, i).applyMatrix3(normalMatrix).normalize();
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
    geometry.deleteAttribute('skinIndex'); geometry.deleteAttribute('skinWeight');
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, object.material);
    mesh.name = object.name; result.push(mesh);
  });
  return result;
}
