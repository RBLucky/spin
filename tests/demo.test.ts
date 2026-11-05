import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, stepCar, FIXED_STEP, RUN_SECONDS, PIT_RADIUS } from '../src/physics.ts';
import { demoInput } from '../src/demo.ts';

test('the complete demonstration banks its perch attempts and ends without an active stunt', () => {
  for (const assists of [true, false]) {
    const state = createCar();
    let sawClimb = false, sawPerch = false, sawReturn = false;
    for (let i = 0; i < RUN_SECONDS / FIXED_STEP + 1; i++) {
      stepCar(state, demoInput(state), FIXED_STEP, assists, true);
      sawClimb ||= state.perch.phase === 'climbing';
      sawPerch ||= state.perch.phase === 'perched';
      sawReturn ||= state.perch.phase === 'returning';
      assert.ok(Math.hypot(state.x, state.z) <= PIT_RADIUS - 2.8 + 1e-8);
      for (const value of [...Object.values(state), ...Object.values(state.perch)]) {
        if (typeof value === 'number') assert.ok(Number.isFinite(value));
      }
    }
    assert.ok(sawClimb && sawPerch && sawReturn);
    assert.ok(state.perch.completed >= 1, `No banked perch with assists=${assists}`);
    assert.equal(state.perch.failed, 0);
    assert.ok(state.perch.totalBonus > 0);
    assert.equal(state.time, RUN_SECONDS);
    assert.equal(state.perch.phase, 'driving');
    assert.equal(state.perch.pending, 0);
  }
});
