import { clamp, type CarState, type Input } from './physics.ts';
import { specialBurnout } from './crew-special.ts';

const smooth = (a: number, b: number, x: number) => {
  const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);
};
/** Related recorded RPM bands; road rumble and tyre slip have separate voices. */
export function audioMix(car: CarState, input: Input) {
  const burnout=specialBurnout(car);
  const latched = burnout || (car.perch.phase !== 'driving' && !car.perch.bailed);
  const load = latched ? 1 : clamp(input.throttle, 0, 1);
  const rpm = clamp(car.rpm, 750, 7600);
  const lowBlend = smooth(1100,2400,rpm), highBlend = smooth(2600,4200,rpm);
  const slip = burnout?1:smooth(.09,.60,car.slip), speed = burnout?1:smooth(1.5,10,car.speed);
  const rev = clamp((rpm-750)/6850,0,1);
  // A little load-dependent flutter prevents held doughnuts sounding like a fixed tone.
  const flutter=1-.035*load*(.5+.5*Math.sin(car.time*23));
  return {
    idleGain: Math.cos(lowBlend*Math.PI/2)*(.32+.10*load),
    midGain: Math.sin(lowBlend*Math.PI/2)*Math.cos(highBlend*Math.PI/2)*(.30+.30*load)*flutter,
    engineGain: Math.sin(highBlend*Math.PI/2)*(.28+.38*load)*flutter,
    idleRate: clamp(rpm/760,.85,2.4),
    midRate: clamp(rpm/2350,.55,2.0),
    engineRate: clamp(rpm/3250,.65,2.34),
    engineCutoff: 1200+load*3300+rev*1300,
    tyreGain: slip*speed*(car.burst?.10:.28),
    tyreRate: .94+clamp(car.speed/30,0,1)*.08+slip*.04,
    tyreCutoff: 2300+slip*2300,
    scrubGain: slip*speed*(car.burst?.23:.12),
    roadGain: clamp(car.speed/35,0,1)*.045,
  };
}
