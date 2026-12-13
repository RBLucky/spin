import * as THREE from 'three';
import { CHARACTER_IDS, type CharacterId } from './characters.ts';
import { CharacterRig, bakeCharacter } from './character-rig.ts';
import { CrowdLife, type Spectator } from './crowd-life.ts';
import { crowdPose, CROWD_POSES, walkPose } from './crowd-poses.ts';
import type { CarState } from './physics.ts';
import type { VenueId } from './venues.ts';
export { CROWD_COUNT } from './crowd-life.ts';

type Batch = { meshes: THREE.InstancedMesh[]; carrier: THREE.Mesh; people: Spectator[]; weights: number[][] };
type GateActors = { guard: CharacterRig; visitor: CharacterRig; root: THREE.Group };

/** Pose-blended instancing: individual clocks and reactions with no per-frame CPU skinning. */
export class Crowd {
  readonly root = new THREE.Group();
  readonly spectators = new THREE.Group();
  life = new CrowdLife();
  private loaded = new Set<CharacterId>();
  private batches: Batch[] = [];
  private actors: GateActors[] = [];
  private dummy = new THREE.Object3D();
  private high = true;
  private debt = 0;

  constructor() {
    this.root.name = 'Living crowd'; this.spectators.name = 'Animated spectators';
    this.root.add(this.spectators);
  }

  addCharacter(id: CharacterId, model: THREE.Object3D) {
    if(this.loaded.has(id))return;
    const characterIndex=CHARACTER_IDS.indexOf(id), rig=new CharacterRig(model);
    const poses: THREE.Mesh[][]=[];
    for(let p=0;p<CROWD_POSES;p++){crowdPose(rig,p);poses.push(bakeCharacter(rig));}
    const people=this.life.people.filter(p=>p.id%CHARACTER_IDS.length===characterIndex);
    const meshes: THREE.InstancedMesh[]=[];
    for(let m=0;m<poses[0].length;m++) {
      const geometry=poses[0][m].geometry;
      geometry.morphAttributes.position=poses.map(p=>p[m].geometry.getAttribute('position'));
      geometry.morphAttributes.normal=poses.map(p=>p[m].geometry.getAttribute('normal'));
      geometry.morphTargetsRelative=false;
      geometry.computeBoundingBox(); geometry.computeBoundingSphere();
      // The source materials also draw the skinned gate actors. Sharing one material between a
      // skinned mesh and this morphed instance makes three.js re-resolve its program on every draw.
      const source=poses[0][m].material;
      const material=Array.isArray(source)?source.map(s=>s.clone()):source.clone();
      const mesh=new THREE.InstancedMesh(geometry,material,people.length);
      mesh.name=`${id} / animated / ${m}`; mesh.userData.characterId=id;
      mesh.castShadow=this.high; mesh.receiveShadow=true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Whole-ring batches are visible from every gameplay camera.
      mesh.frustumCulled=false;
      meshes.push(mesh);this.spectators.add(mesh);
    }
    const carrier=new THREE.Mesh(meshes[0].geometry);
    const weights=people.map(()=>[1,...Array(CROWD_POSES-1).fill(0)]);
    const batch={meshes,carrier,people,weights};this.batches.push(batch);this.drawBatch(batch,1);
    this.loaded.add(id);
    const skeletons=new Set<THREE.Skeleton>();
    rig.root.traverse(o=>{if(o instanceof THREE.SkinnedMesh)skeletons.add(o.skeleton);});
    skeletons.forEach(s=>s.dispose());
  }

