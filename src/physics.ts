import { createTricks, stepTricks, SWITCHBACK, type TrickState } from './tricks.ts';
import { createFriend, friendTransfer, stepFriend, type FriendState } from './friend-challenge.ts';
import { PERCH_ROUTINES, routineTiming } from './routines.ts';
import { createCrewReward, stepCrewReward, type CrewReward } from './crew-reward.ts';
import { cookRun, createFailure, friendOnFoot, type RunFailure } from './run-failure.ts';
import { createCrewSpecial, stepCrewSpecial, specialLocked, driveSpecial, type CrewSpecial } from './crew-special.ts';
import { showRate, showStyle } from './show-score.ts';
import { stepSpecialRunner } from './friend-runner.ts';
import { DEFAULT_BOUNDARY, DEFAULT_FOOTPRINT, sweepCollision, solidClearance, type Boundary, type Footprint, type Obstacle } from './collision.ts';

/** Metres, seconds, radians. Fixed-step simulation, independent of the renderer. */
export const PIT_RADIUS = 32;
export const RUN_SECONDS = 90;
export const FIXED_STEP = 1 / 120;
export interface Input { throttle: number; brake: number; steer: number; handbrake: boolean }
export const PERCH = { chargeSeconds: 3, exitSeconds: 0.8, returnSeconds: 0.65, maxHold: 7, minHold: 0.75, cooldown: 2 } as const;
export interface PerchState {
  phase: 'driving' | 'climbing' | 'perched' | 'returning';
  routine: number; pose: number; stable: number; direction: number; cooldown: number;
  hold: number; risk: number; pending: number; lockedSteer: number;
  driftX: number; driftZ: number; bailed: boolean;
  completed: number; totalBonus: number; failed: number;
}
export interface CarState {
  duo: CrewReward; special: CrewSpecial; failure: RunFailure; streetCred: number;
  selectedRoutine: number;
  footprint: Footprint; obstacles: Obstacle[]; boundary: Boundary;
  friend: FriendState;
  tricks: TrickState;
  perch: PerchState;
  x: number; z: number; vx: number; vz: number; yaw: number; yawRate: number;
  steering: number; speed: number; slip: number; rpm: number; heat: number; tyres: number;
  score: number; hype: number; combo: number; driftTime: number; rotation: number;
  doughnuts: number; time: number; collisionCooldown: number; hit: boolean;
  burst: boolean; finale: boolean; event: string; eventTime: number;
}
export function createCar(): CarState {
  return {
    duo: createCrewReward(), special: createCrewSpecial(), failure: createFailure(), streetCred: 0,
    selectedRoutine: 0,
    footprint: {...DEFAULT_FOOTPRINT}, obstacles: [], boundary: {...DEFAULT_BOUNDARY},
    friend: createFriend(),
    tricks: createTricks(),
    perch: {
      phase: 'driving', routine: 0, pose: 0, stable: 0, direction: 0, cooldown: 0,
      hold: 0, risk: 0, pending: 0, lockedSteer: 0, driftX: 0, driftZ: 0,
      bailed: false, completed: 0, totalBonus: 0, failed: 0,
    },
    x: 0, z: 0, vx: 0, vz: 0, yaw: -0.42, yawRate: 0, steering: 0,
    speed: 0, slip: 0, rpm: 900, heat: 18, tyres: 100,
    score: 0, hype: 0, combo: 1, driftTime: 0, rotation: 0, doughnuts: 0,
    time: 0, collisionCooldown: 0, hit: false, burst: false, finale: false,
    event: 'BIG NOISE. SMALL CHANGE.', eventTime: 2,
  };
}
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const approach = (value: number, goal: number, rate: number, dt: number) =>
  value + (goal - value) * (1 - Math.exp(-rate * dt));
const smoothstep = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t);
};

