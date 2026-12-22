// The unseen ones, and the man who calls them: the kahin (a soothsayer of the lava fields) with the
// djinn bound to his lamp, the Ghul of the old desert tales (a hyena's head, a donkey's hooves) and
// the Ifrit, a giant of smoke and burnt rock with fire under its skin.
//
// Facing right, y down, origin at the feet, like every rig. J is the solved skeleton and p the pose
// (see rig.mjs). Fire here is painted in flat tones, not added light, so it stays orange over a
// bright desert sky.
import { light, figure, arm, brute, bruteArm, shade, lit, stroke, blob, OUTLINE } from './dress.mjs';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const BONE = '#e8dcbc';
const BRASS = '#cf9a3c';
const FIRE = { ink: '#40110a', deep: '#93260f', mid: '#d9501c', hot: '#ff9a34', core: '#ffe08c' };

const poly = (ctx, pts) => {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
};
// A closed curve that rounds every corner.
const soft = (ctx, pts) => {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  ctx.beginPath();
  ctx.moveTo(...mid(pts[n - 1], pts[0]));
  for (let i = 0; i < n; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], ...mid(pts[i], pts[(i + 1) % n]));
  ctx.closePath();
};
const fill = (ctx, c) => {
  ctx.fillStyle = c;
  ctx.fill();
};
const ink = (ctx, w = 1.3, c = OUTLINE) => {
  ctx.lineWidth = w;
  ctx.strokeStyle = c;
  ctx.stroke();
};
const line = (ctx, pts, w, c) => stroke(ctx, pts.map(([x, y]) => ({ x, y })), w, c);
const arc = (ctx, a, c, b, w, color) => {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
  ink(ctx, w, color);
};
const inHead = (ctx, J, fn) => {
  ctx.save();
  ctx.translate(J.head.x, J.head.y);
  ctx.rotate(J.headA ?? J.lean);
  fn();
  ctx.restore();
};
// A shape of changing width along a curve: a horn, a tail of smoke. at(t) gives the middle.
const ribbon = (ctx, at, width, n = 10) => {
  const a = [];
  const b = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y] = at(t);
    const [x2, y2] = at(Math.min(1, t + 0.02));
    const [x1, y1] = at(Math.max(0, t - 0.02));
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const w = width(t);
    a.push([x - ((y2 - y1) / d) * w, y + ((x2 - x1) / d) * w]);
    b.push([x + ((y2 - y1) / d) * w, y - ((x2 - x1) / d) * w]);
  }
  poly(ctx, [...a, ...b.reverse()]);
};
const bez = (a, b, c, d) => (t) => {
  const u = 1 - t;
  const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1]];
};
function horn(ctx, curve, w, color, tip = null, edge = 1.2) {
  const wide = (t) => w * (1 - t) ** 0.75 + 0.15;
  ribbon(ctx, curve, wide);
  fill(ctx, color);
  ink(ctx, edge);
  if (!light.fine) return;
  // Growth rings, and a light down the outer side.
  for (let t = 0.1; t < 0.7; t += 0.13) {
    const [x, y] = curve(t);
    const [x2, y2] = curve(t + 0.03);
    const d = Math.hypot(x2 - x, y2 - y) || 1;
    const r = wide(t) * 0.85;
    line(ctx, [[x - ((y2 - y) / d) * r, y + ((x2 - x) / d) * r], [x + ((y2 - y) / d) * r, y - ((x2 - x) / d) * r]], 0.55, shade(color, 0.5));
  }
  if (tip) {
    ctx.beginPath();
    for (let t = 0.62; t <= 1; t += 0.095) ctx[t === 0.62 ? 'moveTo' : 'lineTo'](...curve(t));
    ink(ctx, w * 0.42, tip);
  }
}

