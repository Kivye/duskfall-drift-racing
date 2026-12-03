// Rival AI: chase a point ahead on the racing line, brake for corners,
// rubber-band to keep the field close for a whole race. Each rival holds a
// seeded lateral offset so the cars spread across the track width.
import { clamp } from './physics.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Input for one rival this step. `field` is the list of all cars (for the
 * rubber-band); `playerProgress` is the player's continuous `s`.
 */
export function rivalInput(car, track, field, playerProgress, rng) {
  const look = 90 + Math.abs(car.speed) * 0.35;
  const target = track.pointAt(car.s + look + car.lateral * 8);
  // Steer toward the target, blended with the track direction at the car.
  const here = track.pointAt(car.s + 30);
  const wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = clamp(angleDiff(wantAngle, car.angle) * 1.6, -1, 1);
  const headingErr = Math.abs(angleDiff(here.angle, car.angle));

  // Corner speed: slow where the track bends ahead, faster on straights.
  const bend = Math.abs(track.curvatureAt(car.s + 120, 200));
  let targetSpeed = 470 * car.skill;
  if (bend > 0.45) targetSpeed = 300 * car.skill;
  else if (bend > 0.25) targetSpeed = 380 * car.skill;

  // Rubber-band: a rival far behind the player gains pace, one far ahead
  // eases off, so the field stays close for the whole race.
  const gap = playerProgress - car.s;
  if (gap > 500) targetSpeed *= 1.10;
  else if (gap < -500) targetSpeed *= 0.93;

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = (car.speed > targetSpeed + 60 || headingErr > 0.9) ? 1 : 0;
  // Rivals save their nitro for straights and spend it there.
  const nitro = bend < 0.12 && car.nitro > 30 && car.speed > 320;
  return { throttle, brake, steer, drift: false, nitro };
}

/** The same steering brain, tuned for the screenshot autopilot. */
export function autopilotInput(car, track, opts = {}) {
  const look = 110 + Math.abs(car.speed) * 0.4;
  const target = track.pointAt(car.s + look);
  const wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = clamp(angleDiff(wantAngle, car.angle) * 2.0, -1, 1);
  const bend = Math.abs(track.curvatureAt(car.s + 140, 220));
  let targetSpeed = opts.cautious ? 380 : 480;
  if (bend > 0.5) targetSpeed = 270;
  else if (bend > 0.28) targetSpeed = 360;
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 70 ? 1 : 0;
  const drift = !!opts.drift && bend > 0.18 && car.speed > 240;
  const nitro = bend < 0.1 && car.nitro > 20 && car.speed > 300;
  return { throttle, brake, steer, drift, nitro };
}
