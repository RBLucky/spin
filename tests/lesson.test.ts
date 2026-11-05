
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, stepCar, FIXED_STEP } from '../src/physics.ts';
import { FirstDrive } from '../src/lesson.ts';
import { withTimeout } from '../src/loading.ts';

test('first-drive lesson progresses with real driving, finishes, and resets', () => {
  const car = createCar(), lesson = new FirstDrive();
  lesson.reset(car);
  const input = { throttle: 1, brake: 0, steer: 1, handbrake: true };
  for (let i = 0; i < 25 / FIXED_STEP && lesson.step < 4; i++) {
    stepCar(car, input, FIXED_STEP, true, false);
    lesson.update(car, input, FIXED_STEP);
  }
  assert.equal(lesson.step, 4);
  assert.ok(car.doughnuts > 0);
  lesson.reset(car);
  assert.equal(lesson.step, 0);
});
test('idle or paused lessons do not advance and guidance matches the device', () => {
  const car = createCar(), lesson = new FirstDrive();
  const input = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  for (let i = 0; i < 300; i++) lesson.update(car, input, FIXED_STEP);
  assert.equal(lesson.step, 0);
  car.speed = 5; input.throttle = 1;
  for (const dt of [0, -1, NaN]) lesson.update(car, input, dt);
  assert.equal(lesson.step, 0);
  assert.match(lesson.text('keyboard')[1], /W/);
  assert.match(lesson.text('gamepad')[1], /RT/);
  assert.match(lesson.text('touch')[1], /GO/);
});
test('loading reports a stalled asset, preserves real failures, and accepts successful loads', async () => {
  assert.equal(await withTimeout(Promise.resolve(42), 'car', 100), 42);
  await assert.rejects(withTimeout(Promise.reject(new Error('Missing model')), 'car', 100), /Missing model/);
  await assert.rejects(withTimeout(new Promise(() => {}), 'The E30', 10), /The E30 took too long/);
});
