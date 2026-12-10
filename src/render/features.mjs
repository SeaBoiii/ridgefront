// Drawings for the later campaign battles: beacons, wells, road posts, mud, chained blocks and
// the dark (sim/features.mjs and the newer objectives in sim/objectives.mjs).
import { INK } from './rig.mjs';
import { drawProp } from './props.mjs';
import { inMud, ridgeAt } from '../sim/features.mjs';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const GOLD = '#f0c14b';
const prob = (p, dt) => dt > 0 && Math.random() < 1 - Math.pow(1 - p, dt * 60);

let _holeSprite = null;
let _warmSprite = null;
let _lanternSprite = null;
function holeSprite() {
  if (_holeSprite) return _holeSprite;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 6.4, 64, 64, 64);
  rg.addColorStop(0, 'rgba(0,0,0,1)');
  rg.addColorStop(0.35, 'rgba(0,0,0,0.85)');
  rg.addColorStop(0.7, 'rgba(0,0,0,0.35)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  return (_holeSprite = c);
}
function warmSprite() {
  if (_warmSprite) return _warmSprite;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,150,60,1)');
  rg.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  return (_warmSprite = c);
}
function lanternSprite() {
  if (_lanternSprite) return _lanternSprite;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(16, 16, 1, 16, 16, 16);
  rg.addColorStop(0, 'rgba(255,220,150,1)');
  rg.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 32, 32);
  return (_lanternSprite = c);
}

