// Limb-order audit for every authored choreography on one car.
// Reports crossed hands/feet, knees that bend to the rear and hip angles outside
// a human range. It checks poses only; it is not a collision solver.
//   node --experimental-strip-types scripts/check-limb-order.mjs [car] [--json file] [--only names]
// DRIVER_MODEL and PERFORMER_MODEL override the driver and friend models.
import { writeFileSync } from 'node:fs';
import { Group } from 'three';
import { loadModelNode } from './load-model-node.mjs';
import { DriverRig } from '../src/driver.ts';
import { FriendRig } from '../src/friend.ts';
import { createCar, stepCar, FIXED_STEP } from '../src/physics.ts';
import { CREW_SPECIALS } from '../src/crew-special.ts';
import { requestFriend } from '../src/friend-challenge.ts';

const args = process.argv.slice(2);
const option = name => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
const jsonPath = option('--json');
// --only "driver routine 3,friend challenge" keeps sequences whose names contain one listed part.
const only = option('--only')?.split(',').map(part => part.trim()).filter(Boolean);
const carId = args.find((arg, i) => !arg.startsWith('--') && !['--json', '--only'].includes(args[i - 1])) ?? 'e30';
const driverId = process.env.DRIVER_MODEL ?? 'performer-eric';
const friendId = process.env.PERFORMER_MODEL ?? 'performer-manuel';
// Metres for hand/foot order, sine of the knee bend, degrees for the hips.
const LIMIT = { order: 0, knee: -.05, flex: [-35, 150], abduction: [-40, 75] };
const DEG = 180 / Math.PI;
const idle = { throttle: 0, brake: 0, steer: 0, handbrake: false };

/** Pelvis-relative values in the rig's own, unmirrored working frame. */
function measure(rig) {
  const p = name => rig.position(name);
  const left = p('LThigh').sub(p('RThigh')).normalize();
  const shoulders = p('LUpperArm').sub(p('RUpperArm')).normalize();
  const up = p('Spine').sub(p('Pelvis'));
  up.addScaledVector(left, -up.dot(left)).normalize();
  const forward = left.clone().cross(up);
  // Positive values bend the joint the anatomical way.
  const bend = (a, b, c, axis) => {
    const u = p(b).sub(p(a)), v = p(c).sub(p(b));
    return u.clone().cross(v).dot(axis) / (u.length() * v.length());
  };
  const hip = (side, outward) => {
    const thigh = p(`${side}Calf`).sub(p(`${side}Thigh`)).normalize();
    return [Math.atan2(thigh.dot(forward), -thigh.dot(up)) * DEG,
      Math.asin(Math.max(-1, Math.min(1, outward * thigh.dot(left)))) * DEG];
  };
  const [flexL, abductionL] = hip('L', 1), [flexR, abductionR] = hip('R', -1);
  return {
    feet: p('LFoot').sub(p('RFoot')).dot(left),
    hands: p('LHand').sub(p('RHand')).dot(shoulders),
    kneeL: bend('LThigh', 'LCalf', 'LFoot', left),
    kneeR: bend('RThigh', 'RCalf', 'RFoot', left),
    elbowL: -bend('LUpperArm', 'LForearm', 'LHand', shoulders),
    elbowR: -bend('RUpperArm', 'RForearm', 'RHand', shoulders),
    flexL, flexR, abductionL, abductionR,
  };
}
const hipMargin = (flex, abduction) => Math.min(flex - LIMIT.flex[0], LIMIT.flex[1] - flex,
  abduction - LIMIT.abduction[0], LIMIT.abduction[1] - abduction);
/** A negative margin is a failure. */
const CHECKS = {
  'feet crossed': r => r.feet - LIMIT.order,
  'hands crossed': r => r.hands - LIMIT.order,
  'left knee reversed': r => r.kneeL - LIMIT.knee,
  'right knee reversed': r => r.kneeR - LIMIT.knee,
  'left hip range': r => hipMargin(r.flexL, r.abductionL),
  'right hip range': r => hipMargin(r.flexR, r.abductionR),
};
const KEYS = ['feet', 'hands', 'kneeL', 'kneeR', 'elbowL', 'elbowR', 'flexL', 'flexR', 'abductionL', 'abductionR'];
const results = [];
function record(name, unit, run) {
  if (only && !only.some(part => name.includes(part))) return;
  const rows = [];
  run((t, rig) => rows.push({ t, ...measure(rig) }));
  const ranges = Object.fromEntries(KEYS.map(key => {
    let min = Infinity, max = -Infinity, at = 0;
    for (const row of rows) {
      if (row[key] < min) { min = row[key]; at = row.t; }
      max = Math.max(max, row[key]);
    }
    return [key, { min, max, at }];
  }));
  const fails = [];
  for (const [check, margin] of Object.entries(CHECKS)) {
    let from, to, worst;
    const close = () => { if (from !== undefined) fails.push({ check, from, to, worst }); from = undefined; };
    for (const row of rows) {
      const value = margin(row);
      if (value >= 0) { close(); continue; }
      if (from === undefined) { from = row.t; worst = value; }
      to = row.t; worst = Math.min(worst, value);
    }
    close();
  }
  results.push({ name, unit, samples: rows.length, ranges, fails });
}

