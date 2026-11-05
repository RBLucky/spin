import test from 'node:test';
import assert from 'node:assert/strict';
import {createCar} from '../src/physics.ts';
import {burnoutCloudState} from '../src/burnout-cloud.ts';
import {specialSmoke} from '../src/crew-special.ts';

test('tyre smoke grows progressively, holds concealment, and clears before the launch',()=>{
  const s=createCar();
  Object.assign(s.special,{active:true,index:4,originX:4,originZ:8,vx:2,vz:6,yaw:.7});
  let previous=0;
  for(let t=1.2;t<=8;t+=.1){
    s.special.elapsed=t;
    const density=specialSmoke(s);
    assert.ok(density>=previous);previous=density;
  }
  s.special.elapsed=4;assert.ok(specialSmoke(s)>0 && specialSmoke(s)<.5);
  s.special.elapsed=8.5;assert.equal(specialSmoke(s),1);
  const original=burnoutCloudState(s);
  s.x=35;s.z=45;
  assert.deepEqual(burnoutCloudState(s),original,'cloud stays at the burnout location');
  s.special.elapsed=10.5;assert.ok(specialSmoke(s)>0 && specialSmoke(s)<1);
  s.special.elapsed=11.4;assert.equal(specialSmoke(s),0);
  s.special.active=false;assert.equal(specialSmoke(s),0);
  s.special.active=true;s.special.index=2;assert.equal(specialSmoke(s),0);
});
