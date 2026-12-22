// Visual effects: verlet ragdolls, particles, ground decals, lightning bolts and rings.
import { fallen, fallenMount, light } from './dress.mjs';
import { drawFallenElephant } from './elephant.mjs';
import { INK } from './rig.mjs';
import { tpx } from './text.mjs';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- ragdolls

const STICKS = [
  ['neck', 'head'], ['neck', 'hip'], ['neck', 'eN'], ['eN', 'hN'], ['neck', 'eF'], ['eF', 'hF'],
  ['hip', 'kN'], ['kN', 'fN'], ['hip', 'kF'], ['kF', 'fF'], ['head', 'hip'],
];
const JOINTS = ['head', 'neck', 'hip', 'eN', 'hN', 'eF', 'hF', 'kN', 'fN', 'kF', 'fF'];

export class Ragdoll {
  constructor(J, opts) {
    this.pts = {};
    const s = J.scale ?? 1;
    for (const k of JOINTS) {
      const p = J[k === 'neck' ? 'neck' : k] ?? J.hip;
      const jx = rand(-1, 1) * 18;
      this.pts[k] = { x: p.x, y: p.y, ox: p.x - (opts.vx + jx) / 60, oy: p.y - (-opts.vy + rand(-20, 20) * (k === 'head' ? 2 : 1)) / 60 };
    }
    this.sticks = STICKS.map(([a, b]) => [a, b, Math.hypot(this.pts[a].x - this.pts[b].x, this.pts[a].y - this.pts[b].y)]);
    this.ground = opts.ground;
    this.z = opts.z;
    this.age = 0;
    this.life = opts.life ?? 7;
    this.scale = s;
    this.accent = opts.accent;
    this.headR = 6.3 * s;
    this.width = 3.3 * s * (opts.thick ?? 1);
    this.look = opts.look ?? null; // the clothes he fell in (dress.mjs)
    this.weapon = opts.weapon ?? null;
    if (this.weapon) {
      const h = this.pts.hN;
      this.weapon.a = { x: h.x, y: h.y, ox: h.x - opts.vx * 0.8 / 60, oy: h.y + opts.vy * 1.2 / 60 };
      this.weapon.b = { x: h.x + this.weapon.len * s, y: h.y - 2, ox: h.x + this.weapon.len * s - opts.vx * 0.5 / 60, oy: h.y - 2 + opts.vy / 60 };
    }
    this.settled = 0;
    this.acc = 0;
  }

  update(dt) {
    this.age += dt;
    if (this.settled > 0.3) this.rest = Math.min(1, (this.rest ?? 0) + dt / 1.6);
    if (this.settled > 1.4 || dt <= 0) return;
    // Fixed 60Hz Verlet substeps so ragdolls fall and settle identically at 60/120/240Hz.
    const H = 1 / 60;
    this.acc = Math.min(this.acc + dt, 0.05);
    const g = 980;
    const step = (p, damp = 0.985) => {
      const vx = (p.x - p.ox) * damp;
      const vy = (p.y - p.oy) * damp;
      p.ox = p.x;
      p.oy = p.y;
      p.x += vx;
      p.y += vy + g * H * H;
      if (p.y > this.ground) {
        p.y = this.ground;
        p.ox = p.x - vx * 0.55;
        p.oy = p.y + vy * 0.25;
      }
    };
    while (this.acc >= H) {
      this.acc -= H;
      let motion = 0;
      for (const k of JOINTS) {
        const p = this.pts[k];
        const before = p.x + p.y;
        step(p);
        motion += Math.abs(p.x + p.y - before);
      }
      for (let it = 0; it < 4; it++) {
        for (const [a, b, len] of this.sticks) {
          const p = this.pts[a];
          const q = this.pts[b];
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const diff = ((d - len) / d) * 0.5;
          p.x += dx * diff;
          p.y += dy * diff;
          q.x -= dx * diff;
          q.y -= dy * diff;
        }
        const head = this.pts.head;
        if (head.y > this.ground - this.headR * 0.8) head.y = this.ground - this.headR * 0.8;
      }
      if (this.weapon) {
        const { a, b } = this.weapon;
        step(a, 0.98);
        step(b, 0.98);
        const len = this.weapon.len * this.scale;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = ((d - len) / d) * 0.5;
        a.x += dx * diff;
        a.y += dy * diff;
        b.x -= dx * diff;
        b.y -= dy * diff;
      }
      this.settled = motion < 0.4 ? this.settled + H : 0;
      if (this.settled > 1.4) break;
    }
  }

