// Staged fortress damage, built from each fortress's own painted sprite so every crack,
// soot mark and breach sits on the masonry rather than floating over the sky.
//
// Stages follow the walls' health: 1 at 80%, 2 at 60%, 3 at 40%, 4 at 20%. Each adds cracks,
// knocks battlements off the skyline and darkens the stone with soot; from stage 2 fires burn
// on the walls, and from stage 3 the walls are breached. When the fortress falls it splits
// into jagged pieces above a ragged ruin line; they slump, tip and sink into the dust, and the
// smoking stump of the walls stays on the field.
import { INK } from './rig.mjs';

const TAU = Math.PI * 2;
const SCALE = 2; // offscreen canvases are drawn at twice the world size, for crisp edges
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  return c;
}

export const stageOf = (frac) => clamp(Math.floor((1 - clamp(frac, 0, 1)) * 5 + 1e-6), 0, 4);

export class FortDamage {
  // img: the fortress sprite; w, h: its size in world units; seed: varies the damage pattern;
  // front: +1 if the walls face right (the player's), -1 if they face left. Most damage lands
  // on the side facing the battlefield, where the camera usually sees it.
  constructor(img, w, h, seed, front = 1) {
    this.img = img;
    this.front = front;
    this.w = w;
    this.h = h;
    this.cw = Math.max(2, Math.round(w * SCALE));
    this.ch = Math.max(2, Math.round(h * SCALE));
    this.r = rng(seed * 7919 + 17);
    this.stages = [];
    this.analyse();
    this.plan();
  }

  // Read the sprite's alpha to find where the masonry is and the shape of its skyline.
  analyse() {
    const { cw, ch } = this;
    const c = canvas(cw, ch);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(this.img, 0, 0, cw, ch);
    this.alpha = g.getImageData(0, 0, cw, ch).data;
    this.sky = new Array(cw).fill(null); // first solid row per column
    let minX = cw;
    let maxX = 0;
    for (let x = 0; x < cw; x++) {
      for (let y = 0; y < ch; y++) {
        if (this.alpha[(y * cw + x) * 4 + 3] > 140) {
          this.sky[x] = y;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          break;
        }
      }
    }
    this.minX = minX;
    this.maxX = maxX;
    // The average stone colour, for rubble and breach rims.
    let rs = 0;
    let gs = 0;
    let bs = 0;
    let n = 0;
    for (let i = 0; i < this.alpha.length; i += 4 * 37) {
      if (this.alpha[i + 3] < 200) continue;
      rs += this.alpha[i];
      gs += this.alpha[i + 1];
      bs += this.alpha[i + 2];
      n++;
    }
    this.stone = n ? [rs / n, gs / n, bs / n].map(Math.round) : [150, 130, 110];
  }