// ---------------------------------------------------------------- fire
function tongue(ctx, x, y, h, w, bend) {
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 1.3 + bend * 0.2, y - h * 0.5, x + bend, y - h);
  ctx.quadraticCurveTo(x + w * 1.1 + bend * 0.35, y - h * 0.38, x + w, y);
  ctx.quadraticCurveTo(x, y + w * 0.9, x - w, y);
}
// Flames that lick up from several places at once. Each: [x, y, height, half width, which way it leans].
function blaze(ctx, spots, now, seed, k = 1) {
  const layers = light.fine ? [[FIRE.deep, 1.16, 1.3], [FIRE.mid, 1, 1], [FIRE.hot, 0.7, 0.68], [FIRE.core, 0.4, 0.38]] : [[FIRE.mid, 1.05, 1.1], [FIRE.hot, 0.66, 0.66]];
  for (const [color, kh, kw] of layers) {
    ctx.beginPath();
    for (const [i, [x, y, h, w, bend]] of spots.entries()) {
      const f = 1 + Math.sin(now * 9 + seed * 5 + i * 1.9) * 0.16;
      tongue(ctx, x, y, h * kh * f * k, w * kw, (bend + Math.sin(now * 7 + i * 1.3 + seed * 3) * 1.2) * kh);
    }
    fill(ctx, color);
  }
}
function halo(ctx, x, y, r, a = 0.5) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,150,60,${a})`);
  g.addColorStop(0.45, `rgba(240,90,30,${a * 0.4})`);
  g.addColorStop(1, 'rgba(200,50,10,0)');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  fill(ctx, g);
  ctx.restore();
}

// ---------------------------------------------------------------- the djinn of the lamp
// It pours out of the spout and hangs over it. call 0..1: it swells as its master calls; reach 0..1:
// it lunges at whoever he points to. Returns where its leading hand is.
function familiar(ctx, sp, { now, seed, glow, call, reach }) {
  const k = 1 + call * 0.16 + reach * 0.1;
  const sway = Math.sin(now * 1.7 + seed * 9) * 1.2;
  const C = [sp[0] + 1 + sway + reach * 13, sp[1] - 16.5 * k + reach * 5];
  const a = reach * 0.45 + sway * 0.03;
  const at = (x, y) => [C[0] + (x * Math.cos(a) - y * Math.sin(a)) * k, C[1] + (x * Math.sin(a) + y * Math.cos(a)) * k];
  halo(ctx, C[0], C[1], 14 + glow * 5, 0.3 + call * 0.16);
  const waist = at(-0.4, 7);
  const curl = Math.sin(now * 2.3 + seed * 5) * 0.4;
  ribbon(ctx, (t) => [lerp(sp[0], waist[0], t) + Math.sin(t * 5.2 + curl) * 4.6 * (1 - t) * Math.min(1, t * 4), lerp(sp[1], waist[1], t)], (t) => lerp(0.8, 3.3 * k, t ** 1.2), 12);
  const g = ctx.createLinearGradient(0, sp[1], 0, waist[1]);
  g.addColorStop(0, FIRE.hot);
  g.addColorStop(0.35, FIRE.mid);
  g.addColorStop(1, FIRE.deep);
  fill(ctx, g);
  ink(ctx, 0.9, FIRE.ink);
  ctx.save();
  ctx.translate(C[0], C[1]);
  ctx.rotate(a);
  ctx.scale(k, k);
  // Its hands: at rest, held low and clawed; both up when called; both thrust out as it strikes.
  const pose = (rest, up, out) => rest.map((v, i) => lerp(lerp(v, up[i], call), out[i], reach));
  const limb = (S, E, H, c) => {
    line(ctx, [S, E, H], 4, FIRE.ink);
    line(ctx, [S, E, H], 2.6, c);
    blob(ctx, H[0], H[1], 1.7, c);
    const d = Math.atan2(H[1] - E[1], H[0] - E[0]);
    for (const q of [-0.55, 0, 0.55]) line(ctx, [H, [H[0] + Math.cos(d + q) * 3.6, H[1] + Math.sin(d + q) * 3.6]], 0.9, FIRE.core);
    line(ctx, [[lerp(E[0], H[0], 0.62), lerp(E[1], H[1], 0.62)], [lerp(E[0], H[0], 0.8), lerp(E[1], H[1], 0.8)]], 3.4, BRASS);
  };
  const farH = pose([12, -2], [10.5, -13], [18, -2]);
  limb([4.6, -2.6], pose([8.6, 2.4], [10, -5], [11, -1.4]), farH, FIRE.deep);
  soft(ctx, [[-7.4, -5], [0, -6.4], [7.2, -5], [6.2, 0.6], [3, 4.4], [3.4, 8.4], [-3.4, 8.4], [-3, 4.4], [-6.4, 0.6]]);
  fill(ctx, FIRE.mid);
  ink(ctx, 1.1, FIRE.ink);
  if (light.fine) {
    soft(ctx, [[-6, -4], [-3, -4.6], [-3.4, 1], [-1.6, 6.8], [-3, 7], [-5.4, 0.6]]);
    fill(ctx, FIRE.deep);
    arc(ctx, [-3.6, -0.4], [-0.4, 1.6], [0.6, -1], 0.8, FIRE.deep);
    arc(ctx, [0.6, -1], [3, 1.4], [5, -0.8], 0.8, FIRE.deep);
    line(ctx, [[0.7, 0.8], [0.6, 5.4]], 0.7, FIRE.deep);
    arc(ctx, [4.9, -4], [6, -0.8], [3, 3.4], 1, FIRE.hot);
  }
  // The brass collar that binds it.
  arc(ctx, [-3.4, -5.4], [0.4, -2.6], [4, -5.4], 2.8, OUTLINE);
  arc(ctx, [-3.4, -5.4], [0.4, -2.6], [4, -5.4], 1.7, BRASS);
  limb([-5, -2.6], pose([-7.4, 2.8], [-9, -5], [4, 1.6]), pose([-1.6, 6.4], [-8.4, -13], [14, 3]), FIRE.mid);
  // Head: hair of flame, two horns, long ears, slanted eyes.
  ctx.translate(1, -9.6);
  ctx.rotate(-a * 0.6);
  blaze(ctx, [[-2.8, -0.6, 6, 1.7, -4.6], [-1, -2.6, 7.6, 1.8, -3.6], [1.2, -3, 6, 1.5, -2]], now, seed, 1 + call * 0.2);
  horn(ctx, bez([1.8, -2.6], [2, -6.4], [5.4, -6.6], [5.2, -9.4]), 1.1, '#5a2a1c', null, 0.8);
  horn(ctx, bez([-0.6, -2.8], [-1, -7], [2, -7.8], [1.4, -10.8]), 1.2, '#6d3422', null, 0.8);
  poly(ctx, [[-2, -1.2], [-6.4, -2.6], [-2.4, 1]]);
  fill(ctx, FIRE.mid);
  ink(ctx, 0.8, FIRE.ink);
  soft(ctx, [[-3.2, -2.2], [0, -4.2], [3.6, -3], [4.6, 0.2], [3.4, 2.4], [2.2, 5.2], [0, 3.6], [-2.8, 1.6]]);
  fill(ctx, FIRE.hot);
  ink(ctx, 0.9, FIRE.ink);
  poly(ctx, [[0.2, -1.4], [2, -0.6], [0.6, 0]]);
  fill(ctx, '#fffbe0');
  poly(ctx, [[2.7, -0.7], [4.3, -1.3], [3.8, 0]]);
  fill(ctx, '#fffbe0');
  arc(ctx, [0.8, 1.8], [2.2, 3], [3.6, 1.4], 0.9, FIRE.ink);
  ctx.restore();
  if (light.fine) {
    for (let i = 0; i < 4; i++) {
      const t = (now * 0.7 + seed + i * 0.27) % 1;
      blob(ctx, C[0] - 6 + i * 4.4 + Math.sin(now * 3 + i) * 2, C[1] + 8 - t * 26, 0.9 * (1 - t), i % 2 ? FIRE.hot : FIRE.core);
    }
  }
  return at(...farH);
}

// ---------------------------------------------------------------- the kahin
const ROBE = '#241b30';
const MANTLE = '#43305a';
const LINING = '#8c3420';

// A wide sleeve: it hangs open from the wrist, whichever way the arm is held.
function sleeve(ctx, S, E, H, color, trim) {
  const d = Math.hypot(H.x - E.x, H.y - E.y) || 1;
  const u = [(H.x - E.x) / d, (H.y - E.y) / d];
  const n = u[0] >= 0 ? [u[1], -u[0]] : [-u[1], u[0]];
  const c = [lerp(E.x, H.x, 0.8), lerp(E.y, H.y, 0.8)];
  const top = [c[0] + n[0] * 2.7, c[1] + n[1] * 2.7];
  const low = [c[0] - u[0] * 1.6 - n[0] * 2.4, c[1] - u[1] * 1.6 - n[1] * 2.4 + 6];
  ctx.beginPath();
  ctx.moveTo(S.x + 0.6, S.y - 3.6);
  ctx.quadraticCurveTo(E.x + n[0] * 4.4, E.y + n[1] * 4.4, top[0], top[1]);
  ctx.lineTo(low[0], low[1]);
  ctx.quadraticCurveTo(E.x - n[0] * 3.6 - 1, E.y - n[1] * 3.6 + 4, S.x - 3.4, S.y + 5);
  ctx.quadraticCurveTo(S.x - 4.6, S.y - 1, S.x + 0.6, S.y - 3.6);
  ctx.closePath();
  fill(ctx, color);
  ink(ctx, 1.3);
  line(ctx, [top, low], 2.2, trim);
  if (light.fine) {
    line(ctx, [[S.x - 1.6, S.y + 2.6], [E.x - n[0], E.y - n[1] + 2.4], [low[0] - u[0] * 3, low[1] - u[1] * 3 - 1]], 0.8, shade(color, 0.4));
    line(ctx, [[S.x + 1.4, S.y - 1.8], [E.x + n[0] * 2, E.y + n[1] * 2]], 0.8, lit(color, 0.2));
  }
}

export function drawKahin(ctx, J, p, col, kit, { now, seed, speed, walk }) {
  const call = p.call ?? 0;
  const reach = p.reach ?? 0;
  const go = clamp(speed / 40, 0, 1);
  const sway = Math.sin(now * 2.6 + seed * 3) * 0.9 + Math.sin(walk * 2) * 1.8 * go + call * 1.6;
  const n = J.neck;
  const h = J.hip;
  const cs = Math.cos(J.lean);
  const sn = Math.sin(J.lean);
  // From the neck: s forward, d down, leaning with him.
  const q = (s, d) => [n.x + s * cs - d * sn, n.y + s * sn + d * cs];
  const fx = (J.fN.x + J.fF.x) / 2;
  const fy = Math.max(J.fN.y, J.fF.y) - 2.6;

  // The mantle's back, blown out behind him.
  soft(ctx, [q(1, 0), q(-6, 2), [h.x - 11 - sway, h.y - 4], [fx - 17 - sway * 2, fy - 9], [fx - 12 - sway * 1.4, fy - 5], [h.x - 2, h.y + 4]]);
  fill(ctx, shade(MANTLE, 0.42));
  ink(ctx, 1.3);
  // Divining arrows in a quiver at his back: kahins cast lots with them.
  ctx.save();
  ctx.translate(h.x - 6.4, h.y - 1);
  ctx.rotate(-0.42 + J.lean);
  for (const [i, x] of [-1.6, 0.2, 1.8].entries()) {
    line(ctx, [[x, 2], [x + (i - 1) * 0.8, -12 - i]], 1.1, '#b08a54');
    poly(ctx, [[x + (i - 1) * 0.8 - 1.5, -9 - i], [x + (i - 1) * 0.8, -13.4 - i], [x + (i - 1) * 0.8 + 1.5, -9 - i]]);
    fill(ctx, i === 1 ? col.accent : BONE);
    ink(ctx, 0.6);
  }
  poly(ctx, [[-3, -4], [3, -4], [2.2, 7], [-2.2, 7]]);
  fill(ctx, '#6b4526');
  ink(ctx, 1.1);
  line(ctx, [[-3, -2.6], [3, -2.6]], 1.2, BRASS);
  ctx.restore();

  figure(ctx, J, kit);
  sleeve(ctx, { x: J.sh.x + 2, y: J.sh.y }, J.eF, J.hF, shade(MANTLE, 0.4), shade(col.accent, 0.35));

  // The robe: open down the front over a rust-red lining, stars of brass along the edge.
  const front = fx + 10 + sway * 0.7;
  const back = fx - 11.5 - sway;
  ctx.beginPath();
  ctx.moveTo(...q(-4, 1));
  ctx.quadraticCurveTo(h.x - 7.4, h.y - 2, back, fy);
  ctx.quadraticCurveTo(fx - 4, fy + 3.4, fx + 1, fy + 1.4);
  ctx.quadraticCurveTo(fx + 5, fy + 2.8, front, fy);
  ctx.quadraticCurveTo(h.x + 7, h.y - 3, ...q(4, 1));
  ctx.closePath();
  fill(ctx, ROBE);
  ink(ctx, 1.4);
  poly(ctx, [q(1, 3), q(4, 4), [h.x + 5.4, h.y], [front - 1.4, fy - 0.4], [fx + 3.4 + sway * 0.4, fy + 0.8], [h.x + 1.6, h.y]]);
  fill(ctx, LINING);
  if (light.fine) {
    line(ctx, [[h.x + 3.6, h.y + 2], [fx + 6 + sway * 0.5, fy - 2]], 0.9, shade(LINING, 0.4));
    line(ctx, [[h.x - 4, h.y + 3], [back + 5, fy - 2]], 0.9, shade(ROBE, 0.45));
    line(ctx, [[h.x - 1.4, h.y + 4], [fx - 2, fy - 1]], 0.9, shade(ROBE, 0.45));
    line(ctx, [[h.x - 5.4, h.y + 1], [back + 2.4, fy - 4]], 0.9, lit(ROBE, 0.2));
    for (let i = 0; i < 4; i++) {
      const t = 0.14 + i * 0.25;
      const [x, y] = [lerp(h.x + 0.4, fx + 1.6 + sway * 0.4, t), lerp(h.y, fy, t)];
      poly(ctx, [[x - 1.3, y], [x, y - 1.7], [x + 1.3, y], [x, y + 1.7]]);
      fill(ctx, BRASS);
    }
  }
  ctx.beginPath();
  ctx.moveTo(back + 0.4, fy - 0.6);
  ctx.quadraticCurveTo(fx - 4, fy + 2.8, fx + 1, fy + 0.8);
  ctx.quadraticCurveTo(fx + 5, fy + 2.2, front - 0.4, fy - 0.6);
  ink(ctx, 2.3, col.accent);

  // The staff stands on the ground in his far hand; the lamp swings from its crook.
  const g = Math.max(J.fN.y, J.fF.y);
  const lean = p.staff ?? 0.06;
  const foot = [J.hF.x - Math.tan(lean) * (g - J.hF.y), g - Math.max(0, Math.sin(walk)) * 2.4 * go];
  const top = [J.hF.x + Math.sin(lean) * 15, J.hF.y - Math.cos(lean) * 15];
  line(ctx, [foot, top], 4, OUTLINE);
  line(ctx, [foot, top], 2.3, '#6a4526');
  const crook = bez(top, [top[0] + 0.6, top[1] - 7], [top[0] + 7.4, top[1] - 7.4], [top[0] + 7, top[1] - 1.4]);
  ribbon(ctx, crook, (t) => lerp(2, 1, t));
  fill(ctx, OUTLINE);
  ribbon(ctx, crook, (t) => lerp(1.2, 0.5, t));
  fill(ctx, '#7d5430');
  if (light.fine) {
    line(ctx, [[foot[0] + 0.5, foot[1] - 4], [top[0] + 0.5, top[1]]], 0.7, '#a87a46');
    for (const [i, c] of [col.accent, '#c9b892'].entries()) arc(ctx, [top[0], top[1] + 1 + i], [top[0] - 3 - i, top[1] + 3], [top[0] - 4.4 - i * 1.4 - sway * 0.7, top[1] + 8 + i * 2], 1.5, c);
  }
  const hook = crook(1);
  const sw = Math.sin(now * 2.6 + seed * 7) * 0.14 + reach * 0.35;
  const L = [hook[0] + Math.sin(sw) * 6.5, hook[1] + Math.cos(sw) * 6.5];
  line(ctx, [hook, L], 1, BRASS);
  // The lamp: a round belly, a lid, a long spout with the djinn pouring from it.
  ctx.save();
  ctx.translate(L[0], L[1]);
  ctx.rotate(-sw * 0.6);
  arc(ctx, [-3.4, 1.2], [-8, 0], [-4, 4], 1.6, OUTLINE);
  arc(ctx, [-3.4, 1.2], [-8, 0], [-4, 4], 0.8, BRASS);
  ctx.beginPath();
  ctx.moveTo(-4.4, 1.6);
  ctx.quadraticCurveTo(-4.4, 6, 0.6, 6);
  ctx.quadraticCurveTo(4.8, 6, 8.4, 0.6);
  ctx.lineTo(7.4, 0);
  ctx.quadraticCurveTo(4.6, 2, 3, 1.2);
  ctx.quadraticCurveTo(-0.6, -1.8, -4.4, 1.6);
  ctx.closePath();
  fill(ctx, BRASS);
  ink(ctx, 1.1);
  if (light.fine) arc(ctx, [-2.8, 2.6], [-0.4, 0.6], [2.4, 2], 0.9, '#ffe3a0');
  poly(ctx, [[-1.8, 6], [2.6, 6], [3.6, 7.6], [-2.8, 7.6]]);
  fill(ctx, shade(BRASS, 0.25));
  ink(ctx, 0.9);
  ctx.restore();
  const hand = familiar(ctx, [L[0] + 7.6, L[1] - 0.6], { now, seed, glow: p.glow ?? 0.35, call, reach });
  blob(ctx, J.hF.x, J.hF.y, 2.3, light.ink);

  // Sash, gourd and talismans.
  line(ctx, [[h.x - 6, h.y - 0.6], [h.x + 6, h.y + 0.6]], 4.6, OUTLINE);
  line(ctx, [[h.x - 5.8, h.y - 0.6], [h.x + 5.8, h.y + 0.6]], 3.2, col.accent);
  blob(ctx, h.x - 2.6, h.y + 5.4, 2.5, '#a8753c', 1);
  blob(ctx, h.x - 2.4, h.y + 2.4, 1.4, '#a8753c', 0.8);

  // The mantle over his shoulders, banded, and a string of bone and brass.
  soft(ctx, [q(-2, -1.6), q(4, -1), q(7.4, 4), q(6.4, 11), q(1, 12.6), q(-6, 14.4), q(-9.4, 9), q(-7, 2)]);
  fill(ctx, MANTLE);
  ink(ctx, 1.3);
  arc(ctx, q(-7.8, 11), q(0, 12.8), q(6, 8.6), 1.7, col.accent);
  if (light.fine) {
    arc(ctx, q(-7.6, 8.8), q(0, 10.4), q(6.2, 6.6), 0.8, BRASS);
    arc(ctx, q(-4, 2), q(-6.4, 5), q(-6, 8), 0.8, shade(MANTLE, 0.4));
    arc(ctx, q(2.6, 2), q(5, 4), q(5, 6.4), 0.9, lit(MANTLE, 0.24));
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const [x, y] = q(lerp(-3.4, 5.4, t), 2.4 + Math.sin(t * Math.PI) * 4.6);
      if (i % 2) blob(ctx, x, y, 1.1, i === 3 ? '#3fa79a' : BRASS, 0.5);
      else {
        poly(ctx, [[x - 0.9, y - 0.6], [x + 0.9, y - 0.6], [x, y + 2.6]]);
        fill(ctx, BONE);
      }
    }
  }
  kahinHead(ctx, J, col, { now, seed, call });

  arm(ctx, J, true, kit);
  sleeve(ctx, J.sh, J.eN, J.hN, MANTLE, col.accent);
  // His free hand, fingers spread when he conjures.
  blob(ctx, J.hN.x, J.hN.y, 2.4, light.ink);
  const d = Math.atan2(J.hN.y - J.eN.y, J.hN.x - J.eN.x);
  const spread = 0.24 + call * 0.3 + reach * 0.1;
  for (let i = -1; i <= 1; i++) line(ctx, [[J.hN.x, J.hN.y], [J.hN.x + Math.cos(d + i * spread) * 4.4, J.hN.y + Math.sin(d + i * spread) * 4.4]], 1.3, light.ink);
  if (call > 0.15) blaze(ctx, [[J.hN.x + Math.cos(d) * 5, J.hN.y + Math.sin(d) * 5 + 1, 5.5 * call, 1.6 * call, -0.8]], now, seed);
  return { x: hand[0], y: hand[1] };
}

// A deep cowl with a brass circlet, two embers in the dark of it, and a long grey beard.
function kahinHead(ctx, J, col, { now, seed, call }) {
  inHead(ctx, J, () => {
    ctx.beginPath();
    ctx.moveTo(5.4, 6);
    ctx.quadraticCurveTo(9.4, -4.4, 3.2, -9);
    ctx.quadraticCurveTo(-2.6, -13, -11, -8.4);
    ctx.quadraticCurveTo(-8.4, -4, -9.8, 4.4);
    ctx.quadraticCurveTo(-7, 11, 0.4, 9.6);
    ctx.closePath();
    fill(ctx, MANTLE);
    ink(ctx, 1.4);
    if (light.fine) {
      arc(ctx, [-9, -7.4], [-4, -5], [-4.8, 5], 0.9, shade(MANTLE, 0.42));
      arc(ctx, [-6.6, -8.6], [-1, -6.4], [-2.4, 3], 0.9, shade(MANTLE, 0.42));
      arc(ctx, [-6, -9.6], [0, -11], [4, -7], 1, lit(MANTLE, 0.26));
    }
    ctx.beginPath();
    ctx.ellipse(2.8, 0.4, 4.5, 6.4, -0.12, 0, TAU);
    fill(ctx, light.ink);
    ink(ctx, 1.6, col.accent);
    // The beard, two-pointed.
    soft(ctx, [[-0.4, 3.6], [3.4, 5], [6.6, 3], [7.6, 7], [6.4, 13], [4.6, 10], [2.8, 15], [0.6, 9]]);
    fill(ctx, '#c9c0b0');
    ink(ctx, 1);
    if (light.fine) for (const [x, y] of [[1.8, 10], [4, 9], [5.8, 9]]) line(ctx, [[lerp(3, x, 0.6), 5.4], [x, y]], 0.6, '#8d8373');
    const f = 0.75 + Math.sin(now * 6 + seed * 9) * 0.25;
    if (light.fine) halo(ctx, 3.4, -0.6, 5 + call * 3, 0.4 * f);
    poly(ctx, [[1, -1.6], [3.2, -0.7], [1.4, 0.2]]);
    fill(ctx, '#ffcf6a');
    poly(ctx, [[4.2, -0.7], [6.2, -1.6], [5.8, 0.2]]);
    fill(ctx, '#ffcf6a');
    // The circlet and its stone.
    arc(ctx, [-9.4, -2], [-1, -8.6], [6.6, -4.4], 2.6, OUTLINE);
    arc(ctx, [-9.4, -2], [-1, -8.6], [6.6, -4.4], 1.5, BRASS);
    poly(ctx, [[3.4, -8.4], [5.2, -5.6], [3.6, -3], [1.8, -5.6]]);
    fill(ctx, col.accent);
    ink(ctx, 0.9);
  });
}

// ---------------------------------------------------------------- the Ghul
export const GHUL = { skin: '#716f57', bulk: 0.96, build: { chest: 1.22, hoof: true }, head: ghulHead };

function ghulHead(ctx, J, { now = 0, seed = 0, jaw = 0.3, dead = false } = {}) {
  const s = GHUL.skin;
  inHead(ctx, J, () => {
    // Mane: ragged fur from the brow down the back of the neck.
    poly(ctx, [[2, -6], [-0.6, -11], [-2.4, -7.4], [-6.4, -10.4], [-6.4, -6], [-11, -6.6], [-8.6, -2], [-13.4, 0], [-9, 2.6], [-12.4, 6.6], [-7.4, 6.6], [-7.6, 11], [-2, 7]]);
    fill(ctx, '#2f2a22');
    ink(ctx, 1.1);
    horn(ctx, bez([1.6, -4.8], [3, -11], [-3.6, -14.6], [-9, -11.4]), 1.9, shade(BONE, 0.42));
    // Lower jaw, open.
    const o = 1.6 + jaw * 5;
    soft(ctx, [[-2.6, 2], [0.4, 5 + o * 0.5], [5, 5 + o], [11.4, 3 + o], [11.6, 1.4 + o], [6, 2.6 + o * 0.7], [2, 2]]);
    fill(ctx, shade(s, 0.3));
    ink(ctx, 1.2);
    poly(ctx, [[2.6, 2.4], [10.8, 1.4], [10.4, 2.4 + o * 0.9], [5.4, 3.2 + o * 0.7]]);
    fill(ctx, '#4a1512');
    for (const x of [5.4, 7.6, 9.8]) {
      poly(ctx, [[x - 0.9, 3 + o * 0.8], [x + 0.9, 2.8 + o * 0.82], [x + 0.2, 0.6 + o * 0.6]]);
      fill(ctx, BONE);
    }
    // Skull and muzzle: a hyena's.
    soft(ctx, [[-6.6, 3], [-7.2, -3], [-2, -7.4], [3, -6.6], [6, -3.4], [11.6, -2.6], [13.6, 0], [12, 2.6], [6, 3], [1, 4.4], [-4, 5.6]]);
    fill(ctx, s);
    ink(ctx, 1.4);
    for (const x of [5.2, 7.2, 9, 11]) {
      poly(ctx, [[x - 0.9, 1.9], [x + 0.9, 1.7], [x + 0.1, x > 10 ? 5.4 : 4.2]]);
      fill(ctx, BONE);
      if (x > 10) ink(ctx, 0.5);
    }
    blob(ctx, 12.1, -1, 1.5, '#241f1a');
    if (light.fine) {
      arc(ctx, [6, -0.6], [8, -1.4], [10.4, -0.4], 0.8, shade(s, 0.45));
      arc(ctx, [6.4, 0.8], [8.4, 0.2], [10.6, 0.8], 0.7, shade(s, 0.45));
      arc(ctx, [-5.4, 1.6], [-3, 4], [1, 2.6], 0.9, shade(s, 0.4));
      arc(ctx, [-2, -6.2], [2, -6.6], [5, -3.4], 1.1, lit(s, 0.28));
      for (const [x, y] of [[-4, -1.6], [-2.4, 0.8], [-5, 1]]) blob(ctx, x, y, 0.8, shade(s, 0.42));
    }
    // A torn ear, the near horn over it.
    poly(ctx, [[-1.6, -4.4], [-7.4, -8.4], [-6.8, -5.6], [-9, -5], [-5, -1.4]]);
    fill(ctx, shade(s, 0.16));
    ink(ctx, 1.1);
    horn(ctx, bez([0, -5], [0, -13], [-8, -15.4], [-13.6, -10]), 2.2, BONE);
    // The eye, sunk in shadow.
    soft(ctx, [[0.4, -3.2], [4, -4.2], [6, -1.8], [3, -0.2]]);
    fill(ctx, '#1d1713');
    if (dead) return;
    const f = 0.75 + Math.sin(now * 11 + seed * 4) * 0.25;
    if (light.fine) halo(ctx, 3.4, -2, 5, 0.55 * f);
    poly(ctx, [[1.6, -2.9], [5, -2.3], [2.6, -1.1]]);
    fill(ctx, '#ffc648');
    blob(ctx, 3.3, -2.1, 0.55, '#fffbe0');
  });
}

export function drawGhul(ctx, J, p, col, { now, seed, attacking }) {
  const s = GHUL.skin;
  const h = J.hip;
  const n = J.neck;
  // Spines of bone down the hunched back.
  for (let i = 0; i < 5; i++) {
    const t = 0.14 + i * 0.19;
    const x = lerp(h.x, n.x, t) - Math.cos(J.lean) * (4.4 + (i > 1 ? 1.8 : 0));
    const y = lerp(h.y, n.y, t) - Math.sin(J.lean) * 5;
    const l = 4.4 + i * 0.7;
    poly(ctx, [[x + 1.6, y - 2.4], [x - Math.cos(J.lean) * l, y - Math.sin(J.lean) * l - 3.4], [x + 1.6, y + 2.2]]);
    fill(ctx, BONE);
    ink(ctx, 1);
  }
  brute(ctx, J, s, GHUL.bulk, 1, { ...GHUL.build, head: false });
  // What is left of a shroud: a wrap at the hips, a strip over the shoulder.
  const sw = Math.sin(now * 2.2 + seed * 4) * 0.8 + p.lean;
  poly(ctx, [[h.x - 6.4, h.y - 2], [h.x + 6.4, h.y - 2], [h.x + 7.4, h.y + 7], [h.x + 4.6, h.y + 5.4], [h.x + 3.6 + sw, h.y + 12], [h.x + 0.6, h.y + 7.6], [h.x - 2 + sw, h.y + 13.6], [h.x - 4, h.y + 8], [h.x - 8 + sw, h.y + 11]]);
  fill(ctx, '#a89a78');
  ink(ctx, 1.2);
  const strap = [[lerp(h.x, n.x, 0.2) - 3.6, lerp(h.y, n.y, 0.2)], [lerp(h.x, n.x, 0.9) + 3.8, lerp(h.y, n.y, 0.9) + 1]];
  line(ctx, strap, 3.8, OUTLINE);
  line(ctx, strap, 2.6, '#a89a78');
  line(ctx, [[h.x - 6.4, h.y - 2.2], [h.x + 6.4, h.y - 2.2]], 4, OUTLINE);
  line(ctx, [[h.x - 6.2, h.y - 2.2], [h.x + 6.2, h.y - 2.2]], 2.6, col.accent);
  blob(ctx, h.x + 2.4, h.y - 1.8, 2, BONE, 0.9);
  if (light.fine) {
    for (const [x, y, x2, y2] of [[-3.4, 1, -4.6, 7], [0, 1, 0.4, 6], [3.6, 1, 4, 4.4]]) line(ctx, [[h.x + x, h.y + y], [h.x + x2 + sw * 0.5, h.y + y2]], 0.8, '#6f6348');
    // A string of teeth.
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const [x, y] = [lerp(n.x - 3, n.x + 7, t), n.y + 3 + Math.sin(t * Math.PI) * 4.2 + t * 2.4];
      poly(ctx, [[x - 1, y], [x + 1, y], [x, y + 3.2]]);
      fill(ctx, BONE);
    }
  }
  ghulHead(ctx, J, { now, seed, jaw: attacking ? 1 : 0.3 + Math.sin(now * 1.6 + seed * 5) * 0.12 });
  // A giant's thigh bone, bound with rope and set with fangs.
  const a = p.club ?? 0.5;
  const t = [Math.sin(a), -Math.cos(a)];
  const at = (k, o = 0) => [J.hN.x + t[0] * k - t[1] * o, J.hN.y + t[1] * k + t[0] * o];
  for (const [k, o] of [[14, 1], [18.5, -1], [22, 1], [14.6, -1], [22.6, -1]]) {
    poly(ctx, [at(k - 1.7, o * 1.6), at(k + 1.7, o * 1.6), at(k + 1.4, o * 7.4)]);
    fill(ctx, '#6d6a66');
    ink(ctx, 1);
  }
  ribbon(ctx, (k) => at(lerp(-6, 27, k)), (k) => 1.7 + Math.abs(k - 0.42) * 2.4, 8);
  fill(ctx, BONE);
  ink(ctx, 1.4);
  for (const [k, o, r] of [[28, -2.6, 3.9], [27.4, 3, 3.3], [-6.4, -1.4, 2], [-6.4, 1.6, 2]]) blob(ctx, ...at(k, o), r, BONE, 1.4);
  blob(ctx, ...at(26, 0.2), 3, BONE);
  if (light.fine) {
    line(ctx, [at(4, 1), at(25, 1.4)], 0.8, shade(BONE, 0.3));
    for (const k of [9, 10.6, 12.2]) line(ctx, [at(k, -2.6), at(k + 0.7, 2.6)], 1.1, '#6b4a2c');
  }
  bruteArm(ctx, J, s, GHUL.bulk);
  for (let i = 0; i < 3; i++) {
    const [x, y] = at(-1.8 + i * 1.9, 2.4);
    line(ctx, [[x, y], [x + t[1] * -2.6 + 1, y + t[0] * 2.6 + 1.4]], 1.3, BONE);
  }
}

// ---------------------------------------------------------------- the Ifrit
export const IFRIT = { skin: '#46302a', bulk: 1, build: { chest: 1.34, hoof: false }, head: ifritHead };
const EMBER_BRASS = '#b9802f';
const BLADE = Array.from({ length: 17 }, (_, i) => i / 16);

// Cracks with fire in them: a hot line, a brighter one inside it.
function cracks(ctx, lines, heat) {
  ctx.beginPath();
  for (const l of lines) for (const [i, [x, y]] of l.entries()) ctx[i ? 'lineTo' : 'moveTo'](x, y);
  ink(ctx, 1.7, `rgba(238,88,24,${0.55 + heat * 0.45})`);
  if (light.fine) ink(ctx, 0.75, `rgba(255,214,120,${0.35 + heat * 0.65})`);
}

function ifritHead(ctx, J, { now = 0, seed = 0, roar = 0, dead = false } = {}) {
  const s = IFRIT.skin;
  inHead(ctx, J, () => {
    if (!dead) blaze(ctx, [[-7.4, 0.6, 11, 2.7, -8.6], [-5.6, -4, 14, 3, -8], [-2, -6.4, 15.5, 3.2, -5], [1.8, -6.4, 11.5, 2.5, -2.4]], now, seed, 1 + roar * 0.4);
    horn(ctx, bez([3.6, -5], [9.6, -9], [10.4, -16], [5.6, -21]), 2.3, '#241c1b', FIRE.hot);
    soft(ctx, [[-7, 4], [-8, -3], [-3.4, -8.2], [2.6, -7.8], [7.6, -4.6], [7, -1], [9, 1.4], [7.4, 3.2], [2, 4], [-3, 7.4]]);
    fill(ctx, s);
    ink(ctx, 1.5);
    // The mouth is a furnace door.
    const o = 1.4 + roar * 4;
    poly(ctx, [[1.4, 3], [7.8, 2.4], [7.6, 4 + o], [2, 5 + o * 0.6]]);
    fill(ctx, dead ? '#1d1310' : FIRE.hot);
    soft(ctx, [[-4.4, 4], [0.6, 4.6], [2.6, 5 + o * 0.5], [7.8, 3.6 + o], [8.6, 6 + o], [4.4, 9.4 + o], [-1.4, 8.6]]);
    fill(ctx, shade(s, 0.14));
    ink(ctx, 1.3);
    for (const [x, l] of [[7, 4.8], [4.4, 3.2]]) {
      poly(ctx, [[x - 1, 4.8 + o], [x + 1, 4.4 + o], [x + 0.7, 4.6 + o - l]]);
      fill(ctx, BONE);
      ink(ctx, 0.6);
    }
    // Brow, cheek and a long ear.
    poly(ctx, [[-2.6, -1.6], [-9.6, -5], [-3.6, 1.8]]);
    fill(ctx, shade(s, 0.12));
    ink(ctx, 1.1);
    poly(ctx, [[-0.6, -4.8], [8.6, -3.6], [7, -1.5], [0.8, -2.6]]);
    fill(ctx, shade(s, 0.45));
    if (light.fine) {
      arc(ctx, [-3.4, -7], [2, -8], [6.8, -4.8], 1.1, lit(s, 0.24));
      arc(ctx, [-1, 2.6], [2.6, 1.6], [5.6, 2], 0.9, shade(s, 0.5));
    }
    if (!dead) {
      cracks(ctx, [[[-5.6, -5.4], [-3.4, -3.4], [-4, -0.6], [-2, 1.4]], [[-3.4, -3.4], [-1, -4.4]], [[0, 8], [1.6, 6.8], [3.6, 7.6]]], 0.55);
      if (light.fine) halo(ctx, 4.4, -1.6, 7, 0.6);
      poly(ctx, [[1.6, -2.6], [6.4, -1.9], [3, -0.4]]);
      fill(ctx, '#ffeeb0');
      blaze(ctx, [[-0.6, 10.4, -5.4, 1.3, -1], [2.4, 11.4 + o, -6.4, 1.4, 0.6], [5.2, 10 + o, -4.6, 1.1, 1]], now, seed + 0.4);
    }
    // The near horn sweeps back, up and forward again, ringed in brass.
    const near = bez([-1.4, -5.6], [-11, -9], [-12.4, -20.4], [-2.6, -24]);
    horn(ctx, near, 2.9, '#332624', FIRE.hot);
    ribbon(ctx, (t) => near(0.1 + t * 0.09), () => 3, 3);
    fill(ctx, EMBER_BRASS);
    ink(ctx, 0.9);
  });
}

// A mantle of smoke, thick at the shoulders and torn to nothing below, its edge still burning.
function smoke(ctx, J, sway, color, k, edge) {
  const n = J.neck;
  const h = J.hip;
  soft(ctx, [[n.x + 3, n.y - 1], [n.x - 6, n.y - 3], [n.x - 13 * k - sway, n.y + 7], [h.x - 17 * k - sway * 1.4, h.y - 5], [h.x - 25 * k - sway * 2, h.y + 6], [h.x - 21 * k - sway * 2, h.y + 9], [h.x - 24 * k - sway * 2.4, h.y + 19], [h.x - 15 * k - sway, h.y + 13], [h.x - 11 * k - sway, h.y + 21], [h.x - 5, h.y + 9]]);
  fill(ctx, color);
  if (edge) ink(ctx, 1.4, edge);
}

export function drawIfrit(ctx, J, p, col, { now, seed, speed, walk, attacking }) {
  const s = IFRIT.skin;
  const roar = p.roar ?? 0;
  const heat = clamp(0.5 + Math.sin(now * 4 + seed) * 0.22 + roar * 0.4 + (attacking ? 0.2 : 0), 0, 1);
  const sway = Math.sin(now * 2.4 + seed) * 2 + Math.sin(walk * 2) * 1.6 * clamp(speed / 40, 0, 1);
  const h = J.hip;
  const n = J.neck;
  const cs = Math.cos(J.lean);
  const sn = Math.sin(J.lean);
  const pt = (up, f) => [h.x + sn * up + cs * f, h.y - cs * up + sn * f];
  smoke(ctx, J, sway, 'rgba(66,42,38,0.55)', 1.16, null);
  smoke(ctx, J, sway * 0.7, '#2b1c1b', 0.92, FIRE.deep);
  if (light.fine) for (const [i, [x, y]] of [[-17, 4], [-20, 14], [-11, 15]].entries()) {
    const t = (now * 0.5 + i * 0.37 + seed) % 1;
    blob(ctx, h.x + x - sway - t * 5, h.y + y - t * 24, 1.2 * (1 - t), i % 2 ? FIRE.core : FIRE.hot);
  }
  // Fire in the open palm of the far hand.
  brute(ctx, J, s, IFRIT.bulk, 1, { ...IFRIT.build, head: false });
  if (!attacking) blaze(ctx, [[J.hF.x + 1.6, J.hF.y - 1.4, 8, 2, -1.2], [J.hF.x + 4, J.hF.y - 1, 5.4, 1.4, 0.6]], now, seed + 0.7);
  halo(ctx, ...pt(8, 1.6), 9 + heat * 3, 0.28 + heat * 0.2);
  cracks(ctx, [
    [pt(16.4, 5.6), pt(13.6, 3.2), pt(11.8, 4.4), pt(9, 1.2), pt(6.6, 2.4), pt(3.4, 0.4), pt(1, 1.8)],
    [pt(13.6, 3.2), pt(13, -1), pt(15, -3.4)], [pt(9, 1.2), pt(8, -2.6), pt(5.4, -3.6)], [pt(11.8, 4.4), pt(10.4, 6.8)], [pt(6.6, 2.4), pt(5, 4.4)],
  ], heat);
  const along = (A, B, k, o) => [lerp(A.x, B.x, k) + o, lerp(A.y, B.y, k)];
  const limbs = (list) => cracks(ctx, list.map(([A, B, w]) => [along(A, B, 0.24, 0.8 * w), along(A, B, 0.44, -1.3 * w), along(A, B, 0.62, 1.1 * w), along(A, B, 0.86, -0.5 * w)]), heat);
  limbs([[J.hip, J.kN, 1], [J.kN, J.fN, 0.8]]);
  // Kilt: a panel in the outlaws' red between straps shod with brass.
  for (const [i, x] of [-6, -3, 3.4, 6.2].entries()) {
    const e = [h.x + x * 1.25 + sway * (i < 2 ? -0.3 : 0.1), h.y + 11.6 - Math.abs(i - 1.5)];
    line(ctx, [[h.x + x, h.y], e], 4, OUTLINE);
    line(ctx, [[h.x + x, h.y], e], 2.8, '#5b3722');
    blob(ctx, e[0], e[1], 1.7, EMBER_BRASS, 0.9);
  }
  poly(ctx, [[h.x - 2.4, h.y], [h.x + 3, h.y], [h.x + 3.8 - sway * 0.2, h.y + 14], [h.x + 0.6 - sway * 0.3, h.y + 17], [h.x - 2.8 - sway * 0.3, h.y + 13.6]]);
  fill(ctx, shade(col.accent, 0.42));
  ink(ctx, 1.2);
  line(ctx, [[h.x - 7, h.y - 1], [h.x + 7, h.y - 1]], 5.4, OUTLINE);
  line(ctx, [[h.x - 6.8, h.y - 1], [h.x + 6.8, h.y - 1]], 3.9, EMBER_BRASS);
  blob(ctx, h.x + 1.4, h.y - 1, 3, EMBER_BRASS, 1.1);
  blob(ctx, h.x + 1.4, h.y - 1, 1.5, FIRE.hot);
  // Gorget: a broken collar, its chain still on it.
  arc(ctx, pt(17.6, -5.4), pt(12.6, 3), pt(17.8, 7), 4.2, OUTLINE);
  arc(ctx, pt(17.6, -5.4), pt(12.6, 3), pt(17.8, 7), 2.8, EMBER_BRASS);
  if (light.fine) for (let i = 0; i < 4; i++) {
    const [x, y] = pt(13.4 - i * 2.1, 5.4 + Math.sin(now * 2 + i * 0.5) * 0.3);
    ctx.beginPath();
    ctx.ellipse(x, y, i % 2 ? 0.7 : 1.2, 1.4, 0, 0, TAU);
    ink(ctx, 0.9, EMBER_BRASS);
  }
  ifritHead(ctx, J, { now, seed, roar: Math.max(roar, attacking ? 0.55 : 0) });

  // The great curved blade: black steel, a white-hot edge.
  const a = p.axe ?? 0.4;
  const t = [Math.sin(a), -Math.cos(a)];
  const at = (k, o = 0) => [J.hN.x + t[0] * k - t[1] * o, J.hN.y + t[1] * k + t[0] * o];
  const bow = (k) => 1.5 + Math.sin(k * 2.5) * 5.4 - k * k * 13; // it curves back towards the point
  const spine = (k) => at(5 + k * 45, bow(k) - 3.4 * (1 - k * 0.6));
  const edge = (k) => at(5 + k * 45, bow(k) + (k < 0.72 ? 3 + k * 3.6 : 5.6 * (1 - ((k - 0.72) / 0.28) ** 1.7)));
  const ks = BLADE;
  if (light.fine) blaze(ctx, [0.3, 0.52, 0.72].map((k, i) => [...spine(k), 6 + i * 1.6, 1.7, -t[0] * 3 - 1.5]), now, seed + 0.2);
  poly(ctx, [...ks.map(spine), ...ks.slice().reverse().map(edge)]);
  fill(ctx, '#5c5350');
  ink(ctx, 1.7);
  if (light.fine) line(ctx, ks.slice(0, 14).map((k) => { const [x, y] = spine(k); const [x2, y2] = edge(k); return [lerp(x, x2, 0.36), lerp(y, y2, 0.36)]; }), 0.9, '#8f837d');
  line(ctx, ks.slice(1).map((k) => { const [x, y] = spine(k); const [x2, y2] = edge(k); return [lerp(x, x2, 0.86), lerp(y, y2, 0.86)]; }), 2, FIRE.hot);
  line(ctx, ks.slice(1).map(edge), 1, FIRE.core);
  line(ctx, [at(-9), at(4)], 4.6, OUTLINE);
  line(ctx, [at(-9), at(4)], 2.8, '#5a3a24');
  arc(ctx, at(7.6, -7), at(1, 0), at(7.6, 7.6), 4, OUTLINE);
  arc(ctx, at(7.6, -7), at(1, 0), at(7.6, 7.6), 2.5, EMBER_BRASS);
  blob(ctx, ...at(-9.6), 2.4, EMBER_BRASS, 1);

  bruteArm(ctx, J, s, IFRIT.bulk);
  limbs([[J.sh, J.eN, 1]]);
  // Pauldron, spiked, and a bracer.
  for (const [x, y, r] of [[-4.4, -5, -0.7], [0.4, -7, 0], [5, -4.4, 0.8]]) {
    const [sx, sy] = [J.sh.x + x * 0.7, J.sh.y + 1 + y * 0.7];
    poly(ctx, [[sx - 1.7, sy + 0.6], [sx + Math.sin(r) * 6, sy - Math.cos(r) * 6], [sx + 1.7, sy + 0.6]]);
    fill(ctx, EMBER_BRASS);
    ink(ctx, 0.9);
  }
  ctx.beginPath();
  ctx.arc(J.sh.x, J.sh.y + 2.4, 6.4, Math.PI * 0.94, TAU + 0.2);
  ctx.quadraticCurveTo(J.sh.x, J.sh.y + 0.6, J.sh.x - 6.3, J.sh.y + 3.6);
  ctx.closePath();
  fill(ctx, EMBER_BRASS);
  ink(ctx, 1.3);
  if (light.fine) arc(ctx, [J.sh.x - 4, J.sh.y - 0.6], [J.sh.x, J.sh.y - 4], [J.sh.x + 4, J.sh.y - 0.8], 0.9, '#f0c878');
  line(ctx, [along(J.eN, J.hN, 0.3, 0), along(J.eN, J.hN, 0.8, 0)], 7.6, OUTLINE);
  line(ctx, [along(J.eN, J.hN, 0.33, 0), along(J.eN, J.hN, 0.77, 0)], 5.8, EMBER_BRASS);
  if (light.fine) line(ctx, [along(J.eN, J.hN, 0.36, -1), along(J.eN, J.hN, 0.74, -1)], 1, '#f0c878');
}
