// Scenery drawn on the far edge of the battlefield, behind the lane. Each map has its own
// painted set (sandstone hoodoos in the Red Wadi, reed boats and water buffalo in the
// marshes, snow-laden firs in the Taurus, cypresses and pomegranates at Damascus, and so
// on), and the player's citadel has a small camp beside it.
import { INK } from './rig.mjs';

const TAU = Math.PI * 2;

// Each map draws its own scenery, painted to match its backdrop's light and palette.
const SETS = {
  desert: ['hoodoo', 'redrocks', 'acacia', 'tamarisk', 'cairn', 'redrocks', 'bones', 'acacia', 'hoodoo'],
  persian: ['datepalms', 'ruin-pillar', 'palm', 'ruin-arch', 'tamarisk', 'datepalms', 'well', 'ruin-pillar'],
  marsh: ['reeds', 'reeds', 'reedstack', 'hut', 'buffalo', 'reedboat', 'palm', 'reeds'],
  highland: ['juniper-tall', 'juniper', 'granite', 'juniper', 'sheepfold', 'cairn', 'juniper-tall', 'granite'],
  lava: ['lavarock', 'spire', 'charred', 'vent', 'lavarock', 'spire', 'charred'],
  snow: ['snowfir', 'snowrocks', 'snowfir', 'snowdead', 'milestone', 'snowfir', 'watchpost', 'snowrocks'],
  river: ['datepalms', 'palm', 'noria', 'shaduf', 'reeds', 'tamarisk', 'palm', 'hut'],
  orchard: ['olive', 'cypress', 'pomegranate', 'olive', 'terrace', 'column', 'cypress', 'olive'],
  nile: ['papyrus', 'palm', 'sycamore', 'mudbrick-house', 'felucca', 'papyrus', 'datepalms', 'shaduf'],
  nubia: ['doumpalm', 'nubian-rocks', 'acacia', 'nubian-house', 'doumpalm', 'nubian-rocks', 'palm'],
  zagros: ['poplar', 'oak', 'stonewall', 'poplar', 'oak', 'granite', 'poplar'],
  plain: ['tamarisk', 'acacia', 'datepalms', 'cairn', 'tamarisk', 'palm', 'bones', 'acacia'],
  dunes: ['bones', 'cairn', 'redrocks', 'acacia', 'milestone', 'bones', 'rock', 'well'],
};

// The little camp beside the player's citadel, per scenery set.
const CAMP = {
  snow: ['tent', 'snowrocks', 'snowfir'],
  marsh: ['hut', 'reeds', 'reedstack'],
  highland: ['tent', 'juniper', 'sheepfold'],
  orchard: ['tent', 'olive', 'well', 'tent'],
  persian: ['tent', 'datepalms', 'well', 'tent'],
  river: ['tent', 'palm', 'shaduf', 'tent'],
  nile: ['tent', 'palm', 'papyrus', 'tent'],
  nubia: ['tent', 'doumpalm', 'tent'],
  zagros: ['tent', 'oak', 'stonewall'],
  default: ['tent', 'palm', 'palm', 'tent'],
};

