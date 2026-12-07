// Drawings for the later campaign battles: beacons, wells, road posts, mud, chained blocks and
// the dark (sim/features.mjs and the newer objectives in sim/objectives.mjs).
import { INK } from './rig.mjs';
import { drawProp } from './props.mjs';
import { inMud } from '../sim/features.mjs';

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
