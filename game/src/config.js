// Every tuning number, colour and place name in one place. The game draws a
// 1280x720 viewport over a 3200x2400 sector; nothing below depends on the
// screen size. All names, planets and places are invented for this game.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3200, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-surveyor.best';

export const SHIP = {
  radius: 14,
  accel: 260,
  turn: 3.4,
  brake: 340,
  maxSpeed: 300,
  thrustFuel: 4.0, // fuel per second of main thrust
  brakeFuel: 1.0, // fuel per second of retro braking
  scanFuel: 6, // fuel spent to finish one scan
  invulnerable: 1.5, // seconds of protection after an asteroid hit
};

export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const CACHE_FUEL = 45;
export const CACHE_CREDITS = 10;

export const SCAN_SECONDS = 2.0;
export const DOCK_RANGE = 100; // extra range beyond the station's radius
export const DOCK_SPEED = 70; // must be slower than this to dock
export const REFUEL_RATE = 30; // fuel per second while docked
export const REPAIR_RATE = 6; // hull per second while docked
export const STRANDED_SPEED = 8; // below this, with no fuel, the drift clock runs
export const STRANDED_SECONDS = 2.5;
export const ASTEROID_HIT = 10; // hull lost per asteroid impact

/** Home base: docks refuel the ship and patch the hull. */
export const STATION = { name: 'Haven Station', x: 380, y: 1980, radius: 46 };

/** The seven planets the survey must chart. `ore` and `credits` are the scan reward. */
export const PLANETS = [
  {
    name: 'Tarn', x: 980, y: 1650, radius: 52,
    color: '#3f8fd2', deep: '#123a5e', atmo: '#7cc4f5',
    ore: 40, credits: 120,
    discovery: 'an ocean that covers the whole world',
  },
  {
    name: 'Mire', x: 700, y: 800, radius: 46,
    color: '#6da34a', deep: '#2c4a1e', atmo: '#a8d97e',
    ore: 30, credits: 100,
    discovery: 'bioluminescent marshes, spores on the wind',
  },
  {
    name: 'Cinder', x: 1900, y: 600, radius: 58,
    color: '#e2603a', deep: '#5e1a08', atmo: '#ff9a5c',
    ore: 60, credits: 160,
    discovery: 'rivers of molten glass under a sulfur sky',
  },
  {
    name: 'Vesper', x: 2700, y: 500, radius: 48,
    color: '#d9a441', deep: '#6e4a12', atmo: '#f5cf7e',
    ore: 45, credits: 130,
    discovery: 'glass dunes that chime at dusk',
  },
  {
    name: 'Auralis', x: 2600, y: 1500, radius: 64,
    color: '#5e7fd9', deep: '#232a5e', atmo: '#9db4f5',
    ore: 55, credits: 150,
    discovery: 'aurora storms taller than mountains',
  },
  {
    name: 'Halo', x: 2100, y: 1900, radius: 56,
    color: '#b48ce0', deep: '#4a2a72', atmo: '#d3b3f5',
    ore: 50, credits: 140,
    discovery: 'a ring of ice and light, shepherd moons',
    ring: true,
  },
  {
    name: 'Solace', x: 1500, y: 2150, radius: 50,
    color: '#cfe8f5', deep: '#5e87a3', atmo: '#ffffff',
    ore: 35, credits: 110,
    discovery: 'ice canyons singing in the wind',
  },
];

/** Optional wonders: scanning one pays credits and writes a log line. */
export const ANOMALIES = [
  {
    name: 'Whisper Nebula', x: 1500, y: 1200, radius: 90,
    kind: 'nebula', credits: 150,
    discovery: 'the nebula hums back when you ping it',
  },
  {
    name: 'Derelict SS Wanderer', x: 2900, y: 2200, radius: 34,
    kind: 'derelict', credits: 250, ore: 20,
    discovery: 'a lost freighter, cargo holds still sealed',
  },
];

/** Drifting fuel tanks: fly through one to take its fuel. */
export const CACHES = [
  { x: 1200, y: 1100 },
  { x: 2300, y: 1000 },
  { x: 1700, y: 2350 },
];

/** The asteroid field: a rectangle of drifting rocks between the inner planets and the far ones. */
export const ASTEROID_FIELD = { x: 1300, y: 850, width: 1100, height: 700, count: 26 };

export const PALETTE = {
  backdrop: '#04060f',
  spaceTop: '#0a1230',
  spaceBottom: '#04060f',
  panel: 'rgba(8, 14, 32, 0.82)',
  panelEdge: '#2a3a5e',
  text: '#eef1f5',
  muted: '#93a0b8',
  gold: '#f2c94c',
  fuel: '#ffb347',
  hull: '#58d68d',
  danger: '#e5534b',
  cyan: '#6fd3e7',
  logText: '#b8c6dd',
  scan: '#6fd3e7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const MONO_FONT = '"SF Mono", "Cascadia Code", Consolas, monospace';
