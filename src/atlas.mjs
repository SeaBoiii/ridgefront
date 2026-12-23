// The campaign map: the road from the wells of Arabia to the Atlas and the Oxus, painted the way the
// manuscripts of al-Idrisi's geography (1154) paint the world. Their catalogue (S. Maqbul Ahmad, The
// History of Cartography 2.1, chapter 7, appendix 7.1) lists seas in blue with white wavy lines, rivers in green,
// mountains in bands of dark red, purple and brown, and towns as gold rosettes with red centres.
// Those maps put south at the top; this one keeps north there, for readers used to it.
//
// The coast is real (see scripts/atlas-coast.mjs); rivers and ranges are laid through known points.
import { COAST, COAST_BOX, COAST_STEP } from './atlas-coast.mjs';
import { TIMELINE } from './timeline.mjs';

const SQUEEZE = Math.cos((30 * Math.PI) / 180); // one degree of longitude at the middle of the map
const px = (lon) => (lon - COAST_BOX.w) * SQUEEZE;
const py = (lat) => COAST_BOX.n - lat;
const WORLD = { w: px(COAST_BOX.e), h: py(COAST_BOX.s) };

// Where each battle stands. The Chronicle's timeline is the one list of places and of tales.
const PLACES = new Map(TIMELINE.map((e) => [e.level, e]));

const RIVERS = [
  { w: 2.4, pts: [32.5, 15.6, 33.4, 16.7, 34, 17.7, 33.4, 19.3, 32.4, 19, 31.8, 18.5, 30.8, 18.1, 30.45, 19.2, 30.5, 20.1, 31.3, 21.9, 32.9, 24.1, 32.6, 25.6, 32.7, 26.2, 31.6, 26.6, 31, 27.6, 30.8, 28.8, 31.25, 30.05, 30.6, 30.8, 30.4, 31.45] },
  { w: 2, pts: [31.25, 30.05, 31.6, 30.8, 31.85, 31.5] },
  { w: 1.6, pts: [32.5, 15.6, 34, 13.6, 35, 11.8, 37, 11.4] },
  { w: 1.5, pts: [32.5, 15.6, 32.4, 13.5, 32.7, 11, 31.6, 9] },
  { w: 2, pts: [40.3, 39.8, 38.7, 38.8, 38.4, 37.5, 38, 36.7, 39, 35.95, 40.15, 35.33, 40.9, 34.45, 42, 34.35, 43, 33.5, 44.2, 32.6, 44.6, 31.8, 45.4, 31.3, 46.3, 31.05, 47.4, 31, 47.9, 30.5, 48.5, 30] },
  { w: 2, pts: [40.2, 37.9, 42.2, 37.3, 43.1, 36.35, 43.7, 34.6, 44.55, 33.15, 45.8, 32.5, 46.9, 31.95, 47.4, 31] },
  { w: 1.1, pts: [46.1, 35.2, 45.2, 34.3, 44.6, 33.3] },
  { w: 1.1, pts: [50.2, 32, 48.9, 32, 48.7, 31.2, 48.2, 30.45] },
  { w: 1.1, pts: [35.65, 33.2, 35.58, 32.6, 35.55, 31.8] },
  { w: 1, pts: [36.3, 32.75, 35.9, 32.72, 35.58, 32.6] },
  { w: 1, pts: [50.4, 32.5, 51.7, 32.62, 52.8, 32.2] },
  { w: 2.2, pts: [73.5, 37.4, 71.5, 37.4, 70, 37.6, 68.2, 37, 66.9, 37.35, 65.2, 37.8, 63.6, 39.1, 62.1, 40.4, 60.8, 41.6, 59.8, 43.4] },
  { w: 1.8, pts: [73.5, 40.9, 71, 40.6, 69.4, 40.3, 68.2, 41.5, 67.4, 43.2, 65, 44.7, 62.4, 45.7, 61.2, 46] },
  { w: 1.1, pts: [64, 35.2, 62.9, 36.4, 62.2, 37.65, 61.8, 38.4] },
  { w: 1.8, pts: [75, 35.3, 73.2, 34.6, 72, 33.4, 70.8, 30.5, 69.2, 28, 68.2, 26, 67.6, 24.1] },
  { w: 1.2, pts: [12.2, 41.9, 12.4, 43.2] }, { w: 1.4, pts: [22, 44.6, 25, 43.7, 28, 44.4, 29.4, 45.2] },
];
const LAKES = [[35.5, 31.45, 0.16, 0.42], [45.4, 37.6, 0.42, 0.7], [42.9, 38.6, 0.6, 0.3], [59.6, 44.9, 1.5, 1.1]];