// Painted sprites (generated with OpenAI image generation through Codex). Each kind has a
// world height; anything without a loaded sprite falls back to the ink drawing below.
export const SPRITES = {
  palm: { file: 'palm.webp', h: 104 },
  acacia: { file: 'acacia.webp', h: 62 },
  tent: { file: 'tent.webp', h: 36 },
  hut: { file: 'reed-house.webp', h: 44 },
  juniper: { file: 'juniper.webp', h: 70 },
  olive: { file: 'olive.webp', h: 72 },
  spire: { file: 'basalt.webp', h: 64 },
  rock: { file: 'rocks.webp', h: 26 },
  brazier: { file: 'brazier.webp', h: 40 },
  well: { file: 'well.webp', h: 56 },
  hoodoo: { file: 'hoodoo.webp', h: 86 },
  redrocks: { file: 'redrocks.webp', h: 26 },
  tamarisk: { file: 'tamarisk.webp', h: 66 },
  bones: { file: 'bones.webp', h: 16 },
  cairn: { file: 'cairn.webp', h: 30 },
  'ruin-arch': { file: 'ruin-arch.webp', h: 58 },
  'ruin-pillar': { file: 'ruin-pillar.webp', h: 62 },
  datepalms: { file: 'datepalms.webp', h: 108 },
  noria: { file: 'noria.webp', h: 64 },
  shaduf: { file: 'shaduf.webp', h: 50 },
  cypress: { file: 'cypress.webp', h: 96 },
  pomegranate: { file: 'pomegranate.webp', h: 52 },
  terrace: { file: 'terrace.webp', h: 26 },
  column: { file: 'column.webp', h: 64 },
  reeds: { file: 'reeds.webp', h: 58 },
  reedboat: { file: 'reedboat.webp', h: 12 },
  buffalo: { file: 'buffalo.webp', h: 30 },
  reedstack: { file: 'reedstack.webp', h: 34 },
  'juniper-tall': { file: 'juniper-tall.webp', h: 92 },
  granite: { file: 'granite.webp', h: 46 },
  sheepfold: { file: 'sheepfold.webp', h: 30 },
  lavarock: { file: 'lavarock.webp', h: 26 },
  charred: { file: 'charred.webp', h: 66 },
  vent: { file: 'vent.webp', h: 26 },
  snowfir: { file: 'snowfir.webp', h: 92 },
  snowrocks: { file: 'snowrocks.webp', h: 30 },
  milestone: { file: 'milestone.webp', h: 30 },
  watchpost: { file: 'watchpost.webp', h: 66 },
  snowdead: { file: 'snowdead.webp', h: 62 },
  doumpalm: { file: 'doumpalm.webp', h: 100 },
  felucca: { file: 'felucca.webp', h: 36 },
  'mudbrick-house': { file: 'mudbrick-house.webp', h: 42 },
  'nubian-house': { file: 'nubian-house.webp', h: 44 },
  'nubian-rocks': { file: 'nubian-rocks.webp', h: 30 },
  oak: { file: 'oak.webp', h: 72 },
  papyrus: { file: 'papyrus.webp', h: 54 },
  poplar: { file: 'poplar.webp', h: 100 },
  stonewall: { file: 'stonewall.webp', h: 22 },
  sycamore: { file: 'sycamore.webp', h: 80 },
};
const sprites = {};
const spriteLoads = {};
// Load the scenery sprites for the given kinds (all by default); each is fetched once.
export function loadSprites(base, kinds = Object.keys(SPRITES)) {
  return Promise.all(kinds.filter((k) => SPRITES[k]).map((kind) => (spriteLoads[kind] ??= new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      sprites[kind] = img;
      resolve();
    };
    img.onerror = () => resolve();
    img.src = new URL(SPRITES[kind].file, base).href;
  }))));
}
// The sprites a map's scenery set and the camps beside the citadels can use.
export function propKindsFor(set) {
  // The brazier (night beacons) and the cairn (high-ground markers) can appear on any field.
  return [...new Set([...(SETS[set] ?? SETS.desert), ...(CAMP[set] ?? CAMP.default), 'brazier', 'cairn', 'tent', 'palm'])];
}

// Width of the patch of shade under each kind of prop, as a fraction of its scale.
const SHADE = {
  palm: 30, acacia: 46, tent: 52, hut: 44, juniper: 34, olive: 40, spire: 22, rock: 30, brazier: 12, well: 30, reeds: 18, shrub: 16, deadtree: 16, rack: 22, standard: 6,
  hoodoo: 17, redrocks: 19, tamarisk: 27, bones: 15, cairn: 9, 'ruin-arch': 41, 'ruin-pillar': 11, datepalms: 41, noria: 22, shaduf: 27, cypress: 12, pomegranate: 19, terrace: 27, column: 15, reedboat: 18, buffalo: 19, reedstack: 11, 'juniper-tall': 24, granite: 25, sheepfold: 23, lavarock: 21, charred: 30, vent: 23, snowfir: 20, snowrocks: 19, milestone: 6, watchpost: 15, snowdead: 20,
  doumpalm: 35, felucca: 19, 'mudbrick-house': 26, 'nubian-house': 20, 'nubian-rocks': 22, oak: 36, papyrus: 16, poplar: 19, stonewall: 38, sycamore: 35,
};

