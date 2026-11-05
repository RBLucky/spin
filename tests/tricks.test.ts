import test from 'node:test';
import assert from 'node:assert/strict';
import { createTricks, stepTricks, SWITCHBACK, type TrickState } from '../src/tricks.ts';
import { createCar, stepCar, FIXED_STEP, RUN_SECONDS } from '../src/physics.ts';

function circle(t: TrickState, direction: number, seconds = 4) {
  let loops = 0, links = 0;
  const steps = Math.round(seconds / FIXED_STEP);
  const yawRate = direction * (Math.PI * 2 + 1e-6) / seconds;
  for (let i = 0; i < steps; i++) {
    const result = stepTricks(t, yawRate, true, false, FIXED_STEP);
    loops += Number(result.doughnut); links += Number(result.linked);
  }
  return { loops, links };
}
test('a Switchback needs complete circles in opposite directions, not steering taps', () => {
  for (const direction of [-1, 1]) {
    const t = createTricks();
    assert.deepEqual(circle(t, direction), { loops: 1, links: 0 });
    for (let i = 0; i < 100; i++) stepTricks(t, i % 2 ? 1 : -1, true, false, FIXED_STEP);
    assert.equal(t.links, 0);
    assert.deepEqual(circle(t, -direction), { loops: 1, links: 1 });
    assert.equal(t.links, 1);
  }
});
test('repeating the same circle earns doughnuts without farming links', () => {
  const t = createTricks();
  for (let i = 0; i < 5; i++) assert.deepEqual(circle(t, 1), { loops: 1, links: 0 });
  assert.equal(t.links, 0);
});
test('a short transition preserves the link; a long slide gap breaks it', () => {
  for (const gap of [0.75, SWITCHBACK.gap + 0.1]) {
    const t = createTricks(); circle(t, 1);
    for (let i = 0; i < Math.ceil(gap / FIXED_STEP); i++) stepTricks(t, 0, false, false, FIXED_STEP);
    circle(t, -1);
    assert.equal(t.links, gap < SWITCHBACK.gap ? 1 : 0);
  }
});
test('wall/stop interruption clears progress but preserves already earned totals', () => {
  const t = createTricks(); circle(t, 1); circle(t, -1);
  assert.equal(t.links, 1);
  stepTricks(t, 1, true, true, FIXED_STEP);
  assert.equal(t.angle, 0); assert.equal(t.lastDirection, 0);
  circle(t, 1); assert.equal(t.links, 1);
});
test('the opposite circle must finish within the link window', () => {
  const t = createTricks(); circle(t, 1);
  assert.deepEqual(circle(t, -1, SWITCHBACK.window + 1), { loops: 1, links: 0 });
});
test('invalid or paused steps leave all recognition state untouched', () => {
  const t = createTricks(); circle(t, 1);
  const snapshot = structuredClone(t);
  for (const dt of [0, -1, NaN, Infinity]) stepTricks(t, -1, true, true, dt);
  assert.deepEqual(t, snapshot);
});
test('actual car physics banks a Switchback in both directions and assist settings', () => {
  for (const assists of [true, false]) for (const initial of [-1, 1]) {
    const s = createCar();
    for (let i = 0; i < 20 / FIXED_STEP && s.tricks.links === 0; i++) {
      const direction = s.doughnuts > 0 ? -initial : initial;
      stepCar(s, { throttle: 1, brake: 0, steer: direction, handbrake: true }, FIXED_STEP, assists);
      assert.equal(s.hit, false);
    }
    assert.equal(s.tricks.links, 1);
    assert.equal(s.doughnuts, 2);
    assert.ok(s.tricks.totalBonus >= SWITCHBACK.bonus);
    assert.match(s.event, /^SWITCHBACK/);
    assert.ok(s.score >= s.tricks.totalBonus);
    const total = s.tricks.totalBonus;
    s.time = RUN_SECONDS;
    const snapshot = structuredClone(s);
    stepCar(s, { throttle: 1, brake: 0, steer: initial, handbrake: true }, FIXED_STEP, assists);
    assert.deepEqual(s, snapshot);
    assert.equal(s.tricks.totalBonus, total);
    assert.equal(createCar().tricks.links, 0);
  }
});
