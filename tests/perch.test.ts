import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, stepCar, requestPerch, perchBlockReason, FIXED_STEP, PERCH, RUN_SECONDS, PIT_RADIUS, type CarState, type Input } from '../src/physics.ts';

const spin: Input = { throttle: 1, brake: 0, steer: 0.85, handbrake: true };
const idle: Input = { throttle: 0, brake: 0, steer: 0, handbrake: false };
function run(s: CarState, seconds: number, controls = spin, timed = true, assists = true) {
  for (let i = 0; i < Math.ceil(seconds / FIXED_STEP); i++) stepCar(s, controls, FIXED_STEP, assists, timed);
  return s;
}
function ready(steer = 0.85, assists = true) {
  const s = run(createCar(), 9, { ...spin, steer }, true, assists);
  assert.equal(perchBlockReason(s), null);
  return s;
}
test('requires a sustained moving spin and rejects stationary/button-spam farming', () => {
  const s = createCar();
  for (let i = 0; i < 100; i++) assert.equal(requestPerch(s), false);
  run(s, 2); assert.equal(requestPerch(s), false);
  assert.equal(s.perch.completed, 0); assert.equal(s.perch.totalBonus, 0);
  const charged = ready();
  run(charged, 0.1, { ...spin, steer: -0.85 });
  assert.ok(perchBlockReason(charged)); assert.equal(charged.perch.stable, 0);
});
test('close-edge stunts are allowed; worn tyres and session end still gate entry', () => {
  const base = ready();
  const edge=structuredClone(base);edge.x=PIT_RADIUS-8;edge.z=0;
  assert.equal(requestPerch(edge),true);
  for (const change of [{ tyres: 12 }, { burst: true }, { time: 89 }, { time: 90 }]) {
    const s = structuredClone(base); Object.assign(s, change); assert.equal(requestPerch(s), false);
  }
  base.time = 120; assert.equal(requestPerch(base, false), true);
});
test('both spin directions remain moving with controls released or contradictory while perched', () => {
  for (const steer of [-0.85, 0.85]) for (const assists of [true, false]) {
    const a = ready(steer, assists), b = structuredClone(a);
    assert.equal(requestPerch(a), true); assert.equal(requestPerch(b), true);
    run(a, 3, idle, true, assists);
    run(b, 3, { throttle: 0, brake: 1, steer: -steer, handbrake: false }, true, assists);
    assert.deepEqual(a, b);
    assert.equal(a.perch.phase, 'perched'); assert.ok(a.speed > 3);
    assert.ok(a.perch.pending > 0); assert.equal(a.perch.totalBonus, 0);
  }
});
test('banks exactly once and only after full re-entry; a fresh spin is required for another attempt', () => {
  const s = ready(); requestPerch(s); run(s, 3, idle);
  const pending = Math.floor(s.perch.pending);
  assert.ok(pending > 0); assert.equal(s.perch.completed, 0);
  assert.equal(requestPerch(s), true);
  run(s, PERCH.returnSeconds / 2, idle);
  assert.equal(s.perch.totalBonus, 0); assert.equal(s.perch.phase, 'returning');
  for (let i = 0; i < 30; i++) assert.equal(requestPerch(s), false);
  run(s, PERCH.returnSeconds / 2 + FIXED_STEP, idle);
  assert.equal(s.perch.totalBonus, pending); assert.equal(s.perch.completed, 1);
  assert.equal(s.perch.phase, 'driving'); assert.equal(s.perch.pose, 0);
  assert.equal(requestPerch(s), false);
  run(s, 1, idle); assert.equal(s.perch.totalBonus, pending);
  run(s, 8); assert.equal(requestPerch(s), true);
});
test('aborting the climb has no bonus and cannot instantly start another', () => {
  const s = ready(); requestPerch(s); run(s, 0.25, idle); requestPerch(s);
  run(s, 1, idle);
  assert.equal(s.perch.totalBonus, 0); assert.equal(s.perch.completed, 0);
  assert.equal(s.perch.phase, 'driving'); assert.equal(requestPerch(s), false);
});
test('overholding loses pending points once and returns control', () => {
  const s = ready(); requestPerch(s); run(s, PERCH.maxHold + 1, idle);
  assert.equal(s.perch.phase, 'driving'); assert.equal(s.perch.pose, 0);
  assert.equal(s.perch.pending, 0); assert.equal(s.perch.totalBonus, 0);
  assert.equal(s.perch.failed, 1); assert.equal(s.perch.completed, 0);
});
test('wall impact during re-entry cancels the bank', () => {
  const s = ready(); requestPerch(s); run(s, 3, idle); requestPerch(s);
  Object.assign(s, { x: PIT_RADIUS - 2.50, z: 0, vx: 20, vz: 0, yaw: Math.PI / 2 });
  stepCar(s, idle, FIXED_STEP);
  assert.ok(s.hit); assert.equal(s.perch.pending, 0); assert.ok(s.perch.bailed);
  run(s, 1, idle);
  assert.equal(s.perch.totalBonus, 0); assert.equal(s.perch.failed, 1);
  assert.ok(s.failure.active);assert.equal(s.score,0);assert.equal(s.streetCred,0);
  assert.equal(s.perch.phase, 'returning');
});
test('wall contact still cancels a perch when the impact penalty is on cooldown', () => {
  const s = ready(); requestPerch(s); run(s, 3, idle);
  Object.assign(s, { x: PIT_RADIUS - 2.50, z: 0, vx: 20, vz: 0, yaw: Math.PI / 2, collisionCooldown: 1 });
  stepCar(s, idle, FIXED_STEP);
  assert.equal(s.hit, true);
  assert.equal(s.perch.failed, 1); assert.equal(s.perch.pending, 0);
  assert.equal(s.failure.active, true);assert.equal(s.failure.reason,'wall');
  assert.match(s.event, /COOKED/);
});
test('tyre pop cancels a live perch without erasing the independent finale bonus', () => {
  const s = ready(); requestPerch(s); run(s, 2.5, idle);
  s.time = 75; s.tyres = 0.001;
  const before = s.score; stepCar(s, idle, FIXED_STEP);
  assert.ok(s.burst); assert.ok(s.finale); assert.ok(s.score - before >= 2500);
  assert.equal(s.perch.pending, 0); assert.equal(s.perch.failed, 1);
  run(s, 1, idle); assert.equal(s.perch.totalBonus, 0);
});
test('session end clears an unbanked perch and freezes all nested state', () => {
  const s = ready(); requestPerch(s); run(s, 2.5, idle);
  s.time = RUN_SECONDS - FIXED_STEP / 2;
  stepCar(s, idle, FIXED_STEP);
  assert.equal(s.time, RUN_SECONDS); assert.equal(s.perch.phase, 'driving');
  assert.equal(s.perch.pending, 0); assert.equal(s.perch.totalBonus, 0);
  const snapshot = structuredClone(s); run(s, 1);
  assert.deepEqual(s, snapshot); assert.equal(requestPerch(s), false);
});
test('zero / invalid delta freezes a live perch and restarting creates independent state', () => {
  const s = ready(); requestPerch(s); run(s, 2.5, idle);
  const snapshot = structuredClone(s);
  for (const dt of [0, NaN, Infinity, -1]) stepCar(s, idle, dt);
  assert.deepEqual(s, snapshot);
  const fresh = createCar();
  assert.notEqual(fresh.perch, s.perch); assert.equal(fresh.perch.phase, 'driving');
  assert.equal(fresh.perch.pending, 0); assert.equal(fresh.perch.completed, 0);
});
