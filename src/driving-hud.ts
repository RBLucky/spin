import { drivingTip, effectiveInput, type ControlSource } from './feedback.ts';
import { SWITCHBACK } from './tricks.ts';
import { steeringPercent } from './controls.ts';
import type { CarState, Input } from './physics.ts';
import { specialLocked } from './crew-special.ts';

export const drivingHUD = `
  <section id="driving-feedback" aria-label="Driving feedback">
    <div class="coach"><span class="feedback-kicker">SPIN COACH</span>
      <strong id="coach-title">FIND YOUR FIRST SPIN</strong>
      <p id="coach-text">Hold throttle, steer and handbrake together.</p>
    </div>
    <div class="input-panel" aria-label="Live driving inputs">
      <div class="input-heading"><span id="input-source">KEYBOARD</span><span id="input-state">LIVE INPUTS</span></div>
      <div class="pedal-row">
        <span id="input-throttle" class="input-chip"><b>W</b> THROTTLE <i></i></span>
        <span id="input-brake" class="input-chip"><b>S</b> BRAKE <i></i></span>
        <span id="input-handbrake" class="input-chip"><b>SPACE</b> SPIN <i></i></span>
      </div>
      <div class="steer-row"><span id="steer-left">A / LEFT</span><div class="steer-track"><i id="steer-needle"></i></div><span id="steer-right">D / RIGHT</span></div>
    </div>
  </section>
  <section id="link-panel" aria-label="Switchback progress">
    <span class="feedback-kicker">SWITCHBACK</span>
    <strong id="link-value">0 BANKED</strong>
    <span id="link-hint">COMPLETE A DOUGHNUT</span>
    <div class="link-track" role="progressbar" id="link-meter" aria-label="Current circle completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="link-bar"></i></div>
  </section>
`;

export class DrivingHUD {
  private fields = Object.fromEntries([
    'driving-feedback', 'coach-title', 'coach-text', 'input-source', 'input-state',
    'input-throttle', 'input-brake', 'input-handbrake', 'steer-left', 'steer-right',
    'steer-needle', 'link-value', 'link-hint', 'link-meter', 'link-bar',
  ].map(id => [id, document.getElementById(id)!]));

  update(state: CarState, input: Input, source: ControlSource, timed: boolean, demo: boolean, active: boolean) {
    const f = this.fields;
    const controls = active ? effectiveInput(state, input) : { throttle: 0, brake: 0, steer: 0, handbrake: false };
    const latched = specialLocked(state) || (state.perch.phase !== 'driving' && !state.perch.bailed);
    const tip = drivingTip(state, source, timed);
    f['coach-title'].textContent = tip.title;
    f['coach-text'].textContent = tip.text;
    f['input-source'].textContent = demo ? 'DEMO DRIVER' : source.toUpperCase();
    f['input-state'].textContent = !active ? 'PAUSED' : latched ? 'CONTROLS LATCHED' : 'LIVE INPUTS';
    const labels = source === 'gamepad' ? ['RT', 'LT', 'A / ×'] : source === 'touch' ? ['GO', 'STOP', 'HOLD'] : ['W', 'S', 'SPACE'];
    const values = [controls.throttle, controls.brake, Number(controls.handbrake)];
    ['input-throttle', 'input-brake', 'input-handbrake'].forEach((id, i) => {
      f[id].classList.toggle('pressed', values[i] > 0.05);
      f[id].style.setProperty('--input-level', `${values[i] * 100}%`);
      f[id].querySelector('b')!.textContent = labels[i];
    });
    f['steer-left'].textContent = source === 'keyboard' ? 'A / LEFT' : 'LEFT';
    f['steer-right'].textContent = source === 'keyboard' ? 'D / RIGHT' : 'RIGHT';
    f['steer-left'].classList.toggle('pressed', controls.steer > 0.1);
    f['steer-right'].classList.toggle('pressed', controls.steer < -0.1);
    f['steer-needle'].style.left = `${steeringPercent(controls.steer)}%`;
    f['link-value'].textContent = `${state.tricks.links} BANKED`;
    const linking = state.tricks.lastDirection !== 0 && state.tricks.direction !== state.tricks.lastDirection;
    f['link-hint'].textContent = state.tricks.lastDirection
      ? `${linking ? 'FINISH THIS CIRCLE' : 'SWITCH DIRECTION'} · ${Math.max(0, SWITCHBACK.window - state.tricks.sinceLoop).toFixed(1)}s`
      : 'COMPLETE A DOUGHNUT';
    const percent = Math.min(100, Math.round(state.tricks.angle / (Math.PI * 2) * 100));
    f['link-bar'].style.width = `${percent}%`;
    f['link-meter'].setAttribute('aria-valuenow', String(percent));
  }
}
