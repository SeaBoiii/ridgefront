// The army's standard. One drawing serves the battlefield (the Hold banner), the Armoury's
// swatches and its preview, so the banner the player picks is exactly the one that flies.
import { INK } from './rig.mjs';

const TAU = Math.PI * 2;
const GOLD = '#f2c14e';
const BRASS = '#c9973f';

// Each cloth as an outline in (u, v): u runs from the pole (0) to the fly (1), v from the top
// edge (0) to the bottom (1). `w`/`h` are its size in world units, `emblem` where the device sits.
export const BANNER_SHAPES = {
  // A long tapering streamer.
  pennant: { w: 44, h: 26, outline: [[0, 0], [1, 0.4], [1, 0.6], [0, 1]], emblem: [0.3, 0.5, 15] },
  // A square flag with a deep notch cut into the fly.
  swallowtail: { w: 38, h: 26, outline: [[0, 0], [1, 0], [0.68, 0.5], [1, 1], [0, 1]], emblem: [0.36, 0.5, 17] },
  // A deeper banner edged in gold, with a fringe of tassels and a spear-point finial.
  royal: { w: 38, h: 30, outline: [[0, 0], [1, 0], [1, 1], [0, 1]], emblem: [0.5, 0.48, 19], fringe: true, spear: true },
  // The Black Standard (al-Uqab): a long war-pennon trimmed in brass and gold.
  black: { w: 46, h: 28, outline: [[0, 0], [0.92, 0.08], [1, 0.5], [0.92, 0.92], [0, 1]], emblem: [0.44, 0.5, 18], fringe: true, spear: true },
};

const shapeOf = (style) => BANNER_SHAPES[style] ?? BANNER_SHAPES.pennant;

// Trace the cloth, with every edge cut into short steps so the wave bends it.
function traceCloth(ctx, s, ox, top, dir, wave) {
  const pts = s.outline;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [u0, v0] = pts[i];
    const [u1, v1] = pts[(i + 1) % pts.length];
    const steps = Math.max(1, Math.ceil(Math.abs(u1 - u0) * 6));
    for (let j = i === 0 ? 0 : 1; j <= steps; j++) {
      const f = j / steps;
      const u = u0 + (u1 - u0) * f;
      const v = v0 + (v1 - v0) * f;
      const px = ox + dir * u * s.w;
      const py = top + v * s.h + wave(u);
      if (i === 0 && j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
}

// The standard planted at (x, y), the foot of its pole, flying toward `dir`.
//   col     team colours ({ accent, dark, light })
//   emblem  a loaded image of the army's device, or null for a gold lozenge
//   t       time in seconds, for the wave (0 holds it still)
export function drawStandard(ctx, { x, y, dir = 1, style = 'pennant', col, emblem = null, t = 0, calm = false }) {
  const s = shapeOf(style);
  const amp = calm ? 1.6 : 3;
  const wave = (u) => Math.sin(t * 4 - u * 3.2) * amp * u;
  const top = y - 76;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Pole.
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.lineTo(x, y - 78);
  ctx.stroke();
  // Cloth, shaded from the pole to the fly.
  traceCloth(ctx, s, x, top, dir, wave);
  const g = ctx.createLinearGradient(x, 0, x + dir * s.w, 0);
  g.addColorStop(0, col.dark);
  g.addColorStop(0.35, col.accent);
  g.addColorStop(1, col.accent);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = s.fringe ? 2.4 : 1.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  if (s.fringe) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
  }
  // The device: the army's emblem, or a gold lozenge.
  const [eu, ev, es] = s.emblem;
  const ex = x + dir * eu * s.w;
  const ey = top + ev * s.h + wave(eu);
  if (emblem) {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(dir, 1);
    ctx.drawImage(emblem, -es / 2, -es / 2, es, es);
    ctx.restore();
  } else {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(ex, ey - 7);
    ctx.lineTo(ex + 5, ey);
    ctx.lineTo(ex, ey + 7);
    ctx.lineTo(ex - 5, ey);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = col.dark;
    ctx.fillRect(ex - 1.6, ey - 1.6, 3.2, 3.2);
  }
  // A fringe of gold tassels along the bottom edge.
  if (s.fringe) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = 1; k <= 6; k++) {
      const u = k / 6.5;
      const tx = x + dir * u * s.w;
      const ty = top + s.h + wave(u) + 1;
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx, ty + 4);
    }
    ctx.stroke();
  }
  // Finial: a brass ball, or a gilded spear point on the royal standard.
  ctx.fillStyle = s.spear ? GOLD : BRASS;
  ctx.beginPath();
  if (s.spear) {
    ctx.moveTo(x, y - 90);
    ctx.lineTo(x + 3.5, y - 80);
    ctx.lineTo(x, y - 77);
    ctx.lineTo(x - 3.5, y - 80);
    ctx.closePath();
  } else ctx.arc(x, y - 80, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// The two banners hanging on the player's citadel, as outlines in the citadel's own picture
// (pixels of the 720-high painting). The painting's banners are swallowtails reaching 575 at
// their tips; every style here covers that cloth entirely, so none of the painting shows through.
export function citadelBannerPath(ctx, style, bx, bw, top, k) {
  const foot = top + (575 - 368) * k; // the painted tails' tips
  ctx.beginPath();
  ctx.moveTo(bx, top);
  ctx.lineTo(bx + bw, top);
  if (style === 'swallowtail') {
    ctx.lineTo(bx + bw, foot + 2 * k);
    ctx.lineTo(bx + bw / 2, foot - 36 * k);
    ctx.lineTo(bx, foot + 2 * k);
  } else if (style === 'royal') {
    ctx.lineTo(bx + bw, foot + 2 * k);
    ctx.lineTo(bx, foot + 2 * k);
  } else {
    ctx.lineTo(bx + bw, foot + 2 * k);
    ctx.lineTo(bx + bw / 2, foot + 26 * k);
    ctx.lineTo(bx, foot + 2 * k);
  }
  ctx.closePath();
  return foot + 2 * k;
}
