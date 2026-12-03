// Arcade car physics: one job — turn an input into a new car state.
// No lateral velocity model: the car always travels along its heading, so
// steering, drift and off-track drag are the whole handling model. A hard
// barrier hit (far off the racing line, at speed) is a crash, not a bounce.
import { PLAYER } from './config.js';

export function makeCar(spec, x, y, angle) {
  return {
    name: spec.name, color: spec.color, dark: spec.dark,
    skill: spec.skill, isPlayer: !!spec.player,
    x, y, angle, speed: 0,
    s: 0, lap: 0, seg: 0, offTrack: false, dist: 0,
    nitro: 0, drifting: false, driftTime: 0,
    invulnerable: 0, crashed: false, finished: false, finishTime: 0,
    lateral: 0, // seeded lateral offset from the centreline (rivals)
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/**
 * Step one car for dt seconds. `input` is { throttle 0..1, brake 0..1,
 * steer -1..1, drift bool, nitro bool }. Returns 'crash' when the car hits
 * the barrier hard, else null. The caller owns scoring and respawns.
 */
export function stepCar(car, input, track, dt) {
  const boosting = input.nitro && car.nitro > 0 && car.speed > 60;
  const maxSpeed = boosting ? PLAYER.nitroMaxSpeed : PLAYER.maxSpeed;
  if (boosting) car.nitro = Math.max(0, car.nitro - 42 * dt);

  if (input.throttle > 0) car.speed += PLAYER.accel * input.throttle * dt * (boosting ? 1.5 : 1);
  if (input.brake > 0) {
    car.speed -= (car.speed > 20 ? PLAYER.brake : PLAYER.accel * 0.6) * input.brake * dt;
  }
  // Rolling drag, stronger off the racing line.
  const drag = car.offTrack ? 150 : 26;
  car.speed -= Math.sign(car.speed) * drag * dt;
  if (car.speed > maxSpeed) car.speed = Math.max(maxSpeed, car.speed - 500 * dt);
  if (car.speed < -PLAYER.reverseMax) car.speed = -PLAYER.reverseMax;
  if (Math.abs(car.speed) < 4 && input.throttle === 0 && input.brake === 0) car.speed = 0;

  const speedFactor = clamp(Math.abs(car.speed) / 230, 0, 1);
  const wantDrift = input.drift && Math.abs(car.speed) > 200 && !car.offTrack;
  car.drifting = wantDrift;
  const turn = PLAYER.turnRate * (wantDrift ? PLAYER.driftTurn : 1);
  car.angle += input.steer * turn * speedFactor * Math.sign(car.speed || 1) * dt;
  if (wantDrift) {
    car.speed *= Math.pow(PLAYER.driftDrag, dt * 60);
    car.driftTime += dt;
  } else {
    car.driftTime = 0;
  }

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Where am I on the loop? Keep `s` continuous so lap = floor(s / length).
  const near = track.nearest(car.x, car.y, car.seg);
  car.seg = near.index;
  car.dist = near.dist;
  car.offTrack = near.dist > track.halfWidth;
  const prevS = car.s;
  // Advance s by the along-track movement; unwrap across the start line.
  let ds = near.s - (prevS % track.length);
  if (ds > track.length / 2) ds -= track.length;
  if (ds < -track.length / 2) ds += track.length;
  // A car that spun across the line backwards loses progress, never gains a lap.
  if (ds < -40) ds = Math.max(ds, -40);
  car.s = prevS + ds;
  car.lap = Math.max(0, Math.floor(car.s / track.length));

  if (car.invulnerable > 0) car.invulnerable -= dt;
  if (car.dist > track.halfWidth + PLAYER.barrier && Math.abs(car.speed) > PLAYER.crashSpeed && car.invulnerable <= 0) {
    return 'crash';
  }
  return null;
}

/** Put a crashed car back on the centreline at its current progress. */
export function respawnCar(car, track) {
  const p = track.pointAt(car.s);
  car.x = p.x;
  car.y = p.y;
  car.angle = p.angle;
  car.speed = 0;
  car.seg = p.index;
  car.dist = 0;
  car.offTrack = false;
  car.invulnerable = 2;
  car.driftTime = 0;
}

export { clamp };