  solid(x, y) {
    const { cw, ch } = this;
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= cw || y >= ch) return false;
    return this.alpha[(y * cw + x) * 4 + 3] > 200;
  }

  // A random point on solid masonry, between the given heights (fractions of the sprite).
  // Across the width, `0` is the back of the fortress and `1` the side facing the field.
  across(f) {
    const u = this.front > 0 ? f : 1 - f;
    return this.minX + u * (this.maxX - this.minX);
  }

  pointOnWall(v0 = 0.1, v1 = 0.9, f0 = 0.3) {
    for (let i = 0; i < 200; i++) {
      const x = this.across(f0 + this.r() * (1 - f0));
      const y = this.ch * (v0 + this.r() * (v1 - v0));
      if (this.solid(x, y)) return [x, y];
    }
    return [this.cw / 2, this.ch * 0.7];
  }

  // A column of the skyline that stands tall (a tower or merlons), for knocking pieces off.
  skylinePoint(high = 0.55, f0 = 0.25) {
    for (let i = 0; i < 200; i++) {
      const x = Math.round(clamp(this.across(f0 + this.r() * (1 - f0)), this.minX + 8, this.maxX - 8));
      const top = this.sky[x];
      if (top != null && top < this.ch * high) return [x, top];
    }
    const x = Math.round((this.minX + this.maxX) / 2);
    return [x, this.sky[x] ?? this.ch * 0.4];
  }

  plan() {
    const r = this.r;
    const s = SCALE;
    this.cracks = [];
    const perStage = [0, 3, 3, 4, 4];
    for (let stage = 1; stage <= 4; stage++) {
      for (let k = 0; k < perStage[stage]; k++) {
        const [x0, y0] = this.pointOnWall(0.12, 0.85);
        const pts = [[x0, y0]];
        let x = x0;
        let y = y0;
        let dir = (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.6);
        const steps = 5 + Math.floor(r() * 5);
        for (let i = 0; i < steps; i++) {
          dir += (r() - 0.5) * 0.7;
          const len = (7 + r() * 9) * s;
          x += Math.sin(dir) * len;
          y += Math.abs(Math.cos(dir)) * len * (0.6 + r() * 0.5);
          pts.push([x, y]);
        }
        const branch = pts.length > 3 ? { from: 2 + Math.floor(r() * (pts.length - 3)), dx: (r() < 0.5 ? -1 : 1) * (10 + r() * 14) * s, dy: (8 + r() * 12) * s } : null;
        this.cracks.push({ stage, pts, branch, width: (1.2 + r() * 0.8) * s });
      }
    }
    this.soot = [];
    const soot = [0, 0, 4, 4, 5];
    for (let stage = 2; stage <= 4; stage++) {
      for (let k = 0; k < soot[stage]; k++) {
        const [x, y] = this.pointOnWall(0.05, 0.7);
        this.soot.push({ stage, x, y, rad: (18 + r() * 34) * s, a: 0.35 + r() * 0.25 });
      }
    }
    // Battlements knocked off the skyline: one or two per stage.
    this.notches = [];
    for (let stage = 1; stage <= 4; stage++) {
      for (let k = 0; k < (stage >= 3 ? 2 : 1); k++) {
        const [x, top] = this.skylinePoint(stage < 3 ? 0.5 : 0.65);
        const half = (9 + r() * 14 + stage * 2) * s;
        const depth = (8 + r() * 12 + stage * 5) * s;
        const pts = [[x - half - 4 * s, top - 4]];
        const n = 6;
        for (let i = 0; i <= n; i++) {
          const f = i / n;
          const edge = Math.sin(f * Math.PI);
          pts.push([x - half + f * half * 2 + (r() - 0.5) * 4 * s, top + depth * edge * (0.7 + r() * 0.5)]);
        }
        pts.push([x + half + 4 * s, top - 4]);
        this.notches.push({ stage, x, y: top + depth * 0.5, pts });
      }
    }
    // Breaches torn in the walls at 40% and 20%.
    this.breaches = [];
    for (const stage of [3, 4]) {
      const [x, y] = this.pointOnWall(0.45, 0.8, 0.45);
      const rad = (stage === 3 ? 15 : 21) * s * (0.85 + r() * 0.3);
      const pts = [];
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const rr = rad * (0.65 + r() * 0.5);
        pts.push([x + Math.cos(a) * rr * 1.15, y + Math.sin(a) * rr * 0.9]);
      }
      this.breaches.push({ stage, x, y, rad, pts });
    }
    // Where fires burn: in the gaps of the battlements and in the breaches.
    this.fires = [];
    for (const n of this.notches) if (n.stage >= 2) this.fires.push({ stage: Math.max(2, n.stage), u: n.x / this.cw, v: (n.y + 6) / this.ch, size: 1.15 + r() * 0.5, seed: r() * 10 });
    for (const b of this.breaches) this.fires.push({ stage: b.stage, u: b.x / this.cw, v: (b.y + b.rad * 0.3) / this.ch, size: 1.3 + r() * 0.4, seed: r() * 10 });
    // The ruin line: what is left standing once the fortress falls.
    this.ruin = [];
    const cols = 16;
    for (let i = 0; i <= cols; i++) {
      const x = this.minX + ((this.maxX - this.minX) * i) / cols;
      this.ruin.push([x, this.ch * (0.6 + r() * 0.14)]);
    }
    // The pieces that fall: vertical slices with jagged edges, above the ruin line.
    const pieces = 5;
    const edges = [];
    for (let i = 0; i <= pieces; i++) {
      const bx = this.minX - 6 + ((this.maxX - this.minX + 12) * i) / pieces;
      const edge = [];
      for (let k = 0; k <= 6; k++) {
        const fy = k / 6;
        edge.push([i === 0 || i === pieces ? bx : bx + (r() - 0.5) * 26 * s, -20 * s + fy * (this.ch * 0.8 + 20 * s)]);
      }
      edges.push(edge);
    }
    this.pieces = [];
    const order = [2, 1, 3, 0, 4];
    for (let i = 0; i < pieces; i++) {
      const left = edges[i];
      const right = edges[i + 1];
      const poly = [...left, ...right.slice().reverse()];
      const cx = (left[0][0] + right[0][0]) / 2;
      this.pieces.push({
        poly, cx,
        delay: order.indexOf(i) * 0.16 + r() * 0.08,
        dur: 0.9 + r() * 0.35,
        drop: this.ch * (0.55 + r() * 0.25),
        tip: (cx < this.cw / 2 ? -1 : 1) * (0.08 + r() * 0.22),
        landed: false,
      });
    }
  }

  // The sprite with every feature up to the given stage applied.
  canvas(stage) {
    if (this.stages[stage]) return this.stages[stage];
    const { cw, ch } = this;
    const c = canvas(cw, ch);
    const g = c.getContext('2d');
    g.drawImage(this.img, 0, 0, cw, ch);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // Soot first, so cracks sit on top of it.
    g.globalCompositeOperation = 'source-atop';
    for (const p of this.soot) {
      if (p.stage > stage) continue;
      const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.rad);
      grad.addColorStop(0, `rgba(18,12,10,${p.a})`);
      grad.addColorStop(1, 'rgba(18,12,10,0)');
      g.fillStyle = grad;
      g.fillRect(p.x - p.rad, p.y - p.rad, p.rad * 2, p.rad * 2);
    }
    if (stage >= 3) {
      // The whole building greys and darkens as it burns.
      g.fillStyle = `rgba(20,14,12,${stage === 3 ? 0.12 : 0.22})`;
      g.fillRect(0, 0, cw, ch);
    }
    for (const cr of this.cracks) {
      if (cr.stage > stage) continue;
      const line = (pts, width, color, off = 0) => {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(x + off, y + off) : g.moveTo(x + off, y + off)));
        g.stroke();
      };
      line(cr.pts, cr.width * 0.7, 'rgba(255,236,200,0.28)', SCALE * 0.8); // lit lower lip
      line(cr.pts, cr.width, 'rgba(16,11,8,0.88)');
      if (cr.branch) {
        const [bx, by] = cr.pts[cr.branch.from];
        line([[bx, by], [bx + cr.branch.dx * 0.5, by + cr.branch.dy * 0.6], [bx + cr.branch.dx, by + cr.branch.dy]], cr.width * 0.7, 'rgba(16,11,8,0.8)');
      }
    }
    // Breaches: dark holes with a broken, lighter rim of exposed stone.
    const [sr, sg, sb] = this.stone;
    for (const b of this.breaches) {
      if (b.stage > stage) continue;
      g.beginPath();
      b.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fillStyle = 'rgb(20,13,10)';
      g.fill();
      g.lineWidth = 3 * SCALE;
      g.strokeStyle = `rgba(${Math.min(255, sr + 40)},${Math.min(255, sg + 34)},${Math.min(255, sb + 28)},0.55)`;
      g.stroke();
      g.lineWidth = 1.2 * SCALE;
      g.strokeStyle = INK;
      g.stroke();
    }
    // Battlements knocked clean off: cut them out of the sprite.
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    for (const n of this.notches) {
      if (n.stage > stage) continue;
      g.beginPath();
      n.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    this.stages[stage] = c;
    return c;
  }

  // A white silhouette of the building, flashed briefly when it is hit.
  flash() {
    if (this._flash) return this._flash;
    const c = canvas(this.cw, this.ch);
    const g = c.getContext('2d');
    g.drawImage(this.canvas(0), 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#fff6e6';
    g.fillRect(0, 0, this.cw, this.ch);
    this._flash = c;
    return c;
  }

  // What stays standing after the fall: the walls below the ruin line, scorched dark.
  ruinCanvas() {
    if (this._ruin) return this._ruin;
    const c = canvas(this.cw, this.ch);
    const g = c.getContext('2d');
    g.save();
    this.ruinPath(g);
    g.clip();
    g.drawImage(this.canvas(4), 0, 0);
    g.globalCompositeOperation = 'source-atop';
    const grad = g.createLinearGradient(0, this.ch * 0.55, 0, this.ch);
    grad.addColorStop(0, 'rgba(14,10,8,0.7)');
    grad.addColorStop(1, 'rgba(14,10,8,0.25)');
    g.fillStyle = grad;
    g.fillRect(0, 0, this.cw, this.ch);
    g.restore();
    // A ragged ink edge along the broken top.
    g.beginPath();
    this.ruin.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.globalCompositeOperation = 'source-atop';
    g.lineWidth = 2.4 * SCALE;
    g.strokeStyle = INK;
    g.stroke();
    this._ruin = c;
    return c;
  }

  ruinPath(g) {
    g.beginPath();
    g.moveTo(this.ruin[0][0] - 20, this.ch + 4);
    for (const [x, y] of this.ruin) g.lineTo(x, y);
    g.lineTo(this.ruin[this.ruin.length - 1][0] + 20, this.ch + 4);
    g.closePath();
  }

  // Draw the standing fortress at stage `stage` into a world-space box.
  draw(ctx, x, y, stage, flash = 0) {
    ctx.drawImage(this.canvas(stage), x, y, this.w, this.h);
    if (flash > 0) {
      ctx.globalAlpha = flash;
      ctx.drawImage(this.flash(), x, y, this.w, this.h);
      ctx.globalAlpha = 1;
    }
  }

  // Pre-cut each falling wall piece once so collapse animation blits without nested clipping.
  pieceCanvases() {
    if (this._pieces) return this._pieces;
    const src = this.canvas(4);
    this._pieces = this.pieces.map((p) => {
      const c = canvas(this.cw, this.ch);
      const g = c.getContext('2d');
      g.beginPath();
      p.poly.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.closePath();
      g.clip();
      g.beginPath();
      g.moveTo(-40 * SCALE, -400 * SCALE);
      g.lineTo(this.cw + 40 * SCALE, -400 * SCALE);
      for (let i = this.ruin.length - 1; i >= 0; i--) g.lineTo(this.ruin[i][0], this.ruin[i][1]);
      g.closePath();
      g.clip();
      g.drawImage(src, 0, 0);
      return c;
    });
    return this._pieces;
  }

  // Draw the fall, `t` seconds after the walls gave way. `base` is the ground line.
  drawCollapse(ctx, x, y, t, base) {
    const k = this.w / this.cw;
    ctx.drawImage(this.ruinCanvas(), x, y, this.w, this.h);
    const slabs = this.pieceCanvases();
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - this.w, y - this.h, this.w * 3, base - (y - this.h));
    ctx.clip();
    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      const q = clamp((t - p.delay) / p.dur, 0, 1);
      if (q >= 1) continue;
      const e = q * q;
      ctx.save();
      const pivotX = x + p.cx * k;
      const pivotY = base;
      ctx.translate(pivotX, pivotY + e * p.drop * k);
      ctx.rotate(e * p.tip);
      ctx.translate(-pivotX, -pivotY);
      ctx.globalAlpha = q > 0.75 ? 1 - (q - 0.75) / 0.25 : 1;
      ctx.drawImage(slabs[i], x, y, this.w, this.h);
      ctx.restore();
    }
    ctx.restore();
  }

  // Pieces that have just hit the ground this frame, so the renderer can raise dust.
  landings(t) {
    const out = [];
    for (const p of this.pieces) {
      if (p.landed || (t - p.delay) / p.dur < 0.5) continue;
      p.landed = true;
      out.push(p.cx / this.cw);
    }
    return out;
  }

  firesAt(stage, ruined) {
    if (ruined) {
      // A few fires smoulder along the broken top of the ruin.
      return (this._ruinFires ??= this.ruin.filter((_, i) => i % 4 === 2).map(([px, py], i) => ({ u: px / this.cw, v: py / this.ch + 0.02, size: 0.7 + (i % 2) * 0.3, seed: i * 3.1 })));
    }
    this._stageFires ??= [];
    return (this._stageFires[stage] ??= this.fires.filter((f) => f.stage <= stage));
  }

  notchFor(stage) {
    return this.notches.find((n) => n.stage === stage);
  }
}

