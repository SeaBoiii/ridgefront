// The ground the armies fight on, and the grass and reeds that stand before the camera.
//
// The ground is one wide strip per map, painted once when the battle opens: broad washes of colour,
// brushwork that opens out towards us, then what lies on that land: pebbles and ripples in the sand,
// tufts and flowers in the meadows, puddles in the marsh, drifts in the snow, embers in the lava.
import { VIEW_H } from '../data.mjs';
import { GROUND_TOP, laneY } from './field.mjs';
import { sceneryOf } from './scenery.mjs';
import { rgba } from './gl/sprites.mjs';

const TAU = Math.PI * 2;
const TILE = 2048;
const FINE = 2; // the strip is painted at twice the field's size, so it stays sharp close up

// What lies on the ground of each scenery set: how much grass, how stony, and anything of its own.
const LAND = {
  desert: { tufts: 26, stones: 130, ripples: 46 },
  dunes: { tufts: 10, stones: 60, ripples: 110 },
  plain: { tufts: 60, stones: 90, ripples: 20 },
  persian: { tufts: 46, stones: 100, ripples: 26 },
  nubia: { tufts: 26, stones: 110, ripples: 52 },
  marsh: { tufts: 190, stones: 24, puddles: 12 },
  river: { tufts: 120, stones: 60, flowers: 10 },
  nile: { tufts: 130, stones: 40, flowers: 22 },
  orchard: { tufts: 170, stones: 60, flowers: 46 },
  zagros: { tufts: 180, stones: 90, flowers: 38 },
  highland: { tufts: 120, stones: 150, flowers: 10 },
  lava: { tufts: 6, stones: 170, cracks: 22 },
  snow: { tufts: 22, stones: 50, drifts: 60 },
};

