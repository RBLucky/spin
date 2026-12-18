import { bullMark } from './bull-mark';
import './style.css';
import { drivingHUD, DrivingHUD } from './driving-hud';
import { perchSafety, type ControlSource } from './feedback';
import { digitalSteering, stickSteering } from './controls';
import { createCar, stepCar, requestPerch, perchBlockReason, selectRoutine, PERCH, FIXED_STEP, RUN_SECONDS, clamp, type Input } from './physics';
import { CREW_SPECIALS, specialLocked } from './crew-special';
import { showStyle } from './show-score';
import './show.css';
import { demoInput } from './demo';
import { World } from './scene';
import { EngineAudio } from './audio';
import { FirstDrive } from './lesson';
import { CARS, isCarId, type CarId } from './garage';
import { PERCH_ROUTINES, routineTiming } from './routines';
import { FRIEND, friendBlockReason, requestFriend, friendTransfer } from './friend-challenge';
import './crew.css';
import './cooked.css';
import { CREW_REWARD } from './crew-reward';
import { VENUES, venueById, isVenueId, STORY, type VenueId } from './venues';
import './venues.css';
import { boundaryExtents } from './collision';

const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7"/></svg>';
const soundIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m11 5-6 4H2v6h3l6 4V5Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg>';
const gearIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 4 2 2v4l4 3 3-1 3 1 4-3v-4l2-2-2-4-3-1-1-3Z"/></svg>';
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div id="world"></div>
  <div class="vignette" aria-hidden="true"></div>
  <div id="menu-shade" aria-hidden="true"></div>
  <header class="topbar">
    <a class="wordmark" href="./" aria-label="SPIN home">[ S / P ]</a>
    <div class="topline">SPINNING CULTURE / JOHANNESBURG <span class="build">VOL. 04</span></div>
    <div class="top-actions">
      <button id="sound" class="icon-button" aria-label="Mute sound" title="Sound on / off" aria-pressed="false">${soundIcon}</button>
      <button id="settings" class="icon-button" aria-label="Settings" title="Settings">${gearIcon}</button>
    </div>
  </header>
  <main id="menu">
    <section class="cover-stage" aria-label="SPIN title screen">
      <div class="cover-fragments" aria-hidden="true">
        <img src="./assets/ui/detail-0.webp" alt=""><img src="./assets/ui/detail-1.webp" alt="">
        <img src="./assets/ui/detail-2.webp" alt=""><img src="./assets/ui/detail-3.webp" alt="">
        <img src="./assets/ui/detail-4.webp" alt=""><img src="./assets/ui/detail-5.webp" alt="">
      </div>
      <h1>SPIN<span>BIG NOISE. SMALL CHANGE.</span></h1>
      <button id="quick-play" class="bracket" disabled>PLAY NOW</button>
    </section>
    <button id="menu-toggle" aria-expanded="true" aria-controls="menu-panel">[ CLOSE MENU − ]</button>
    <section id="menu-panel" aria-label="Main menu">
      <span class="menu-overline" id="venue-overline">THE YARD / SELECT YOUR SESSION</span>
      <div class="venue-picker">
        <label for="venue-select">WHERE WE SPIN</label>
        <select id="venue-select" aria-describedby="venue-description" disabled>
          ${VENUES.map(v=>`<option value="${v.id}">${v.label}</option>`).join('')}
        </select>
        <p id="venue-description">${VENUES[0].description}</p>
        <span id="venue-sponsor">${VENUES[0].sponsor}</span>
        <button id="story-open">FOLLOW THE MONEY ↗</button>
      </div>
      <nav class="menu-list" aria-label="Play options">
        <button id="start" class="menu-item" disabled aria-describedby="launch-status"><span id="start-label">LOADING…</span></button>
        <div class="mode-switch" role="group" aria-label="Session type">
          <button id="mode-session" class="mode active" aria-pressed="true">90 SECOND RUN</button>
          <button id="mode-practice" class="mode" aria-pressed="false">FREE SPIN</button>
        </div>
        <button id="learn" class="menu-item" disabled>LEARN TO DRIVE</button>
        <button id="demo" class="menu-item" disabled>WATCH A RUN</button>
        <button id="howto" class="menu-item">CONTROLS</button>
        <button id="menu-settings" class="menu-item">SETTINGS</button>
      </nav>
      <p id="launch-status" class="launch-status" role="status">Loading the car and driver.</p>
      <div class="load-readout" aria-hidden="true"><span id="load-number">00</span><span id="load-unit">%</span></div>
      <p class="launch-key">ENTER TO DRIVE / W + A + SPACE TO SPIN</p>
    </section>
    <aside class="car-caption">
      <label class="caption-line" for="car-select">YOUR MACHINE</label>
      <select id="car-select" aria-label="Choose your car" aria-describedby="car-status" disabled>
        ${CARS.map(car => `<option value="${car.id}">${car.label}</option>`).join('')}
      </select>
      <span id="car-status" role="status"></span>
      <div class="paint-row" role="group" aria-label="Car paint">
        <button class="swatch selected" data-color="#bebdb0" style="--paint:#bebdb0" aria-label="Silver car" aria-pressed="true"></button>
        <button class="swatch" data-color="#537c70" style="--paint:#537c70" aria-label="Green car" aria-pressed="false"></button>
        <button class="swatch" data-color="#962f24" style="--paint:#962f24" aria-label="Red car" aria-pressed="false"></button>
        <button class="swatch" data-color="#d1ac60" style="--paint:#d1ac60" aria-label="Gold car" aria-pressed="false"></button>
        <span id="paint-name">SILVER / 01</span>
      </div>
    </aside>
    <footer class="menu-footer"><span>JOZI, ZA<br>26° S / 28° E</span><span>PERSONAL BEST <strong id="best">—</strong></span><span>PETROL ISN'T CHEAP.<br>APPLAUSE IS FREE.</span></footer>
  </main>
  <section id="hud" hidden aria-label="Driving instruments">
    <div class="hud-top">
      <div class="score-block"><span class="eyebrow">CROWD SCORE</span><strong id="score">00000</strong><span id="combo">×1 MULTIPLIER</span></div>
      <div class="timer-block"><span id="session-label">THE SESSION</span><strong id="timer">1:30</strong><span id="run-status">THE YARD / LIVE</span></div>
      <button id="pause" class="outline-button" aria-label="Pause run">Ⅱ <span>PAUSE</span></button>
    </div>
    <div id="trick" role="status"></div>
    <div id="routine-toast" role="status" aria-live="polite" hidden></div>
    <div id="show-qualities" aria-label="Score qualities"></div>
    <aside id="lesson" hidden aria-label="First drive lesson"><strong id="lesson-title"></strong><p id="lesson-text"></p><small>No clock · Your controls move the car</small><br><button id="lesson-close">Continue without tips</button></aside>
    ${drivingHUD}
    <aside id="perch-panel" class="perch-panel" aria-label="Window-perch stunt">
      <div class="perch-heading"><span>THE SIGNATURE</span><span id="perch-phase">FIND YOUR CIRCLE</span></div>
      <label class="routine-label" for="routine-select">SIGNATURE / Q TO CYCLE</label>
      <select id="routine-select" aria-label="Choose stunt routine">${PERCH_ROUTINES.map((name,i)=>`<option value="${i}">${name}</option>`).join('')}</select>
      <div class="perch-track" role="progressbar" id="perch-meter" aria-label="Stable spin charge" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="perch-bar"></i></div>
      <div class="perch-readout"><strong id="perch-value">0.0 / 3.0s</strong><span id="perch-detail">STEADY SPIN</span></div>
      <p id="perch-hint">Hold a steady doughnut. Close edges earn danger points.</p>
      <button id="perch-action" aria-describedby="perch-hint" disabled><kbd>E</kbd><span id="perch-action-label">BUILD YOUR SPIN</span></button>
    </aside>
    <aside id="friend-panel" aria-label="Crew rewards and dance challenge">
      <span class="eyebrow">YOUR CREW · <b id="street-cred">0</b> STREET CRED</span><strong id="crew-title">THREE CLEAN</strong>
      <span id="friend-value">FRIEND RIDING ALONG</span>
      <div class="perch-track" role="progressbar" id="friend-meter" aria-label="Clean orbit progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="friend-bar"></i></div>
      <p id="friend-hint">Stop near the centre, then let your friend out.</p>
      <button id="friend-action" disabled><kbd>F</kbd><span id="friend-action-label">LOADING CREW…</span></button>
    </aside>
    <div class="hud-bottom">
      <div class="hype-panel"><span class="eyebrow">GIVE THEM A SHOW <strong id="hype-label">WARMING UP</strong></span><div class="meter"><i id="hype-bar"></i></div><div class="tyre-row"><span>REAR TYRES <b id="tyres">100%</b></span><span>HEAT <b id="heat">18°C</b></span></div><div class="tyre-meter"><i id="tyre-bar"></i></div></div>
      <div class="drive-hint"><span><kbd>W</kbd> THROTTLE</span><span><kbd>A</kbd><kbd>D</kbd> STEER</span><span><kbd>SPACE</kbd> BREAK TRACTION</span><span><kbd>C</kbd> CAMERA</span></div>
      <div class="speed-panel"><div class="speed-value"><strong id="speed">0</strong><span>KM/H</span></div><div class="rpm-meter"><i id="rpm-bar"></i></div><span id="camera-label">ARENA CAM</span></div>
    </div>
    <canvas id="minimap" width="180" height="180" aria-label="Your position in the arena"></canvas>
    <div id="touch-controls" aria-label="Touch driving controls">
      <div><button data-control="left" aria-label="Steer left">←</button><button data-control="right" aria-label="Steer right">→</button></div>
      <div><button data-control="handbrake" class="touch-spin">SPIN</button><button data-control="brake">BRAKE</button><button data-control="throttle" class="touch-go">GO</button></div>
    </div>
    <button id="leave-demo" class="outline-button" hidden>TAKE THE WHEEL ${arrow}</button>
  </section>
  <dialog id="cooked-dialog" aria-labelledby="cooked-title" aria-describedby="cooked-reason">
    <div class="cooked-slice" aria-hidden="true"></div>
    <div class="cooked-content">
      <span class="eyebrow" id="cooked-venue">THE YARD WENT QUIET</span>
      <h2 id="cooked-title">COOKED</h2>
      <p id="cooked-reason"></p>
      <div class="cooked-loss"><span>POINTS <strong id="cooked-points">0</strong></span><span>STREET CRED <strong id="cooked-cred">0</strong></span></div>
      <p class="cooked-zero">RUN FORFEITED / 0 POINTS / 0 STREET CRED</p>
      <div class="cooked-actions"><button id="cooked-retry" class="primary">RUN IT BACK ${arrow}</button><button id="cooked-home" class="dialog-secondary">BACK TO MENU</button></div>
    </div>
  </dialog>
  <dialog id="help-dialog">
    <button class="close" data-close aria-label="Close instructions">×</button>
    <span class="eyebrow">SPIN SCHOOL / 01</span><h2>IT'S A SHOW.<br>NOT A RACE.</h2>
    <p>Start moving, turn in, then break traction. Hold a clean circle and keep the crowd with you.</p>
    <div class="control-list">
      <div><span>Throttle</span><span><kbd>W</kbd> / <kbd>↑</kbd></span></div>
      <div><span>Brake / reverse</span><span><kbd>S</kbd> / <kbd>↓</kbd></span></div>
      <div><span>Steering</span><span><kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd></span></div>
      <div><span>Handbrake / spin</span><kbd>SPACE</kbd></div>
      <div><span>Climb out / return</span><kbd>E</kbd></div>
      <div><span>Choose signature stunt</span><kbd>Q</kbd></div>
      <div><span>Friend exit / pickup</span><kbd>F</kbd></div>
      <div><span>Camera / restart / pause</span><span><kbd>C</kbd> <kbd>R</kbd> <kbd>ESC</kbd></span></div>
    </div>
    <div class="tip"><strong>YOUR FIRST DOUGHNUT</strong><p>Hold W + A + Space together. Once the tyres let go, ease the steering to open the circle. Switch direction to find your flow.</p></div>
    <div class="tip perch-tip"><strong>MAKE IT YOUR SIGNATURE</strong><p>Tap Q to cycle SILL SALUTE, ROOF BRACE, CROWD POINT, DOOR HANG and BONNET SURF. The name flashes briefly; E keeps using that selection until you change it. Q works during a stunt and selects the next one. Hold a steady doughnut for 3 seconds, then tap E to climb out. Tap again to return and bank the bonus. The window moves need 0.65s to return within 7s; door hang needs 2.6s within 12s; bonnet surf needs 3.8s within 15s. Any collision while someone is on the car throws them off and ends the run with COOKED. Tyre pops or session expiry lose unbanked stunt points.</p></div>
    <p class="fine-print">Gamepad: RT throttle · LT brake / reverse · left stick steer · A / cross handbrake · X / square climb and return · LB choose stunt · B / circle friend · Y / triangle camera · Start pause. Touch: use the stunt selector and the two action cards.</p>
    <div class="tip"><strong>DANCE CIRCLE</strong><p>Stop near the middle with fresh tyres and tap F. Your friend climbs out and walks clear over 7 seconds while the car is held still. Complete two clean drifting laps around them, 4–11m away, within 40 seconds. Hitting your friend is fatal: they fall, the run ends, and all run points and street cred are lost. Stop 3–6m away with your passenger side facing them, then tap F for pickup.</p></div>
    <div class="tip"><strong>THREE CLEAN / CREW SHOWTIME</strong><p>Chain three clean doughnuts while your friend rides along. They automatically climb through the passenger window and perform your selected signature for three seconds, then climb back in. Keep spinning and avoid actual contact. If a point show is using the passenger, the earned three-clean stunt waits for re-entry. A stop, contact or a slide gap over 1.75s breaks the chain. Each doughnut earns 10 street cred; a completed crew stunt earns 30. Street cred belongs to this run and is wiped on COOKED.</p></div>
    <div class="tip"><strong>EVERY 1,000 / FRIEND EXCLUSIVES</strong><p>Each new 1,000-point milestone queues a friend-only show: Roof Recliner, Running Boards, Pirates Lap, Upside-down VIP, then Smoke &amp; Mirrors. They repeat in order and wait if the friend is already performing. Three clean doughnuts still earn the selected crew stunt. Smoke &amp; Mirrors takes over the car for a standstill burnout, grille dance, smoke cover and head-down door reveal, then rolls forward and returns control. Pause freezes it; E and F cannot cancel it.</p></div>
    <div class="tip"><strong>DANGER / EXTREMENESS / RIDICULOUSNESS / COOLNESS</strong><p>Close-edge lines, hard slides, exposed stunts and stylish combinations drive the score. Close walls add danger points and never block a driver stunt. Actual exposed contact still means COOKED.</p></div>
    <div class="tip perch-tip"><strong>LINK A SWITCHBACK</strong><p>Complete a doughnut, reverse your steering, and finish a full circle in the other direction within 12 seconds. Keep moving: a stop, wall contact or a break in the slide longer than 1.75 seconds cancels the link. Each Switchback earns 800 points × your multiplier and refreshes crowd interest.</p></div>
    <p class="fine-print">Spin Coach gives live tips. The input display shows your throttle, steering and handbrake, including latched controls during a perch. Wall hits break your combo. A tyre pop in the final 20 seconds earns a finale bonus.</p>
    <button class="primary" data-close><span>GOT IT. LET'S SPIN.</span>${arrow}</button>
  </dialog>
  <dialog id="story-dialog" aria-labelledby="story-title">
    <button class="close" data-close aria-label="Close story dossier">×</button>
    <span class="eyebrow">THE WORLD OF SPIN / STORY DIRECTION</span>
    <h2 id="story-title">FOLLOW<br>THE MONEY.</h2>
    <p class="story-lead">Petrol. Prepaid. Tyres. Three debit orders in a trench coat. You want room to breathe. MadBull would like to sponsor the air.</p>
    <div class="story-brand"><strong>${bullMark}MADBULL</strong><p>Baby food. Big money.</p>
      <p>The galaxy's leading marketers sell baby food. Product development has a blender. Marketing has a space programme. They call spinning a growth opportunity. Your tyres call it Sunday.</p></div>
    <p>Whale-sized money. One deal funds the circuit; one withdrawal leaves everyone looking for petrol money. The press release calls this community investment. Small mouths. Big margins.</p>
    <div class="tip"><strong>BILL$ N SMOKE</strong><p>Big show. Small print. MadBull brought baby food and a hospitality budget larger than your bond. Your tyres are now a marketing expense.</p></div>
    <div class="story-track">SOUNDTRACK SELECTION<b>${STORY.soundtrack.title}</b>${STORY.soundtrack.artists}
      <p class="fine-print">Creative selection only. This build does not include or play the recording.</p></div>
    <p class="fine-print">Money is the story theme. Career cash, contracts and missions are proposals, not playable features. Score and street cred belong to this run.</p>
    <button class="primary" data-close>BACK TO THE SHOW ${arrow}</button>
  </dialog>
  <dialog id="settings-dialog">
    <button class="close" data-close aria-label="Close settings">×</button>
    <span class="eyebrow">SET IT YOUR WAY</span><h2>SETTINGS.</h2>
    <label class="setting-row"><span><strong>Engine + tyres</strong><small>Recorded motor and rubber layers</small></span><input id="volume" aria-label="Sound volume" type="range" min="0" max="100" value="70"></label>
    <p id="audio-status" role="status">Sound starts when you drive.</p>
    <label class="setting-row"><span><strong>Steering assist</strong><small>Smoother, easier-to-hold doughnuts</small></span><input id="assist" type="checkbox" checked></label>
    <label class="setting-row"><span><strong>High graphics</strong><small>Retina detail, 4K shadows and denser tyre smoke</small></span><input id="quality" type="checkbox" checked></label>
    <label class="setting-row"><span><strong>Reduced motion</strong><small>Stops the menu camera drift</small></span><input id="reduced" type="checkbox"></label>
    <p class="fine-print">Five authored cars: E30, E36, BMW 2002, E34 and Pandem E30. Rocketbox driver/crowd, animated Renderpeople crew and locals, workshop equipment and neighbourhood buildings, scanned barriers and HDR reflections. High graphics renders up to 2× pixel density; switch it off for lighter rendering.</p>
    <p class="fine-print">E30 model by <a href="https://sketchfab.com/3d-models/free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422" target="_blank" rel="noopener noreferrer">Martin Trafas</a>, adapted under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Characters: Microsoft Rocketbox / MIT. Arena scans: Poly Haven / CC0. <a href="./assets/ATTRIBUTION.md" target="_blank" rel="noopener noreferrer">Full asset credits</a>.</p>
    <p class="fine-print">Engine: ninebilly, BMW 320 1988 recording / CC0, edited into three RPM bands. Tyre recording: audible-edge (Tom Haigh), loop by qubodup / CC BY 3.0. VT323: Peter Hull / OFL. Source links and adaptations are in the full asset credits above.</p>
    <button class="primary" data-close><span>DONE</span>${arrow}</button>
  </dialog>
  <dialog id="pause-dialog">
    <span class="eyebrow">TAKE A BREATHER</span><h2>PAUSED.</h2>
    <p>The clock is paused. The debit orders are not.</p>
    <button id="resume" class="primary"><span>RESUME RUN</span>${arrow}</button>
    <button id="restart" class="dialog-secondary">RESTART RUN</button>
    <button id="quit" class="dialog-secondary">BACK TO MENU</button>
  </dialog>
  <dialog id="results-dialog">
    <span class="eyebrow" id="result-eyebrow">SESSION COMPLETE</span><h2 id="result-title">YOU MADE<br>SOME NOISE.</h2>
    <div class="result-score"><strong id="final-score">0</strong><span>CROWD POINTS</span></div>
    <div class="result-stats"><div><strong id="final-doughnuts">0</strong><span>DOUGHNUTS</span></div><div><strong id="final-tyres">100%</strong><span>TYRES LEFT</span></div><div><strong id="final-best">0</strong><span>PERSONAL BEST</span></div></div>
    <div class="perch-summary"><span>PERCHES BANKED <strong id="final-perches">0</strong></span><span>PERCH BONUS <strong id="final-perch-bonus">0</strong></span><span>SWITCHBACKS <strong id="final-links">0</strong></span><span>LINK BONUS <strong id="final-link-bonus">0</strong></span></div>
    <div class="crew-summary"><span>DANCE CIRCLES <strong id="final-dances">0</strong></span><span>DANCE BONUS <strong id="final-dance-bonus">0</strong></span><span>CREW STUNTS <strong id="final-crew-stunts">0</strong></span><span>STREET CRED <strong id="final-cred">0</strong></span></div>
    <p id="result-advice">Big noise. Small change. Keep the next circle clean.</p>
    <button id="again" class="primary"><span>ONE MORE RUN</span>${arrow}</button>
    <button id="results-home" class="dialog-secondary">BACK TO MENU</button>
  </dialog>
  <div id="error" hidden role="alert"><strong>The game could not load.</strong><p id="error-message"></p><button id="reload">RELOAD</button></div>
