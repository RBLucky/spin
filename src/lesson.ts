
import type { CarState, Input } from './physics.ts';
import type { ControlSource } from './feedback.ts';

/** Untimed first-drive progression measures actions in the real simulation. */
export class FirstDrive {
  step = 0;
  private held = 0;
  private initialDoughnuts = 0;
  reset(state: CarState) { this.step = 0; this.held = 0; this.initialDoughnuts = state.doughnuts; }
  update(state: CarState, input: Input, dt: number) {
    if (!(dt > 0) || !Number.isFinite(dt) || this.step >= 4) return;
    const success = this.step === 0 ? input.throttle > 0.2 && state.speed > 2
      : this.step === 1 ? Math.abs(input.steer) > 0.2 && state.speed > 2
      : this.step === 2 ? input.handbrake && state.slip > 0.2
      : state.doughnuts > this.initialDoughnuts;
    this.held = success ? this.held + dt : 0;
    if (this.held >= (this.step === 3 ? 0.01 : 0.65)) {
      this.step++; this.held = 0;
      if (this.step === 3) this.initialDoughnuts = state.doughnuts;
    }
  }
  text(source: ControlSource) {
    const [go, steer, spin] = source === 'gamepad' ? ['RT', 'the left stick', 'A / cross']
      : source === 'touch' ? ['GO', 'LEFT or RIGHT', 'SPIN'] : ['W', 'A or D', 'Space'];
    return [
      ['1 / 4 · GET MOVING', `Hold ${go} to accelerate. There is no timer in this lesson.`],
      ['2 / 4 · TURN IN', `Keep holding ${go} and hold ${steer} to turn.`],
      ['3 / 4 · BREAK TRACTION', `Keep accelerating and turning, then hold ${spin} as well.`],
      ['4 / 4 · COMPLETE A SPIN', 'Keep all three inputs held until you complete a full doughnut.'],
      ['YOU’RE SPINNING', 'The neighbours have noticed. Ease the steering for a wider circle; brake to recover at a wall.'],
    ][this.step];
  }
}
