import test from 'node:test';
import assert from 'node:assert/strict';
import { wallClearance } from '../src/collision.ts';
import { createCar, stepCar, FIXED_STEP, RUN_SECONDS, PIT_RADIUS } from '../src/physics.ts';
const idle = { throttle: 0, brake: 0, steer: 0, handbrake: false };
const spin = { throttle: 1, brake: 0, steer: 0.85, handbrake: true };
function run(s: ReturnType<typeof createCar>, seconds: number, controls = spin, timed = true) {
  for (let i = 0; i < Math.ceil(seconds / FIXED_STEP); i++) stepCar(s, controls, FIXED_STEP, true, timed);
  return s;
}
test('stationary car stays still and cannot earn passive points', () => {
  const s = run(createCar(), 10, idle);
  assert.equal(s.speed, 0); assert.equal(s.score, 0); assert.equal(s.tyres, 100);
});
test('throttle moves forward; brake slows; reverse works from rest', () => {
  const s = run(createCar(), 1, { ...idle, throttle: 1 });
  assert.ok(s.speed > 8); const speed = s.speed;
  run(s, 0.25, { ...idle, brake: 1 }); assert.ok(s.speed < speed);
  const reverse = run(createCar(), 1, { ...idle, brake: 1 });
  assert.ok(reverse.vx * Math.sin(reverse.yaw) + reverse.vz * Math.cos(reverse.yaw) < 0);
});
test('spin is controllable and rewards complete doughnuts', () => {
  const s = run(createCar(), 15);
  assert.ok(s.doughnuts >= 2, `Expected 2 doughnuts, got ${s.doughnuts}`);
  assert.ok(s.score > 1000); assert.ok(s.hype > 0); assert.ok(s.tyres < 100);
  assert.ok(s.speed > 3); assert.ok(Math.hypot(s.x, s.z) < PIT_RADIUS - 3);
});
test('left and right steering produce symmetric movement', () => {
  const left = createCar(), right = createCar(); left.yaw = right.yaw = 0;
  run(left, 5, { ...spin, steer: 1 }); run(right, 5, { ...spin, steer: -1 });
  assert.ok(Math.abs(left.x + right.x) < 1e-8);
  assert.ok(Math.abs(left.z - right.z) < 1e-8);
});
test('wall collision contains the car and breaks combo', () => {
  const s = createCar();
  Object.assign(s, { x: PIT_RADIUS - 2.50, vx: 20, yaw: Math.PI / 2, hype: 90, combo: 4, score: 5000 });
  stepCar(s, idle, FIXED_STEP);
  assert.ok(wallClearance(s,s.footprint)>=-1e-5);
  assert.ok(s.hit); assert.equal(s.hype, 0); assert.ok(s.score < 5000); assert.equal(s.combo, 1);
});
test('90-second run ends exactly and stops changing', () => {
  const s = run(createCar(), 100);
  assert.equal(s.time, RUN_SECONDS);
  const snapshot = structuredClone(s); run(s, 3);
  assert.deepEqual(s, snapshot);
  for (const value of Object.values(s)) if (typeof value === 'number') assert.ok(Number.isFinite(value));
});
test('free spin continues beyond the session clock', () => {
  const s = run(createCar(), 95, idle, false); assert.ok(s.time > RUN_SECONDS);
});
test('late tyre pop awards finale once; early pop does not', () => {
  const s = run(createCar(), 8); s.time = 75; s.tyres = 0.001;
  const before = s.score; stepCar(s, spin, FIXED_STEP);
  assert.ok(s.burst); assert.ok(s.finale); assert.ok(s.score - before >= 2500);
  const after = s.score; stepCar(s, spin, FIXED_STEP);
  assert.ok(s.score - after < 100);
  const early = run(createCar(), 8); early.tyres = 0.001; stepCar(early, spin, FIXED_STEP);
  assert.ok(early.burst); assert.equal(early.finale, false);
});
test('invalid time steps cannot poison simulation', () => {
  const s = createCar(), copy = { ...s };
  for (const dt of [NaN, Infinity, -1, 0]) stepCar(s, spin, dt);
  assert.deepEqual(s, copy);
});
