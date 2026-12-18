import { clamp, type CarState } from './physics.ts';
import { BILLS_BOUNDARY, billsSpectator } from './venue-layout.ts';
import { boundaryEdges } from './collision.ts';
import { GATE_ANGLES, inGate } from './gates.ts';
import { YARD, type YardSpot } from './yard-layout.ts';

export { GATE_ANGLES, inGate };
/** People along the barrier; the Yard's grandstand and braai-side people follow them. */
export const RING_COUNT = 240;
export const CROWD_COUNT = RING_COUNT + YARD.spots.length;
export type CrowdMood = 'watch' | 'talk' | 'clap' | 'cheer' | 'jump' | 'dance' | 'flinch';
export interface Spectator {
  id: number; angle: number; radius: number; height: number; phase: number; tempo: number;
  mood: CrowdMood; excitement: number; turn: number; bounce: number; crouch: number;
  /** Feet height at the Yard: a grandstand step top, otherwise ground level. */
  y: number; spot: YardSpot | null;
}
export type IncidentPhase = 'waiting' | 'approach' | 'reach' | 'warn' | 'slap' | 'retreat';
export interface GateIncident {
  angle: number; phase: IncidentPhase; elapsed: number; wait: number;
  radius: number; guardRadius: number; strikes: number; attempt: number; targetTurn: number;
}
const hash = (n:number) => { const v=Math.sin(n*127.1+311.7)*43758.5453; return v-Math.floor(v); };

