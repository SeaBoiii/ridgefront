// What is alive in each painted backdrop, and where its light comes from.
//
// Every map is one painting. This file says, for each, where the sky ends, where the water lies,
// where the sun stands and how strong it is, so the compositor (gl/compositor.mjs) can let clouds
// drift, rivers run and leaves stir, and so soldiers are lit and throw their shadows from the same
// side as the hills behind them. Positions are fractions of the painting: (0, 0) is its top left.
//
//   dir     which side the light comes from on the field: 1 = the right, -1 = the left
//   sun     where it stands in the painting (it may be out of frame), and its colour
//   rays    how strongly shafts of light show through the air
//   sky     the skyline, left to right: only what is above it drifts
//   water   the outlines of rivers and bays; only water-coloured paint inside them moves
//   wet     how blue that paint has to be, where brown rocks stand in the river
//   greenSky  the sky itself is a sea-green, so green up there does not mean leaves
//   glow    a crater or a forge: [x, y, radius]
//   haze    how much mist drifts along the foot of the hills
//   ambient the colour the light gives to everything on the field
//   shade   a man's shadow: how far it leans and reaches for his height, and how dark it is
const DAY = { ambient: [1, 1, 1], haze: 0.3, rays: 0.5, shade: { lean: 0.5, reach: 0.3, a: 0.3 } };

