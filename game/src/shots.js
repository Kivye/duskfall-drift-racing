// Screenshot scenes (?shot=start|play|drift|finish). Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by
// the autopilot, so the frame is what a short game really looks like — and
// the same seed always gives the same frame.
import { STEP, LAPS, SCORE, COMBO } from './config.js';
import { stepCar, respawnCar } from './physics.js';
import { rivalInput, autopilotInput } from './rivals.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 60;
const DRIFT_SECONDS = 25;
const FINISH_LIMIT_SECONDS = 420;
const SAMPLE = STEP;

/** Step every car once; shared by all four scenes. */
function stepAll(world, playerInput) {
  if (world._prevPos === undefined) world._prevPos = 6;
  const prevX = world.player.x;
  const prevY = world.player.y;
  const crash = stepCar(world.player, playerInput, world.track, SAMPLE);
  if (crash === 'crash') respawnCar(world.player, world.track);
  // Drift leaves smoke and skid marks, exactly like the live game.
  if (world.player.drifting) {
    world.particles.push({
      x: world.player.x - Math.cos(world.player.angle) * 16,
      y: world.player.y - Math.sin(world.player.angle) * 16,
      vx: -Math.cos(world.player.angle) * 30, vy: -Math.sin(world.player.angle) * 30,
      life: 0.5, max: 0.5, color: '#8b93a3', size: 5,
    });
    world.skids.push({ x1: prevX, y1: prevY, x2: world.player.x, y2: world.player.y, life: 1.4, max: 1.4 });
  }
  for (const car of world.cars) {
    if (car.isPlayer || car.finished) continue;
    stepCar(car, rivalInput(car, world.track, world.cars, world.player.s, world.rng), world.track, SAMPLE);
  }
  // Near-miss: the player gained a place while a rival was right beside them.
  const pos = [...world.cars].sort((a, b) => b.s - a.s).indexOf(world.player) + 1;
  if (pos < world._prevPos) {
    let close = false;
    for (const c of world.cars) {
      if (!c.isPlayer && Math.abs(c.s - world.player.s) < 90 && Math.hypot(c.x - world.player.x, c.y - world.player.y) < 90) close = true;
    }
    if (close) {
      world.combo = Math.min(COMBO.max, world.combo + 1);
      world.comboTimer = COMBO.window;
      world.comboPopup = SCORE.nearMiss * world.combo;
      world.nearMisses += 1;
      world.score += world.comboPopup;
    }
  }
  world._prevPos = pos;
  world.position = pos;
  // Lap / finish scoring, same numbers as the live game.
  if (world.player.lap >= LAPS && world.state === 'race') {
    world.state = 'finish';
    world.finishBonus = SCORE.finishBonus[world.position - 1] || 0;
    world.score += world.finishBonus;
  }
}

function scoreStaged(world, prevLap) {
  if (world.player.lap > prevLap) {
    world.score += SCORE.lap;
    const lapTime = world.raceTime - world.lapStart;
    world.lapStart = world.raceTime;
    if (!world.bestLap || lapTime < world.bestLap) world.bestLap = lapTime;
  }
  if (world.player.drifting) {
    const gain = SCORE.driftPerSecond * SAMPLE;
    world.driftPoints += gain;
    world.score += gain;
  }
}

/**
 * Stage `world` into the named scene and return it. The title scene shows
 * the track select over the circuit; play is mid-race on lap 3; drift is a
 * sideways slide through a hairpin with smoke; finish is the results panel
 * with the final score.
 */
export function stageShot(name, world) {
  world.player.nitro = 60;
  if (name !== 'play' && name !== 'drift' && name !== 'finish') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) {
      // Idle laps of the title backdrop: rivals cruise, player waits.
      for (const car of world.cars) {
        if (car.isPlayer) continue;
        stepCar(car, rivalInput(car, world.track, world.cars, 0, world.rng), world.track, SAMPLE);
      }
    }
    world.state = 'title';
    return world;
  }

  world.state = 'race';
  world.raceTime = 0;
  world.lapStart = 0;
  const cautious = name === 'finish';
  let prevLap = 0;
  if (name === 'play') {
    // Mid-race on lap 3: run until the player completes lap 2.
    for (let i = 0; i < PLAY_SECONDS / SAMPLE; i += 1) {
      world.raceTime += SAMPLE;
      stepAll(world, autopilotInput(world.player, world.track, { cautious: false }));
      scoreStaged(world, prevLap);
      prevLap = world.player.lap;
      if (world.player.lap >= 2) break;
    }
    return world;
  }
  if (name === 'drift') {
    for (let i = 0; i < DRIFT_SECONDS / SAMPLE; i += 1) {
      world.raceTime += SAMPLE;
      stepAll(world, autopilotInput(world.player, world.track, { drift: true }));
      scoreStaged(world, prevLap);
      prevLap = world.player.lap;
      // Freeze the frame the moment a real drift is happening; the cap is
      // shorter than a full race, so this never lands on the finish panel.
      if (world.player.drifting && world.player.driftTime > 0.4 && world.player.lap >= 1) break;
    }
    return world;
  }
  // finish: run the whole 5-lap race with the careful pilot.
  for (let i = 0; i < FINISH_LIMIT_SECONDS / SAMPLE; i += 1) {
    world.raceTime += SAMPLE;
    stepAll(world, autopilotInput(world.player, world.track, { cautious }));
    scoreStaged(world, prevLap);
    prevLap = world.player.lap;
    if (world.state === 'finish') break;
  }
  if (world.state !== 'finish') {
    // Safety net: a slow pilot still gets a results screen, never a hang.
    world.player.lap = LAPS;
    world.state = 'finish';
    world.position = [...world.cars].sort((a, b) => b.s - a.s).indexOf(world.player) + 1;
    world.finishBonus = SCORE.finishBonus[world.position - 1] || 0;
    world.score += world.finishBonus;
  }
  return world;
}