function label(ctx, text, x, y, color = '#f3e3c0', size = 12) {
  ctx.font = `700 ${size}px "Reem Kufi", sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(14,10,8,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// A ring that fills as something is taken (gold) or lost (red).
function progressRing(ctx, x, y, r, frac, color) {
  if (frac <= 0) return;
  ctx.save();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(10,8,6,0.6)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(frac, 0, 1));
  ctx.stroke();
  ctx.restore();
}

function flame(ctx, x, y, size, now, seed = 0) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const f = Math.sin(now * (9 + i * 2.3) + seed + i) * 0.5 + 0.5;
    const h = size * (1.1 + 0.5 * f - i * 0.18);
    const w = size * (0.55 - i * 0.08);
    const g = ctx.createLinearGradient(0, y, 0, y - h);
    g.addColorStop(0, `rgba(255,${120 + i * 30},40,0.85)`);
    g.addColorStop(0.6, `rgba(255,${180 + i * 20},90,0.5)`);
    g.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = g;
    const dx = Math.sin(now * 5 + i * 1.7 + seed) * size * 0.12;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w * 0.8 + dx, y - h * 0.55, x + dx * 1.5, y - h);
    ctx.quadraticCurveTo(x + w * 0.8 + dx, y - h * 0.55, x + w, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function brazier(ctx, b, y, now, fx, dt, drawOverDark) {
  const x = b.x;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  // A tall iron tripod with a bowl.
  ctx.beginPath();
  ctx.moveTo(x - 9, y);
  ctx.lineTo(x, y - 46);
  ctx.lineTo(x + 9, y);
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 46);
  ctx.stroke();
  ctx.fillStyle = '#2a2622';
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 50);
  ctx.quadraticCurveTo(x, y - 38, x + 13, y - 50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (b.lit) {
    if (!drawOverDark) flame(ctx, x, y - 49, 18, now, b.n * 3.1);
    if (prob(0.35, dt)) fx.emit('flame', x + (Math.random() - 0.5) * 10, y - 60, 1, { additive: true, color: 'rgba(255,170,60,0.8)', speed: [8, 30], vy: -60, life: [0.4, 0.9], size: [1.2, 2.4] });
  } else {
    // Cold embers, glowing faintly while someone works to light it.
    ctx.fillStyle = `rgba(255,120,40,${0.15 + 0.5 * clamp(b.t / 3, 0, 1)})`;
    ctx.beginPath();
    ctx.ellipse(x, y - 49, 9, 2.5, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  if (!b.lit) progressRing(ctx, x, y - 66, 10, b.t / 3, GOLD);
  else if (b.d > 0) {
    progressRing(ctx, x, y - 84, 10, b.d / 6, '#ff5a3c');
    if (prob(0.3, dt)) fx.emit('dust', x, y - 60, 1, { color: '#6a6a70', speed: [5, 20], vy: -20, life: [0.8, 1.4], size: [6, 10], grow: 12 });
  }
  if (b.flareT > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const k = b.flareT / 4;
    const rad = 160 + 220 * (1 - k);
    ctx.globalAlpha = 0.5 * k;
    ctx.drawImage(warmSprite(), x - rad, y - 50 - rad, rad * 2, rad * 2);
    ctx.restore();
  }
  label(ctx, ['I', 'II', 'III', 'IV', 'V', 'VI'][b.n] ?? String(b.n + 1), x, y - (b.lit ? 96 : 76), b.lit ? '#ffd48a' : '#c8bfae', 11);
}

function pennant(ctx, x, y, color, now, h = 62) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  ctx.fillStyle = color;
  const wave = Math.sin(now * 3 + x) * 3;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + 24, y - h + 7 + wave);
  ctx.lineTo(x, y - h + 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawMissionField(ctx, game, now, laneY, teamColors, fx, dt = 1 / 60, x0 = -Infinity, x1 = Infinity) {
  const m = game.feat?.mud;
  if (m && !m.on && m.warned) {
    for (const [a, b] of m.zones) label(ctx, 'The dikes are breaking!', (a + b) / 2, laneY(0) - 70 + Math.sin(now * 5) * 3, '#9fd0ff', 15);
  }
  if (game.feat?.coast) drawCoastField(ctx, game, now, laneY, teamColors, fx, dt, x0, x1);
  const st = game.objective;
  if (!st) return;
  const top = laneY(0);
  const mine = teamColors(game, 'player').accent;
  const theirs = teamColors(game, 'enemy').accent;
  const drawOverDark = (game.feat?.dark ?? 0) >= 0.3;
  if (st.beacons) for (const b of st.beacons) if (b.x >= x0 - 420 && b.x <= x1 + 420) brazier(ctx, b, top - 2, now, fx, dt, drawOverDark);
  if (st.wells) {
    st.wells.forEach((w, i) => {
      if (w.x < x0 - 120 || w.x > x1 + 120) return;
      drawProp(ctx, { kind: 'well', x: w.x, y: top - 2, s: 0.9, flip: 1, shade: 0 }, now, game.map);
      const next = i === st.next;
      pennant(ctx, w.x + 30, top - 2, w.owner === 'player' ? mine : theirs, now);
      if (next) {
        progressRing(ctx, w.x, top - 76, 11, w.t / (st.def.take ?? 4), GOLD);
        const bob = Math.sin(now * 3) * 3;
        label(ctx, i === st.wells.length - 1 ? 'The last well' : 'Next well', w.x, top - 92 + bob, '#ffe09a', 12);
      } else if (w.owner === 'player' && game.feat?.water?.refilling && prob(0.25, dt)) {
        fx.emit('glow', w.x + (Math.random() - 0.5) * 24, top - 20, 1, { additive: true, color: 'rgba(120,200,255,0.8)', speed: [5, 15], vy: -25, life: [0.5, 0.9], size: [1.5, 2.5] });
      }
      if (st.next >= st.wells.length && i === st.wells.length - 1) {
        label(ctx, `Hold ${Math.ceil(st.need - st.progress)} s`, w.x, top - 92, st.wells[i].contested ? '#ff9a7a' : '#ffe09a', 12);
      }
    });
  }
  if (st.posts) {
    for (const p of st.posts) {
      if (p.x < x0 - 100 || p.x > x1 + 100) continue;
      pennant(ctx, p.x, top - 2, p.owner === 'player' ? mine : p.owner === 'enemy' ? theirs : '#d8cdb8', now, 70);
      const frac = p.t / ((p.owner === 'player' ? st.def.lose : st.def.take) ?? 5);
      progressRing(ctx, p.x, top - 86, 10, frac, p.owner === 'player' ? '#ff5a3c' : GOLD);
      label(ctx, p.name, p.x, top - 102, p.owner === 'player' ? '#cfe6ff' : '#f3e3c0', 11);
    }
    const rl = st.relief;
    if (rl?.phase === 0.5) {
      const x = game.width * st.def.relief.x;
      const pulse = 0.5 + 0.5 * Math.sin(now * 6);
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.5 * pulse;
      ctx.fillStyle = '#ff5a3c';
      for (let i = 0; i < 3; i++) {
        const cx = x - 30 + i * 30;
        ctx.beginPath();
        ctx.moveTo(cx - 10, top - 40);
        ctx.lineTo(cx + 10, top - 30);
        ctx.lineTo(cx - 10, top - 20);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      label(ctx, `Roman relief in ${Math.max(0, Math.ceil(rl.at - game.time))} s`, x, top - 54, '#ff9a7a', 13);
    }
  }
}

// Flooded ground: a wet, rippling sheen across the lane, rising in when the dikes break and
// shrinking from the edges as it dries.
export function drawMud(ctx, game, now, laneY, floodAt) {
  const m = game.feat?.mud;
  if (!m) return;
  const y0 = laneY(0) - 14;
  const y1 = laneY(1) + 16;
  if (!m.on && m.warned) {
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(120,170,220,${0.4 + 0.3 * Math.sin(now * 6)})`;
    for (const [a, b] of m.zones) ctx.strokeRect(a, y0, b - a, y1 - y0);
    ctx.restore();
    return;
  }
  if (!m.on) return;
  const rise = floodAt == null ? 1 : clamp((now - floodAt) / 1.6, 0, 1);
  for (const [a0, b0] of m.zones) {
    const c = (a0 + b0) / 2;
    const half = ((b0 - a0) / 2) * (1 - (1 - rise) ** 3);
    const a = c - half;
    const b = c + half;
    if (b <= a) continue;
    ctx.save();
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(70,58,40,0.55)');
    g.addColorStop(0.5, 'rgba(58,50,36,0.7)');
    g.addColorStop(1, 'rgba(40,34,24,0.6)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(a, y0 + 6);
    for (let x = a; x <= b; x += 24) ctx.lineTo(x, y0 + Math.sin(x * 0.05 + 1.3) * 4);
    ctx.lineTo(b, y0 + 6);
    ctx.lineTo(b + 6, y1 - 6);
    for (let x = b; x >= a; x -= 24) ctx.lineTo(x, y1 + Math.sin(x * 0.04) * 4);
    ctx.lineTo(a - 6, y1 - 6);
    ctx.closePath();
    ctx.fill();
    // Standing water: bright streaks that drift and shimmer.
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(150,190,220,0.22)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 9; i++) {
      const yy = y0 + 8 + ((i * 7.3) % (y1 - y0 - 16));
      const off = ((now * 18 + i * 97) % (b - a + 60)) - 30;
      const x = a + off;
      const len = 26 + (i % 3) * 14;
      if (x < a || x + len > b) continue;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.quadraticCurveTo(x + len / 2, yy - 1.5, x + len, yy);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// Splashes for anyone wading.
export function mudSplash(game, u, x, y, fx, dt = 1 / 60) {
  if (u.moving > 8 && prob(0.18, dt) && inMud(game, u.x)) {
    fx.emit('dust', x, y, 1, { color: 'rgba(90,80,60,0.8)', speed: [10, 40], vy: -40, life: [0.3, 0.6], size: [1.5, 3], g: 300 });
  }
}

// Iron chains between the men of each block, and the block's stamina.
export function drawChains(ctx, game, now, laneY, depth, alpha, x0 = -Infinity, x1 = Infinity) {
  const blocks = game.feat?.blocks;
  if (!blocks) return;
  for (const b of blocks) {
    if (b.broken || b.x < x0 - 200 || b.x > x1 + 200) continue;
    const men = b.ids.map((id) => game.unitMap.get(id)).filter((u) => u && !u.dead);
    if (men.length < 2) continue;
    const pts = men.map((u) => {
      const x = u.px + (u.x - u.px) * alpha;
      const s = depth(u.z);
      return { x, y: laneY(u.z) - u.def.height * 0.42 * s, top: laneY(u.z) - u.def.height * s };
    }).sort((p, q) => p.x - q.x);
    const tired = b.tired;
    const pulse = tired ? 0.6 + 0.4 * Math.sin(now * 8) : 1;
    ctx.save();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = tired ? `rgba(240,160,42,${pulse})` : '#7d8088';
    ctx.beginPath();
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      const sag = Math.min(10, Math.abs(q.x - p.x) * 0.25);
      // Links: little ovals along a hanging curve, batched into one stroke.
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const x = p.x + (q.x - p.x) * t;
        const y = p.y + (q.y - p.y) * t + Math.sin(t * Math.PI) * sag;
        const rot = (k % 2) * 1.2;
        ctx.moveTo(x + Math.cos(rot) * 2.4, y + Math.sin(rot) * 2.4);
        ctx.ellipse(x, y, 2.4, 1.6, rot, 0, TAU);
      }
    }
    ctx.stroke();
    // Stamina, over the middle of the block.
    const cx = (pts[0].x + pts[pts.length - 1].x) / 2;
    const cy = Math.min(...pts.map((p) => p.top)) - 14;
    const w = 54;
    ctx.fillStyle = 'rgba(10,8,6,0.7)';
    ctx.fillRect(cx - w / 2 - 1, cy - 1, w + 2, 6);
    ctx.fillStyle = tired ? '#f0a02a' : b.stamina < 55 ? '#d8c060' : '#a8b0bc';
    ctx.fillRect(cx - w / 2, cy, (w * b.stamina) / 100, 4);
    ctx.restore();
    if (tired) label(ctx, 'EXHAUSTED', cx, cy - 6, `rgba(255,190,80,${pulse})`, 11);
  }
}