  addSecurity(model:THREE.Object3D) {
    if(this.actors.length)return;
    for(const g of this.life.incidents) {
      const root=new THREE.Group(),guard=new CharacterRig(model),visitor=new CharacterRig(model);
      root.name='Gate security and spectator';
      guard.root.name='Security'; visitor.root.name='Gate visitor';
      // Clone only clothing material; keep skin and face textures intact.
      guard.root.traverse(o=>{
        if(!(o instanceof THREE.SkinnedMesh))return;
        const tint=(m:THREE.Material)=>{
          if(!m.name.toLowerCase().includes('body'))return m;
          const mat=m.clone() as THREE.MeshStandardMaterial;mat.color.set('#91ad23');return mat;
        };
        o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material);
      });
      guard.root.scale.setScalar(1.06);
      root.add(guard.root,visitor.root);this.root.add(root);
      const position=this.life.incidentPosition(g,true);
      root.position.set(position.x,0,position.z);
      root.rotation.y=g.angle;
      this.actors.push({root,guard,visitor});
    }
  }

  private venue: VenueId = 'the-yard';
  setVenue(id:VenueId) {
    this.venue=id;this.reset();
    this.batches.forEach(b=>this.drawBatch(b,1));
  }
  reset() {
    this.life=new CrowdLife(this.venue==='bills-smoke');
    for(const b of this.batches)b.people=b.people.map(p=>this.life.people[p.id]);
    this.debt=0;
  }

  update(dt:number,car:CarState,playing:boolean) {
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=Math.min(dt,.1);
    this.life.update(dt,car,playing);
    this.debt+=dt;
    if(this.debt<(this.high?1/30:1/20))return;
    const step=this.debt;this.debt=0;
    this.batches.forEach(b=>this.drawBatch(b,1-Math.exp(-step*7)));
    this.actors.forEach((a,i)=>{
      const g=this.life.incidents[i], walking=g.phase==='approach'||g.phase==='retreat';
      const position=this.life.incidentPosition(g,true);
      a.root.position.set(position.x,0,position.z);
      a.visitor.root.position.set(0,0,g.radius-g.guardRadius);
      // Turn through a short planted pivot before walking back to the crowd.
      a.visitor.root.rotation.y=g.phase==='retreat'
        ?Math.PI*(1-THREE.MathUtils.smoothstep(g.elapsed,0,.3)):Math.PI;
      walkPose(a.visitor,this.life.time,walking?1:0);
      walkPose(a.guard,this.life.time+.3,g.phase==='approach'?.65:0);
      if(g.phase==='reach') {
        const reach=Math.sin(Math.min(1,g.elapsed/.85)*Math.PI);
        a.visitor.turn('Spine',[0,1,0],g.targetTurn*.5);
        a.visitor.limb('LUpperArm','LForearm','LHand',
          [.30+g.targetTurn*.3,1.25,.35+.30*reach],[.5,1.15,.25]);
        const hips=a.visitor.position('Pelvis');
        a.visitor.aim('Spine','Spine1',[.1,hips.y+.42,.15*reach]);
        a.guard.limb('RUpperArm','RForearm','RHand',[-.30,1.2,.52],[-.5,1.12,.2]);
      } else if(g.phase==='warn') {
        a.guard.limb('LUpperArm','LForearm','LHand',[.18,1.45,.49],[.45,1.2,.1]);
        a.visitor.limb('RUpperArm','RForearm','RHand',[-.30,1.30,.52],[-.5,1.2,.2]);
      } else if(g.phase==='slap') {
        const t=Math.min(1,g.elapsed/.8),s=Math.sin(t*Math.PI);
        a.guard.limb('LUpperArm','LForearm','LHand',[.42-.72*s,1.47,.15+.44*s],[.55,1.35,.15]);
        a.guard.aim('Spine','Spine1',[.05*s,1.35,.12*s]);
        if(t>.3) {
          const recoil=Math.sin((t-.3)/.7*Math.PI)*.26;
          a.visitor.root.position.z+=recoil;
          crowdPose(a.visitor,7);
          const hips=a.visitor.position('Pelvis');
          a.visitor.aim('Spine','Spine1',[-recoil,hips.y+.42,-recoil]);
          a.visitor.aim('Head','MNose',[-recoil*3,1.57,1]);
        }
      }
      a.root.updateWorldMatrix(true,true);
    });
  }

  private drawBatch(b:Batch,blend:number) {
    const target=new Array<number>(CROWD_POSES).fill(0);
    for(let i=0;i<b.people.length;i++) {
      const p=b.people[i],t=this.life.time*p.tempo+p.phase;
      target.fill(0);
      const cycle=(Math.sin(t*6)+1)/2;
      if(p.mood==='clap'){target[1]=1-cycle;target[2]=cycle;}
      else if(p.mood==='cheer'){target[3]=1-cycle;target[4]=cycle;}
      else if(p.mood==='jump'){target[8]=p.crouch;target[9]=1-p.crouch;}
      else if(p.mood==='dance'){target[5]=1-cycle;target[6]=cycle;}
      else if(p.mood==='flinch')target[7]=1;
      else if(p.mood==='talk'){target[0]=.65;target[1]=.35;}
      else {target[0]=.96;target[1]=.04*(Math.sin(t)+1)/2;target[0]=1-target[1];}
      const weights=b.weights[i];weights.forEach((w,j)=>weights[j]=w+(target[j]-w)*blend);
      b.carrier.morphTargetInfluences=weights;
      const position=this.life.position(p);
      this.dummy.position.set(position.x,this.life.elevation(p)+p.bounce,position.z);
      this.dummy.rotation.set(0,position.yaw+p.turn,Math.sin(t*1.3)*.012);
      this.dummy.scale.setScalar(p.height);this.dummy.updateMatrix();
      for(const mesh of b.meshes){mesh.setMatrixAt(i,this.dummy.matrix);mesh.setMorphAt(i,b.carrier);}
    }
    b.meshes.forEach(mesh=>{mesh.instanceMatrix.needsUpdate=true;if(mesh.morphTexture)mesh.morphTexture.needsUpdate=true;});
  }

  setQuality(high:boolean) {
    this.high=high;
    this.root.traverse(o=>{if(o instanceof THREE.Mesh)o.castShadow=high;});
  }
}
