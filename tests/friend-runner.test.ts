import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, stepCar, FIXED_STEP } from '../src/physics.ts';
import { stepCrewSpecial, CREW_SPECIALS, specialSmoke } from '../src/crew-special.ts';
import { RUNNER, FINALE_DANCE, runnerWindow } from '../src/friend-runner.ts';
import { cookRun } from '../src/run-failure.ts';

type Car = ReturnType<typeof createCar>;
const idle = { throttle: 0, brake: 0, steer: 0, handbrake: false };
function show(index: number) {
  const s = createCar(); s.boundary = { kind: 'circle', radius: 1000 }; s.yaw = 0;
  s.score = 1000; s.special.started = index;
  stepCrewSpecial(s, .01, true, 90);
  assert.equal(s.special.active, true); assert.equal(s.special.index, index);
  return s;
}
/** Step, tracking the largest per-step friend displacement once on foot. */
function run(s: Car, seconds: number, input: (s: Car) => typeof idle, stats = { step: 0 }) {
  for (let i = 0; i < Math.ceil(seconds / FIXED_STEP) && !s.failure.active; i++) {
    const before = { ...s.special.foot };
    stepCar(s, input(s), FIXED_STEP);
    const f = s.special.foot;
    if (before.active && f.active && s.special.elapsed > runnerWindow(s.special.index).land)
      stats.step = Math.max(stats.step, Math.hypot(f.x - before.x, f.z - before.z));
  }
  return stats;
}

test('friend walks each grounded show at human pace beside a parked car', () => {
  for (const [index, slack] of [[1, .1], [2, 4]] as const) {
    const s = show(index), stats = { step: 0 };
    let top = 0, seconds = 0;
    for (let i = 0; i < (CREW_SPECIALS[index].seconds + slack) / FIXED_STEP && s.special.active; i++) {
      run(s, FIXED_STEP, () => idle, stats); top = Math.max(top, s.special.foot.speed); seconds += FIXED_STEP;
    }
    assert.equal(s.failure.active, false);
    assert.equal(s.special.active, false, `${index}: show completes (${seconds.toFixed(2)}s)`);
    assert.ok(top <= RUNNER.run + 1e-9, `${index}: top speed ${top}`);
    assert.ok(stats.step <= RUNNER.run * FIXED_STEP + 1e-9, `${index}: no teleporting`);
  }
});

test('finale friend dances in front of the car until the smoke covers it, then boards on time', () => {
  const s = show(4), stats = { step: 0 };
  let danced = false, seconds = 0;
  while (s.special.active && seconds < 20) {
    run(s, FIXED_STEP, () => idle, stats); seconds += FIXED_STEP;
    const f = s.special.foot, t = s.special.elapsed;
    if (s.special.active && t > FINALE_DANCE.from + .4 && t < FINALE_DANCE.to - .3) {
      const ahead = (f.x - s.x) * Math.sin(s.yaw) + (f.z - s.z) * Math.cos(s.yaw);
      assert.ok(ahead > s.footprint.halfLength, `in front of the car at ${t.toFixed(2)}`);
      assert.ok(f.speed < .05, `standing on the spot while dancing at ${t.toFixed(2)}`);
      danced = true;
    }
  }
  assert.ok(danced); assert.equal(s.failure.active, false);
  assert.ok(seconds < CREW_SPECIALS[4].seconds + .05, `finale ran ${seconds.toFixed(2)}s`);
  assert.ok(stats.step <= RUNNER.run * FIXED_STEP + 1e-9, 'no sliding or teleporting');
  const cover = createCar(); Object.assign(cover.special, { active: true, index: 4, elapsed: FINALE_DANCE.to });
  assert.ok(specialSmoke(cover) > .995, 'the dance lasts until full smoke cover');
});

test('driving into the friend on foot cooks the run', () => {
  const s = show(1); run(s, 3.2, () => idle);
  const f = s.special.foot;
  assert.ok(f.exposed);
  Object.assign(s, { x: f.x, z: f.z - 5, yaw: 0, vx: 0, vz: 12 });
  run(s, 1, () => ({ ...idle, throttle: 1 }));
  assert.ok(s.failure.active); assert.equal(s.failure.reason, 'friend');
  assert.equal(s.failure.friend, true); assert.equal(s.friend.phase, 'fallen');
});