/** Null means a new climb-out can begin. Shared by simulation and HUD. */
export function perchBlockReason(s: CarState, timed = true): string | null {
  const timing = routineTiming(s.perch.routine);
  if (s.failure.active) return 'RUN ENDED · COOKED';
  if (s.special.active && s.special.index===4) return 'FRIEND EXCLUSIVE IN PROGRESS';
  if (timed && RUN_SECONDS - s.time < timing.exit + timing.return + PERCH.minHold + 0.1) return 'NOT ENOUGH SESSION TIME';
  if (s.perch.phase !== 'driving') return 'STUNT IN PROGRESS';
  if (s.friend.phase !== 'seated') return 'PICK UP YOUR FRIEND FIRST';
  if (s.burst || s.tyres <= 12) return 'FRESH TYRES NEEDED';
  if (s.perch.cooldown > 0) return 'RESETTING · FIND YOUR CIRCLE';
  if (s.hit || s.collisionCooldown > 0) return 'RECOVER YOUR SPIN';
  if (s.speed < 4 || s.speed > 18 || s.slip < 0.18 || Math.abs(s.yawRate) < 0.55) return 'HOLD A STEADY DOUGHNUT';
  if (s.perch.stable < PERCH.chargeSeconds) return 'KEEP THE CIRCLE STEADY';
  return null;
}

/** One discrete button edge starts the climb or requests a return; never hold-to-repeat. */
export function requestPerch(s: CarState, timed = true): boolean {
  if (s.failure.active || (timed && s.time >= RUN_SECONDS)) return false;
  const p = s.perch;
  if (p.phase === 'climbing' || p.phase === 'perched') {
    p.phase = 'returning';
    s.event = 'CLIMBING BACK IN'; s.eventTime = routineTiming(p.routine).return;
    return true;
  }
  if (perchBlockReason(s, timed) !== null) return false;
  p.phase = 'climbing'; p.pose = 0; p.stable = 0; p.hold = 0;
  p.pending = 0; p.risk = 0; p.bailed = false; p.lockedSteer = s.steering;
  const radius = Math.hypot(s.x, s.z);
  p.driftX = radius > 1 ? s.x / radius : Math.cos(s.yaw);
  p.driftZ = radius > 1 ? s.z / radius : -Math.sin(s.yaw);
  s.event = `${PERCH_ROUTINES[p.routine]} · CONTROLS LATCHED`; s.eventTime = 1.8;
  return true;
}

function losePerch(s: CarState, reason: string) {
  const p = s.perch;
  if (p.bailed || p.phase === 'driving') return;
  p.bailed = true; p.pending = 0; p.failed++;
  p.phase = 'returning'; p.stable = 0; s.hype = 0; s.combo = 1;
  s.event = `PERCH LOST · ${reason}`; s.eventTime = 2.5;
}

function settlePerch(s: CarState) {
  const p = s.perch;
  if (!p.bailed) {
    const bonus = Math.floor(p.pending);
    if (bonus > 0) {
      s.score += bonus; p.totalBonus += bonus; p.completed++; s.streetCred += 20;
      s.hype = clamp(s.hype + 15, 0, 100); s.combo = 1 + Math.floor(s.hype / 25);
      s.event = `PERCH BANKED +${bonus.toLocaleString('en-US')}`; s.eventTime = 2.5;
    } else {
      s.event = 'BACK IN · HOLD THE PERCH TO EARN'; s.eventTime = 1.8;
    }
  }
  p.phase = 'driving'; p.pose = 0; p.stable = 0; p.direction = 0;
  p.cooldown = PERCH.cooldown; p.pending = 0; p.risk = 0; p.hold = 0;
  p.routine = s.selectedRoutine;
}

