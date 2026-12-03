// Duskfall Drift — game loop, input, race state and scoring.
// States: title → countdown → race → finish | gameover.
// Scoring: lap +500, nitro pickup +25, near-miss +50 x combo (max x5),
// drifting +15/s, finish position bonus. 3 credits; a hard barrier hit costs
// one credit and respawns the car on the racing line.
import { FIELD, STEP, LAPS, CREDITS, TRACKS, CARS, PICKUPS, SCORE, COMBO, BEST_KEY } from './config.js';
import { buildTrack } from './track.js';
import { makeCar, stepCar, respawnCar, clamp } from './physics.js';
import { rivalInput } from './rivals.js';
import { render } from './render.js';
import { makeRng } from './random.js';
import * as audio from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const keys = {};
let world = null;

function loadBest() {
  try { return Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* private mode */ }
}

function makeDeco(rng, track) {
  // Trees / tyre stacks clear of the racing line, fixed per seed.
  const deco = [];
  let guard = 0;
  while (deco.length < 26 && guard < 400) {
    guard += 1;
    const x = rng.range(40, FIELD.width - 40);
    const y = rng.range(90, FIELD.height - 40);
    const near = track.nearest(x, y, 0);
    if (near.dist > 120) deco.push({ kind: rng.next() < 0.7 ? 'tree' : 'tyres', x, y });
  }
  return deco;
}

export function newWorld(trackIndex) {
  const rng = makeRng(seed + trackIndex * 101);
  const track = buildTrack(TRACKS[trackIndex]);
  const cars = [];
  const start = track.pointAt(0);
  CARS.forEach((spec, i) => {
    // Staggered grid: two columns behind the start line.
    const back = 46 + Math.floor(i / 2) * 52;
    const side = i % 2 === 0 ? -22 : 22;
    const p = track.pointAt(-back);
    const nx = Math.cos(p.angle + Math.PI / 2) * side;
    const ny = Math.sin(p.angle + Math.PI / 2) * side;
    const car = makeCar(spec, p.x + nx, p.y + ny, p.angle);
    car.s = -back;
    car.seg = p.index;
    car.lateral = rng.range(-26, 26);
    cars.push(car);
  });
  const pickups = [];
  for (let i = 0; i < PICKUPS.count; i += 1) {
    const s = (track.length * (i + 0.5)) / PICKUPS.count;
    const p = track.pointAt(s);
    pickups.push({ s, x: p.x, y: p.y, active: true, timer: 0 });
  }
  return {
    track, trackIndex, cars,
    player: cars[0],
    pickups,
    deco: makeDeco(rng, track),
    particles: [], skids: [],
    state: 'title', countdown: 3, raceTime: 0, lapStart: 0,
    score: 0, best: loadBest(), credits: CREDITS,
    position: 6, combo: 0, comboTimer: 0, comboPopup: 0,
    nearMisses: 0, driftPoints: 0, finishBonus: 0, bestLap: 0,
    flash: '', flashTimer: 0, rng,
    overtakeMark: cars.map((c) => c.s),
  };
}

function addScore(world, pts) { world.score += pts; }

function spawnSmoke(world, car) {
  world.particles.push({
    x: car.x - Math.cos(car.angle) * 16 + (world.rng.next() - 0.5) * 10,
    y: car.y - Math.sin(car.angle) * 16 + (world.rng.next() - 0.5) * 10,
    vx: -Math.cos(car.angle) * 30, vy: -Math.sin(car.angle) * 30,
    life: 0.5, max: 0.5, color: '#8b93a3', size: 5,
  });
}

function spawnSparks(world, car) {
  for (let i = 0; i < 8; i += 1) {
    world.particles.push({
      x: car.x, y: car.y,
      vx: (world.rng.next() - 0.5) * 320, vy: (world.rng.next() - 0.5) * 320,
      life: 0.4, max: 0.4, color: '#ffc93c', size: 3,
    });
  }
}

function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const k of world.skids) k.life -= dt;
  world.skids = world.skids.filter((k) => k.life > 0);
}

function playerInput() {
  const up = keys.ArrowUp || keys.KeyW;
  const down = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA;
  const right = keys.ArrowRight || keys.KeyD;
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    drift: !!keys.Space,
    nitro: !!(keys.ShiftLeft || keys.ShiftRight),
  };
}

function positions(world) {
  const order = [...world.cars].sort((a, b) => b.s - a.s);
  return order.indexOf(world.player) + 1;
}

function checkPickups(world) {
  const p = world.player;
  for (const pk of world.pickups) {
    if (!pk.active) continue;
    if (Math.hypot(p.x - pk.x, p.y - pk.y) < 34) {
      pk.active = false;
      pk.timer = PICKUPS.respawn;
      p.nitro = Math.min(100, p.nitro + PICKUPS.nitro);
      addScore(world, SCORE.pickup);
      audio.pickupSound();
    }
  }
  for (const pk of world.pickups) {
    if (!pk.active) {
      pk.timer -= STEP;
      if (pk.timer <= 0) pk.active = true;
    }
  }
}

