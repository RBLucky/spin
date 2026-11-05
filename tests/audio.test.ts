import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { audioMix } from '../src/audio-mix.ts';
import { createCar } from '../src/physics.ts';

const idle = {throttle:0,brake:0,steer:0,handbrake:false};

test('engine responds to RPM and load; tyre squeal requires motion and slip', () => {
  const car=createCar(), low=audioMix(car,idle);
  assert.equal(low.tyreGain,0);
  car.rpm=6000;
  const coast=audioMix(car,idle),power=audioMix(car,{...idle,throttle:1});
  assert.ok(power.engineRate>low.engineRate);
  assert.ok(power.engineGain>coast.engineGain);
  assert.ok(power.engineCutoff>coast.engineCutoff);
  car.speed=15;car.slip=.65;
  const slide=audioMix(car,idle);
  assert.ok(slide.tyreGain>.2);
  car.burst=true;
  assert.ok(audioMix(car,idle).tyreGain<slide.tyreGain);
  car.slip=0;
  assert.equal(audioMix(car,idle).tyreGain,0);
  car.perch.phase='perched';
  assert.equal(audioMix(car,idle).engineGain,power.engineGain);
  car.perch.bailed=true;
  assert.equal(audioMix(car,idle).engineGain,coast.engineGain);
});

test('RPM bands crossfade without a gain hole or discontinuity', () => {
  const car=createCar(), input={...idle,throttle:1};
  let previous=audioMix(car,input);
  for(let rpm=750;rpm<=7600;rpm+=5) {
    car.rpm=rpm;
    const mix=audioMix(car,input);
    assert.ok(Math.hypot(mix.idleGain,mix.midGain,mix.engineGain)>.35);
    for(const key of ['idleGain','midGain','engineGain'] as const) {
      assert.ok(Number.isFinite(mix[key]) && mix[key]>=0);
      assert.ok(Math.abs(mix[key]-previous[key])<.01, `${key} jumps at ${rpm}`);
    }
    previous=mix;
  }
  car.rpm=2350;
  const middle=audioMix(car,input);
  assert.ok(middle.midGain>middle.idleGain && middle.midGain>middle.engineGain);
});

test('delivered recordings match their manifest and contain non-clipped mono PCM', async () => {
  const manifest=JSON.parse(await readFile('public/assets/audio/manifest.json','utf8'));
  assert.deepEqual(manifest.assets.map((asset: {id: string}) => asset.id),['idle','mid','engine','tyres']);
  for(const asset of manifest.assets) {
    const bytes=await readFile(`public/${asset.path}`);
    assert.equal(bytes.length,asset.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256);
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    let pcm: Buffer | undefined;
    for(let at=12;at+8<=bytes.length;) {
      const name=bytes.toString('ascii',at,at+4),size=bytes.readUInt32LE(at+4);
      if(name==='fmt ') {
        assert.equal(bytes.readUInt16LE(at+8),1);
        assert.equal(bytes.readUInt16LE(at+10),1);
        assert.equal(bytes.readUInt32LE(at+12),44100);
        assert.equal(bytes.readUInt16LE(at+22),16);
      }
      if(name==='data')pcm=bytes.subarray(at+8,at+8+size);
      at+=8+size+(size%2);
    }
    assert.ok(pcm && pcm.length>44100);
    let peak=0,energy=0;
    for(let i=0;i<pcm.length;i+=2){const v=pcm.readInt16LE(i)/32768;peak=Math.max(peak,Math.abs(v));energy+=v*v;}
    assert.ok(peak<.9 && peak>.1,`${asset.id} peak ${peak}`);
    assert.ok(Math.sqrt(energy/(pcm.length/2))>.05,`${asset.id} is audible`);
  }
});
