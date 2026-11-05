import test from 'node:test';
import assert from 'node:assert/strict';
import {createCar,stepCar,requestPerch,FIXED_STEP} from '../src/physics.ts';
import {stepCrewReward,CREW_REWARD} from '../src/crew-reward.ts';
import {requestFriend} from '../src/friend-challenge.ts';
import {routineTiming} from '../src/routines.ts';

const spin={throttle:1,brake:0,steer:.85,handbrake:true};
for(const direction of [-1,1])test(`three real clean doughnuts trigger exactly one automatic passenger stunt (${direction})`,()=>{
  const s=createCar();s.perch.routine=3;
  let triggered=false;
  for(let i=0;i<3600;i++){
    stepCar(s,{...spin,steer:.85*direction},FIXED_STEP,true,false);
    if(s.doughnuts<3)assert.equal(s.duo.phase,'riding');
    if(s.duo.phase!=='riding'){
      assert.equal(s.doughnuts,3);assert.equal(s.duo.routine,3);
      assert.equal(s.friend.phase,'seated');assert.equal(requestFriend(s),false);
      assert.ok(requestPerch(s,false));triggered=true;break;
    }
  }
  assert.ok(triggered);
});
for(let routine=0;routine<5;routine++)test(`crew routine ${routine} climbs, holds briefly, reverses and requires three fresh circles`,()=>{
  const s=createCar();s.perch.routine=routine;s.speed=7;
  for(let i=0;i<3;i++)stepCrewReward(s,FIXED_STEP,true,true,90);
  assert.equal(s.duo.phase,'climbing');
  const timing=routineTiming(routine);
  for(let i=0;i<Math.ceil(timing.exit/FIXED_STEP)+1;i++)stepCrewReward(s,FIXED_STEP,true,false,90);
  assert.equal(s.duo.phase,'holding');assert.equal(s.duo.pose,1);
  for(let i=0;i<Math.ceil((CREW_REWARD.hold+timing.return)/FIXED_STEP)+3;i++)stepCrewReward(s,FIXED_STEP,true,true,90);
  assert.equal(s.duo.phase,'riding');assert.equal(s.duo.pose,0);assert.equal(s.duo.completed,1);
  assert.equal(s.streetCred,30);assert.ok(s.duo.clean<3);
});
test('interrupted combos, a friend on foot, unavailable art and late session cannot spawn a stunt',()=>{
  for(const interruption of ['stop','gap','hit','foot'] as const){
    const s=createCar();s.speed=7;
    stepCrewReward(s,.01,true,true,90);stepCrewReward(s,.01,true,true,90);
    if(interruption==='stop')s.speed=0;
    if(interruption==='hit')s.hit=true;
    if(interruption==='foot')s.friend.phase='dancing';
    stepCrewReward(s,interruption==='gap'?2:.01,false,false,90);
    s.speed=7;s.hit=false;s.friend.phase='seated';
    stepCrewReward(s,.01,true,true,90);
    assert.equal(s.duo.phase,'riding');assert.equal(s.duo.clean,1);
  }
  const s=createCar();s.speed=7;s.duo.available=false;
  for(let i=0;i<3;i++)stepCrewReward(s,.01,true,true,90);
  assert.equal(s.duo.phase,'riding');assert.ok(s.duo.ready>0);
  s.duo.available=true;stepCrewReward(s,.01,true,false,1);
  assert.equal(s.duo.phase,'riding');
  stepCrewReward(s,.01,true,false,90);assert.equal(s.duo.phase,'climbing');
  const pose=s.duo.pose;stepCrewReward(s,.1,false,false,90);
  assert.equal(s.duo.phase,'riding');assert.equal(s.duo.pose,pose);
  assert.equal(s.duo.completed,0);assert.equal(s.streetCred,0);
});
test('an interrupted mid-climb reverses smoothly without awarding completion cred',()=>{
  const s=createCar();s.speed=7;s.perch.routine=4;
  for(let i=0;i<3;i++)stepCrewReward(s,FIXED_STEP,true,true,90);
  for(let i=0;i<120;i++)stepCrewReward(s,FIXED_STEP,true,false,90);
  const pose=s.duo.pose;
  stepCrewReward(s,FIXED_STEP,false,false,90);
  assert.equal(s.duo.phase,'returning');assert.ok(s.duo.pose<pose && s.duo.pose>0);
  for(let i=0;i<600;i++)stepCrewReward(s,FIXED_STEP,true,false,90);
  assert.equal(s.duo.phase,'riding');assert.equal(s.duo.completed,0);assert.equal(s.streetCred,0);
});
