import * as THREE from 'three';
import type { CarState } from './physics.ts';
import { specialBurnout } from './crew-special.ts';

/** Named glTF nodes are the stable interface between authored art and simulation. */
export class Vehicle {
  readonly root: THREE.Object3D;
  readonly body: THREE.Object3D;
  readonly driverSocket: THREE.Object3D;
  readonly wheels: { steer: THREE.Object3D; roll: THREE.Object3D; radius: number; rest: THREE.Quaternion }[];
  readonly rearContacts: THREE.Vector3[];
  readonly footprint: {halfWidth:number;halfLength:number};
  private paint: THREE.MeshStandardMaterial[] = [];
  private tailLights: THREE.MeshStandardMaterial[] = [];

  constructor(root: THREE.Object3D) {
    this.root = root;
    const bounds=new THREE.Box3().setFromObject(root,true);
    this.footprint={halfWidth:Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x)),
      halfLength:Math.max(Math.abs(bounds.min.z),Math.abs(bounds.max.z))};
    const required = (name: string) => {
      const node = root.getObjectByName(name);
      if (!node) throw new Error(`Vehicle asset is missing ${name}`);
      return node;
    };
    this.body = required('Body');
    this.driverSocket = required('DriverSocket');
    this.wheels = ['FL', 'FR', 'RL', 'RR'].map(id => {
      const steer = required(`Steer_${id}`), roll = required(`Roll_${id}`);
      return { steer, roll, radius: Number(steer.userData.radius) || 0.3116, rest: steer.quaternion.clone() };
    });
    root.updateMatrixWorld(true);
    this.rearContacts = this.wheels.slice(2).map(wheel => {
      const p = root.worldToLocal(wheel.steer.getWorldPosition(new THREE.Vector3()));
      p.y = 0.025; return p;
    });
    const seen = new Set<THREE.Material>();
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!(mat instanceof THREE.MeshStandardMaterial) || seen.has(mat)) continue;
        seen.add(mat);
        if (mat.name === 'BMW_E30_M3_PAINT' || mat.name === 'SPIN_PAINT') this.paint.push(mat);
        if (mat.name === 'BMW_E30_M3_TAILLIGHT_REFLECTOR' || mat.name === 'SPIN_TAILLIGHT') this.tailLights.push(mat);
      }
    });
    if (!this.paint.length) throw new Error('Vehicle asset has no paint material');
  }

  setPaint(color: string) { this.paint.forEach(mat => mat.color.set(color)); }
  reset() {
    this.body.rotation.z = 0;
    this.wheels.forEach(w => { w.roll.rotation.x = 0; w.steer.quaternion.copy(w.rest); });
  }
  update(state: CarState, dt: number) {
    this.body.rotation.z = THREE.MathUtils.damp(this.body.rotation.z,
      THREE.MathUtils.clamp(-state.yawRate * state.speed * 0.0012, -0.045, 0.045), 7, dt);
    const forwardSpeed = state.vx * Math.sin(state.yaw) + state.vz * Math.cos(state.yaw);
    for (let i = 0; i < this.wheels.length; i++) {
      const wheel = this.wheels[i];
      wheel.steer.quaternion.copy(wheel.rest);
      if (i < 2) wheel.steer.rotateY(state.steering * 0.4);
      const slipSpeed = i >= 2 && specialBurnout(state) ? 22
        : i >= 2 && state.slip > 0.18 ? Math.max(Math.abs(forwardSpeed), state.speed * 1.6) : forwardSpeed;
      wheel.roll.rotation.x = (wheel.roll.rotation.x + slipSpeed * dt / wheel.radius) % (Math.PI * 2);
    }
    this.tailLights.forEach(m => { m.emissiveIntensity = 0.22; });
  }
}
