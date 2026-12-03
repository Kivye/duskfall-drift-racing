// Duskfall Drift — tuning, tracks, cars and palette in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const LAPS = 5;
export const CREDITS = 3;
export const TRACK_WIDTH = 96;

// 3 circuits, 5 laps, 6 racers. Each track is a closed Catmull-Rom loop
// through its control points; the spline is sampled in track.js.
export const TRACKS = [
  {
    name: 'Ember Oval',
    tag: 'Fast sweepers, one late-braking hairpin',
    points: [
      [210, 190], [640, 120], [1070, 190], [1150, 360],
      [1070, 555], [640, 620], [210, 555], [130, 360],
    ],
  },
  {
    name: 'Serpent Pass',
    tag: 'S-curves that reward early braking',
    points: [
      [180, 210], [430, 130], [700, 250], [980, 140],
      [1150, 300], [940, 430], [690, 330], [450, 470],
      [200, 430], [130, 320],
    ],
  },
  {
    name: 'Cinder Hairpin',
    tag: 'Two hairpins, a double-apex sweeper',
    points: [
      [300, 140], [900, 130], [1150, 260], [990, 380],
      [1150, 520], [700, 610], [340, 580], [150, 430],
      [280, 300], [170, 210],
    ],
  },
];

// 6 racers: the player (Vex, gold) plus 5 rivals. Skill sets target speed;
// silhouette and colour tell the cars apart at a glance.
export const CARS = [
  { name: 'VEX', color: '#ffc93c', dark: '#b8860b', skill: 1.0, player: true },
  { name: 'ASH', color: '#ff5a4e', dark: '#a02c22', skill: 0.97 },
  { name: 'MIRA', color: '#4fc3f7', dark: '#1d6f9e', skill: 0.94 },
  { name: 'JUNO', color: '#7ee787', dark: '#2f7a37', skill: 0.91 },
  { name: 'KIP', color: '#c792ea', dark: '#6d3fa0', skill: 0.88 },
  { name: 'ROOK', color: '#f778ba', dark: '#96305f', skill: 0.85 },
];

export const PLAYER = {
  accel: 420, brake: 760, reverseMax: 170,
  maxSpeed: 530, nitroMaxSpeed: 660,
  turnRate: 2.9, driftTurn: 1.75, driftDrag: 0.94,
  offTrackMax: 190, crashSpeed: 300, barrier: 34,
};

export const PICKUPS = { count: 6, nitro: 60, points: 25, respawn: 8 };
export const SCORE = {
  lap: 500, pickup: 25, nearMiss: 50, driftPerSecond: 15,
  finishBonus: [1500, 1000, 700, 450, 250, 100],
};
export const COMBO = { window: 4, max: 5, nearMissDistance: 52 };

export const PALETTE = {
  grassA: '#1d3a24', grassB: '#22492b', asphalt: '#3b404c',
  asphaltEdge: '#565d6b', curbA: '#e8e8e8', curbB: '#d23b2e',
  line: '#f5d76e', hud: '#10131acc', hudEdge: '#ffffff22',
  text: '#f2f4f7', muted: '#9aa3b2', gold: '#ffc93c',
  nitro: '#39d0ff', danger: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'duskfall-drift.best';
