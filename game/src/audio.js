// Synthesised sound: every tone is built with WebAudio oscillators and a
// noise buffer — no audio files, no network. Created lazily on the first
// user gesture; silent until then (and in screenshot mode, where no gesture
// ever happens).
let ctx = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch {
    ctx = null;
  }
}

export function setMuted(value) { muted = value; if (engineGain) engineGain.gain.value = 0; }
export function isMuted() { return muted; }

/** Engine hum follows speed; call every frame while racing. */
export function engineHum(speed, boosting) {
  if (!ctx || muted || !engineOsc) return;
  const target = 0.028 + Math.min(0.05, Math.abs(speed) / 9000) + (boosting ? 0.02 : 0);
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + Math.abs(speed) * 0.28, ctx.currentTime, 0.08);
}

export function engineOff() {
  if (engineGain) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
}

function blip(freq, dur, type = 'sine', gain = 0.12, when = 0) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* audio is decoration, never fatal */ }
}

export function beep(freq = 660, dur = 0.12) { blip(freq, dur, 'square', 0.1); }
export function goBeep() { blip(880, 0.3, 'square', 0.14); blip(1320, 0.3, 'sine', 0.1, 0.02); }
export function pickupSound() { blip(740, 0.09, 'sine', 0.12); blip(1108, 0.14, 'sine', 0.12, 0.07); }
export function nearMissSound() { blip(1568, 0.07, 'triangle', 0.1); }

export function crashSound() {
  if (!ctx || muted) return;
  try {
    const dur = 0.25;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.value = 0.22;
    src.connect(g).connect(ctx.destination);
    src.start();
  } catch { /* decoration only */ }
}
