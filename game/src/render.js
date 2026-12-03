// Canvas renderer: one job — draw the world. The whole circuit is visible in
// one frame, so the track shape, the car, the lap counter, the speed readout
// and the finish line all read from a single screenshot. The HUD sits in a
// top bar (score centre, credits top-right corner) and never covers the road.
import { FIELD, PALETTE, FONT, TRACKS } from './config.js';

const W = FIELD.width;
const H = FIELD.height;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function tracePath(ctx, samples) {
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i += 1) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
}

function drawGrass(ctx, world) {
  ctx.fillStyle = PALETTE.grassA;
  ctx.fillRect(0, 0, W, H);
  // Mown stripes.
  ctx.fillStyle = PALETTE.grassB;
  for (let i = 0; i < 6; i += 1) {
    if (i % 2 === 0) ctx.fillRect(0, i * 120, W, 120);
  }
  // Trees and tyre stacks placed at race setup (fixed per seed).
  for (const d of world.deco) {
    if (d.kind === 'tree') {
      ctx.fillStyle = '#0f2a16';
      ctx.beginPath(); ctx.arc(d.x, d.y, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2f7a37';
      ctx.beginPath(); ctx.arc(d.x, d.y, 11, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#15181d';
      ctx.beginPath(); ctx.arc(d.x, d.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8e8e8';
      ctx.beginPath(); ctx.arc(d.x, d.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#15181d';
      ctx.beginPath(); ctx.arc(d.x, d.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawTrack(ctx, world) {
  const { track } = world;
  const s = track.samples;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Shoulder, then asphalt.
  tracePath(ctx, s);
  ctx.strokeStyle = '#262a33';
  ctx.lineWidth = 106;
  ctx.stroke();
  tracePath(ctx, s);
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = 96;
  ctx.stroke();
  // Red/white curb ticks on both edges.
  for (let i = 0; i < s.length; i += 18) {
    const p = track.pointAt(track.cum[i]);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    ctx.strokeStyle = (Math.floor(i / 18) % 2 === 0) ? PALETTE.curbA : PALETTE.curbB;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.x + nx * 46, p.y + ny * 46);
    ctx.lineTo(p.x + nx * 52, p.y + ny * 52);
    ctx.moveTo(p.x - nx * 46, p.y - ny * 46);
    ctx.lineTo(p.x - nx * 52, p.y - ny * 52);
    ctx.stroke();
  }
  // Centre dashes.
  tracePath(ctx, s);
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.setLineDash([20, 26]);
  ctx.globalAlpha = 0.75;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // Chequered start/finish line at s = 0.
  const st = track.pointAt(0);
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.angle + Math.PI / 2);
  const cell = 12;
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f2f2f2' : '#111111';
      ctx.fillRect(-48 + col * cell, -12 + row * cell, cell, cell);
    }
  }
  ctx.restore();
  text(ctx, 'START / FINISH', st.x, st.y - 62, 13, PALETTE.text, 'center', 800);
}

function drawPickups(ctx, world) {
  const pulse = 1 + 0.15 * Math.sin(world.raceTime * 5);
  for (const p of world.pickups) {
    if (!p.active) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#39d0ff33';
    ctx.fillRect(-15 * pulse, -15 * pulse, 30 * pulse, 30 * pulse);
    ctx.fillStyle = PALETTE.nitro;
    ctx.fillRect(-9 * pulse, -9 * pulse, 18 * pulse, 18 * pulse);
    ctx.fillStyle = '#062a38';
    ctx.font = `800 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, 1);
    ctx.restore();
  }
}

function drawSkids(ctx, world) {
  ctx.strokeStyle = '#0c0d10';
  ctx.lineCap = 'round';
  for (const k of world.skids) {
    ctx.globalAlpha = Math.max(0, k.life / k.max);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(k.x1, k.y1);
    ctx.lineTo(k.x2, k.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = a * 0.45;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCar(ctx, car, isPlayer, showTag) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  if (car.invulnerable > 0 && Math.floor(car.invulnerable * 8) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = '#00000055';
  rr(ctx, -17, -9 + 3, 36, 20, 6);
  ctx.fill();
  // Body: silhouette differs per car by spoiler + nose.
  ctx.fillStyle = car.dark;
  rr(ctx, -18, -10, 36, 20, 6);
  ctx.fill();
  ctx.fillStyle = car.color;
  rr(ctx, -16, -8, 32, 16, 5);
  ctx.fill();
  // Nose + spoiler.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.moveTo(16, -8); ctx.lineTo(23, 0); ctx.lineTo(16, 8); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = car.dark;
  ctx.fillRect(-19, -11, 4, 22);
  // Windshield + roof.
  ctx.fillStyle = '#101826cc';
  rr(ctx, 2, -6, 9, 12, 3);
  ctx.fill();
  // Headlights.
  ctx.fillStyle = '#fff6c9';
  ctx.fillRect(20, -6, 2, 3);
  ctx.fillRect(20, 3, 2, 3);
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.name[0], -4, 0);
  ctx.restore();
  if (showTag) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(car.x, car.y - 26);
    ctx.lineTo(car.x - 7, car.y - 36);
    ctx.lineTo(car.x + 7, car.y - 36);
    ctx.closePath();
    ctx.fill();
    text(ctx, 'YOU', car.x, car.y - 40, 11, PALETTE.gold, 'center', 800);
  }
}

function drawHud(ctx, world) {
  const p = world.player;
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, 0, W, 58);
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(W, 58); ctx.stroke();
  // Left: lap + position.
  text(ctx, `LAP ${Math.min(p.lap + 1, 5)}/5`, 18, 26, 22, PALETTE.text);
  text(ctx, `POS ${world.position}/6`, 18, 48, 14, PALETTE.gold, 'left', 800);
  text(ctx, TRACKS[world.trackIndex].name.toUpperCase(), 150, 26, 14, PALETTE.muted, 'left', 700);
  text(ctx, `BEST LAP ${world.bestLap ? world.bestLap.toFixed(1) + 's' : '--'}`, 150, 48, 13, PALETTE.muted, 'left', 600);
  // Centre: score.
  text(ctx, 'SCORE', W / 2, 20, 12, PALETTE.muted, 'center', 700);
  text(ctx, String(Math.floor(world.score)).padStart(6, '0'), W / 2, 48, 26, PALETTE.text, 'center', 800);
  // Right: credits (top-right corner), speed, nitro bar.
  text(ctx, 'CREDITS', W - 84, 16, 10, PALETTE.muted, 'right', 700);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < world.credits ? PALETTE.gold : '#ffffff22';
    ctx.beginPath(); ctx.arc(W - 26 - i * 20, 12, 5, 0, Math.PI * 2); ctx.fill();
  }
  const kmh = Math.round(Math.abs(p.speed) * 0.55);
  text(ctx, `${kmh} km/h`, W - 18, 42, 22, PALETTE.text, 'right');
  const nitroW = 110;
  ctx.fillStyle = '#ffffff22';
  rr(ctx, W - 18 - nitroW, 48, nitroW, 8, 4); ctx.fill();
  ctx.fillStyle = PALETTE.nitro;
  if (p.nitro > 0) { rr(ctx, W - 18 - nitroW, 48, nitroW * (p.nitro / 100), 8, 4); ctx.fill(); }
  text(ctx, 'NITRO [SHIFT]', W - 18 - nitroW - 8, 55, 10, PALETTE.nitro, 'right', 700);
  // Combo popup, only while racing.
  if (world.state === 'race' && world.combo > 1 && world.comboTimer > 0) {
    ctx.fillStyle = '#10131add';
    rr(ctx, W / 2 - 110, H - 52, 220, 34, 8); ctx.fill();
    text(ctx, `NEAR-MISS COMBO x${world.combo}  +${world.comboPopup}`, W / 2, H - 29, 16, PALETTE.gold, 'center', 800);
  }
  // Countdown.
  if (world.state === 'countdown') {
    const n = Math.ceil(world.countdown);
    text(ctx, n > 0 ? String(n) : 'GO!', W / 2, H / 2 - 40, 110, n > 0 ? PALETTE.text : PALETTE.gold, 'center', 800);
    text(ctx, 'Hold UP / W to accelerate — SPACE to drift, SHIFT for nitro', W / 2, H / 2 + 40, 16, PALETTE.muted, 'center', 600);
  }
  // Crash flash message.
  if (world.flash && world.flashTimer > 0) {
    text(ctx, world.flash, W / 2, 92, 24, PALETTE.danger, 'center', 800);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = '#10131ae6';
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = '#0b0e13b8';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'DUSKFALL DRIFT', W / 2, 108, 64, PALETTE.gold, 'center', 800);
  text(ctx, '3 circuits  •  5 laps  •  6 racers  •  nitro pickups  •  drift combos  •  near-miss scoring', W / 2, 142, 16, PALETTE.text, 'center', 600);
  // Track cards.
  const cw = 340;
  const gap = 24;
  const x0 = (W - (cw * 3 + gap * 2)) / 2;
  TRACKS.forEach((t, i) => {
    const x = x0 + i * (cw + gap);
    const sel = world.trackIndex === i;
    ctx.fillStyle = sel ? '#ffc93c22' : '#10131acc';
    rr(ctx, x, 180, cw, 150, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? PALETTE.gold : PALETTE.hudEdge;
    ctx.lineWidth = sel ? 3 : 1;
    rr(ctx, x, 180, cw, 150, 12);
    ctx.stroke();
    text(ctx, `${i + 1} — ${t.name}`, x + 20, 222, 22, sel ? PALETTE.gold : PALETTE.text);
    text(ctx, t.tag, x + 20, 252, 14, PALETTE.muted, 'left', 600);
    text(ctx, sel ? 'SELECTED — press ENTER to race' : 'click or press ' + (i + 1), x + 20, 300, 13, sel ? PALETTE.gold : PALETTE.muted, 'left', 700);
  });
  text(ctx, 'ARROWS / WASD drive  •  SPACE drift  •  SHIFT nitro  •  M mute  •  R restart', W / 2, 392, 16, PALETTE.text, 'center', 600);
  text(ctx, 'Brake early into corners, drift to charge nitro, skim rivals for near-miss combos.', W / 2, 422, 15, PALETTE.muted, 'center', 600);
  if (world.best > 0) text(ctx, `BEST SCORE  ${world.best}`, W / 2, 470, 20, PALETTE.gold, 'center', 800);
  text(ctx, 'An original top-down circuit racer — no real cars, tracks or music copied.', W / 2, 640, 13, PALETTE.muted, 'center', 600);
}

function drawFinish(ctx, world) {
  ctx.fillStyle = '#0b0e13a8';
  ctx.fillRect(0, 0, W, H);
  const ord = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
  panel(ctx, W / 2 - 300, 120, 600, 440);
  text(ctx, 'RACE COMPLETE', W / 2, 178, 40, PALETTE.gold, 'center', 800);
  text(ctx, `You finished ${ord[world.position - 1]} of 6 — ${TRACKS[world.trackIndex].name}`, W / 2, 212, 17, PALETTE.text, 'center', 600);
  const rows = [
    ['Race time', `${world.raceTime.toFixed(1)}s`],
    ['Best lap', world.bestLap ? `${world.bestLap.toFixed(1)}s` : '--'],
    ['Near misses', String(world.nearMisses)],
    ['Drift points', String(Math.floor(world.driftPoints))],
    ['Position bonus', `+${world.finishBonus}`],
  ];
  rows.forEach((r, i) => {
    const y = 258 + i * 32;
    text(ctx, r[0], W / 2 - 250, y, 16, PALETTE.muted, 'left', 600);
    text(ctx, r[1], W / 2 + 250, y, 16, PALETTE.text, 'right', 700);
  });
  text(ctx, 'FINAL SCORE', W / 2, 452, 14, PALETTE.muted, 'center', 700);
  text(ctx, String(Math.floor(world.score)), W / 2, 500, 52, PALETTE.gold, 'center', 800);
  text(ctx, 'Press R to race again — 1/2/3 picks another circuit', W / 2, 536, 14, PALETTE.muted, 'center', 600);
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = '#0b0e13a8';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 300, 150, 600, 380);
  text(ctx, 'OUT OF CREDITS', W / 2, 214, 40, PALETTE.danger, 'center', 800);
  text(ctx, 'Three hard barrier hits ended your race.', W / 2, 248, 16, PALETTE.text, 'center', 600);
  text(ctx, `Lap ${Math.min(world.player.lap + 1, 5)}/5  •  ${world.nearMisses} near misses`, W / 2, 282, 15, PALETTE.muted, 'center', 600);
  text(ctx, 'FINAL SCORE', W / 2, 350, 14, PALETTE.muted, 'center', 700);
  text(ctx, String(Math.floor(world.score)), W / 2, 398, 52, PALETTE.gold, 'center', 800);
  text(ctx, 'Press R to race again', W / 2, 472, 14, PALETTE.muted, 'center', 600);
}

export function render(ctx, world) {
  ctx.clearRect(0, 0, W, H);
  drawGrass(ctx, world);
  drawTrack(ctx, world);
  drawPickups(ctx, world);
  drawSkids(ctx, world);
  // Cars back-to-front by progress so the leader draws last.
  const ordered = [...world.cars].sort((a, b) => a.s - b.s);
  for (const car of ordered) drawCar(ctx, car, car.isPlayer, car.isPlayer);
  drawParticles(ctx, world);
  if (world.state === 'title') drawTitle(ctx, world);
  else drawHud(ctx, world);
  if (world.state === 'finish') drawFinish(ctx, world);
  if (world.state === 'gameover') drawGameOver(ctx, world);
}