function stepPerch(s: CarState, dt: number, drifting: boolean, targetYaw: number, steer: number, timed: boolean) {
  const p = s.perch, timing = routineTiming(s.perch.routine);
  if (p.phase === 'driving') {
    p.cooldown = Math.max(0, p.cooldown - dt);
    const direction = Math.sign(s.yawRate);
    const steady = drifting && !s.burst && p.cooldown <= 0 && s.collisionCooldown <= 0
      && s.speed >= 4 && s.speed <= 18 && Math.abs(s.yawRate) >= 0.55
      && Math.abs(targetYaw - s.yawRate) < 0.3 && Math.sign(steer) === direction;
    if (steady) {
      if (p.direction !== direction) p.stable = 0;
      p.direction = direction;
      p.stable = Math.min(PERCH.chargeSeconds, p.stable + dt);
    } else { p.stable = 0; p.direction = 0; }
    return;
  }
  p.hold += dt;
  const clearance = solidClearance(s, s.footprint, s.obstacles, s.boundary);
  p.risk = clamp(Math.max(p.hold / timing.limit, 1 - clearance / 8), 0, 1);
  // Check throughout re-entry too: points are not banked until the driver is inside.
  if (s.hit) { losePerch(s, 'CONTACT BEFORE EXIT'); }
  if (s.burst) losePerch(s, 'TYRE POP');
  else if (p.hold >= timing.limit) losePerch(s, 'HELD TOO LONG');
  else if (!drifting) losePerch(s, 'SPIN BROKEN');
  if (timed && s.time >= RUN_SECONDS) {
    losePerch(s, 'SESSION ENDED'); settlePerch(s); return;
  }
  if (p.phase === 'climbing') {
    p.pose = Math.min(1, p.pose + dt / timing.exit);
    if (p.pose >= 1) p.phase = 'perched';
  } else if (p.phase === 'perched') {
    if (p.hold >= timing.exit + PERCH.minHold) {
      const style=showStyle(s);
      p.pending += dt * (90 + style.danger*240 + style.extremeness*120
        + style.ridiculousness*220 + style.coolness*150) * s.combo;
    }
  } else {
    p.pose = Math.max(0, p.pose - dt / timing.return);
    if (p.pose <= 0) settlePerch(s);
  }
}