  draw(ctx) {
    const fade = this.age > this.life ? Math.max(0, 1 - (this.age - this.life) / 1.5) : 1;
    if (fade <= 0) return;
    // Once a body has come to rest it sinks back into the ground (down to 55%), so the fallen
    // read as part of the field and the living stay the darkest, sharpest shapes in a melee.
    ctx.globalAlpha = fade * (1 - 0.45 * (this.rest ?? 0));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // At rest he no longer changes, so he is painted once and the picture kept.
    if (this.look && this.settled > 1.4 && typeof document !== 'undefined') this.drawAtRest(ctx);
    else this.paint(ctx);
    ctx.globalAlpha = 1;
  }

  drawAtRest(ctx) {
    const m = ctx.getTransform();
    const px = Math.abs(m.a);
    if (this.still?.px !== px) {
      const xs = [];
      const ys = [];
      for (const p of [...Object.values(this.pts), ...(this.weapon ? [this.weapon.a, this.weapon.b] : [])]) {
        xs.push(p.x);
        ys.push(p.y);
      }
      const pad = 13 * this.scale;
      const l = Math.min(...xs) - pad;
      const t = Math.min(...ys) - pad;
      const c = document.createElement('canvas');
      c.width = Math.ceil((Math.max(...xs) + pad - l) * px);
      c.height = Math.ceil((Math.max(...ys) + pad - t) * px);
      const g = c.getContext('2d');
      g.setTransform(px, 0, 0, px, -l * px, -t * px);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      this.paint(g);
      this.still = { c, l, t, px };
    }
    const q = this.still;
    ctx.drawImage(q.c, q.l, q.t, q.c.width / px, q.c.height / px);
  }

