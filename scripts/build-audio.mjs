import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
await mkdir('public/assets/audio', { recursive: true });
const bmw = { source: 'assets-source/audio/bmw-320-1988.mp3', author: 'ninebilly', license: 'CC0-1.0', url: 'https://freesound.org/people/ninebilly/sounds/173005/' };
// Stable portions of the same recorded motor keep the timbre related across RPM.
// Base RPM is approximate, inferred from the six-cylinder firing-frequency band.
const assets = [
  { id:'idle', ...bmw, start:2.8, duration:1.8, baseRpm:760, rms:.16, filters:'highpass=f=25,lowpass=f=4500' },
  { id:'mid', ...bmw, start:8.5, duration:1.1, baseRpm:2350, rms:.20, filters:'highpass=f=40,lowpass=f=6500' },
  { id:'engine', ...bmw, start:18.4, duration:1.15, baseRpm:3250, rms:.22, filters:'highpass=f=45,lowpass=f=7000' },
  { id:'tyres', source:'assets-source/audio/tyres.wav', author:'audible-edge (Tom Haigh), loop edit by qubodup',
    license:'CC-BY-3.0', url:'https://opengameart.org/content/car-tire-squeal-skid-loop',
    rms:.18, filters:'highpass=f=300,lowpass=f=5200,equalizer=f=2800:t=q:w=1:g=-4' },
];
for (const a of assets) {
  const path = `public/assets/audio/${a.id}.wav`;
  const trim = a.start === undefined ? [] : ['-ss',String(a.start),'-t',String(a.duration)];
  const raw = execFileSync('ffmpeg',['-v','error','-i',a.source,...trim,'-ac','1','-ar','44100','-af',a.filters,'-f','f32le','-']);
  const samples = new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
  let energy=0,peak=0;
  for(const v of samples){energy+=v*v;peak=Math.max(peak,Math.abs(v));}
  const gain=Math.min(a.rms/Math.sqrt(energy/samples.length),.82/peak);
  const wav=Buffer.alloc(44+samples.length*2);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(44100,24);wav.writeUInt32LE(88200,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(samples.length*2,40);
  for(let i=0;i<samples.length;i++)wav.writeInt16LE(Math.round(samples[i]*gain*32767),44+i*2);
  await writeFile(path,wav);
  Object.assign(a,{gain,path:path.replace('public/',''),bytes:wav.length,sha256:createHash('sha256').update(wav).digest('hex')});
  console.log(a.id,wav.length,'gain',gain.toFixed(3));
}
await writeFile('public/assets/audio/manifest.json',JSON.stringify({assets},null,2)+'\n');
