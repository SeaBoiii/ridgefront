// Procedural stick-figure rigs. Every soldier is a small FK/IK skeleton posed from
// keyframes and procedural cycles, then inked with desert gear: turbans, head cloths,
// round shields, recurve bows, camels and a rope-pulled mangonel. Facing right, y down,
// origin at the feet.
import { TEAM_COLORS, teamColors } from '../data.mjs';
import { drawElephant } from './elephant.mjs';
import { light, figure, arm, belt, brute, bruteArm, kitFor, shade, lit } from './dress.mjs';

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const EASE = {
  lin: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  snap: (t) => 1 - Math.pow(1 - t, 4),
};

export const INK = '#15120f';
const INK_FAR = '#302a24';

// Active per-unit lighting context set inside drawUnit (keeps all rig drawers zero-alloc).
let _ink = INK;
let _far = INK_FAR;
let _rim = null;
let _rimDir = 1;
let _kit = null; // what this soldier wears (dress.mjs)
let _coat = null; // the colour of his mount
let _swing = 0; // how far his belt ends stream behind him

export function biomeLight(map, dark = 0) {
  const id = map?.id ?? 'sunscar';
  const props = map?.props ?? 'desert';
  if (dark > 0.35 || id === 'nightwadi') {
    return { dir: -1, rim: 'rgba(155,196,255,0.58)', beam: null, farTint: [34, 40, 58], water: false, night: true };
  }
  if (props === 'lava' || id === 'cinder') {
    return { dir: -1, rim: 'rgba(255,134,68,0.68)', beam: 'rgba(255,120,55,0.055)', farTint: [54, 34, 30], water: false, night: false };
  }
  if (props === 'snow' || id === 'frostmere') {
    return { dir: 1, rim: 'rgba(195,232,255,0.62)', beam: 'rgba(215,236,255,0.05)', farTint: [46, 54, 72], water: false, night: false };
  }
  if (props === 'marsh' || id === 'fogfen' || id === 'euphrates' || id === 'nile' || id === 'dongola') {
    return { dir: 1, rim: 'rgba(248,224,158,0.56)', beam: 'rgba(255,232,168,0.06)', farTint: [52, 48, 36], water: true, night: false };
  }
  if (props === 'highland' || props === 'orchard' || props === 'zagros') {
    return { dir: 1, rim: 'rgba(252,202,132,0.56)', beam: 'rgba(255,212,140,0.06)', farTint: [56, 42, 32], water: false, night: false };
  }
  return { dir: 1, rim: 'rgba(255,216,142,0.6)', beam: 'rgba(255,220,148,0.068)', farTint: [60, 44, 32], water: false, night: false };
}

export function depthInk(z, map, dark = 0) {
  const t = clamp(1 - (z ?? 0.5), 0, 1); // 0 in front (deepest ink), 1 in back (lifted toward haze)
  const bl = biomeLight(map, dark);
  const [fr, fg, fb] = bl.farTint;
  const r = Math.round(17 + (fr - 17) * t * 0.55);
  const g = Math.round(14 + (fg - 14) * t * 0.55);
  const b = Math.round(11 + (fb - 11) * t * 0.55);
  const r2 = Math.round(38 + (fr - 22) * t * 0.55);
  const g2 = Math.round(33 + (fg - 20) * t * 0.55);
  const b2 = Math.round(28 + (fb - 18) * t * 0.55);
  return { ink: `rgb(${r},${g},${b})`, far: `rgb(${r2},${g2},${b2})` };
}
const STEEL = '#dfe4e8';
const WOOD = '#76502c';
const WOOD_DARK = '#3f2a17';
const GOLD = '#f2c14e';
const BRASS = '#c9973f';
const BONE = '#eadfc4';
const LEATHER = '#8a5a33';
const MAIL = '#59606a';

const BODY = { thigh: 12.5, shin: 12.5, torso: 17, neck: 3, head: 6.3, upper: 10, fore: 10.5 };

// ---------------------------------------------------------------- pose maths

// Darken a #rrggbb colour by a factor (for the far legs of a coloured mount).
function shadeHex(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(v * k).toString(16).padStart(2, '0');
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

function down(a, len) {
  return { x: Math.sin(a) * len, y: Math.cos(a) * len };
}
function up(a, len) {
  return { x: Math.sin(a) * len, y: -Math.cos(a) * len };
}
function add(p, q) {
  return { x: p.x + q.x, y: p.y + q.y };
}
// Smooth maximum: rounds off the hip bob where the planted foot changes, which
// otherwise shows as a tiny hitch at every step.
function softMax(a, b, k = 1.6) {
  const m = Math.max(a, b);
  return m + Math.log(Math.exp((a - m) * k) + Math.exp((b - m) * k)) / k - Math.log(2) / k;
}

function ik(s, t, a, b, bend) {
  let dx = t.x - s.x;
  let dy = t.y - s.y;
  let d = Math.hypot(dx, dy) || 0.001;
  const max = a + b - 0.01;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  const base = Math.atan2(dy, dx);
  const cos = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const off = Math.acos(cos) * bend;
  const elbow = { x: s.x + Math.cos(base + off) * a, y: s.y + Math.sin(base + off) * a };
  return { elbow, hand: { x: s.x + dx, y: s.y + dy } };
}

function rrect(ctx, x, y, w, h, r) {
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

let _tipGlow = null;
function tipGlowSprite() {
  if (_tipGlow) return _tipGlow;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,220,120,1)');
  gr.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  return (_tipGlow = c);
}

function mix(a, b, t) {
  const out = {};
  for (const k in a) {
    const va = a[k];
    const vb = b[k] !== undefined ? b[k] : va;
    if (typeof va === 'number') out[k] = lerp(va, vb, t);
    else if (Array.isArray(va)) out[k] = va.length === 2 ? [lerp(va[0], vb[0] ?? va[0], t), lerp(va[1], vb[1] ?? va[1], t)] : va.map((v, i) => lerp(v, vb[i] ?? v, t));
    else if (va && typeof va === 'object' && 'x' in va) out[k] = { x: lerp(va.x, vb.x, t), y: lerp(va.y, vb.y, t), bend: va.bend ?? 1 };
    else out[k] = t < 0.5 ? va : vb;
  }
  for (const k in b) {
    if (k in out) continue;
    const vb = b[k];
    out[k] = Array.isArray(vb) ? vb.slice() : vb && typeof vb === 'object' && 'x' in vb ? { x: vb.x, y: vb.y, bend: vb.bend ?? 1 } : vb;
  }
  return out;
}

function keys(frames, t) {
  if (t <= frames[0][0]) return { ...frames[0][1] };
  for (let i = 0; i < frames.length - 1; i++) {
    const [t0, p0] = frames[i];
    const [t1, p1, ease] = frames[i + 1];
    if (t <= t1) return mix(p0, p1, (EASE[ease] ?? EASE.inOut)((t - t0) / (t1 - t0 || 1)));
  }
  return { ...frames[frames.length - 1][1] };
}

function solve(p, L = BODY) {
  const hip = { x: p.hipX ?? 0, y: 0 };
  const kN = add(hip, down(p.lN[0], L.thigh));
  const fN = add(kN, down(p.lN[0] + p.lN[1], L.shin));
  const kF = add(hip, down(p.lF[0], L.thigh));
  const fF = add(kF, down(p.lF[0] + p.lF[1], L.shin));
  let dy;
  let dx = 0;
  if (p.seat) {
    dx = p.seat.x - hip.x;
    dy = p.seat.y;
  } else {
    dy = -softMax(fN.y, fF.y) - (p.lift ?? 0);
  }
  for (const j of [hip, kN, fN, kF, fF]) {
    j.x += dx;
    j.y += dy;
  }
  const lean = p.lean ?? 0;
  const headA = lean + (p.head ?? 0);
  const neck = add(hip, up(lean, L.torso));
  const head = add(neck, up(headA, L.neck + L.head));
  const sh = add(hip, up(lean, L.torso - 2));
  const arm = (spec) => {
    if (Array.isArray(spec)) {
      const elbow = add(sh, down(spec[0], L.upper));
      return { elbow, hand: add(elbow, down(spec[0] + spec[1], L.fore)) };
    }
    return ik(sh, { x: sh.x + spec.x, y: sh.y + spec.y }, L.upper, L.fore, spec.bend ?? 1);
  };
  const aN = arm(p.aN);
  const aF = arm(p.aF);
  return { hip, kN, fN, kF, fF, neck, head, sh, eN: aN.elbow, hN: aN.hand, eF: aF.elbow, hF: aF.hand, lean, headA };
}

// ---------------------------------------------------------------- shared cycles

// Animation speed: the simulation's speed, low-pass filtered per unit so poses never
// flip between standing and walking from one tick to the next.
const speedOf = (u, vis) => vis.spd ?? u.moving ?? 0;

// Blends idle, walk and run continuously by speed. runAt = 0 means the unit never runs.
function locomotion(vis, speed, runAt, t) {
  const b = Math.sin(t * 2.1 + vis.seed * 6) * 0.015;
  const idle = { lean: 0.03 + b, head: -b, lN: [0.16, -0.08], lF: [-0.14, -0.02], aN: [0.15, 0.4], aF: [-0.1, 0.35] };
  const m = smooth(clamp((speed - 2) / 24, 0, 1));
  if (m <= 0) return { ...idle, m: 0, moving: false };
  const r = runAt > 0 ? smooth(clamp((speed - runAt * 0.75) / (runAt * 0.5), 0, 1)) : 0;
  const ph = vis.walk;
  const A = lerp(0.44, 0.72, r);
  const B = lerp(0.74, 1.5, r);
  const legAt = (q) => [A * Math.sin(q), -0.06 - B * Math.max(0, Math.cos(q))];
  const armA = lerp(0.45, 0.9, r);
  const bend = lerp(0.35, 1.5, r);
  const walk = {
    lean: lerp(0.07, 0.24, r),
    head: lerp(0, -0.12, r),
    lN: legAt(ph),
    lF: legAt(ph + PI),
    aN: [-armA * Math.sin(ph), bend],
    aF: [armA * Math.sin(ph), bend],
  };
  const out = m >= 1 ? walk : mix(idle, walk, m);
  out.m = m;
  out.moving = m > 0.5;
  return out;
}

function hitRecoil(p, vis, now) {
  const since = now - (vis.hitT ?? -9);
  if (since < 0.22) {
    const k = 1 - since / 0.22;
    p.lean = (p.lean ?? 0) - 0.28 * k;
    p.head = (p.head ?? 0) - 0.3 * k;
  }
  return p;
}

function cheer(vis, t) {
  const s = Math.sin(t * 9 + vis.seed * 5);
  return {
    lean: -0.05, head: -0.25, lift: Math.max(0, s) * 5,
    lN: [0.2 + s * 0.1, -0.3], lF: [-0.2, -0.2 + s * 0.1],
    aN: [PI - 0.4 + s * 0.25, -0.2], aF: [PI - 0.6 - s * 0.2, -0.3],
  };
}

// ---------------------------------------------------------------- drawing primitives

function line(ctx, pts, width, color) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function weapon(ctx, from, ang, len, width, color, edge) {
  const to = { x: from.x + Math.sin(ang) * len, y: from.y - Math.cos(ang) * len };
  line(ctx, [from, to], width + 1.6, INK);
  if (edge) line(ctx, [from, to], width, edge);
  else if (color) {
    line(ctx, [from, to], width, color);
    if (light.fine && len > 30) {
      const nx = Math.cos(ang) * width * 0.25 * _rimDir;
      const ny = Math.sin(ang) * width * 0.25 * _rimDir;
      line(ctx, [{ x: from.x + nx, y: from.y + ny }, { x: to.x + nx, y: to.y + ny }], width * 0.35, 'rgba(255,226,170,0.45)');
    }
  }
  return to;
}

// A soldier in his clothes, all but the near arm.
function body(ctx, J, w, opts = {}) {
  figure(ctx, J, opts.kit ?? _kit, opts);
}

function nearArm(ctx, J) {
  arm(ctx, J, true, _kit);
}
// Work in the head's own frame (rotated with the head), radius r.
function inHead(ctx, J, fn, scale = 1) {
  ctx.save();
  ctx.translate(J.head.x, J.head.y);
  ctx.rotate(J.headA ?? J.lean);
  fn(BODY.head * scale);
  ctx.restore();
}

// Wrapped turban with a band of trim and a knot at the back.
function turban(ctx, J, cloth, trim, scale = 1) {
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.moveTo(-r - 1.1, 0.6);
    ctx.bezierCurveTo(-r - 1.8, -r - 2.6, r * 0.9, -r - 4.6, r + 1.5, -0.6);
    ctx.quadraticCurveTo(0, 1.6, -r - 1.1, 0.6);
    ctx.fillStyle = cloth;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, -r * 0.35);
    ctx.quadraticCurveTo(0, -r * 0.95, r * 1.05, -r * 0.55);
    ctx.moveTo(-r * 0.8, -r * 0.85);
    ctx.quadraticCurveTo(0, -r * 1.35, r * 0.7, -r * 1.05);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.stroke();
    if (trim) {
      ctx.beginPath();
      ctx.moveTo(-r - 0.9, -0.4);
      ctx.quadraticCurveTo(0, 0.9, r + 1.3, -1.4);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = trim;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(-r - 1, -1.2, 1.9, 0, TAU);
    ctx.fillStyle = cloth;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }, scale);
}

// Head cloth draped over the crown and down the back, held by a dark cord.
function headCloth(ctx, J, cloth, cord = INK) {
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.moveTo(r * 0.82, -r * 0.3);
    ctx.quadraticCurveTo(r * 0.85, -r * 1.32, -r * 0.3, -r * 1.22);
    ctx.quadraticCurveTo(-r * 1.45, -r * 0.95, -r * 1.35, r * 0.45);
    ctx.lineTo(-r * 1.7, r * 2.1);
    ctx.lineTo(-r * 0.25, r * 1.35);
    ctx.quadraticCurveTo(-r * 0.15, r * 0.1, r * 0.82, -r * 0.3);
    ctx.fillStyle = cloth;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-r * 0.15, -r * 0.62, r * 1.05, r * 0.32, -0.12, PI * 0.95, PI * 2.05);
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = cord;
    ctx.stroke();
  });
}

// Face veil across the mouth and nose: with a turban above it leaves an eye slit.
function veil(ctx, J, cloth) {
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, -r * 0.05);
    ctx.lineTo(r * 1.1, -r * 0.12);
    ctx.quadraticCurveTo(r * 1.15, r * 0.7, r * 0.55, r * 0.98);
    ctx.quadraticCurveTo(-r * 0.4, r * 1.25, -r * 0.95, r * 0.6);
    ctx.closePath();
    ctx.fillStyle = cloth;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = INK;
    ctx.stroke();
  });
}

// Pointed iron helmet with a mail curtain over the neck and a nasal bar.
function helmet(ctx, J, plume) {
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.moveTo(-r * 1.12, r * 0.15);
    ctx.lineTo(-r * 1.35, r * 1.45);
    ctx.quadraticCurveTo(-r * 0.6, r * 1.75, r * 0.05, r * 1.2);
    ctx.lineTo(-r * 0.2, r * 0.1);
    ctx.closePath();
    ctx.fillStyle = MAIL;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) ctx.fillRect(-r * 1.15 + k * 2.4 + (i % 2), r * 0.35 + i * 2.2, 1, 1);
    ctx.beginPath();
    ctx.moveTo(-r - 1.4, 0.4);
    ctx.quadraticCurveTo(-r * 0.9, -r * 1.25, r * 0.05, -r - 6.5);
    ctx.quadraticCurveTo(r * 0.95, -r * 1.2, r + 1.4, 0.2);
    ctx.closePath();
    ctx.fillStyle = '#868e98';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, -r * 0.4);
    ctx.quadraticCurveTo(-r * 0.2, -r * 1.2, r * 0.02, -r - 5.5);
    ctx.lineTo(-r * 0.05, -r * 0.5);
    ctx.closePath();
    ctx.fill();
    line(ctx, [{ x: -r - 1.2, y: 0.2 }, { x: r + 1.2, y: 0 }], 1.8, BRASS);
    line(ctx, [{ x: r * 0.82, y: -0.2 }, { x: r * 0.95, y: r * 0.75 }], 1.6, '#868e98');
    if (plume) line(ctx, [{ x: r * 0.05, y: -r - 6 }, { x: -r * 0.7, y: -r - 9 }], 2.2, plume);
  });
}

function sash(ctx, J, color) {
  belt(ctx, J, color, _swing);
}

// Round shield seen from the side-front: rim, painted field and a brass boss.
function roundShield(ctx, c, r, col, tilt = 0, squash = 0.86) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(tilt);
  ctx.scale(squash, 1);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = col.dark;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.6, 0, TAU);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = BRASS;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
    ctx.lineTo(Math.cos(a + 0.2) * r * 0.72, Math.sin(a + 0.2) * r * 0.72);
  }
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = col.accent;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.26, 0, TAU);
  ctx.fillStyle = BRASS;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
  const d = _rimDir;
  // A shallow bowl: dark along the side away from the light, a gleam on the other.
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.6, d > 0 ? PI * 0.5 : -PI * 0.5, d > 0 ? PI * 1.5 : PI * 0.5);
  ctx.quadraticCurveTo(-d * r * 0.55, 0, 0, d > 0 ? r - 0.6 : -(r - 0.6));
  ctx.fillStyle = 'rgba(12,8,6,0.32)';
  ctx.fill();
  if (light.fine) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, d > 0 ? -PI * 0.42 : -PI * 0.92, d > 0 ? -PI * 0.08 : -PI * 0.58);
    ctx.lineWidth = r * 0.13;
    ctx.strokeStyle = 'rgba(255,248,225,0.38)';
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.39;
      ctx.moveTo(Math.cos(a) * (r - 1.6) + 0.55, Math.sin(a) * (r - 1.6));
      ctx.arc(Math.cos(a) * (r - 1.6), Math.sin(a) * (r - 1.6), 0.55, 0, TAU);
    }
    ctx.fillStyle = '#f7e2a4';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(d * r * 0.07, -r * 0.08, r * 0.09, 0, TAU);
    ctx.fillStyle = 'rgba(255,250,230,0.9)';
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- faction gear and upgrades

const has = (col, id) => !!col.up?.has(id);
const empire = (col) => col.faction === 'persian' || col.faction === 'byzantine' || col.faction === 'carthage' || col.faction === 'khorasan';

// Mail shirt over the torso with a short skirt; the Mail Coats upgrade.
function mailShirt(ctx, J, w, tint = MAIL, belt = LEATHER) {
  const a = J.lean;
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  const nx = -uy;
  const ny = ux;
  const top = { x: J.neck.x - ux * 1.5, y: J.neck.y - uy * 1.5 };
  const hip = { x: J.hip.x - ux * 0, y: J.hip.y };
  const hem = { x: hip.x - ux * 7, y: hip.y - uy * 7 };
  const half = w * 1.28;
  ctx.beginPath();
  ctx.moveTo(top.x + nx * half * 0.9, top.y + ny * half * 0.9);
  ctx.lineTo(hip.x + nx * half * 1.05, hip.y + ny * half * 1.05);
  ctx.lineTo(hem.x + nx * half * 1.7, hem.y + ny * half * 1.7);
  ctx.lineTo(hem.x - nx * half * 1.7, hem.y - ny * half * 1.7);
  ctx.lineTo(hip.x - nx * half * 1.05, hip.y - ny * half * 1.05);
  ctx.lineTo(top.x - nx * half * 0.9, top.y - ny * half * 0.9);
  ctx.closePath();
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Ring texture (batched into one path stroke).
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 0.7;
  const len = Math.hypot(hem.x - top.x, hem.y - top.y);
  // The side away from the light.
  ctx.fillStyle = 'rgba(16,12,10,0.34)';
  const sd = -_rimDir;
  ctx.beginPath();
  ctx.moveTo(top.x + nx * sd * 0.6, top.y + ny * sd * 0.6);
  ctx.lineTo(hem.x + nx * sd * 1.4, hem.y + ny * sd * 1.4);
  ctx.lineTo(hem.x + nx * sd * 16, hem.y + ny * sd * 16);
  ctx.lineTo(top.x + nx * sd * 16, top.y + ny * sd * 16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  for (let k = 2, row = 0; k < len; k += 2.6, row++) {
    const px = top.x - ux * k + (row % 2 ? nx * 1.1 : 0);
    const py = top.y - uy * k + (row % 2 ? ny * 1.1 : 0);
    for (let j = -2; j <= 2; j++) {
      const cx = px + nx * j * 2.2;
      const cy = py + ny * j * 2.2;
      ctx.moveTo(cx + 0.9, cy);
      ctx.arc(cx, cy, 0.9, 0, PI);
    }
  }
  ctx.stroke();
  ctx.restore();
  const b = { x: J.hip.x - ux * 2, y: J.hip.y - uy * 2 };
  line(ctx, [{ x: b.x + nx * half * 1.15, y: b.y + ny * half * 1.15 }, { x: b.x - nx * half * 1.15, y: b.y - ny * half * 1.15 }], 1.8, belt);
  // Shoulder plate.
  ctx.beginPath();
  ctx.arc(J.sh.x, J.sh.y + 1, 3.4, 0, TAU);
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

// Leather lamellar vest for archers in armour.
function lamellar(ctx, J, w, tint = '#7a5634') {
  mailShirt(ctx, J, w * 0.92, tint, '#3f2a17');
}

// Conical steel helmet with the turban wound round its base (tribes in armour).
function turbanHelmet(ctx, J, cloth, trim) {
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.moveTo(-r * 0.95, -r * 0.45);
    ctx.quadraticCurveTo(-r * 0.6, -r * 1.55, r * 0.05, -r - 7.5);
    ctx.quadraticCurveTo(r * 0.75, -r * 1.5, r * 1.05, -r * 0.5);
    ctx.closePath();
    ctx.fillStyle = '#9aa3ac';
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.25, -r * 0.6);
    ctx.quadraticCurveTo(-r * 0.15, -r * 1.3, r * 0.02, -r - 6.5);
    ctx.lineTo(-r * 0.05, -r * 0.7);
    ctx.closePath();
    ctx.fill();
    line(ctx, [{ x: r * 0.05, y: -r - 7.2 }, { x: r * 0.1, y: -r - 10 }], 1.3, '#9aa3ac');
  });
  // The turban wraps the rim.
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.42, r + 1.6, r * 0.42, -0.05, 0, TAU);
    ctx.fillStyle = cloth;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (trim) line(ctx, [{ x: -r - 1, y: -r * 0.3 }, { x: r + 1.2, y: -r * 0.5 }], 1, trim);
    ctx.beginPath();
    ctx.moveTo(-r - 1, -r * 0.3);
    ctx.quadraticCurveTo(-r - 4, r * 0.6, -r - 2.5, r * 1.6);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = cloth;
    ctx.stroke();
  });
}

