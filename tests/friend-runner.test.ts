import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, stepCar, FIXED_STEP } from '../src/physics.ts';
import { stepCrewSpecial, CREW_SPECIALS, specialSmoke, BONNET_HOLD } from '../src/crew-special.ts';
import { RUNNER, FINALE_DANCE, runnerWindow, closingSpeed } from '../src/friend-runner.ts';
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
/** Step, tracking the largest per-step friend displacement while on foot.
 * Once boarded (past returnAt) they hold the door and ride at car speed. */
function run(s: Car, seconds: number, input: (s: Car) => typeof idle, stats = { step: 0 }) {
  for (let i = 0; i < Math.ceil(seconds / FIXED_STEP) && !s.failure.active; i++) {
    const before = { ...s.special.foot }, t = s.special.elapsed, w = runnerWindow(s.special.index);
    stepCar(s, input(s), FIXED_STEP);
    const f = s.special.foot;
    if (before.active && f.active && t > w.land && t <= w.returnAt && s.special.elapsed <= w.returnAt)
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

const cruiseAt = (v: number) => (c: Car) => ({ ...idle, throttle: Math.hypot(c.vx, c.vz) < v ? 1 : 0 });

test('the friend steps off a car that keeps cruising, with no ease-off prompt', () => {
  const s = show(1), w = runnerWindow(1);
  Object.assign(s, { vz: 9, speed: 9 });
  const events = new Set<string>(), stats = { step: 0 };
  let slowest = Infinity;
  for (let i = 0; i < 4 / FIXED_STEP && !s.failure.active; i++) {
    run(s, FIXED_STEP, cruiseAt(9), stats); events.add(s.event);
    slowest = Math.min(slowest, Math.hypot(s.vx, s.vz));
  }
  const f = s.special.foot;
  assert.equal(s.failure.active, false);
  assert.ok(slowest > 8, `the car never slowed (${slowest.toFixed(2)})`);
  assert.ok(s.special.elapsed > w.land, `the show ran on (${s.special.elapsed})`);
  assert.ok(f.active && Math.hypot(f.x - s.x, f.z - s.z) > 5, 'left standing while the car drove on');
  assert.ok(stats.step <= RUNNER.run * FIXED_STEP + 1e-9, 'no teleporting');
  assert.ok(![...events].some(e => /STOP|EASE OFF/.test(e)), [...events].join(' | '));
});

test('a friend left far behind walks all the way to a parked car and climbs in', () => {
  const s = show(1);
  run(s, 3.2, () => idle);
  s.x += 30;
  const car = { x: s.x, z: s.z }, f = s.special.foot, stats = { step: 0 };
  const start = Math.hypot(f.x - s.x, f.z - s.z);
  let seconds = 0;
  for (let i = 0; i < 25 / FIXED_STEP && s.special.active && !s.failure.active; i++) {
    run(s, FIXED_STEP, () => idle, stats); seconds += FIXED_STEP;
  }
  assert.ok(start > 25, `started far away (${start.toFixed(1)}m)`);
  assert.equal(s.failure.active, false);
  assert.equal(s.special.completed, 1, `walked over and boarded (${seconds.toFixed(1)}s)`);
  assert.ok(Math.hypot(s.x - car.x, s.z - car.z) < .05, 'the car never moved to fetch them');
  assert.ok(stats.step <= RUNNER.run * FIXED_STEP + 1e-9, 'walked, never teleported');
});

/** Run a show until the friend is home, out of range and dancing at the climb-in. */
function waitingFriend() {
  const s = show(1);
  run(s, 3.2, () => idle);
  s.x += 30;
  run(s, 8, () => idle);
  return s;
}

test('driving into a friend heading home cooks the run instead of picking them up', () => {
  const s = waitingFriend(), f = s.special.foot;
  Object.assign(s, { x: f.x, z: f.z - 5, yaw: 0, vx: 0, vz: 10, speed: 10 });
  let grabbed = false;
  for (let i = 0; i < 1.5 / FIXED_STEP && !s.failure.active; i++) {
    run(s, FIXED_STEP, cruiseAt(10)); grabbed ||= f.aboard;
  }
  assert.ok(s.failure.active, 'hit, not boarded');
  assert.equal(s.failure.reason, 'friend'); assert.equal(s.failure.friend, true);
  assert.equal(s.friend.phase, 'fallen');
  assert.equal(grabbed, false, 'never caught hold of a car bearing down on them');
});

test('closing speed tells a passing side from a bumper bearing down', () => {
  const pose = { x: 0, z: 0, yaw: 0 }, fp = { halfWidth: 1.02, halfLength: 2.45 };
  assert.ok(Math.abs(closingSpeed(pose, 0, 8, 0, fp, -2, 0)) < 1e-9, 'a side passing by');
  assert.ok(Math.abs(closingSpeed(pose, 0, 8, 0, fp, 0, 4) - 8) < 1e-9, 'the nose coming at them');
  assert.ok(closingSpeed(pose, 0, 8, 0, fp, 0, -4) < 0, 'the tail driving away');
});

test('a spinning tail swinging into a friend heading home cooks the run', () => {
  const s = waitingFriend(), f = s.special.foot;
  // Passenger-side rear quarter right beside them, swinging toward them at about 6 m/s.
  Object.assign(s, { x: f.x + 1.5, z: f.z + 2.3, yaw: 0, vx: 0, vz: 6, speed: 6, yawRate: 2.8 });
  assert.ok(closingSpeed(s, s.vx, s.vz, s.yawRate, s.footprint, f.x, f.z) > RUNNER.catchClosing);
  let grabbed = false;
  for (let i = 0; i < .6 / FIXED_STEP && !s.failure.active; i++) {
    stepCar(s, { ...idle, throttle: 1, steer: 1, handbrake: true }, FIXED_STEP); grabbed ||= f.aboard;
  }
  assert.equal(grabbed, false, 'never caught hold of a swinging tail');
  assert.ok(s.failure.active, 'the tail hit them'); assert.equal(s.failure.reason, 'friend');
});

/** Drive a scenario to the end of the show, recording how the pickup went. */
function pickup(s: Car, seconds: number, input: (s: Car) => typeof idle) {
  const f = s.special.foot, stats = { step: 0 };
  let slowest = Infinity, aboard = false, top = 0;
  for (let i = 0; i < seconds / FIXED_STEP && s.special.active && !s.failure.active; i++) {
    run(s, FIXED_STEP, input, stats);
    if (!aboard) slowest = Math.min(slowest, Math.hypot(s.vx, s.vz));
    aboard ||= f.aboard; if (!aboard) top = Math.max(top, f.speed);
  }
  return { ...stats, slowest, aboard, top };
}

test('a car nosing slowly up to a friend heading home is boarded without stopping', () => {
  const s = waitingFriend(), f = s.special.foot;
  Object.assign(s, { x: f.x, z: f.z - 8, yaw: 0, vx: 0, vz: 2.5, speed: 2.5 });
  const r = pickup(s, 10, cruiseAt(2.5));
  assert.equal(s.failure.active, false);
  assert.ok(r.aboard, 'hopped in at the door');
  assert.equal(s.special.completed, 1, 'boarded and finished the show');
  assert.ok(r.slowest > 2, `the car never stopped (${r.slowest.toFixed(2)})`);
  assert.ok(r.step <= RUNNER.sprint * FIXED_STEP + 1e-9, 'no teleporting on foot');
});

test('a friend runs round a car passing driver-side and hops in the passenger door', () => {
  const s = waitingFriend(), f = s.special.foot;
  // Driver's side (car-local +X) faces the friend.
  Object.assign(s, { x: f.x - 2.2, z: f.z - 12, yaw: 0, vx: 0, vz: 4, speed: 4 });
  const r = pickup(s, 12, cruiseAt(4));
  assert.equal(s.failure.active, false);
  assert.ok(r.aboard, 'hopped in at the door');
  assert.equal(s.special.completed, 1);
  assert.ok(r.slowest > 3.5, `the car kept going (${r.slowest.toFixed(2)})`);
  assert.ok(r.top <= RUNNER.sprint + 1e-9, `human sprint at most (${r.top.toFixed(2)})`);
  assert.ok(r.step <= RUNNER.sprint * FIXED_STEP + 1e-9, 'ran, never teleported');
});

test('a friend heads for a car cruising slowly nearby and catches it without it stopping', () => {
  const s = waitingFriend(), f = s.special.foot;
  // Driver's side faces them, 6m away, heading along +z at 2 m/s.
  Object.assign(s, { x: f.x - 6, z: f.z, yaw: 0, vx: 0, vz: 2, speed: 2 });
  const r = pickup(s, 12, cruiseAt(2));
  assert.equal(s.failure.active, false);
  assert.equal(s.special.completed, 1, 'they ran over and hopped in');
  assert.ok(r.slowest > 1.5, `the car kept rolling (${r.slowest.toFixed(2)})`);
  assert.ok(r.step <= RUNNER.sprint * FIXED_STEP + 1e-9, 'ran, never teleported');
});

test('a friend near a car doing doughnuts runs to the door and hops in at a human pace', () => {
  const s = waitingFriend(), f = s.special.foot;
  Object.assign(s, { x: f.x + 5, z: f.z, yaw: 0, vx: 0, vz: 0, speed: 0 });
  const spin = () => ({ ...idle, throttle: 1, steer: 1, handbrake: true });
  let seconds = 0;
  const r = pickup(s, 15, () => { seconds += FIXED_STEP; return spin(); });
  assert.equal(s.failure.active, false);
  assert.ok(r.aboard, `hopped in mid-doughnut (${seconds.toFixed(1)}s)`);
  assert.equal(s.special.completed, 1);
  assert.ok(r.top <= RUNNER.sprint + 1e-9, `human sprint at most (${r.top.toFixed(2)})`);
  assert.ok(r.step <= RUNNER.sprint * FIXED_STEP + 1e-9, 'ran, never teleported or leapt');
});

test('a friend caught at the front of a left-hand doughnut climbs aboard and finishes', () => {
  const s = waitingFriend(), f = s.special.foot;
  Object.assign(s, { x: f.x + 5, z: f.z, yaw: 0, vx: 0, vz: 0, speed: 0 });
  // The bonnet climb holds the show at the climb-in, so allow for it.
  const r = pickup(s, 15 + BONNET_HOLD, () => ({ ...idle, throttle: 1, steer: -1, handbrake: true }));
  assert.equal(s.failure.active, false);
  assert.ok(r.aboard, 'boards instead of staying magnetized to the bumper');
  assert.equal(s.special.completed, 1, 'the climb ends inside the car');
});

test('a friend pinned at the front bumper climbs the bonnet and goes in through the window', () => {
  const s = waitingFriend(), f = s.special.foot;
  // Nose dead on, slow enough to push them rather than hit them.
  Object.assign(s, { x: f.x, z: f.z - 4, yaw: 0, vx: 0, vz: 1.5, speed: 1.5 });
  let bonnet = false;
  for (let i = 0; i < 16 / FIXED_STEP && s.special.active && !s.failure.active; i++) {
    run(s, FIXED_STEP, cruiseAt(1.5)); bonnet ||= f.bonnet;
  }
  assert.equal(s.failure.active, false);
  assert.ok(bonnet, 'climbed onto the bonnet');
  assert.equal(s.special.completed, 1, 'climbed in through the window and finished the show');
});

test('a car passing too fast to grab neither picks the friend up nor hits them', () => {
  const s = waitingFriend(), w = runnerWindow(1), f = s.special.foot;
  Object.assign(s, { x: f.x + 3.2, z: f.z - 20, yaw: 0, vx: 0, vz: 14, speed: 14 });
  let grabbed = false;
  for (let i = 0; i < 3 / FIXED_STEP && !s.failure.active; i++) {
    run(s, FIXED_STEP, cruiseAt(14)); grabbed ||= f.aboard;
  }
  assert.equal(s.failure.active, false, 'kept clear of a car too fast to grab');
  assert.equal(grabbed, false);
  assert.ok(Math.abs(s.special.elapsed - w.returnAt) < 1e-9, 'still waiting to board');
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
