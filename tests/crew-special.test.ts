import test from 'node:test';
import assert from 'node:assert/strict';
import {createCar,stepCar,selectRoutine,requestPerch,perchBlockReason,FIXED_STEP} from '../src/physics.ts';
import {stepCrewSpecial,CREW_SPECIALS,specialLocked,specialSmoke} from '../src/crew-special.ts';
import {stepCrewReward} from '../src/crew-reward.ts';
import {showRate,showStyle} from '../src/show-score.ts';
import {requestFriend} from '../src/friend-challenge.ts';
import {audioMix} from '../src/audio-mix.ts';
import {cookRun} from '../src/run-failure.ts';

const spin={throttle:1,brake:0,steer:.85,handbrake:true};
const idle={throttle:0,brake:0,steer:0,handbrake:false};
test('Q-style selection wraps and queues mid-animation without changing the active route',()=>{
  const s=createCar();s.duo.available=false;
  selectRoutine(s,3);
  for(let i=0;i<1080;i++)stepCar(s,spin,FIXED_STEP,true,false);
  assert.equal(requestPerch(s,false),true);
  selectRoutine(s,4);assert.equal(s.perch.routine,3);assert.equal(s.selectedRoutine,4);
  for(let i=0;i<60;i++)stepCar(s,idle,FIXED_STEP,true,false);
  assert.equal(requestPerch(s,false),true);
  for(let i=0;i<240;i++)stepCar(s,spin,FIXED_STEP,true,false);
  assert.equal(s.perch.phase,'driving');assert.equal(s.perch.routine,4);
  selectRoutine(s,5);assert.equal(s.selectedRoutine,0);
  selectRoutine(s,NaN);assert.equal(s.selectedRoutine,0);
});
test('all crossed thresholds queue once, survive score loss, cycle five shows and reset per run',()=>{
  const s=createCar();s.score=5500;s.speed=7;
  stepCrewSpecial(s,.01,false,Infinity);
  assert.equal(s.special.queued,5);assert.equal(s.special.nextScore,6000);
  s.score=2000;stepCrewSpecial(s,.01,false,Infinity);
  s.score=5500;stepCrewSpecial(s,.01,false,Infinity);assert.equal(s.special.queued,5);
  for(let index=0;index<5;index++){
    stepCrewSpecial(s,1.1,true,Infinity);
    assert.equal(s.special.index,index);assert.equal(s.special.active,true);
    for(let t=0;t<CREW_SPECIALS[index].seconds+.1;t+=.1)stepCrewSpecial(s,.1,false,Infinity);
    assert.equal(s.special.active,false);
  }
  assert.equal(s.special.completed,5);
  assert.equal(s.streetCred,165);
  s.score=6000;stepCrewSpecial(s,1.1,true,Infinity);
  assert.equal(s.special.index,0);assert.equal(s.special.started,6);
  assert.equal(createCar().special.queued,0);
});
test('three-clean reward wins simultaneous eligibility; queued point show waits for the same performer',()=>{
  const s=createCar();s.speed=7;s.score=1000;
  for(let i=0;i<3;i++)stepCrewReward(s,.01,true,true,90);
  stepCrewSpecial(s,.01,true,90);
  assert.equal(s.duo.phase,'climbing');assert.equal(s.special.active,false);assert.equal(s.special.queued,1);
  for(let i=0;i<600;i++)stepCrewReward(s,FIXED_STEP,true,false,90);
  stepCrewSpecial(s,.01,true,90);assert.equal(s.special.active,true);
  assert.equal(s.duo.completed,1);
  for(let i=0;i<3;i++)stepCrewReward(s,.01,true,true,90);
  assert.ok(s.duo.ready>0);assert.equal(s.duo.phase,'riding');
  for(let i=0;i<980;i++)stepCrewSpecial(s,FIXED_STEP,true,90);
  stepCrewReward(s,.01,true,false,90);assert.equal(s.duo.phase,'climbing');
});
test('burnout ignores contradictory driving, holds still, conceals, reveals and returns forward control',()=>{
  const a=createCar();a.speed=7;a.vz=7;a.yaw=0;a.score=1000;a.special.started=4;
  stepCrewSpecial(a,.01,true,90);
  assert.equal(specialLocked(a),true);assert.equal(requestFriend(a),false);assert.equal(requestPerch(a),false);
  const b=structuredClone(a);
  for(let i=0;i<16/FIXED_STEP+1;i++){
    stepCar(a,idle,FIXED_STEP,true,false);
    stepCar(b,{throttle:1,brake:1,steer:-1,handbrake:true},FIXED_STEP,true,false);
    if(i<16/FIXED_STEP-1){
      assert.equal(specialLocked(a),true,'takeover must last through the complete re-entry');
      assert.equal(a.special.completed,0);
      assert.deepEqual(a,b);
      assert.equal(a.score,1000,'takeover must not farm driving points');
    }
    if(a.special.elapsed>2&&a.special.elapsed<10)assert.equal(a.speed,0);
    if(a.special.elapsed>8&&a.special.elapsed<9.5){
      assert.equal(specialSmoke(a),1);assert.ok(audioMix(a,idle).tyreGain>.2);
    }
  }
  assert.equal(specialLocked(a),false);assert.ok(a.vz>9.8,'handoff is approximately 36 km/h');assert.equal(specialSmoke(a),0);
  assert.ok(a.z>24 && a.z<24.4,'twenty-metre launch follows the braking distance');
  const yaw=a.yaw;
  for(let i=0;i<80;i++)stepCar(a,spin,FIXED_STEP,true,false);
  assert.notEqual(a.yaw,yaw);
});
test('late session, unavailable crew, active challenge and blocked finale retain rewards without starting',()=>{
  for(const blocked of ['late','art','foot','wall']){
    const s=createCar();s.score=1000;s.speed=7;s.special.started=4;
    if(blocked==='art')s.duo.available=false;
    if(blocked==='foot')s.friend.phase='dancing';
    if(blocked==='wall')s.x=27;
    stepCrewSpecial(s,.01,true,blocked==='late'?10:90);
    assert.equal(s.special.active,false,blocked);assert.equal(s.special.queued,1);
  }
});
test('fast finale reserves its whole launch corridor before taking control',()=>{
  const s=createCar();s.score=1000;s.speed=7;s.vz=7;s.yaw=0;s.special.started=4;
  s.obstacles=[{id:'launch-blocker',x:0,z:18,halfWidth:2,halfLength:1,yaw:0}];
  stepCrewSpecial(s,.01,true,90);
  assert.equal(s.special.active,false);assert.equal(s.special.queued,1);
  s.obstacles=[];
  stepCrewSpecial(s,.01,true,90);
  assert.equal(specialLocked(s),true);
});
test('exposed point-show contact cooks the run and prevents subsequent rewards',()=>{
  const s=createCar();s.score=3200;s.streetCred=50;
  stepCrewSpecial(s,.01,true,90);assert.equal(s.special.active,true);
  cookRun(s,'obstacle');assert.equal(s.failure.friend,true);
  assert.equal(s.score,0);assert.equal(s.streetCred,0);assert.equal(s.special.queued,0);
  const before=structuredClone(s);
  stepCrewSpecial(s,1,true,90);stepCar(s,spin,FIXED_STEP);
  assert.deepEqual(s,before);
});
test('danger and showmanship dominate score; clean close-edge entries are allowed',()=>{
  const centre=createCar();Object.assign(centre,{speed:8,slip:.5,yawRate:1});
  const edge=structuredClone(centre);edge.x=27;
  assert.ok(showRate(edge)>showRate(centre));
  edge.perch.stable=3;assert.equal(perchBlockReason(edge,false),null);
  const baseline=showRate(edge);
  Object.assign(edge.perch,{phase:'perched',pose:1,routine:4});
  assert.ok(showRate(edge)>baseline);assert.ok(showStyle(edge).ridiculousness>.8);
});