// Roman helmet in the classic "Spartan" (Corinthian) style: a bronze bowl that hides the
// whole face behind cheek guards and an eye slit, a flared neck guard, and a tall
// horsehair crest sweeping down the back.
function crestedHelmet(ctx, J, crest) {
  inHead(ctx, J, (r) => {
    // Crest, drawn first so the bowl overlaps its root.
    ctx.beginPath();
    ctx.moveTo(r * 0.75, -r * 1.05);
    ctx.quadraticCurveTo(r * 0.75, -r * 2.55, -r * 0.3, -r * 2.65);
    ctx.quadraticCurveTo(-r * 1.55, -r * 2.6, -r * 1.95, -r * 1.2);
    ctx.quadraticCurveTo(-r * 2.3, -r * 0.1, -r * 2.15, r * 1.05);
    ctx.quadraticCurveTo(-r * 1.55, -r * 0.35, -r * 1.05, -r * 1.05);
    ctx.quadraticCurveTo(-r * 0.2, -r * 1.65, r * 0.75, -r * 1.05);
    ctx.closePath();
    ctx.fillStyle = crest;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(r * (0.45 - i * 0.45), -r * (1.35 + (i < 2 ? 0.75 : 0.5)));
      ctx.quadraticCurveTo(-r * (0.6 + i * 0.35), -r * (2.2 - i * 0.25), -r * (1.5 + i * 0.15), -r * (0.9 - i * 0.55));
      ctx.stroke();
    }
    // Bronze bowl, cheek guards and neck guard.
    ctx.beginPath();
    ctx.moveTo(r * 1.08, -r * 0.25);
    ctx.quadraticCurveTo(r * 1.05, -r * 1.3, -r * 0.05, -r * 1.35);
    ctx.quadraticCurveTo(-r * 1.3, -r * 1.25, -r * 1.3, -r * 0.05);
    ctx.quadraticCurveTo(-r * 1.25, r * 0.85, -r * 1.65, r * 1.35);
    ctx.lineTo(-r * 0.55, r * 1.2);
    ctx.quadraticCurveTo(-r * 0.1, r * 0.75, r * 0.3, r * 1.35);
    ctx.lineTo(r * 0.98, r * 1.3);
    ctx.lineTo(r * 1.2, r * 0.35);
    ctx.closePath();
    ctx.fillStyle = '#b8863b';
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Sheen across the bowl.
    ctx.beginPath();
    ctx.moveTo(r * 0.7, -r * 0.95);
    ctx.quadraticCurveTo(-r * 0.2, -r * 1.25, -r * 0.95, -r * 0.6);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(255,236,180,0.6)';
    ctx.stroke();
    // Engraved rim following the edge of the face guard.
    ctx.beginPath();
    ctx.moveTo(-r * 1.15, r * 0.95);
    ctx.quadraticCurveTo(-r * 0.6, r * 0.55, -r * 0.1, r * 0.72);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(90,55,20,0.8)';
    ctx.stroke();
    // Eye slit and the gap between the cheek guards.
    ctx.beginPath();
    ctx.moveTo(r * 1.18, r * 0.02);
    ctx.quadraticCurveTo(r * 0.62, -r * 0.3, r * 0.25, r * 0.08);
    ctx.quadraticCurveTo(r * 0.68, r * 0.28, r * 1.16, r * 0.2);
    ctx.closePath();
    ctx.fillStyle = INK;
    ctx.fill();
    line(ctx, [{ x: r * 1.05, y: r * 0.5 }, { x: r * 0.95, y: r * 1.28 }], 1, INK);
  });
}

// Byzantine Roman helmet of the period: a segmented conical bowl (spangenhelm) with a brow
// band, nasal, cheek plates, a mail neck guard and a plume tuft. Gilded for generals.
function byzantineHelmet(ctx, J, plume, gilded = false) {
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.moveTo(-r * 1.15, -r * 0.1);
    ctx.lineTo(-r * 1.38, r * 1.35);
    ctx.quadraticCurveTo(-r * 0.6, r * 1.7, -r * 0.05, r * 1.2);
    ctx.lineTo(-r * 0.3, r * 0.15);
    ctx.closePath();
    ctx.fillStyle = MAIL;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) ctx.fillRect(-r * 1.2 + k * 2.4 + (i % 2), r * 0.3 + i * 2.2, 1, 1);
    // Cheek plate.
    ctx.beginPath();
    ctx.moveTo(r * 0.1, -r * 0.12);
    ctx.lineTo(r * 0.78, -r * 0.08);
    ctx.quadraticCurveTo(r * 0.9, r * 0.7, r * 0.38, r * 1.08);
    ctx.lineTo(-r * 0.08, r * 0.55);
    ctx.closePath();
    ctx.fillStyle = gilded ? '#c9a24a' : '#8e959d';
    ctx.fill();
    ctx.stroke();
    // Conical bowl.
    ctx.beginPath();
    ctx.moveTo(-r * 1.22, -r * 0.08);
    ctx.quadraticCurveTo(-r * 1.05, -r * 1.25, -r * 0.05, -r * 1.85);
    ctx.quadraticCurveTo(r * 1.02, -r * 1.25, r * 1.22, -r * 0.08);
    ctx.closePath();
    ctx.fillStyle = gilded ? '#d4b25a' : '#a2a9b1';
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.4);
    ctx.quadraticCurveTo(-r * 0.25, -r * 1.3, -r * 0.08, -r * 1.75);
    ctx.lineTo(-r * 0.12, -r * 0.5);
    ctx.closePath();
    ctx.fill();
    // Segment bands, brow band and nasal.
    line(ctx, [{ x: -r * 0.62, y: -r * 0.12 }, { x: -r * 0.06, y: -r * 1.8 }], 1.3, gilded ? '#f2d27a' : BRASS);
    line(ctx, [{ x: r * 0.55, y: -r * 0.12 }, { x: -r * 0.04, y: -r * 1.8 }], 1.3, gilded ? '#f2d27a' : BRASS);
    line(ctx, [{ x: -r * 1.22, y: -r * 0.12 }, { x: r * 1.22, y: -r * 0.12 }], 2, gilded ? '#f2d27a' : BRASS);
    line(ctx, [{ x: r * 0.95, y: -r * 0.1 }, { x: r * 1.02, y: r * 0.6 }], 1.5, gilded ? '#d4b25a' : '#a2a9b1');
    // Plume tuft.
    ctx.beginPath();
    ctx.moveTo(-r * 0.05, -r * 1.85);
    ctx.quadraticCurveTo(-r * (gilded ? 0.9 : 0.5), -r * (gilded ? 3.2 : 2.6), -r * (gilded ? 1.7 : 1.0), -r * (gilded ? 2.6 : 2.2));
    ctx.quadraticCurveTo(-r * 0.6, -r * 2.2, -r * 0.05, -r * 1.85);
    ctx.fillStyle = plume;
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
  });
}

// Persian ridge helmet with a curtain of mail that hides the face.
function mailVeilHelmet(ctx, J, plume) {
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.moveTo(-r - 1.4, -r * 0.15);
    ctx.lineTo(-r - 1.8, r * 1.5);
    ctx.quadraticCurveTo(0, r * 1.9, r * 1.2, r * 1.15);
    ctx.lineTo(r + 1.2, -r * 0.2);
    ctx.closePath();
    ctx.fillStyle = MAIL;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) ctx.fillRect(-r * 1.2 + k * 2.6 + (i % 2), -r * 0.05 + i * 2.4, 1, 1);
    ctx.beginPath();
    ctx.moveTo(-r - 1.3, -r * 0.1);
    ctx.quadraticCurveTo(-r * 0.95, -r * 1.6, 0, -r - 3.5);
    ctx.quadraticCurveTo(r * 0.95, -r * 1.55, r + 1.3, -r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#9aa0a8';
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    line(ctx, [{ x: -r - 0.8, y: -r * 0.55 }, { x: r + 0.8, y: -r * 0.6 }], 1.6, BRASS);
    line(ctx, [{ x: -r * 0.5, y: -r * 1.4 }, { x: r * 0.6, y: -r * 1.42 }], 1.4, BRASS);
    if (plume) {
      ctx.beginPath();
      ctx.moveTo(0, -r - 3.5);
      ctx.quadraticCurveTo(-r * 0.6, -r - 9, -r * 1.6, -r - 7);
      ctx.lineWidth = 2;
      ctx.strokeStyle = plume;
      ctx.stroke();
    }
  });
}

// Soft felt cap: a round pileus for Romans, a forward-curling cap for Persians.
function feltCap(ctx, J, color, curl) {
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.moveTo(-r - 1, r * 0.05);
    if (curl) {
      ctx.quadraticCurveTo(-r * 1.2, -r * 1.6, r * 0.2, -r * 1.75);
      ctx.quadraticCurveTo(r * 1.35, -r * 1.7, r * 1.1, -r * 1.05);
      ctx.quadraticCurveTo(r * 0.9, -r * 1.25, r * 0.6, -r * 1.15);
      ctx.lineTo(r + 1.1, -r * 0.1);
    } else {
      ctx.quadraticCurveTo(-r * 1.1, -r * 1.55, 0, -r * 1.5);
      ctx.quadraticCurveTo(r * 1.15, -r * 1.5, r + 1.1, -r * 0.1);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    line(ctx, [{ x: -r - 1, y: -r * 0.05 }, { x: r + 1.1, y: -r * 0.2 }], 1.4, 'rgba(0,0,0,0.35)');
  });
}

// Makurian (Nubian) linen cap with a coloured band.
function linenCap(ctx, J, band) {
  const h = J.head;
  ctx.save();
  ctx.fillStyle = '#efe8d8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(h.x, h.y - 2.2, 5.9, 4.6, 0, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = band;
  ctx.fillRect(h.x - 5.9, h.y - 2.6, 11.8, 1.9);
  ctx.restore();
}

// A cowhide shield: an oval of pale hide with dark patches, laced to a wooden frame.
function hideShield(ctx, c, rx, ry, tilt = 0) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fillStyle = '#e6dcc4';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#5a3a22';
  for (const [px, py, r] of [[-0.35, -0.4, 0.38], [0.3, 0.15, 0.32], [-0.2, 0.55, 0.26]]) {
    ctx.beginPath();
    ctx.ellipse(px * rx, py * ry, r * rx, r * ry * 0.7, 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -ry + 1);
  ctx.lineTo(0, ry - 1);
  ctx.strokeStyle = '#7a5a36';
  ctx.stroke();
  ctx.restore();
}

// Head gear for an infantryman of any faction.
function footHelm(ctx, J, col, kind) {
  const armour = has(col, 'armor');
  if (col.faction === 'nubian') {
    linenCap(ctx, J, kind === 'archer' ? col.light : col.accent);
  } else if (col.faction === 'byzantine' || col.faction === 'carthage') {
    // Only the spearmen wear the classic crested bronze helmet.
    if (kind === 'shield') crestedHelmet(ctx, J, col.accent);
    else byzantineHelmet(ctx, J, col.accent);
  } else if (col.faction === 'persian' || col.faction === 'khorasan') {
    if (kind === 'archer' && !armour) feltCap(ctx, J, col.accent, true);
    else mailVeilHelmet(ctx, J, kind === 'shield' ? col.accent : null);
  } else if (kind === 'shield') {
    helmet(ctx, J, col.accent);
    if (col.veil) veil(ctx, J, col.veil);
  } else if (armour) {
    turbanHelmet(ctx, J, col.cloth ?? col.accent, kind === 'archer' ? BRASS : GOLD);
    if (col.veil || kind === 'archer') veil(ctx, J, col.veil ?? col.dark);
  } else if (kind === 'archer') {
    turban(ctx, J, col.cloth ?? col.accent, BRASS);
    veil(ctx, J, col.veil ?? col.dark);
  } else {
    headCloth(ctx, J, col.cloth ?? col.accent);
    if (col.veil) veil(ctx, J, col.veil);
  }
}

// Large oval shield, painted in the faction colour with a brass rim.
function ovalShield(ctx, c, rx, ry, col, tilt = 0) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fillStyle = col.dark;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 1.6, ry - 1.6, 0, 0, TAU);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = BRASS;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.62, ry * 0.68, 0, 0, TAU);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = col.accent;
  ctx.stroke();
  ctx.fillStyle = col.light;
  for (const [x, y] of [[0, -ry * 0.82], [0, ry * 0.82], [-rx * 0.62, 0], [rx * 0.62, 0]]) {
    ctx.beginPath();
    ctx.arc(x * 0.98, y * 0.98, 1.1, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(rx, ry) * 0.32, 0, TAU);
  ctx.fillStyle = BRASS;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath();
  ctx.ellipse(-rx * 0.3, -ry * 0.35, rx * 0.35, ry * 0.3, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// Tall Persian wicker shield.
function wickerShield(ctx, c, w, h, tilt = 0) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(tilt);
  ctx.beginPath();
  rrect(ctx, -w / 2, -h / 2, w, h, 2.5);
  ctx.fillStyle = '#b8955a';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(80,50,20,0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let y = -h / 2; y < h / 2; y += 3) {
    ctx.moveTo(-w / 2, y);
    ctx.lineTo(w / 2, y + 1.5);
  }
  for (let x = -w / 2 + 2.5; x < w / 2; x += 3.5) {
    ctx.moveTo(x, -h / 2);
    ctx.lineTo(x, h / 2);
  }
  ctx.stroke();
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

// A sword in the hand: straight, or curved like a shamshir once the steel is upgraded.
function sword(ctx, hand, a, len, curved, hilt = BRASS) {
  const tx = Math.sin(a);
  const ty = -Math.cos(a);
  const nx = -ty;
  const ny = tx;
  let tip;
  if (curved) {
    // Blade curves back along the cutting edge.
    const base = { x: hand.x + tx * 2, y: hand.y + ty * 2 };
    tip = { x: hand.x + tx * len - nx * len * 0.26, y: hand.y + ty * len - ny * len * 0.26 };
    const ctl = { x: hand.x + tx * len * 0.65 + nx * len * 0.06, y: hand.y + ty * len * 0.65 + ny * len * 0.06 };
    ctx.beginPath();
    ctx.moveTo(base.x + nx * 1.6, base.y + ny * 1.6);
    ctx.quadraticCurveTo(ctl.x + nx * 2.6, ctl.y + ny * 2.6, tip.x, tip.y);
    ctx.quadraticCurveTo(ctl.x - nx * 0.6, ctl.y - ny * 0.6, base.x - nx * 1.2, base.y - ny * 1.2);
    ctx.closePath();
    ctx.fillStyle = '#eef3f6';
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(base.x + nx * 0.6, base.y + ny * 0.6);
    ctx.quadraticCurveTo(ctl.x + nx * 1.4, ctl.y + ny * 1.4, tip.x, tip.y);
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = 'rgba(120,140,160,0.8)';
    ctx.stroke();
  } else {
    // A double-edged blade that tapers to its point, with a fuller down the middle.
    tip = { x: hand.x + tx * len, y: hand.y + ty * len };
    const b = { x: hand.x + tx * 2, y: hand.y + ty * 2 };
    const q = { x: hand.x + tx * len * 0.82, y: hand.y + ty * len * 0.82 };
    const W = 1.75;
    ctx.beginPath();
    ctx.moveTo(b.x + nx * W, b.y + ny * W);
    ctx.lineTo(q.x + nx * W * 0.72, q.y + ny * W * 0.72);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(q.x - nx * W * 0.72, q.y - ny * W * 0.72);
    ctx.lineTo(b.x - nx * W, b.y - ny * W);
    ctx.closePath();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#c3ccd3';
    ctx.fill();
    // The edge that faces the light is bright.
    const s = _rimDir * (tx * 0 + nx >= 0 ? 1 : -1);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x + nx * W * s, b.y + ny * W * s);
    ctx.lineTo(q.x + nx * W * 0.72 * s, q.y + ny * W * 0.72 * s);
    ctx.lineTo(tip.x, tip.y);
    ctx.closePath();
    ctx.fillStyle = '#f4f8fa';
    ctx.fill();
    if (light.fine) line(ctx, [b, q], 0.6, 'rgba(70,84,98,0.75)');
  }
  const gx = hand.x + tx * 3;
  const gy = hand.y + ty * 3;
  ctx.beginPath();
  ctx.moveTo(gx - nx * 4.5 - tx * 1.2, gy - ny * 4.5 - ty * 1.2);
  ctx.quadraticCurveTo(gx, gy, gx + nx * 4.5 - tx * 1.2, gy + ny * 4.5 - ty * 1.2);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = hilt;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(hand.x - tx * 3, hand.y - ty * 3, 1.6, 0, TAU);
  ctx.fillStyle = hilt;
  ctx.fill();
  return tip;
}

// ---------------------------------------------------------------- per-unit rigs

function minerRig(u, vis, now) {
  let p;
  if (u.state === 'cheer') p = cheer(vis, now);
  else if (u.atk) {
    const f = u.atk.t / (u.atk.dur ?? 0.6);
    p = digPose(f);
  } else if (u.state === 'mining' && !u.moving) {
    const swing = 0.8;
    p = digPose(((u.mineT ?? 0) % swing) / swing);
  } else {
    p = locomotion(vis, speedOf(u, vis), 90, now);
    p.w = lerp(0.6, 0.95, p.m);
    if (u.carry > 0) {
      p.aF = { x: -3, y: -10, bend: -1 };
      p.lean += 0.12;
    }
  }
  return hitRecoil(p, vis, now);
}

function digPose(f) {
  return keys([
    [0, { lean: 0.15, head: 0.1, lN: [0.45, -0.5], lF: [-0.35, -0.1], aN: [1.0, 0.5], aF: { x: 12, y: 10, bend: 1 }, w: 2.0 }],
    [0.45, { lean: -0.12, head: -0.15, lN: [0.3, -0.25], lF: [-0.3, -0.05], aN: [PI - 0.3, 0.3], aF: { x: 2, y: -12, bend: 1 }, w: -2.2 }, 'out'],
    [0.6, { lean: 0.38, head: 0.25, lN: [0.55, -0.7], lF: [-0.4, -0.15], aN: [1.35, 0.25], aF: { x: 15, y: 9, bend: 1 }, w: 2.4 }, 'in'],
    [1, { lean: 0.15, head: 0.1, lN: [0.45, -0.5], lF: [-0.35, -0.1], aN: [1.0, 0.5], aF: { x: 12, y: 10, bend: 1 }, w: 2.0 }, 'inOut'],
  ], f);
}

function drawMiner(ctx, J, p, u, col, w) {
  if (u.carry > 0) {
    // Gold sack slung over the back.
    const c = { x: J.sh.x - 8, y: J.sh.y + 2 };
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 8.5, 9.5, -0.3, 0, TAU);
    ctx.fillStyle = '#a07a46';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    line(ctx, [{ x: c.x - 4, y: c.y - 6 }, { x: c.x + 5, y: c.y - 5 }], 1.4, '#5a3d20');
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(c.x + 2, c.y - 7, 2.4, 0, TAU);
    ctx.arc(c.x - 2.5, c.y - 6, 1.8, 0, TAU);
    ctx.fill();
  }
  body(ctx, J, w);
  const picks = has(col, 'picks');
  if (picks) {
    // Leather apron for the prospectors.
    const a0 = J.lean;
    ctx.save();
    ctx.translate(J.hip.x, J.hip.y);
    ctx.rotate(a0);
    ctx.fillStyle = '#7a5232';
    ctx.beginPath();
    ctx.moveTo(-1, -9);
    ctx.lineTo(5, -9);
    ctx.lineTo(7, 9);
    ctx.lineTo(1, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  sash(ctx, J, col.dark);
  if (empire(col)) feltCap(ctx, J, col.faction === 'persian' ? '#d9c7a0' : '#cdb79a', col.faction === 'persian');
  else turban(ctx, J, '#e4d6b4', col.accent);
  // Pickaxe; the prospector picks are bigger, steel-headed and banded in brass.
  const a = p.w ?? 1;
  const end = weapon(ctx, J.hN, a, picks ? 19 : 17, 2, WOOD);
  const nx = Math.cos(a);
  const ny = Math.sin(a);
  const k = picks ? 1.25 : 1;
  ctx.beginPath();
  ctx.moveTo(end.x - nx * 8 * k + Math.sin(a) * 1, end.y - ny * 8 * k);
  ctx.quadraticCurveTo(end.x + Math.sin(a) * 3, end.y - Math.cos(a) * 3, end.x + nx * 9 * k, end.y + ny * 9 * k + 2);
  ctx.lineWidth = picks ? 4.2 : 3.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = picks ? 2.4 : 1.6;
  ctx.strokeStyle = picks ? '#e9eef2' : '#b7bec6';
  ctx.stroke();
  if (picks) {
    ctx.fillStyle = BRASS;
    ctx.fillRect(end.x - 1.6, end.y - 1.6, 3.2, 3.2);
  }
  nearArm(ctx, J);
}

function bladeRig(u, vis, now) {
  if (u.state === 'cheer') return { ...cheer(vis, now), w: -0.2 };
  if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const hit = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    if (a.kind === 'whirl') {
      return {
        lean: 0.12, head: 0, lN: [0.5, -0.4], lF: [-0.5, -0.3], aN: [PI / 2 + 0.1, 0.1], aF: [PI / 2 + 0.3, 0.1],
        w: PI / 2 + 0.2, spin: f,
      };
    }
    if (a.variant === 0) {
      return keys([
        [0, { lean: 0.05, lN: [0.2, -0.1], lF: [-0.2, -0.05], aN: [0.6, 1.1], aF: [0.3, 0.6], w: 0.4 }],
        [hit * 0.85, { lean: -0.14, head: -0.1, lN: [0.25, -0.15], lF: [-0.3, -0.05], aN: [PI - 0.25, 0.25], aF: [0.9, 0.9], w: -2.5 }, 'out'],
        [hit * 1.15, { lean: 0.32, head: 0.15, hipX: 3, lN: [0.75, -0.65], lF: [-0.55, -0.2], aN: [1.6, 0.05], aF: [-0.2, 0.5], w: 2.15 }, 'in'],
        [1, { lean: 0.05, lN: [0.2, -0.1], lF: [-0.2, -0.05], aN: [0.6, 1.1], aF: [0.3, 0.6], w: 0.4 }, 'inOut'],
      ], f);
    }
    return keys([
      [0, { lean: 0.05, lN: [0.2, -0.1], lF: [-0.2, -0.05], aN: [0.6, 1.1], aF: [0.3, 0.6], w: 0.4 }],
      [hit * 0.85, { lean: -0.1, lN: [0.15, -0.1], lF: [-0.35, -0.1], aN: [-0.9, 1.5], aF: [0.9, 0.7], w: -1.2 }, 'out'],
      [hit * 1.15, { lean: 0.28, hipX: 4, lN: [0.7, -0.6], lF: [-0.5, -0.2], aN: [1.75, -0.1], aF: [-0.3, 0.6], w: 1.65 }, 'in'],
      [1, { lean: 0.05, lN: [0.2, -0.1], lF: [-0.2, -0.05], aN: [0.6, 1.1], aF: [0.3, 0.6], w: 0.4 }, 'inOut'],
    ], f);
  }
  const p = locomotion(vis, speedOf(u, vis), 80, now);
  p.aN = [lerp(0.55, 0.7 + Math.sin(vis.walk) * 0.15, p.m), lerp(1.15, 1.0, p.m)];
  p.aF = [lerp(0.25, p.aF[0] * 0.6 + 0.2, p.m), 0.9];
  p.w = lerp(0.35, 0.9, p.m);
  return hitRecoil(p, vis, now);
}

function drawBlade(ctx, J, p, u, col, w, vis) {
  body(ctx, J, w);
  if (has(col, 'armor')) mailShirt(ctx, J, w);
  sash(ctx, J, col.accent);
  // Shield on the far hand: a buckler for the tribes, oval for Romans, round for Persians.
  if (col.faction === 'byzantine' || col.faction === 'carthage') ovalShield(ctx, { x: J.hF.x + 2, y: J.hF.y - 1 }, 6, 10, col, J.lean * 0.5);
  else if (col.faction === 'persian' || col.faction === 'khorasan') roundShield(ctx, { x: J.hF.x + 1.5, y: J.hF.y }, 7.5, col, J.lean, 0.7);
  else if (col.faction === 'nubian') hideShield(ctx, { x: J.hF.x + 2, y: J.hF.y - 1 }, 5.5, 10, J.lean * 0.5);
  else roundShield(ctx, { x: J.hF.x + 1.5, y: J.hF.y }, 6.4, { dark: LEATHER, accent: col.dark }, J.lean, 0.8);
  footHelm(ctx, J, col, 'blade');
  // Crucible steel: the tribes carry curved blades, the empires longer gilded ones.
  const steel = has(col, 'steel');
  const curved = steel && !empire(col);
  const tip = sword(ctx, J.hN, p.w ?? 0.4, steel && !curved ? 28 : 25, curved, steel ? GOLD : BRASS);
  nearArm(ctx, J);
  vis.tip = tip;
}

// The Mubariz: a champion duellist in mail with a white turban-wrapped helmet, a red sash
// and a brass-bossed shield.
function drawMubariz(ctx, J, p, u, col, w, vis) {
  body(ctx, J, w);
  mailShirt(ctx, J, w, '#6e767f');
  sash(ctx, J, '#a3242a');
  roundShield(ctx, { x: J.hF.x + 1.5, y: J.hF.y }, 7.2, { dark: col.dark, accent: GOLD }, J.lean, 0.8);
  turbanHelmet(ctx, J, '#f1ece0', col.accent);
  // Champions' Oath (the Forge): a red band of the sworn champions, its ends streaming behind.
  if (has(col, 'oath')) {
    inHead(ctx, J, (r) => {
      ctx.fillStyle = '#b3262c';
      ctx.fillRect(-r * 1.02, -r * 0.62, r * 2.04, r * 0.34);
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = INK;
      ctx.strokeRect(-r * 1.02, -r * 0.62, r * 2.04, r * 0.34);
      const sway = Math.sin(J.head.x * 0.3 + J.head.y * 0.2) * 1.5;
      line(ctx, [{ x: -r * 1.0, y: -r * 0.45 }, { x: -r * 1.9, y: -r * 0.2 + sway }, { x: -r * 2.6, y: r * 0.25 + sway }], 1.6, '#b3262c');
    });
  }
  const steel = has(col, 'steel');
  vis.tip = sword(ctx, J.hN, p.w ?? 0.4, 27, steel, GOLD);
  nearArm(ctx, J);
}

// The Sapper (Naqqab): desert field engineer behind a curved woven mantlet shield,
// carrying sharpened wooden stakes on his back and a heavy iron mattock.
function sapperRig(u, vis, now) {
  if (u.state === 'cheer') return { ...cheer(vis, now), w: -0.2, sx: 8, sy: -4 };
  if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const hit = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    if (a.kind === 'stakes') {
      return keys([
        [0, { lean: 0.25, head: 0.2, lN: [0.55, -0.8], lF: [-0.45, -0.35], aN: [1.1, 0.5], aF: { x: 10, y: 8, bend: 1 }, w: 1.8, sx: 9, sy: 2 }],
        [hit, { lean: 0.55, head: 0.35, lN: [0.75, -1.15], lF: [-0.55, -0.6], aN: [1.55, 0.25], aF: { x: 12, y: 12, bend: 1 }, w: 2.35, sx: 8, sy: 4 }, 'snap'],
        [1, { lean: 0.2, head: 0.1, lN: [0.35, -0.3], lF: [-0.3, -0.1], aN: [0.7, 0.8], aF: { x: 10, y: 2, bend: 1 }, w: 0.8, sx: 10, sy: 0 }, 'inOut'],
      ], f);
    }
    return keys([
      [0, { lean: 0.16, lN: [0.3, -0.2], lF: [-0.25, -0.1], aN: [0.7, 0.8], aF: { x: 10, y: 1, bend: -1 }, w: 0.7, sx: 10, sy: 0 }],
      [hit * 0.85, { lean: -0.1, head: -0.1, lN: [0.25, -0.2], lF: [-0.35, -0.1], aN: [PI - 0.3, 0.3], aF: { x: 11, y: 2, bend: -1 }, w: -2.3, sx: 11, sy: 1 }, 'out'],
      [hit * 1.15, { lean: 0.36, head: 0.2, hipX: 3, lN: [0.65, -0.65], lF: [-0.45, -0.2], aN: [1.5, 0.15], aF: { x: 11, y: 3, bend: -1 }, w: 2.25, sx: 11, sy: 2 }, 'in'],
      [1, { lean: 0.16, lN: [0.3, -0.2], lF: [-0.25, -0.1], aN: [0.7, 0.8], aF: { x: 10, y: 1, bend: -1 }, w: 0.7, sx: 10, sy: 0 }, 'inOut'],
    ], f);
  }
  const p = locomotion(vis, speedOf(u, vis), 75, now);
  p.lean += 0.12;
  p.aN = [lerp(0.65, 0.75 + Math.sin(vis.walk) * 0.2, p.m), 0.75];
  p.sx = 10.5;
  p.sy = 1;
  p.aF = { x: p.sx - 2, y: p.sy + 2, bend: -1 };
  p.w = lerp(0.55, 0.95, p.m);
  return hitRecoil(p, vis, now);
}