// Ranges, each a run of points the painted bands follow.
const RANGES = [
  [34.6, 28.3, 36, 28, 37.2, 26.3, 38.9, 23.9, 40.4, 21.3, 42.2, 18.8, 43.8, 16.2, 44.6, 14],
  [44.4, 37.4, 45.7, 35.9, 47.2, 34.9, 48.6, 33.4, 50, 32, 51.4, 30.6, 53, 29, 55, 27.8],
  [29.6, 37, 32, 36.8, 34.2, 37.2, 36.4, 38, 39, 38.3, 41.6, 38.2],
  [48.4, 37.7, 49.6, 36.6, 51.4, 36, 53.2, 36.1, 55, 36.7], [56, 38.4, 57.8, 37.7, 59.6, 37],
  [63.4, 34.8, 65.6, 34.9, 67.8, 35.3, 69.8, 35.9, 71.8, 36.5, 74, 36.6],
  [-8.6, 30.9, -6.2, 32.1, -4, 33.2, -1, 34, 2, 35, 4.6, 35.6, 7.4, 35.8], [41, 43.4, 43.4, 42.8, 45.6, 42.3, 47.6, 41.5],
  [36.4, 40.5, 39, 40.4, 41.4, 40.6], [35.9, 33.8, 36.4, 34.8], [37.6, 14.4, 38.6, 12.4, 39.4, 10.4],
  [33.4, 27.4, 34.6, 24.6, 35.8, 21.6, 36.8, 18.6], [56.3, 25.2, 57.6, 23.6, 59, 22.8], [4.4, 23.6, 6.6, 23.2], [15.4, 21.2, 17.4, 20.8],
  [-4.6, 37.1, -2.6, 37.4], [6.6, 44.8, 8.6, 46.2, 11, 46.8, 13.4, 46.8], [12, 43.6, 13.8, 42.2, 15.6, 40.6], [20.4, 41.6, 21.6, 39.6], [23.4, 42.6, 25.6, 42.7],
];
// Open sand, as [longitude, latitude, half-width, half-height].
const SANDS = [[50, 20.4, 6, 2.6], [41.2, 28.7, 2.6, 1.2], [26.5, 26.5, 4.4, 3.6], [14.5, 27.5, 6, 3], [1, 28.5, 7, 3], [0, 21, 8, 4], [20, 19, 8, 3.4], [54.6, 34.4, 2.8, 1.2], [59, 30.6, 1.8, 1.8], [59.6, 39.8, 3, 1.4], [38.6, 32.8, 2.2, 1.6], [71.4, 26.6, 2, 1.8], [28.5, 21.6, 2, 2]];
// Sown land, as [longitude, latitude, reach]: washed in green.
const GREENS = [[31.1, 30.8, 1.7], [30.9, 28.2, 0.9], [32.6, 25.6, 0.8], [45.6, 32, 2.2], [47.2, 30.9, 1.4], [44.4, 33.6, 1.2], [35.9, 34, 1.8], [35.4, 32.4, 1.2], [9.6, 36.4, 2], [3, 36.4, 1.8], [-6, 34.4, 2], [21.6, 32.6, 1.1], [53, 36.7, 1.8], [62, 37.6, 1.1], [66.6, 37, 1.2], [68, 39.8, 1.8], [59.8, 42.4, 1.4], [51.7, 32.6, 0.8], [44, 15, 1.4], [33, 39.8, 3], [23, 39, 2.4], [14, 41, 2.6], [-4, 39.6, 4], [27.6, 38.8, 2.2], [73, 31, 2.4]];