/** Independent personalities and gate incidents, driven only by the advancing scene clock. */
export class CrowdLife {
  private sponsored: boolean;
  constructor(sponsored=false) { this.sponsored=sponsored; }
  position(p:Spectator) {
    if(this.sponsored)return billsSpectator(p.id,CROWD_COUNT);
    if(p.spot)return {x:p.spot.x,z:p.spot.z,yaw:p.spot.yaw};
    return {x:Math.sin(p.angle)*p.radius,z:Math.cos(p.angle)*p.radius,yaw:p.angle+Math.PI};
  }
  elevation(p:Spectator) { return this.sponsored?billsSpectator(p.id,CROWD_COUNT).y:p.y; }
  incidentPosition(g:GateIncident,guard=false) {
    let radius=guard?g.guardRadius:g.radius;
    if(this.sponsored){
      const dx=Math.sin(g.angle),dz=Math.cos(g.angle);
      const edgeDistance=Math.min(...boundaryEdges(BILLS_BOUNDARY).map(e=>{
        const projection=dx*e.nx+dz*e.nz;
        return projection<0?(e.a.x*e.nx+e.a.z*e.nz)/projection:Infinity;
      }));
      radius+=edgeDistance-32+2.3;
    }
    return {x:Math.sin(g.angle)*radius,z:Math.cos(g.angle)*radius};
  }
  time = 0;
  people: Spectator[] = Array.from({length:CROWD_COUNT},(_,id)=>{
    const traits={id,height:.92+hash(id+17)*.17,phase:hash(id+43)*Math.PI*2,tempo:.75+hash(id+80)*.65,
      mood:'watch' as CrowdMood,excitement:0,turn:0,bounce:0,crouch:0};
    const spot=id<RING_COUNT?null:YARD.spots[id-RING_COUNT];
    if(spot)return {...traits,angle:Math.atan2(spot.x,spot.z),radius:Math.hypot(spot.x,spot.z),y:spot.y,spot};
    const gap = .105;
    let angle=(id+.5)/RING_COUNT*(Math.PI*2-2*gap*GATE_ANGLES.length) + (hash(id)-.5)*.006;
    for(const gate of GATE_ANGLES)if(angle>=gate-gap)angle+=2*gap;
    return {...traits,angle,radius:35.7+(id%3)*.76,y:0,spot:null};
  });
  incidents: GateIncident[] = GATE_ANGLES.map((angle,i)=>({
    angle,phase:'waiting',elapsed:0,wait:4+i*9,radius:38,guardRadius:33.8,
    strikes:0,attempt:0,targetTurn:0,
  }));
  update(dt:number,car:CarState,playing:boolean) {
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=Math.min(dt,.1); this.time+=dt;
    for(const p of this.people) {
      const position=this.position(p),dx=position.x-car.x,dz=position.z-car.z;
      const near=clamp(1-Math.hypot(dx,dz)/24,0,1);
      const excitement=clamp(playing ? .22+car.hype/145+near*.3+(car.perch.pose>.8?.23:0) : .18,0,1);
      p.excitement+=(excitement-p.excitement)*(1-Math.exp(-dt*2));
      const block=Math.floor((this.time+p.phase*3)/(2.8+p.tempo*2));
      const choice=hash(p.id+block*131);
      // People at a braai mostly talk and dance, and still cheer a big moment.
      p.mood=near>.8&&car.speed>8 ? 'flinch'
        : p.spot?.kind==='mingle' && !this.sponsored
          ? (choice<p.excitement*.3?'cheer':choice<.62?'talk':choice<.82?'dance':'watch')
        : choice<p.excitement*.25?'jump'
        : choice<.13+p.excitement*.37?'cheer'
        : choice<.29+p.excitement*.43?'clap'
        : choice<.64?'dance':choice<.80?'talk':'watch';
      const difference=Math.atan2(-dx,-dz)-position.yaw;
      const targetTurn=p.mood==='talk'?Math.sin(p.phase)*.7:clamp(Math.atan2(Math.sin(difference),Math.cos(difference)),-.55,.55);
      p.turn+=(targetTurn-p.turn)*(1-Math.exp(-dt*3));
      // Ballistic-looking jump with a separate planted anticipation/landing pose.
      const cycle=((this.time*p.tempo*.85+p.phase) % 1);
      const flight=clamp((cycle-.22)/.64,0,1);
      const jumping=p.mood==='jump';
      const targetBounce=jumping?4*flight*(1-flight)*(.20+.18*p.excitement):0;
      p.bounce+=(targetBounce-p.bounce)*(1-Math.exp(-dt*24));
      p.crouch=jumping?(cycle<.22?Math.sin(cycle/.22*Math.PI):cycle>.86?Math.sin((cycle-.86)/.14*Math.PI):0)
        :p.mood==='dance'?(Math.sin(this.time*p.tempo*5+p.phase)+1)*.25:0;
    }
    if(!playing)return;
    for(const g of this.incidents) {
      g.elapsed+=dt;
      const position=this.incidentPosition(g),dx=car.x-position.x,dz=car.z-position.z;
      const nearCar=Math.hypot(dx,dz)<11 && car.speed>3;
      const relative=Math.atan2(dx,dz)-(g.angle+Math.PI);
      g.targetTurn=clamp(Math.atan2(Math.sin(relative),Math.cos(relative)),-.65,.65);
      const go=(phase:IncidentPhase)=>{g.phase=phase;g.elapsed=0;};
      if(g.phase==='waiting' && g.elapsed>g.wait/(nearCar?2:1)) {
        go('approach');g.attempt++;
      } else if(g.phase==='approach') {
        g.radius=Math.max(32.88,g.radius-dt*(nearCar?1.65:1.05));
        g.guardRadius=Math.min(33.8,Math.max(32.2,g.radius-.68));
        if(g.radius<=32.88)go('reach');
      } else if(g.phase==='reach' && g.elapsed>.85)go('warn');
      else if(g.phase==='warn' && g.elapsed>.65){go('slap');g.strikes++;}
      else if(g.phase==='slap' && g.elapsed>.8)go('retreat');
      else if(g.phase==='retreat') {
        g.radius=Math.min(38,g.radius+dt*1.65);
        g.guardRadius+= (33.8-g.guardRadius)*(1-Math.exp(-dt*2));
        if(g.radius>=38){go('waiting');g.wait=8+hash(g.attempt*13+g.angle)*13;}
      }
    }
  }
}