function drawSapper(ctx, J, p, u, col, w) {
  // Bundle of sharpened wooden stakes strapped across the back.
  ctx.save();
  ctx.translate(J.sh.x - 5.5, J.sh.y + 3);
  ctx.rotate(-0.42 + J.lean);
  for (let i = -1; i <= 1; i++) {
    const ox = i * 2.5;
    line(ctx, [{ x: ox, y: 7 }, { x: ox, y: -11 }], 2.4, INK);
    line(ctx, [{ x: ox, y: 6.5 }, { x: ox, y: -10 }], 1.3, '#8b6236');
    ctx.beginPath();
    ctx.moveTo(ox - 1.2, -10);
    ctx.lineTo(ox, -14);
    ctx.lineTo(ox + 1.2, -10);
    ctx.closePath();
    ctx.fillStyle = '#c8aa7a';
    ctx.fill();
  }
  line(ctx, [{ x: -4.2, y: 0 }, { x: 4.2, y: 0 }], 1.6, LEATHER);
  ctx.restore();
  body(ctx, J, w);
  if (has(col, 'armor')) mailShirt(ctx, J, w);
  // Leather engineer's apron over the sash.
  ctx.save();
  ctx.translate(J.hip.x, J.hip.y);
  ctx.rotate(J.lean);
  ctx.fillStyle = '#6c492b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-2, -8);
  ctx.lineTo(4.8, -8);
  ctx.lineTo(6.2, 8.5);
  ctx.lineTo(-0.5, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  sash(ctx, J, col.accent);
  // Desert engineer headwear.
  if (col.faction === 'nubian') linenCap(ctx, J, col.accent);
  else if (empire(col)) feltCap(ctx, J, col.accent, col.faction === 'persian');
  else {
    turban(ctx, J, '#dfd1b0', col.accent);
    if (col.veil) veil(ctx, J, col.veil);
  }
  // Curved reed-and-leather siege mantlet shield on far arm.
  const mx = J.sh.x + (p.sx ?? 10.5);
  const my = J.sh.y + (p.sy ?? 1) + 4;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(J.lean * 0.35 + 0.08);
  ctx.beginPath();
  ctx.moveTo(-3.5, -16);
  ctx.quadraticCurveTo(6.5, -14, 7.5, 0);
  ctx.quadraticCurveTo(6.5, 14, -3.5, 16);
  ctx.lineTo(-5.5, 15);
  ctx.quadraticCurveTo(2.8, 12, 3.6, 0);
  ctx.quadraticCurveTo(2.8, -12, -5.5, -15);
  ctx.closePath();
  ctx.fillStyle = '#ad874e';
  ctx.fill();
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Woven slats + brass iron-banded rim.
  ctx.strokeStyle = '#5c3c1e';
  ctx.lineWidth = 1;
  for (let y = -11; y <= 11; y += 5.5) {
    line(ctx, [{ x: -2.2, y }, { x: 5.5, y }], 1.1, '#5c3c1e');
  }
  ctx.fillStyle = BRASS;
  for (const ry of [-10, 0, 10]) {
    ctx.beginPath();
    ctx.arc(4.2, ry, 1.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // Heavy iron siege mattock / pick-axe.
  const a = p.w ?? 0.6;
  const end = weapon(ctx, J.hN, a, 21, 2.2, WOOD);
  const nx = Math.cos(a);
  const ny = Math.sin(a);
  // Broad chisel blade forward + sharp spike aft.
  ctx.beginPath();
  ctx.moveTo(end.x - nx * 7.5, end.y - ny * 7.5);
  ctx.lineTo(end.x + nx * 8.5, end.y + ny * 8.5);
  ctx.lineTo(end.x + nx * 7.5 - Math.sin(a) * 3.2, end.y + ny * 7.5 + Math.cos(a) * 3.2);
  ctx.lineTo(end.x - nx * 1, end.y - ny * 1);
  ctx.closePath();
  ctx.fillStyle = '#aeb6bf';
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = BRASS;
  ctx.fillRect(end.x - 1.5, end.y - 1.5, 3, 3);
  nearArm(ctx, J);
}

// The Standard-Bearer (Alamdar): carries a tall fluttering army standard with brass finial
// and defends himself with a side shamshir.
function bannerRig(u, vis, now) {
  if (u.state === 'cheer') return { ...cheer(vis, now), w: -0.25, poleLift: 7 };
  if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const hit = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    if (a.kind === 'bannerRally') {
      const k = Math.sin(clamp(f, 0, 1) * PI);
      return {
        lean: -0.1 * k, head: -0.22 * k, lift: k * 2,
        lN: [0.32, -0.14], lF: [-0.28, -0.06],
        aF: { x: 4, y: -14 - k * 5, bend: -1 },
        aN: [lerp(0.6, PI - 0.5, k), 0.35],
        w: lerp(0.45, -0.35, k), poleLift: k * 10,
      };
    }
    return keys([
      [0, { lean: 0.04, lN: [0.22, -0.1], lF: [-0.22, -0.05], aF: { x: 5, y: -4, bend: -1 }, aN: [0.6, 1.0], w: 0.45, poleLift: 0 }],
      [hit * 0.85, { lean: -0.1, lN: [0.25, -0.12], lF: [-0.3, -0.06], aF: { x: 4, y: -6, bend: -1 }, aN: [PI - 0.35, 0.3], w: -2.2, poleLift: 2 }, 'out'],
      [hit * 1.15, { lean: 0.25, hipX: 2.5, lN: [0.65, -0.55], lF: [-0.45, -0.18], aF: { x: 5, y: -3, bend: -1 }, aN: [1.55, 0.1], w: 2.0, poleLift: 1 }, 'in'],
      [1, { lean: 0.04, lN: [0.22, -0.1], lF: [-0.22, -0.05], aF: { x: 5, y: -4, bend: -1 }, aN: [0.6, 1.0], w: 0.45, poleLift: 0 }, 'inOut'],
    ], f);
  }
  const p = locomotion(vis, speedOf(u, vis), 75, now);
  p.lean = lerp(-0.02, 0.08, p.m);
  p.aF = { x: 5.5, y: -4 + Math.sin(vis.walk) * 1.2 * p.m, bend: -1 };
  p.aN = [lerp(0.5, 0.65 + Math.sin(vis.walk) * 0.16, p.m), 1.05];
  p.w = lerp(0.4, 0.85, p.m);
  p.poleLift = Math.sin(now * 2.2 + vis.seed * 4) * 0.8;
  return hitRecoil(p, vis, now);
}

function drawBanner(ctx, J, p, u, col, w, vis, now = 0) {
  // Tall battle standard pole held upright in the far hand.
  const lift = p.poleLift ?? 0;
  const px = J.hF.x + 1.5;
  const bot = { x: px - 1, y: Math.min(-1, J.hF.y + 22 - lift * 0.3) };
  const top = { x: px + 2, y: J.hF.y - 48 - lift };
  line(ctx, [bot, top], 3.4, INK);
  line(ctx, [bot, top], 1.8, '#5a3a1e');
  // Crossbar + waving swallowtail army standard.
  const wv1 = Math.sin(now * 5.2 + vis.seed * 6) * 2.8;
  const wv2 = Math.sin(now * 5.2 + vis.seed * 6 - 1.4) * 3.8;
  ctx.beginPath();
  ctx.moveTo(top.x - 0.5, top.y + 4);
  ctx.quadraticCurveTo(top.x - 14, top.y + 3 + wv1, top.x - 28, top.y + 6 + wv2);
  ctx.lineTo(top.x - 21, top.y + 14.5 + wv2 * 0.75);
  ctx.lineTo(top.x - 28, top.y + 23 + wv2);
  ctx.quadraticCurveTo(top.x - 14, top.y + 22 + wv1 * 0.6, top.x - 0.5, top.y + 21);
  ctx.closePath();
  ctx.fillStyle = col.accent;
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Inner stripe & gold emblem diamond + trim.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(top.x - 2, top.y + 6.2);
  ctx.quadraticCurveTo(top.x - 13, top.y + 5.5 + wv1 * 0.8, top.x - 22, top.y + 8 + wv2 * 0.7);
  ctx.moveTo(top.x - 2, top.y + 18.8);
  ctx.quadraticCurveTo(top.x - 13, top.y + 19.5 + wv1 * 0.5, top.x - 22, top.y + 20.5 + wv2 * 0.7);
  ctx.stroke();
  const cx = top.x - 11;
  const cy = top.y + 13.5 + wv1 * 0.45;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 3.6);
  ctx.lineTo(cx + 3.6, cy);
  ctx.lineTo(cx, cy + 3.6);
  ctx.lineTo(cx - 3.6, cy);
  ctx.closePath();
  ctx.fill();
  // Brass finial spear-point & crescent at top of standard.
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(top.x, top.y - 7);
  ctx.lineTo(top.x + 2.8, top.y - 1);
  ctx.lineTo(top.x, top.y + 3);
  ctx.lineTo(top.x - 2.8, top.y - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Flowing tassel beneath finial.
  line(ctx, [{ x: top.x, y: top.y + 2 }, { x: top.x + 4 + wv1 * 0.4, y: top.y + 10 }], 1.4, GOLD);

  body(ctx, J, w);
  if (has(col, 'armor')) mailShirt(ctx, J, w);
  sash(ctx, J, GOLD);
  if (col.faction === 'byzantine' || col.faction === 'carthage') byzantineHelmet(ctx, J, col.accent, true);
  else if (col.faction === 'persian' || col.faction === 'khorasan') mailVeilHelmet(ctx, J, GOLD);
  else if (col.faction === 'nubian') linenCap(ctx, J, GOLD);
  else turbanHelmet(ctx, J, col.cloth ?? col.accent, GOLD);
  vis.tip = sword(ctx, J.hN, p.w ?? 0.45, 22, !empire(col), GOLD);
  nearArm(ctx, J);
}

function archerAim(u, game) {
  let dist = 260;
  if (u.atk?.aimX != null) dist = Math.abs(u.atk.aimX - u.x);
  else if (u.atk?.target != null) {
    const t = game?.unitMap.get(u.atk.target);
    if (t) dist = Math.abs(t.x - u.x);
  } else if (u.atk?.fort) dist = Math.abs(u.atk.fort.x - u.x) - 170;
  return clamp(0.12 + dist / 900, 0.12, 0.72);
}

function archerRig(u, vis, now, game) {
  if (u.state === 'cheer') return { ...cheer(vis, now), bow: 0, draw: 0, e: 0.8 };
  if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const rel = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    const e = archerAim(u, game);
    const draw = f < 0.12 ? 0 : f < rel ? EASE.out((f - 0.12) / (rel - 0.12)) : Math.max(0, 1 - (f - rel) * 12);
    const raise = clamp(f / 0.14, 0, 1) * (f > 0.85 ? (1 - f) / 0.15 : 1);
    const bowDir = { x: Math.cos(-e), y: Math.sin(-e) };
    const reach = 18;
    const fHand = { x: bowDir.x * reach * (0.55 + raise * 0.45) + 1, y: bowDir.y * reach * raise + (1 - raise) * 12 };
    const pull = 4 + draw * 15;
    const nHand = { x: fHand.x - bowDir.x * pull, y: fHand.y - bowDir.y * pull };
    return {
      lean: -0.02 - e * 0.15, head: -e * 0.4, lN: [0.32, -0.08], lF: [-0.28, -0.04],
      aF: { x: fHand.x, y: fHand.y, bend: -1 }, aN: { x: nHand.x, y: nHand.y, bend: 1 },
      bow: e, draw, nock: f < rel + 0.02 ? 1 : 0, raised: raise,
    };
  }
  const p = locomotion(vis, speedOf(u, vis), 75, now);
  p.aF = [lerp(0.3, 0.25 + Math.sin(vis.walk + PI) * 0.3, p.m), lerp(0.25, 0.3, p.m)];
  p.bow = PI / 2 - 0.3;
  p.draw = 0;
  p.lowered = true;
  return hitRecoil(p, vis, now);
}

function drawArcher(ctx, J, p, u, col, w, vis, now = 0) {
  // Quiver.
  const qx = J.sh.x - 5;
  const qy = J.sh.y + 3;
  ctx.save();
  ctx.translate(qx, qy);
  ctx.rotate(-0.5 + J.lean);
  ctx.fillStyle = LEATHER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.fillRect(-2.8, -8, 5.6, 16);
  ctx.strokeRect(-2.8, -8, 5.6, 16);
  ctx.fillStyle = BRASS;
  ctx.fillRect(-2.8, -3, 5.6, 1.4);
  ctx.fillStyle = col.light;
  ctx.fillRect(-2.5, -12, 1.6, 4);
  ctx.fillRect(0.6, -11, 1.6, 3.5);
  ctx.restore();
  body(ctx, J, w);
  if (has(col, 'armor')) lamellar(ctx, J, w);
  sash(ctx, J, col.dark);
  footHelm(ctx, J, col, 'archer');
  // Composite recurve bow: limbs bend back, tips flick forward.
  const e = p.bow;
  const dir = p.lowered ? { x: Math.cos(e), y: Math.sin(e) } : { x: Math.cos(-e), y: Math.sin(-e) };
  const perp = { x: -dir.y, y: dir.x };
  const h = J.hF;
  const at = (s, f) => ({ x: h.x + perp.x * s + dir.x * f, y: h.y + perp.y * s + dir.y * f });
  const bend = (p.draw ?? 0) * 3;
  const tipT = at(-16, 1.5 - bend * 0.5);
  const tipB = at(16, 1.5 - bend * 0.5);
  const nockT = at(-14, -3.5 - bend);
  const nockB = at(14, -3.5 - bend);
  ctx.beginPath();
  ctx.moveTo(tipT.x, tipT.y);
  const c1 = at(-13, -6 - bend);
  const c2 = at(-5, 5);
  const grip = at(0, 2.5);
  const c3 = at(5, 5);
  const c4 = at(13, -6 - bend);
  ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, grip.x, grip.y);
  ctx.bezierCurveTo(c3.x, c3.y, c4.x, c4.y, tipB.x, tipB.y);
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = '#9a6634';
  ctx.stroke();
  const pullPt = p.draw > 0 ? J.hN : { x: (nockT.x + nockB.x) / 2 - dir.x * 1, y: (nockT.y + nockB.y) / 2 - dir.y * 1 };
  line(ctx, [nockT, pullPt, nockB], 0.8, 'rgba(240,236,222,0.9)');
  if (p.nock && !p.lowered && p.raised > 0.5) {
    const tip = { x: pullPt.x + dir.x * 25, y: pullPt.y + dir.y * 25 };
    line(ctx, [pullPt, tip], 1.4, INK);
    ctx.fillStyle = col.light;
    ctx.fillRect(pullPt.x - 1.5, pullPt.y - 1.5, 3, 3);
    if (has(col, 'bodkin')) {
      // Long steel bodkin point.
      line(ctx, [tip, { x: tip.x + dir.x * 4, y: tip.y + dir.y * 4 }], 2, '#e9eef2');
    }
    if (has(col, 'fire')) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.7 + Math.sin(now * 14.3 + (vis?.seed ?? 0) * 6) * 0.3;
      ctx.drawImage(tipGlowSprite(), tip.x - 7, tip.y - 7, 14, 14);
      ctx.restore();
    }
  }
  nearArm(ctx, J);
}