function checkNearMiss(world, prevPos) {
  const p = world.player;
  const newPos = positions(world);
  if (newPos < prevPos) {
    // Overtake: was it close? Any rival within the near-miss band counts.
    let close = false;
    for (const c of world.cars) {
      if (c.isPlayer) continue;
      if (Math.abs(c.s - p.s) < 90 && Math.hypot(c.x - p.x, c.y - p.y) < 90) close = true;
    }
    if (close || world.combo > 0) {
      world.combo = Math.min(COMBO.max, world.combo + 1);
      world.comboTimer = COMBO.window;
      const pts = SCORE.nearMiss * world.combo;
      world.comboPopup = pts;
      world.nearMisses += 1;
      addScore(world, pts);
      audio.nearMissSound();
    }
  }
  return newPos;
}

function stepWorld(world, dt) {
  if (world.state === 'countdown') {
    world.countdown -= dt;
    if (world.countdown <= 0) {
      world.state = 'race';
      audio.goBeep();
    }
    return;
  }
  if (world.state !== 'race') return;
  world.raceTime += dt;
  if (world.flashTimer > 0) world.flashTimer -= dt;
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }
  const prevPos = world.position;
  const prevLap = world.player.lap;

  // Player.
  const input = playerInput();
  const prevX = world.player.x;
  const prevY = world.player.y;
  const crash = stepCar(world.player, input, world.track, dt);
  if (world.player.drifting) {
    spawnSmoke(world, world.player);
    world.skids.push({ x1: prevX, y1: prevY, x2: world.player.x, y2: world.player.y, life: 1.4, max: 1.4 });
    const gain = SCORE.driftPerSecond * dt;
    world.driftPoints += gain;
    addScore(world, gain);
  }
  if (crash === 'crash') {
    world.credits -= 1;
    spawnSparks(world, world.player);
    audio.crashSound();
    if (world.credits <= 0) {
      world.state = 'gameover';
      audio.engineOff();
      if (world.score > world.best) { world.best = world.score; saveBest(world.best); }
      return;
    }
    world.flash = `BARRIER HIT — ${world.credits} CREDIT${world.credits === 1 ? '' : 'S'} LEFT`;
    world.flashTimer = 2;
    respawnCar(world.player, world.track);
  }

  // Rivals.
  for (const car of world.cars) {
    if (car.isPlayer || car.finished) continue;
    const ri = rivalInput(car, world.track, world.cars, world.player.s, world.rng);
    stepCar(car, ri, world.track, dt);
    if (car.lap >= LAPS) { car.finished = true; car.finishTime = world.raceTime; }
  }

  // Lap completed?
  if (world.player.lap > prevLap) {
    const lapTime = world.raceTime - world.lapStart;
    world.lapStart = world.raceTime;
    if (!world.bestLap || lapTime < world.bestLap) world.bestLap = lapTime;
    addScore(world, SCORE.lap);
    audio.beep(990, 0.15);
    if (world.player.lap >= LAPS) {
      world.player.finished = true;
      world.player.finishTime = world.raceTime;
      world.position = positions(world);
      world.finishBonus = SCORE.finishBonus[world.position - 1] || 0;
      addScore(world, world.finishBonus);
      world.state = 'finish';
      audio.engineOff();
      if (world.score > world.best) { world.best = world.score; saveBest(world.best); }
      return;
    }
  }

  world.position = checkNearMiss(world, prevPos);
  checkPickups(world);
  updateParticles(world, dt);
  audio.engineHum(world.player.speed, input.nitro && world.player.nitro > 0);
}

function startRace(world) {
  for (const car of world.cars) {
    car.speed = 0;
    car.nitro = car.isPlayer ? 40 : 30;
  }
  world.state = 'countdown';
  world.countdown = 3;
  world.raceTime = 0;
  world.lapStart = 0;
  audio.ensureAudio();
  audio.beep(440, 0.12);
  setTimeout(() => audio.beep(440, 0.12), 300);
}

function restart(world) {
  const idx = world.trackIndex;
  const fresh = newWorld(idx);
  Object.keys(world).forEach((k) => delete world[k]);
  Object.assign(world, fresh);
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (!world) return;
  if (e.code === 'KeyM') { audio.ensureAudio(); audio.setMuted(!audio.isMuted()); }
  if (e.code === 'KeyR' && (world.state === 'finish' || world.state === 'gameover')) restart(world);
  if (e.code === 'Enter' && world.state === 'title') startRace(world);
  if (world.state === 'title' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    world.trackIndex = Number(e.code.slice(-1)) - 1;
    restart(world);
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('mousedown', (e) => {
  if (!world || world.state !== 'title') return;
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (FIELD.width / rect.width);
  const y = (e.clientY - rect.top) * (FIELD.height / rect.height);
  const cw = 340;
  const gap = 24;
  const x0 = (FIELD.width - (cw * 3 + gap * 2)) / 2;
  for (let i = 0; i < 3; i += 1) {
    const cx = x0 + i * (cw + gap);
    if (x >= cx && x <= cx + cw && y >= 180 && y <= 330) {
      world.trackIndex = i;
      restart(world);
      startRace(world);
      return;
    }
  }
  startRace(world);
});

world = newWorld(0);

if (shotName) {
  // Screenshot staging: run the real simulation forward from a fresh world
  // and draw one frozen frame. No input, no audio, fully deterministic.
  const staged = stageShot(shotName, world);
  world = staged;
  render(ctx, world);
  document.title = `Duskfall Drift — ${shotName}`;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      stepWorld(world, STEP);
      acc -= STEP;
    }
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