export function stepCar(s: CarState, input: Input, dt: number, assists = true, timed = true) {
  if (!Number.isFinite(dt) || dt <= 0 || s.failure.active) return;
  dt = Math.min(dt, 1 / 30);
  if (timed && s.time >= RUN_SECONDS) return;
  const previous = { x:s.x, z:s.z, yaw:s.yaw };
  if (specialLocked(s)) {
    s.time = timed ? Math.min(RUN_SECONDS, s.time + dt) : s.time + dt;
    s.eventTime=Math.max(0,s.eventTime-dt);
    driveSpecial(s,dt);
    stepSpecialRunner(s,dt,previous);
    if (s.failure.active) return;
    stepTricks(s.tricks,0,false,true,dt);s.rotation=0;s.driftTime=0;
    stepCrewReward(s,dt,false,false,timed?RUN_SECONDS-s.time:Infinity);
    stepCrewSpecial(s,dt,false,timed?RUN_SECONDS-s.time:Infinity);
    return;
  }
  if (friendTransfer(s.friend)) {
    s.time = timed ? Math.min(RUN_SECONDS, s.time + dt) : s.time + dt;
    s.vx=0; s.vz=0; s.speed=0; s.yawRate=0; s.slip=0; s.hit=false;
    s.rpm=approach(s.rpm,900,9,dt); s.eventTime=Math.max(0,s.eventTime-dt);
    s.perch.stable=0; s.perch.direction=0;
    stepFriend(s,dt,previous,timed && s.time>=RUN_SECONDS);
    return;
  }
  const latched = s.perch.phase !== 'driving' && !s.perch.bailed;
  const throttle = latched ? 1 : clamp(input.throttle, 0, 1);
  const brake = latched ? 0 : clamp(input.brake, 0, 1);
  const steer = latched
    ? s.perch.lockedSteer * (1 - 0.25 * clamp(s.perch.hold / routineTiming(s.perch.routine).limit, 0, 1))
    : clamp(input.steer, -1, 1);
  const handbrake = latched || input.handbrake;
  s.time = timed ? Math.min(RUN_SECONDS, s.time + dt) : s.time + dt;
  s.hit = false;
  s.collisionCooldown = Math.max(0, s.collisionCooldown - dt);
  s.eventTime = Math.max(0, s.eventTime - dt);
  s.steering = approach(s.steering, steer, 7, dt);
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
  const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
  let forward = s.vx * fx + s.vz * fz;
  let lateral = s.vx * rx + s.vz * rz;
  const spinning = handbrake && throttle > 0.1;
  const traction = s.burst ? 0.68 : 1;
  const drive = throttle * (spinning ? 13.2 : 17) * traction;
  const drag = forward * (spinning ? 0.42 : 0.13) + forward * Math.abs(forward) * 0.016;
  forward += (drive - drag) * dt;
  if (brake > 0) {
    if (forward > 0.6) forward = Math.max(0, forward - brake * 22 * dt);
    else if (throttle < 0.1) forward = Math.max(-5, forward - brake * 5 * dt);
  }
  if (handbrake && !spinning) forward *= Math.exp(-2.6 * dt);
  // Rubber regains adhesion as sliding velocity falls (grip.txt): a slow car
  // settles back onto static grip instead of skating. A held doughnut keeps
  // its kinetic slide at any speed.
  const settle = spinning ? 0 : 1 - smoothstep(Math.hypot(forward, lateral), 3, 7.5);
  if (throttle < 0.1 && brake <= 0) {
    // Rolling resistance and engine braking, firmer near walking pace.
    const coast = (0.7 + 1.8 * settle) * dt;
    forward = Math.sign(forward) * Math.max(0, Math.abs(forward) - coast);
  }
  // Slip survives a throttle lift or countersteer. Tyres regain grip gradually
  // as the velocity aligns with the car instead of snapping sideways speed away.
  const slipAngle = Math.abs(Math.atan2(lateral, Math.max(1, Math.abs(forward))));
  const breakaway = spinning || (throttle > 0.55 && Math.abs(s.steering) > 0.48 && Math.abs(forward) > 5);
  const sliding = clamp((slipAngle - .08) / .38, 0, 1);
  const slide = breakaway || sliding > .35;
  const looseGrip = assists ? 1.05 : .72;
  const kinetic = breakaway ? looseGrip : 5.2 + (looseGrip - 5.2) * sliding;
  const grip = kinetic + (6.2 - kinetic) * settle;
  lateral *= Math.exp(-grip * traction * dt);
  // Sliding friction removes sideways speed at a near-constant rate, so the
  // last metre per second is scrubbed off instead of decaying forever.
  lateral = Math.sign(lateral) * Math.max(0, Math.abs(lateral) - 9 * settle * traction * dt);
  s.vx = fx * forward + rx * lateral;
  s.vz = fz * forward + rz * lateral;
  const targetYaw = s.steering * Math.tanh(forward / 9) * (spinning ? 2.3 : slide ? 1.55 : 1.0);
  // Keep unassisted countersteer responsive enough to catch the faster slide.
  s.yawRate = approach(s.yawRate, targetYaw, assists ? 5 : 4, dt);
  s.yaw += s.yawRate * dt;
  // Avoid losing precision during very long free sessions.
  if (Math.abs(s.yaw) > Math.PI * 1000) s.yaw %= Math.PI * 2;
  s.x += s.vx * dt;
  s.z += s.vz * dt;
  if (latched) {
    const wander = (0.25 + s.perch.hold * 0.32) * s.perch.pose * dt;
    s.x += s.perch.driftX * wander; s.z += s.perch.driftZ * wander;
  }
  const contact = sweepCollision(previous, s, s.footprint, s.obstacles, s.boundary);
  if (contact) {
    s.x=contact.x; s.z=contact.z; s.yaw=contact.yaw; s.hit=true;
    // Every contact counts while exposed, including a grazing bumper and low-speed taps.
    // A friend on foot during a show is clear of the car, so a wall hit is a normal tap.
    if ((s.perch.phase!=='driving' && s.perch.pose>0) || s.duo.phase!=='riding' || (s.special.active && !friendOnFoot(s))) {
      cookRun(s,contact.kind); return;
    }
    const impact=Math.max(0,-s.vx*contact.nx-s.vz*contact.nz);
    s.vx+=contact.nx*impact*1.25; s.vz+=contact.nz*impact*1.25;
    s.vx*=.7; s.vz*=.7; s.yawRate*=.5;
    s.hype=0; s.combo=1; s.rotation=0; s.duo.clean=0; s.duo.ready=0;
    if(s.collisionCooldown<=0){
      s.score=Math.max(0,s.score-Math.round(Math.max(.2,impact)*18));
      s.event=contact.kind==='wall'?'WALL TAP · COMBO LOST':'CONTACT · COMBO LOST'; s.eventTime=2;
    }
    s.collisionCooldown=1;
  }
  // The friend on foot during a grounded show: any car contact cooks the run.
  stepSpecialRunner(s, dt, previous);
  if (s.failure.active) return;
  const distance = Math.hypot(s.x, s.z);
  s.speed = Math.hypot(s.vx, s.vz);
  s.slip = Math.abs(Math.atan2(lateral, Math.max(1, Math.abs(forward))));
  const drifting = s.speed > 3 && Math.abs(s.yawRate) > 0.4 && s.slip > 0.18 && !s.hit;
  const wheelspin = throttle * (handbrake ? 1 : 0.5) + (drifting ? 0.4 : 0);
  s.rpm = approach(s.rpm, 900 + throttle * 2800 + s.speed * 85 + wheelspin * 1700, 9, dt);
  const heatTarget = drifting ? 105 + wheelspin * 16 : throttle > 0.2 ? 48 : 18;
  s.heat = clamp(approach(s.heat, heatTarget, drifting ? 0.075 : 0.1, dt), 18, 130);
  if (drifting && !s.burst) s.tyres = Math.max(0, s.tyres - (0.65 + s.heat / 100 * 0.95) * dt);
  if (s.tyres <= 0 && !s.burst) {
    s.burst = true;
    s.finale = timed && s.time >= 70;
    s.score += s.finale ? 2500 : 500;
    s.event = s.finale ? 'TYRE POP FINALE +2,500' : 'ON THE RIMS +500'; s.eventTime = 3;
  }
  const trick = stepTricks(s.tricks, s.yawRate, drifting,
    s.hit || s.collisionCooldown > 0 || s.speed < 2, dt);
  s.rotation = s.tricks.angle * s.tricks.direction;
  if (drifting) {
    s.driftTime += dt;
    const closeWall = s.boundary.kind==='circle' ? distance > s.boundary.radius-7
      : solidClearance(s,s.footprint,s.obstacles,s.boundary)<7;
    // Repetition plateaus hype; proximity can lift a stale run.
    const interest = s.driftTime < 12 || closeWall ? 1 : 0.32;
    s.hype = clamp(s.hype + dt * (4.8 * interest + (closeWall ? 2 : 0)), 0, 100);
    s.combo = 1 + Math.floor(s.hype / 25);
    s.score += dt * showRate(s) * s.combo;
    if (trick.doughnut) {
      s.doughnuts++; s.streetCred += 10;
      s.score += 350 * s.combo;
      if (trick.linked) {
        const bonus = SWITCHBACK.bonus * s.combo;
        s.score += bonus; s.tricks.totalBonus += bonus;
        s.hype = clamp(s.hype + 12, 0, 100);
        s.combo = 1 + Math.floor(s.hype / 25); s.driftTime = 0;
        s.event = `SWITCHBACK +${bonus.toLocaleString('en-US')}`; s.eventTime = 2.5;
      } else if (s.eventTime < 1) {
        s.event = `CLEAN DOUGHNUT +${350 * s.combo}`; s.eventTime = 1.8;
      }
    } else if (closeWall && s.eventTime <= 0) {
      s.event = 'ON THE EDGE'; s.eventTime = 0.7;
    }
  } else {
    s.driftTime = Math.max(0, s.driftTime - dt * 2);
    s.hype = Math.max(0, s.hype - dt * 3);
    s.combo = 1 + Math.floor(s.hype / 25);
    if (s.speed < 2) s.rotation = 0;
  }
  stepPerch(s, dt, drifting, targetYaw, steer, timed);
  stepFriend(s, dt, previous, timed && s.time >= RUN_SECONDS);
  stepCrewReward(s, dt, drifting, trick.doughnut, timed ? RUN_SECONDS-s.time : Infinity);
  stepCrewSpecial(s, dt, drifting, timed ? RUN_SECONDS-s.time : Infinity);
}

/** Selection can change mid-stunt; the current animation finishes on its original route. */
export function selectRoutine(s: CarState, routine: number) {
  if(!Number.isFinite(routine))return;
  s.selectedRoutine=((Math.floor(routine)%PERCH_ROUTINES.length)+PERCH_ROUTINES.length)%PERCH_ROUTINES.length;
  if(s.perch.phase==='driving')s.perch.routine=s.selectedRoutine;
}