export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const rgb = (hex) => rgba(hex).slice(0, 3).map((v) => Math.round(v * 255));
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// A soft round dab of one colour, to be stretched into washes.
function dab(color) {
  const c = canvas(64, 64);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, css(color, 1));
  gr.addColorStop(0.5, css(color, 0.55));
  gr.addColorStop(1, css(color, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return c;
}

// A blade of grass: thick at the root, bent, ending in a point.
function blade(g, x, y, h, lean, w) {
  g.beginPath();
  g.moveTo(x - w, y);
  g.quadraticCurveTo(x - w * 0.4 + lean * 0.25, y - h * 0.55, x + lean, y - h);
  g.quadraticCurveTo(x + w * 0.9 + lean * 0.35, y - h * 0.5, x + w, y);
  g.closePath();
  g.fill();
}

export function buildGround(map) {
  const W = TILE;
  const H = VIEW_H - GROUND_TOP;
  const c = canvas(W * FINE, H * FINE);
  const g = c.getContext('2d');
  g.scale(FINE, FINE);
  const G = map.ground;
  const land = LAND[map.props] ?? LAND.desert;
  const { dir } = sceneryOf(map);
  const top = rgb(G.top);
  const mid = rgb(G.mid);
  const low = rgb(G.low);
  const light = rgb(G.fleck);
  const grass = rgb(G.grass);
  const path = rgb(G.path);
  const r = seeded(map.id.length * 131 + map.id.charCodeAt(0) * 17 + 7);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, css(top, 0));
  grad.addColorStop(0.09, css(top, 0.8));
  grad.addColorStop(0.2, css(top));
  grad.addColorStop(0.55, css(mid));
  grad.addColorStop(1, css(low));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // Everything near the seam is painted on both sides of it, so the strip repeats without a join.
  const wrap = (x, half, fn) => {
    fn(x);
    if (x < half) fn(x + W);
    if (x > W - half) fn(x - W);
  };
  // Things further off are smaller and lie flatter: 0 at the horizon, 1 at our feet.
  const near = (y) => y / H;

  // Broad washes: patches where the land is paler, darker or greener.
  g.globalCompositeOperation = 'source-atop';
  const dabs = [dab(mix(top, light, 0.55)), dab(mix(low, mid, 0.25)), dab(grass), dab(path)];
  for (let i = 0; i < 150; i++) {
    const y = 14 + r() ** 0.8 * (H - 10);
    const w = (70 + r() * 210) * (0.5 + near(y));
    const h = w * (0.1 + near(y) * 0.1);
    const pick = r();
    const d = dabs[pick < 0.4 ? 0 : pick < 0.72 ? 1 : pick < 0.72 + land.tufts / 900 ? 2 : 3];
    g.globalAlpha = 0.12 + r() * 0.2;
    wrap(r() * W, w, (x) => g.drawImage(d, x - w, y - h, w * 2, h * 2));
  }
  // The lane the armies have worn, a little paler than the land about it.
  const y0 = laneY(0) - GROUND_TOP - 4;
  const y1 = laneY(1) - GROUND_TOP + 10;
  for (let i = 0; i < 260; i++) {
    const y = y0 + (r() + r()) * 0.5 * (y1 - y0);
    const w = 26 + r() * 100;
    g.globalAlpha = 0.07 + r() * 0.09;
    wrap(r() * W, w, (x) => g.drawImage(dabs[r() < 0.75 ? 3 : 0], x - w, y - 4, w * 2, 5 + r() * 7));
  }
  g.globalAlpha = 1;
  // Brushwork: long dry strokes along the ground, opening out as they come nearer.
  for (let i = 0; i < 1500; i++) {
    const y = 8 + r() * (H - 8);
    const k = near(y);
    const w = (6 + r() * 34) * (0.35 + k);
    const tone = r() < 0.5 ? mix(mix(top, mid, k), light, 0.35 + r() * 0.3) : mix(mix(mid, low, k), low, 0.4);
    g.strokeStyle = css(tone, 0.08 + r() * 0.2);
    g.lineWidth = (0.35 + r() * 0.9) * (0.5 + k);
    g.lineCap = 'round';
    const bend = (r() - 0.5) * 2.4 * k;
    wrap(r() * W, w, (x) => {
      g.beginPath();
      g.moveTo(x - w / 2, y);
      g.quadraticCurveTo(x, y + bend, x + w / 2, y + bend * 0.4);
      g.stroke();
    });
  }
  g.globalCompositeOperation = 'source-over';

  // Wind ripples: rows of short crescents, lit on the sun's side.
  for (let i = 0; i < (land.ripples ?? 0); i++) {
    const y = 22 + r() * (H - 30);
    const k = near(y);
    const rows = 2 + Math.floor(r() * 4);
    const w = (24 + r() * 52) * (0.4 + k);
    wrap(r() * W, w * 2, (x) => {
      for (let j = 0; j < rows; j++) {
        const yy = y + j * (2.4 + k * 3.4);
        const xx = x + j * 5 * dir;
        for (const [dy, tone, a] of [[0, low, 0.16], [-0.9 - k * 0.5, light, 0.2]]) {
          g.strokeStyle = css(tone, a);
          g.lineWidth = 0.7 + k * 0.7;
          g.beginPath();
          g.moveTo(xx - w / 2, yy + dy);
          g.bezierCurveTo(xx - w / 4, yy - 2.4 * k + dy, xx + w / 4, yy + 2.2 * k + dy, xx + w / 2, yy - 0.6 + dy);
          g.stroke();
        }
      }
    });
  }
  // Drifts of snow: a pale back and a blue shadow under the lee.
  for (let i = 0; i < (land.drifts ?? 0); i++) {
    const y = 18 + r() * (H - 20);
    const k = near(y);
    const w = (40 + r() * 90) * (0.4 + k);
    const h = (3 + r() * 5) * (0.5 + k);
    wrap(r() * W, w, (x) => {
      const gr = g.createLinearGradient(0, y - h, 0, y + h);
      gr.addColorStop(0, 'rgba(255,255,255,0.62)');
      gr.addColorStop(0.5, 'rgba(236,242,255,0.22)');
      gr.addColorStop(1, 'rgba(92,110,164,0.3)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x - w / 2, y + h * 0.6);
      g.bezierCurveTo(x - w * 0.2, y - h * 1.2, x + w * 0.15, y - h * 1.1, x + w / 2, y + h * 0.6);
      g.quadraticCurveTo(x, y + h * 1.5, x - w / 2, y + h * 0.6);
      g.fill();
    });
  }
  // Puddles: an uneven edge of wet mud, and a strip of sky lying in it.
  for (let i = 0; i < (land.puddles ?? 0); i++) {
    const y = r() < 0.4 ? 20 + r() * 12 : y1 + 6 + r() * (H - y1 - 20);
    const k = near(y);
    const w = (30 + r() * 64) * (0.5 + k);
    const h = w * 0.085;
    const sky = rgb(map.haze);
    const edge = Array.from({ length: 12 }, () => 0.74 + r() * 0.34);
    const pool = (x, yy, grow) => {
      g.beginPath();
      for (let j = 0; j <= 12; j++) {
        const at = (n) => {
          const a = (n / 12) * TAU;
          const e = edge[((n % 12) + 12) % 12] * grow;
          return [x + Math.cos(a) * w * 0.5 * e, yy + Math.sin(a) * h * e];
        };
        const [px, py] = at(j);
        const [qx, qy] = at(j + 1);
        if (!j) g.moveTo((px + qx) / 2, (py + qy) / 2);
        else g.quadraticCurveTo(px, py, (px + qx) / 2, (py + qy) / 2);
      }
      g.fill();
    };
    wrap(r() * W, w, (x) => {
      g.fillStyle = css(mix(low, [0, 0, 0], 0.3), 0.34);
      pool(x, y + 0.8, 1.22);
      g.fillStyle = css(mix(low, [0, 0, 0], 0.35), 0.6);
      pool(x, y, 1.06);
      const gr = g.createLinearGradient(0, y - h, 0, y + h);
      gr.addColorStop(0, css(mix(grass, low, 0.7), 0.95));
      gr.addColorStop(0.35, css(mix(sky, low, 0.5), 0.95));
      gr.addColorStop(1, css(mix(sky, low, 0.12), 0.95));
      g.fillStyle = gr;
      pool(x, y, 0.95);
      g.fillStyle = 'rgba(255,250,235,0.34)';
      for (const [dx, dy, len] of [[-0.1, 0.42, 0.26], [0.13, 0.12, 0.16], [0.02, 0.66, 0.12]]) {
        g.beginPath();
        g.ellipse(x + dx * w, y + dy * h, len * w * 0.5, 0.5 + k * 0.4, 0, 0, TAU);
        g.fill();
      }
    });
  }
  // Cracks in the lava crust, with fire still in them: they fork and wander like lightning.
  for (let i = 0; i < (land.cracks ?? 0); i++) {
    const y = r() < 0.3 ? 26 + r() * 14 : y1 + r() * (H - y1 - 14);
    const k = 0.45 + near(y) * 0.8;
    const arms = [];
    const grow = (x, yy, n, turn) => {
      const pts = [[x, yy]];
      for (let j = 0; j < n; j++) {
        const [px, py] = pts[pts.length - 1];
        pts.push([px + turn * (5 + r() * 9) * k, py + (r() - 0.5) * 7.5 * k]);
        if (r() < 0.28 && n > 3) grow(...pts[pts.length - 1], 2 + Math.floor(r() * 2), r() < 0.5 ? turn * 0.6 : -turn * 0.35);
      }
      arms.push(pts);
    };
    grow(0, 0, 5 + Math.floor(r() * 4), r() < 0.5 ? 1 : -1);
    wrap(r() * W, 160, (x) => {
      g.lineJoin = 'round';
      for (const [w, color] of [[7, 'rgba(255,72,16,0.1)'], [3.6, 'rgba(20,10,10,0.7)'], [1.5, 'rgba(190,48,14,0.95)'], [0.6, 'rgba(255,170,84,0.95)']]) {
        g.strokeStyle = color;
        for (const pts of arms) {
          for (let j = 1; j < pts.length; j++) {
            // Widest in the middle, closing up towards the ends.
            g.lineWidth = w * k * (0.35 + 0.65 * Math.sin((j / pts.length) * Math.PI));
            g.beginPath();
            g.moveTo(x + pts[j - 1][0], y + pts[j - 1][1]);
            g.lineTo(x + pts[j][0], y + pts[j][1]);
            g.stroke();
          }
        }
      }
    });
  }
  // Grit, then stones: each with a lit face, a dark foot and its own small shadow.
  for (let i = 0; i < 1500; i++) {
    const y = 12 + r() * (H - 12);
    const k = near(y);
    g.fillStyle = r() < 0.5 ? css(light, 0.1 + r() * 0.22) : css(mix(low, [0, 0, 0], 0.4), 0.12 + r() * 0.2);
    g.fillRect(r() * W, y, 0.6 + r() * 2.2 * k, 0.5 + r() * 0.9 * (0.4 + k));
  }
  const rock = map.props === 'lava' ? [84, 74, 78] : map.props === 'snow' ? [150, 160, 184] : mix(mix(mid, light, 0.32), [128, 120, 112], 0.35);
  for (let i = 0; i < land.stones; i++) {
    // Fewer on the lane itself, where they would hide between men's feet.
    let y = 14 + r() * (H - 20);
    if (y > y0 && y < y1 && r() < 0.7) y = y1 + r() * (H - y1 - 4);
    const k = near(y);
    const s = (0.8 + r() ** 3 * 6) * (0.4 + k);
    const flat = 0.5 + r() * 0.2;
    const turn = [r(), r(), r(), r(), r()];
    wrap(r() * W, 30, (x) => {
      g.fillStyle = 'rgba(14,7,8,0.3)';
      g.beginPath();
      g.ellipse(x - dir * s * 0.55, y + s * 0.24, s * 1.35, s * 0.38, 0, 0, TAU);
      g.fill();
      const gr = g.createLinearGradient(x + dir * s, y - s, x - dir * s, y + s * 0.4);
      gr.addColorStop(0, css(mix(rock, light, 0.5)));
      gr.addColorStop(0.55, css(rock));
      gr.addColorStop(1, css(mix(rock, low, 0.75)));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x - s, y + s * 0.18);
      g.lineTo(x - s * (0.75 - turn[0] * 0.3), y - s * flat * (0.5 + turn[1] * 0.5));
      g.lineTo(x + s * (turn[2] - 0.5) * 0.7, y - s * flat * (1 + turn[3] * 0.3));
      g.lineTo(x + s * (0.6 + turn[4] * 0.3), y - s * flat * 0.55);
      g.lineTo(x + s, y + s * 0.2);
      g.quadraticCurveTo(x, y + s * 0.44, x - s, y + s * 0.18);
      g.fill();
    });
  }
  // Tufts. Along the horizon they stand thick, so the ground does not end in a straight line.
  const tuft = (x, y, s, dry) => {
    const n = 4 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      const tone = mix(dry ? mix(grass, light, 0.4) : grass, r() < 0.5 ? light : low, r() * 0.42);
      g.fillStyle = css(tone, 0.92);
      blade(g, x + t * s * 5, y, s * (5 + r() * 6) * (1 - Math.abs(t) * 0.5), t * s * 9 + (r() - 0.5) * s * 2, s * 0.42);
    }
  };
  const shadeTuft = (x, y, s) => {
    g.fillStyle = 'rgba(14,8,8,0.18)';
    g.beginPath();
    g.ellipse(x - dir * s * 2, y + 0.4, s * 4.4, s * 0.8, 0, 0, TAU);
    g.fill();
  };
  const fringe = Math.round(land.tufts * 2.2 + 120);
  for (let i = 0; i < fringe; i++) tuft(r() * W, 10 + r() * 12, 0.3 + r() * 0.42, r() < 0.4);
  const spots = [];
  for (let i = 0; i < land.tufts; i++) {
    const y = r() < 0.32 ? 22 + r() * 12 : y1 + 2 + r() * (H - y1 - 2);
    spots.push([r() * W, y, (0.45 + r() * 0.5) * (0.4 + near(y) * 1.1), r() < 0.35]);
  }
  spots.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s, dry] of spots) {
    shadeTuft(x, y, s);
    tuft(x, y, s, dry);
  }
  const petals = ['#f4e6c0', '#e8c14e', '#d9694a', '#e9ddf0'];
  for (let i = 0; i < (land.flowers ?? 0); i++) {
    const x = r() * W;
    const y = r() < 0.35 ? 22 + r() * 12 : y1 + 4 + r() * (H - y1 - 8);
    const k = near(y);
    const color = petals[Math.floor(r() * petals.length)];
    for (let j = 0; j < 4; j++) {
      const fx = x + (r() - 0.5) * 16 * (0.4 + k);
      const h = (3 + r() * 4) * (0.5 + k);
      g.fillStyle = css(mix(grass, low, 0.3), 0.9);
      blade(g, fx, y, h, (r() - 0.5) * 2, 0.35);
      g.fillStyle = color;
      g.beginPath();
      g.arc(fx, y - h, 0.7 + k * 0.9, 0, TAU);
      g.fill();
    }
  }
  return { canvas: c, w: W, h: H };
}