function shieldRig(u, vis, now) {
  const brace = u.braceT ?? 0;
  let p;
  if (u.state === 'cheer') p = { ...cheer(vis, now), spear: -0.1, sx: 0, sy: -6 };
  else if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const hit = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    p = keys([
      [0, { lean: 0.12, lN: [0.35, -0.3], lF: [-0.3, -0.1], aN: { x: 2, y: 6, bend: 1 }, spear: PI / 2 - 0.15, sx: 10, sy: 0, reach: 0 }],
      [hit * 0.9, { lean: 0.02, lN: [0.3, -0.25], lF: [-0.35, -0.1], aN: { x: -8, y: 4, bend: 1 }, spear: PI / 2 - 0.1, sx: 10, sy: 0, reach: -6 }, 'out'],
      [hit * 1.1, { lean: 0.3, hipX: 3, lN: [0.6, -0.6], lF: [-0.5, -0.2], aN: { x: 16, y: 2, bend: 1 }, spear: PI / 2 - 0.05, sx: 11, sy: 1, reach: 12 }, 'snap'],
      [1, { lean: 0.12, lN: [0.35, -0.3], lF: [-0.3, -0.1], aN: { x: 2, y: 6, bend: 1 }, spear: PI / 2 - 0.15, sx: 10, sy: 0, reach: 0 }, 'inOut'],
    ], f);
  } else {
    p = locomotion(vis, speedOf(u, vis), 0, now);
    p.aN = [0.2 + Math.sin(vis.walk) * 0.15 * p.m, 0.5];
    p.spear = -0.18;
    p.sx = 9;
    p.sy = -2;
  }
  if (brace > 0 && !u.atk) {
    const b = { lean: 0.3, head: 0.05, lN: [0.75, -1.25], lF: [-0.55, -0.55], aN: { x: 4, y: -3, bend: 1 }, spear: PI / 2 - 0.12, sx: 13, sy: 4 };
    p = mix(p, b, EASE.inOut(brace));
  } else if (brace > 0) {
    p.lN = [0.75, -1.1];
    p.lF = [-0.55, -0.5];
    p.sx += 3;
    p.sy += 4;
  }
  p.aF = { x: (p.sx ?? 9) - 2, y: (p.sy ?? -2) + 2, bend: -1 };
  return hitRecoil(p, vis, now);
}

function drawShield(ctx, J, p, u, col, w) {
  body(ctx, J, w);
  if (has(col, 'armor')) mailShirt(ctx, J, w);
  sash(ctx, J, col.accent);
  footHelm(ctx, J, col, 'shield');
  // Shield on the far arm: round and brass-rimmed, a great Roman oval, or Persian wicker.
  const sx = J.sh.x + (p.sx ?? 9);
  const sy = J.sh.y + (p.sy ?? -2) + 8;
  if (col.faction === 'byzantine' || col.faction === 'carthage') ovalShield(ctx, { x: sx + 1, y: sy - 2 }, 9, 17, col, J.lean * 0.4);
  else if (col.faction === 'persian') wickerShield(ctx, { x: sx + 1, y: sy - 3 }, 11, 34, J.lean * 0.4);
  else if (col.faction === 'khorasan') roundShield(ctx, { x: sx + 1, y: sy - 2 }, 15, col, J.lean * 0.4, 0.65);
  else if (col.faction === 'nubian') hideShield(ctx, { x: sx + 1, y: sy - 3 }, 10, 22, J.lean * 0.4);
  else roundShield(ctx, { x: sx + 1, y: sy - 2 }, 14, col, J.lean * 0.4, 0.62);
  // Spear; steel upgrade gives a broad leaf blade.
  const ang = p.spear ?? -0.18;
  const back = 14;
  const base = { x: J.hN.x - Math.sin(ang) * back, y: J.hN.y + Math.cos(ang) * back };
  const tip = weapon(ctx, base, ang, has(col, 'spears') ? 64 : 48, 1.8, WOOD);
  ctx.beginPath();
  const tx = Math.sin(ang);
  const ty = -Math.cos(ang);
  const L = has(col, 'steel') ? 11 : 8;
  const W = has(col, 'steel') ? 4.2 : 3;
  ctx.moveTo(tip.x + tx * L, tip.y + ty * L);
  ctx.quadraticCurveTo(tip.x + tx * 3 - ty * W, tip.y + ty * 3 + tx * W, tip.x - ty * 1.4, tip.y + tx * 1.4);
  ctx.lineTo(tip.x + ty * 1.4, tip.y - tx * 1.4);
  ctx.quadraticCurveTo(tip.x + tx * 3 + ty * W, tip.y + ty * 3 - tx * W, tip.x + tx * L, tip.y + ty * L);
  ctx.fillStyle = STEEL;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
  line(ctx, [{ x: tip.x - tx * 1, y: tip.y - ty * 1 }, { x: tip.x - tx * 3, y: tip.y - ty * 3 }], 2.6, col.accent);
  nearArm(ctx, J);
}

function stormRig(u, vis, now) {
  if (u.state === 'cheer') return { ...cheer(vis, now), staff: 0, glow: 0.6 };
  if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const rel = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    const big = a.kind === 'tempest';
    const pose = keys([
      [0, { lean: 0.02, lN: [0.2, -0.1], lF: [-0.2, -0.05], aN: [0.5, 0.6], aF: [0.2, 0.4], staff: 0.1, glow: 0.3 }],
      [rel * 0.92, { lean: -0.2, head: -0.35, lN: [0.25, -0.1], lF: [-0.3, -0.05], aN: [PI - 0.15, 0.05], aF: big ? [PI - 0.5, 0.1] : [0.7, 0.8], staff: -0.05, glow: 1.6 }, 'out'],
      [rel * 1.08, { lean: 0.3, head: 0.1, hipX: 2, lN: [0.6, -0.5], lF: [-0.45, -0.15], aN: [1.65, -0.1], aF: [-0.3, 0.5], staff: 1.25, glow: 2 }, 'snap'],
      [1, { lean: 0.02, lN: [0.2, -0.1], lF: [-0.2, -0.05], aN: [0.5, 0.6], aF: [0.2, 0.4], staff: 0.1, glow: 0.3 }, 'inOut'],
    ], f);
    return { ...pose, thrown: f > rel && f < 0.9 };
  }
  const p = locomotion(vis, speedOf(u, vis), 0, now);
  p.aN = [0.45 + Math.sin(vis.walk) * 0.1 * p.m, 0.55];
  p.staff = 0.08;
  p.glow = 0.35 + Math.sin(now * 3 + vis.seed * 9) * 0.1;
  return hitRecoil(p, vis, now);
}

// The Naffat: a naphtha thrower in a padded felt hood and leather apron, with a basket
// of clay fire pots on his back. Drawn for every side except the Sa'alik outlaws, whose
// casters are djinn-binders.
function drawNaffat(ctx, J, p, u, col, w, vis, now) {
  const refined = has(col, 'focus');
  const pot = refined ? '#3f8f88' : '#b5653a';
  // Basket of pots on the back.
  const bx = J.sh.x - 7;
  const by = J.sh.y + 6;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(J.lean - 0.2);
  for (const [x, y] of [[-2, -10], [2.5, -11], [0, -14]]) {
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, TAU);
    ctx.fillStyle = pot;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.beginPath();
  rrect(ctx, -5, -9, 10, 15, 2);
  ctx.fillStyle = '#a07d48';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,40,15,0.6)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let y = -6; y < 6; y += 3) {
    ctx.moveTo(-5, y);
    ctx.lineTo(5, y + 1);
  }
  ctx.stroke();
  ctx.restore();
  body(ctx, J, w);
  if (has(col, 'armor')) lamellar(ctx, J, w);
  // Knee-length felt tunic and a leather apron.
  const a = J.lean;
  ctx.save();
  ctx.translate(J.hip.x, J.hip.y);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(-5, -14);
  ctx.lineTo(5, -14);
  ctx.lineTo(8, 9);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fillStyle = '#6f6150';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.5, -10);
  ctx.lineTo(6, -10);
  ctx.lineTo(7.5, 8);
  ctx.lineTo(1.5, 8);
  ctx.closePath();
  ctx.fillStyle = '#6b4426';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  sash(ctx, J, col.accent);
  // Padded hood with a neck flap, and a cloth over the mouth against the fumes.
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.moveTo(r * 0.9, -r * 0.2);
    ctx.quadraticCurveTo(r * 1.1, -r * 1.5, -r * 0.2, -r * 1.45);
    ctx.quadraticCurveTo(-r * 1.5, -r * 1.2, -r * 1.4, r * 0.4);
    ctx.lineTo(-r * 1.6, r * 1.9);
    ctx.lineTo(-r * 0.3, r * 1.4);
    ctx.closePath();
    ctx.fillStyle = col.accent;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.moveTo(-r * 1.2, -r * 0.6);
    ctx.quadraticCurveTo(0, -r * 1.2, r * 0.8, -r * 0.7);
    ctx.stroke();
  });
  veil(ctx, J, '#c9b48a');
  // The pot in the throwing hand, wick alight, until it leaves the hand.
  if (!p.thrown) {
    const h = J.hN;
    ctx.beginPath();
    ctx.arc(h.x, h.y - 2, refined ? 4.2 : 3.8, 0, TAU);
    ctx.fillStyle = pot;
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    const wick = { x: h.x + 0.5, y: h.y - 7 };
    line(ctx, [{ x: h.x, y: h.y - 5.5 }, wick], 1.2, '#3a2a18');
    const g = Math.max(0.3, p.glow ?? 0.3) * (refined ? 1.3 : 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rad = ctx.createRadialGradient(wick.x, wick.y, 0, wick.x, wick.y, 5 + g * 5);
    rad.addColorStop(0, 'rgba(255,230,150,0.95)');
    rad.addColorStop(0.4, 'rgba(255,140,40,0.6)');
    rad.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(wick.x, wick.y, 5 + g * 5, 0, TAU);
    ctx.fill();
    ctx.restore();
    vis.orb = wick;
  }
  nearArm(ctx, J);
}

function drawStorm(ctx, J, p, u, col, w, vis, now) {
  if (col.faction !== 'ember') {
    drawNaffat(ctx, J, p, u, col, w, vis, now);
    return;
  }
  // Long robe from the shoulders to the ankles; the hem flutters.
  const S = speedOf(u, vis);
  const flutter = Math.sin(now * 7 + vis.seed * 3) * 1.4 + Math.sin(vis.walk * 2) * 2 * clamp(S / 40, 0, 1);
  const fx = (J.fN.x + J.fF.x) / 2;
  const fy = Math.max(J.fN.y, J.fF.y) - 5;
  body(ctx, J, w);
  ctx.beginPath();
  ctx.moveTo(J.neck.x - 3, J.neck.y + 1);
  ctx.lineTo(J.neck.x + 3, J.neck.y + 1);
  ctx.quadraticCurveTo(J.hip.x + 7, J.hip.y, fx + 10 + flutter, fy);
  ctx.quadraticCurveTo(fx, fy + 3, fx - 11 - flutter, fy - 1);
  ctx.quadraticCurveTo(J.hip.x - 7, J.hip.y, J.neck.x - 3, J.neck.y + 1);
  ctx.closePath();
  ctx.fillStyle = '#211b26';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Embroidered hem and a stripe down the front.
  ctx.beginPath();
  ctx.moveTo(fx + 10 + flutter, fy);
  ctx.quadraticCurveTo(fx, fy + 3, fx - 11 - flutter, fy - 1);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = col.accent;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx + 8 + flutter, fy - 2.6);
  ctx.quadraticCurveTo(fx, fy + 0.4, fx - 9 - flutter, fy - 3.4);
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = BRASS;
  ctx.stroke();
  line(ctx, [{ x: J.neck.x + 2, y: J.neck.y + 3 }, { x: (J.hip.x + fx) / 2 + 5, y: (J.hip.y + fy) / 2 }], 1.5, BRASS);
  // Deep hood.
  inHead(ctx, J, (r) => {
    ctx.beginPath();
    ctx.moveTo(r * 0.95, r * 0.75);
    ctx.quadraticCurveTo(r * 1.5, -r * 1.2, -r * 0.2, -r * 1.55);
    ctx.quadraticCurveTo(-r * 1.9, -r * 1.2, -r * 1.7, r * 1.6);
    ctx.lineTo(-r * 0.4, r * 1.4);
    ctx.closePath();
    ctx.fillStyle = '#2c2433';
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.95, r * 0.75);
    ctx.quadraticCurveTo(r * 1.5, -r * 1.2, -r * 0.2, -r * 1.55);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = col.accent;
    ctx.stroke();
    ctx.fillStyle = col.bolt;
    ctx.beginPath();
    ctx.arc(r * 0.45, -r * 0.05, 1.2, 0, TAU);
    ctx.fill();
  });
  // Staff with a hook, and a brass oil lamp swinging from it.
  const ang = p.staff ?? 0.1;
  const base = { x: J.hN.x - Math.sin(ang) * 18, y: J.hN.y + Math.cos(ang) * 18 };
  const top = weapon(ctx, base, ang, 46, 2, WOOD_DARK);
  const tx = Math.sin(ang);
  const ty = -Math.cos(ang);
  const hook = { x: top.x + tx * 3 + -ty * 5, y: top.y + ty * 3 + tx * 5 };
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.quadraticCurveTo(top.x + tx * 6 - ty * 1, top.y + ty * 6 + tx * 1, hook.x, hook.y);
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = BRASS;
  ctx.stroke();
  const swing = Math.sin(now * 2.6 + vis.seed * 7) * 0.25 - ang * 0.6;
  const lamp = { x: hook.x + Math.sin(swing) * 7, y: hook.y + Math.cos(swing) * 7 };
  line(ctx, [hook, lamp], 0.9, INK);
  ctx.save();
  ctx.translate(lamp.x, lamp.y);
  ctx.beginPath();
  ctx.moveTo(-4.5, 1);
  ctx.quadraticCurveTo(-4, 5, 1, 4.6);
  ctx.quadraticCurveTo(5, 4.2, 7.5, 1.2);
  ctx.lineTo(4, 1.6);
  ctx.quadraticCurveTo(0, -1.8, -4.5, 1);
  ctx.closePath();
  ctx.fillStyle = BRASS;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
  const flame = { x: lamp.x + 7, y: lamp.y - 0.5 };
  const focus = has(col, 'focus');
  const g = Math.max(0, p.glow ?? 0.3) * (focus ? 1.5 : 1);
  if (focus) {
    // Brass seals: a ring of glowing script-free sigils turns around the lamp.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = col.glow;
    ctx.lineWidth = 1;
    const rot = now * 1.2;
    for (let i = 0; i < 6; i++) {
      const a = rot + (i / 6) * TAU;
      const x = flame.x + Math.cos(a) * 11;
      const y = flame.y + Math.sin(a) * 4 - 2;
      ctx.beginPath();
      ctx.moveTo(x - 1.6, y);
      ctx.lineTo(x, y - 1.6);
      ctx.lineTo(x + 1.6, y);
      ctx.lineTo(x, y + 1.6);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rad = ctx.createRadialGradient(flame.x, flame.y, 0, flame.x, flame.y, 6 + g * 9);
  rad.addColorStop(0, col.bolt);
  rad.addColorStop(0.35, col.glow);
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(flame.x, flame.y, 6 + g * 9, 0, TAU);
  ctx.fill();
  // The bound djinn: a wisp of smoke curling up out of the lamp, with two bright eyes.
  const wob = now * 2.2 + vis.seed * 9;
  const rise = 10 + g * 6;
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const k = i / 6;
    pts.push({ x: flame.x + Math.sin(wob + k * 3.4) * (2 + k * 4), y: flame.y - k * rise - 2 });
  }
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = col.glow;
  ctx.stroke();
  const hd = pts[pts.length - 1];
  ctx.beginPath();
  ctx.arc(hd.x, hd.y - 1, 2.8 + g * 0.6, 0, TAU);
  ctx.fillStyle = col.glow;
  ctx.fill();
  ctx.fillStyle = col.bolt;
  ctx.fillRect(hd.x - 1.6, hd.y - 1.6, 1.1, 1.1);
  ctx.fillRect(hd.x + 0.6, hd.y - 1.6, 1.1, 1.1);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(flame.x, flame.y - 3);
  ctx.quadraticCurveTo(flame.x + 2, flame.y, flame.x, flame.y + 1);
  ctx.quadraticCurveTo(flame.x - 2, flame.y, flame.x, flame.y - 3);
  ctx.fillStyle = col.light;
  ctx.fill();
  nearArm(ctx, J);
  vis.orb = flame;
}

// ---------------------------------------------------------------- camel

function camelRig(u, vis, now) {
  const S = speedOf(u, vis);
  const m = smooth(clamp((S - 2) / 24, 0, 1));
  const g = smooth(clamp((S - 70) / 60, 0, 1));
  const ph = vis.walk * lerp(0.62, 0.5, g);
  // Camels pace at a walk (both legs on one side together) and run with a rotary gallop.
  const walkOff = [0, 0.5, 0.04, 0.54];
  const galOff = [0, 0.16, 0.52, 0.66];
  const legs = [];
  for (let i = 0; i < 4; i++) {
    const q = (ph / TAU + lerp(walkOff[i], galOff[i], g)) * TAU;
    const front = i < 2;
    const A = lerp(0.34, 0.66, g) * m;
    const bend = Math.max(0, Math.cos(q)) * lerp(0.95, 1.55, g) * m;
    const rest = front ? [0.04 * (i ? 1 : -1), 0] : [-0.03 * (i - 2 ? 1 : -1), 0.02];
    legs.push(front ? [rest[0] + A * Math.sin(q), -bend] : [rest[0] + A * Math.sin(q), -bend * 0.85 + rest[1]]);
  }
  let rear = 0;
  if (u.stun > 0) rear = Math.min(1, u.stun * 2);
  const breathe = Math.sin(now * 1.6 + vis.seed * 5) * 0.5;
  const bob = m * Math.sin(ph * 2) * lerp(1.1, 2.6, g) + breathe * (1 - m);
  const neck = m * Math.sin(ph * 2 + 0.7) * lerp(0.08, 0.14, g) + g * 0.2 + Math.sin(now * 0.9 + vis.seed * 3) * 0.05 * (1 - m);
  return { legs, bob, rear, neck, tail: Math.sin(ph) * (0.15 + g * 0.3) + Math.sin(now * 2 + vis.seed) * 0.12, g, m };
}

// A mount's leg: outlined, thick above and slim below, lit down one side.
function mountLeg(ctx, r, k, f, wa, wb, coat, far) {
  const c = far ? shade(coat, 0.42) : coat;
  line(ctx, [r, k], wa + 1.8, INK);
  line(ctx, [k, f], wb + 1.8, INK);
  line(ctx, [r, k], wa, c);
  line(ctx, [k, f], wb, c);
  if (far || !light.fine) return;
  const o = _rimDir * 0.28;
  line(ctx, [{ x: r.x + wa * o, y: r.y + 4 }, { x: k.x + wa * o * 0.8, y: k.y - 1 }], wa * 0.24, lit(coat, 0.3));
  line(ctx, [{ x: k.x - wb * o, y: k.y + 1 }, { x: f.x - wb * o, y: f.y }], wb * 0.4, shade(coat, 0.32));
}