// A soft contact shadow so every prop sits on the ground.
function shade(ctx, p) {
  const w = (SHADE[p.kind] ?? 20) * p.s;
  ctx.fillStyle = 'rgba(20,12,6,0.26)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 1.5, w, Math.max(2, w * 0.12), 0, 0, TAU);
  ctx.fill();
}

// The painted sprites stand on a patch of sandy ground. Blend that patch into each map's
// own ground colour so trees and tents grow out of the battlefield rather than sitting on
// islands. Cached per kind and map.
const blended = new Map();
// How much of each sprite's height is its painted ground patch.
const BASE = { palm: 0.1, acacia: 0.12, juniper: 0.12, olive: 0.12, rock: 0.2, spire: 0.12, well: 0.09, hut: 0.1, tent: 0.07 };
function groundBlended(kind, map) {
  const img = sprites[kind];
  const depth = BASE[kind];
  if (!img || !map?.ground || !depth) return img;
  const key = `${kind}:${map.id}`;
  let c = blended.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    const y0 = img.height * (1 - depth);
    const grad = g.createLinearGradient(0, y0, 0, img.height);
    grad.addColorStop(0, `${map.ground.top}00`);
    grad.addColorStop(0.5, `${map.ground.top}a8`);
    grad.addColorStop(1, `${map.ground.mid}f0`);
    g.fillStyle = grad;
    g.fillRect(0, y0, img.width, img.height - y0);
    blended.set(key, c);
  }
  return c;
}

// The picture that throws a prop's shadow, or null while it loads. What lies flat or floats throws none.
const FLAT = new Set(['bones', 'reedboat', 'felucca', 'vent']);
export function propPicture(p) {
  const img = FLAT.has(p.kind) ? null : sprites[p.kind];
  if (!img) return null;
  const h = SPRITES[p.kind].h * p.s;
  return { img, w: (h * img.width) / img.height, h };
}

function sprite(ctx, p, map, now) {
  const img = groundBlended(p.kind, map);
  if (!img) return false;
  const h = SPRITES[p.kind].h * p.s;
  const w = (h * img.width) / img.height;
  ctx.save();
  ctx.translate(p.x, p.y + 2);
  if (p.flip < 0 && p.kind !== 'well') ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -h, w, h);
  ctx.restore();
  // Snow settles on rocks and trees in the far north.
  if (map?.props === 'snow' && (p.kind === 'rock' || p.kind === 'juniper')) {
    ctx.fillStyle = 'rgba(240,245,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - h * 0.82, w * 0.3, h * 0.07, 0, 0, TAU);
    ctx.fill();
  }
  if (p.kind === 'brazier') brazierFire(ctx, { ...p, y: p.y + 2 - h * 0.86 }, now, w * 0.35);
  if (p.kind === 'vent' || p.kind === 'lavarock') ventGlow(ctx, p, w, h, now);
  return true;
}

let _ventGlow = null;
function ventGlowSprite() {
  if (_ventGlow) return _ventGlow;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,120,40,1)');
  gr.addColorStop(1, 'rgba(255,60,20,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return (_ventGlow = c);
}