const world = new Group(), carRoot = new Group();
carRoot.add((await loadModelNode(carId)).scene);
world.add(carRoot); world.updateMatrixWorld(true);
const socket = carRoot.getObjectByName('DriverSocket');
if (!socket) throw new Error(`${carId} has no DriverSocket`);
const place = s => { carRoot.position.set(s.x, 0, s.z); carRoot.rotation.y = s.yaw; world.updateMatrixWorld(true); };

const driver = new DriverRig((await loadModelNode(driverId)).scene);
socket.add(driver.root);
for (let routine = 0; routine < 5; routine++) record(`driver routine ${routine}`, 'pose', add => {
  const perch = { ...createCar().perch, phase: 'climbing' };
  driver.reset();
  for (let i = 0; i <= 100; i++) { perch.pose = i / 100; driver.update(perch, true, routine); add(i / 100, driver.rig); }
});
// Seat the driver again before the friend fits his contacts, as in the game.
driver.reset(); driver.update(createCar().perch, true, 0);

const donor = await loadModelNode('manuel');
donor.scene.animations = donor.animations;
const friend = new FriendRig((await loadModelNode(friendId)).scene, donor.scene);
world.add(friend.root); friend.attach(socket);
const rig = friend.performer.rig;
const fresh = () => { const s = createCar(); s.yaw = 0; place(s); friend.reset(); friend.update(s, 0, false); return s; };

for (let routine = 0; routine < 5; routine++) record(`friend routine ${routine}`, 'pose', add => {
  const s = fresh();
  Object.assign(s.duo, { phase: 'climbing', routine, pose: 0, elapsed: 0 });
  for (let i = 0; i <= 100; i++) {
    s.duo.pose = i / 100; s.duo.elapsed = i / 100;
    friend.update(s, FIXED_STEP, false); add(i / 100, rig);
  }
});

const challenge = fresh();
if (!requestFriend(challenge)) throw new Error('The F challenge did not start');
record('friend challenge exit', 'progress', add => {
  for (let i = 0; challenge.friend.phase === 'exiting' && i < 120 * 30; i++) {
    stepCar(challenge, idle, FIXED_STEP, true, false); place(challenge);
    friend.update(challenge, FIXED_STEP, false);
    if (challenge.friend.phase === 'exiting') add(challenge.friend.progress, rig);
  }
});
record('friend challenge entry', 'progress', add => {
  Object.assign(challenge.friend, { phase: 'entering', progress: 0 });
  for (let i = 0; i <= 120; i++) {
    challenge.friend.progress = i / 120;
    friend.update(challenge, FIXED_STEP, false); add(i / 120, rig);
  }
});

for (const [index, show] of CREW_SPECIALS.entries()) record(`show ${index} ${show.name}`, 's', add => {
  const s = fresh();
  Object.assign(s.special, { active: true, index, elapsed: 0, started: index + 1,
    originX: s.x, originZ: s.z, yaw: s.yaw, vx: 0, vz: 0 });
  for (let i = 0; s.special.active && i < 120 * 30; i++) {
    stepCar(s, idle, FIXED_STEP, true, false); place(s);
    friend.update(s, FIXED_STEP, false);
    if (s.special.active && i % 2 === 0) add(s.special.elapsed, rig);
  }
});

const fixed = (v, digits = 2) => Number.isFinite(v) ? v.toFixed(digits) : '-';
console.log(`Limb order · ${carId} · driver ${driverId} · friend ${friendId}`);
console.log('Pass: hands and feet never cross; knee bend sine >= -0.05; hip flexion -35…150°; abduction -40…75°.');
for (const r of results) {
  const g = r.ranges;
  const low = (a, b) => Math.min(g[a].min, g[b].min), high = (a, b) => Math.max(g[a].max, g[b].max);
  console.log(`${r.name.padEnd(30)} feet ${fixed(g.feet.min)}@${fixed(g.feet.at)}`
    + ` hands ${fixed(g.hands.min)}@${fixed(g.hands.at)} knee ${fixed(low('kneeL', 'kneeR'))}`
    + ` elbow ${fixed(low('elbowL', 'elbowR'))} flex ${fixed(low('flexL', 'flexR'), 0)}…${fixed(high('flexL', 'flexR'), 0)}`
    + ` abd ${fixed(low('abductionL', 'abductionR'), 0)}…${fixed(high('abductionL', 'abductionR'), 0)}`);
  for (const f of r.fails) console.log(`    FAIL ${f.check} · ${r.unit} ${fixed(f.from)}–${fixed(f.to)} · worst ${fixed(f.worst)}`);
}
const failing = results.filter(r => r.fails.length);
console.log(failing.length ? `RESULT: FAIL · ${failing.length} of ${results.length} sequences`
  : `RESULT: PASS · ${results.length} sequences`);
if (jsonPath) writeFileSync(jsonPath, JSON.stringify({ car: carId, driver: driverId, friend: friendId, limits: LIMIT, results }, null, 1));
process.exitCode = failing.length ? 1 : 0;
