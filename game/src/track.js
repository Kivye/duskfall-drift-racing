// Track geometry: a closed Catmull-Rom spline through the track's control
// points, sampled densely. Cars measure progress as arc length `s` along the
// loop; lap = floor(s / length). pointAt(s) and curvatureAt(s) drive the AI,
// the autopilot, the start line and the off-track test.
import { TRACK_WIDTH } from './config.js';

const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) + (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const per = SAMPLES / n;
    for (let k = 0; k < per; k += 1) {
      const t = k / per;
      samples.push({
        x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        y: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
      });
    }
  }
  // Cumulative arc length per sample.
  const cum = [0];
  for (let i = 1; i <= samples.length; i += 1) {
    const a = samples[i - 1];
    const b = samples[i % samples.length];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const length = cum[samples.length];
  const halfWidth = TRACK_WIDTH / 2;
  const start = samples[0];
  const startAngle = Math.atan2(samples[1].y - samples[0].y, samples[1].x - samples[0].x);

  function pointAt(s) {
    const wrapped = ((s % length) + length) % length;
    let lo = 0;
    let hi = cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= wrapped) lo = mid; else hi = mid;
    }
    const a = samples[lo % samples.length];
    const b = samples[(lo + 1) % samples.length];
    const span = cum[lo + 1] - cum[lo] || 1;
    const t = (wrapped - cum[lo]) / span;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
      index: lo,
    };
  }

  // Signed curvature ahead: average heading change over the next `ahead` px.
  function curvatureAt(s, ahead = 160) {
    const a1 = pointAt(s).angle;
    const a2 = pointAt(s + ahead).angle;
    let d = a2 - a1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  }

  // Nearest sample to (x, y), searched in a window around the hint index so
  // a car never snaps across the loop. Returns { index, s, dist, side }.
  function nearest(x, y, hint = 0) {
    let best = -1;
    let bestD = Infinity;
    for (let k = -24; k <= 40; k += 1) {
      const i = (((hint + k) % samples.length) + samples.length) % samples.length;
      const p = samples[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    const p = samples[best];
    const q = samples[(best + 1) % samples.length];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / len2));
    const cx = p.x + dx * t;
    const cy = p.y + dy * t;
    const s = cum[best] + Math.hypot(cx - p.x, cy - p.y);
    // Side: cross product of track direction with offset from centreline.
    const side = Math.sign(dx * (y - cy) - dy * (x - cx)) || 1;
    return { index: best, s, dist: Math.hypot(x - cx, y - cy), side };
  }

  return {
    name: def.name, tag: def.tag, samples, cum, length, halfWidth,
    start, startAngle, pointAt, curvatureAt, nearest,
  };
}