// The dark: everything not in the light is lost in it. Drawn over the battlefield, under the
// screen-space weather and grade.
export function drawDarkness(ctx, game, camX, v, top, now, laneY, cache, fortBase) {
  const st = game.feat;
  const dark = st?.dark ?? 0;
  if (dark <= 0.01) return;
  const W = Math.ceil(v.w / 2);
  const H = Math.ceil(v.h / 2);
  let c = cache.dark;
  if (!c || c.width !== W || c.height !== H) {
    c = cache.dark = document.createElement('canvas');
    c.width = W;
    c.height = H;
  }
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, W, H);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, `rgba(4,6,18,${dark * 0.35})`);
  grad.addColorStop(0.6, `rgba(4,6,18,${dark * 0.9})`);
  grad.addColorStop(1, `rgba(2,3,10,${dark})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out';
  const glows = [];
  const hs = holeSprite();
  const hole = (wx, wy, r, a = 1, warm = 0) => {
    const x = (wx - camX) / 2;
    const y = (wy - top) / 2;
    const rr = r / 2;
    if (x < -rr || x > W + rr) return;
    g.globalAlpha = a;
    g.drawImage(hs, x - rr, y - rr * 0.7, rr * 2, rr * 1.4);
    if (warm) glows.push([wx, wy, r * 0.6, warm]);
  };
  const flick = (seed) => 1 + 0.05 * Math.sin(now * 11 + seed) + 0.03 * Math.sin(now * 23 + seed * 2);
  for (const team of Object.values(game.teams)) {
    const f = team.fortress;
    if (f?.alive) hole(game.door(team.id) + team.dir * 30, fortBase - 110, team.id === 'player' ? 420 : 300, team.id === 'player' ? 0.95 : 0.75, 0.25);
  }
  for (const u of game.units) {
    if (u.dead || u.sheltered) continue;
    const y = laneY(u.z) - 30;
    if (u.team === 'player' && !u.bound) hole(u.x, y, (u.def.hero ? 170 : 125) * flick(u.id), 0.85, u.def.hero ? 0.12 : 0.05);
    else if (u.burnT > 0) hole(u.x, y, 160, 0.9, 0.2);
    else if (u.revealT > 0) hole(u.x, y, 110, 0.75 * Math.min(1, u.revealT));
  }
  const ob = game.objective;
  if (ob?.beacons) {
    for (const b of ob.beacons) {
      if (b.lit) hole(b.x, laneY(0) - 30, 400 * flick(b.n * 7), 1, 0.55);
      if (b.flareT > 0) hole(b.x + 120, laneY(0) - 30, 520 * (b.flareT / 4), 1, 0.4 * (b.flareT / 4));
    }
  }
  if (ob?.wells) for (const w of ob.wells) if (w.owner === 'player') hole(w.x, laneY(0) - 20, 200, 0.85);
  g.globalAlpha = 1;
  ctx.drawImage(c, camX, top, v.w, v.h);
  // Firelight: a warm wash where the flames are.
  const ws = warmSprite();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, a] of glows) {
    ctx.globalAlpha = a * 0.35 * dark;
    ctx.drawImage(ws, x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}

// At night an enemy out of the light shows nothing: no health bar, no marker.
export function hiddenInDark(game, u) {
  const st = game.feat;
  if (!st || st.cosmetic || (st.dark ?? 0) < 0.45 || u.team !== 'enemy' || u.revealT > 0 || u.burnT > 0) return false;
  for (const [lx, r] of st.lights) if (Math.abs(u.x - lx) <= r) return false;
  return true;
}

// The city yields: white cloths hang from its walls.
export function drawSurrender(ctx, box, now) {
  for (const [fx, fy] of [[0.3, 0.12], [0.62, 0.2]]) {
    const x = box.x + box.w * fx;
    const y = box.y + box.h * fy;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 40);
    ctx.stroke();
    ctx.fillStyle = '#f4f1e8';
    const w = Math.sin(now * 3 + fx * 9) * 3;
    ctx.beginPath();
    ctx.moveTo(x, y - 40);
    ctx.lineTo(x - 26, y - 36 + w);
    ctx.lineTo(x - 24, y - 20 + w);
    ctx.lineTo(x, y - 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// What burns through the dark: beacon fires and the lanterns your soldiers carry, drawn over the
// night so the flames themselves are never dimmed.
export function drawNightLights(ctx, game, now, laneY, depth, alpha, x0 = -Infinity, x1 = Infinity) {
  const st = game.feat;
  if (!st || (st.dark ?? 0) < 0.3) return;
  const k = Math.min(1, st.dark);
  const ls = lanternSprite();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of game.objective?.beacons ?? []) {
    if (!b.lit || b.x < x0 - 60 || b.x > x1 + 60) continue;
    flame(ctx, b.x, laneY(0) - 2 - 49, 18, now, b.n * 3.1);
  }
  for (const u of game.units) {
    if (u.dead || u.sheltered || u.team !== 'player' || !u.def.combat) continue;
    const x = u.px + (u.x - u.px) * alpha;
    if (x < x0 - 40 || x > x1 + 40) continue;
    const s = depth(u.z);
    const y = laneY(u.z) - u.def.height * 0.55 * s;
    const f = 0.8 + 0.2 * Math.sin(now * 13 + u.id);
    const rad = 9 * s;
    ctx.globalAlpha = 0.9 * f * k;
    ctx.drawImage(ls, x + u.facing * 4 - rad, y - rad, rad * 2, rad * 2);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Phase 7: ridges, trenches, coast, phases

function shiftHex(hex, delta) {
  const s = (hex || '#9c7a4c').replace('#', '');
  const n = parseInt(s.length === 3 ? s.split('').map((c) => c + c).join('') : s, 16);
  const r = clamp(((n >> 16) & 255) + delta, 0, 255);
  const g = clamp(((n >> 8) & 255) + delta, 0, 255);
  const b = clamp((n & 255) + delta, 0, 255);
  return `rgb(${r},${g},${b})`;
}

// High-Ground Ridges: organic layered sandstone/earth terraces matching each map's ground palette.
export function drawRidges(ctx, game, now, laneY, x0 = -Infinity, x1 = Infinity) {
  const ridges = game.feat?.ridges;
  if (!ridges?.length) return;
  const gm = game.map?.ground ?? {};
  const topHex = gm.top ?? '#a86b42';
  const midHex = gm.mid ?? '#7a482c';
  const lowHex = gm.low ?? '#422516';
  const fleckHex = gm.fleck ?? '#e6b892';
  const yTop = laneY(0) - 8;
  const yBot = laneY(1) + 18;
  for (const r of ridges) {
    if (r.b + r.ramp < x0 - 40 || r.a - r.ramp > x1 + 40) continue;
    const lx0 = r.a - r.ramp;
    const rx1 = r.b + r.ramp;
    const h = r.h;
    ctx.save();
    // 1. Soft feathered drop shadow beneath the forward escarpment.
    ctx.fillStyle = 'rgba(12, 8, 5, 0.34)';
    ctx.beginPath();
    ctx.moveTo(lx0 + 8, yBot + 2);
    ctx.bezierCurveTo(lx0 + r.ramp * 0.55, yBot + 3, r.a - r.ramp * 0.25, yBot + 9, r.a, yBot + 9);
    ctx.lineTo(r.b, yBot + 9);
    ctx.bezierCurveTo(r.b + r.ramp * 0.25, yBot + 9, rx1 - r.ramp * 0.55, yBot + 3, rx1 - 8, yBot + 2);
    ctx.lineTo(rx1 - 8, yBot - 6);
    ctx.lineTo(lx0 + 8, yBot - 6);
    ctx.closePath();
    ctx.fill();

    // 2. Elevated plateau surface blended seamlessly into the biome's soil tones.
    const topGrad = ctx.createLinearGradient(0, yTop - h, 0, yBot);
    topGrad.addColorStop(0, shiftHex(topHex, 16));
    topGrad.addColorStop(0.55, topHex);
    topGrad.addColorStop(1, midHex);
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.moveTo(lx0, yTop);
    ctx.bezierCurveTo(lx0 + r.ramp * 0.45, yTop, r.a - r.ramp * 0.45, yTop - h, r.a, yTop - h);
    ctx.lineTo(r.b, yTop - h);
    ctx.bezierCurveTo(r.b + r.ramp * 0.45, yTop - h, rx1 - r.ramp * 0.45, yTop, rx1, yTop);
    ctx.lineTo(rx1, yBot);
    ctx.bezierCurveTo(rx1 - r.ramp * 0.45, yBot, r.b + r.ramp * 0.45, yBot - h, r.b, yBot - h);
    ctx.lineTo(r.a, yBot - h);
    ctx.bezierCurveTo(r.a - r.ramp * 0.45, yBot - h, lx0 + r.ramp * 0.45, yBot, lx0, yBot);
    ctx.closePath();
    ctx.fill();

    // Subtle organic surface dirt speckles & warm sun-wash across the plateau.
    ctx.fillStyle = fleckHex;
    ctx.globalAlpha = 0.14;
    for (let sx = r.a - 10; sx <= r.b + 10; sx += 28) {
      const oy = ((sx * 37) % 26) + 8;
      ctx.beginPath();
      ctx.ellipse(sx, yTop - h + oy, 9 + (sx % 7), 2.2, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Forward rocky escarpment face (warm dark rock lip showing clear elevation).
    const cliffGrad = ctx.createLinearGradient(0, yBot - h, 0, yBot + 4);
    cliffGrad.addColorStop(0, shiftHex(midHex, -6));
    cliffGrad.addColorStop(0.5, lowHex);
    cliffGrad.addColorStop(1, shiftHex(lowHex, -18));
    ctx.fillStyle = cliffGrad;
    ctx.beginPath();
    ctx.moveTo(lx0 + 2, yBot);
    ctx.bezierCurveTo(lx0 + r.ramp * 0.45, yBot, r.a - r.ramp * 0.45, yBot - h, r.a, yBot - h);
    ctx.lineTo(r.b, yBot - h);
    ctx.bezierCurveTo(r.b + r.ramp * 0.45, yBot - h, rx1 - r.ramp * 0.45, yBot, rx1 - 2, yBot);
    ctx.lineTo(rx1 - 2, yBot + 2);
    ctx.lineTo(lx0 + 2, yBot + 2);
    ctx.closePath();
    ctx.fill();

    // 4. Sunlit crest edge highlight & hand-inked rock strata lines along cliff wall.
    ctx.strokeStyle = fleckHex;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx0 + 10, yTop - 1);
    ctx.bezierCurveTo(lx0 + r.ramp * 0.45, yTop - 1, r.a - r.ramp * 0.45, yTop - h + 1, r.a, yTop - h + 1);
    ctx.lineTo(r.b, yTop - h + 1);
    ctx.bezierCurveTo(r.b + r.ramp * 0.45, yTop - h + 1, rx1 - r.ramp * 0.45, yTop - 1, rx1 - 10, yTop - 1);
    ctx.stroke();

    ctx.strokeStyle = INK;
    ctx.globalAlpha = 0.56;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(lx0 + 6, yBot);
    ctx.bezierCurveTo(lx0 + r.ramp * 0.45, yBot, r.a - r.ramp * 0.45, yBot - h, r.a, yBot - h);
    ctx.lineTo(r.b, yBot - h);
    ctx.bezierCurveTo(r.b + r.ramp * 0.45, yBot - h, rx1 - r.ramp * 0.45, yBot, rx1 - 6, yBot);
    ctx.stroke();

    // Horizontal + jagged sandstone strata cracks across cliff wall.
    ctx.lineWidth = 1.15;
    ctx.globalAlpha = 0.36;
    for (let sx = r.a + 14; sx < r.b - 12; sx += 30) {
      const sh = h * (0.42 + ((sx * 17) % 10) * 0.045);
      ctx.beginPath();
      ctx.moveTo(sx, yBot - h + 2);
      ctx.lineTo(sx - 5, yBot - h + sh);
      ctx.lineTo(sx + 3, yBot);
      ctx.stroke();
    }
    ctx.strokeStyle = fleckHex;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.moveTo(r.a + 10, yBot - h * 0.52);
    ctx.lineTo(r.b - 10, yBot - h * 0.52);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 5. Carved stone cairns marking the High Ground edges; label offset left so it clears center mines.
    for (const cx of [r.a + 16, r.b - 16]) {
      const cy = yTop - h + 3;
      ctx.fillStyle = shiftHex(midHex, -10);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy);
      ctx.lineTo(cx - 5, cy - 12);
      ctx.lineTo(cx + 2, cy - 14);
      ctx.lineTo(cx + 8, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    const minMineDist = (x) => Math.min(Infinity, ...(game.mines ?? []).map((m) => Math.abs(m.x - x)));
    const lxLeft = r.a + 52;
    const lxRight = r.b - 56;
    const lx = minMineDist(lxRight) > minMineDist(lxLeft) + 20 ? lxRight : lxLeft;
    label(ctx, 'High Ground', lx, yTop - h - 10, 'rgba(246, 224, 174, 0.9)', 10);
    ctx.restore();
  }
}

// Destructible Earthworks & Timber Palisades.
export function drawTrenches(ctx, game, now, laneY, teamColors, x0 = -Infinity, x1 = Infinity) {
  const trenches = game.feat?.trenches;
  if (!trenches?.length) return;
  for (const tr of trenches) {
    if (tr.x + tr.hw < x0 - 60 || tr.x - tr.hw > x1 + 60) continue;
    const rh = ridgeAt(game, tr.x).h;
    const y0 = laneY(0) - 8 - rh;
    const y1 = laneY(1) + 12 - rh;
    const frac = clamp(tr.hp / tr.maxHp, 0, 1);
    const col = tr.team === 'enemy' ? teamColors(game, 'enemy').accent : tr.team === 'player' ? teamColors(game, 'player').accent : '#d8b46a';
    const dir = tr.team === 'enemy' ? -1 : tr.team === 'player' ? 1 : 0;
    const hitFlash = game.time - (tr.hitT ?? -9) < 0.14;
    ctx.save();

    // Excavated earth ditch running across the lane.
    ctx.fillStyle = 'rgba(26, 18, 12, 0.65)';
    ctx.beginPath();
    ctx.ellipse(tr.x + dir * 10, (y0 + y1) / 2, tr.hw * 0.72, (y1 - y0) * 0.52, 0, 0, TAU);
    ctx.fill();

    // Earthen berm mound behind the ditch.
    ctx.fillStyle = hitFlash ? '#9c7852' : '#5b452f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tr.x - tr.hw * 0.85, y1);
    ctx.quadraticCurveTo(tr.x - tr.hw * 0.5, (y0 + y1) / 2, tr.x - tr.hw * 0.7, y0);
    ctx.lineTo(tr.x + tr.hw * 0.7, y0);
    ctx.quadraticCurveTo(tr.x + tr.hw * 0.5, (y0 + y1) / 2, tr.x + tr.hw * 0.85, y1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (tr.intact) {
      // Rows of sharpened timber palisade stakes + iron cross-beam.
      const rows = 9;
      for (let i = 0; i < rows; i++) {
        const t = i / (rows - 1);
        const sy = y0 + 4 + t * (y1 - y0 - 8);
        const broken = frac < 0.45 && (i === 3 || i === 5);
        const lean = dir === 0 ? (i % 2 === 0 ? -1 : 1) : dir;
        const h = broken ? 14 : (28 + (i % 3) * 4);
        const sx = tr.x + (i % 2 ? 3 : -3);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + lean * 13, sy - h);
        ctx.stroke();
        ctx.strokeStyle = hitFlash ? '#c99b66' : '#7a5230';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + lean * 13, sy - h);
        ctx.stroke();
        // Pale sharpened wood point.
        ctx.strokeStyle = '#d8be92';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(sx + lean * 10, sy - h + 5);
        ctx.lineTo(sx + lean * 14, sy - h - 2);
        ctx.stroke();
      }
      // Iron-bound cross-beam tying the palisade together.
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(tr.x + dir * 4, y0 - 10);
      ctx.lineTo(tr.x + dir * 4, y1 - 12);
      ctx.stroke();
      ctx.strokeStyle = '#5a3c22';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // Pennant banner on the earthwork.
      pennant(ctx, tr.x - dir * 6, y0 - 2, col, now, 48);
      // Fortification health bar.
      const bw = 54;
      const by = y0 - 62;
      ctx.fillStyle = 'rgba(10,8,6,0.78)';
      ctx.fillRect(tr.x - bw / 2 - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = frac > 0.5 ? '#d8a64c' : frac > 0.25 ? '#e67d38' : '#e04632';
      ctx.fillRect(tr.x - bw / 2, by, bw * frac, 4);
      label(ctx, tr.label ?? 'Earthworks', tr.x, by - 5, '#f0d8a8', 10);
    } else {
      // Breached earthwork: broken timber stubs on top & bottom edges, clear trampled lane in center.
      ctx.strokeStyle = '#5c3c22';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const sy of [y0 + 3, y0 + 11, y1 - 10, y1 - 2]) {
        ctx.beginPath();
        ctx.moveTo(tr.x - 5, sy);
        ctx.lineTo(tr.x + 8, sy - 7);
        ctx.stroke();
      }
      label(ctx, 'Breached', tr.x, y0 - 16, 'rgba(180, 224, 172, 0.72)', 10);
    }
    ctx.restore();
  }
}

// Offshore Byzantine Dromon Fire-Ships on the distant horizon.
export function drawCoastHorizon(ctx, game, now, horizonY, camX, vw) {
  const c = game.feat?.coast;
  if (!c) return;
  ctx.save();
  // Softly feathered specular water glints along the river/shore horizon.
  const wy = horizonY - 22;
  const wg = ctx.createLinearGradient(0, wy - 12, 0, wy + 18);
  wg.addColorStop(0, 'rgba(32, 74, 108, 0)');
  wg.addColorStop(0.45, 'rgba(32, 74, 108, 0.32)');
  wg.addColorStop(1, 'rgba(26, 52, 74, 0)');
  ctx.fillStyle = wg;
  ctx.fillRect(camX - 40, wy - 12, vw + 80, 30);
  ctx.strokeStyle = 'rgba(218, 236, 250, 0.25)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 16; i++) {
    const gx = camX + ((i * 137 + now * 16) % (vw + 120)) - 60;
    const gy = wy + 1 + (i % 3) * 3.5;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 14 + (i % 2) * 9, gy);
    ctx.stroke();
  }
  // Draw offshore fire-ships floating cleanly on the water line.
  c.ships.forEach((sx0, i) => {
    const drift = c.silenced ? (now * 14) : Math.sin(now * 0.45 + i * 2.1) * 32;
    const sx = sx0 + drift;
    if (sx < camX - 120 || sx > camX + vw + 120) return;
    const bob = Math.sin(now * 2.2 + i * 1.7) * 1.5;
    const sy = wy + 2 + bob;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(0.86, 0.86);
    if (c.silenced) ctx.globalAlpha = 0.55;
    // Hull.
    ctx.fillStyle = '#33221a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-42, -2);
    ctx.quadraticCurveTo(-24, 9, 26, 8);
    ctx.lineTo(44, -4);
    ctx.lineTo(36, -6);
    ctx.lineTo(-34, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Animated oar bank.
    ctx.strokeStyle = '#5a402c';
    ctx.lineWidth = 1.3;
    const oar = Math.sin(now * 3.5 + i) * 3;
    for (let o = -22; o <= 20; o += 7) {
      ctx.beginPath();
      ctx.moveTo(o, 2);
      ctx.lineTo(o - 3 + oar, 11);
      ctx.stroke();
    }
    // Mast & billowing triangular lateen sail.
    ctx.strokeStyle = '#241812';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, -44);
    ctx.stroke();
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.moveTo(-2, -41);
    ctx.quadraticCurveTo(22, -32, 30, -11);
    ctx.quadraticCurveTo(6, -15, -24, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Imperial crimson stripe on sail.
    ctx.strokeStyle = '#b42b2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-11, -24);
    ctx.quadraticCurveTo(8, -23, 21, -18);
    ctx.stroke();
    // Bronze Greek-Fire siphon glow when preparing volley!
    if (c.warning && !c.silenced) {
      const pulse = 0.65 + 0.35 * Math.sin(now * 14);
      ctx.fillStyle = `rgba(255, 160, 48, ${pulse})`;
      ctx.beginPath();
      ctx.arc(-40, -6, 6 + pulse * 3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  });
  ctx.restore();
}

// Coastal Signal Towers & Telegraphed Greek Fire impact zone.
export function drawCoastField(ctx, game, now, laneY, teamColors, fx, dt, x0 = -Infinity, x1 = Infinity) {
  const c = game.feat?.coast;
  if (!c) return;
  const top = laneY(0) - 2;
  const mine = teamColors(game, 'player').accent;
  const theirs = teamColors(game, 'enemy').accent;
  for (const tw of c.towers) {
    if (tw.x < x0 - 120 || tw.x > x1 + 120) continue;
    const rh = ridgeAt(game, tw.x).h;
    const y = top - rh;
    const owned = tw.owner === 'player';
    ctx.save();
    // Stone signal watch-tower silhouette.
    ctx.fillStyle = '#5e554a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tw.x - 16, y + 2);
    ctx.lineTo(tw.x - 11, y - 54);
    ctx.lineTo(tw.x + 11, y - 54);
    ctx.lineTo(tw.x + 16, y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Battlement crown.
    ctx.fillStyle = '#474038';
    ctx.fillRect(tw.x - 14, y - 61, 28, 7);
    ctx.strokeRect(tw.x - 14, y - 61, 28, 7);
    // Signal brazier flame on top (amber-red when enemy guides ships, cool azure/extinguished when captured).
    if (!owned) {
      flame(ctx, tw.x, y - 61, 14, now, tw.id * 4.3);
      if (prob(0.25, dt)) fx.emit('flame', tw.x + (Math.random() - 0.5) * 8, y - 70, 1, { additive: true, color: 'rgba(255,150,45,0.8)', speed: [6, 22], vy: -50, life: [0.3, 0.7], size: [1.3, 2.4] });
    } else {
      pennant(ctx, tw.x, y - 61, mine, now, 32);
    }
    // Capture ring.
    if (!owned && tw.t > 0.02) {
      progressRing(ctx, tw.x, y - 82, 11, tw.t / c.take, GOLD);
    }
    label(ctx, owned ? `${tw.name} · Silenced` : tw.name, tw.x, y - (owned ? 98 : 86), owned ? '#b8f0d8' : '#ffb88c', 11);
    ctx.restore();
  }
  // Telegraphed Greek Fire barrage zone!
  const w = c.warning;
  if (w && w.x + w.r >= x0 - 40 && w.x - w.r <= x1 + 40) {
    const left = Math.max(0, w.at - game.time);
    const prog = clamp(1 - left / (w.dur || 5), 0, 1);
    const pulse = 0.55 + 0.45 * Math.sin(now * 12);
    const rh = ridgeAt(game, w.x).h;
    const cy = laneY(0.5) - rh;
    ctx.save();
    ctx.fillStyle = `rgba(230, 74, 24, ${0.14 + 0.16 * prog * pulse})`;
    ctx.beginPath();
    ctx.ellipse(w.x, cy, w.r, 22, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 146, 52, ${0.55 + 0.4 * pulse})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([8, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Expanding inner impact timing ring.
    ctx.strokeStyle = 'rgba(255, 220, 110, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(w.x, cy, w.r * prog, 22 * prog, 0, 0, TAU);
    ctx.stroke();
    // Incoming burning fire-pot arc in the final 1.2s!
    if (left < 1.25) {
      const f = clamp(1 - left / 1.25, 0, 1);
      for (const off of [-36, 0, 36]) {
        const px = w.x + off - (1 - f) * 90;
        const py = cy - Math.sin((1 - f) * Math.PI * 0.5) * 260 - (1 - f) * 80;
        ctx.fillStyle = '#ff9830';
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, TAU);
        ctx.fill();
        if (prob(0.45, dt)) fx.emit('flame', px, py, 1, { additive: true, color: 'rgba(255,170,60,0.85)', speed: [8, 30], vy: -20, life: [0.2, 0.4], size: [1.5, 3] });
      }
    }
    label(ctx, `Greek Fire! ${Math.ceil(left)}s`, w.x, laneY(0) - rh - 34, '#ffca7a', 13);
    ctx.restore();
  }
}

// Multi-Day Battle Phase screen-space indicator ribbon (clean parchment pill beneath the citadel bar).
export function drawPhaseRibbon(ctx, game, v, now) {
  const ph = game.feat?.phases;
  if (!ph) return;
  const text = `${ph.name}  ·  ${ph.idx + 1}/${ph.list.length}`;
  ctx.save();
  ctx.font = '700 11px Cinzel, serif';
  const tw = ctx.measureText(text).width + 24;
  const bx = 18;
  const by = 48;
  const glow = ph.transT > 0 ? clamp(ph.transT / 3.5, 0, 1) : 0;
  ctx.fillStyle = 'rgba(18, 14, 12, 0.84)';
  ctx.strokeStyle = glow > 0 ? `rgba(255, 220, 125, ${0.7 + 0.3 * glow})` : 'rgba(240, 193, 75, 0.6)';
  ctx.lineWidth = glow > 0 ? 1.8 : 1.2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(bx, by, tw, 24, 12);
  else ctx.rect(bx, by, tw, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f6df9e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + tw / 2, by + 12.5);
  ctx.restore();
}
