import type { CarState, Input } from './physics';
import { audioMix } from './audio-mix';

type Voice = { source: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode };
const silent: Input = { throttle: 0, brake: 0, steer: 0, handbrake: false };

/** Recorded engine and rubber layers, continuously mixed against driving load and slip. */
export class EngineAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private voices = new Map<string, Voice>();
  private initialization?: Promise<void>;
  private loading?: Promise<PromiseSettledResult<void>[]>;
  muted = false;
  volume = .7;
  status: 'idle' | 'loading' | 'ready' | 'partial' | 'unavailable' = 'idle';

  private ensureContext() {
    if (!this.context) {
      const ctx = this.context = new AudioContext();
      this.master = ctx.createGain(); this.master.gain.value = 0;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -9; limiter.knee.value = 12; limiter.ratio.value = 8;
      limiter.attack.value = .003; limiter.release.value = .15;
      this.master.connect(limiter); limiter.connect(ctx.destination);
    }
    return this.context;
  }

  /** Creating the context can block for about a second, so do it (suspended) while loading, not on the start click. */
  prepare() {
    try {
      this.ensureContext();
      if (!this.initialization) this.initialization = this.load();
    } catch (error) {
      this.status = 'unavailable';
      console.warn('Audio unavailable; driving remains available.', error);
    }
  }

  async start() {
    try {
      // Resume synchronously within the click gesture, before any network await.
      const resumed = this.ensureContext().resume();
      if (!this.initialization) this.initialization = this.load();
      await resumed; await this.initialization;
    } catch (error) {
      this.status = 'unavailable';
      console.warn('Audio unavailable; driving remains available.', error);
    }
  }

  private async load() {
    const ctx = this.context!;
    this.status = 'loading';
    this.loading = Promise.allSettled(['idle','mid','engine','tyres'].map(async id => {
      const response = await fetch(`${import.meta.env.BASE_URL}assets/audio/${id}.wav`, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`${id} sound: HTTP ${response.status}`);
      const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
      // Overlap the boundary of the recorded loop to remove discontinuities.
      const buffer = this.seamless(decoded);
      this.voice(id,buffer,id === 'tyres' ? 6200 : 5000);
      if (id === 'tyres') {
        this.voice('scrub',buffer,800,.37);
        this.voice('road',buffer,240,.81);
      }
    }));
    const results = await this.loading;
    const failures = results.filter(r => r.status === 'rejected');
    failures.forEach(r => console.warn('Sound sample failed', r.status === 'rejected' ? r.reason : ''));
    this.status = failures.length === results.length ? 'unavailable' : failures.length ? 'partial' : 'ready';
  }

  private seamless(source: AudioBuffer) {
    const n = Math.min(Math.floor(source.sampleRate * .04),Math.floor(source.length / 8));
    const length = source.length - n;
    const out = this.context!.createBuffer(source.numberOfChannels,length,source.sampleRate);
    for (let c=0;c<source.numberOfChannels;c++) {
      const input=source.getChannelData(c), output=out.getChannelData(c);
      output.set(input.subarray(n));
      for(let i=0;i<n;i++) {
        const w=i/n;
        output[length-n+i]=input[length+i]*(1-w)+input[i]*w;
      }
    }
    return out;
  }

  private voice(id: string, buffer: AudioBuffer, cutoff: number, offset=0) {
    const ctx=this.context!, source=ctx.createBufferSource(), gain=ctx.createGain(), filter=ctx.createBiquadFilter();
    source.buffer=buffer; source.loop=true; gain.gain.value=0;
    filter.type='lowpass'; filter.frequency.value=cutoff; filter.Q.value=.45;
    source.connect(filter); filter.connect(gain); gain.connect(this.master!);
    source.start(0,offset % buffer.duration); this.voices.set(id,{source,gain,filter});
  }

  update(car: CarState, active: boolean, input: Input = silent) {
    if (!this.context || !this.master) return;
    const now=this.context.currentTime, mix=audioMix(car,input);
    this.master.gain.setTargetAtTime(active&&!this.muted ? this.volume*.72 : 0,now,.05);
    const set=(id:string,gain:number,rate:number,cutoff?:number) => {
      const v=this.voices.get(id); if(!v)return;
      v.gain.gain.setTargetAtTime(active ? gain : 0,now,.045);
      v.source.playbackRate.setTargetAtTime(rate,now,.085);
      if(cutoff)v.filter.frequency.setTargetAtTime(cutoff,now,.08);
    };
    set('idle',mix.idleGain,mix.idleRate,mix.engineCutoff*.7);
    set('mid',mix.midGain,mix.midRate,mix.engineCutoff);
    set('engine',mix.engineGain,mix.engineRate,mix.engineCutoff);
    set('tyres',mix.tyreGain,mix.tyreRate,mix.tyreCutoff);
    set('scrub',mix.scrubGain,mix.tyreRate*.83);
    set('road',mix.roadGain,.62);
  }
}