`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let world: World | undefined;
let state = createCar();
let phase: 'menu' | 'playing' | 'paused' | 'results' | 'cooked' = 'menu';
let timed = true, demo = false, assists = true, reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let best = 0, accumulator = 0, last = performance.now(), hudClock = 0;
let contextLost = false, graphicsReady = false, learning = false, changingCar = false;
const lesson = new FirstDrive();
const audio = new EngineAudio();
const keys = new Set<string>(), touch = new Set<string>();
const gamepadButtons = new Set<number>();
const driving = new DrivingHUD();
let source: ControlSource = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
let liveInput: Input = { throttle: 0, brake: 0, steer: 0, handbrake: false };
const dialogs = ['help-dialog', 'settings-dialog', 'pause-dialog', 'results-dialog', 'cooked-dialog', 'story-dialog'].map(id => $<HTMLDialogElement>(id));
const map = $<HTMLCanvasElement>('minimap').getContext('2d')!;
const fields = Object.fromEntries(['score','combo','timer','trick','hype-label','hype-bar','tyres','heat','tyre-bar','speed','rpm-bar','camera-label'].map(id => [id, $(id)]));
try {
  const stored = Number(localStorage.getItem('spin-best-v1'));
  best = Number.isFinite(stored) && stored >= 0 ? Math.floor(stored) : 0;
} catch { /* Private browsing can disallow storage. */ }
$('best').textContent = best ? best.toLocaleString() : '—';
$<HTMLInputElement>('reduced').checked = reducedMotion;

function clearInput() {
  keys.clear(); touch.clear(); accumulator = 0;
  liveInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
}
function closeDialogs() { dialogs.forEach(d => d.close()); }
function openDialog(id: string) {
  if (phase === 'playing') pause();
  $<HTMLDialogElement>(id).showModal();
}
function setMode(isTimed: boolean) {
  timed = isTimed;
  for (const id of ['mode-session','mode-practice']) {
    const selected = (id === 'mode-session') === timed;
    $(id).classList.toggle('active', selected); $(id).setAttribute('aria-pressed', String(selected));
  }
}
function start(isDemo = false, learn = false) {
  if (!world || contextLost || !graphicsReady || changingCar || specialLocked(state)) return;
  closeDialogs(); clearInput(); state = createCar(); world.reset(); demo = isDemo;
  world.configureSimulation(state); document.body.classList.remove('is-cooked');
  selectRoutine(state,Number($<HTMLSelectElement>('routine-select').value));
  $('routine-toast').hidden=true;routineToastUntil=0;
  learning = learn; lesson.reset(state); $('lesson').hidden = !learning;
  if (learning) setMode(false);
  last = performance.now();
  phase = 'playing';
  $('menu').hidden = true; $('menu-shade').hidden = true; $('hud').hidden = false;
  $('leave-demo').hidden = !demo;
  document.body.classList.add('in-game');
  $('session-label').textContent = demo ? 'DEMONSTRATION' : timed ? 'THE SESSION' : 'FREE SPIN';
  const venue=venueById(world.selectedVenue);
  $('run-status').textContent = `${venue.name.toUpperCase()} / ${demo?'DEMO':'LIVE'}`;
  state.event=venue.name.toUpperCase();state.eventTime=2.5;
  void audio.start();
  $('pause').focus({ preventScroll: true }); updateHUD();
}
function pause() {
  if (phase !== 'playing') return;
  phase = 'paused'; clearInput(); audio.update(state, false);
  for(const id of ['restart','quit'])$<HTMLButtonElement>(id).disabled=specialLocked(state);
  $<HTMLDialogElement>('pause-dialog').showModal();
}
function resume() {
  if (phase !== 'paused' || contextLost) return;
  closeDialogs(); clearInput(); phase = 'playing'; last = performance.now(); void audio.start();
}
function home() {
  if(specialLocked(state))return;
  closeDialogs(); clearInput(); state = createCar(); phase = 'menu'; demo = false; world?.reset();
  $('menu').hidden = false; $('menu-shade').hidden = false; $('hud').hidden = true;
  document.body.classList.remove('in-game','is-cooked'); audio.update(state, false);
  expandMenu(true);
  $('best').textContent = best ? best.toLocaleString() : '—'; $('start').focus({ preventScroll: true });
}
function cooked() {
  phase='cooked';closeDialogs();clearInput();audio.update(state,false);
  document.body.classList.add('is-cooked');
  $('cooked-reason').textContent=state.failure.reason==='friend'
    ? 'YOUR FRIEND DIED. THE SHOW IS OVER.'
    : state.failure.friend && !state.failure.driver ? 'YOUR FRIEND FELL FROM THE CAR.'
    : 'YOU FELL FROM THE CAR. RUN FORFEITED.';
  $('cooked-points').textContent=`−${state.failure.lostScore.toLocaleString()}`;
  $('cooked-cred').textContent=`−${state.failure.lostCred.toLocaleString()}`;
  $<HTMLDialogElement>('cooked-dialog').showModal();
  $('cooked-retry').focus({preventScroll:true});
  updateHUD();
}
function finish() {
  if(state.failure.active){cooked();return;}
  phase = 'results'; clearInput(); audio.update(state, false);
  const score = Math.floor(state.score), newBest = timed && !demo && score > best;
  if (newBest) {
    best = score;
    try { localStorage.setItem('spin-best-v1', String(best)); } catch { /* In-memory record still works. */ }
  }
  $('result-eyebrow').textContent = demo ? 'DEMONSTRATION COMPLETE' : newBest ? 'NEW PERSONAL BEST' : 'SESSION COMPLETE';
  $('final-score').textContent = score.toLocaleString();
  $('final-doughnuts').textContent = String(state.doughnuts);
  $('final-tyres').textContent = `${Math.round(state.tyres)}%`;
  $('final-best').textContent = best.toLocaleString();
  $('final-perches').textContent = String(state.perch.completed);
  $('final-perch-bonus').textContent = state.perch.totalBonus.toLocaleString();
  $('final-dances').textContent = String(state.friend.completed);
  $('final-dance-bonus').textContent = state.friend.totalBonus.toLocaleString();
  $('final-crew-stunts').textContent = String(state.duo.completed+state.special.completed);
  $('final-cred').textContent = String(state.streetCred);
  $('final-links').textContent = String(state.tricks.links);
  $('final-link-bonus').textContent = state.tricks.totalBonus.toLocaleString();
  $('result-advice').textContent = demo ? 'Your turn. Hold W + A + Space to charge the perch, then tap E to climb out and again to return.' : state.perch.completed > 0 ? 'Stunt bonus banked. The neighbours will be discussing this.' : state.finale ? 'Tyres finished. Crowd impressed. Budget committee unavailable.' : state.doughnuts ? 'You found the circle. Try linking both directions in your next session.' : 'Try W + A + Space together to get your first doughnut going.';
  $<HTMLDialogElement>('results-dialog').showModal();
}
function stunt() {
  if (phase !== 'playing' || demo || contextLost) return;
  if (!requestPerch(state, timed)) {
    const reason = perchBlockReason(state, timed);
    if (reason) { state.event = reason; state.eventTime = 1.5; }
  }
  updateHUD();
}
function crew() {
  if (phase !== 'playing' || demo || contextLost) return;
  if (world?.friendStatus === 'error') { void world.loadFriend(); return; }
  if (world?.friendStatus !== 'ready') return;
  if (!requestFriend(state, timed ? RUN_SECONDS-state.time : Infinity)) {
    state.event = friendBlockReason(state, timed ? RUN_SECONDS-state.time : Infinity) ?? '';
    state.eventTime = 2;
  }
  updateHUD();
}
let routineToastUntil=0;
function chooseRoutine(value:number) {
  selectRoutine(state,value);
  $<HTMLSelectElement>('routine-select').value=String(state.selectedRoutine);
  const action=source==='gamepad'?'X / □':source==='touch'?'STUNT':'E';
  $('routine-toast').textContent=`${PERCH_ROUTINES[state.selectedRoutine]} · ${action} TO USE${state.perch.phase!=='driving'?' NEXT':''}`;
  $('routine-toast').hidden=false;routineToastUntil=state.time+2.2;
  updateHUD();
}
function cycleRoutine() {
  if (phase !== 'playing' || demo) return;
  chooseRoutine((state.selectedRoutine+1)%PERCH_ROUTINES.length);
}
function camera() {
  if (!world) return;
  world.cameraMode = (world.cameraMode + 1) % 3;
  fields['camera-label'].textContent = ['ARENA CAM', 'CHASE CAM', 'OVERHEAD CAM'][world.cameraMode];
}
function expandMenu(open: boolean) {
  const closingRegion = open ? document.querySelector<HTMLElement>('.cover-stage')! : $('menu-panel');
  if (closingRegion.contains(document.activeElement)) $('menu-toggle').focus({ preventScroll: true });
  $('menu').classList.toggle('expanded', open);
  $('menu-panel').inert = !open;
  $('menu-panel').setAttribute('aria-hidden', String(!open));
  $('menu-toggle').setAttribute('aria-expanded', String(open));
  $('menu-toggle').textContent = open ? '[ CLOSE MENU − ]' : '[ MENU + ]';
  $('quick-play').tabIndex = open ? -1 : 0;
  document.querySelector<HTMLElement>('.cover-stage')!.inert = open;
}
document.querySelector<HTMLAnchorElement>('.wordmark')!.addEventListener('click', event => {
  event.preventDefault();home();
});
$('menu-toggle').addEventListener('click', () => expandMenu(!$('menu').classList.contains('expanded')));
$('menu-settings').addEventListener('click', () => openDialog('settings-dialog'));
$('quick-play').addEventListener('click', () => start());
expandMenu(false);
$('start').addEventListener('click', () => start());
$('demo').addEventListener('click', () => start(true));
$('learn').addEventListener('click', () => start(false, true));
$('lesson-close').addEventListener('click', () => { learning = false; $('lesson').hidden = true; });
$('mode-session').addEventListener('click', () => setMode(true));
$('mode-practice').addEventListener('click', () => setMode(false));
$('howto').addEventListener('click', () => openDialog('help-dialog'));
$('settings').addEventListener('click', () => openDialog('settings-dialog'));
$('pause').addEventListener('click', pause);
$('perch-action').addEventListener('click', stunt);
$('friend-action').addEventListener('click', crew);
$('routine-select').addEventListener('change', () => {
  chooseRoutine(Number($<HTMLSelectElement>('routine-select').value));
  if (phase === 'playing') $<HTMLSelectElement>('routine-select').blur();
});
$('resume').addEventListener('click', resume);
$('restart').addEventListener('click', () => start(demo, learning));
$('quit').addEventListener('click', home);
$('results-home').addEventListener('click', home);
$('cooked-home').addEventListener('click', home);
$('cooked-retry').addEventListener('click', () => start(false));
$<HTMLDialogElement>('cooked-dialog').addEventListener('cancel', e => { e.preventDefault(); home(); });
$('again').addEventListener('click', () => start(false));
$('leave-demo').addEventListener('click', () => start(false));
$('reload').addEventListener('click', () => location.reload());
$<HTMLInputElement>('volume').addEventListener('input', e => {
  audio.volume = Number((e.target as HTMLInputElement).value) / 100;
});
$('sound').addEventListener('click', () => {
  audio.muted = !audio.muted;
  $('sound').setAttribute('aria-pressed', String(audio.muted));
  $('sound').setAttribute('aria-label', audio.muted ? 'Unmute sound' : 'Mute sound');
  $('sound').classList.toggle('muted', audio.muted);
  if (phase === 'playing') void audio.start();
});
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(button => {
  button.addEventListener('click', () => button.closest('dialog')?.close());
});
$<HTMLDialogElement>('pause-dialog').addEventListener('cancel', e => { e.preventDefault(); resume(); });
$<HTMLDialogElement>('results-dialog').addEventListener('cancel', e => { e.preventDefault(); home(); });
$<HTMLInputElement>('assist').addEventListener('change', e => assists = (e.target as HTMLInputElement).checked);
$<HTMLInputElement>('quality').addEventListener('change', e => world?.setQuality((e.target as HTMLInputElement).checked));
document.body.classList.toggle('reduced-motion', reducedMotion);
$<HTMLInputElement>('reduced').addEventListener('change', e => {
  reducedMotion = (e.target as HTMLInputElement).checked;
  document.body.classList.toggle('reduced-motion', reducedMotion);
});
document.querySelectorAll<HTMLButtonElement>('.swatch').forEach((button, index) => {
  button.addEventListener('click', () => {
    world?.setPaint(button.dataset.color!);
    document.querySelectorAll('.swatch').forEach(el => { el.classList.toggle('selected', el === button); el.setAttribute('aria-pressed', String(el === button)); });
    $('paint-name').textContent = `${['SILVER','FOREST','OXBLOOD','CHAMPAGNE'][index]} / 0${index + 1}`;
  });
});
async function chooseCar(id: CarId) {
  if (!world || !graphicsReady || contextLost || changingCar || phase !== 'menu') return;
  const select = $<HTMLSelectElement>('car-select');
  changingCar = true; select.disabled = true;
  $<HTMLSelectElement>('venue-select').disabled = true;
  $('car-status').dataset.state = 'loading';
  $('car-status').textContent = 'Preparing your machine…';
  for (const id of ['start', 'demo', 'learn', 'quick-play']) $<HTMLButtonElement>(id).disabled = true;
  try {
    await world.selectCar(id, (loaded, total) => {
      $('car-status').textContent = total > 0 ? `Loading ${Math.round(loaded / total * 100)}%` : 'Loading bodywork…';
    });
    state = createCar(); world.reset();
    $('car-status').textContent = `${CARS.find(car => car.id === id)!.name} ready.`;
    $('car-status').dataset.state = 'ready';
  } catch (error) {
    console.error('Car selection failed', error);
    $('car-status').textContent = 'Could not load that car. Choose it again to retry.';
    $('car-status').dataset.state = 'error';
  } finally {
    select.value = world.selectedCar;
    changingCar = false;
    select.disabled = contextLost || !graphicsReady;
    $<HTMLSelectElement>('venue-select').disabled = contextLost || !graphicsReady;
    for (const id of ['start', 'demo', 'learn', 'quick-play']) $<HTMLButtonElement>(id).disabled = contextLost || !graphicsReady;
  }
}
function updateVenueUI() {
  const venue=venueById(world?.selectedVenue ?? 'the-yard');
  document.body.dataset.venue=venue.id;
  $<HTMLSelectElement>('venue-select').value=venue.id;
  $('venue-overline').textContent=`${venue.name.toUpperCase()} / SELECT YOUR SESSION`;
  $('venue-description').textContent=venue.description;
  $('venue-sponsor').textContent=venue.sponsor;
  $('cooked-venue').textContent=`${venue.name.toUpperCase()} WENT QUIET`;
  for(const id of ['quit','results-home','cooked-home'])$(id).textContent='BACK TO MENU';
}
function chooseVenue(id: VenueId) {
  if(!world || !graphicsReady || contextLost || changingCar || phase!=='menu') {
    updateVenueUI();return;
  }
  try {
    world.selectVenue(id);
    clearInput();state=createCar();world.configureSimulation(state);
    updateVenueUI();
    $('launch-status').textContent=`${venueById(id).name} ready. ${venueById(id).tagline}`;
    $('launch-status').dataset.state='ready';
  } catch(error) {
    console.error('Venue selection failed',error);
    updateVenueUI();
    $('launch-status').textContent='Could not prepare that venue. Select it again to retry.';
    $('launch-status').dataset.state='error';
  }
}
$('venue-select').addEventListener('change',event=>{
  const id=(event.target as HTMLSelectElement).value;
  if(isVenueId(id))chooseVenue(id);
});
$('story-open').addEventListener('click',()=>openDialog('story-dialog'));
$('car-select').addEventListener('change', event => {
  const id = (event.target as HTMLSelectElement).value;
  if (isCarId(id)) void chooseCar(id);
});
const driveKeys = ['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'];
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) {
    if (e.code === 'Escape' && phase === 'playing') pause();
    return;
  }
  if (phase === 'playing' && driveKeys.includes(e.code)) {
    e.preventDefault(); keys.add(e.code); source = 'keyboard';
  }
  if (e.repeat || dialogs.some(d => d.open)) return;
  if (phase === 'menu' && e.code === 'Enter' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLAnchorElement) && !(e.target instanceof HTMLSelectElement) && !(e.target instanceof HTMLInputElement)) {
    e.preventDefault(); start();
  }
  if (phase === 'playing') {
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); pause(); }
    if (e.code === 'KeyC') camera();
    if (e.code === 'KeyE') { e.preventDefault(); stunt(); }
    if (e.code === 'KeyF') { e.preventDefault(); crew(); }
    if (e.code === 'KeyQ') { e.preventDefault(); cycleRoutine(); }
    if (e.code === 'KeyR') start(demo, learning);
  }
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => { clearInput(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInput(); pause(); } });
window.addEventListener('gamepaddisconnected', () => { gamepadButtons.clear(); pause(); });
window.addEventListener('resize', () => world?.resize());
document.querySelectorAll<HTMLButtonElement>('[data-control]').forEach(button => {
  const control = button.dataset.control!;
  button.addEventListener('pointerdown', e => {
    if (phase !== 'playing' || demo) return;
    e.preventDefault(); button.setPointerCapture(e.pointerId); touch.add(control); source = 'touch';
  });
  const release = () => touch.delete(control);
  button.addEventListener('pointerup', release); button.addEventListener('pointercancel', release); button.addEventListener('lostpointercapture', release);
});
function pollGamepad(): Gamepad | undefined {
  const pad = navigator.getGamepads?.().find(p => p?.connected && p.mapping === 'standard') ?? undefined;
  // Poll discrete edges in menus, demos and pauses too, so a held button never repeats on resume.
  for (const index of [0, 1, 2, 3, 4, 9]) {
    const pressed = !!pad?.buttons[index]?.pressed;
    const fresh = pressed && !gamepadButtons.has(index);
    if (pressed) gamepadButtons.add(index); else gamepadButtons.delete(index);
    if (!fresh) continue;
    source = 'gamepad';
    const otherDialog = dialogs.some(d => d.open && d.id !== 'pause-dialog');
    if (phase==='cooked' && !contextLost) {
      if(index===0 || index===9)start(false);
      else if(index===1)home();
      continue;
    }
    if (otherDialog || contextLost) continue;
    if (index === 9) {
      if (phase === 'paused') resume();
      else if (phase === 'playing') pause();
      else if (phase === 'menu') start();
    } else if (index === 0 && phase === 'menu') start();
    else if (phase === 'playing' && index === 2) stunt();
    else if (phase === 'playing' && index === 3) camera();
    else if (phase === 'playing' && index === 1) crew();
    else if (phase === 'playing' && index === 4) cycleRoutine();
  }
  return pad;
}
function input(pad?: Gamepad): Input {
  const held = (...codes: string[]) => codes.some(c => keys.has(c));
  let throttle = held('KeyW','ArrowUp') || touch.has('throttle') ? 1 : 0;
  let brake = held('KeyS','ArrowDown') || touch.has('brake') ? 1 : 0;
  let steer = digitalSteering(held('KeyA','ArrowLeft') || touch.has('left'),
    held('KeyD','ArrowRight') || touch.has('right'));
  let handbrake = held('Space') || touch.has('handbrake');
  if (pad) {
    const axis = pad.axes[0] || 0;
    const stick = stickSteering(axis);
    if (stick !== null) steer = stick;
    throttle = Math.max(throttle, pad.buttons[7]?.value ?? 0);
    brake = Math.max(brake, pad.buttons[6]?.value ?? 0);
    handbrake ||= !!pad.buttons[0]?.pressed;
    if (Math.abs(axis) > 0.15 || (pad.buttons[7]?.value ?? 0) > 0.05
      || (pad.buttons[6]?.value ?? 0) > 0.05 || pad.buttons[0]?.pressed) source = 'gamepad';
  }
  return { throttle, brake, steer, handbrake };
}
function updatePerchHUD() {
  const p = state.perch;
  const active = p.phase !== 'driving';
  const timing = routineTiming(p.routine);
  $<HTMLSelectElement>('routine-select').disabled = demo;
  const reason = perchBlockReason(state, timed || demo);
  const ready = !active && reason === null;
  const returning = p.phase === 'returning';
  const safety = perchSafety(state, timed || demo);
  const urgent = safety.timeWarning;
  const panel = $('perch-panel');
  panel.classList.toggle('ready', ready);
  panel.classList.toggle('active', active);
  panel.classList.toggle('danger', active && (urgent || p.bailed));
  $('perch-phase').textContent = p.bailed && active ? 'BONUS LOST'
    : returning ? 'CLIMBING BACK IN'
    : active && urgent ? 'GET BACK IN'
    : p.phase === 'climbing' ? 'CLIMBING OUT'
    : p.phase === 'perched' ? 'CONTROLS LATCHED'
    : ready ? 'READY TO GO' : 'FIND YOUR CIRCLE';
  const meter = Math.round(active ? p.risk * 100 : p.stable / PERCH.chargeSeconds * 100);
  $('perch-bar').style.width = `${meter}%`;
  $('perch-meter').setAttribute('aria-valuenow', String(meter));
  $('perch-meter').setAttribute('aria-label', active ? 'Perch risk' : 'Stable spin charge');
  $('perch-value').textContent = active ? `+${Math.floor(p.pending).toLocaleString()}` : `${p.stable.toFixed(1)} / ${PERCH.chargeSeconds.toFixed(1)}s`;
  $('perch-detail').textContent = active ? `${safety.remaining.toFixed(1)}s LEFT` : 'STEADY SPIN';
  $('perch-action').querySelector('kbd')!.textContent = source === 'gamepad' ? 'X / □' : source === 'touch' ? 'TAP' : 'E';
  $('perch-hint').textContent = active
    ? p.bailed ? 'Bonus lost. Returning to the wheel.'
    : returning ? 'Returning to the wheel. Bonus still unbanked.'
    : safety.clearance < 5 ? `EDGE BONUS · ${safety.clearance.toFixed(1)}m clearance. Keep it clean.`
    : safety.timeWarning ? 'Deadline approaching. Start your return now.'
    : `Bonus is unbanked. Tap to return; allow ${timing.return}s.`
    : ready ? 'Tap to climb out. The car keeps spinning.'
    : reason === 'KEEP THE CIRCLE STEADY' ? 'Hold this direction to fill the charge.'
    : reason === 'HOLD A STEADY DOUGHNUT' ? 'Hold throttle, steering and handbrake. Close edges earn more.'
    : (reason ?? 'Find your circle.');
  const action = $<HTMLButtonElement>('perch-action');
  action.disabled = phase !== 'playing' || demo || returning || (!active && !ready);
  $('perch-action-label').textContent = demo ? 'DEMO DRIVER'
    : returning ? 'RETURNING…'
    : active ? 'GET BACK IN'
    : ready ? 'CLIMB OUT'
    : 'BUILD YOUR SPIN';
}
function updateFriendHUD() {
  const f=state.friend, status=world?.friendStatus ?? 'loading';
  const d=state.duo, duo=d.phase!=='riding';
  $('street-cred').textContent=String(state.streetCred);
  if(state.special.active) {
    const p=state.special,show=CREW_SPECIALS[p.index],progress=Math.round(p.elapsed/show.seconds*100);
    $('crew-title').textContent='FRIEND EXCLUSIVE';
    $('friend-value').textContent=`${show.name} · ${(show.seconds-p.elapsed).toFixed(1)}s`;
    $('friend-bar').style.width=`${progress}%`;
    $('friend-meter').setAttribute('aria-valuenow',String(progress));
    $('friend-meter').setAttribute('aria-label','Friend exclusive progress');
    $('friend-panel').classList.add('active');$('friend-panel').classList.remove('contact');
    $('friend-hint').textContent=specialLocked(state)?'Crew takeover. Burnout, smoke, reveal — then the wheel is yours.'
      :'Your friend has the spotlight. Keep the car clear of contact.';
    $<HTMLButtonElement>('friend-action').disabled=true;
    $('friend-action-label').textContent=specialLocked(state)?'CREW CONTROLS THE CAR':'CREW SHOW IN PROGRESS';
    return;
  }
  $('crew-title').textContent=duo?'CREW SHOWTIME':f.phase==='seated'?'THREE CLEAN':'DANCE CIRCLE';
  if(duo) {
    const timing=routineTiming(d.routine);
    const left=d.phase==='holding'?Math.max(0,CREW_REWARD.hold-d.elapsed):d.phase==='returning'?d.pose*timing.return:(1-d.pose)*timing.exit;
    $('friend-value').textContent=`${PERCH_ROUTINES[d.routine]} · ${left.toFixed(1)}s`;
    const progress=Math.round(d.pose*100);
    $('friend-bar').style.width=`${progress}%`;
    $('friend-meter').setAttribute('aria-valuenow',String(progress));
    $('friend-panel').classList.remove('contact');
    $('friend-meter').setAttribute('aria-label','Crew stunt extension');
    $('friend-panel').classList.add('active');
    $('friend-hint').textContent=d.phase==='returning'?'Your friend is climbing back in.':
      'Three clean doughnuts! Your friend joins the show. Any collision means COOKED.';
    $<HTMLButtonElement>('friend-action').disabled=true;
    $('friend-action-label').textContent=d.phase==='returning'?'GETTING BACK IN':'CREW STUNT ACTIVE';
    return;
  }
  const remaining=timed ? RUN_SECONDS-state.time : Infinity;
  const reason=friendBlockReason(state, remaining), transfer=friendTransfer(f);
  const radius=Math.hypot(state.x-f.x,state.z-f.z);
  const progress=f.phase==='dancing' ? Math.min(100,f.angle/(Math.PI*2*FRIEND.laps)*100)
    : f.phase==='seated' ? (d.ready>0?100:d.clean/CREW_REWARD.donuts*100) : f.outcome==='success' ? 100 : 0;
  $('friend-bar').style.width=`${progress}%`;
  $('friend-meter').setAttribute('aria-valuenow',String(Math.round(progress)));
  $('friend-meter').setAttribute('aria-label',f.phase==='seated'?'Three clean doughnuts':'Clean orbit progress');
  $('friend-panel').classList.toggle('active',f.phase==='dancing');
  $('friend-panel').classList.toggle('contact',f.outcome==='contact');
  $('friend-value').textContent=transfer ? `${f.phase==='exiting'?'STEPPING OUT':'GETTING IN'} · ${Math.round(f.progress*100)}%`
    : f.phase==='dancing' ? `${f.laps} / ${FRIEND.laps} LAPS · ${Math.ceil(FRIEND.seconds-f.elapsed)}s · ${radius.toFixed(1)}m`
    : f.phase==='seated' ? (d.ready>0?'CREW READY · FIND A CLEAR CIRCLE':`${d.clean} / 3 CLEAN DOUGHNUTS`) : f.outcome==='success' ? 'CIRCLE BANKED · PICKUP' : 'REGROUP · PICKUP';
  $('friend-hint').textContent=status==='error' ? 'Crew could not load. Tap to retry.'
    : status!=='ready' ? 'Preparing your animated friend…'
    : transfer ? 'Car held still until your friend is clear.'
    : f.phase==='dancing' ? 'Two clean sliding laps, 4–11m away. Hitting your friend is fatal and wipes your run.'
    : f.phase==='seated' ? `3 clean doughnuts = crew stunt. ${state.special.queued?`${state.special.queued} point shows queued.`:`Next exclusive: ${state.special.nextScore.toLocaleString()} points.`} Stop in open space + F for a dance circle.`
    : (reason ?? 'Tap to pick up your friend.');
  const button=$<HTMLButtonElement>('friend-action');
  button.disabled=phase!=='playing'||demo||status==='loading'||(status==='ready'&&reason!==null);
  button.querySelector('kbd')!.textContent=source==='gamepad'?'B / ○':source==='touch'?'TAP':'F';
  $('friend-action-label').textContent=status==='error'?'RETRY CREW':status!=='ready'?'LOADING CREW…'
    : transfer?'PLEASE WAIT':f.phase==='seated'?'LET FRIEND OUT':'PICK UP FRIEND';
}
function updateHUD() {
  const audioMessages = { idle: 'Sound starts when you drive.', loading: 'Loading recorded sounds…',
    ready: 'Recorded engine + tyres ready.', partial: 'Some sounds could not load. Reload to retry.',
    unavailable: 'Audio unavailable. Check browser sound permissions, then reload.' };
  $('audio-status').textContent = audioMessages[audio.status];
  if (learning) {
    const [title, text] = lesson.text(source);
    $('lesson-title').textContent = title; $('lesson-text').textContent = text;
    $('lesson-close').textContent = lesson.step === 4 ? 'GOT IT — KEEP DRIVING' : 'Continue without tips';
  }
  updatePerchHUD(); updateFriendHUD();
  driving.update(state, liveInput, source, timed || demo, demo, phase === 'playing');
  $('routine-toast').hidden=state.time>=routineToastUntil;
  const qualities=showStyle(state);
  $('show-qualities').textContent=Object.entries(qualities).map(([name,value])=>`${name.toUpperCase()} ${Math.round(value*100)}`).join(' / ');
  fields.score.textContent = Math.floor(state.score).toString().padStart(5,'0');
  fields.combo.textContent = `×${state.combo} MULTIPLIER`;
  const seconds = Math.ceil(Math.max(0, RUN_SECONDS - state.time));
  fields.timer.textContent = timed || demo ? `${Math.floor(seconds/60)}:${(seconds%60).toString().padStart(2,'0')}` : '∞';
  fields.timer.classList.toggle('urgent', seconds <= 15 && (timed || demo));
  fields.trick.textContent = state.eventTime > 0 ? state.event : '';
  fields['hype-label'].textContent = state.hype > 75 ? 'THE CROWD IS YOURS' : state.hype > 45 ? 'MAKING NOISE' : state.hype > 15 ? 'THEY SEE YOU' : 'WARMING UP';
  fields['hype-bar'].style.width = `${state.hype}%`;
  fields.tyres.textContent = state.burst ? 'ON RIMS' : `${Math.round(state.tyres)}%`;
  fields.heat.textContent = `${Math.round(state.heat)}°C`;
  fields['tyre-bar'].style.width = `${state.tyres}%`;
  fields.speed.textContent = String(Math.round(state.speed * 3.6));
  fields['rpm-bar'].style.width = `${clamp(state.rpm/7500*100,0,100)}%`;
  fields['camera-label'].textContent = ['ARENA CAM','CHASE CAM','OVERHEAD CAM'][world?.cameraMode ?? 0];
  map.clearRect(0,0,180,180);
  const venue=venueById(world?.selectedVenue ?? 'the-yard'),boundary=venue.boundary;
  const extent=boundaryExtents(boundary),scale=73/Math.max(extent.halfWidth,extent.halfLength);
  map.strokeStyle = 'rgba(231,229,210,.4)'; map.lineWidth = 1;
  map.beginPath();
  if(boundary.kind==='circle')map.arc(90,90,boundary.radius*scale,0,Math.PI*2);
  else {
    boundary.points.forEach((p,i)=>i===0?map.moveTo(90+p.x*scale,90+p.z*scale):map.lineTo(90+p.x*scale,90+p.z*scale));
    map.closePath();
  }
  map.stroke();
  map.strokeStyle = 'rgba(231,229,210,.12)';map.beginPath();map.arc(90,90,10*scale,0,Math.PI*2);map.stroke();
  map.fillStyle=venue.accent;
  for(const obstacle of venue.obstacles){
    map.save();map.translate(90+obstacle.x*scale,90+obstacle.z*scale);
    map.rotate(-obstacle.yaw);
    map.fillRect(-obstacle.halfWidth*scale,-obstacle.halfLength*scale,
      obstacle.halfWidth*2*scale,obstacle.halfLength*2*scale);
    map.restore();
  }
  if (state.friend.phase!=='seated') {
    map.fillStyle=state.friend.outcome==='contact'?'#ff9393':'#c0dba8';
    map.beginPath();map.arc(90+state.friend.x*scale,90+state.friend.z*scale,3,0,Math.PI*2);map.fill();
  }
  map.save();map.translate(90+state.x*scale,90+state.z*scale);map.rotate(-state.yaw);
  map.fillStyle = '#769ffc';map.beginPath();map.moveTo(0,7);map.lineTo(-4,-4);map.lineTo(4,-4);map.closePath();map.fill();map.restore();
}
function failure(message: string) {
  graphicsReady = false;
  $<HTMLSelectElement>('car-select').disabled = true;
  $<HTMLSelectElement>('venue-select').disabled = true;
  $('error-message').textContent = message; $('error').hidden = false;
  $('launch-status').textContent = message; $('launch-status').dataset.state = 'error';
  $('start-label').textContent = 'LOAD FAILED';
  for (const id of ['start', 'demo', 'learn', 'quick-play']) $<HTMLButtonElement>(id).disabled = true;
}
try {
  world = new World($('world'), (loaded, total) => {
    if (contextLost || graphicsReady || $('launch-status').dataset.state === 'error') return;
    $('load-number').textContent = total > 0 ? String(Math.round(loaded / total * 100)).padStart(2,'0') : '…';
    $('launch-status').textContent = total > 0 && loaded < total
      ? '01 / RECEIVING BODYWORK' : '02 / PREPARING CAR + DRIVER';
  });
  $('start-label').textContent = 'LOADING GAME…';
  void world.ready.then(() => {
    if (contextLost || $('launch-status').dataset.state === 'error') return;
    audio.prepare();
    $('launch-status').textContent = '03 / SETTING UP THE YARD';
  }, () => { /* Reported by the settled handler below. */ });
  // The world stays hidden until it has settled, so nothing visibly pops in.
  void world.settled.then(() => {
    if (contextLost) return;
    graphicsReady = true;
    document.body.classList.add('world-ready');
    $<HTMLSelectElement>('car-select').disabled = false;
    $<HTMLSelectElement>('venue-select').disabled = false;
    updateVenueUI();
    for (const id of ['start', 'demo', 'learn', 'quick-play']) $<HTMLButtonElement>(id).disabled = false;
    $('start-label').textContent = 'PLAY NOW';
    $('launch-status').textContent = 'Ready to drive. New here? Choose LEARN TO DRIVE below.';
    $('launch-status').dataset.state = 'ready';
    $('menu').classList.add('loaded');
    $('load-number').textContent = 'READY'; $('load-unit').textContent = '';
  }).catch(error => {
    console.error('Asset loading failed', error);
    failure(error instanceof Error ? error.message : 'The car could not load. Reload to try again.');
  });
  world.renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault(); contextLost = true; pause();
    failure('Graphics context lost. Reload to restart the game.');
  });
} catch (error) {
  failure('This game needs WebGL 2. Enable hardware acceleration or try a current Chrome, Edge, Firefox or Safari browser.');
  console.error(error);
}
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min((now-last)/1000,0.08); last = now;
  if (!world || contextLost) return;
  const pad = document.hasFocus() && !document.hidden ? pollGamepad() : undefined;
  if (phase === 'playing') {
    world.configureSimulation(state);
    const controls = input(pad);
    if (phase === 'playing') {
      accumulator += dt;
      while (accumulator >= FIXED_STEP) {
        liveInput = demo ? demoInput(state) : controls;
        stepCar(state, liveInput, FIXED_STEP, assists, timed || demo); accumulator -= FIXED_STEP;
        if(state.failure.active){cooked();break;}
        if (learning) lesson.update(state, liveInput, FIXED_STEP);
        if ((timed || demo) && state.time >= RUN_SECONDS) { finish(); break; }
      }
    }
  }
  audio.update(state, phase === 'playing', liveInput);
  const visible=document.hasFocus() && !document.hidden;
  if(phase==='cooked' && visible)state.failure.elapsed=Math.min(4,state.failure.elapsed+dt);
  const worldDt=phase==='paused'||phase==='results'||(phase==='cooked' && !visible)?0:phase==='cooked'?dt*.25:dt;
  world.update(state, worldDt, phase === 'menu', reducedMotion);
  hudClock += dt;
  if (hudClock > 0.08 && (phase !== 'menu' || $<HTMLDialogElement>('settings-dialog').open)) {
    updateHUD(); hudClock = 0;
  }
}
requestAnimationFrame(frame);