let _fireGlow = null;
function fireGlowSprite() {
  if (_fireGlow) return _fireGlow;
  const c = canvas(64, 64);
  const g = c.getContext('2d');
  const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255,140,40,0.30)');
  glow.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 64, 64);
  return (_fireGlow = c);
}

// Flickering flames, drawn additively: several licking tongues of different heights over a
// hot core, with a soft glow. `size` scales the fire; `seed` desynchronises it.
export function drawFire(ctx, x, y, now, size, seed) {
  const f = (k, o = 0) => Math.sin(now * k + seed * 3.7 + o);
  const h = 24 * size * (1 + 0.1 * f(9.3));
  const w = 11 * size;
  const rad = h * 1.6;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(fireGlowSprite(), x - rad, y - h * 0.35 - rad, rad * 2, rad * 2);
  // One licking tongue: a curved flame whose tip sways and stretches over time.
  const tongue = (dx, hh, ww, color, k) => {
    const sway = ww * 0.9 * f(k, dx);
    const stretch = hh * (0.85 + 0.25 * (0.5 + 0.5 * f(k * 1.7, dx * 2)));
    const bx = x + dx;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(bx - ww, y);
    ctx.bezierCurveTo(bx - ww * 1.1, y - stretch * 0.35, bx - ww * 0.2 + sway * 0.4, y - stretch * 0.6, bx + sway, y - stretch);
    ctx.bezierCurveTo(bx + ww * 0.3 + sway * 0.4, y - stretch * 0.6, bx + ww * 1.1, y - stretch * 0.35, bx + ww, y);
    ctx.quadraticCurveTo(bx, y + ww * 0.35, bx - ww, y);
    ctx.fill();
  };
  tongue(-w * 0.75, h * 0.55, w * 0.5, 'rgba(230,60,20,0.5)', 7.1);
  tongue(w * 0.8, h * 0.5, w * 0.45, 'rgba(230,60,20,0.5)', 6.4);
  tongue(-w * 0.3, h * 0.85, w * 0.62, 'rgba(255,105,30,0.55)', 8.7);
  tongue(w * 0.35, h * 0.78, w * 0.6, 'rgba(255,105,30,0.55)', 9.9);
  tongue(0, h, w * 0.72, 'rgba(255,150,45,0.55)', 5.3);
  tongue(0, h * 0.55, w * 0.5, 'rgba(255,225,130,0.7)', 12.1);
  ctx.restore();
}