test('friend dodges a car they can see coming', () => {
  const s = show(1); run(s, 3.2, () => idle);
  assert.ok(s.special.foot.exposed);
  const f = s.special.foot, start = { x: f.x, z: f.z }, stats = { step: 0 };
  Object.assign(s, { x: f.x, z: f.z - 14, yaw: 0, vx: 0, vz: 8 });
  run(s, 3, () => ({ ...idle, throttle: .4 }), stats);
  assert.equal(s.failure.active, false);
  assert.ok(Math.hypot(f.x - start.x, f.z - start.z) > 1, 'friend stepped out of the path');
  assert.ok(stats.step <= RUNNER.dodge * FIXED_STEP + 1e-9);
});

test('friend walks back to a car parked far away, with no stop prompt and no teleport', () => {
  const s = show(1); run(s, 3.2, () => idle);
  s.x += 7;
  const stats = { step: 0 }, events = new Set<string>();
  for (let i = 0; i < 20 / FIXED_STEP && s.special.active && !s.failure.active; i++) {
    run(s, FIXED_STEP, () => idle, stats); events.add(s.event);
  }
  assert.equal(s.failure.active, false);
  assert.equal(s.special.completed, 1);
  assert.ok(stats.step <= RUNNER.run * FIXED_STEP + 1e-9, 'the friend never closes at car speed');
  assert.ok(![...events].some(e => /STOP|EASE OFF/.test(e)), [...events].join(' | '));
});

test('the friend waits for the car to ease off before stepping out', () => {
  const s = show(1), w = runnerWindow(1);
  Object.assign(s, { vz: 9, speed: 9 });
  const cruise = (c: Car) => ({ ...idle, throttle: Math.hypot(c.vx, c.vz) < 9 ? 1 : 0 });
  const events = new Set<string>();
  for (let i = 0; i < 4 / FIXED_STEP && !s.failure.active; i++) { stepCar(s, cruise(s), FIXED_STEP); events.add(s.event); }
  assert.equal(s.failure.active, false);
  assert.ok(s.special.elapsed <= w.leave + 1e-9, `held at ${s.special.elapsed}`);
  assert.equal(s.special.foot.active, false, 'still on the sill');
  assert.ok([...events].some(e => /LET YOUR FRIEND OUT/.test(e)), [...events].join(' | '));
  const stats = run(s, 4, c => ({ ...idle, brake: Math.hypot(c.vx, c.vz) > .3 ? 1 : 0 }));
  assert.equal(s.failure.active, false);
  assert.ok(s.special.elapsed > w.land, `show carries on once the car is slow (${s.special.elapsed})`);
  assert.ok(stats.step <= RUNNER.run * FIXED_STEP + 1e-9, 'no teleporting');
});

test('a friend climbing in holds the door instead of gliding after a car that pulls away', () => {
  const s = show(1), w = runnerWindow(1);
  for (let i = 0; i < 20 / FIXED_STEP && s.special.elapsed <= w.returnAt + .05; i++) run(s, FIXED_STEP, () => idle);
  assert.ok(s.special.elapsed > w.returnAt && s.special.elapsed < w.attachAt - .7);
  const f = s.special.foot;
  const local = () => {
    const c = Math.cos(s.yaw), n = Math.sin(s.yaw), dx = f.x - s.x, dz = f.z - s.z;
    return { x: dx * c - dz * n, z: dx * n + dz * c };
  };
  const grip = local();
  run(s, .6, () => ({ ...idle, throttle: 1 }));
  assert.equal(s.failure.active, false);
  assert.ok(Math.hypot(s.vx, s.vz) > 1, 'the car pulled away');
  const now = local();
  assert.ok(Math.hypot(now.x - grip.x, now.z - grip.z) < 1e-6, 'the friend rides with the car');
});

test('hitting a wall while the friend is on foot does not hurt them', () => {
  const s = show(1); run(s, 3.2, () => idle);
  assert.ok(s.special.foot.exposed);
  cookRun(s, 'wall');
  assert.ok(s.failure.active); assert.equal(s.failure.reason, 'wall');
  assert.equal(s.failure.friend, false);
  assert.notEqual(s.friend.phase, 'fallen');
});

test('driving into a wall far from the friend on foot is a normal wall tap', () => {
  const s = show(1); run(s, 3.2, () => idle);
  assert.ok(s.special.foot.exposed);
  s.boundary = { kind: 'circle', radius: 14 };
  Object.assign(s, { x: 0, z: 10, yaw: 0, vx: 0, vz: 8, speed: 8 });
  let hit = false;
  for (let i = 0; i < 1.2 / FIXED_STEP && !s.failure.active; i++) {
    stepCar(s, { ...idle, throttle: 1 }, FIXED_STEP); hit ||= s.hit;
  }
  assert.ok(hit, 'the car reached the wall');
  assert.equal(s.failure.active, false);
  assert.notEqual(s.friend.phase, 'fallen');
  assert.equal(s.special.active, true, 'the show carries on');
});