export const SCENERY = {
  sunscar: {
    dir: 1, sun: [0.64, -0.16], sunColor: [1, 0.83, 0.56], rays: 0.62, haze: 0.36, ambient: [1.03, 0.99, 0.94], greenSky: true,
    sky: [[0, -0.1], [0.2, 0], [0.205, 0.12], [0.28, 0.2], [0.38, 0.25], [0.41, 0.33], [0.42, 0.44], [0.47, 0.38], [0.53, 0.41], [0.6, 0.46], [0.7, 0.46], [0.73, 0.38], [0.74, 0.3], [0.85, 0.27], [0.87, 0.16], [0.9, 0.13], [1, 0.12]],
  },
  fogfen: {
    dir: -1, sun: [0.178, 0.25], sunColor: [1, 0.86, 0.55], rays: 0.7, haze: 0.75, ambient: [1.03, 1, 0.92],
    sky: [[0, 0.22], [0.02, 0.12], [0.1, 0.12], [0.14, 0.26], [0.3, 0.3], [0.6, 0.31], [0.73, 0.28], [0.85, 0.24], [1, 0.23]],
    water: [[[0.1, 0.46], [0.28, 0.42], [0.45, 0.42], [0.62, 0.45], [1, 0.5], [1, 0.62], [0.86, 0.63], [0.8, 0.73], [0.6, 0.73], [0.56, 0.62], [0.45, 0.58], [0.2, 0.56]]],
    shade: { lean: 0.62, reach: 0.34, a: 0.28 },
  },
  'iron-ridge': {
    dir: 1, sun: [0.92, 0.2], sunColor: [1, 0.68, 0.36], rays: 0.62, haze: 0.62, ambient: [1.05, 0.96, 0.88],
    sky: [[0, 0.03], [0.08, 0.07], [0.12, 0.12], [0.25, 0.14], [0.3, 0.23], [0.38, 0.2], [0.48, 0.18], [0.58, 0.27], [0.7, 0.29], [0.85, 0.31], [0.93, 0.28], [1, 0.29]],
    shade: { lean: 0.72, reach: 0.34, a: 0.3 },
  },
  cinder: {
    dir: -1, sun: [0.04, 0.32], sunColor: [1, 0.46, 0.2], rays: 0.5, haze: 0.6, ambient: [1.02, 0.9, 0.86],
    sky: [[0, 0.37], [0.1, 0.38], [0.2, 0.36], [0.3, 0.39], [0.5, 0.39], [0.58, 0.34], [0.64, 0.32], [0.76, 0.32], [0.82, 0.36], [0.9, 0.39], [1, 0.4]],
    glow: [0.7, 0.345, 0.1], shade: { lean: 0.6, reach: 0.32, a: 0.34 },
  },
  frostmere: {
    dir: 1, sun: [0.62, 0.225], sunColor: [1, 0.9, 0.74], rays: 0.55, haze: 0.62, ambient: [0.96, 0.99, 1.06],
    sky: [[0, 0.01], [0.07, 0.04], [0.1, 0.18], [0.15, 0.12], [0.2, 0.2], [0.3, 0.22], [0.36, 0.18], [0.42, 0.13], [0.48, 0.07], [0.54, 0.18], [0.6, 0.25], [0.65, 0.27], [0.75, 0.29], [0.83, 0.23], [0.92, 0.17], [1, 0.27]],
    shade: { lean: 0.6, reach: 0.34, a: 0.26, tint: [38, 48, 86] },
  },
  euphrates: {
    dir: -1, sun: [0.06, 0.03], sunColor: [1, 0.86, 0.58], rays: 0.7, haze: 0.5, ambient: [1.04, 0.99, 0.92],
    sky: [[0, 0.29], [0.07, 0.3], [0.2, 0.32], [0.3, 0.33], [0.5, 0.35], [0.7, 0.35], [0.85, 0.3], [1, 0.29]],
    water: [[[0.4, 0.5], [0.5, 0.48], [0.68, 0.485], [0.71, 0.55], [0.86, 0.6], [1, 0.64], [1, 0.76], [0.45, 0.76], [0.44, 0.65], [0.36, 0.62], [0.42, 0.57]]],
    shade: { lean: 0.6, reach: 0.32, a: 0.3 },
  },
  ctesiphon: {
    dir: -1, sun: [0.02, 0.3], sunColor: [1, 0.64, 0.3], rays: 0.62, haze: 0.5, ambient: [1.05, 0.95, 0.86],
    sky: [[0, 0.41], [0.15, 0.4], [0.35, 0.42], [0.5, 0.44], [0.6, 0.38], [0.66, 0.28], [0.72, 0.25], [0.8, 0.31], [0.84, 0.38], [1, 0.41]],
    water: [[[0.08, 0.555], [0.25, 0.57], [0.24, 0.61], [0.35, 0.655], [0.58, 0.7], [0.55, 0.735], [0.25, 0.72], [0.2, 0.65], [0.08, 0.61]]],
    shade: { lean: 0.78, reach: 0.32, a: 0.31 },
  },
  damascus: {
    dir: 1, sun: [0.7, -0.2], sunColor: [1, 0.9, 0.68], rays: 0.4, haze: 0.34, ambient: [1.02, 1, 0.95],
    sky: [[0, 0.15], [0.05, 0.18], [0.13, 0.25], [0.2, 0.26], [0.35, 0.24], [0.5, 0.29], [0.65, 0.29], [0.78, 0.3], [0.92, 0.27], [1, 0.29]],
    water: [[[0.6, 0.535], [0.68, 0.535], [0.78, 0.575], [0.79, 0.61], [0.7, 0.61], [0.62, 0.565]]],
  },
  nile: {
    dir: 1, sun: [0.5, -0.3], sunColor: [1, 0.94, 0.76], rays: 0.34, haze: 0.34, ambient: [1.03, 1, 0.94],
    sky: [[0, 0], [0.14, 0.02], [0.16, 0.13], [0.28, 0.27], [0.3, 0.37], [0.5, 0.37], [0.62, 0.33], [0.78, 0.35], [1, 0.36]],
    water: [[[0.15, 0.45], [0.3, 0.48], [0.45, 0.515], [0.7, 0.56], [1, 0.58], [1, 0.73], [0.65, 0.73], [0.5, 0.63], [0.28, 0.61], [0.2, 0.52]]],
    shade: { lean: 0.42, reach: 0.27, a: 0.32 },
  },
  dongola: {
    dir: 1, sun: [0.55, -0.35], sunColor: [1, 0.92, 0.7], rays: 0.3, haze: 0.24, ambient: [1.05, 1, 0.92],
    sky: [[0, 0.13], [0.1, 0.12], [0.2, 0.18], [0.3, 0.17], [0.4, 0.18], [0.5, 0.21], [0.6, 0.21], [0.75, 0.16], [0.85, 0.22], [0.92, 0.21], [1, 0.26]],
    water: [[[0, 0.49], [1, 0.49], [1, 0.73], [0, 0.73]]], wet: [-0.1, 0.04],
    shade: { lean: 0.42, reach: 0.26, a: 0.34 },
  },
  nahavand: {
    dir: 1, sun: [0.62, -0.2], sunColor: [1, 0.92, 0.72], rays: 0.4, haze: 0.36, ambient: [1.01, 1.01, 0.95],
    sky: [[0, 0.02], [0.07, 0.04], [0.15, 0.1], [0.22, 0.15], [0.33, 0.1], [0.45, 0.16], [0.55, 0.18], [0.68, 0.1], [0.8, 0.08], [0.92, 0.1], [1, 0.08]],
    water: [[[0.35, 0.44], [0.55, 0.49], [0.62, 0.54], [0.72, 0.6], [0.72, 0.67], [0.68, 0.73], [0.56, 0.73], [0.6, 0.62], [0.52, 0.55], [0.4, 0.485]]],
  },
  nightwadi: {
    dir: 1, sun: [0.675, 0.13], sunColor: [0.62, 0.78, 1], rays: 0.42, haze: 0.62, ambient: [0.74, 0.82, 1.04], night: true, moon: 0.034,
    sky: [[0, -0.1], [0.2, 0], [0.2, 0.1], [0.28, 0.16], [0.35, 0.22], [0.4, 0.29], [0.41, 0.44], [0.47, 0.36], [0.55, 0.44], [0.65, 0.43], [0.72, 0.38], [0.75, 0.28], [0.84, 0.26], [0.87, 0.14], [1, 0.12]],
    shade: { lean: 0.5, reach: 0.34, a: 0.42, tint: [4, 6, 24] },
  },
  walaja: {
    dir: 1, sun: [0.55, 0.1], sunColor: [1, 0.84, 0.56], rays: 0.55, haze: 0.42, ambient: [1.04, 0.98, 0.91],
    sky: [[0, 0.47], [0.1, 0.49], [0.17, 0.55], [0.25, 0.55], [0.7, 0.55], [0.8, 0.56], [0.9, 0.51], [1, 0.49]],
    shade: { lean: 0.6, reach: 0.31, a: 0.3 },
  },
  samawa: {
    dir: -1, sun: [0.3, -0.18], sunColor: [1, 0.86, 0.58], rays: 0.5, haze: 0.5, ambient: [1.05, 0.98, 0.89],
    sky: [[0, 0.24], [0.08, 0.23], [0.18, 0.26], [0.3, 0.29], [0.6, 0.31], [1, 0.35]],
    shade: { lean: 0.5, reach: 0.28, a: 0.32 },
  },
  jerusalem: {
    dir: -1, sun: [0.195, 0.27], sunColor: [1, 0.8, 0.56], rays: 0.62, haze: 0.62, ambient: [1.04, 0.98, 0.93],
    sky: [[0, 0.14], [0.08, 0.18], [0.15, 0.26], [0.3, 0.26], [0.42, 0.24], [0.52, 0.28], [0.6, 0.25], [0.7, 0.2], [0.78, 0.25], [0.9, 0.22], [1, 0.25]],
    shade: { lean: 0.7, reach: 0.34, a: 0.28 },
  },
  isfahan: {
    dir: 1, sun: [0.6, -0.22], sunColor: [1, 0.92, 0.7], rays: 0.38, haze: 0.3, ambient: [1.03, 1, 0.94],
    sky: [[0, 0.15], [0.06, 0.18], [0.13, 0.17], [0.2, 0.18], [0.3, 0.27], [0.45, 0.34], [0.6, 0.34], [0.75, 0.31], [0.85, 0.33], [1, 0.32]],
    water: [[[0.24, 0.46], [0.35, 0.44], [0.42, 0.5], [0.56, 0.52], [0.62, 0.57], [0.75, 0.6], [1, 0.655], [1, 0.7], [0.75, 0.67], [0.6, 0.61], [0.45, 0.575], [0.3, 0.51]]],
  },
  alexandria: {
    dir: 1, sun: [0.62, 0.28], sunColor: [1, 0.94, 0.78], rays: 0.36, haze: 0.3, ambient: [1.02, 1.01, 0.97],
    sky: [[0, 0.32], [0.1, 0.26], [0.16, 0.29], [0.25, 0.33], [0.4, 0.36], [0.5, 0.41], [0.57, 0.43], [0.7, 0.43], [0.76, 0.4], [0.785, 0.2], [0.805, 0.03], [0.83, 0.03], [0.85, 0.2], [0.87, 0.4], [1, 0.44]],
    water: [[[0, 0.57], [0.1, 0.54], [0.3, 0.5], [0.6, 0.455], [0.72, 0.5], [0.72, 0.565], [1, 0.605], [1, 0.755], [0, 0.755]], [[0.9, 0.465], [1, 0.465], [1, 0.5], [0.92, 0.5]]],
  },
  carthage: {
    dir: 1, sun: [0.7, -0.24], sunColor: [1, 0.92, 0.7], rays: 0.36, haze: 0.26, ambient: [1.04, 1, 0.93],
    sky: [[0, 0.3], [0.05, 0.28], [0.1, 0.26], [0.17, 0.27], [0.25, 0.34], [0.35, 0.38], [0.5, 0.38], [0.75, 0.42], [1, 0.45]],
    water: [[[0.62, 0.55], [0.72, 0.485], [0.85, 0.465], [1, 0.46], [1, 0.74], [0.86, 0.72], [0.78, 0.66], [0.66, 0.61]]],
  },
  khorasan: {
    dir: 1, sun: [0.58, -0.22], sunColor: [1, 0.93, 0.72], rays: 0.36, haze: 0.34, ambient: [1.03, 1, 0.94],
    sky: [[0, 0.33], [0.08, 0.34], [0.2, 0.37], [0.4, 0.36], [0.55, 0.33], [0.7, 0.32], [0.85, 0.3], [1, 0.32]],
  },
};