const SEAS = [
  { text: 'SEA OF RUM', sub: 'the Mediterranean', lon: 19.2, lat: 34.5, size: 1.05, tilt: 0.02 },
  { text: 'SEA OF RUM', lon: 32.2, lat: 33.4, size: 0.5, near: 1 },
  { text: 'SEA OF QULZUM', sub: 'the Red Sea', lon: 37.4, lat: 21.9, size: 0.42, tilt: 0.98 },
  { text: 'SEA OF FARS', sub: 'the Persian Gulf', lon: 51.3, lat: 27.2, size: 0.4, tilt: 0.62 },
  { text: 'SEA OF THE KHAZARS', sub: 'the Caspian', lon: 50.7, lat: 41.4, size: 0.4, tilt: 1.2 },
  { text: 'SEA OF PONTUS', sub: 'the Black Sea', lon: 33.6, lat: 43.2, size: 0.6, tilt: 0 },
  { text: 'SEA OF HIND', sub: 'the Arabian Sea', lon: 62.5, lat: 17.4, size: 0.95, tilt: -0.08 },
];
const LANDS = [
  ['HIJAZ', 40.9, 24.1], ['NAJD', 45, 25.6], ['AL-IRAQ', 43.2, 32.35], ['AL-SHAM', 38, 34.6], ['MISR', 28.6, 28.9], ['MAKURIA', 28.2, 18.6], ['BARQA', 23.2, 30.6], ['IFRIQIYA', 10.2, 32.6], ['THE MAGHRIB', 1, 32.8],
  ['RUM', 31.8, 39.1], ['AL-JIBAL', 50, 34.6], ['FARS', 53.4, 30.6], ['KHURASAN', 60, 34.9], ['AL-YAMAN', 46.2, 16.4], ['BEYOND THE RIVER', 66.2, 40.6], ['TUKHARISTAN', 69.4, 36.2],
];
const TOWNS = [['Mecca', 39.83, 21.42], ['Medina', 39.61, 24.47], ['Damascus', 36.3, 33.51], ['Constantinople', 28.95, 41.01], ['Antioch', 36.16, 36.2], ['Hira', 44.4, 31.9], ['Carthage', 10.32, 36.85], ['Aswan', 32.9, 24.09], ['Gaza', 34.45, 31.5], ['Rayy', 51.43, 35.58], ['Istakhr', 52.9, 29.98], ['Bukhara', 64.42, 39.77], ['Samarkand', 66.97, 39.65], ['Herat', 62.2, 34.35], ['Mosul', 43.13, 36.34], ['Rome', 12.5, 41.9], ['Tabuk', 36.57, 28.38], ['Sanaa', 44.2, 15.35], ['Emesa', 36.72, 34.73], ['Tangier', -5.8, 35.78]];

const INK = '#3b2014';
const BANDS = ['#8c2f22', '#6f3b52', '#a9632f', '#5f6b3e', '#7c4630'];

// A small, steady source of chance: the map is the same every time it is drawn.
const seeded = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const pairs = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [px(flat[i * 2]), py(flat[i * 2 + 1])]);

// A smooth line through its points.
function curve(path, pts) {
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], [nx, ny] = pts[i + 1];
    path.quadraticCurveTo(x, y, i === pts.length - 2 ? nx : (x + nx) / 2, i === pts.length - 2 ? ny : (y + ny) / 2);
  }
  if (pts.length === 2) path.lineTo(pts[1][0], pts[1][1]);
}

let world = null;
function build() {
  if (world) return world;
  const land = new Path2D();
  for (const ring of COAST) {
    let x = 0, y = 0;
    for (let i = 0; i < ring.length; i += 2) {
      x += ring[i]; y += ring[i + 1];
      land[i ? 'lineTo' : 'moveTo'](x * COAST_STEP * SQUEEZE, y * COAST_STEP);
    }
    land.closePath();
  }
  const rivers = RIVERS.map((r) => { const path = new Path2D(); curve(path, pairs(r.pts)); return { path, w: r.w }; });
  const lakes = new Path2D();
  for (const [lon, lat, rx, ry] of LAKES) { lakes.moveTo(px(lon) + rx * SQUEEZE, py(lat)); lakes.ellipse(px(lon), py(lat), rx * SQUEEZE, ry, 0, 0, Math.PI * 2); }
  const rnd = seeded(7);
  const dunes = SANDS.flatMap(([lon, lat, rx, ry]) => Array.from({ length: Math.round(rx * ry * 5) }, () => {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
    return [px(lon + Math.cos(a) * d * rx), py(lat + Math.sin(a) * d * ry), 0.7 + rnd() * 0.6, rnd()];
  }));
  const ranges = RANGES.map((r) => {
    const pts = pairs(r);
    let len = 0;
    const legs = pts.slice(1).map((p, i) => {
      const [ax, ay] = pts[i], d = Math.hypot(p[0] - ax, p[1] - ay);
      const leg = { ax, ay, dx: (p[0] - ax) / d, dy: (p[1] - ay) / d, from: len, d };
      len += d;
      return leg;
    });
    return { len, at: (t) => { const g = legs.find((l) => t <= l.from + l.d) ?? legs.at(-1); return [g.ax + g.dx * (t - g.from), g.ay + g.dy * (t - g.from), Math.atan2(g.dy, g.dx)]; } };
  });
  return (world = { land, rivers, lakes, dunes, ranges });
}

// Warm paper: a soft mottle, made once.
let paper = null;
function paperTile() {
  if (paper) return paper;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const rnd = seeded(3);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 8 + rnd() * 34;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      if (x + ox + r < 0 || x + ox - r > 256 || y + oy + r < 0 || y + oy - r > 256) continue;
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      const tone = i % 2 ? '110,66,28' : '255,240,205';
      gr.addColorStop(0, `rgba(${tone},0.05)`);
      gr.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = gr;
      g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(80,44,18,0.07)' : 'rgba(255,246,220,0.09)';
    g.fillRect(rnd() * 256, rnd() * 256, 1, 1 + rnd() * 1.4);
  }
  return (paper = c);
}

