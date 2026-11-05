import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, stepCar, requestPerch, FIXED_STEP, PERCH } from '../src/physics.ts';
import { PERCH_ROUTINES, routineTiming } from '../src/routines.ts';
import { perchSafety } from '../src/feedback.ts';
const input={throttle:1,brake:0,steer:.85,handbrake:true};
function advance(s: ReturnType<typeof createCar>, seconds: number) {
  for(let i=0;i<Math.ceil(seconds/FIXED_STEP);i++)stepCar(s,input,FIXED_STEP,true,false);
}
for(let routine=0;routine<PERCH_ROUTINES.length;routine++)test(`${PERCH_ROUTINES[routine]} uses its own climb/return timing and banks after re-entry`,()=>{
  const s=createCar();s.perch.routine=routine;advance(s,9);
  assert.ok(requestPerch(s,false));const timing=routineTiming(routine);
  advance(s,timing.exit/2);assert.equal(s.perch.phase,'climbing');assert.ok(Math.abs(s.perch.pose-.5)<.02);
  advance(s,timing.exit/2+PERCH.minHold+.2);assert.equal(s.perch.phase,'perched');assert.ok(s.perch.pending>0);
  const bonus=Math.floor(s.perch.pending);assert.ok(requestPerch(s,false));
  advance(s,timing.return/2);assert.equal(s.perch.phase,'returning');assert.equal(s.perch.totalBonus,0);
  advance(s,timing.return/2+FIXED_STEP);assert.equal(s.perch.phase,'driving');assert.equal(s.perch.totalBonus,bonus);
  assert.equal(s.perch.completed,1);
  s.perch.pose=1;s.perch.hold=timing.limit-timing.return-.5;
  assert.equal(perchSafety(s,false).timeWarning,true);
});