function drawCamel(ctx, H, col) {
  const y0 = -44 + H.bob;
  const coat = col.coat ?? (col.faction === 'ember' ? '#76523a' : '#8f6540');
  _coat = coat;
  ctx.save();
  if (H.rear) {
    ctx.translate(-16, -2);
    ctx.rotate(-0.4 * H.rear);
    ctx.translate(16, 2);
  }
  const lg = H.lunge ?? 0;
  if (lg) ctx.translate(lg, 0);
  const roots = [{ x: 14, y: y0 + 2 }, { x: 10, y: y0 + 2 }, { x: -13, y: y0 + 2 }, { x: -17, y: y0 + 2 }];
  const drawLeg = (i, far) => {
    const r = roots[i];
    const [a, b] = H.legs[i];
    const k = add(r, down(a, 21));
    const f = add(k, down(a + b, 20));
    mountLeg(ctx, r, k, f, i < 2 ? 4.8 : 5.8, 3.1, coat, far);
    // A callused knee and a broad, soft foot.
    ctx.beginPath();
    ctx.ellipse(k.x, k.y, 2.7, 3, 0, 0, TAU);
    ctx.fillStyle = far ? shade(coat, 0.5) : shade(coat, 0.16);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(f.x + 1.4, f.y + 0.3, 4.1, 2, 0, 0, TAU);
    ctx.fillStyle = shade(coat, far ? 0.55 : 0.3);
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
  };
  drawLeg(1, true);
  drawLeg(3, true);
  // Tail, tufted.
  const ta = H.tail;
  const tail = { x: -24 - ta * 4, y: y0 + 11 };
  for (const [wd, c] of [[3.6, INK], [2, coat]]) {
    ctx.beginPath();
    ctx.moveTo(-20, y0 - 3);
    ctx.quadraticCurveTo(-26 - ta * 2, y0 + 2, tail.x, tail.y);
    ctx.lineWidth = wd;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
  line(ctx, [tail, { x: tail.x - ta * 2, y: tail.y + 4 }], 3.4, INK);
  // One outline round barrel, hump, neck and head.
  const n = H.neck;
  const p3 = { x: 33 + n * 6, y: y0 - 28 + n * 10 };
  const mz = { x: p3.x + 12, y: p3.y + 4.4 };
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-22.5, y0 - 2);
    ctx.bezierCurveTo(-22, y0 - 10, -17, y0 - 9.5, -14.5, y0 - 10);
    ctx.bezierCurveTo(-10.5, y0 - 25, 5, y0 - 25, 9.5, y0 - 9);
    ctx.quadraticCurveTo(13, y0 - 8.4, 16.5, y0 - 6);
    ctx.bezierCurveTo(24.5, y0 - 4 + n * 4, 23.4 + n * 4, y0 - 16 + n * 8, p3.x - 4.4, p3.y - 1.4);
    ctx.lineTo(p3.x - 4.6, p3.y - 6.2);
    ctx.lineTo(p3.x - 0.6, p3.y - 3.6);
    ctx.quadraticCurveTo(p3.x + 5, p3.y - 4.6, mz.x + 0.6, mz.y - 2.6);
    ctx.quadraticCurveTo(mz.x + 3, mz.y - 0.4, mz.x + 1, mz.y + 2);
    ctx.quadraticCurveTo(mz.x + 0.4, mz.y + 4.4, mz.x - 3.4, mz.y + 3.6);
    ctx.quadraticCurveTo(p3.x + 4.4, p3.y + 6, p3.x + 2.4, p3.y + 5.4);
    ctx.bezierCurveTo(31 + n * 4, y0 - 14 + n * 8, 33, y0 + 3 + n * 3, 18, y0 + 5.4);
    ctx.bezierCurveTo(10, y0 + 9.6, -12, y0 + 9.6, -18, y0 + 6);
    ctx.quadraticCurveTo(-22.6, y0 + 4, -22.5, y0 - 2);
    ctx.closePath();
  };
  shape();
  ctx.fillStyle = coat;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shade(coat, 0.34);
  ctx.beginPath();
  ctx.ellipse(-1, y0 + 9.6, 26, 7.4, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(p3.x + 4, p3.y + 7);
  ctx.bezierCurveTo(28 + n * 4, y0 - 14 + n * 8, 28, y0 + 1, 16, y0 + 2);
  ctx.lineTo(34, y0 + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = lit(coat, 0.24);
  ctx.beginPath();
  ctx.ellipse(-3, y0 - 21, 9, 4.6, 0, 0, TAU);
  ctx.fill();
  if (light.fine) {
    // Shaggy hair down the throat, shoulder and haunch.
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const x = lerp(31 + n * 5, 20, k / 5);
      const y = lerp(p3.y + 9, y0 + 3, k / 5);
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 0.6, y + 2.6, x - 1.4, y + 4.4);
    }
    ctx.moveTo(12, y0 - 5);
    ctx.quadraticCurveTo(17, y0, 13.4, y0 + 6);
    ctx.moveTo(-14, y0 - 4);
    ctx.quadraticCurveTo(-19, y0, -15.4, y0 + 6);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = shade(coat, 0.46);
    ctx.stroke();
  }
  ctx.restore();
  shape();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // A heavy-lidded eye, a nostril, a long mouth.
  ctx.fillStyle = '#1b120c';
  ctx.beginPath();
  ctx.ellipse(p3.x + 3.6, p3.y - 0.2, 1.4, 1.1, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,246,224,0.9)';
  ctx.fillRect(p3.x + 3.8, p3.y - 0.8, 0.7, 0.6);
  line(ctx, [{ x: p3.x + 1.8, y: p3.y - 1.6 }, { x: p3.x + 5.4, y: p3.y - 1.2 }], 0.9, INK);
  line(ctx, [{ x: mz.x + 0.4, y: mz.y - 0.8 }, { x: mz.x - 0.8, y: mz.y - 0.2 }], 0.9, INK);
  line(ctx, [{ x: mz.x + 0.8, y: mz.y + 1.7 }, { x: mz.x - 4.6, y: mz.y + 1.7 }], 0.8, shade(coat, 0.62));
  const muzzle = { x: mz.x - 1, y: mz.y - 0.4 };
  drawLeg(0, false);
  drawLeg(2, false);
  // Saddle cloth over the hump: woven bands, a gold cord, tassels that swing.
  const cloth = () => {
    ctx.beginPath();
    ctx.moveTo(-15, y0 - 8);
    ctx.bezierCurveTo(-11, y0 - 26, 6, y0 - 26, 10.6, y0 - 8);
    ctx.lineTo(10, y0 + 8);
    ctx.quadraticCurveTo(-2, y0 + 10, -14.4, y0 + 8);
    ctx.closePath();
  };
  for (let i = 0; i < 6; i++) {
    const tx = -12.6 + i * 4.3;
    line(ctx, [{ x: tx, y: y0 + 8 }, { x: tx - H.g * 2, y: y0 + 13 }], 2.4, INK);
    line(ctx, [{ x: tx, y: y0 + 8 }, { x: tx - H.g * 2, y: y0 + 12.6 }], 1.3, GOLD);
  }
  cloth();
  ctx.fillStyle = col.accent;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = col.dark;
  ctx.fillRect(-18, y0 + 1, 32, 5.4);
  ctx.fillRect(-18, y0 - 11, 32, 2.2);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-18, y0 - 0.2, 32, 1.1);
  ctx.fillRect(-18, y0 + 6.2, 32, 1);
  if (light.fine) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      ctx.moveTo(-16 + i * 4, y0 + 5.4);
      ctx.lineTo(-14 + i * 4, y0 + 2);
      ctx.lineTo(-12 + i * 4, y0 + 5.4);
    }
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(14,8,10,0.28)';
  ctx.fillRect(_rimDir > 0 ? -18 : 2, y0 - 28, 12, 40);
  ctx.restore();
  cloth();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Camel Barding (the Forge): a quilted red blanket sewn with rows of iron plates over the
  // chest and flank.
  if (has(col, 'barding')) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-19, y0 + 1);
    ctx.quadraticCurveTo(-18, y0 + 9, -10, y0 + 10);
    ctx.lineTo(16, y0 + 10);
    ctx.quadraticCurveTo(22, y0 + 6, 21, y0 - 3);
    ctx.lineTo(13, y0 - 6);
    ctx.lineTo(-17, y0 - 4);
    ctx.closePath();
    ctx.fillStyle = '#8f2a24';
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = '#8d949c';
    ctx.strokeStyle = 'rgba(20,14,10,0.75)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let r = 0; r < 3; r++) {
      for (let k = 0; k < 11; k++) {
        const px = -19 + k * 3.8 + (r % 2) * 1.9;
        const py = y0 - 4 + r * 4.2;
        ctx.rect(px, py, 3.2, 3.6);
      }
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-19, y0 + 1);
    ctx.quadraticCurveTo(-18, y0 + 9, -10, y0 + 10);
    ctx.lineTo(16, y0 + 10);
    ctx.quadraticCurveTo(22, y0 + 6, 21, y0 - 3);
    ctx.stroke();
    line(ctx, [{ x: -10, y: y0 + 10.5 }, { x: 16, y: y0 + 10.5 }], 1.4, GOLD);
  }
  // The saddle's wooden horns, and a skin of water behind.
  ctx.beginPath();
  ctx.ellipse(-15, y0 - 5, 3.2, 5.4, 0.35, 0, TAU);
  ctx.fillStyle = '#6b4a30';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  for (const [x, dx] of [[-9, -2.4], [6, 2.4]]) {
    line(ctx, [{ x, y: y0 - 18 }, { x: x + dx, y: y0 - 27 }], 4, INK);
    line(ctx, [{ x, y: y0 - 18 }, { x: x + dx, y: y0 - 27 }], 2.3, WOOD);
    ctx.beginPath();
    ctx.arc(x + dx, y0 - 27.4, 1.7, 0, TAU);
    ctx.fillStyle = BRASS;
    ctx.fill();
  }
  // Halter, with a tassel under the jaw.
  line(ctx, [{ x: mz.x - 3.4, y: mz.y - 2.6 }, { x: mz.x - 3.8, y: mz.y + 3 }], 1.5, col.accent);
  line(ctx, [{ x: mz.x - 3.6, y: mz.y }, { x: p3.x - 1.6, y: p3.y + 1.4 }], 1.4, col.accent);
  line(ctx, [{ x: p3.x + 1, y: p3.y - 3.4 }, { x: p3.x - 0.4, y: p3.y + 5 }], 1.4, col.accent);
  line(ctx, [{ x: p3.x - 0.4, y: p3.y + 5 }, { x: p3.x - 1 - H.g, y: p3.y + 10 }], 1.7, GOLD);
  ctx.restore();
  return { seat: { x: -2 + lg, y: y0 - 23 }, rein: { x: muzzle.x - 3 + lg, y: muzzle.y } };
}

// ---------------------------------------------------------------- horse

function horseRig(u, vis, now) {
  const S = speedOf(u, vis);
  const m = smooth(clamp((S - 2) / 24, 0, 1));
  const g = smooth(clamp((S - 80) / 60, 0, 1));
  const ph = vis.walk * lerp(0.75, 0.55, g);
  const walkOff = [0, 0.5, 0.25, 0.75];
  const galOff = [0, 0.18, 0.55, 0.7];
  const legs = [];
  for (let i = 0; i < 4; i++) {
    const q = (ph / TAU + lerp(walkOff[i], galOff[i], g)) * TAU;
    const front = i < 2;
    const A = lerp(0.42, 0.75, g) * m;
    const bend = Math.max(0, Math.cos(q)) * lerp(0.9, 1.6, g) * m;
    const rest = front ? 0.05 * (i ? 1 : -1) : -0.05 * (i === 3 ? 1 : -1);
    legs.push(front ? [rest + A * Math.sin(q), bend + 0.02] : [rest + A * Math.sin(q), -bend - 0.02]);
  }
  let rear = 0;
  if (u.stun > 0) rear = Math.min(1, u.stun * 2);
  const bob = m * Math.sin(ph * 2) * lerp(1, 2.4, g) + Math.sin(now * 1.8 + vis.seed * 5) * 0.4 * (1 - m);
  return { legs, bob, rear, g, m, tail: Math.sin(ph) * lerp(0.2, 0.5, g) + Math.sin(now * 2 + vis.seed) * 0.15, neck: g * 0.25 };
}

function drawHorse(ctx, H, look) {
  const coat = !look.coat || look.coat === INK ? '#33291f' : look.coat;
  _coat = coat;
  const mane = look.mane ?? INK;
  const y0 = -30 + H.bob;
  ctx.save();
  if (H.rear) {
    ctx.translate(-14, -2);
    ctx.rotate(-0.45 * H.rear);
    ctx.translate(14, 2);
  }
  if (H.lunge) ctx.translate(H.lunge, 0);
  const hip = { x: -15, y: y0 };
  const wither = { x: 13, y: y0 - 3 };
  const roots = [{ x: wither.x, y: wither.y + 6 }, { x: wither.x - 3, y: wither.y + 6 }, { x: hip.x + 2, y: hip.y + 5 }, { x: hip.x + 5, y: hip.y + 5 }];
  // Legs: muscled forearm or gaskin, slim cannon bone, feathered fetlock and hoof.
  const drawLeg = (i, far) => {
    const r = roots[i];
    const front = i < 2;
    const [a, b] = H.legs[i];
    const k = add(r, down(a, 13));
    const f = add(k, down(a + b, 12.6));
    mountLeg(ctx, r, k, f, front ? 4.9 : 6.2, 2.7, coat, far);
    line(ctx, [{ x: f.x - 0.4, y: f.y - 2.4 }, { x: f.x - 0.2, y: f.y - 0.6 }], 3.6, far ? shade(coat, 0.6) : mane);
    ctx.beginPath();
    ctx.moveTo(f.x - 1.6, f.y - 1);
    ctx.lineTo(f.x + 2.2, f.y - 0.8);
    ctx.lineTo(f.x + 3.6, f.y + 2);
    ctx.lineTo(f.x - 2, f.y + 2);
    ctx.closePath();
    ctx.fillStyle = far ? '#1a1512' : '#4a3d31';
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = INK;
    ctx.stroke();
  };
  drawLeg(1, true);
  drawLeg(3, true);
  // Tail: a flowing switch of hair.
  const ta = H.tail;
  ctx.lineCap = 'round';
  for (const [grow, c] of [[1.6, INK], [0, mane]]) {
    ctx.strokeStyle = c;
    for (let q = 0; q < 3; q++) {
      ctx.beginPath();
      ctx.moveTo(hip.x - 6, hip.y - 4);
      ctx.quadraticCurveTo(hip.x - 15 - q, hip.y + ta * 6 + q, hip.x - 15 - ta * 6 - q * 1.6, hip.y + 13 + q * 2);
      ctx.lineWidth = 3 - q * 0.5 + grow;
      ctx.stroke();
    }
  }
  if (light.fine) {
    ctx.beginPath();
    ctx.moveTo(hip.x - 7, hip.y - 3);
    ctx.quadraticCurveTo(hip.x - 15, hip.y + ta * 6, hip.x - 15.6 - ta * 6, hip.y + 11);
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = 'rgba(255,240,214,0.28)';
    ctx.stroke();
  }
  // Rump, barrel, chest, neck and head in one line.
  const nb = H.neck;
  const poll = { x: wither.x + 12 + nb * 4, y: wither.y - 16 + nb * 8 };
  const muzzle = { x: poll.x + 11 + nb * 3, y: poll.y + 8 + nb * 2 };
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(hip.x - 6.6, hip.y - 3);
    ctx.bezierCurveTo(hip.x - 5, hip.y - 10.6, hip.x + 4, hip.y - 10, hip.x + 9, hip.y - 7.4);
    ctx.quadraticCurveTo(-1, y0 - 6.4, wither.x - 7, wither.y - 4.4);
    ctx.quadraticCurveTo(wither.x + 2, poll.y + 3, poll.x - 2.6, poll.y - 1.8);
    ctx.lineTo(poll.x + 0.2, poll.y - 7);
    ctx.lineTo(poll.x + 2.4, poll.y - 2.6);
    ctx.quadraticCurveTo(poll.x + 7, poll.y + 0.4, muzzle.x + 1.2, muzzle.y - 1.8);
    ctx.quadraticCurveTo(muzzle.x + 3, muzzle.y + 1, muzzle.x + 0.4, muzzle.y + 2.8);
    ctx.quadraticCurveTo(muzzle.x - 2, muzzle.y + 3.6, muzzle.x - 3.4, muzzle.y + 2);
    ctx.quadraticCurveTo(poll.x + 5.4, poll.y + 8.6, poll.x + 2, poll.y + 6);
    ctx.quadraticCurveTo(wither.x + 12.6, wither.y + 1, wither.x + 7, wither.y + 5);
    ctx.quadraticCurveTo(wither.x + 6.4, wither.y + 11.4, wither.x - 2, wither.y + 11);
    ctx.quadraticCurveTo(-3, y0 + 9.4, hip.x + 8, hip.y + 5.6);
    ctx.bezierCurveTo(hip.x + 1, hip.y + 9.6, hip.x - 8.6, hip.y + 7, hip.x - 6.6, hip.y - 3);
    ctx.closePath();
  };
  shape();
  ctx.fillStyle = coat;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shade(coat, 0.36);
  ctx.beginPath();
  ctx.ellipse(-1, y0 + 9.4, 25, 6.6, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(poll.x + 2, poll.y + 6);
  ctx.quadraticCurveTo(wither.x + 8, wither.y - 2, wither.x + 1, wither.y + 4);
  ctx.lineTo(wither.x + 14, wither.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = lit(coat, 0.26);
  ctx.beginPath();
  ctx.ellipse(hip.x + 0.4, hip.y - 6, 6, 3, -0.15, 0, TAU);
  ctx.ellipse(wither.x + 3, wither.y - 4, 2.6, 6, 0.75, 0, TAU);
  ctx.fill();
  if (light.fine) {
    ctx.beginPath();
    ctx.moveTo(hip.x + 6, hip.y - 4);
    ctx.quadraticCurveTo(hip.x + 8.6, hip.y + 1, hip.x + 4.6, hip.y + 6);
    ctx.moveTo(wither.x - 2, wither.y - 1);
    ctx.quadraticCurveTo(wither.x + 5, wither.y + 3, wither.x + 1, wither.y + 9);
    ctx.moveTo(poll.x + 1.4, poll.y + 5.4);
    ctx.quadraticCurveTo(poll.x + 5, poll.y + 6.4, poll.x + 5.4, poll.y + 3);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = shade(coat, 0.5);
    ctx.stroke();
  }
  // A darker muzzle.
  ctx.fillStyle = shade(coat, 0.45);
  ctx.beginPath();
  ctx.arc(muzzle.x + 0.6, muzzle.y + 0.8, 2.8, 0, TAU);
  ctx.fill();
  ctx.restore();
  shape();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Eye and nostril.
  ctx.fillStyle = '#120c08';
  ctx.beginPath();
  ctx.ellipse(poll.x + 4.6, poll.y + 1.9, 1.15, 0.95, 0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,246,224,0.9)';
  ctx.fillRect(poll.x + 4.7, poll.y + 1.3, 0.6, 0.6);
  ctx.fillStyle = '#0f0a07';
  ctx.beginPath();
  ctx.arc(muzzle.x + 0.9, muzzle.y + 0.2, 0.6, 0, TAU);
  ctx.fill();
  // Mane in locks along the crest, and a forelock.
  for (const [grow, c] of [[1.4, INK], [0, mane]]) {
    ctx.strokeStyle = c;
    for (let i = 0; i < 7; i++) {
      const k = i / 6;
      const x = lerp(wither.x - 4, poll.x - 0.6, k);
      const y = lerp(wither.y - 5, poll.y - 2.6, k) + Math.sin(k * PI) * 2.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 2.4, y + 0.6 + H.g, x - 3.6 - H.g * 3, y + 4.6 - H.g * 1.5);
      ctx.lineWidth = 2 + grow;
      ctx.stroke();
    }
  }
  line(ctx, [{ x: poll.x + 1.4, y: poll.y - 3.4 }, { x: poll.x + 4.4 - H.g, y: poll.y + 0.4 }], 1.6, mane);
  drawLeg(0, false);
  drawLeg(2, false);
  if (look.barding) {
    // Scale barding over the body and neck of the armoured horse.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(hip.x - 6, hip.y - 7);
    ctx.lineTo(wither.x + 2, wither.y - 6);
    ctx.lineTo(poll.x - 2, poll.y - 1);
    ctx.lineTo(poll.x + 3, poll.y + 5);
    ctx.lineTo(wither.x + 7, wither.y + 9);
    ctx.lineTo(hip.x - 6, hip.y + 7);
    ctx.closePath();
    ctx.fillStyle = look.barding;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let x = hip.x - 6; x < poll.x + 4; x += 3.2) {
      for (let y = poll.y - 4, row = 0; y < hip.y + 8; y += 3, row++) {
        const sx = x + (row % 2) * 1.6;
        ctx.moveTo(sx + 1.5, y);
        ctx.arc(sx, y, 1.5, 0, PI);
      }
    }
    ctx.stroke();
    ctx.restore();
    // Chamfron over the face.
    line(ctx, [{ x: poll.x + 1, y: poll.y + 1 }, { x: muzzle.x - 2, y: muzzle.y - 0.5 }], 2.4, '#9aa1a9');
  }
  // Saddle cloth, high-backed saddle and a stirrup.
  ctx.beginPath();
  ctx.moveTo(-9, y0 - 6);
  ctx.lineTo(8, y0 - 7);
  ctx.lineTo(7, y0 + 7);
  ctx.quadraticCurveTo(-1, y0 + 9, -8, y0 + 7);
  ctx.closePath();
  ctx.fillStyle = look.cloth;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = look.trim;
  ctx.fillRect(-8, y0 + 4.6, 15, 1.8);
  if (look.tassels) for (let i = 0; i < 4; i++) line(ctx, [{ x: -6 + i * 4, y: y0 + 7.5 }, { x: -6 + i * 4 - H.g * 1.5, y: y0 + 10.5 }], 1.1, look.trim);
  ctx.beginPath();
  ctx.moveTo(-7, y0 - 6);
  ctx.quadraticCurveTo(-8, y0 - 11, -5.5, y0 - 11.5);
  ctx.lineTo(4, y0 - 7.5);
  ctx.quadraticCurveTo(6.5, y0 - 11, 7.5, y0 - 8);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#4a3220';
  ctx.stroke();
  line(ctx, [{ x: 0, y: y0 - 6 }, { x: 1, y: y0 + 9 }], 0.8, '#3a2a18');
  // Bridle.
  ctx.strokeStyle = look.trim;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(poll.x - 0.5, poll.y + 0.5);
  ctx.lineTo(muzzle.x - 2.5, muzzle.y + 0.6);
  ctx.moveTo(poll.x + 1.5, poll.y - 1);
  ctx.lineTo(poll.x + 3.5, poll.y + 5.5);
  ctx.stroke();
  ctx.restore();
  return { seat: { x: -2 + (H.lunge ?? 0), y: y0 - 7 }, rein: { x: muzzle.x - 3 + (H.lunge ?? 0), y: muzzle.y } };
}

// ---------------------------------------------------------------- riders

// How a rider and mount look: the faction's cavalry, the Mobile Guard, or a hero.
const HERO_LOOK = {
  khalid: { coat: INK, mane: '#2a2420', cloth: '#1d3f7c', trim: GOLD, tassels: true, head: 'turbanHelmet', cloth2: '#f4efe2', band: GOLD, armour: true, cloak: '#8c1f1f', lining: '#3a0d0d', weapon: 'sword', majestic: true },
  qaqa: { coat: '#8e8679', coatFar: '#6c665c', mane: '#d9d2c4', cloth: '#7a4a1c', trim: GOLD, tassels: true, head: 'turbanHelmet', cloth2: '#e3a53a', band: '#7a4a1c', armour: true, cloak: '#3f5f2a', lining: '#1f3315', weapon: 'sword', majestic: true },
  khawlah: { coat: INK, mane: '#2a2420', cloth: '#1a1714', trim: '#c9973f', tassels: true, head: 'shroud', cloth2: '#141210', band: '#c9973f', armour: false, cloak: '#141210', lining: '#5a1414', weapon: 'sword', majestic: true },
  dirar: { coat: '#6b4a2c', coatFar: '#4e3520', mane: INK, cloth: '#a3242a', trim: GOLD, head: 'turban', cloth2: '#e9e1cf', band: '#a3242a', armour: false, cloak: '#a3242a', lining: '#4a0f12', weapon: 'sword', majestic: true },
  muthanna: { coat: '#4a3020', coatFar: '#36231a', mane: INK, cloth: '#1d3f7c', trim: GOLD, tassels: true, head: 'turbanHelmet', cloth2: '#3b2c1c', band: GOLD, armour: true, cloak: '#2a4a6a', lining: '#122233', weapon: 'lance', pennant: GOLD, majestic: true },
  amr: { coat: '#8a5a32', coatFar: '#66421f', mane: INK, cloth: '#1d3f7c', trim: GOLD, tassels: true, head: 'turbanHelmet', cloth2: '#f1ece0', band: GOLD, armour: true, cloak: '#c9a14a', lining: '#5a3c10', weapon: 'sword', majestic: true },
  abdallah: { coat: '#e2dccd', coatFar: '#b9b2a2', mane: '#7a7266', cloth: '#1d3f7c', trim: GOLD, head: 'turban', cloth2: '#f1ece0', band: '#1d3f7c', armour: false, cloak: '#2b2420', lining: '#7a1418', weapon: 'lance', pennant: GOLD, majestic: true },
  hashim: { coat: INK, mane: '#2a2420', cloth: '#5a2a14', trim: GOLD, tassels: true, head: 'turbanHelmet', cloth2: '#2b2420', band: GOLD, armour: true, cloak: '#7a3a14', lining: '#2a1208', weapon: 'sword', majestic: true },
  numan: { coat: '#6b4a2c', coatFar: '#4e3520', mane: INK, cloth: '#1d3f7c', trim: GOLD, tassels: true, head: 'turbanHelmet', cloth2: '#efe7d6', band: '#9e2a2a', armour: true, cloak: '#7a2a24', lining: '#3e1210', weapon: 'sword', majestic: true },
  hudhayfa: { coat: '#5b3a22', coatFar: '#43291a', mane: INK, cloth: '#1d3f7c', trim: GOLD, tassels: true, head: 'turbanHelmet', cloth2: '#e9e1cf', band: '#1d3f7c', armour: true, cloak: '#245a8a', lining: '#0f2a44', weapon: 'sword', majestic: true },
  ahnaf: { coat: '#6e4526', coatFar: '#4d2f1a', mane: INK, cloth: '#1d3f7c', trim: GOLD, tassels: true, head: 'turbanHelmet', cloth2: '#233554', band: '#f0e6d2', armour: true, cloak: '#dfd3bc', lining: '#8c6b3b', weapon: 'sword', majestic: true },
};