// Lava vents and ember-cracked rocks breathe: a pulsing glow, and wisps of smoke from vents.
function ventGlow(ctx, p, w, h, now) {
  const pulse = 0.55 + 0.45 * Math.sin(now * 1.7 + p.seed * 9);
  const vent = p.kind === 'vent';
  const cx = p.x;
  const cy = p.y - h * (vent ? 0.78 : 0.45);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = (vent ? w * 0.32 : w * 0.4) * (0.9 + pulse * 0.2);
  ctx.globalAlpha = (vent ? 0.42 : 0.18) * pulse;
  ctx.drawImage(ventGlowSprite(), cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  if (!vent) return;
  for (let i = 0; i < 4; i++) {
    const t = (now * 0.22 + i / 4 + p.seed) % 1;
    ctx.fillStyle = `rgba(70,62,64,${0.22 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(cx + Math.sin(t * 5 + i) * 5 + t * 10, cy - 4 - t * h * 1.6, 3 + t * 12, 0, TAU);
    ctx.fill();
  }
}

export function buildBackProps(game, r, groundTop) {
  const kind = game.map.props ?? 'desert';
  const pool = SETS[kind] ?? SETS.desert;
  const out = [];
  const pf = game.teams.player.fortress?.x;
  const ef = game.teams.enemy.fortress?.x;
  // Keep scenery off the forts and out from behind the gold mines, so the veins stay readable.
  const mines = game.mines.map((m) => m.x);
  const clear = (x, gap = 55) => (pf == null || Math.abs(x - pf) > 230) && (ef == null || Math.abs(x - ef) > 230) && mines.every((m) => Math.abs(x - m) > gap);
  for (let x = 140; x < game.width - 60; x += 150 + r() * 260) {
    const px = x + r() * 40;
    const k = pool[Math.floor(r() * pool.length)];
    if (!clear(px)) continue;
    out.push({ x: px, y: groundTop + 22 + r() * 9, s: 0.75 + r() * 0.45, kind: k, seed: r(), flip: r() < 0.5 ? -1 : 1 });
    // Palms and reeds grow in clumps.
    if ((k === 'palm' || k === 'reeds' || k === 'cypress' || k === 'snowfir') && r() < 0.6) out.push({ x: px + 26 + r() * 20, y: groundTop + 20 + r() * 7, s: 0.6 + r() * 0.3, kind: k, seed: r(), flip: -1 });
  }
  if (pf != null && kind !== 'lava') {
    const d = game.teams.player.dir;
    const camp = CAMP[kind] ?? CAMP.default;
    let x = pf + d * 250;
    camp.forEach((k, i) => {
      const half = k === 'tent' || k === 'hut' || k === 'sheepfold' || k === 'shaduf' ? 45 : 22;
      while (!clear(x, half + 30)) x += d * 12;
      out.push({ x, y: groundTop + 22 + (i % 2) * 6, s: k === 'tent' ? 0.9 : 0.8 + r() * 0.3, kind: k, seed: r(), flip: i % 2 ? -1 : 1 });
      x += d * (half + 30 + r() * 16);
    });
  }
  if (ef != null) {
    const d = game.teams.enemy.dir;
    for (let i = 0; i < 2; i++) out.push({ x: ef + d * (250 + i * 120), y: groundTop + 26, s: 1, kind: 'brazier', seed: r(), flip: 1 });
  }
  out.sort((a, b) => a.y - b.y);
  return out;
}

function stroke(ctx, w, color = INK) {
  ctx.lineWidth = w;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function palm(ctx, p, now) {
  const s = p.s;
  const lean = (p.seed - 0.5) * 30 * s * p.flip;
  const h = (80 + p.seed * 30) * s;
  const top = { x: p.x + lean, y: p.y - h };
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(p.x + lean * 0.1, p.y - h * 0.55, top.x, top.y);
  stroke(ctx, 7 * s);
  stroke(ctx, 4.6 * s, '#6b4b2c');
  // Trunk rings.
  ctx.strokeStyle = 'rgba(20,12,6,0.55)';
  ctx.lineWidth = 1;
  for (let k = 0.08; k < 0.95; k += 0.09) {
    const t = k;
    const x = (1 - t) * (1 - t) * p.x + 2 * (1 - t) * t * (p.x + lean * 0.1) + t * t * top.x;
    const y = (1 - t) * (1 - t) * p.y + 2 * (1 - t) * t * (p.y - h * 0.55) + t * t * top.y;
    ctx.beginPath();
    ctx.moveTo(x - 2.4 * s, y);
    ctx.lineTo(x + 2.4 * s, y - 1);
    ctx.stroke();
  }
  // Date clusters.
  ctx.fillStyle = '#a3561e';
  for (const dx of [-4, 3]) {
    ctx.beginPath();
    ctx.ellipse(top.x + dx * s, top.y + 7 * s, 3.4 * s, 5 * s, 0, 0, TAU);
    ctx.fill();
  }
  // Fronds.
  const sway = Math.sin(now * 0.9 + p.seed * 20) * 0.06;
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI + (i / (n - 1)) * Math.PI + sway + (p.seed - 0.5) * 0.3;
    const len = (30 + ((i * 7 + p.seed * 10) % 9)) * s;
    const droop = (Math.abs(Math.cos(a)) * 0.9 + 0.2) * len * 0.55;
    const end = { x: top.x + Math.cos(a) * len, y: top.y + Math.sin(a) * len * 0.45 + droop };
    const mid = { x: top.x + Math.cos(a) * len * 0.55, y: top.y + Math.sin(a) * len * 0.5 - 4 * s };
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.quadraticCurveTo(mid.x, mid.y - 3 * s, end.x, end.y);
    ctx.quadraticCurveTo(mid.x, mid.y + 4 * s, top.x, top.y + 2 * s);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#3e5a2c' : '#33502a';
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = 'rgba(12,16,8,0.8)';
    ctx.stroke();
  }
}

function acacia(ctx, p) {
  const s = p.s;
  const h = 46 * s;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + 2 * s, p.y - h * 0.5);
  ctx.lineTo(p.x - 14 * s, p.y - h);
  ctx.moveTo(p.x + 2 * s, p.y - h * 0.5);
  ctx.lineTo(p.x + 16 * s, p.y - h * 0.95);
  ctx.moveTo(p.x + 1 * s, p.y - h * 0.7);
  ctx.lineTo(p.x + 2 * s, p.y - h);
  stroke(ctx, 3.4 * s, '#3b2a1c');
  for (const [dx, dy, rx, c] of [[-10, 0, 22, '#4b5330'], [10, -2, 24, '#555d36'], [0, -5, 20, '#5e6a3c']]) {
    ctx.beginPath();
    ctx.ellipse(p.x + dx * s, p.y - h + dy * s, rx * s, 6.5 * s, 0, 0, TAU);
    ctx.fillStyle = c;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - h + 2 * s, 34 * s, 4 * s, 0, 0, Math.PI);
  ctx.fillStyle = 'rgba(20,20,10,0.35)';
  ctx.fill();
}

function tent(ctx, p) {
  const s = p.s * p.flip;
  const k = p.s;
  const pt = (x, y) => [p.x + x * s, p.y + y * k];
  ctx.beginPath();
  ctx.moveTo(...pt(-40, 0));
  ctx.lineTo(...pt(-34, -22));
  ctx.lineTo(...pt(-12, -29));
  ctx.lineTo(...pt(8, -27));
  ctx.lineTo(...pt(30, -22));
  ctx.lineTo(...pt(38, 0));
  ctx.closePath();
  ctx.fillStyle = '#2b231d';
  ctx.fill();
  stroke(ctx, 1.4 * k);
  // Woven stripes and the open front.
  ctx.strokeStyle = 'rgba(160,130,100,0.35)';
  ctx.lineWidth = 1.1 * k;
  for (let i = -30; i <= 28; i += 8) {
    ctx.beginPath();
    ctx.moveTo(...pt(i, -24 + Math.abs(i + 4) * 0.12));
    ctx.lineTo(...pt(i + (i < 0 ? -2 : 2), 0));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(...pt(-10, 0));
  ctx.lineTo(...pt(-8, -18));
  ctx.lineTo(...pt(10, -17));
  ctx.lineTo(...pt(12, 0));
  ctx.closePath();
  ctx.fillStyle = '#120d0a';
  ctx.fill();
  ctx.fillStyle = '#8a2c22';
  ctx.fillRect(...pt(-8, -6), 18 * s, 4 * k);
  // Guy ropes.
  ctx.beginPath();
  ctx.moveTo(...pt(-34, -22));
  ctx.lineTo(...pt(-54, 1));
  ctx.moveTo(...pt(30, -22));
  ctx.lineTo(...pt(52, 1));
  stroke(ctx, 0.8 * k, 'rgba(30,20,12,0.8)');
}

function hut(ctx, p) {
  const s = p.s;
  ctx.beginPath();
  ctx.moveTo(p.x - 30 * s, p.y);
  ctx.lineTo(p.x - 29 * s, p.y - 22 * s);
  ctx.quadraticCurveTo(p.x, p.y - 46 * s, p.x + 29 * s, p.y - 22 * s);
  ctx.lineTo(p.x + 30 * s, p.y);
  ctx.closePath();
  ctx.fillStyle = '#a89058';
  ctx.fill();
  stroke(ctx, 1.4 * s);
  ctx.strokeStyle = 'rgba(70,50,20,0.55)';
  ctx.lineWidth = 1;
  for (let i = -24; i <= 24; i += 6) {
    ctx.beginPath();
    ctx.moveTo(p.x + i * s, p.y);
    ctx.lineTo(p.x + i * s, p.y - (34 - Math.abs(i) * 0.5) * s);
    ctx.stroke();
  }
  // Bundled reed pillars and the arched doorway.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(p.x + side * 30 * s, p.y);
    ctx.lineTo(p.x + side * 31 * s, p.y - 30 * s);
    stroke(ctx, 4 * s, '#7a6638');
  }
  ctx.beginPath();
  ctx.moveTo(p.x - 7 * s, p.y);
  ctx.lineTo(p.x - 7 * s, p.y - 14 * s);
  ctx.quadraticCurveTo(p.x, p.y - 23 * s, p.x + 7 * s, p.y - 14 * s);
  ctx.lineTo(p.x + 7 * s, p.y);
  ctx.closePath();
  ctx.fillStyle = '#1d150c';
  ctx.fill();
}

function reeds(ctx, p, now) {
  const s = p.s;
  for (let i = 0; i < 11; i++) {
    const x = p.x + (i - 5) * 3.2 * s;
    const h = (34 + ((i * 13 + p.seed * 40) % 22)) * s;
    const sway = Math.sin(now * 1.3 + i * 0.7 + p.seed * 9) * 3 * s;
    ctx.beginPath();
    ctx.moveTo(x, p.y);
    ctx.quadraticCurveTo(x + sway * 0.3, p.y - h * 0.6, x + sway, p.y - h);
    stroke(ctx, 1.4 * s, i % 3 ? '#5f6b3c' : '#7c8750');
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.ellipse(x + sway, p.y - h - 3 * s, 1.6 * s, 4 * s, sway * 0.05, 0, TAU);
      ctx.fillStyle = '#6a4a2c';
      ctx.fill();
    }
  }
}

function juniper(ctx, p) {
  const s = p.s;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + 2 * s, p.y - 14 * s);
  stroke(ctx, 3.6 * s, '#3a2a1c');
  const blobs = [[0, -22, 14, 11], [-8, -32, 11, 9], [7, -36, 10, 9], [0, -46, 8, 8], [-3, -54, 5, 6]];
  blobs.forEach(([dx, dy, rx, ry], i) => {
    ctx.beginPath();
    ctx.ellipse(p.x + dx * s, p.y + dy * s, rx * s, ry * s, 0, 0, TAU);
    ctx.fillStyle = i % 2 ? '#2f4030' : '#283829';
    ctx.fill();
  });
  ctx.strokeStyle = 'rgba(10,14,8,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 22 * s, 14 * s, 11 * s, 0, 0.2, Math.PI - 0.2);
  ctx.stroke();
}

function rock(ctx, p, now, map) {
  const s = p.s;
  const base = map.ground.mid;
  ctx.beginPath();
  ctx.moveTo(p.x - 20 * s, p.y);
  ctx.lineTo(p.x - 16 * s, p.y - 12 * s);
  ctx.lineTo(p.x - 4 * s, p.y - 19 * s);
  ctx.lineTo(p.x + 10 * s, p.y - 15 * s);
  ctx.lineTo(p.x + 19 * s, p.y);
  ctx.closePath();
  ctx.fillStyle = base;
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fill();
  stroke(ctx, 1.3 * s);
  ctx.beginPath();
  ctx.moveTo(p.x - 16 * s, p.y - 12 * s);
  ctx.lineTo(p.x - 4 * s, p.y - 19 * s);
  ctx.lineTo(p.x - 3 * s, p.y - 8 * s);
  ctx.closePath();
  ctx.fillStyle = map.props === 'snow' ? 'rgba(255,255,255,0.7)' : 'rgba(255,240,220,0.14)';
  ctx.fill();
}

function shrub(ctx, p) {
  const s = p.s;
  ctx.strokeStyle = '#4a3a22';
  ctx.lineWidth = 1.2 * s;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * (0.15 + (i / 8) * 0.7);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * 16 * s, p.y + Math.sin(a) * 12 * s);
    ctx.stroke();
  }
}

function deadtree(ctx, p) {
  const s = p.s * p.flip;
  const k = p.s;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + 3 * s, p.y - 30 * k);
  ctx.lineTo(p.x - 12 * s, p.y - 50 * k);
  ctx.moveTo(p.x + 3 * s, p.y - 30 * k);
  ctx.lineTo(p.x + 16 * s, p.y - 46 * k);
  ctx.lineTo(p.x + 22 * s, p.y - 50 * k);
  ctx.moveTo(p.x - 5 * s, p.y - 42 * k);
  ctx.lineTo(p.x - 2 * s, p.y - 56 * k);
  stroke(ctx, 2.6 * k, '#241b16');
}

function spire(ctx, p, now) {
  const s = p.s;
  ctx.beginPath();
  ctx.moveTo(p.x - 10 * s, p.y);
  ctx.lineTo(p.x - 3 * s, p.y - 48 * s);
  ctx.lineTo(p.x + 2 * s, p.y - 56 * s);
  ctx.lineTo(p.x + 9 * s, p.y);
  ctx.closePath();
  ctx.fillStyle = '#1e1a1c';
  ctx.fill();
  stroke(ctx, 1.2 * s);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(255,110,40,${0.35 + Math.sin(now * 2 + p.seed * 9) * 0.15})`;
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(p.x - 1 * s, p.y - 4 * s);
  ctx.lineTo(p.x - 3 * s, p.y - 22 * s);
  ctx.lineTo(p.x + 1 * s, p.y - 36 * s);
  ctx.stroke();
  ctx.restore();
}

function brazierFire(ctx, p, now, r) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 3);
  g.addColorStop(0, 'rgba(255,150,60,0.5)');
  g.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(p.x - r * 3, p.y - r * 3, r * 6, r * 6);
  for (let i = 0; i < 4; i++) {
    const h = (10 + Math.sin(now * 9 + i * 2 + p.seed * 7) * 4) * p.s;
    const x = p.x + (i - 1.5) * r * 0.45;
    ctx.beginPath();
    ctx.moveTo(x - 3 * p.s, p.y);
    ctx.quadraticCurveTo(x - 2 * p.s, p.y - h * 0.6, x + Math.sin(now * 5 + i) * 2 * p.s, p.y - h);
    ctx.quadraticCurveTo(x + 3 * p.s, p.y - h * 0.5, x + 3 * p.s, p.y);
    ctx.fillStyle = i % 2 ? 'rgba(255,200,90,0.85)' : 'rgba(255,110,30,0.8)';
    ctx.fill();
  }
  ctx.restore();
}

