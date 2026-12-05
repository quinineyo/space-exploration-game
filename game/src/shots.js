// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by an autopilot that flies like a player (navigate, brake, dock to refuel,
// scan when in range), so the frame is what a real game looks like and the
// same seed always gives the same frame. The autopilot routes around the
// asteroid field instead of through it.

import { ASTEROID_FIELD, STEP, STATION } from './config.js';
import { PHASE_WIN, steerToward } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 22;
const SCAN_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 600;
const IDLE_CONTROLS = { thrust: false, turn: 0, brake: false, scan: false };

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where the straight line from `from` to `to` cuts the asteroid field, if it does. */
function fieldCrossing(from, to) {
  const margin = 150;
  const left = ASTEROID_FIELD.x - margin;
  const right = ASTEROID_FIELD.x + ASTEROID_FIELD.width + margin;
  const top = ASTEROID_FIELD.y - margin;
  const bottom = ASTEROID_FIELD.y + ASTEROID_FIELD.height + margin;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // Sample the segment: cheap, and exact enough for a waypoint.
  for (let t = 0; t <= 1; t += 0.05) {
    const x = from.x + dx * t;
    const y = from.y + dy * t;
    if (x > left && x < right && y > top && y < bottom) return { x, y };
  }
  return null;
}

/**
 * Fuel for a leg, in fuel units: cruise speed is about 260 px/s and the main
 * engine burns 4 fuel a second, so a leg costs its length / 260 * 4.
 */
function fuelFor(from, to) {
  return (distance(from.x, from.y, to.x, to.y) / 260) * 4.0;
}

/**
 * One autopilot decision for a step. `ctx` keeps the current waypoint across
 * steps. Returns the controls for the step; the navigation target is set on
 * the world directly, so the world's own steering flies the ship. The pilot
 * never starts a leg it cannot afford: it keeps enough fuel to reach Haven
 * Station from wherever the leg ends, plus a margin.
 */
function autopilot(world, ctx) {
  const state = world.state;
  const ship = state.ship;
  if (state.scanning !== null) return IDLE_CONTROLS;
  if (state.docked && ship.fuel < 95) return IDLE_CONTROLS;

  const station = { x: STATION.x, y: STATION.y };
  let target;
  if (ship.fuel < fuelFor(ship, station) + 10 && !state.docked) {
    // Not enough to get home: go home now.
    target = station;
    ctx.waypoint = null;
  } else {
    let nearest = null;
    let nearestDist = Infinity;
    for (const planet of state.planets) {
      if (planet.charted) continue;
      const d = distance(ship.x, ship.y, planet.x, planet.y);
      if (d < nearestDist) {
        nearest = planet;
        nearestDist = d;
      }
    }
    if (nearest === null) return IDLE_CONTROLS;
    // A planet leg is affordable only if the ship can get there, scan, and
    // still make it home afterwards.
    const legCost = fuelFor(ship, nearest) + fuelFor(nearest, station) + 12 + 6;
    if (ship.fuel < legCost && !state.docked) {
      target = station;
      ctx.waypoint = null;
    } else {
      target = nearest;
      // Close enough to scan: start the scan and hold still for it.
      if (nearestDist < world.scanRangeOf(nearest) - 10) {
        ctx.waypoint = null;
        return { thrust: false, turn: 0, brake: true, scan: true };
      }
    }
  }

  // Route around the asteroid field on the way to the target.
  if (ctx.waypoint === null) {
    const crossing = fieldCrossing(ship, target);
    if (crossing !== null) {
      const above = { x: crossing.x, y: ASTEROID_FIELD.y - 170 };
      const below = { x: crossing.x, y: ASTEROID_FIELD.y + ASTEROID_FIELD.height + 170 };
      ctx.waypoint = Math.abs(crossing.y - above.y) < Math.abs(crossing.y - below.y) ? above : below;
    }
  }
  const aim = ctx.waypoint ?? target;
  if (ctx.waypoint !== null && distance(ship.x, ship.y, ctx.waypoint.x, ctx.waypoint.y) < 80) {
    ctx.waypoint = null;
  }
  world.setNav(aim.x, aim.y);
  return IDLE_CONTROLS;
}

/** Run the autopilot for `seconds`, or until `done(state)` is true. */
function fly(world, seconds, done) {
  const ctx = { waypoint: null };
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    world.step(STEP, autopilot(world, ctx), false);
    if (done && done(world.state)) break;
  }
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, IDLE_CONTROLS, true);
    world.state.phase = 'title';
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    fly(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'scan') {
    // Stop mid-scan, so the frame shows the scan ring and its progress.
    fly(world, SCAN_LIMIT_SECONDS, (state) => state.scanning !== null && state.scanning.scanProgress > 0.45);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: fly the whole survey until the win screen, however long the route takes.
  fly(world, END_LIMIT_SECONDS, (state) => state.phase === PHASE_WIN);
  const over = world.state.phase === PHASE_WIN;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: over ? world.state.score : 0 };
}