// Enemy commanders: distinct mounts, cloaks and helmets.
const COMMANDER_LOOK = {
  hormozd: { coat: '#2b1f18', coatFar: '#1d1512', mane: INK, barding: '#46195e', cloth: '#b552e6', trim: GOLD, tassels: true, head: 'mailveil', armour: true, cloak: '#5c1d6e', weapon: 'sword' },
  rostam: { coat: '#e4dccb', coatFar: '#bdb4a2', mane: '#8a7f6c', barding: '#b08a3e', cloth: '#7a2a9a', trim: GOLD, tassels: true, head: 'mailveil', armour: true, cloak: '#3a1450', weapon: 'sword' },
  theodore: { coat: '#5b3a22', coatFar: '#43291a', mane: INK, barding: '#8a9099', cloth: '#e8343c', trim: GOLD, head: 'byzGilded', armour: true, cloak: '#7a1418', lining: '#c9973f', weapon: 'sword' },
  // As in his portrait: a bay horse and a crimson cloak lined in gold.
  vahan: { coat: '#6e4526', coatFar: '#4d2f1a', mane: INK, barding: '#a3a9b0', cloth: '#6a1016', trim: GOLD, tassels: true, head: 'byzGilded', armour: true, cloak: '#8c1a1f', lining: '#c9973f', weapon: 'sword' },
  jabalah: { cloth: '#7a1418', trim: GOLD, head: 'turbanHelmet', cloth2: '#c9973f', band: '#7a1418', armour: true, cloak: '#7a1418', weapon: 'sword' },
  george: { coat: '#6b4a2c', coatFar: '#4e3520', mane: INK, barding: '#8a9099', cloth: '#e8343c', trim: GOLD, head: 'byz', armour: true, cloak: '#a3242a', lining: '#c9973f', weapon: 'sword' },
  qalidurut: { coat: '#f0ebe0', coatFar: '#c9c2b2', mane: '#8a7f6c', cloth: '#2fb36b', trim: GOLD, tassels: true, head: 'turban', cloth2: '#f1ece0', band: GOLD, armour: false, cloak: '#0f5a33', lining: '#c9a14a', weapon: 'sword' },
  khurrazad: { coat: '#3b2a20', coatFar: '#2b1f18', mane: INK, barding: '#46195e', cloth: '#b552e6', trim: GOLD, tassels: true, head: 'mailveil', armour: true, cloak: '#46195e', weapon: 'sword' },
  mardanshah: { coat: '#2b1f18', coatFar: '#1d1512', mane: INK, barding: '#6a2a7a', cloth: '#d07ae8', trim: GOLD, tassels: true, head: 'mailveil', armour: true, cloak: '#2a0f3a', lining: '#c9973f', weapon: 'sword' },
  gregory: { coat: '#5b3a22', coatFar: '#422818', mane: INK, barding: '#b89448', cloth: '#b8326a', trim: GOLD, tassels: true, head: 'byzGilded', plume: '#8e2a66', armour: true, cloak: '#6b1840', lining: '#e2b858', weapon: 'sword' },
  mahoe: { coat: '#3d281c', coatFar: '#2a1a12', mane: INK, barding: '#1b6d64', cloth: '#1fb5a3', trim: GOLD, tassels: true, head: 'mailveil', armour: true, cloak: '#d8a23e', lining: '#0e5850', weapon: 'sword' },
};

// What the named riders wear under their mail and cloaks.
const named = (tunic, sleeves, trim, o = {}) => ({ tunic, sleeves, trim, stripe: trim, pattern: 'kaftan', trousers: '#8a7452', boots: '#4a2e1c', bootTop: 0.2, bracers: BRASS, collar: trim, skirt: 12, ...o });
const NAMED_KIT = {
  khalid: named('#8c1f1f', '#efe6d2', GOLD), qaqa: named('#3f5f2a', '#e6d9b8', '#e3a53a'),
  // She rode in black from head to foot, and no one knew who she was.
  khawlah: named('#25201c', '#25201c', '#8f6d2e', { trousers: '#1b1714', boots: '#120e0c', collar: '#25201c', pattern: null, bracers: null }),
  // Dirar threw off his armour, and his shirt with it, to fight.
  dirar: { tunic: null, sleeves: null, trousers: '#a3242a', boots: '#4a2e1c', bootTop: 0.3, bracers: BRASS, collar: null, skirt: 8 },
  muthanna: named('#2a4a6a', '#d9c9a2', GOLD), amr: named('#c9a14a', '#f1ece0', '#1d3f7c'), abdallah: named('#f1ece0', '#f1ece0', '#1d3f7c'),
  hashim: named('#7a3a14', '#e0d0ac', GOLD), numan: named('#7a2a24', '#efe7d6', GOLD), hudhayfa: named('#245a8a', '#e9e1cf', GOLD), ahnaf: named('#233554', '#dfd3bc', GOLD),
  hormozd: named('#5c1d6e', '#5c1d6e', GOLD), rostam: named('#3a1450', '#7a2a9a', GOLD), khurrazad: named('#46195e', '#46195e', GOLD), mardanshah: named('#2a0f3a', '#6a2a7a', GOLD),
  theodore: named('#7a1418', '#e9dcc0', GOLD), vahan: named('#8c1a1f', '#e9dcc0', GOLD), george: named('#a3242a', '#e9dcc0', BRASS), gregory: named('#6b1840', '#e9dcc0', GOLD),
  jabalah: named('#7a1418', '#e6d3a4', GOLD), qalidurut: named('#f0ebe0', '#f0ebe0', '#2fb36b', { pattern: 'wrap' }), mahoe: named('#0e5850', '#1b6d64', GOLD),
};

function riderLook(u, col) {
  if (HERO_LOOK[u.type]) return HERO_LOOK[u.type];
  if (COMMANDER_LOOK[u.type]) return COMMANDER_LOOK[u.type];
  if (u.type === 'guard') return { coat: '#5b3a22', coatFar: '#43291a', mane: INK, cloth: col.accent, trim: GOLD, tassels: true, head: 'turbanHelmet', cloth2: col.cloth ?? col.accent, band: GOLD, armour: true, weapon: 'lance', pennant: GOLD };
  if (u.type === 'cataphract') return { coat: col.coat ?? '#4a3020', coatFar: '#36231a', mane: INK, barding: col.dark, cloth: col.accent, trim: GOLD, tassels: true, head: empire(col) ? (col.faction === 'persian' || col.faction === 'khorasan' ? 'mailveil' : 'byz') : 'turbanHelmet', cloth2: col.accent, band: GOLD, armour: true, weapon: 'lance', pennant: col.accent };
  if (u.type === 'rider') return { cloth: col.accent, trim: GOLD, head: 'turban', cloth2: col.accent, band: GOLD, armour: false, weapon: 'lance', pennant: col.accent };
  if (col.faction === 'byzantine') return { coat: '#5b3a22', coatFar: '#43291a', mane: INK, barding: '#8a9099', cloth: col.accent, trim: GOLD, head: 'byz', armour: true, weapon: 'lance', pennant: col.accent };
  if (col.faction === 'carthage') return { coat: '#6b4428', coatFar: '#4d301c', mane: INK, barding: '#b89448', cloth: col.accent, trim: GOLD, head: 'byz', armour: true, weapon: 'lance', pennant: col.accent };
  if (col.faction === 'persian' || col.faction === 'khorasan') return { coat: '#3b2a20', coatFar: '#2b1f18', mane: INK, barding: col.dark, cloth: col.accent, trim: GOLD, tassels: true, head: 'mailveil', armour: true, weapon: 'lance', pennant: col.accent };
  if (col.faction === 'nubian') return { coat: '#7a5232', coatFar: '#5c3c24', mane: INK, cloth: col.accent, trim: BRASS, head: 'turban', cloth2: '#efe8d8', band: col.accent, armour: false, weapon: 'lance', pennant: col.accent };
  return { cloth: col.accent, trim: GOLD, head: has(col, 'armor') ? 'turbanHelmet' : 'turban', cloth2: col.cloth ?? col.accent, band: GOLD, armour: has(col, 'armor'), weapon: 'lance', pennant: col.accent, veil: col.veil, coat: col.coat };
}

const mountOf = (u, col) => u.def.mount ?? (empire(col) || col.faction === 'nubian' ? 'horse' : 'camel');

function riderRig(u, vis, now, mount, look) {
  const H = mount === 'camel' ? camelRig(u, vis, now) : horseRig(u, vis, now);
  const charging = (u.chargeT ?? 0) > 0.4 || u.gallopT > 0;
  const swordsman = look.weapon === 'sword';
  let p;
  if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const hit = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    // Stationary or not, the rider winds up and strikes, and the mount rears and lunges.
    p = swordsman
      ? keys([
        [0, { lean: 0.1, sword: 0.5, lift: 0, rear: 0, lunge: 0 }],
        [hit * 0.85, { lean: -0.25, head: -0.2, sword: -2.7, lift: 3, rear: 0.32, lunge: -2 }, 'out'],
        [hit * 1.15, { lean: 0.5, head: 0.15, sword: 2.4, lift: 1, rear: -0.06, lunge: 7 }, 'in'],
        [1, { lean: 0.1, sword: 0.5, lift: 0, rear: 0, lunge: 0 }, 'inOut'],
      ], f)
      : keys([
        [0, { lean: 0.15, lance: PI / 2 - 0.3, push: 0, rear: 0, lunge: 0 }],
        [hit * 0.8, { lean: -0.2, head: -0.1, lance: PI / 2 - 0.55, push: -12, rear: 0.28, lunge: -3 }, 'out'],
        [hit * 1.1, { lean: 0.5, head: 0.1, lance: PI / 2 + 0.06, push: 15, rear: -0.05, lunge: 8 }, 'snap'],
        [1, { lean: 0.15, lance: PI / 2 - 0.3, push: 0, rear: 0, lunge: 0 }, 'inOut'],
      ], f);
    H.rear = Math.max(H.rear, p.rear);
    H.lunge = p.lunge;
  } else if (u.state === 'cheer') {
    p = { lean: -0.1, lance: -0.2, push: 0, sword: -0.4 };
  } else {
    const c = vis.couch ?? (charging ? 1 : 0);
    p = { lean: lerp(0.08, 0.35, c), lance: lerp(-0.15, PI / 2 - 0.05, c), push: c * 4, sword: lerp(0.4, 1.1, c) };
  }
  p.lN = mount === 'camel' ? [0.75, -1.25] : [0.95, -1.35];
  p.lF = mount === 'camel' ? [0.6, -1.1] : [0.85, -1.25];
  p.horse = H;
  return hitRecoil(p, vis, now);
}

function riderHead(ctx, J, look, col) {
  if (look.head === 'crest') crestedHelmet(ctx, J, col.accent);
  else if (look.head === 'byz') byzantineHelmet(ctx, J, col.accent);
  else if (look.head === 'byzGilded') byzantineHelmet(ctx, J, look.plume ?? '#e8343c', true);
  else if (look.head === 'mailveil') mailVeilHelmet(ctx, J, col.accent);
  else if (look.head === 'turbanHelmet') turbanHelmet(ctx, J, look.cloth2, look.band);
  else if (look.head === 'shroud') {
    headCloth(ctx, J, look.cloth2, look.band);
    veil(ctx, J, look.cloth2);
  } else {
    turban(ctx, J, look.cloth2, look.band);
    if (look.veil) veil(ctx, J, look.veil);
  }
}

// A long cape from the shoulders, rippling and streaming back with the speed of the ride.
// Heroes wear a bigger one with a gold-edged hem and a dark lining that shows as it lifts.
function drawCape(ctx, J, look, u, vis, now) {
  const S = speedOf(u, vis);
  const flow = clamp(S / 130, 0.15, 1);
  const big = look.majestic ? 1.35 : 1;
  const len = (30 + 14 * flow) * big;
  const t = now * (4 + flow * 4) + vis.seed * 6;
  const top = [];
  const bot = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    const x = J.neck.x - 1 - k * len * (0.45 + flow * 0.55);
    const y = J.neck.y + 1.5 + k * len * (0.95 - flow * 0.62) + Math.sin(t - k * 4) * k * (2.5 + flow * 3) * big;
    const half = (1.6 + k * 7.5) * big;
    const ripple = Math.sin(t * 1.3 - k * 5) * k * 1.6;
    top.push({ x: x + half * 0.2, y: y - half + ripple });
    bot.push({ x: x - half * 0.15, y: y + half + ripple * 0.6 });
  }
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(top[0].x, top[0].y);
    for (let i = 1; i <= N; i++) ctx.lineTo(top[i].x, top[i].y);
    for (let i = N; i >= 0; i--) ctx.lineTo(bot[i].x, bot[i].y);
    ctx.closePath();
  };
  // Lining, then the outer cloth slightly smaller so the lining shows at the hem.
  path();
  ctx.fillStyle = look.lining ?? look.cloak;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(top[0].x, top[0].y);
  for (let i = 1; i <= N; i++) ctx.lineTo(top[i].x, top[i].y);
  for (let i = N; i >= 0; i--) ctx.lineTo(lerp(top[i].x, bot[i].x, 0.78), lerp(top[i].y, bot[i].y, 0.78));
  ctx.closePath();
  ctx.fillStyle = look.cloak;
  ctx.fill();
  // Folds.
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 0.9;
  for (let f = 1; f <= 2; f++) {
    ctx.beginPath();
    for (let i = 1; i <= N; i++) {
      const p = { x: lerp(top[i].x, bot[i].x, f * 0.3), y: lerp(top[i].y, bot[i].y, f * 0.3) };
      if (i === 1) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  if (look.majestic) {
    // Gold hem and a clasp at the shoulder.
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const p = { x: lerp(top[i].x, bot[i].x, 0.78), y: lerp(top[i].y, bot[i].y, 0.78) };
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(top[N].x, top[N].y);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(J.neck.x + 0.5, J.neck.y + 2, 1.8, 0, TAU);
    ctx.fillStyle = GOLD;
    ctx.fill();
  }
}

function drawLancer(ctx, p, u, col, w, vis, now) {
  const H = p.horse;
  const look = p.look;
  const ret = p.mount === 'camel' ? drawCamel(ctx, H, col) : drawHorse(ctx, H, look);
  const pose = {
    ...p,
    seat: { x: ret.seat.x, y: ret.seat.y - (p.lift ?? 0) },
    aN: look.weapon === 'sword' ? [lerp(-0.6, 1.4, clamp((p.sword + 2.4) / 4.6, 0, 1)) + 0.4, 0.3] : { x: 6 + (p.push ?? 0), y: 6, bend: 1 },
    aF: { x: ret.rein.x - ret.seat.x - (p.mount === 'camel' ? 26 : 8), y: ret.rein.y - ret.seat.y + 12, bend: -1 },
  };
  if (look.weapon === 'sword') pose.aN = [PI - 0.6 - (p.sword ?? 0.5) * 0.9, 0.25];
  const J = solve(pose);
  if (H.rear) {
    ctx.save();
    ctx.translate(p.mount === 'camel' ? -16 : -14, -2);
    ctx.rotate((p.mount === 'camel' ? -0.4 : -0.45) * H.rear);
    ctx.translate(p.mount === 'camel' ? 16 : 14, 2);
  }
  if (look.cloak) drawCape(ctx, J, look, u, vis, now);
  arm(ctx, J, false, _kit);
  line(ctx, [J.hF, ret.rein], 1, 'rgba(30,20,10,0.85)');
  figure(ctx, J, _kit, { seated: true, hideFarArm: true });
  if (look.armour) mailShirt(ctx, J, w);
  if (!look.armour) sash(ctx, J, look.cloak ? look.band ?? look.trim : look.trim ?? col.accent);
  riderHead(ctx, J, look, col);
  if (look.weapon === 'sword') {
    vis.tip = sword(ctx, J.hN, p.sword ?? 0.5, 27, false, GOLD);
  } else {
    const ang = p.lance ?? -0.15;
    const base = { x: J.hN.x - Math.sin(ang) * 16, y: J.hN.y + Math.cos(ang) * 16 };
    const tip = weapon(ctx, base, ang, 66, 2, '#8c6a43');
    const tx = Math.sin(ang);
    const ty = -Math.cos(ang);
    const big = has(col, 'steel') ? 1.35 : 1;
    ctx.beginPath();
    ctx.moveTo(tip.x + tx * 9 * big, tip.y + ty * 9 * big);
    ctx.lineTo(tip.x - ty * 2.4 * big, tip.y + tx * 2.4 * big);
    ctx.lineTo(tip.x + ty * 2.4 * big, tip.y - tx * 2.4 * big);
    ctx.closePath();
    ctx.fillStyle = STEEL;
    ctx.fill();
    const pb = { x: tip.x - tx * 6, y: tip.y - ty * 6 };
    const wave = Math.sin(now * 11.1 + u.id) * 2;
    ctx.beginPath();
    ctx.moveTo(pb.x, pb.y);
    ctx.lineTo(pb.x - tx * 11, pb.y - ty * 11);
    ctx.lineTo(pb.x - tx * 5 - ty * 10 + wave, pb.y - ty * 5 + tx * 10);
    ctx.closePath();
    ctx.fillStyle = look.pennant ?? col.accent;
    ctx.fill();
  }
  nearArm(ctx, J);
  if (H.rear) ctx.restore();
  return J;
}

// ---------------------------------------------------------------- horse archer

function horseArcherRig(u, vis, now, game) {
  const H = horseRig(u, vis, now);
  let bow = PI / 2 - 0.35;
  let draw = 0;
  let nock = 0;
  let raised = 0;
  let lowered = true;
  if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const rel = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    bow = archerAim(u, game) * 0.85;
    draw = f < 0.12 ? 0 : f < rel ? EASE.out((f - 0.12) / (rel - 0.12)) : Math.max(0, 1 - (f - rel) * 12);
    raised = clamp(f / 0.14, 0, 1) * (f > 0.85 ? (1 - f) / 0.15 : 1);
    nock = f < rel + 0.02 ? 1 : 0;
    lowered = false;
  }
  const parthian = !!(u.kiting || (u.parthianT ?? 0) > 0);
  return hitRecoil({
    lean: parthian ? -0.14 : (lowered ? 0.14 : -0.04),
    head: parthian ? -0.12 : 0,
    lN: [0.92, -1.32],
    lF: [0.82, -1.22],
    horse: H, bow, draw, nock, raised, lowered, parthian,
  }, vis, now);
}

function drawHorseArcher(ctx, p, u, col, w, vis, now) {
  const H = p.horse;
  const look = (col.faction === 'persian' || col.faction === 'khorasan')
    ? { coat: '#6b4a2c', coatFar: '#4e3520', mane: INK, cloth: col.accent, trim: GOLD, head: 'felt', cloth2: col.accent, band: GOLD }
    : (col.faction === 'byzantine' || col.faction === 'carthage')
      ? { coat: '#7a5232', coatFar: '#5c3c24', mane: INK, cloth: col.accent, trim: BRASS, head: 'byz', cloth2: col.accent, band: BRASS }
      : { coat: col.coat ?? '#8a603a', coatFar: '#644428', mane: INK, cloth: col.accent, trim: GOLD, head: 'turban', cloth2: col.cloth ?? col.accent, band: BRASS, veil: col.veil ?? col.dark };
  // When kiting (Parthian shot), the mount runs backward while the rider shoots forward at the threat!
  let ret;
  if (p.parthian) {
    ctx.save();
    ctx.scale(-1, 1);
    ret = drawHorse(ctx, H, look);
    ctx.restore();
    ret = { seat: { x: -ret.seat.x, y: ret.seat.y }, rein: { x: -ret.rein.x, y: ret.rein.y } };
  } else {
    ret = drawHorse(ctx, H, look);
  }
  // Leather bow-case / quiver strapped to the saddle flank.
  ctx.save();
  ctx.translate(ret.seat.x - (p.parthian ? -7 : 7), ret.seat.y + 3);
  ctx.rotate(p.parthian ? 0.35 : -0.35);
  ctx.fillStyle = LEATHER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.fillRect(-2.4, -7, 4.8, 13);
  ctx.strokeRect(-2.4, -7, 4.8, 13);
  ctx.fillStyle = col.light;
  ctx.fillRect(-2, -10.5, 1.5, 3.5);
  ctx.fillRect(0.4, -9.8, 1.5, 3);
  ctx.restore();

  const e = p.bow;
  const dir = p.lowered ? { x: Math.cos(e), y: Math.sin(e) } : { x: Math.cos(-e), y: Math.sin(-e) };
  const reach = 16;
  const fHand = p.lowered
    ? { x: 8, y: 8, bend: -1 }
    : { x: dir.x * reach * (0.55 + p.raised * 0.45) + 1, y: dir.y * reach * p.raised + (1 - p.raised) * 10, bend: -1 };
  const pull = 4 + (p.draw ?? 0) * 14;
  const nHand = p.lowered
    ? { x: 2, y: 9, bend: 1 }
    : { x: fHand.x - dir.x * pull, y: fHand.y - dir.y * pull, bend: 1 };
  const J = solve({ ...p, seat: ret.seat, aF: fHand, aN: nHand });

  figure(ctx, J, _kit, { seated: true });
  if (has(col, 'armor')) lamellar(ctx, J, w);
  sash(ctx, J, col.accent);
  if (look.head === 'felt') feltCap(ctx, J, look.cloth2, true);
  else if (look.head === 'byz') byzantineHelmet(ctx, J, col.accent);
  else {
    turban(ctx, J, look.cloth2, look.band);
    if (look.veil) veil(ctx, J, look.veil);
  }

  // Compact steppe/desert composite recurve bow.
  const perp = { x: -dir.y, y: dir.x };
  const h = J.hF;
  const at = (s0, f0) => ({ x: h.x + perp.x * s0 + dir.x * f0, y: h.y + perp.y * s0 + dir.y * f0 });
  const bend = (p.draw ?? 0) * 2.8;
  const tipT = at(-13.5, 1.5 - bend * 0.5);
  const tipB = at(13.5, 1.5 - bend * 0.5);
  const nockT = at(-12, -3 - bend);
  const nockB = at(12, -3 - bend);
  ctx.beginPath();
  ctx.moveTo(tipT.x, tipT.y);
  const c1 = at(-11, -5.5 - bend);
  const c2 = at(-4, 4.5);
  const grip = at(0, 2);
  const c3 = at(4, 4.5);
  const c4 = at(11, -5.5 - bend);
  ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, grip.x, grip.y);
  ctx.bezierCurveTo(c3.x, c3.y, c4.x, c4.y, tipB.x, tipB.y);
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#a8743c';
  ctx.stroke();
  const pullPt = p.draw > 0 ? J.hN : { x: (nockT.x + nockB.x) / 2 - dir.x, y: (nockT.y + nockB.y) / 2 - dir.y };
  line(ctx, [nockT, pullPt, nockB], 0.8, 'rgba(240,236,222,0.9)');
  if (p.nock && !p.lowered && p.raised > 0.45) {
    const tip = { x: pullPt.x + dir.x * 23, y: pullPt.y + dir.y * 23 };
    line(ctx, [pullPt, tip], 1.4, INK);
    ctx.fillStyle = col.light;
    ctx.fillRect(pullPt.x - 1.4, pullPt.y - 1.4, 2.8, 2.8);
    if (has(col, 'fire')) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.75;
      ctx.drawImage(tipGlowSprite(), tip.x - 6, tip.y - 6, 12, 12);
      ctx.restore();
    }
  }
  nearArm(ctx, J);
  return J;
}