// ---------------------------------------------------------------- grass before the camera

// Clumps of tall grass or reeds, painted once in a few shapes per map. They are leant with the wind as
// whole pictures, so a hundred of them cost a hundred small stamps.
export function buildStalks(map) {
  const reeds = map.props === 'marsh' || map.props === 'nile' || map.props === 'river';
  const G = map.ground;
  const { dir } = sceneryOf(map);
  const dark = mix(rgb(G.low), [8, 6, 8], 0.4);
  const tone = mix(rgb(G.grass), rgb(G.low), 0.42);
  const tip = mix(rgb(G.grass), rgb(G.fleck), 0.4);
  const out = [];
  for (let v = 0; v < 5; v++) {
    const r = seeded(v * 991 + map.id.length * 37 + 3);
    const reed = reeds && v % 2 === 0;
    const W = 74;
    const H = reed ? 78 : 50;
    const c = canvas(W * FINE, H * FINE);
    const g = c.getContext('2d');
    g.scale(FINE, FINE);
    const n = reed ? 9 : 17;
    for (let i = 0; i < n; i++) {
      const t = r() - 0.5;
      const h = (reed ? 44 + r() * 26 : 18 + r() * 25) * (1 - Math.abs(t) * 0.75);
      const x = W / 2 + t * (reed ? 26 : 22);
      const lean = t * (reed ? 20 : 46) + (r() - 0.5) * 8;
      const back = i < n * 0.45;
      const gr = g.createLinearGradient(0, H, 0, H - h);
      gr.addColorStop(0, css(dark));
      gr.addColorStop(0.5, css(mix(dark, tone, back ? 0.45 : 0.85)));
      gr.addColorStop(1, css(mix(tone, tip, back ? 0.2 : 0.75)));
      g.fillStyle = gr;
      blade(g, x, H, h, lean, reed ? 1.1 : 0.95 + r() * 0.55);
      if (reed && i % 3 !== 2) {
        g.save();
        g.translate(x + lean * 0.93, H - h * 0.94);
        g.rotate(lean / h * 0.8);
        g.fillStyle = css(mix([92, 58, 30], dark, 0.25));
        g.beginPath();
        g.ellipse(0, 0, 1.7, 5.4, 0, 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(255,220,160,0.28)';
        g.beginPath();
        g.ellipse(dir * 0.7, -0.6, 0.45, 4, 0, 0, TAU);
        g.fill();
        g.restore();
      }
    }
    out.push({ c, w: W, h: H });
  }
  return out;
}

// Sway: how far the tips lean, as a share of their height. Gusts travel across the field.
export function drawStalks(ctx, stalks, spots, now, x0, x1, still) {
  for (const p of spots) {
    if (p.x < x0 - 60 || p.x > x1 + 60) continue;
    const s = stalks[p.v % stalks.length];
    const wind = still ? 0 : Math.sin(now * 1.5 + p.x * 0.013) * 0.05 + Math.sin(now * 3.1 + p.x * 0.05) * 0.02;
    ctx.save();
    ctx.transform(p.s * (p.flip ? -1 : 1), 0, (p.lean * 0.12 + wind) * -p.s, p.s, p.x, p.y);
    ctx.drawImage(s.c, -s.w / 2, -s.h, s.w, s.h);
    ctx.restore();
  }
}