function brazier(ctx, p, now) {
  const s = p.s;
  ctx.beginPath();
  ctx.moveTo(p.x - 8 * s, p.y);
  ctx.lineTo(p.x, p.y - 26 * s);
  ctx.lineTo(p.x + 8 * s, p.y);
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x, p.y - 26 * s);
  stroke(ctx, 2.2 * s, '#2a1f18');
  ctx.beginPath();
  ctx.moveTo(p.x - 10 * s, p.y - 30 * s);
  ctx.quadraticCurveTo(p.x, p.y - 20 * s, p.x + 10 * s, p.y - 30 * s);
  ctx.closePath();
  ctx.fillStyle = '#3a2a1c';
  ctx.fill();
  stroke(ctx, 1.2 * s);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(p.x, p.y - 36 * s, 1, p.x, p.y - 36 * s, 34 * s);
  g.addColorStop(0, 'rgba(255,150,60,0.55)');
  g.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(p.x - 34 * s, p.y - 70 * s, 68 * s, 68 * s);
  for (let i = 0; i < 4; i++) {
    const h = (12 + Math.sin(now * 9 + i * 2 + p.seed * 7) * 4) * s;
    const x = p.x + (i - 1.5) * 4 * s;
    ctx.beginPath();
    ctx.moveTo(x - 3 * s, p.y - 30 * s);
    ctx.quadraticCurveTo(x - 2 * s, p.y - 30 * s - h * 0.6, x + Math.sin(now * 5 + i) * 2 * s, p.y - 30 * s - h);
    ctx.quadraticCurveTo(x + 3 * s, p.y - 30 * s - h * 0.5, x + 3 * s, p.y - 30 * s);
    ctx.fillStyle = i % 2 ? 'rgba(255,200,90,0.85)' : 'rgba(255,110,30,0.8)';
    ctx.fill();
  }
  ctx.restore();
}