// ---------------------------------------------------------------- war elephant

function elephantRig(u, vis, now) {
  const S = speedOf(u, vis);
  const m = smooth(clamp((S - 2) / 20, 0, 1));
  const ph = vis.walk * 0.9;
  const offs = [0, 0.5, 0.5, 0];
  const legs = offs.map((o) => {
    const q = (ph / TAU + o) * TAU;
    return { a: 0.22 * m * Math.sin(q), lift: Math.max(0, Math.cos(q)) * 4 * m };
  });
  let rear = 0;
  let trunk = Math.sin(now * 1.3 + vis.seed * 7) * 0.18 + m * Math.sin(ph) * 0.12;
  if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const hit = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    const k = keys([
      [0, { rear: 0, trunk: 0 }],
      [hit * 0.9, { rear: 1, trunk: -1.2 }, 'out'],
      [hit * 1.1, { rear: -0.25, trunk: 0.6 }, 'snap'],
      [1, { rear: 0, trunk: 0 }, 'inOut'],
    ], f);
    rear = k.rear;
    trunk = k.trunk;
  }
  if ((u.panicT ?? 0) > 0) {
    rear = 0.6 + Math.sin(now * 9) * 0.15;
    trunk = -1.3;
  }
  const bob = m * Math.sin(ph * 2) * 1.6 + Math.sin(now * 1.1 + vis.seed * 5) * 0.6 * (1 - m);
  // The archer in the tower: he draws as his next shot comes due, and stands easy with no one to shoot.
  const cd = u.def.howdah?.cd ?? 1.6;
  const wait = u.howdahCd ?? 0;
  vis.aim = lerp(vis.aim ?? 0, wait > 0.02 ? 1 : 0, 0.12);
  return {
    legs, bob, rear, trunk, ear: Math.sin(now * 2.2 + vis.seed * 3) * 0.2 + (u.panicT > 0 ? 0.5 : 0),
    nod: Math.sin(now * 1.3 + vis.seed * 7) * 0.6 + m * Math.sin(ph * 2 + 0.6) * 0.9, sway: m * Math.sin(ph * 2) * 1.2 + Math.sin(now * 1.6) * 0.25,
    aiming: vis.aim, draw: wait > 0.02 ? clamp((1 - wait / cd - 0.15) * 1.5, 0, 1) : 0,
  };
}

// ---------------------------------------------------------------- mangonel

function catapultRig(u, vis, now) {
  const def = u.def.atk;
  // Long arm angle from straight up: resting back and down, thrown up past vertical.
  const rest = -2.2;
  const fired = -0.15;
  let arm;
  let pull = 0;
  if (u.atk) {
    const f = u.atk.t / (u.atk.windup ?? def.windup);
    const k = EASE.in(clamp(f, 0, 1));
    arm = f < 1 ? lerp(rest, fired, k) : fired;
    pull = f < 1 ? k : 1;
  } else {
    const reload = Math.max(0, u.cd ?? 0);
    const span = def.cd - def.dur;
    const k = reload > 0 ? clamp(reload / span, 0, 1) : 0;
    arm = lerp(rest, fired, EASE.inOut(k));
    pull = k;
  }
  const loaded = !u.atk ? (u.cd ?? 0) <= 0.4 : u.atk.t < (u.atk.windup ?? def.windup);
  return { arm, pull, loaded, firing: !!u.atk, wheel: vis.walk * 0.9 };
}

function drawCatapult(ctx, p, u, col, w, vis, now) {
  const wheelR = 9;
  const by = -wheelR - 4;
  const pivot = { x: -2, y: by - 40 };
  const a = p.arm;
  const ax = Math.sin(a);
  const ay = -Math.cos(a);
  const tip = { x: pivot.x + ax * 46, y: pivot.y + ay * 46 };
  const short = { x: pivot.x - ax * 15, y: pivot.y - ay * 15 };
  const beam = (x1, y1, x2, y2, wd = 5, color = WOOD) => {
    line(ctx, [{ x: x1, y: y1 }, { x: x2, y: y2 }], wd + 2, INK);
    line(ctx, [{ x: x1, y: y1 }, { x: x2, y: y2 }], wd, color);
  };
  // Fire Pots (the Forge): a clay pot of burning pitch rides on the frame, ready to light the stone.
  if (has(col, 'firepots')) {
    const fx = -24;
    const fy = by - 2;
    ctx.beginPath();
    ctx.moveTo(fx - 5, fy - 9);
    ctx.quadraticCurveTo(fx - 7, fy, fx - 3, fy + 1);
    ctx.lineTo(fx + 3, fy + 1);
    ctx.quadraticCurveTo(fx + 7, fy, fx + 5, fy - 9);
    ctx.closePath();
    ctx.fillStyle = '#7a4a2a';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    const fl = Math.sin(now * 11 + u.id) * 1.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,140,40,0.85)';
    ctx.beginPath();
    ctx.moveTo(fx - 4, fy - 9);
    ctx.quadraticCurveTo(fx - 3, fy - 16, fx + fl, fy - 20);
    ctx.quadraticCurveTo(fx + 3, fy - 15, fx + 4, fy - 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,120,0.8)';
    ctx.beginPath();
    ctx.ellipse(fx, fy - 11, 1.8, 3.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // Pullers stand under the short arm; walk beside the engine when it rolls.
  const S = speedOf(u, vis);
  const crewXs = [20, 30];
  const crewJ = crewXs.map((cx, i) => {
    let pose;
    if (S > 4) {
      const ph = vis.walk + i * 1.7;
      pose = { lean: 0.1, lN: [0.45 * Math.sin(ph), -0.08 - 0.8 * Math.max(0, Math.cos(ph))], lF: [0.45 * Math.sin(ph + PI), -0.08 - 0.8 * Math.max(0, Math.cos(ph + PI))] };
    } else {
      // Hauling: lean away from the engine and drag the ropes down over the shoulder.
      const k = p.firing ? p.pull : 0;
      pose = { lean: lerp(0.05, 0.45, k), head: lerp(0, 0.12, k), lN: [lerp(0.2, 0.6, k), lerp(-0.1, -0.7, k)], lF: [lerp(-0.15, -0.45, k), lerp(-0.05, -0.1, k)] };
    }
    // Reach for the rope end; the IK clamps the arm at full stretch along the rope.
    const shX = Math.sin(pose.lean) * 15;
    const shY = -24 - Math.cos(pose.lean) * 15;
    const rel = { x: short.x - cx - shX, y: short.y - shY };
    pose.aN = { x: rel.x + 1, y: rel.y + 2 + i, bend: 1 };
    pose.aF = { x: rel.x - 1, y: rel.y + 4 + i, bend: 1 };
    return solve(pose);
  });
  // Far puller behind the frame.
  ctx.save();
  ctx.translate(crewXs[1], 0);
  ctx.globalAlpha *= 0.92;
  body(ctx, crewJ[1], w);
  if (empire(col)) feltCap(ctx, crewJ[1], col.dark, col.faction === 'persian');
  else turban(ctx, crewJ[1], col.dark, null);
  nearArm(ctx, crewJ[1]);
  ctx.restore();
  // Frame: sled, A-frame uprights and braces.
  beam(-34, by, 28, by, 6);
  beam(-16, by, pivot.x, pivot.y, 4.5);
  beam(12, by, pivot.x, pivot.y, 4.5);
  beam(-11, by - 14, 8, by - 14, 3);
  // Long throwing arm with its sling.
  line(ctx, [short, tip], 6.5, INK);
  line(ctx, [short, tip], 4.5, '#8a6239');
  // Ropes from the short end down to the pullers' hands.
  for (let i = 0; i < 2; i++) {
    const J = crewJ[i];
    const h = { x: crewXs[i] + J.hN.x, y: J.hN.y };
    line(ctx, [short, h], 0.9, '#3a2a18');
  }
  let sling;
  if (p.firing) {
    // The sling trails the arm as it whips over.
    const lag = a - 1.1;
    sling = { x: tip.x + Math.sin(lag) * 14, y: tip.y - Math.cos(lag) * 14 };
  } else {
    sling = { x: tip.x - 3, y: Math.min(-5, tip.y + 15) };
  }
  line(ctx, [tip, sling], 1, '#3a2a18');
  if (p.loaded) {
    ctx.beginPath();
    ctx.arc(sling.x, sling.y, 4.6, 0, TAU);
    ctx.fillStyle = '#857a6a';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  // Pivot drum and counter-bands.
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 4.2, 0, TAU);
  ctx.fillStyle = WOOD_DARK;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = BRASS;
  ctx.fillRect(pivot.x - 1.2, pivot.y - 1.2, 2.4, 2.4);
  // Team pennant on a pole at the back.
  line(ctx, [{ x: -32, y: by }, { x: -32, y: by - 36 }], 2, INK);
  const wave = Math.sin(now * 5 + vis.seed * 3) * 2;
  ctx.beginPath();
  ctx.moveTo(-32, by - 36);
  ctx.lineTo(-47, by - 33 + wave);
  ctx.lineTo(-32, by - 27);
  ctx.closePath();
  ctx.fillStyle = col.accent;
  ctx.fill();
  // Wheels.
  for (const wx of [-22, 18]) {
    ctx.beginPath();
    ctx.arc(wx, -wheelR, wheelR, 0, TAU);
    ctx.fillStyle = WOOD_DARK;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    for (let s = 0; s < 4; s++) {
      const sa = p.wheel + (s * PI) / 4;
      line(ctx, [{ x: wx + Math.cos(sa) * wheelR, y: -wheelR + Math.sin(sa) * wheelR }, { x: wx - Math.cos(sa) * wheelR, y: -wheelR - Math.sin(sa) * wheelR }], 1.4, INK);
    }
  }
  // Near puller in front.
  ctx.save();
  ctx.translate(crewXs[0], 0);
  body(ctx, crewJ[0], w);
  if (has(col, 'armor')) mailShirt(ctx, crewJ[0], w);
  if (empire(col)) feltCap(ctx, crewJ[0], col.accent, col.faction === 'persian');
  else turban(ctx, crewJ[0], col.accent, null);
  nearArm(ctx, crewJ[0]);
  ctx.restore();
}

// ---------------------------------------------------------------- heavy ballista

function ballistaRig(u, vis, now) {
  const def = u.def.atk;
  let draw = 0.78;
  let loaded = true;
  if (u.atk) {
    const rel = u.atk.windup ?? def.windup;
    const f = u.atk.t / rel;
    if (f < 1) {
      draw = lerp(0.78, 1.0, EASE.out(clamp(f, 0, 1)));
      loaded = true;
    } else {
      draw = Math.max(0, 1 - (u.atk.t - rel) * 7);
      loaded = false;
    }
  } else {
    const reload = Math.max(0, u.cd ?? 0);
    const span = Math.max(0.5, def.cd - def.dur);
    const k = clamp(1 - reload / span, 0, 1);
    draw = EASE.inOut(k) * 0.78;
    loaded = k > 0.55;
  }
  return { draw, loaded, skewer: !!u.atk?.skewer, wheel: vis.walk * 0.9, crank: now * (draw < 0.78 ? 5 : 0.6) };
}

function drawBallista(ctx, p, u, col, w, vis, now) {
  const wheelR = 9;
  const by = -wheelR - 4;
  const beam = (x1, y1, x2, y2, wd = 4.6, color = WOOD) => {
    line(ctx, [{ x: x1, y: y1 }, { x: x2, y: y2 }], wd + 2, INK);
    line(ctx, [{ x: x1, y: y1 }, { x: x2, y: y2 }], wd, color);
  };
  // Engineer crewman kneeling/working the winch behind the stock.
  const S = speedOf(u, vis);
  let crewPose;
  if (S > 4) {
    const ph = vis.walk;
    crewPose = { lean: 0.18, lN: [0.42 * Math.sin(ph), -0.1 - 0.75 * Math.max(0, Math.cos(ph))], lF: [0.42 * Math.sin(ph + PI), -0.1 - 0.75 * Math.max(0, Math.cos(ph + PI))], aN: { x: 10, y: 1, bend: 1 }, aF: { x: 11, y: 4, bend: 1 } };
  } else {
    const k = p.draw;
    crewPose = { lean: lerp(0.28, 0.08, k), head: 0.08, lN: [0.55, -0.75], lF: [-0.4, -0.25], aN: { x: 11 + Math.cos(p.crank) * 2.5, y: 2 + Math.sin(p.crank) * 2.5, bend: 1 }, aF: { x: 9, y: 5, bend: -1 } };
  }
  const crewJ = solve(crewPose);
  ctx.save();
  ctx.translate(-26, 0);
  body(ctx, crewJ, w);
  if (has(col, 'armor')) mailShirt(ctx, crewJ, w);
  if (col.faction === 'byzantine' || col.faction === 'carthage') byzantineHelmet(ctx, crewJ, col.accent);
  else if (col.faction === 'persian' || col.faction === 'khorasan') feltCap(ctx, crewJ, col.accent, true);
  else turban(ctx, crewJ, col.cloth ?? col.accent, BRASS);
  nearArm(ctx, crewJ);
  ctx.restore();

  // Heavy wheeled chassis & angled trestle support.
  beam(-24, by, 26, by, 5.5);
  beam(-14, by, -2, by - 22, 4.2);
  beam(14, by, 14, by - 27, 4.8);
  beam(-2, by - 22, 14, by - 25, 3.6);
  // Sloped grooved timber stock (shooting rail).
  const railA = { x: -18, y: by - 19 };
  const railB = { x: 30, y: by - 27 };
  beam(railA.x, railA.y, railB.x, railB.y, 5.2, '#875c34');
  // Twin upright torsion skein boxes at front of frame.
  const skeinX = 16;
  const skeinY = by - 25;
  ctx.fillStyle = '#5a3d22';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(skeinX - 5, skeinY - 14, 10, 22);
  ctx.strokeRect(skeinX - 5, skeinY - 14, 10, 22);
  // Twisted hemp cord wraps & brass torsion caps.
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 1.1;
  for (let ry = -10; ry <= 4; ry += 3.5) line(ctx, [{ x: skeinX - 4.5, y: skeinY + ry }, { x: skeinX + 4.5, y: skeinY + ry + 1.5 }], 1.1, '#3a2a18');
  ctx.fillStyle = BRASS;
  ctx.fillRect(skeinX - 6, skeinY - 15.5, 12, 3);
  ctx.fillRect(skeinX - 6, skeinY + 6.5, 12, 3);

  // Twin flexing torsion bow arms (far arm slightly upper/aft, near arm lower/fore).
  const flex = p.draw * 10;
  const armTop = { x: skeinX - 4 - flex * 0.9, y: skeinY - 22 + flex * 0.15 };
  const armBot = { x: skeinX - 1 - flex * 0.9, y: skeinY + 12 - flex * 0.1 };
  line(ctx, [{ x: skeinX, y: skeinY - 11 }, armTop], 4.2, INK);
  line(ctx, [{ x: skeinX, y: skeinY - 11 }, armTop], 2.4, '#a67642');
  line(ctx, [{ x: skeinX, y: skeinY + 5 }, armBot], 4.2, INK);
  line(ctx, [{ x: skeinX, y: skeinY + 5 }, armBot], 2.4, '#a67642');

  // Bowstring pulled back to the sliding trigger block along the rail.
  const pullK = lerp(0.86, 0.14, p.draw);
  const nock = { x: lerp(railA.x, railB.x, pullK), y: lerp(railA.y, railB.y, pullK) - 1.5 };
  line(ctx, [armTop, nock, armBot], 1.2, '#e6ddc4');

  // Heavy iron siege bolt resting in the grooved rail.
  if (p.loaded) {
    const tip = { x: nock.x + 34, y: nock.y - 5.6 };
    line(ctx, [nock, tip], 3.4, INK);
    line(ctx, [nock, tip], 1.8, '#8d969f');
    // Broad barbed iron bolt head.
    ctx.fillStyle = p.skewer ? '#ffe394' : '#e6eef5';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tip.x + 7, tip.y - 1.2);
    ctx.lineTo(tip.x - 1, tip.y - 3.6);
    ctx.lineTo(tip.x - 0.5, tip.y + 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Team-colored vanes.
    line(ctx, [{ x: nock.x + 2, y: nock.y - 0.4 }, { x: nock.x + 7, y: nock.y - 3.5 }], 1.5, col.accent);
    if (p.skewer || has(col, 'fire')) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.75;
      ctx.drawImage(tipGlowSprite(), tip.x - 6, tip.y - 8, 14, 14);
      ctx.restore();
    }
  }
  // Winch drum at back of rail + small team pennant.
  ctx.beginPath();
  ctx.arc(railA.x, railA.y + 1, 3.8, 0, TAU);
  ctx.fillStyle = WOOD_DARK;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  line(ctx, [{ x: -20, y: by }, { x: -20, y: by - 32 }], 1.8, INK);
  const wv = Math.sin(now * 5 + vis.seed * 4) * 2;
  ctx.beginPath();
  ctx.moveTo(-20, by - 32);
  ctx.lineTo(-33, by - 29 + wv);
  ctx.lineTo(-20, by - 24);
  ctx.closePath();
  ctx.fillStyle = col.accent;
  ctx.fill();

  // Iron-rimmed spoked wheels.
  for (const wx of [-16, 16]) {
    ctx.beginPath();
    ctx.arc(wx, -wheelR, wheelR, 0, TAU);
    ctx.fillStyle = WOOD_DARK;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    for (let s = 0; s < 4; s++) {
      const sa = p.wheel + (s * PI) / 4;
      line(ctx, [{ x: wx + Math.cos(sa) * wheelR, y: -wheelR + Math.sin(sa) * wheelR }, { x: wx - Math.cos(sa) * wheelR, y: -wheelR - Math.sin(sa) * wheelR }], 1.3, INK);
    }
    ctx.beginPath();
    ctx.arc(wx, -wheelR, 2.2, 0, TAU);
    ctx.fillStyle = BRASS;
    ctx.fill();
  }
}

// ---------------------------------------------------------------- the ghul (champion)

function bruteRig(u, vis, now) {
  if (u.state === 'cheer') return { ...cheer(vis, now), club: PI - 0.3 };
  if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const hit = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    return keys([
      [0, { lean: 0.4, head: 0.1, lN: [0.3, -0.3], lF: [-0.25, -0.15], aN: [0.7, 0.6], aF: [0.4, 0.8], club: 0.6 }],
      [hit * 0.9, { lean: -0.1, head: -0.3, lift: 2, lN: [0.35, -0.2], lF: [-0.3, -0.1], aN: [PI - 0.1, 0.2], aF: [PI - 0.5, 0.4], club: -2.6 }, 'out'],
      [hit * 1.08, { lean: 0.7, head: 0.35, hipX: 4, lN: [0.85, -0.9], lF: [-0.55, -0.3], aN: [1.75, 0.1], aF: [1.4, 0.3], club: 2.35 }, 'in'],
      [1, { lean: 0.4, head: 0.1, lN: [0.3, -0.3], lF: [-0.25, -0.15], aN: [0.7, 0.6], aF: [0.4, 0.8], club: 0.6 }, 'inOut'],
    ], f);
  }
  const p = locomotion(vis, speedOf(u, vis) * 1.6, 0, now);
  p.lean += 0.38;
  p.head = -0.05;
  p.aN = [0.45 + Math.sin(vis.walk) * 0.14 * p.m, 0.5];
  p.aF = [0.35 - Math.sin(vis.walk) * 0.25 * p.m, 0.35];
  p.club = 0.5 + (p.m ? Math.sin(vis.walk) * 0.08 * p.m : Math.sin(now * 1.5) * 0.04);
  return hitRecoil(p, vis, now);
}