// A map's scenery with the everyday values filled in. A map this file has not met yet still gets a
// sensible sun and a skyline above its horizon.
const filled = new Map();
export function sceneryOf(map) {
  const id = map?.id ?? 'sunscar';
  let s = filled.get(id);
  if (!s) {
    s = { ...DAY, dir: 1, sun: [0.6, -0.2], sunColor: [1, 0.9, 0.7], sky: [[0, 0.2], [1, 0.2]], ...SCENERY[id] };
    s.shade = { tint: [26, 14, 20], ...DAY.shade, ...SCENERY[id]?.shade };
    filled.set(id, s);
  }
  return s;
}

// The height of the skyline at x.
export function skylineAt(sky, x) {
  if (x <= sky[0][0]) return sky[0][1];
  for (let i = 1; i < sky.length; i++) {
    const [x1, y1] = sky[i];
    if (x > x1) continue;
    const [x0, y0] = sky[i - 1];
    return y0 + (y1 - y0) * ((x - x0) / (x1 - x0 || 1));
  }
  return sky[sky.length - 1][1];
}

export function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const smooth = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a || 1)));
  return t * t * (3 - 2 * t);
};

// How much each spot of a painting may move, from its own colours: red = water, green = leaves,
// blue = sky. The outlines above say roughly where to look; the paint decides the fine edge, so a
// palm trunk standing in the river stays still while the river runs behind it.
export function buildMask(pixels, w, h, scenery, horizon = 0.75) {
  const out = new Uint8Array(w * h * 4);
  const wet = scenery.wet ?? [-0.34, -0.1];
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const i = (y * w + x) * 4;
      const r = pixels[i] / 255;
      const g = pixels[i + 1] / 255;
      const b = pixels[i + 2] / 255;
      const lum = r * 0.3 + g * 0.59 + b * 0.11;
      const line = skylineAt(scenery.sky, u);
      let sky = smooth(line + 0.004, line - 0.05, v);
      let leaf = 0;
      let water = 0;
      if (v < horizon) {
        // Leaves are green, or an olive dusk-green: more green than blue, and not pale.
        const leafy = scenery.greenSky && v < line + 0.02 ? 0 : 1;
        const green = leafy * smooth(0.015, 0.09, g - b) * smooth(-0.1, 0.02, g - r) * smooth(0.78, 0.55, lum);
        if (v > line - 0.12) leaf = green;
        // A trunk or a frond standing up into the sky is not sky.
        sky *= 1 - Math.min(1, green * 1.6);
        if (!scenery.night) sky *= smooth(0.12, 0.26, lum);
        for (const poly of scenery.water ?? []) {
          if (!inside(poly, u, v)) continue;
          water = smooth(0.16, 0.3, lum) * (1 - Math.min(1, green * 1.5)) * smooth(wet[0], wet[1], b - r);
          break;
        }
      }
      // The moon hangs still while the clouds pass.
      if (scenery.moon) {
        const du = u - scenery.sun[0];
        const dv = (v - scenery.sun[1]) * (h / w);
        sky *= smooth(scenery.moon, scenery.moon * 1.5, Math.hypot(du, dv));
      }
      out[i] = Math.round(water * 255);
      out[i + 1] = Math.round(leaf * 255);
      out[i + 2] = Math.round(sky * 255);
      out[i + 3] = 255;
    }
  }
  return soften(out, w, h);
}

// One small blur, so nothing moves against a hard edge.
function soften(data, w, h) {
  const out = new Uint8Array(data.length);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1) * w;
    const y1 = y * w;
    const y2 = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1);
      const x2 = Math.min(w - 1, x + 1);
      for (let c = 0; c < 4; c++) {
        out[(y1 + x) * 4 + c] = (
          data[(y0 + x0) * 4 + c] + 2 * data[(y0 + x) * 4 + c] + data[(y0 + x2) * 4 + c]
          + 2 * data[(y1 + x0) * 4 + c] + 4 * data[(y1 + x) * 4 + c] + 2 * data[(y1 + x2) * 4 + c]
          + data[(y2 + x0) * 4 + c] + 2 * data[(y2 + x) * 4 + c] + data[(y2 + x2) * 4 + c]) >> 4;
      }
    }
  }
  return out;
}
