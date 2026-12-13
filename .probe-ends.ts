import { Group } from 'three';
import { loadModelNode } from './scripts/load-model-node.mjs';
import { FriendRig } from './src/friend.ts';

// Limb lengths, the wing crouch (bonnet route at .84) and the seat (door route
// at 0), all in the friend's unmirrored local frame (+x outboard, +z nose).
const { scene, animations } = await loadModelNode('manuel'); scene.animations = animations;
const friend = new FriendRig((await loadModelNode('performer-manuel')).scene, scene);
const car = (await loadModelNode(process.argv[2] ?? 'e30')).scene; new Group().add(car, friend.root);
const socket = car.getObjectByName('DriverSocket')!;
car.updateMatrixWorld(true); friend.attach(socket); friend.reset();
friend.root.position.set(0, 0, 0); friend.root.quaternion.identity(); friend.root.scale.setScalar(1);
friend.root.updateMatrixWorld(true);
const perf: any = friend.performer, rig = perf.rig;
const names = ['Pelvis', 'Spine2', 'Head', 'LUpperArm', 'LForearm', 'LHand', 'RHand', 'LThigh', 'LCalf', 'LFoot', 'RFoot'];
const show = (label: string) => console.log(label, names.map(n => `${n}(${rig.position(n).toArray().map((v: number) => v.toFixed(2)).join(',')})`).join(' '));
rig.reset();
const d = (a: string, b: string) => rig.position(a).distanceTo(rig.position(b)).toFixed(3);
console.log('arm', d('LUpperArm', 'LForearm'), d('LForearm', 'LHand'), 'leg', d('LThigh', 'LCalf'), d('LCalf', 'LFoot'),
  'pelvis-spine2', d('Pelvis', 'Spine2'), 'spine2-shoulder', d('Spine2', 'LUpperArm'), 'rest pelvis y', rig.position('Pelvis').y.toFixed(3));
for (const [label, routine, pose] of [['crouch', 4, .84], ['seat', 3, 0]] as const) {
  perf.routine = routine; perf.update({ phase: 'perched', pose, hold: 0 }, true, routine); show(label);
}
console.log('contacts hands', JSON.stringify(perf.contacts.hands), 'feet', JSON.stringify(perf.contacts.feet), 'bonnetFeet', JSON.stringify(perf.contacts.bonnetFeet));
