// Drawing only: the world's state and the current screen in, pixels out. A
// 1280x720 viewport over a 3200x2400 sector, scaled to fit the window, with
// the camera following the ship (or slowly orbiting Haven Station on the
// title screen). Everything is drawn in code: gradient planets with craters,
// a ringed world, drifting asteroids, a glowing station, a starfield with
// parallax, and the HUD, minimap and discovery log that frame the fiction.

import { ASTEROID_FIELD, DOCK_RANGE, FONT, MONO_FONT, PALETTE, STATION, VIEW, WORLD } from './config.js';
import { PHASE_LOSE, PHASE_PLAY, PHASE_TITLE, PHASE_WIN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const HUD_HEIGHT = 56;
const LOG_LINES = 5;

/** Fixed nebula clouds, placed by hand so the sector reads the same every run. */
const NEBULAE = [
  { x: 700, y: 400, r: 420, color: 'rgba(94, 127, 217, 0.10)' },
  { x: 2400, y: 2100, r: 480, color: 'rgba(217, 94, 160, 0.08)' },
  { x: 1600, y: 1300, r: 380, color: 'rgba(94, 217, 190, 0.07)' },
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function font(size, mono) {
    const key = `${size}${mono ? 'm' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${mono ? MONO_FONT : FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, mono) {
    context.font = font(size, mono);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function updateCamera(state, screen) {
    const ship = state.ship;
    if (screen === SCREEN_TITLE) {
      // Slow orbit around home, so the title shows the ship, the station and near planets.
      const t = state.elapsed;
      camera.x = clamp(STATION.x + 300 + Math.cos(t * 0.08) * 120 - VIEW.width / 2, 0, WORLD.width - VIEW.width);
      camera.y = clamp(1950 + Math.sin(t * 0.06) * 60 - VIEW.height / 2, 0, WORLD.height - VIEW.height);
    } else {
      camera.x = clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
      camera.y = clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
    }
    if (state.shake > 0) {
      const t = state.elapsed;
      camera.x += Math.sin(t * 97) * state.shake * 9;
      camera.y += Math.cos(t * 83) * state.shake * 9;
    }
  }

  function drawBackground(state) {
    const gradient = context.createLinearGradient(0, camera.y, 0, camera.y + VIEW.height);
    gradient.addColorStop(0, PALETTE.spaceTop);
    gradient.addColorStop(1, PALETTE.spaceBottom);
    context.fillStyle = gradient;
    context.fillRect(camera.x, camera.y, VIEW.width, VIEW.height);
    for (const nebula of NEBULAE) {
      const g = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      g.addColorStop(0, nebula.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = g;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    // Three parallax layers: the further the layer, the less it moves with the camera.
    for (const star of state.stars) {
      const parallax = [0.25, 0.5, 0.8][star.layer];
      const sx = ((star.x - camera.x * parallax) % WORLD.width + WORLD.width) % WORLD.width;
      const sy = ((star.y - camera.y * parallax) % WORLD.height + WORLD.height) % WORLD.height;
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 1.6 + star.phase);
      context.globalAlpha = twinkle;
      context.fillStyle = star.layer === 2 ? '#e8f0ff' : '#a8bce0';
      context.fillRect(sx, sy, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(planet, state) {
    const g = context.createRadialGradient(
      planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.35, planet.radius * 0.1,
      planet.x, planet.y, planet.radius,
    );
    g.addColorStop(0, planet.color);
    g.addColorStop(0.75, planet.color);
    g.addColorStop(1, planet.deep);
    context.fillStyle = g;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius, 0, TAU);
    context.fill();
    // Craters and bands, placed by the planet's seeded detail.
    context.fillStyle = planet.deep;
    for (const crater of planet.craters) {
      const cx = planet.x + Math.cos(crater.a) * planet.radius * crater.r;
      const cy = planet.y + Math.sin(crater.a) * planet.radius * crater.r;
      context.globalAlpha = 0.35;
      context.beginPath();
      context.arc(cx, cy, planet.radius * crater.size, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
    // Atmosphere glow.
    context.strokeStyle = planet.atmo;
    context.globalAlpha = 0.55;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius + 2, 0, TAU);
    context.stroke();
    context.globalAlpha = 1;
    if (planet.ring) {
      context.strokeStyle = 'rgba(211, 179, 245, 0.75)';
      context.lineWidth = 7;
      context.beginPath();
      context.ellipse(planet.x, planet.y, planet.radius * 1.6, planet.radius * 0.42, -0.35, 0, TAU);
      context.stroke();
      context.strokeStyle = 'rgba(211, 179, 245, 0.4)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(planet.x, planet.y, planet.radius * 1.85, planet.radius * 0.52, -0.35, 0, TAU);
      context.stroke();
    }
    // Name and chart status.
    text(planet.name, planet.x, planet.y + planet.radius + 24, 19, PALETTE.text, 'center');
    text(
      planet.charted ? 'CHARTED ✓' : 'UNCHARTED',
      planet.x, planet.y + planet.radius + 46, 14, planet.charted ? PALETTE.gold : PALETTE.muted, 'center', true,
    );
    // Scan range, shown while the ship is near or the planet is being scanned.
    const near = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y) < planet.radius + 260;
    if ((near && !planet.charted) || state.scanning === planet) {
      context.setLineDash([8, 8]);
      context.strokeStyle = state.scanning === planet ? PALETTE.scan : 'rgba(111, 211, 231, 0.35)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(planet.x, planet.y, planet.radius + 90, 0, TAU);
      context.stroke();
      context.setLineDash([]);
    }
    if (state.scanning === planet) drawScanProgress(planet, state);
  }

  function drawScanProgress(body, state) {
    const progress = body.scanProgress;
    context.strokeStyle = PALETTE.scan;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(body.x, body.y, body.radius + 18, -Math.PI / 2, -Math.PI / 2 + progress * TAU);
    context.stroke();
    text(`SCANNING ${Math.round(progress * 100)}%`, body.x, body.y - body.radius - 30, 18, PALETTE.scan, 'center', true);
  }

  function drawStation(state) {
    const x = STATION.x;
    const y = STATION.y;
    const t = state.elapsed;
    context.strokeStyle = '#cfe0ff';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, STATION.radius, 0, TAU);
    context.stroke();
    context.save();
    context.translate(x, y);
    context.rotate(t * 0.25);
    context.fillStyle = '#8fa8cc';
    for (let i = 0; i < 4; i += 1) {
      context.rotate(Math.PI / 2);
      context.fillRect(-4, -STATION.radius - 12, 8, 24);
    }
    context.restore();
    context.fillStyle = '#eef1f5';
    context.beginPath();
    context.arc(x, y, 12, 0, TAU);
    context.fill();
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(x, y, 5, 0, TAU);
    context.fill();
    text(STATION.name, x, y + STATION.radius + 24, 19, PALETTE.text, 'center');
    text(state.docked ? 'DOCKED — REFUELLING' : 'DOCK: FUEL + REPAIRS', x, y + STATION.radius + 46, 14, state.docked ? PALETTE.hull : PALETTE.muted, 'center', true);
    const near = Math.hypot(state.ship.x - x, state.ship.y - y) < STATION.radius + DOCK_RANGE + 60;
    if (near) {
      context.setLineDash([8, 8]);
      context.strokeStyle = 'rgba(88, 214, 141, 0.5)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, STATION.radius + DOCK_RANGE, 0, TAU);
      context.stroke();
      context.setLineDash([]);
    }
  }

  function drawAnomaly(anomaly, state) {
    if (anomaly.kind === 'nebula') {
      const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 0.9);
      const g = context.createRadialGradient(anomaly.x, anomaly.y, 0, anomaly.x, anomaly.y, anomaly.radius);
      g.addColorStop(0, `rgba(180, 140, 224, ${0.35 + pulse * 0.15})`);
      g.addColorStop(1, 'rgba(180, 140, 224, 0)');
      context.fillStyle = g;
      context.fillRect(anomaly.x - anomaly.radius, anomaly.y - anomaly.radius, anomaly.radius * 2, anomaly.radius * 2);
      context.strokeStyle = 'rgba(211, 179, 245, 0.7)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(anomaly.x, anomaly.y, anomaly.radius * (0.45 + pulse * 0.1), 0, TAU);
      context.stroke();
    } else {
      // Derelict freighter: a broken hull, drifting, lights out.
      context.save();
      context.translate(anomaly.x, anomaly.y);
      context.rotate(0.5);
      context.fillStyle = '#7a6a55';
      context.fillRect(-26, -8, 52, 16);
      context.fillStyle = '#5a4f40';
      context.fillRect(14, -14, 16, 28);
      context.fillStyle = '#3a332a';
      context.fillRect(-30, -4, 8, 8);
      context.restore();
      context.strokeStyle = 'rgba(242, 201, 76, 0.6)';
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(anomaly.x, anomaly.y, 12, 0, TAU);
      context.stroke();
    }
    text(anomaly.name, anomaly.x, anomaly.y + anomaly.radius + 22, 17, PALETTE.text, 'center');
    text(anomaly.scanned ? 'SCANNED ✓' : 'ANOMALY — SCAN ME', anomaly.x, anomaly.y + anomaly.radius + 42, 13, anomaly.scanned ? PALETTE.gold : PALETTE.cyan, 'center', true);
    if (state.scanning === anomaly) drawScanProgress(anomaly, state);
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.rot);
      context.fillStyle = '#6e6257';
      context.strokeStyle = '#8d7f6e';
      context.lineWidth = 1.5;
      context.beginPath();
      for (let i = 0; i < rock.points.length; i += 1) {
        const a = (i / rock.points.length) * TAU;
        const r = rock.radius * rock.points[i];
        if (i === 0) context.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.closePath();
      context.fill();
      context.stroke();
      context.restore();
    }
    // The field's edge, so the danger reads on the map.
    context.setLineDash([4, 10]);
    context.strokeStyle = 'rgba(230, 83, 75, 0.35)';
    context.lineWidth = 2;
    context.strokeRect(ASTEROID_FIELD.x, ASTEROID_FIELD.y, ASTEROID_FIELD.width, ASTEROID_FIELD.height);
    context.setLineDash([]);
    text('ASTEROID FIELD', ASTEROID_FIELD.x + ASTEROID_FIELD.width / 2, ASTEROID_FIELD.y - 10, 15, 'rgba(230, 83, 75, 0.8)', 'center', true);
  }

  function drawCaches(state) {
    for (const cache of state.caches) {
      if (cache.taken) continue;
      const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 3 + cache.x);
      context.fillStyle = `rgba(255, 179, 71, ${pulse})`;
      context.beginPath();
      context.arc(cache.x, cache.y, 20, 0, TAU);
      context.fill();
      context.fillStyle = '#1a1206';
      context.fillRect(cache.x - 8, cache.y - 6, 16, 12);
      context.fillStyle = PALETTE.fuel;
      context.fillRect(cache.x - 8, cache.y - 6, 16, 3);
      text('FUEL CACHE', cache.x, cache.y + 34, 13, PALETTE.fuel, 'center', true);
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return; // blink after a hit
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 0.7 + 0.3 * Math.sin(state.elapsed * 42);
      const flame = 22 * flicker;
      const g = context.createLinearGradient(-SHIP_RADIUS, 0, -SHIP_RADIUS - flame, 0);
      g.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      context.fillStyle = g;
      context.beginPath();
      context.moveTo(-SHIP_RADIUS + 2, -6);
      context.lineTo(-SHIP_RADIUS - flame, 0);
      context.lineTo(-SHIP_RADIUS + 2, 6);
      context.closePath();
      context.fill();
    }
    // The Kestrel: a dart hull with swept wings, gold trim, a glass cockpit.
    context.fillStyle = '#dfe7f2';
    context.beginPath();
    context.moveTo(18, 0);
    context.lineTo(-12, -11);
    context.lineTo(-6, 0);
    context.lineTo(-12, 11);
    context.closePath();
    context.fill();
    context.fillStyle = '#2a3a5e';
    context.beginPath();
    context.moveTo(16, 0);
    context.lineTo(-8, -8);
    context.lineTo(-4, 0);
    context.lineTo(-8, 8);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.gold;
    context.fillRect(-12, -11, 3, 22);
    context.fillStyle = '#6fd3e7';
    context.beginPath();
    context.arc(6, 0, 3.5, 0, TAU);
    context.fill();
    context.restore();
  }

  const SHIP_RADIUS = 14;

  function drawParticles(state) {
    for (const particle of state.particles) {
      if (!particle.active) continue;
      context.globalAlpha = Math.max(0, particle.life / particle.max);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawNavTarget(state) {
    const nav = state.navTarget;
    if (!nav) return;
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 5);
    context.strokeStyle = `rgba(111, 211, 231, ${0.5 + pulse * 0.4})`;
    context.setLineDash([6, 8]);
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(state.ship.x, state.ship.y);
    context.lineTo(nav.x, nav.y);
    context.stroke();
    context.setLineDash([]);
    context.save();
    context.translate(nav.x, nav.y);
    context.rotate(Math.PI / 4);
    context.strokeRect(-8, -8, 16, 16);
    context.restore();
  }

  function bar(x, y, width, height, fraction, color, label) {
    context.fillStyle = 'rgba(255, 255, 255, 0.12)';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, width * clamp(fraction, 0, 1), height);
    context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    context.lineWidth = 1;
    context.strokeRect(x, y, width, height);
    // The label sits across the fill boundary, so it is stroked dark and
    // filled light: readable over the coloured fill and the empty track alike.
    context.font = font(13, true);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineWidth = 3;
    context.strokeStyle = 'rgba(0, 0, 0, 0.75)';
    context.strokeText(label, x + width / 2, y + height / 2 + 0.5);
    context.fillStyle = '#ffffff';
    context.fillText(label, x + width / 2, y + height / 2 + 0.5);
    context.textBaseline = 'alphabetic';
  }

  function drawHud(state) {
    const ship = state.ship;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, VIEW.width, HUD_HEIGHT);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, HUD_HEIGHT - 1, VIEW.width, 1);
    const fuelColor = ship.fuel < 25 ? PALETTE.danger : PALETTE.fuel;
    bar(16, 14, 190, 26, ship.fuel / 100, fuelColor, `FUEL ${Math.round(ship.fuel)}`);
    bar(222, 14, 150, 26, ship.hull / 100, ship.hull < 30 ? PALETTE.danger : PALETTE.hull, `HULL ${Math.round(ship.hull)}`);
    text(`ORE ${state.ore}`, 400, 33, 20, PALETTE.text, 'left', true);
    text(`CREDITS ${state.credits}`, 520, 33, 20, PALETTE.gold, 'left', true);
    text(`CHARTED ${state.charted}/7`, 700, 33, 20, PALETTE.cyan, 'left', true);
    text(`TIME ${formatClock(state.elapsed)}`, 900, 33, 20, PALETTE.text, 'left', true);
    if (ship.fuel < 25 && ship.fuel > 0) {
      const blink = Math.floor(state.elapsed * 3) % 2 === 0;
      if (blink) text('LOW FUEL — DOCK AT HAVEN STATION', VIEW.width / 2, HUD_HEIGHT + 24, 18, PALETTE.danger, 'center', true);
    }
    if (ship.fuel <= 0 && state.phase === PHASE_PLAY && !state.docked) {
      const blink = Math.floor(state.elapsed * 3) % 2 === 0;
      if (blink) text('OUT OF FUEL — DRIFT TO HAVEN STATION OR A CACHE', VIEW.width / 2, HUD_HEIGHT + 24, 18, PALETTE.danger, 'center', true);
    }
  }

  function formatClock(seconds) {
    const total = Math.floor(seconds);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  function drawMinimap(state) {
    const mw = 200;
    const mh = 150;
    const mx = VIEW.width - mw - 16;
    const my = HUD_HEIGHT + 12;
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    context.fillStyle = PALETTE.panel;
    context.fillRect(mx - 6, my - 6, mw + 12, mh + 24);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(mx - 6, my - 6, mw + 12, mh + 24);
    context.fillStyle = 'rgba(230, 83, 75, 0.25)';
    context.fillRect(mx + ASTEROID_FIELD.x * sx, my + ASTEROID_FIELD.y * sy, ASTEROID_FIELD.width * sx, ASTEROID_FIELD.height * sy);
    context.fillStyle = '#ffffff';
    context.fillRect(mx + STATION.x * sx - 3, my + STATION.y * sy - 3, 6, 6);
    for (const planet of state.planets) {
      context.fillStyle = planet.charted ? PALETTE.gold : planet.color;
      context.beginPath();
      context.arc(mx + planet.x * sx, my + planet.y * sy, planet.charted ? 4 : 5, 0, TAU);
      context.fill();
    }
    for (const cache of state.caches) {
      if (cache.taken) continue;
      context.fillStyle = PALETTE.fuel;
      context.fillRect(mx + cache.x * sx - 2, my + cache.y * sy - 2, 4, 4);
    }
    // Viewport rectangle, then the ship.
    context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    context.strokeRect(mx + camera.x * sx, my + camera.y * sy, VIEW.width * sx, VIEW.height * sy);
    context.save();
    context.translate(mx + state.ship.x * sx, my + state.ship.y * sy);
    context.rotate(state.ship.angle);
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.moveTo(6, 0);
    context.lineTo(-5, -4);
    context.lineTo(-5, 4);
    context.closePath();
    context.fill();
    context.restore();
    text('SECTOR MAP', mx + mw / 2, my + mh + 14, 12, PALETTE.muted, 'center', true);
  }

  function drawLog(state) {
    const width = 440;
    const x = 16;
    const entries = state.log.slice(-LOG_LINES);
    const height = 30 + entries.length * 21 + 10;
    const y = VIEW.height - height - 14;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x, y, width, height);
    text('DISCOVERY LOG', x + 12, y + 22, 14, PALETTE.gold, 'left', true);
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      text(`${entry.time}  ${entry.text}`, x + 12, y + 46 + i * 21, 15, PALETTE.logText, 'left');
    }
  }

  function drawObjective(state) {
    const remaining = 7 - state.charted;
    const msg = remaining > 0
      ? `OBJECTIVE: chart ${remaining} more planet${remaining === 1 ? '' : 's'} — press E near one to scan`
      : 'ALL PLANETS CHARTED';
    // Bottom-right: the log owns the bottom-left corner.
    text(msg, VIEW.width - 16, VIEW.height - 22, 16, PALETTE.cyan, 'right', true);
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 660;
    const height = 170 + lines.length * 32;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, VIEW.width / 2, y + 72, 52, accent || PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + 124 + i * 32, 21, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 34, 22, PALETTE.gold, 'center');
  }

  /** Paint one frame: the sector, then the HUD, map and log, then a panel for the screen. */
  function draw(state, screen, best) {
    updateCamera(state, screen);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x - camera.x * view.scale, view.y - camera.y * view.scale);
    drawBackground(state);
    drawAsteroids(state);
    for (const anomaly of state.anomalies) drawAnomaly(anomaly, state);
    for (const planet of state.planets) drawPlanet(planet, state);
    drawStation(state);
    drawCaches(state);
    drawParticles(state);
    drawNavTarget(state);
    drawShip(state);

    // Interface, in screen space.
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHud(state);
    drawMinimap(state);
    drawLog(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('STARLIGHT SURVEYOR', [
        'Chart all 7 planets of the Veridia Reach.',
        'Thrust with W / ↑, steer with A D / ← →, brake with S / ↓.',
        'Click the map to set a course. Press E near a planet to scan it.',
        'Fuel burns with every burn — dock at Haven Station to refuel.',
        `Best score ${best}`,
      ], 'Press Space or click to launch', PALETTE.cyan);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The Reach will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      if (state.phase === PHASE_WIN) {
        drawPanel('SECTOR CHARTED', [
          `Score ${state.score}  ·  Best ${Math.max(best, state.score)}`,
          `${state.ore} ore · ${state.credits} credits · ${state.discoveries} discoveries`,
          `Survey time ${formatClock(state.elapsed)}`,
        ], 'Press Space or click to survey again', PALETTE.gold);
      } else {
        const reason = state.loseReason === 'hull'
          ? 'The Kestrel broke apart in the rocks.'
          : 'Out of fuel, adrift between the stars.';
        drawPanel(state.loseReason === 'hull' ? 'HULL BREACH' : 'STRANDED', [
          reason,
          `Score ${state.score}  ·  Best ${best}`,
          `${state.charted}/7 planets charted · ${state.credits} credits`,
        ], 'Press Space or click to try again', PALETTE.danger);
      }
    } else {
      drawObjective(state);
    }
  }

  /** Convert a click in canvas CSS pixels to world coordinates. */
  function toWorld(cssX, cssY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (cssX * ratio - view.x) / view.scale + camera.x,
      y: (cssY * ratio - view.y) / view.scale + camera.y,
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toWorld };
}
