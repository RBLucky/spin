import test from 'node:test';
import assert from 'node:assert/strict';
import { CrowdLife, CROWD_COUNT, inGate } from '../src/crowd-life.ts';
import { createCar } from '../src/physics.ts';

test('independent spectators visibly jump and become more animated during a show', () => {
  const calm=new CrowdLife(), show=new CrowdLife(), idle=createCar(), car=createCar();
  car.hype=100;car.perch.pose=1;
  let airborne=0, anticipation=0;
  for(let i=0;i<600;i++){
    calm.update(1/30,idle,true);show.update(1/30,car,true);
    airborne=Math.max(airborne,show.people.filter(p=>p.bounce>.2).length);
    anticipation=Math.max(anticipation,show.people.filter(p=>p.crouch>.5).length);
  }
  assert.equal(show.people.length,CROWD_COUNT);
  assert.ok(new Set(show.people.map(p=>p.phase)).size>200);
  const reactions=(life:CrowdLife)=>life.people.filter(p=>['cheer','clap','jump'].includes(p.mood)).length;
  assert.ok(reactions(show)>reactions(calm)+60);
  assert.ok(airborne>12 && anticipation>5,'visible flight and planted anticipation');
  assert.ok(show.people.every(p=>p.radius>35 && !inGate(p.angle)));
  const frozen=JSON.stringify(show);
  for(const dt of [0,-1,NaN])show.update(dt,car,true);
  assert.equal(JSON.stringify(show),frozen);
});

test('visitors reach toward the pit, are intercepted once and return on independent schedules',()=>{
  const life=new CrowdLife(),car=createCar(),visited=life.incidents.map(()=>new Set<string>());
  for(let i=0;i<90*30;i++){
    life.update(1/30,car,true);
    life.incidents.forEach((g,index)=>{
      visited[index].add(g.phase);
      assert.ok(g.radius>=32.88 && g.radius<=38);
      assert.ok(g.guardRadius>=32.2 && g.guardRadius<=33.8);
      assert.ok(g.strikes<=g.attempt);
      if(['reach','warn','slap'].includes(g.phase))assert.ok(Math.abs(g.radius-g.guardRadius-.68)<.001);
    });
  }
  for(const phases of visited)assert.deepEqual(phases,new Set(['waiting','approach','reach','warn','slap','retreat']));
  assert.ok(life.incidents.every(g=>g.strikes>=1));
  assert.notEqual(life.incidents[0].elapsed,life.incidents[1].elapsed);
});

test('menu stays incident-free; a nearby spinning car attracts rather than cancels an encounter',()=>{
  const life=new CrowdLife(),car=createCar();
  for(let i=0;i<1000;i++)life.update(.1,car,false);
  assert.ok(life.incidents.every(g=>g.phase==='waiting' && g.elapsed===0));
  const gate=life.incidents[0];
  car.x=Math.sin(gate.angle)*30;car.z=Math.cos(gate.angle)*30;car.speed=10;
  const seen=new Set<string>();
  for(let i=0;i<130;i++){life.update(.1,car,true);seen.add(gate.phase);}
  assert.ok(seen.has('reach') && seen.has('slap') && seen.has('retreat'));
  assert.equal(gate.strikes,1);
});