  paint(ctx) {
    const P = this.pts;
    if (this.weapon) {
      ctx.beginPath();
      ctx.moveTo(this.weapon.a.x, this.weapon.a.y);
      ctx.lineTo(this.weapon.b.x, this.weapon.b.y);
      ctx.lineWidth = 3.4 * this.scale;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 1.8 * this.scale;
      ctx.strokeStyle = this.weapon.color;
      ctx.stroke();
    }
    if (this.look) {
      light.fine = false;
      fallen(ctx, P, this.look, this.scale);
      return;
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = this.width;
    ctx.beginPath();
    const path = [['hip', 'kF', 'fF'], ['neck', 'eF', 'hF'], ['hip', 'neck'], ['hip', 'kN', 'fN'], ['neck', 'eN', 'hN']];
    for (const chain of path) {
      ctx.moveTo(P[chain[0]].x, P[chain[0]].y);
      for (let i = 1; i < chain.length; i++) ctx.lineTo(P[chain[i]].x, P[chain[i]].y);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.head.x, P.head.y, this.headR, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
    if (this.accent) {
      ctx.fillStyle = this.accent;
      ctx.beginPath();
      ctx.arc(P.head.x, P.head.y, this.headR * 0.45, 0, TAU);
      ctx.fill();
    }
  }

  get dead() {
    return this.age > this.life + 1.5;
  }
}

// What a rider, an engine or a great beast leaves behind.
export class Corpse {
  constructor(x, ground, facing, kind, color, z, scale = 1, coat = null) {
    Object.assign(this, { x, ground, facing, kind, color, z, scale, coat, age: 0, life: 7 });
  }

  update(dt) {
    this.age += dt;
  }

  draw(ctx) {
    const fade = this.age > this.life ? Math.max(0, 1 - (this.age - this.life) / 1.5) : 1;
    if (fade <= 0) return;
    const tip = Math.min(1, this.age / 0.55);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(this.x, this.ground);
    ctx.scale(this.facing * this.scale, this.scale);
    ctx.lineCap = 'round';
    if (this.kind === 'horse' || this.kind === 'camel') {
      fallenMount(ctx, this.kind, tip, this.coat ?? (this.kind === 'camel' ? '#8f6540' : '#5b3a22'), this.color);
    } else if (this.kind === 'elephant') {
      // The great beast topples onto its side; the tower spills.
      drawFallenElephant(ctx, tip, this.color);
    } else if (this.kind === 'catapult') {
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(-34, -6);
      ctx.lineTo(30, -4 + tip * 2);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#6e4b2c';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(-6 + Math.cos(-0.4 - tip) * 28, -6 + Math.sin(-0.4 - tip * 0.9) * 28);
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-22, -6, 9, 0, TAU);
      ctx.lineWidth = 2.4;
      ctx.stroke();
    } else if (this.kind === 'ballista') {
      // A broken ballista: its stock tipped on a cracked wheel, the bow snapped, a bolt in the sand.
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = INK;
      for (const wx of [-18, 14]) {
        ctx.beginPath();
        ctx.arc(wx, -7, 7, 0, TAU);
        ctx.stroke();
      }
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-30, -4);
      ctx.lineTo(26, -14 + tip * 4);
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#6e4b2c';
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(18, -12 + tip * 4);
      ctx.quadraticCurveTo(26, -30, 12, -38);
      ctx.moveTo(22, -10 + tip * 4);
      ctx.quadraticCurveTo(34, -4, 38, 2);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-40, 1);
      ctx.lineTo(-12, 3);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(-12, 3);
      ctx.lineTo(-17, 0);
      ctx.lineTo(-17, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  get dead() {
    return this.age > this.life + 1.5;
  }
}

// ---------------------------------------------------------------- soft puffs

// Smoke and dust are drawn as soft, lumpy puffs instead of flat discs: each puff is a few
// overlapping radial blobs pre-rendered once per colour (three shapes each) and stamped with
// drawImage, so a burning wall gives off billows that thin out as they rise.
const PUFF = 64;
const puffCache = new Map();
// The same colour at zero alpha, so a pale dust puff does not fade through black at its edge.
function clearOf(color) {
  if (color.startsWith('#')) {
    const h = color.length === 4 ? color.slice(1).split('').map((c) => c + c).join('') : color.slice(1, 7);
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},0)`;
  }
  const m = color.match(/rgba?\(([^,]+),([^,]+),([^,)]+)/);
  return m ? `rgba(${m[1]},${m[2]},${m[3]},0)` : 'rgba(0,0,0,0)';
}
function puffSprites(color) {
  let set = puffCache.get(color);
  if (set) return set;
  set = [];
  for (let v = 0; v < 3; v++) {
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(PUFF, PUFF) : Object.assign(document.createElement('canvas'), { width: PUFF, height: PUFF });
    const g = c.getContext('2d');
    let seed = v * 7919 + 17;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const blobs = 5 + v;
    for (let i = 0; i < blobs; i++) {
      const a = r() * TAU;
      const d = i === 0 ? 0 : (0.12 + r() * 0.16) * PUFF;
      const cx = PUFF / 2 + Math.cos(a) * d;
      const cy = PUFF / 2 + Math.sin(a) * d * 0.8;
      const rad = (i === 0 ? 0.36 : 0.2 + r() * 0.12) * PUFF;
      const grad = g.createRadialGradient(cx, cy - rad * 0.2, 0, cx, cy, rad);
      grad.addColorStop(0, color);
      grad.addColorStop(0.55, color);
      grad.addColorStop(1, clearOf(color));
      g.globalAlpha = i === 0 ? 0.75 : 0.5;
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, rad, 0, TAU);
      g.fill();
    }
    set.push(c);
  }
  puffCache.set(color, set);
  return set;
}
// Grey that smoke thins into as it climbs.
const SMOKE_LIGHT = 'rgb(120,112,104)';

// ---------------------------------------------------------------- particles & co

const MAX_PARTS = 1400;
const MAX_ADD = 900;

// Chunked persistent ground-wear strip: when blood, craters, scorch marks, hoof prints or
// arrows fade from the active decal list, they stamp permanently at subtle opacity onto 512px
// offscreen chunks so the contested plain remembers every charge and volley (1 drawImage/chunk).
export class GroundWear {
  constructor(y0 = 440, h = 280, chunkW = 512) {
    this.y0 = y0;
    this.h = h;
    this.chunkW = chunkW;
    this.chunks = new Map();
    this.stamped = 0;
  }

  clear() {
    this.chunks.clear();
    this.stamped = 0;
  }

  chunk(idx) {
    let c = this.chunks.get(idx);
    if (c) return c;
    if (typeof document === 'undefined') return null;
    c = document.createElement('canvas');
    c.width = this.chunkW;
    c.height = this.h;
    this.chunks.set(idx, c);
    return c;
  }

  stamp(d, scorchImg = null) {
    if (!d || d.x == null || d.y == null) return;
    const idx = Math.floor(d.x / this.chunkW);
    this.stamped++;
    const c = this.chunk(idx);
    if (!c) return;
    const g = c.getContext('2d');
    const lx = d.x - idx * this.chunkW;
    const ly = d.y - this.y0;
    if (ly < -20 || ly > this.h + 20) return;
    g.save();
    g.globalAlpha = 0.32 * (d.alpha ?? 0.7);
    if (d.kind === 'stain') {
      g.fillStyle = d.color ?? '#4a0d12';
      g.beginPath();
      g.ellipse(lx, ly, (d.r ?? 4) * 1.6, (d.r ?? 4) * 0.45, 0, 0, TAU);
      g.fill();
    } else if (d.kind === 'crater') {
      g.fillStyle = 'rgba(15, 12, 10, 0.65)';
      g.beginPath();
      g.ellipse(lx, ly, d.r ?? 24, (d.r ?? 24) * 0.22, 0, 0, TAU);
      g.fill();
    } else if (d.kind === 'scorch') {
      if (scorchImg) g.drawImage(scorchImg, lx - (d.r ?? 40), ly - (d.r ?? 40) * 0.3, (d.r ?? 40) * 2, (d.r ?? 40) * 0.6);
      else {
        g.fillStyle = 'rgba(12, 10, 14, 0.55)';
        g.beginPath();
        g.ellipse(lx, ly, d.r ?? 40, (d.r ?? 40) * 0.28, 0, 0, TAU);
        g.fill();
      }
    } else if (d.kind === 'arrow') {
      g.globalAlpha = 0.28;
      const len = 11;
      g.lineWidth = 1.1;
      g.strokeStyle = '#2b241d';
      g.beginPath();
      g.moveTo(lx, ly);
      g.lineTo(lx - Math.cos(d.ang ?? 0.8) * len, ly - Math.sin(d.ang ?? 0.8) * len);
      g.stroke();
    } else if (d.kind === 'hoof') {
      g.globalAlpha = 0.22;
      g.fillStyle = '#241911';
      g.beginPath();
      g.ellipse(lx, ly, d.r ?? 5, 1.8, 0, 0, TAU);
      g.fill();
    }
    g.restore();
  }

  draw(ctx, x0, x1) {
    if (!this.chunks.size) return;
    const lo = Math.floor(x0 / this.chunkW);
    const hi = Math.floor(x1 / this.chunkW);
    for (let idx = lo; idx <= hi; idx++) {
      const c = this.chunks.get(idx);
      if (c) ctx.drawImage(c, idx * this.chunkW, this.y0);
    }
  }
}

// A round glow that fades to nothing at its edge, painted once for each colour.
const dots = new Map();
function softDot(color) {
  let c = dots.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d');
  const fade = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  for (const [at, a] of [[0, 0], [0.35, 0.35], [0.7, 0.8], [1, 1]]) fade.addColorStop(at, `rgba(0,0,0,${a})`);
  g.fillStyle = color;
  g.fillRect(0, 0, 48, 48);
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = fade;
  g.fillRect(0, 0, 48, 48);
  dots.set(color, c);
  return c;
}

export class Effects {
  constructor() {
    this.parts = [];
    this.add = [];
    this.decals = [];
    this.wear = new GroundWear();
    this.bodies = [];
    this.bolts = [];
    this.rings = [];
    this.texts = [];
    this.trauma = 0;
    this.flash = 0;
    this.flashColor = '255,255,255';
  }

  clear() {
    this.parts.length = 0;
    this.add.length = 0;
    this.decals.length = 0;
    this.wear.clear();
    this.bodies.length = 0;
    this.bolts.length = 0;
    this.rings.length = 0;
    this.texts.length = 0;
    this.trauma = 0;
    this.flash = 0;
  }

  // Shake adds up, but only so far in one frame and never past a cap, so a volley of hits or a
  // collapsing wall does not turn the whole screen to jelly.
  shake(amount) {
    const add = Math.min(amount, Math.max(0, 0.45 - (this.frameShake ?? 0)));
    this.frameShake = (this.frameShake ?? 0) + add;
    this.trauma = Math.min(0.85, this.trauma + add);
  }

  emit(kind, x, y, n, o = {}) {
    // Nothing new is born while time stands still (paused, or the battle report showing), and
    // the particle lists have a ceiling so one burning crowd cannot swamp a slow machine.
    if (this.frozen) return;
    const list = o.additive ? this.add : this.parts;
    const room = Math.floor((o.additive ? MAX_ADD : MAX_PARTS) * (this.budget ?? 1)) - list.length;
    if (room <= 0) return;
    n = Math.min(n, room);
    for (let i = 0; i < n; i++) {
      const a = o.angle != null ? o.angle + rand(-(o.spread ?? 0.6), o.spread ?? 0.6) : rand(0, TAU);
      const sp = rand(o.speed?.[0] ?? 40, o.speed?.[1] ?? 160);
      const p = {
        kind, x: x + rand(-(o.jitter ?? 0), o.jitter ?? 0), y: y + rand(-(o.jitterY ?? o.jitter ?? 0), o.jitterY ?? o.jitter ?? 0),
        vx: Math.cos(a) * sp + (o.vx ?? 0), vy: Math.sin(a) * sp + (o.vy ?? 0),
        life: rand(o.life?.[0] ?? 0.4, o.life?.[1] ?? 0.9), age: 0,
        size: rand(o.size?.[0] ?? 1.5, o.size?.[1] ?? 3.5), color: o.color ?? '#fff',
        g: o.g ?? 0, drag: o.drag ?? 1.5, ground: o.ground ?? Infinity, rot: rand(0, TAU), vr: rand(-10, 10), stain: o.stain ?? false,
        z: o.z ?? 0.5, grow: o.grow ?? 0, gear: o.gear ?? null, accent: o.accent ?? null,
      };
      (o.additive ? this.add : this.parts).push(p);
    }
  }

  decal(d) {
    this.decals.push({ age: 0, life: d.life ?? 22, ...d });
    if (this.decals.length > 260) {
      const evicted = this.decals.splice(0, this.decals.length - 260);
      const sc = typeof document !== 'undefined' ? this.scorchSprite() : null;
      for (const old of evicted) this.wear.stamp(old, sc);
    }
  }

  body(b) {
    this.bodies.push(b);
    if (this.bodies.length > 70) this.bodies.shift();
  }

  bolt(pts, color, width = 1) {
    // Pre-jag the polyline; re-jag a couple of times while it flickers.
    const make = () => {
      const out = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        const segs = Math.max(4, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 14));
        for (let s = 0; s < segs; s++) {
          const t = s / segs;
          const j = s === 0 ? 0 : rand(-9, 9) * width;
          out.push([x1 + (x2 - x1) * t + j * 0.4, y1 + (y2 - y1) * t + j]);
        }
      }
      out.push(pts[pts.length - 1]);
      return out;
    };
    this.bolts.push({ make, path: make(), age: 0, life: 0.32, color, width });
  }

  ring(x, y, r, color, life = 0.45, width = 3) {
    this.rings.push({ x, y, r, color, life, age: 0, width });
  }

  // Words over the field. The same call again nearby freshens the one already up, and a different
  // one goes above it: six riders flanking at once say "Flank!" once, not six times over each other.
  text(x, y, str, color, size = 13) {
    if (/[a-z]/i.test(str)) {
      const wide = (s, z) => s.length * tpx(z) * 0.27;
      const again = this.texts.find((o) => o.str === str && o.age < 0.9 && Math.abs(o.x - x) < 170);
      if (again) {
        again.age = Math.min(again.age, 0.25);
        again.pop = 1;
        return;
      }
      const line = tpx(size) * 1.25;
      for (let i = 0; i < 4; i++) {
        const o = this.texts.find((t) => t.age < 0.8 && Math.abs(t.x - x) < wide(t.str, t.size) + wide(str, size) && Math.abs(t.y - (t.age / t.life) * 26 - y) < line);
        if (!o) break;
        y = o.y - (o.age / o.life) * 26 - line;
      }
    }
    this.texts.push({ x, y, str, color, size, age: 0, life: 1.1 });
  }

  // A gold gain (+16). Gains of the same kind landing close together, such as several miners
  // unloading at the gate at once, add up into one number that pops, instead of being drawn on
  // top of each other.
  gain(x, y, amount, color, size = 13, kind = 'gold') {
    const t = this.texts.find((o) => o.kind === kind && o.age < 0.6 && Math.abs(o.x - x) < 46);
    if (t) {
      t.amount += amount;
      t.str = `+${Math.round(t.amount)}`;
      t.age = Math.min(t.age, 0.12);
      t.pop = 1;
      return;
    }
    this.texts.push({ x, y, str: `+${Math.round(amount)}`, amount, kind, color, size, age: 0, life: 1.1, pop: 0 });
  }

  update(dt) {
    this.frameShake = 0;
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    this.flash = Math.max(0, this.flash - dt * 3);
    const swapPop = (list, i) => {
      const last = list.length - 1;
      if (i !== last) list[i] = list[last];
      list.pop();
    };
    const compact = (list, keep) => {
      let w = 0;
      for (let i = 0; i < list.length; i++) if (keep(list[i])) list[w++] = list[i];
      list.length = w;
    };
    const upd = (list) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) {
          swapPop(list, i);
          continue;
        }
        p.vy += p.g * dt;
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.size += p.grow * dt;
        if (p.y > p.ground) {
          if (p.stain) {
            this.decal({ kind: 'stain', x: p.x, y: p.ground + rand(-2, 2), r: p.size * rand(0.9, 1.7), color: p.color, life: 26, alpha: 0.5 });
            swapPop(list, i);
            continue;
          }
          p.y = p.ground;
          p.vy *= -0.3;
          p.vx *= 0.6;
          p.vr *= 0.5;
        }
      }
    };
    upd(this.parts);
    upd(this.add);
    const sc = typeof document !== 'undefined' && this.decals.length ? this.scorchSprite() : null;
    for (const d of this.decals) d.age += dt;
    compact(this.decals, (d) => {
      if (d.age < d.life + 2) return true;
      this.wear.stamp(d, sc);
      return false;
    });
    for (const b of this.bodies) b.update(dt);
    compact(this.bodies, (b) => !b.dead);
    const boltProb = dt > 0 ? 1 - Math.pow(0.55, dt * 60) : 0;
    for (const b of this.bolts) {
      b.age += dt;
      if (b.age < 0.18 && Math.random() < boltProb) b.path = b.make();
    }
    compact(this.bolts, (b) => b.age < b.life);
    for (const r of this.rings) r.age += dt;
    compact(this.rings, (r) => r.age < r.life);
    for (const t of this.texts) {
      t.age += dt;
      if (t.pop) t.pop = Math.max(0, t.pop - dt * 5);
    }
    compact(this.texts, (t) => t.age < t.life);
  }

  scorchSprite() {
    if (this._scorch) return this._scorch;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(10, 10, 14, 0.6)');
    gr.addColorStop(1, 'rgba(10, 10, 14, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return (this._scorch = c);
  }

  drawDecals(ctx, x0, x1) {
    for (const d of this.decals) {
      if (d.x < x0 - 60 || d.x > x1 + 60) continue;
      const fade = d.age > d.life ? Math.max(0, 1 - (d.age - d.life) / 2) : 1;
      ctx.globalAlpha = fade * (d.alpha ?? 0.7);
      if (d.kind === 'stain') {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.r * 1.6, d.r * 0.45, 0, 0, TAU);
        ctx.fill();
      } else if (d.kind === 'crater') {
        ctx.fillStyle = 'rgba(15, 12, 10, 0.55)';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.r, d.r * 0.22, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 240, 220, 0.08)';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y - d.r * 0.06, d.r * 0.7, d.r * 0.12, 0, 0, TAU);
        ctx.fill();
      } else if (d.kind === 'arrow') {
        ctx.globalAlpha = fade;
        const len = 13;
        const ex = d.x - Math.cos(d.ang) * len;
        const ey = d.y - Math.sin(d.ang) * len;
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = '#2b241d';
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.fillStyle = d.color ?? '#ddd';
        ctx.fillRect(ex - 1.5, ey - 1.5, 3, 3);
      } else if (d.kind === 'scorch') {
        ctx.drawImage(this.scorchSprite(), d.x - d.r, d.y - d.r * 0.3, d.r * 2, d.r * 0.6);
      }
    }
    ctx.globalAlpha = 1;
  }

  // painted: the compositor draws the smoke and dust, so only the solid bits are drawn here.
  drawParticles(ctx, x0 = -Infinity, x1 = Infinity, painted = false) {
    for (const p of this.parts) {
      if (painted && (p.kind === 'dust' || p.kind === 'smoke')) continue;
      if (p.x < x0 - 60 || p.x > x1 + 60) continue;
      const t = p.age / p.life;
      const a = 1 - t;
      if (p.kind === 'dust' || p.kind === 'smoke') {
        // Fade in quickly, then thin out; smoke also pales from soot to grey as it rises.
        const env = Math.min(1, t / 0.12) * (1 - t) ** 1.2;
        const smoke = p.kind === 'smoke';
        const rad = p.size * 1.45;
        const v = p.variant ?? (p.variant = Math.floor(Math.random() * 3));
        ctx.globalAlpha = env * (smoke ? 0.62 : 0.48);
        ctx.drawImage(puffSprites(p.color)[v], p.x - rad, p.y - rad, rad * 2, rad * 2);
        if (smoke && t > 0.25) {
          ctx.globalAlpha = env * 0.35 * Math.min(1, (t - 0.25) / 0.4);
          ctx.drawImage(puffSprites(SMOKE_LIGHT)[(v + 1) % 3], p.x - rad * 1.05, p.y - rad * 1.05, rad * 2.1, rad * 2.1);
        }
      } else if (p.kind === 'gear') {
        ctx.globalAlpha = Math.min(1, a * 2.4);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const sz = p.size;
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = INK;
        if (p.gear === 'shield') {
          ctx.fillStyle = p.accent || '#7a5230';
          ctx.beginPath();
          ctx.ellipse(0, 0, sz, sz * 0.72, 0, 0, TAU);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#d6b46c';
          ctx.beginPath();
          ctx.arc(0, 0, sz * 0.25, 0, TAU);
          ctx.fill();
        } else if (p.gear === 'helm') {
          ctx.fillStyle = '#8b939e';
          ctx.beginPath();
          ctx.arc(0, 1, sz * 0.8, Math.PI, TAU);
          ctx.lineTo(sz * 0.85, 2.5);
          ctx.lineTo(-sz * 0.85, 2.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.strokeStyle = '#dce2e8';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-sz, 0);
          ctx.quadraticCurveTo(0, -sz * 0.35, sz, -sz * 0.15);
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.kind === 'debris') {
        ctx.globalAlpha = Math.min(1, a * 3);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        // An irregular chip of stone with a dark edge and a lit face, not a flat square.
        const sz = p.size;
        const k = p.shape ?? (p.shape = [0.7 + Math.random() * 0.5, 0.5 + Math.random() * 0.5, 0.8 + Math.random() * 0.4]);
        ctx.beginPath();
        ctx.moveTo(-sz * k[0], sz * 0.2);
        ctx.lineTo(-sz * 0.3, -sz * 0.6 * k[1] - sz * 0.2);
        ctx.lineTo(sz * k[2], -sz * 0.35);
        ctx.lineTo(sz * 0.6, sz * 0.55);
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.fill();
        if (sz > 1.6) {
          ctx.lineWidth = 0.7;
          ctx.strokeStyle = 'rgba(20,14,10,0.7)';
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,240,215,0.18)';
          ctx.beginPath();
          ctx.moveTo(-sz * 0.3, -sz * 0.6 * k[1] - sz * 0.2);
          ctx.lineTo(sz * k[2], -sz * 0.35);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (p.kind === 'ink') {
        ctx.globalAlpha = Math.min(1, a * 2.5);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.8, Math.atan2(p.vy, p.vx), 0, TAU);
        ctx.fill();
      } else if (p.kind === 'snow') {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawAdditive(ctx, x0 = -Infinity, x1 = Infinity) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.add) {
      if (p.x < x0 - 60 || p.x > x1 + 60) continue;
      const t = p.age / p.life;
      const a = 1 - t;
      ctx.globalAlpha = a;
      if (p.kind === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
      } else if (p.size > 2) {
        const r = p.size * (p.kind === 'glow' ? 1.25 + t : 1.25);
        ctx.drawImage(softDot(p.color), p.x - r, p.y - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      }
    }
    ctx.restore();
  }

  // Lightning, and the rings that spread from a heavy blow.
  drawBolts(ctx, x0 = -Infinity, x1 = Infinity) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.bolts) {
      const a = 1 - b.age / b.life;
      ctx.globalAlpha = a;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(b.path[0][0], b.path[0][1]);
      for (const [x, y] of b.path) ctx.lineTo(x, y);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 7 * b.width;
      ctx.globalAlpha = a * 0.25;
      ctx.stroke();
      ctx.lineWidth = 3 * b.width;
      ctx.globalAlpha = a * 0.7;
      ctx.stroke();
      ctx.lineWidth = 1.2 * b.width;
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = a;
      ctx.stroke();
    }
    ctx.restore();
    for (const r of this.rings) {
      if (r.x < x0 - r.r * 1.5 || r.x > x1 + r.r * 1.5) continue;
      const t = r.age / r.life;
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width * (1 - t * 0.5);
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r * (0.3 + t * 0.9), r.r * (0.3 + t * 0.9) * 0.3, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawTexts(ctx) {
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const t of this.texts) {
      const k = t.age / t.life;
      ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      ctx.font = `700 ${Math.round(tpx(t.size) * (1 + (t.pop ?? 0) * 0.35))}px "Reem Kufi", "Trebuchet MS", system-ui, sans-serif`;
      const y = t.y - k * 26;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10,10,12,0.8)';
      ctx.strokeText(t.str, t.x, y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, y);
    }
    ctx.globalAlpha = 1;
  }
}
