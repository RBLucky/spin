import test from 'node:test';
import assert from 'node:assert/strict';
import {createCar,stepCar,requestPerch,FIXED_STEP} from '../src/physics.ts';
import {requestFriend,stepFriend} from '../src/friend-challenge.ts';
import {wallClearance,sweepCollision,DEFAULT_FOOTPRINT} from '../src/collision.ts';
const idle={throttle:0,brake:0,steer:0,handbrake:false};

for(const actor of ['driver','friend','both'] as const)test(`a gentle wall graze ejects ${actor} even on collision cooldown`,()=>{
  const s=createCar();
  Object.assign(s,{x:29.54,z:0,yaw:Math.PI/2,vx:.3,speed:.3,score:8000,streetCred:130,collisionCooldown:1});
  if(actor!=='friend'){s.perch.phase='returning';s.perch.pose=.3;}
  if(actor!=='driver'){s.duo.phase='holding';s.duo.pose=1;}
  stepCar(s,idle,FIXED_STEP);
  assert.equal(s.failure.active,true);assert.equal(s.failure.reason,'wall');
  assert.equal(s.failure.driver,actor!=='friend');assert.equal(s.failure.friend,actor!=='driver');
  assert.equal(s.score,0);assert.equal(s.streetCred,0);assert.equal(s.failure.lostScore,8000);
  assert.equal(requestPerch(s),false);assert.equal(requestFriend(s),false);
  const frozen=structuredClone(s);
  for(let i=0;i<240;i++)stepCar(s,idle,FIXED_STEP);
  assert.deepEqual(s,frozen);assert.equal(createCar().failure.active,false);
});
test('seated wall contact loses combo but does not kill the run',()=>{
  const s=createCar();Object.assign(s,{x:29.54,z:0,yaw:Math.PI/2,vx:.3,score:1000,streetCred:80,hype:50});
  stepCar(s,idle,FIXED_STEP);
  assert.ok(s.hit);assert.equal(s.failure.active,false);assert.equal(s.streetCred,80);
  assert.ok(s.score>0&&s.score<1000);assert.ok(wallClearance(s,s.footprint)>-1e-5);
});
test('sweeps catch rotated corners and narrow obstacles between clear endpoints',()=>{
  const box=DEFAULT_FOOTPRINT;
  const hit=sweepCollision({x:-7,z:0,yaw:0},{x:7,z:0,yaw:0},box,
    [{id:'equipment',x:0,z:0,yaw:.6,halfWidth:.15,halfLength:.7}]);
  assert.equal(hit?.kind,'obstacle');assert.ok(hit!.x<0);
  const start={x:29.45,z:0,yaw:0},end={...start,yaw:Math.PI};
  assert.ok(wallClearance(start,box)>0);assert.ok(wallClearance(end,box)>0);
  assert.equal(sweepCollision(start,end,box,[])?.kind,'wall');
  const s=createCar();s.perch.phase='perched';s.perch.pose=1;s.perch.bailed=true;
  s.obstacles=[{id:'equipment',x:1.1,z:0,yaw:0,halfWidth:.2,halfLength:.5}];
  stepCar(s,idle,FIXED_STEP);assert.equal(s.failure.reason,'obstacle');assert.ok(s.failure.active);
});
for(const phase of ['dancing','waiting'] as const)test(`${phase} friend contact is fatal once and wipes points and street cred`,()=>{
  const s=createCar();s.friend.phase=phase;s.friend.x=0;s.friend.z=0;
  Object.assign(s,{x:6,z:0,yaw:0,score:9000,streetCred:150,vx:2});
  stepFriend(s,.02,{x:-6,z:0,yaw:0});
  assert.equal(s.friend.phase,'fallen');assert.equal(s.failure.reason,'friend');
  assert.equal(s.failure.lostCred,150);assert.equal(s.score,0);assert.equal(s.streetCred,0);
  assert.ok(s.x<0,'stop at first contact, not the far side of the person');
  const frozen=structuredClone(s);stepFriend(s,.02,{x:s.x,z:s.z,yaw:s.yaw});assert.deepEqual(s,frozen);
});