// A town as the manuscripts mark it: a gold rosette with a red centre.
export function rosette(ctx, x, y, r, { petals = 8, gold = '#e9b83c', core = '#a3261b', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i <= petals * 8; i++) {
    const a = (i / (petals * 8)) * Math.PI * 2;
    const d = r * (0.84 + 0.16 * Math.abs(Math.cos((a * petals) / 2)));
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.lineWidth = Math.max(0.8, r * 0.13);
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
  ctx.fillStyle = core;
  ctx.fill();
  ctx.lineWidth = Math.max(0.6, r * 0.08);
  ctx.stroke();
  ctx.restore();
}

// Paint the map. view: { x, y, k } is the point at the middle and the pixels to a degree.
function paint(ctx, w, h, view, { route = [], ahead = null, marks = [], stands = [] }) {
  const { land, rivers, lakes, dunes, ranges } = build();
  const { k } = view;
  const X = (x) => (x - view.x) * k + w / 2;
  const Y = (y) => (y - view.y) * k + h / 2;
  const inside = (x, y, m = 40) => x > -m && y > -m && x < w + m && y < h + m;
  const inWorld = (fn) => { ctx.save(); ctx.translate(w / 2 - view.x * k, h / 2 - view.y * k); ctx.scale(k, k); fn(); ctx.restore(); };
  const s = Math.min(1.5, Math.max(0.62, Math.sqrt(k / 34))); // how large the painted marks are

  // The sea, and its white waves: rows of scallops, fixed to the map so that they move with it.
  const sea = ctx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#235a92');
  sea.addColorStop(1, '#1a4577');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);
  const step = 2 ** Math.round(Math.log2(17 / k)); // degrees between rows: about 17 px at any zoom
  const len = step * 1.5;
  ctx.beginPath();
  for (let r = Math.floor((view.y - h / 2 / k) / step); r * step < view.y + h / 2 / k + step; r++) {
    const y = Y(r * step);
    for (let c = Math.floor((view.x - w / 2 / k) / len) - 1; c * len < view.x + w / 2 / k + len; c++) {
      if (((c * 7 + r * 13) % 5 + 5) % 5 === 0) continue; // a gap here and there, as a hand leaves
      const x = X(c * len + (r & 1 ? len / 2 : 0)), a = (len * k) / 2;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + a * 0.5, y - a * 0.42, x + a, y);
      ctx.quadraticCurveTo(x + a * 1.5, y + a * 0.42, x + a * 2, y);
    }
  }
  ctx.strokeStyle = 'rgba(232,242,250,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Pale water along the coast, then the land over it.
  inWorld(() => {
    ctx.lineJoin = 'round';
    for (const [width, a] of [[15, 0.1], [9, 0.14], [4.5, 0.26]]) {
      ctx.lineWidth = (width * s) / k;
      ctx.strokeStyle = `rgba(176,220,236,${a})`;
      ctx.stroke(land);
    }
    ctx.fillStyle = '#e4c994';
    ctx.fill(land, 'evenodd');
  });
  inWorld(() => {
    ctx.clip(land, 'evenodd');
    for (const [lon, lat, rx, ry] of SANDS) wash(ctx, px(lon), py(lat), rx * 1.25, ry * 1.4, '214,150,78', 0.34);
    for (const [lon, lat, r] of GREENS) wash(ctx, px(lon), py(lat), r * 1.3, r * 1.3, '104,128,62', 0.42);
    for (const r of ranges) for (let t = 0; t < r.len; t += 1.2) wash(ctx, ...r.at(t).slice(0, 2), 1.4, 1.4, '120,62,34', 0.15);
  });

  // Dunes: a short crest and its shadow.
  ctx.strokeStyle = 'rgba(134,82,36,0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const every = k < 14 ? 3 : k < 24 ? 2 : 1;
  dunes.forEach(([x, y, size], i) => {
    if (i % every) return;
    const sx = X(x), sy = Y(y), r = 5.5 * size * s;
    if (!inside(sx, sy)) return;
    ctx.moveTo(sx - r, sy);
    ctx.quadraticCurveTo(sx - r * 0.1, sy - r * 0.75, sx + r, sy);
  });
  ctx.stroke();

  inWorld(() => {
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.lineWidth = 1.5 / k;
    ctx.strokeStyle = INK;
    ctx.stroke(land);
    // Rivers in green, over a dark bed.
    for (const { path, w: rw } of rivers) { ctx.lineWidth = (rw * s * 1.5 + 1.5) / k; ctx.strokeStyle = 'rgba(40,40,20,0.65)'; ctx.stroke(path); }
    ctx.fillStyle = '#235a92'; ctx.lineWidth = 1.2 / k; ctx.strokeStyle = INK;
    ctx.fill(lakes); ctx.stroke(lakes);
    for (const { path, w: rw } of rivers) { ctx.lineWidth = (rw * s * 1.5) / k; ctx.strokeStyle = '#3f8f70'; ctx.stroke(path); }
  });

  // Mountains: bands of rounded blocks set close, each with the white stroke and dots of the
  // manuscripts. The blocks keep their size on screen; the far row is painted first.
  const gap = 2 ** Math.round(Math.log2((15 * s) / k)), bw = gap * k * 0.62, bh = Math.min(20, 13 * s + 2, gap * k * 0.95);
  ctx.lineWidth = 1.2;
  ranges.forEach((r, ri) => {
    for (const row of k > 26 ? [-1, 0] : [0]) {
      for (let t = row ? gap / 2 : 0, i = 0; t <= r.len; t += gap, i++) {
        const [x, y, a] = r.at(t);
        const tilt = Math.abs(a) > Math.PI / 2 ? a + Math.PI : a;
        const lift = row * bh * 1.15;
        const sx = X(x) - Math.sin(tilt) * lift, sy = Y(y) + Math.cos(tilt) * lift;
        if (!inside(sx, sy, 60)) continue;
        const high = bh * (0.88 + 0.14 * Math.sin(i * 2.3 + ri * 1.7)) * (row ? 0.86 : 1);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(tilt);
        ctx.beginPath();
        ctx.moveTo(-bw, high * 0.62);
        ctx.bezierCurveTo(-bw * 1.12, -high * 0.5, -bw * 0.62, -high, 0, -high);
        ctx.bezierCurveTo(bw * 0.62, -high, bw * 1.12, -high * 0.5, bw, high * 0.62);
        ctx.quadraticCurveTo(0, high * 0.92, -bw, high * 0.62);
        ctx.fillStyle = BANDS[(i * 2 + ri + (row ? 1 : 0)) % BANDS.length];
        ctx.fill();
        ctx.strokeStyle = 'rgba(36,16,10,0.92)';
        ctx.stroke();
        if (bw > 6) {
          ctx.strokeStyle = 'rgba(255,240,214,0.72)';
          ctx.beginPath();
          ctx.moveTo(-bw * 0.3, -high * 0.5);
          ctx.bezierCurveTo(bw * 0.4, -high * 0.62, -bw * 0.4, high * 0.34, bw * 0.3, high * 0.22);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,240,214,0.72)';
          for (const [dx, dy] of [[-0.55, 0.1], [0.55, -0.3]]) ctx.fillRect(bw * dx - 0.8, high * dy - 0.8, 1.6, 1.6);
        }
        ctx.restore();
      }
    }
  });

  // Names of seas and lands, then towns.
  const label = (text, x, y, size, color, { tilt = 0, spacing = 0.2, weight = 600, halo = null, family = 'display' } = {}) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.font = family === 'body' ? `italic 500 ${size}px "Segoe UI", system-ui, sans-serif` : `${weight} ${size}px "Reem Kufi", "Segoe UI", sans-serif`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(size * spacing).toFixed(1)}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (halo) { ctx.strokeStyle = halo; ctx.lineWidth = size * 0.3; ctx.lineJoin = 'round'; ctx.strokeText(text, 0, 0); }
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };
  // A battle's number may stand where a name would be: the name gives way, up or down.
  const clear = (x, y, half, steps) => steps.find((d) => !stands.some((p) => Math.abs(p.sx - x) < half + 20 && Math.abs(p.sy - y - d) < 30));
  for (const n of SEAS) {
    const size = Math.min(30, n.size * k * 1.35), half = n.text.length * size * 0.45, at = X(px(n.lon));
    // A name that would just run off the page is nudged back on to it.
    const on = Math.max(half + 14, Math.min(w - half - 14, at)), x = !(n.tilt > 0.3) && Math.abs(on - at) < 44 ? on : at, y = Y(py(n.lat)) + (n.tilt > 0.3 ? 0 : clear(x, Y(py(n.lat)), half, [0, -36, 36]) ?? 0);
    if (size < 9 || !inside(x, y, 60) || (n.near ? k < 34 : false)) continue;
    label(n.text, x, y, size, 'rgba(240,246,250,0.86)', { tilt: n.tilt ?? 0 });
    if (n.sub && size >= 13) label(n.sub, x - Math.sin(n.tilt ?? 0) * size, y + Math.cos(n.tilt ?? 0) * size, Math.max(11, size * 0.6), 'rgba(226,238,246,0.8)', { tilt: n.tilt ?? 0, spacing: 0.02, family: 'body' });
  }
  if (k > 13) for (const [text, lon, lat] of LANDS) {
    const x = X(px(lon)), y = Y(py(lat));
    const size = Math.min(22, 10.5 + k * 0.12), half = text.length * size * 0.45;
    const room = clear(x, y, half, [0, 34, -34, 62]);
    if (room != null && inside(x, y)) label(text, x, y + room, size, 'rgba(92,40,20,0.62)', { spacing: 0.3 });
  }
  if (k > 19) for (const [text, lon, lat] of TOWNS) {
    const x = X(px(lon)), y = Y(py(lat)), r = 4.2 * s;
    if (!inside(x, y) || marks.some((m) => Math.hypot(X(m.x) - x, Y(m.y) - y) < 15 || (m.sx != null && Math.hypot(m.sx - x, m.sy - y) < 27))) continue;
    rosette(ctx, x, y, r);
    label(text, x, y + r + 8, 12, '#3b2014', { spacing: 0.01, halo: 'rgba(236,212,164,0.85)' });
  }

  // The road so far, in red ink over a pale line; the next stretch is dotted.
  const road = (pts, dash, a) => {
    if (pts.length < 2) return;
    const path = new Path2D();
    path.moveTo(X(pts[0][0]), Y(pts[0][1]));
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = [X(pts[i - 1][0]), Y(pts[i - 1][1])], [bx, by] = [X(pts[i][0]), Y(pts[i][1])];
      const bow = 0.12; // always to the same hand, so that a road out and back is two roads
      path.quadraticCurveTo((ax + bx) / 2 - (by - ay) * bow, (ay + by) / 2 + (bx - ax) * bow, bx, by);
    }
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.setLineDash(dash);
    ctx.strokeStyle = `rgba(255,238,200,${0.75 * a})`;
    ctx.lineWidth = 5;
    ctx.stroke(path);
    ctx.strokeStyle = `rgba(150,28,20,${a})`;
    ctx.lineWidth = 2.4;
    ctx.stroke(path);
    ctx.setLineDash([]);
  };
  road(route, [9, 6], 1);
  if (ahead) road(ahead, [1.5, 8], 0.9);

  // Every battle's true place; where its number had to stand aside, a line leads back to it.
  for (const m of marks) {
    const x = X(m.x), y = Y(m.y);
    if (m.sx != null && Math.hypot(m.sx - x, m.sy - y) > 5) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(m.sx, m.sy);
      ctx.strokeStyle = 'rgba(255,240,208,0.8)'; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.stroke();
    }
    if (inside(x, y)) rosette(ctx, x, y, m.sx != null ? 4.6 : 5.2 * s, m.won ? {} : { gold: '#d9c193', core: '#7d5a40' });
  }

  // The whole map is one page: past its edges is the table it lies on.
  const [x0, y0, x1, y1] = [X(0), Y(0), X(WORLD.w), Y(WORLD.h)];
  if (x0 > 0.5 || y0 > 0.5 || x1 < w - 0.5 || y1 < h - 0.5) {
    ctx.fillStyle = '#1b120f';
    for (const r of [[0, 0, w, y0], [0, y1, w, h - y1], [0, y0, x0, y1 - y0], [x1, y0, w - x1, y1 - y0]]) if (r[2] > 0 && r[3] > 0) ctx.fillRect(...r);
    ctx.strokeStyle = '#c9a44e'; ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2);
  }

  // Paper grain over everything, and an old page's darker edge.
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(paperTile(), 'repeat');
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.hypot(w, h) * 0.56);
  edge.addColorStop(0, 'rgba(38,18,8,0)');
  edge.addColorStop(1, 'rgba(38,18,8,0.5)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);
}

