// Smoke, dust, flame, embers and sparks, packed for the graphics card: twelve numbers each,
// written straight into one array so nothing is allocated while a battle runs.
export const STRIDE = 12;
export const MAX_SPRITES = 2400;

const PUFF = 0;
const EMBER = 1;
const FLAME = 2;
const SPARK = 3;

const colours = new Map();
// A CSS colour as [r, g, b, a], each 0 to 1. The particles use a few dozen, so each is read once.
export function rgba(css) {
  let c = colours.get(css);
  if (c) return c;
  c = [1, 1, 1, 1];
  if (css?.[0] === '#') {
    const h = css.length < 6 ? [...css.slice(1)].map((d) => d + d).join('') : css.slice(1);
    for (let i = 0; i < 3; i++) c[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16) / 255;
    if (h.length === 8) c[3] = parseInt(h.slice(6), 16) / 255;
  } else {
    const n = css?.match(/-?[\d.]+/g);
    if (n?.length >= 3) c = [n[0] / 255, n[1] / 255, n[2] / 255, n[3] == null ? 1 : +n[3]];
  }
  colours.set(css, c);
  return c;
}

export class SpriteBatch {
  constructor(max = MAX_SPRITES) {
    this.data = new Float32Array(max * STRIDE);
    this.max = max;
    this.n = 0;
  }

  clear() {
    this.n = 0;
  }

  push(x, y, size, turn, c, a, kind, age, seed, stretch) {
    if (this.n >= this.max) return;
    const d = this.data;
    let i = this.n++ * STRIDE;
    d[i++] = x;
    d[i++] = y;
    d[i++] = size;
    d[i++] = turn;
    d[i++] = c[0];
    d[i++] = c[1];
    d[i++] = c[2];
    d[i++] = a;
    d[i++] = kind;
    d[i++] = age;
    d[i++] = seed;
    d[i] = stretch;
  }

  // Everything soft or glowing among the effects, in screen units. (x, y) is the view's top left.
  effects(fx, x, y, w, h) {
    for (const p of fx.parts) {
      if (p.kind !== 'dust' && p.kind !== 'smoke') continue;
      const px = p.x - x;
      const py = p.y - y;
      const r = p.size * 1.75;
      if (px < -r || px > w + r || py < -r || py > h + r) continue;
      const t = p.age / p.life;
      const smoke = p.kind === 'smoke';
      const env = Math.min(1, t / 0.12) * (1 - t) ** 1.2;
      const c = rgba(p.color);
      this.push(px, py, r, p.rot * 0.12, smoke ? pale(c, t) : c, env * (smoke ? 0.82 : 0.6) * c[3], PUFF, t, seedOf(p), 1);
    }
    for (const p of fx.add) {
      const px = p.x - x;
      const py = p.y - y;
      if (px < -60 || px > w + 60 || py < -60 || py > h + 60) continue;
      const t = p.age / p.life;
      const c = rgba(p.color);
      if (p.kind === 'spark') {
        const v = Math.hypot(p.vx, p.vy) || 1;
        const wide = Math.max(0.9, p.size * 0.62);
        const len = Math.max(wide * 1.6, v * 0.022 + p.size);
        this.push(px, py, wide, Math.atan2(-p.vx, p.vy), c, (1 - t) * c[3], SPARK, t, 0, len / wide);
      } else if (p.kind === 'flame') {
        const r = p.size * (1.9 + t * 0.8);
        this.push(px, py - r * 0.6, r, Math.max(-0.7, Math.min(0.7, p.vx * 0.006)), WHITE, Math.min(1, t / 0.15 + 0.4), FLAME, t, seedOf(p), 1.7);
      } else {
        this.push(px, py, p.size * (2.4 + t * 2), 0, c, (1 - t) * c[3], EMBER, t, 0, 1);
      }
    }
  }

  // A steady fire: a few tongues that rise and are born again, so a burning wall never repeats.
  fire(x, y, size, now, seed, strength = 1) {
    const h = 24 * size;
    this.push(x, y - h * 0.3, h * 1.9, 0, FIRELIGHT, 0.24 * strength * (0.9 + 0.1 * Math.sin(now * 11 + seed * 5)), EMBER, 0, 0, 0.85);
    for (let i = 0; i < 6; i++) {
      const s = (seed * 0.37 + i * 0.618) % 1;
      const t = (now * (1.05 + s * 0.6) + i / 6 + s) % 1;
      const r = h * (0.5 + 0.34 * s) * (1 - t * 0.35);
      const dx = (i / 5 - 0.5) * 17 * size + Math.sin(now * 3.1 + i * 2 + seed) * 2.4 * size;
      this.push(x + dx * (1 - t * 0.5), y - r * 0.85 - t * h * 0.95, r, Math.sin(now * 4.3 + i + seed) * 0.16, WHITE, Math.min(1, t * 6) * strength, FLAME, t * 0.82, s, 1.55);
    }
  }
}

const WHITE = [1, 1, 1, 1];
const FIRELIGHT = [1, 0.42, 0.12, 1];
const pales = new Map();
// Smoke thins from soot to grey as it climbs.
function pale(c, t) {
  if (t < 0.2) return c;
  const step = Math.min(7, Math.floor((t - 0.2) * 12));
  let set = pales.get(c);
  if (!set) pales.set(c, set = []);
  return (set[step] ??= c.map((v, i) => (i < 3 ? v + ([0.47, 0.44, 0.41][i] - v) * ((step + 1) / 8) * 0.62 : v)));
}
const seedOf = (p) => (p.seed ??= Math.random());