// Spear rack for a war camp.
function rack(ctx, p) {
  const s = p.s;
  ctx.beginPath();
  ctx.moveTo(p.x - 14 * s, p.y);
  ctx.lineTo(p.x - 14 * s, p.y - 26 * s);
  ctx.moveTo(p.x + 14 * s, p.y);
  ctx.lineTo(p.x + 14 * s, p.y - 26 * s);
  ctx.moveTo(p.x - 17 * s, p.y - 22 * s);
  ctx.lineTo(p.x + 17 * s, p.y - 22 * s);
  stroke(ctx, 2.4 * s, '#4a3220');
  for (let i = 0; i < 5; i++) {
    const x = p.x - 11 * s + i * 5.5 * s;
    ctx.beginPath();
    ctx.moveTo(x - 3 * s, p.y);
    ctx.lineTo(x + 4 * s, p.y - 44 * s);
    stroke(ctx, 1.4 * s, '#6e4b2c');
    ctx.beginPath();
    ctx.moveTo(x + 4 * s, p.y - 44 * s);
    ctx.lineTo(x + 5.6 * s, p.y - 51 * s);
    stroke(ctx, 2 * s, '#d9dee4');
  }
}

// A pole banner in the camp's colour.
function standard(ctx, p, now) {
  const s = p.s;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x, p.y - 70 * s);
  stroke(ctx, 2.2 * s, '#3a2a18');
  const w = Math.sin(now * 3 + p.seed * 6) * 2 * s;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 68 * s);
  ctx.lineTo(p.x + 22 * s * p.flip, p.y - 62 * s + w);
  ctx.lineTo(p.x + 18 * s * p.flip, p.y - 54 * s + w);
  ctx.lineTo(p.x + 22 * s * p.flip, p.y - 46 * s + w);
  ctx.lineTo(p.x, p.y - 48 * s);
  ctx.closePath();
  ctx.fillStyle = p.color ?? '#4aa3ff';
  ctx.fill();
  stroke(ctx, 1 * s);
}

const DRAW = { palm, acacia, tent, hut, reeds, juniper, rock, shrub, deadtree, spire, brazier, rack, standard };

export function drawProp(ctx, p, now, map) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  shade(ctx, p);
  if (!sprite(ctx, p, map, now)) DRAW[p.kind]?.(ctx, p, now, map);
  ctx.restore();
}

export function drawBackProps(ctx, props, camX, vw, now, map) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of props) {
    if (p.x < camX - 120 || p.x > camX + vw + 120) continue;
    shade(ctx, p);
    if (!sprite(ctx, p, map, now)) DRAW[p.kind]?.(ctx, p, now, map);
  }
  ctx.restore();
}