function wash(ctx, x, y, rx, ry, rgb, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.55, `rgba(${rgb},${a * 0.7})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

// The view that shows all of these points, with room at the edges for their numbers.
function fit(points, w, h, { pad = 58, max = 50, foot = 0, whole = false } = {}) {
  if (whole) {
    const k = Math.min(w / WORLD.w, (h - foot) / WORLD.h);
    return { k, x: WORLD.w / 2, y: WORLD.h / 2 + foot / 2 / k };
  }
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const room = h - foot;
  const least = Math.max(w / WORLD.w, h / WORLD.h);
  const k = Math.max(least, Math.min(max, (w - pad * 2) / Math.max(0.5, x1 - x0), (room - pad * 2) / Math.max(0.5, y1 - y0)));
  return hold({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 + foot / 2 / k, k }, w, h);
}
// Keep the page's edge out of sight.
function hold(v, w, h) {
  const hw = w / 2 / v.k, hh = h / 2 / v.k;
  if (hw * 2 > WORLD.w || hh * 2 > WORLD.h) return v;
  return { k: v.k, x: Math.max(hw, Math.min(WORLD.w - hw, v.x)), y: Math.max(hh, Math.min(WORLD.h - hh, v.y)) };
}

// Push numbers apart until none covers another; each keeps as near its own place as it can.
export function spread(items, gap, w, h, { edge = 26, foot = 0, corner = [0, 0] } = {}) {
  const out = items.map((p) => ({ ...p, sx: p.x, sy: p.y }));
  for (let round = 0; round < 120; round++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j];
      let dx = b.sx - a.sx, dy = b.sy - a.sy, d = Math.hypot(dx, dy);
      if (d >= gap) continue;
      if (d < 0.01) { dx = Math.cos(i * 2.4 + j); dy = Math.sin(i * 2.4 + j); d = 1; }
      const push = (gap - d) / 2 + 0.2;
      a.sx -= (dx / d) * push; a.sy -= (dy / d) * push;
      b.sx += (dx / d) * push; b.sy += (dy / d) * push;
      moved = true;
    }
    for (const p of out) {
      p.sx = Math.max(edge, Math.min(w - edge, p.sx));
      p.sy = Math.max(edge, Math.min(h - edge - foot, p.sy));
      if (p.sx > w - corner[0] && p.sy < corner[1]) p.sy = corner[1]; // the button's own corner
    }
    if (!moved) break;
  }
  return out;
}

// Where a name covers the least: beside its number, or above or below it, and always whole on the
// page. `taken` is what lies over the map or is already written on it: [left, top, right, bottom, cost].
export function nameSpot(nw, nh, p, all, w, h, taken = []) {
  const on = (at, size, room) => Math.max(4, Math.min(room - 4 - size, at));
  const beside = [p.sy - nh / 2, p.sy - nh, p.sy, p.sy - nh - 7, p.sy + 7], along = [p.sx - nw / 2, p.sx - 22, p.sx + 22 - nw];
  const spots = [p.sx + 22, p.sx - 22 - nw].flatMap((x) => beside.map((y) => [x, y])).concat([p.sy - 22 - nh, p.sy + 26].flatMap((y) => along.map((x) => [x, y])));
  let best = null, least = Infinity;
  for (const spot of spots) {
    const x = on(spot[0], nw, w), y = on(spot[1], nh, h);
    const over = (l, t, r, b) => Math.min(Math.min(x + nw, r) - Math.max(x, l), Math.min(y + nh, b) - Math.max(y, t));
    let cost = 0;
    const lies = (by, price) => { if (by > 0) cost += price + by; };
    for (const q of all) lies(over(q.sx - 19, q.sy - 19, q.sx + 19, q.sy + (q.won ? 24 : 19)), q === p ? 40 : 20); // a won battle's stars hang below it
    for (const [l, t, r, b, price] of taken) lies(over(l, t, r, b), price);
    if (cost < least) [best, least] = [[x, y], cost];
  }
  return best;
}

export const isTale = (id) => !!PLACES.get(id)?.tale;
const at = (id) => { const p = PLACES.get(id); return p && [px(p.lon), py(p.lat)]; };

// The map on the campaign screen. show() is given the battles to number and where to look.
export function createAtlas(box, { onPick, still }) {
  const canvas = box.querySelector('canvas');
  const layer = box.querySelector('.atlas-pins');
  const button = box.querySelector('.atlas-wide');
  const ctx = canvas.getContext('2d');
  let state = null, view = null, raf = 0, size = { w: 0, h: 0 };

  function measure() {
    const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w < 40 || h < 40) return false;
    size = { w, h };
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }

  function target() {
    const { w, h } = size;
    const small = w < 520 || h < 320;
    const foot = state.foot?.() ?? 0;
    const pts = (state.wide ? state.acts.map((a) => a.at) : state.pins.map((p) => at(p.id))).filter(Boolean);
    return fit(pts, w, h, { pad: small ? 34 : 62, max: small ? 38 : 50, foot, whole: state.wide });
  }

  function draw(v, settled) {
    const { w, h } = size;
    const X = (p) => (p[0] - v.x) * v.k + w / 2, Y = (p) => (p[1] - v.y) * v.k + h / 2;
    const items = state.wide ? state.acts.map((a) => ({ key: `act${a.i}`, at: a.at })) : state.pins.map((p) => ({ key: p.id, at: at(p.id), won: p.stars > 0 }));
    const gap = state.wide && w >= 520 ? 58 : w < 520 || h < 320 ? 40 : 48; // the acts' seals are larger, and all are named
    const laid = spread(items.map((p) => ({ ...p, x: X(p.at), y: Y(p.at) })), gap, w, h, { foot: state.foot?.() ?? 0, corner: [150, 74] });
    paint(ctx, w, h, v, {
      // An act shows its own road and the way in to it; the whole map shows the whole road.
      route: (state.wide ? state.route : state.route.slice(Math.max(0, state.route.findIndex((id) => state.pins.some((p) => p.id === id)) - 1)).filter((id, i) => !i || state.pins.some((p) => p.id === id))).map(at).filter(Boolean),
      ahead: state.next && state.route.length && (state.wide || state.pins.some((p) => p.id === state.next)) ? [at(state.route.at(-1)), at(state.next)] : null,
      stands: laid,
      marks: [
        ...state.others.map((id) => ({ x: at(id)[0], y: at(id)[1], won: true })),
        ...(state.wide ? [] : laid.map((p) => ({ x: p.at[0], y: p.at[1], won: p.won, sx: p.sx, sy: p.sy }))),
      ],
    });
    // The button and the act's card lie over the map: no name may go under them.
    const foot = state.foot?.() ?? 0, { offsetLeft: bl, offsetTop: bt, offsetWidth: bw, offsetHeight: bh } = button;
    const taken = [[bl - 5, bt - 5, bl + bw + 5, bt + bh + 5, 200]];
    if (foot) taken.push([0, h - foot, w, h, 200]);
    const names = [];
    for (const p of laid) {
      const el = layer.querySelector(`[data-key="${p.key}"]`);
      if (!el) continue;
      el.style.transform = `translate(${p.sx.toFixed(1)}px, ${p.sy.toFixed(1)}px)`;
      if (!settled) continue;
      const name = el.querySelector('.pin-name');
      names.push({ p, name, nw: name.offsetWidth, nh: name.offsetHeight, at: null });
    }
    // On the whole map every name shows at once and none may lie on another, so each is placed
    // again once the rest have found their places. In an act only the chosen battle's shows.
    for (let round = state.wide ? 4 : 1; round > 0; round--) for (const n of names) {
      const others = state.wide ? names.filter((o) => o !== n && o.at).map((o) => [o.at[0], o.at[1], o.at[0] + o.nw, o.at[1] + o.nh, 30]) : [];
      n.at = nameSpot(n.nw, n.nh, n.p, laid, w, h, [...taken, ...others]);
    }
    for (const { p, name, at: [x, y] } of names) {
      name.style.left = `${Math.round(x - p.sx + 22)}px`; // from the corner of its own 44-pixel button
      name.style.top = `${Math.round(y - p.sy + 22)}px`;
    }
    box.classList.toggle('settled', settled);
  }

  function move(animate) {
    cancelAnimationFrame(raf);
    if (!state || !measure()) return;
    const to = target();
    if (!animate || !view || still()) { view = to; draw(view, true); return; }
    const from = { ...view }, t0 = performance.now(), time = 750;
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / time), e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      const k = from.k * (to.k / from.k) ** e;
      // Move across at the pace of the zoom, so that the place looked at stays in view.
      const m = Math.abs(to.k - from.k) < 0.5 ? e : (1 / k - 1 / from.k) / (1 / to.k - 1 / from.k);
      view = hold({ k, x: from.x + (to.x - from.x) * m, y: from.y + (to.y - from.y) * m }, size.w, size.h);
      draw(t < 1 ? view : (view = to), t >= 1);
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  function pinsFor() {
    layer.textContent = '';
    const add = (key, cls, html, label, pick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.dataset.key = key;
      b.tabIndex = -1; // the list beside the map holds the same battles for keyboards and readers
      b.innerHTML = html;
      b.querySelector('.pin-name').textContent = label;
      b.addEventListener('click', pick);
      layer.append(b);
      return b;
    };
    if (state.wide) {
      for (const a of state.acts) add(`act${a.i}`, `atlas-pin act${a.open ? '' : ' locked'}${a.done ? ' done' : ''}`, `<b>${a.roman}</b><span class="pin-name"></span>`, a.name, () => onPick({ act: a.i }));
    } else {
      for (const p of state.pins) {
        const b = add(p.id, `atlas-pin${p.id === state.selected ? ' selected' : ''}${p.stars ? ' won' : ''}${p.id === state.next ? ' next' : ''}${p.open ? '' : ' locked'} ${isTale(p.id) ? 'tale' : ''}`,
          `<b>${p.no}</b>${p.stars ? `<i class="pin-stars">${'★'.repeat(p.stars)}</i>` : ''}<span class="pin-name"></span>`, p.name, () => onPick({ level: p.id }));
        b.disabled = !p.open;
      }
    }
  }

  new ResizeObserver(() => state && move(false)).observe(box);
  document.fonts?.ready.then(() => state && move(false));
  return {
    show(next) {
      const jump = !state || state.wide !== next.wide || state.act !== next.act;
      state = next;
      pinsFor();
      move(jump);
    },
    get wide() { return !!state?.wide; },
  };
}

// The middle of an act's battles, for its seal on the whole map.
export const actPlace = (levels) => {
  const pts = levels.map(at).filter(Boolean);
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
};