const GHUL = '#6d6a55'; // the grey-green of something long dead
const IFRIT = '#4a2a22'; // burnt basalt
function drawBrute(ctx, J, p, u, col, w, vis, now) {
  // Bony ridge down the hunched back.
  const back = (k) => ({ x: J.hip.x + (J.neck.x - J.hip.x) * k, y: J.hip.y + (J.neck.y - J.hip.y) * k });
  for (let i = 1; i <= 4; i++) {
    const b = back(0.2 + i * 0.17);
    const n = { x: -Math.cos(J.lean), y: -Math.sin(J.lean) };
    ctx.beginPath();
    ctx.moveTo(b.x - 2, b.y - 1);
    ctx.lineTo(b.x + n.x * 6 - 1, b.y + n.y * 6 - 3);
    ctx.lineTo(b.x + 2, b.y + 1);
    ctx.closePath();
    ctx.fillStyle = BONE;
    ctx.fill();
  }
  brute(ctx, J, GHUL, 0.92, 1.05);
  // A ragged hide about the hips, a rope of teeth across the chest.
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(J.hip.x - 6, J.hip.y - 1);
  ctx.lineTo(J.hip.x + 6, J.hip.y - 1);
  ctx.lineTo(J.hip.x + 4, J.hip.y + 9);
  ctx.lineTo(J.hip.x + 1, J.hip.y + 6);
  ctx.lineTo(J.hip.x - 1, J.hip.y + 10);
  ctx.lineTo(J.hip.x - 5, J.hip.y + 7);
  ctx.closePath();
  ctx.fillStyle = col.dark;
  ctx.fill();
  ctx.stroke();
  line(ctx, [{ x: J.hip.x - 6, y: J.hip.y - 0.6 }, { x: J.hip.x + 6, y: J.hip.y - 0.6 }], 2.6, '#6b4a2c');
  if (light.fine) {
    for (let i = 0; i < 6; i++) {
      const k = i / 5;
      const tx = lerp(J.neck.x - 4, J.neck.x + 5, k);
      const ty = J.neck.y + 3.4 + Math.sin(k * PI) * 4;
      ctx.beginPath();
      ctx.moveTo(tx - 0.9, ty);
      ctx.lineTo(tx + 0.9, ty);
      ctx.lineTo(tx, ty + 3);
      ctx.closePath();
      ctx.fillStyle = BONE;
      ctx.fill();
    }
  }
  // Matted mane and short curled horns.
  inHead(ctx, J, (r) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const a = -0.6 - i * 0.45;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      ctx.quadraticCurveTo(Math.cos(a) * r * 1.5 - 3, Math.sin(a) * r * 1.5, Math.cos(a) * r * 1.7 - 5, Math.sin(a) * r * 1.4 + 3);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(r * 0.1, -r * 0.8);
    ctx.quadraticCurveTo(r * 1.2, -r * 1.7, r * 0.5, -r * 2.1);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = BONE;
    ctx.stroke();
  }, 1.05);
  // Glowing eyes.
  const flick = 0.7 + Math.sin(now * 11 + vis.seed * 4) * 0.3;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255,190,70,${flick})`;
  inHead(ctx, J, (r) => {
    ctx.fillRect(r * 0.35, -r * 0.2, 2.6, 1.6);
    ctx.fillRect(r * 0.8, -r * 0.15, 1.8, 1.4);
  }, 1.05);
  ctx.restore();
  // Bone club bound with spikes.
  const a = p.club ?? 0.5;
  const base = J.hN;
  const len = 27;
  const tx = Math.sin(a);
  const ty = -Math.cos(a);
  const end = { x: base.x + tx * len, y: base.y + ty * len };
  line(ctx, [base, end], 5.4, INK);
  line(ctx, [base, end], 3.6, BONE);
  ctx.beginPath();
  ctx.arc(end.x, end.y, 4.6, 0, TAU);
  ctx.arc(end.x - ty * 2.5, end.y + tx * 2.5, 3.2, 0, TAU);
  ctx.fillStyle = BONE;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const k = 0.55 + i * 0.16;
    const px = base.x + tx * len * k;
    const py = base.y + ty * len * k;
    for (const s of [-1, 1]) line(ctx, [{ x: px + s * -ty * 2.5, y: py + s * tx * 2.5 }, { x: px + s * -ty * 6.5, y: py + s * tx * 6.5 }], 1.4, INK);
  }
  bruteArm(ctx, J, GHUL, 0.92);
  // Long claws on the near hand.
  for (let i = -1; i <= 1; i++) {
    const h = J.hN;
    line(ctx, [h, { x: h.x + Math.cos(0.4 + i * 0.4) * 5, y: h.y + Math.sin(0.4 + i * 0.4) * 5 }], 1.1, BONE);
  }
}

// ---------------------------------------------------------------- the Ifrit (boss)

function warlordRig(u, vis, now) {
  if (u.atk?.kind === 'warcry') {
    const f = u.atk.t / (u.atk.dur ?? 1.2);
    const k = Math.sin(clamp(f, 0, 1) * PI);
    return { lean: -0.25 * k, head: -0.6 * k, lN: [0.35, -0.2], lF: [-0.35, -0.1], aN: [lerp(0.5, PI - 0.6, k), 0.2], aF: [lerp(0.3, PI - 0.9, k), 0.2], axe: lerp(0.4, -0.3, k), roar: k };
  }
  if (u.atk) {
    const a = u.atk;
    const dur = a.dur ?? u.def.atk.dur;
    const hit = (a.windup ?? u.def.atk.windup) / dur;
    const f = a.t / dur;
    return keys([
      [0, { lean: 0.1, lN: [0.3, -0.2], lF: [-0.3, -0.1], aN: [0.6, 0.8], aF: [0.5, 0.9], axe: 0.5 }],
      [hit * 0.9, { lean: -0.2, head: -0.2, lN: [0.3, -0.2], lF: [-0.4, -0.1], aN: [PI - 0.4, 0.4], aF: [PI - 0.6, 0.5], axe: -2.4 }, 'out'],
      [hit * 1.1, { lean: 0.45, head: 0.2, hipX: 5, lN: [0.8, -0.8], lF: [-0.6, -0.3], aN: [1.9, 0.1], aF: [1.6, 0.3], axe: 2.2 }, 'in'],
      [1, { lean: 0.1, lN: [0.3, -0.2], lF: [-0.3, -0.1], aN: [0.6, 0.8], aF: [0.5, 0.9], axe: 0.5 }, 'inOut'],
    ], f);
  }
  if (u.state === 'cheer') return { ...cheer(vis, now), axe: -0.2 };
  const p = locomotion(vis, speedOf(u, vis) * 1.5, 0, now);
  p.lean += 0.1;
  p.aN = [0.55, 0.9];
  p.aF = [0.45, 0.95];
  p.axe = 0.45 + Math.sin(vis.walk) * 0.06 * p.m;
  return hitRecoil(p, vis, now);
}

function flameTongue(ctx, x, y, h, wv, color) {
  ctx.beginPath();
  ctx.moveTo(x - 3, y);
  ctx.quadraticCurveTo(x - 4 + wv, y - h * 0.5, x + wv * 1.6, y - h);
  ctx.quadraticCurveTo(x + 3 + wv * 0.5, y - h * 0.45, x + 3, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawWarlord(ctx, J, p, u, col, w, vis, now) {
  // Mantle of smoke trailing behind.
  const S = speedOf(u, vis);
  const wave = Math.sin(now * 3 + vis.seed) * 3 + Math.sin(vis.walk * 2) * 2 * clamp(S / 40, 0, 1);
  ctx.beginPath();
  ctx.moveTo(J.neck.x - 3, J.neck.y + 1);
  ctx.bezierCurveTo(J.hip.x - 16 - wave, J.hip.y - 10, J.hip.x - 24 - wave * 1.5, J.hip.y + 4, J.hip.x - 20 - wave * 2, J.hip.y + 20);
  ctx.quadraticCurveTo(J.hip.x - 12, J.hip.y + 10, J.hip.x - 6, J.hip.y + 15);
  ctx.quadraticCurveTo(J.hip.x - 4, J.hip.y, J.neck.x + 2, J.neck.y + 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(28,18,18,0.85)';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255,120,50,0.45)';
  ctx.stroke();
  brute(ctx, J, IFRIT, 0.86, 1.05);
  // Ember veins in the chest.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.55 + Math.sin(now * 4 + vis.seed) * 0.25 + (p.roar ?? 0) * 0.4;
  const v = (k) => ({ x: J.hip.x + (J.neck.x - J.hip.x) * k, y: J.hip.y + (J.neck.y - J.hip.y) * k });
  ctx.strokeStyle = `rgba(255,140,50,${pulse})`;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  const a1 = v(0.25);
  const a2 = v(0.55);
  const a3 = v(0.85);
  ctx.moveTo(a1.x + 1, a1.y);
  ctx.lineTo(a2.x + 2.2, a2.y - 1);
  ctx.lineTo(a2.x - 1, a2.y + 2);
  ctx.moveTo(a2.x + 2.2, a2.y - 1);
  ctx.lineTo(a3.x + 1.5, a3.y);
  ctx.stroke();
  ctx.restore();
  // Brass pauldron.
  ctx.beginPath();
  ctx.arc(J.sh.x, J.sh.y + 1, 5, 0, TAU);
  ctx.fillStyle = '#7a5a2a';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Crown of fire and sweeping horns.
  const h = J.head;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const t = now * 9 + vis.seed * 5;
  inHead(ctx, J, (r) => {
    for (let i = 0; i < 5; i++) {
      const x = -r * 0.9 + i * r * 0.42;
      const hgt = r * (1.4 + Math.sin(t + i * 1.9) * 0.35 + (i === 2 ? 0.6 : 0)) + (p.roar ?? 0) * 6;
      const wv = Math.sin(t * 0.8 + i) * 2 - 1.5;
      flameTongue(ctx, x, -r * 0.55, hgt, wv, 'rgba(255,110,30,0.75)');
      flameTongue(ctx, x + 0.4, -r * 0.6, hgt * 0.6, wv * 0.6, 'rgba(255,220,120,0.8)');
    }
  }, 1.1);
  ctx.restore();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(h.x + s * 3, h.y - 4);
    ctx.bezierCurveTo(h.x + s * 15, h.y - 4, h.x + s * 15, h.y - 18, h.x + s * 7, h.y - 23);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#2a2120';
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#ff8a3c';
    ctx.beginPath();
    ctx.moveTo(h.x + s * 11, h.y - 15);
    ctx.quadraticCurveTo(h.x + s * 10, h.y - 20, h.x + s * 7, h.y - 23);
    ctx.stroke();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(h.x + 3, h.y - 0.5, 1.7, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Great curved blade.
  const a = p.axe ?? 0.4;
  const tx = Math.sin(a);
  const ty = -Math.cos(a);
  const nx = -ty;
  const ny = tx;
  const base = { x: J.hN.x - tx * 8, y: J.hN.y - ty * 8 };
  const hilt = { x: J.hN.x + tx * 4, y: J.hN.y + ty * 4 };
  line(ctx, [base, hilt], 4.4, INK);
  line(ctx, [base, hilt], 2.4, '#4a3320');
  line(ctx, [{ x: hilt.x - nx * 6, y: hilt.y - ny * 6 }, { x: hilt.x + nx * 6, y: hilt.y + ny * 6 }], 2.6, BRASS);
  const L = 44;
  const end = { x: hilt.x + tx * L + nx * 9, y: hilt.y + ty * L + ny * 9 };
  ctx.beginPath();
  ctx.moveTo(hilt.x - nx * 2.5, hilt.y - ny * 2.5);
  ctx.quadraticCurveTo(hilt.x + tx * L * 0.6 - nx * 3, hilt.y + ty * L * 0.6 - ny * 3, end.x, end.y);
  ctx.quadraticCurveTo(hilt.x + tx * L * 0.75 + nx * 12, hilt.y + ty * L * 0.75 + ny * 12, hilt.x + tx * L * 0.3 + nx * 6, hilt.y + ty * L * 0.3 + ny * 6);
  ctx.lineTo(hilt.x + nx * 2.5, hilt.y + ny * 2.5);
  ctx.closePath();
  ctx.fillStyle = STEEL;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(255,120,40,${0.35 + pulse * 0.3})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(hilt.x + tx * L * 0.3 + nx * 5, hilt.y + ty * L * 0.3 + ny * 5);
  ctx.quadraticCurveTo(hilt.x + tx * L * 0.72 + nx * 10, hilt.y + ty * L * 0.72 + ny * 10, end.x, end.y);
  ctx.stroke();
  ctx.restore();
  bruteArm(ctx, J, IFRIT, 0.86);
  // Brass on the forearm, and cracks of fire under the skin.
  const wr = { x: lerp(J.eN.x, J.hN.x, 0.35), y: lerp(J.eN.y, J.hN.y, 0.35) };
  const wq = { x: lerp(J.eN.x, J.hN.x, 0.78), y: lerp(J.eN.y, J.hN.y, 0.78) };
  line(ctx, [wr, wq], 6.6, INK);
  line(ctx, [wr, wq], 4.8, BRASS);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(255,120,40,${pulse})`;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (const [a0, b0] of [[J.hip, J.kN], [J.kN, J.fN], [J.sh, J.eN], [J.hip, J.kF]]) {
    const q = (k, o) => [lerp(a0.x, b0.x, k) + o, lerp(a0.y, b0.y, k)];
    ctx.moveTo(...q(0.2, 0.6));
    ctx.lineTo(...q(0.42, -0.9));
    ctx.lineTo(...q(0.6, 0.9));
    ctx.lineTo(...q(0.84, -0.4));
  }
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- public API

// What the elephant's crew borrow from the foot soldiers.
const CREW = { solve, footHelm, turban, weapon, roundShield };
const RIGS = {
  miner: { rig: minerRig, draw: drawMiner },
  blade: { rig: bladeRig, draw: drawBlade },
  mubariz: { rig: bladeRig, draw: drawMubariz },
  sapper: { rig: sapperRig, draw: drawSapper },
  banner: { rig: bannerRig, draw: drawBanner },
  archer: { rig: archerRig, draw: drawArcher },
  shield: { rig: shieldRig, draw: drawShield },
  storm: { rig: stormRig, draw: drawStorm },
  brute: { rig: bruteRig, draw: drawBrute },
  warlord: { rig: warlordRig, draw: drawWarlord },
};

export function newVis(u) {
  return { walk: Math.random() * TAU, spd: u.moving ?? 0, seed: Math.random(), hitT: -9, scarf: null, scarfAcc: 0, couch: 0, tip: null, trail: [], born: performance.now() / 1000 };
}

const STRIDE = { lancer: 34, horsearcher: 32, catapult: 12, ballista: 12, brute: 34, warlord: 38 };

// Advance the walk cycle from a smoothed speed rather than the raw position change, so the
// legs keep a steady rhythm whatever the display refresh rate and however the fixed-step
// simulation lines up with the frames.
export function stepVis(vis, u, dt) {
  const target = u.moving || 0;
  const rate = target > vis.spd ? 14 : 9;
  vis.spd += (target - vis.spd) * (1 - Math.exp(-dt * rate));
  if (vis.spd < 0.3 && target === 0) vis.spd = 0;
  vis.walk += ((vis.spd * dt) / (STRIDE[u.type] ?? 21)) * PI;
  if (u.def.charge || u.def.mount || u.type === 'lancer') {
    const charging = (u.chargeT ?? 0) > 0.4 || u.gallopT > 0;
    vis.couch = lerp(vis.couch ?? 0, charging ? 1 : 0, 1 - Math.exp(-7.5 * dt));
  }
}

// Draw a unit at (x, y) on screen. Returns world-space joints (for ragdolls, scarf and effects).
export function drawUnit(ctx, u, vis, x, y, scale, now, game, opts = {}) {
  const base = game ? teamColors(game, u.team) : TEAM_COLORS[u.team];
  // Forge upgrades this kind of soldier wears (a mail shirt, a longer spear, fire arrows...).
  const looks = game?.teams?.[u.team]?.looks?.[u.type];
  const col = looks?.size ? { ...base, up: looks } : base;
  const s = scale * (u.def.scale ?? 1);
  const facing = u.facing || 1;
  const w = 3.3;
  let J = null;
  ctx.save();
  ctx.translate(x, y);
  let sx = facing;
  if (u.atk?.kind === 'whirl') sx = facing * Math.cos((u.atk.t / (u.atk.dur ?? 0.65)) * TAU * 2);
  ctx.scale(sx * s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  if (game?.map) {
    const dark = game.feat?.dark ?? 0;
    const di = depthInk(u.z, game.map, dark);
    const bl = biomeLight(game.map, dark);
    _ink = di.ink;
    _far = di.far;
    _rim = opts.noRim ? null : bl.rim;
    _rimDir = bl.dir * (sx >= 0 ? 1 : -1);
  } else {
    _ink = INK;
    _far = INK_FAR;
    _rim = null;
    _rimDir = 1;
  }

  // The same light and ink for his clothes, and which clothes they are.
  light.ink = _ink;
  light.far = _far;
  light.rim = _rim;
  light.dir = _rimDir;
  light.fine = opts.fine ?? true;
  _swing = clamp(speedOf(u, vis) / 90, 0, 1.4) + Math.sin(now * 2.4 + vis.seed * 7) * 0.18;
  _kit = NAMED_KIT[u.type] ?? kitFor(u.type === 'catapult' || u.type === 'ballista' ? 'crew' : u.type, base);

  if (u.type === 'horsearcher') {
    const p = horseArcherRig(u, vis, now, game);
    J = drawHorseArcher(ctx, p, u, col, w, vis, now);
  } else if (u.def.charge || u.def.mount || u.type === 'lancer') {
    const mount = mountOf(u, col);
    const look = riderLook(u, col);
    const p = riderRig(u, vis, now, mount, look);
    p.mount = mount;
    p.look = look;
    J = drawLancer(ctx, p, u, col, w, vis, now);
  } else if (u.def.beast) {
    drawElephant(ctx, elephantRig(u, vis, now), u, col, now, CREW);
  } else if (u.type === 'catapult') {
    const p = catapultRig(u, vis, now);
    drawCatapult(ctx, p, u, col, w, vis, now);
  } else if (u.type === 'ballista') {
    const p = ballistaRig(u, vis, now);
    drawBallista(ctx, p, u, col, w, vis, now);
  } else {
    const R = RIGS[u.type];
    const p = R.rig(u, vis, now, game);
    J = solve(p);
    R.draw(ctx, J, p, u, col, w, vis, now);
  }
  _ink = INK;
  _far = INK_FAR;
  _rim = null;
  ctx.restore();
  // Should he fall, he falls in the clothes he fought in.
  vis.kit = _kit;
  vis.coat = _coat;
  vis.skin = u.type === 'brute' ? GHUL : u.type === 'warlord' ? IFRIT : null;
  if (!J) return null;
  // Map to world/screen space for effects.
  const map = (pt) => ({ x: x + pt.x * s * facing, y: y + pt.y * s });
  const out = {};
  for (const k of ['hip', 'kN', 'fN', 'kF', 'fF', 'neck', 'head', 'sh', 'eN', 'hN', 'eF', 'hF']) out[k] = map(J[k]);
  out.scale = s;
  if (vis.tip && (u.type === 'blade' || u.type === 'mubariz' || u.def.hero || u.def.commander)) out.tip = map(vis.tip);
  if (vis.orb && u.type === 'storm') out.orb = map(vis.orb);
  return out;
}

// How tall and wide a soldier stands with all he carries, for framing pictures of him.
export function frameOf(type, def) {
  const mounted = type === 'lancer' || def.mount;
  const siege = type === 'catapult' || type === 'ballista';
  const beast = !!def.beast;
  const k = def.scale ?? 1;
  return {
    mounted, siege, beast,
    // (A giant's height already counts his scale.)
    tall: beast ? 156 * k : def.height + (mounted ? 6 : siege ? 0 : type === 'banner' ? 32 : 12 * k),
    wide: siege ? 98 : beast ? 128 * k : mounted ? 84 : type === 'banner' ? 54 : 40 * k,
  };
}
const still = (type, team, def, id = 1, facing = 1) => ({
  id, type, team, def, x: 0, facing, moving: 0, state: 'idle', atk: null, cd: 0, mineT: 0, carry: 0,
  braceT: 0, chargeT: 0, stun: 0, hp: 1, maxHp: 1,
});

// Static portrait for UI cards. near: come in close, head to knee, so a small card shows the
// soldier and not mostly his legs.
export function drawPortrait(ctx, type, team, w, h, def, game = null, near = false) {
  const vis = { walk: 0.8, spd: 0, seed: 0.3, hitT: -9 };
  const f = frameOf(type, def);
  let scale = Math.min((h * 0.86) / f.tall, (w * 0.9) / f.wide);
  let y = h * 0.95;
  if (near) {
    const zoom = f.siege || f.beast ? 1 : f.mounted ? 1.28 : type === 'banner' ? 1.3 : 1.5;
    const close = Math.min(scale * zoom, (w * 0.98) / f.wide);
    if (close > scale) {
      scale = close;
      y = Math.max(h * 0.95, h * 0.05 + f.tall * scale);
    }
  }
  ctx.clearRect(0, 0, w, h);
  const ox = f.siege ? w * 0.48 : f.beast ? w * 0.5 : f.mounted ? w * 0.45 : type === 'banner' ? w * 0.54 : w * 0.46;
  drawUnit(ctx, still(type, team, def), vis, ox, y, scale, 0.4, game);
}

// A few soldiers standing together at one scale, front man first, for the wide cards: the tallest
// fills the height, and they face `facing`. Anyone who would not fit is left out.
export function drawRank(ctx, types, team, w, h, defs, game = null, facing = -1) {
  const fr = types.map((t) => frameOf(t, defs[t]));
  const scale = Math.min((h * 0.9) / Math.max(...fr.map((f) => f.tall)), h / 92, (w * 0.96) / fr[0].wide);
  ctx.clearRect(0, 0, w, h);
  const spots = [];
  let x = 0;
  for (const [i, t] of types.entries()) {
    const half = (fr[i].wide * scale * (fr[i].mounted || fr[i].beast || fr[i].siege ? 0.86 : 0.92)) / 2;
    if (i && x + half * 2 > w) continue;
    spots.push([t, x + half, i]);
    x += half * 2;
  }
  // The man in front is drawn last, over those behind him.
  for (const [t, at, i] of spots.reverse()) {
    const px = facing < 0 ? w - x + at : x - at;
    drawUnit(ctx, still(t, team, defs[t], i + 1, facing), { walk: 0.8 + i * 0.7, spd: 0, seed: 0.3 + i * 0.41, hitT: -9 }, px, h * 0.97, scale, 0.4 + i, game);
  }
}
