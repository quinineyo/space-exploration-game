// The game's rules and state, with no drawing and no browser in it: the survey
// ship's Newtonian flight, the seven planets and two wonders to scan, the
// asteroid field, fuel caches, docking at Haven Station, fuel and hull, the
// discovery log, and the win (chart all seven) and lose (hull gone, or
// stranded with no fuel) conditions. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after
// createWorld returns.

import {
  ANOMALIES, ASTEROID_FIELD, CACHES, CACHE_CREDITS, CACHE_FUEL, DOCK_RANGE, DOCK_SPEED,
  FUEL_MAX, HULL_MAX, PLANETS, REFUEL_RATE, REPAIR_RATE, SCAN_SECONDS, SHIP, STATION,
  STRANDED_SECONDS, STRANDED_SPEED, ASTEROID_HIT, WORLD,
} from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HIT = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;
export const EVENT_DOCK = 32;
export const EVENT_DRY = 64;

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_WIN = 'win';
export const PHASE_LOSE = 'lose';

const TAU = Math.PI * 2;
const LOG_MAX = 8;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Shortest signed turn from `from` to `to`, in (-PI, PI]. */
function angleTo(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/**
 * Steer the ship toward a point: turn toward it, thrust when roughly facing
 * it, and brake when close. Returns the turn (-1, 0, 1) and whether to thrust.
 * The mouse navigation and the screenshot autopilot share this one function.
 */
export function steerToward(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  const diff = angleTo(ship.angle, want);
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const speed = Math.hypot(ship.vx, ship.vy);
  const brake = dist < 140 && speed > 60;
  const thrust = !brake && Math.abs(diff) < 0.6 && dist > 40;
  return { turn, thrust, brake, dist };
}

export function createWorld(random) {
  const ship = {
    x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: FUEL_MAX, hull: HULL_MAX, invulnerable: 0, thrusting: false,
  };
  const planets = PLANETS.map((def, index) => ({
    ...def, index, charted: false, scanProgress: 0,
    // Deterministic surface detail: crater positions and sizes, seeded per planet.
    craters: Array.from({ length: 7 }, (_, i) => ({
      a: random() * TAU,
      r: 0.25 + random() * 0.55,
      size: 0.08 + random() * 0.14,
    })),
  }));
  const anomalies = ANOMALIES.map((def, index) => ({ ...def, index, scanned: false, scanProgress: 0 }));
  const caches = CACHES.map((def) => ({ ...def, taken: false }));
  const asteroids = [];
  for (let index = 0; index < ASTEROID_FIELD.count; index += 1) {
    asteroids.push({
      x: ASTEROID_FIELD.x + random() * ASTEROID_FIELD.width,
      y: ASTEROID_FIELD.y + random() * ASTEROID_FIELD.height,
      vx: (random() - 0.5) * 14,
      vy: (random() - 0.5) * 14,
      radius: 10 + random() * 16,
      rot: random() * TAU,
      vr: (random() - 0.5) * 0.5,
      points: Array.from({ length: 9 }, (_, i) => 0.72 + random() * 0.5),
    });
  }
  // The starfield is fixed in world space; the renderer parallaxes it by layer.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [130, 90, 55][layer];
    for (let index = 0; index < count; index += 1) {
      stars.push({
        x: random() * WORLD.width, y: random() * WORLD.height,
        layer, size: 0.8 + random() * 1.8, phase: random() * TAU,
      });
    }
  }
  const particles = [];
  for (let index = 0; index < 96; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#ffb347' });
  }
  const log = [];
  const state = {
    ship, planets, anomalies, caches, asteroids, stars, particles, log,
    credits: 0, ore: 0, charted: 0, elapsed: 0, phase: PHASE_TITLE,
    loseReason: '', scanning: null, docked: false, strandedTimer: 0,
    navTarget: null, shake: 0, score: 0, discoveries: 0,
  };

  function formatTime(seconds) {
    const total = Math.floor(seconds);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function addLog(text) {
    log.push({ time: formatTime(state.elapsed), text });
    if (log.length > LOG_MAX) log.shift();
  }

  function reset() {
    ship.x = STATION.x - 200;
    ship.y = STATION.y - 60;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = FUEL_MAX;
    ship.hull = HULL_MAX;
    ship.invulnerable = 0;
    ship.thrusting = false;
    for (const planet of planets) {
      planet.charted = false;
      planet.scanProgress = 0;
    }
    for (const anomaly of anomalies) {
      anomaly.scanned = false;
      anomaly.scanProgress = 0;
    }
    for (const cache of caches) cache.taken = false;
    for (const particle of particles) particle.active = false;
    log.length = 0;
    state.credits = 0;
    state.ore = 0;
    state.charted = 0;
    state.elapsed = 0;
    state.phase = PHASE_PLAY;
    state.loseReason = '';
    state.scanning = null;
    state.docked = false;
    state.strandedTimer = 0;
    state.navTarget = null;
    state.shake = 0;
    state.score = 0;
    state.discoveries = 0;
    addLog('Survey ship Kestrel launched from Haven Station.');
    addLog('Objective: chart all 7 planets of the Veridia Reach.');
  }

  function spawnParticle(x, y, vx, vy, life, size, color) {
    for (const particle of particles) {
      if (particle.active) continue;
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = vx;
      particle.vy = vy;
      particle.life = life;
      particle.max = life;
      particle.size = size;
      particle.color = color;
      return;
    }
  }

  function computeScore() {
    const timeBonus = Math.max(0, 600 - Math.floor(state.elapsed)) * 2;
    const fuelBonus = Math.round(ship.fuel) * 2;
    return state.credits + state.ore * 5 + timeBonus + fuelBonus;
  }

  function scanRangeOf(body) {
    return body.radius + 90;
  }

  /** The nearest unscanned body in range, or null. Planets first, then wonders. */
  function scannableNear() {
    let best = null;
    let bestDist = Infinity;
    for (const planet of planets) {
      if (planet.charted) continue;
      const d = distance(ship.x, ship.y, planet.x, planet.y) - scanRangeOf(planet);
      if (d < 0 && d > -Infinity && distance(ship.x, ship.y, planet.x, planet.y) < bestDist) {
        best = planet;
        bestDist = distance(ship.x, ship.y, planet.x, planet.y);
      }
    }
    if (best !== null) return best;
    for (const anomaly of anomalies) {
      if (anomaly.scanned) continue;
      const d = distance(ship.x, ship.y, anomaly.x, anomaly.y);
      if (d < scanRangeOf(anomaly) && d < bestDist) {
        best = anomaly;
        bestDist = d;
      }
    }
    return best;
  }

  function finishScan(body) {
    ship.fuel = Math.max(0, ship.fuel - SHIP.scanFuel);
    state.discoveries += 1;
    if (body.ore !== undefined && body.name && planets.includes(body)) {
      body.charted = true;
      state.charted += 1;
      state.ore += body.ore;
      state.credits += body.credits;
      addLog(`Charted ${body.name}: ${body.discovery}. +${body.ore} ore, +${body.credits} cr.`);
    } else {
      body.scanned = true;
      state.ore += body.ore ?? 0;
      state.credits += body.credits;
      addLog(`Scanned ${body.name}: ${body.discovery}. +${body.credits} cr.`);
    }
    for (let index = 0; index < 14; index += 1) {
      const a = random() * TAU;
      spawnParticle(body.x + Math.cos(a) * body.radius, body.y + Math.sin(a) * body.radius,
        Math.cos(a) * 60, Math.sin(a) * 60, 0.8, 2.5, '#6fd3e7');
    }
    if (state.charted === PLANETS.length) {
      state.phase = PHASE_WIN;
      state.score = computeScore();
      addLog('All 7 planets charted — the Veridia Reach is yours.');
      return EVENT_SCAN | EVENT_WIN;
    }
    return EVENT_SCAN;
  }

  /**
   * One fixed step. `controls` is { thrust, turn (-1/0/1), brake, scan,
   * nav: {x, y} | null }. With `harmless` set (the title screen's backdrop)
   * the world drifts but nothing is scored, hit or lost.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // Asteroids always drift, even on the title screen.
    for (const rock of asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.vr * dt;
      if (rock.x < ASTEROID_FIELD.x - 40) rock.x = ASTEROID_FIELD.x + ASTEROID_FIELD.width + 40;
      if (rock.x > ASTEROID_FIELD.x + ASTEROID_FIELD.width + 40) rock.x = ASTEROID_FIELD.x - 40;
      if (rock.y < ASTEROID_FIELD.y - 40) rock.y = ASTEROID_FIELD.y + ASTEROID_FIELD.height + 40;
      if (rock.y > ASTEROID_FIELD.y + ASTEROID_FIELD.height + 40) rock.y = ASTEROID_FIELD.y - 40;
    }

    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }

    if (harmless || state.phase !== PHASE_PLAY) return events;

    // Docking: slow and close to Haven Station refuels and repairs.
    const stationDist = distance(ship.x, ship.y, STATION.x, STATION.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    const wasDocked = state.docked;
    state.docked = stationDist < STATION.radius + DOCK_RANGE && speed < DOCK_SPEED;
    if (state.docked) {
      const before = ship.fuel;
      ship.fuel = Math.min(FUEL_MAX, ship.fuel + REFUEL_RATE * dt);
      ship.hull = Math.min(HULL_MAX, ship.hull + REPAIR_RATE * dt);
      state.strandedTimer = 0;
      if (!wasDocked && ship.fuel < 90) {
        events |= EVENT_DOCK;
        addLog('Docked at Haven Station — refuelling, hull patched.');
      }
      if (before < FUEL_MAX && ship.fuel >= FUEL_MAX && before < 99) addLog('Tanks full. The Reach is waiting.');
    }

    // Navigation target steers the ship when the player is not flying by hand.
    let turn = controls.turn;
    let thrust = controls.thrust;
    let brake = controls.brake;
    if (state.navTarget && !controls.thrust && controls.turn === 0 && !controls.brake) {
      const nav = steerToward(ship, state.navTarget.x, state.navTarget.y);
      turn = nav.turn;
      thrust = nav.thrust;
      brake = nav.brake;
      if (nav.dist < 48) state.navTarget = null;
    }

    const scanning = state.scanning !== null;
    if (scanning) {
      // A scan holds the ship still; drifting out of range pauses it.
      const body = state.scanning;
      const inRange = distance(ship.x, ship.y, body.x, body.y) < scanRangeOf(body);
      if (inRange) {
        body.scanProgress += dt / SCAN_SECONDS;
        if (body.scanProgress >= 1) {
          body.scanProgress = 0;
          state.scanning = null;
          events |= finishScan(body);
        }
      } else {
        body.scanProgress = Math.max(0, body.scanProgress - dt / SCAN_SECONDS);
        if (body.scanProgress === 0) state.scanning = null;
      }
    } else if (controls.scan) {
      const body = scannableNear();
      if (body !== null) state.scanning = body;
    }

    if (!scanning) {
      ship.angle += turn * SHIP.turn * dt;
      if (thrust && ship.fuel > 0) {
        ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
        ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
        ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuel * dt);
        ship.thrusting = true;
        const bx = ship.x - Math.cos(ship.angle) * SHIP.radius;
        const by = ship.y - Math.sin(ship.angle) * SHIP.radius;
        spawnParticle(bx, by,
          -Math.cos(ship.angle) * 90 + (random() - 0.5) * 40,
          -Math.sin(ship.angle) * 90 + (random() - 0.5) * 40,
          0.45, 3, '#ffb347');
      } else {
        ship.thrusting = false;
      }
      if (brake && ship.fuel > 0) {
        const sp = Math.hypot(ship.vx, ship.vy);
        if (sp > 0) {
          const cut = Math.min(sp, SHIP.brake * dt);
          ship.vx -= (ship.vx / sp) * cut;
          ship.vy -= (ship.vy / sp) * cut;
          ship.fuel = Math.max(0, ship.fuel - SHIP.brakeFuel * dt);
        }
      }
    } else {
      // Station-keeping thrusters hold the ship still while it scans.
      ship.vx *= Math.max(0, 1 - 3 * dt);
      ship.vy *= Math.max(0, 1 - 3 * dt);
      ship.thrusting = false;
    }

    // Cap speed and drift.
    const newSpeed = Math.hypot(ship.vx, ship.vy);
    if (newSpeed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / newSpeed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / newSpeed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.min(WORLD.width - 20, Math.max(20, ship.x));
    ship.y = Math.min(WORLD.height - 20, Math.max(20, ship.y));
    if (ship.x <= 20 || ship.x >= WORLD.width - 20) ship.vx *= -0.4;
    if (ship.y <= 20 || ship.y >= WORLD.height - 20) ship.vy *= -0.4;

    // Fuel caches: fly through one to take it.
    for (const cache of caches) {
      if (cache.taken) continue;
      if (distance(ship.x, ship.y, cache.x, cache.y) < SHIP.radius + 26) {
        cache.taken = true;
        ship.fuel = Math.min(FUEL_MAX, ship.fuel + CACHE_FUEL);
        state.credits += CACHE_CREDITS;
        events |= EVENT_PICKUP;
        addLog(`Fuel cache recovered: +${CACHE_FUEL} fuel, +${CACHE_CREDITS} cr.`);
      }
    }

    // Asteroid impacts.
    if (ship.invulnerable === 0) {
      for (const rock of asteroids) {
        if (distance(ship.x, ship.y, rock.x, rock.y) < rock.radius + SHIP.radius - 2) {
          ship.hull -= ASTEROID_HIT;
          ship.invulnerable = SHIP.invulnerable;
          state.shake = 1;
          const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
          ship.vx += Math.cos(push) * 160;
          ship.vy += Math.sin(push) * 160;
          events |= EVENT_HIT;
          addLog(`Asteroid impact — hull ${Math.max(0, Math.round(ship.hull))}%.`);
          if (ship.hull <= 0) {
            ship.hull = 0;
            state.phase = PHASE_LOSE;
            state.loseReason = 'hull';
            state.score = state.credits + state.ore * 5;
            events |= EVENT_LOSE;
          }
          break;
        }
      }
    }

    // Out of fuel: drift, and if the drift dies, the survey is over.
    if (ship.fuel <= 0 && !state.docked && state.phase === PHASE_PLAY) {
      if (Math.hypot(ship.vx, ship.vy) < STRANDED_SPEED) {
        state.strandedTimer += dt;
        if (state.strandedTimer >= STRANDED_SECONDS) {
          state.phase = PHASE_LOSE;
          state.loseReason = 'stranded';
          state.score = state.credits + state.ore * 5;
          events |= EVENT_LOSE;
          addLog('Out of fuel, adrift — the Kestrel will not come home.');
        }
      } else {
        state.strandedTimer = 0;
      }
      if (state.strandedTimer > 0 && state.strandedTimer < STRANDED_SECONDS && Math.floor(state.strandedTimer * 2) !== Math.floor((state.strandedTimer - dt) * 2)) {
        events |= EVENT_DRY;
      }
    }

    return events;
  }

  function setNav(x, y) {
    state.navTarget = { x, y };
    state.scanning = null;
  }

  reset();
  return { state, reset, step, setNav, scannableNear, scanRangeOf, formatTime };
}
