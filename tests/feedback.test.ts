import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, PERCH, PIT_RADIUS, RUN_SECONDS } from '../src/physics.ts';
import { drivingTip, effectiveInput, perchSafety } from '../src/feedback.ts';
import { digitalSteering, stickSteering, steeringPercent } from '../src/controls.ts';
import { PerspectiveCamera, Vector3 } from 'three';

test('keyboard and gamepad steering agree with a rear chase camera and the HUD', () => {
  // Project a small positive yaw from behind the +Z-facing car: it must appear to the left.
  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 3, -9); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const projected = new Vector3(Math.sin(0.1), 0, Math.cos(0.1)).project(camera);
  assert.ok(projected.x < 0);
  assert.equal(digitalSteering(true, false), 1);
  assert.equal(stickSteering(-1), 1);
  assert.equal(digitalSteering(false, true), -1);
  assert.equal(stickSteering(1), -1);
  assert.equal(digitalSteering(true, true), 0);
  assert.ok(steeringPercent(1) < 50); assert.ok(steeringPercent(-1) > 50);
});
test('gamepad dead zone ignores noise and ramps continuously to full steering', () => {
  for (const axis of [0, -0.1, 0.15, -0.15, NaN]) assert.equal(stickSteering(axis), null);
  assert.ok(Math.abs(stickSteering(0.1501)!) < 0.001);
  assert.equal(stickSteering(2), -1);
  assert.equal(stickSteering(-2), 1);
});
test('input feedback shows the active control latch and restores manual input after a bail', () => {
  const s = createCar();
  const manual = { throttle: 0, brake: 1, steer: -1, handbrake: false };
  assert.deepEqual(effectiveInput(s, manual), manual);
  Object.assign(s.perch, { phase: 'perched', pose: 1, hold: 3, lockedSteer: 0.85 });
  const actual = effectiveInput(s, manual);
  assert.equal(actual.throttle, 1); assert.equal(actual.brake, 0); assert.equal(actual.handbrake, true);
  assert.ok(actual.steer > 0 && actual.steer < 0.85);
  s.perch.bailed = true;
  assert.deepEqual(effectiveInput(s, manual), manual);
});
test('perch wall warning allows return travel before the old proximity meter is urgent', () => {
  const s = createCar(); s.x = PIT_RADIUS - 2.8 - 5; s.speed = 8;
  Object.assign(s.perch, { phase: 'perched', pose: 1, hold: 2 });
  assert.ok(perchSafety(s, true).wallWarning);
  s.x = 0; assert.equal(perchSafety(s, true).wallWarning, false);
});
test('perch deadline warning covers re-entry, session expiry and untimed practice', () => {
  const s = createCar();
  Object.assign(s.perch, { phase: 'perched', pose: 1, hold: PERCH.maxHold - 1 });
  assert.ok(perchSafety(s, false).timeWarning);
  s.perch.hold = 2; s.time = RUN_SECONDS - 0.5;
  assert.equal(perchSafety(s, true).remaining, 0.5);
  assert.ok(perchSafety(s, true).timeWarning);
  assert.equal(perchSafety(s, false).timeWarning, false);
});
test('coach adapts controls to the device and prioritises recovery over trick prompts', () => {
  const s = createCar();
  assert.match(drivingTip(s, 'keyboard', true).text, /W \+ A/);
  assert.match(drivingTip(s, 'gamepad', true).text, /RT/);
  assert.match(drivingTip(s, 'touch', true).text, /GO/);
  s.tricks.lastDirection = 1; s.collisionCooldown = 0.8;
  assert.equal(drivingTip(s, 'keyboard', true).title, 'RESET YOUR LINE');
  s.collisionCooldown = 0; s.speed = 8;
  Object.assign(s.perch, { phase: 'perched', pose: 1, hold: 2 });
  s.x = PIT_RADIUS - 2.8 - 2;
  assert.equal(drivingTip(s, 'keyboard', true).title, 'EDGE BONUS');
});
