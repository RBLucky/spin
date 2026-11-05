import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, stepCar, requestPerch, FIXED_STEP, RUN_SECONDS } from '../src/physics.ts';
import { FRIEND, requestFriend, stepFriend, friendBlockReason, friendClearance } from '../src/friend-challenge.ts';
import { effectiveInput } from '../src/feedback.ts';

const spin={throttle:1,brake:0,steer:.85,handbrake:true};
function advance(s: ReturnType<typeof createCar>, seconds: number) {
  for(let i=0;i<Math.ceil(seconds/FIXED_STEP);i++)stepCar(s,spin,FIXED_STEP);
}
function dancing() {
  const s=createCar();s.yaw=0;assert.ok(requestFriend(s));advance(s,FRIEND.exitSeconds+.02);
  assert.equal(s.friend.phase,'dancing');return s;
}
test('friend exit gates, holds car still, blocks stunts and rejects button spam',()=>{
  for(const patch of [{speed:1},{yawRate:.2},{x:17},{tyres:20},{burst:true}]) {
    const s=createCar();Object.assign(s,patch);assert.equal(requestFriend(s),false);
  }
  const s=createCar();assert.equal(requestFriend(s,10),false);assert.ok(requestFriend(s));
  assert.equal(requestFriend(s),false);assert.equal(requestPerch(s),false);
  const before={x:s.x,z:s.z,yaw:s.yaw};advance(s,1);
  assert.deepEqual({x:s.x,z:s.z,yaw:s.yaw},before);
  assert.equal(s.speed,0);assert.equal(s.score,0);
  assert.deepEqual(effectiveInput(s,spin),{throttle:0,brake:1,steer:0,handbrake:true});
});
for(const direction of [-1,1])test(`two clean positional orbits bank once, direction ${direction}`,()=>{
  const s=dancing(),f=s.friend;
  f.x=0;f.z=0;s.x=7;s.z=0;f.lastBearing=0;s.combo=3;
  for(let i=1;i<=1000;i++) {
    const previous={x:s.x,z:s.z,yaw:s.yaw},a=i/1000*Math.PI*4*direction;
    s.x=Math.cos(a)*7;s.z=Math.sin(a)*7;s.speed=7;s.slip=.4;s.hit=false;s.yaw=-a;
    stepFriend(s,.015,previous);
  }
  assert.equal(f.completed,1);assert.equal(f.outcome,'success');
  assert.equal(s.score,FRIEND.bonus*3);assert.equal(f.totalBonus,s.score);
  stepFriend(s,1,{x:s.x,z:s.z,yaw:s.yaw});assert.equal(f.completed,1);
});
test('car yaw, orbit oscillation and an interrupted slide cannot farm laps',()=>{
  const s=dancing(),f=s.friend;f.x=0;f.z=0;s.x=7;s.z=0;f.lastBearing=0;
  s.speed=7;s.slip=.4;
  for(let i=0;i<1200;i++) {
    const previous={x:s.x,z:s.z,yaw:s.yaw};
    s.yaw+=.05;stepFriend(s,FIXED_STEP,previous);
  }
  assert.equal(f.angle,0);
  for(let i=0;i<1200;i++) {
    const previous={x:s.x,z:s.z,yaw:s.yaw},a=.3*Math.sin(i*.04);
    s.x=7*Math.cos(a);s.z=7*Math.sin(a);stepFriend(s,FIXED_STEP,previous);
  }
  assert.ok(f.angle<1);assert.equal(f.completed,0);
  f.angle=8;s.slip=0;stepFriend(s,FIXED_STEP,{x:s.x,z:s.z,yaw:s.yaw});
  assert.equal(f.angle,0);assert.equal(f.laps,0);
});
test('swept bumper contact stops car, clears trick progress and loses attempt once',()=>{
  const s=dancing(),f=s.friend;f.x=0;f.z=0;
  s.x=5;s.z=0;s.yaw=0;s.combo=4;s.hype=80;s.tricks.angle=4;s.tricks.links=2;
  stepFriend(s,.02,{x:-5,z:0,yaw:0});
  assert.equal(f.phase,'fallen');assert.equal(f.outcome,'contact');assert.equal(f.failed,1);
  assert.ok(s.failure.active);assert.equal(s.failure.reason,'friend');
  assert.equal(s.speed,0);assert.equal(s.combo,1);assert.equal(s.tricks.angle,0);assert.equal(s.tricks.links,0);
  assert.equal(s.score,0);assert.equal(s.streetCred,0);assert.equal(requestFriend(s),false);
  assert.ok(friendClearance(s.x,s.z,s.yaw,f)>0);
  stepFriend(s,.02,{x:s.x,z:s.z,yaw:s.yaw});assert.equal(f.failed,1);
});
test('rotating bumper sweep catches contact even with clear endpoints',()=>{
  const s=dancing(),f=s.friend;f.x=0;f.z=3.2;s.x=0;s.z=0;s.yaw=1.2;
  assert.ok(friendClearance(0,0,-1.2,f)>0);assert.ok(friendClearance(0,0,1.2,f)>0);
  stepFriend(s,.02,{x:0,z:0,yaw:-1.2});assert.equal(f.outcome,'contact');
});
test('pickup uses passenger-side approach, holds still and restores repeatable challenge',()=>{
  const s=dancing(),f=s.friend;f.phase='waiting';f.outcome='success';f.completed=1;
  s.speed=0;s.yawRate=0;
  assert.equal(friendBlockReason(s),null);
  s.yaw=Math.PI;assert.match(friendBlockReason(s)!,/PASSENGER SIDE/);
  s.yaw=0;assert.ok(requestFriend(s));const x=s.x,z=s.z;
  advance(s,FRIEND.enterSeconds);assert.equal(f.phase,'seated');
  assert.equal(s.x,x);assert.equal(s.z,z);assert.equal(f.completed,1);
  assert.ok(requestFriend(s));assert.equal(f.outcome,'none');assert.equal(f.angle,0);assert.equal(f.completed,1);
});
test('timeout, session boundary, invalid delta and reset settle predictably',()=>{
  const s=dancing();s.friend.elapsed=FRIEND.seconds-.001;
  stepFriend(s,.01,{x:s.x,z:s.z,yaw:s.yaw});assert.equal(s.friend.outcome,'timeout');assert.equal(s.friend.failed,1);
  for(const phase of ['exiting','dancing','entering'] as const) {
    const c=createCar();c.friend.phase=phase;c.time=RUN_SECONDS-FIXED_STEP/2;
    stepCar(c,spin,FIXED_STEP);
    assert.equal(c.friend.phase,phase==='entering'?'seated':'waiting');
    const frozen=structuredClone(c);advance(c,1);assert.deepEqual(c,frozen);
    assert.equal(requestFriend(c,0),false);
  }
  const paused=dancing(),snapshot=structuredClone(paused);
  for(const dt of [0,-1,Infinity,NaN])stepCar(paused,spin,dt);
  assert.deepEqual(paused,snapshot);
  assert.equal(createCar().friend.completed,0);
  assert.notEqual(createCar().friend,paused.friend);
});
