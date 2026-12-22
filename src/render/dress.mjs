// The army's wardrobe. The soldiers are still faceless ink figures (faces, necks and hands stay
// dark), but over the skeleton they wear what their trade and people wore: tunics that swing with
// the legs, sleeves, trousers and boots, quilting, scale and robes. Everything is painted in flat
// tones like the backdrops: a base, a shaded side away from the light, a few folds, a lit edge,
// and an ink outline. Colours are worked out once per kind of soldier and kept.
//
// J is the solved skeleton (see rig.mjs): hip, kN/fN and kF/fF (near and far knee and foot), neck,
// head, sh, eN/hN and eF/hF (elbows and hands), lean. Facing right, y down.
export const OUTLINE = '#15120f';
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

// Set by drawUnit for each soldier. dir: which side the light comes from (1 = the front). fine:
// near enough for folds and stitches to be seen (a phone's small field leaves them out).
export const light = { ink: OUTLINE, far: '#302a24', dir: 1, fine: true };

// ---------------------------------------------------------------- colour
const cache = new Map();
const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
export function blend(a, b, t) {
  const key = a + b + t;
  let v = cache.get(key);
  if (!v) {
    const [p, q] = [rgb(a), rgb(b)];
    cache.set(key, (v = hex(p.map((x, i) => x + (q[i] - x) * t))));
  }
  return v;
}
export const shade = (c, k = 0.36) => blend(c, '#17100c', k);
export const lit = (c, k = 0.24) => blend(c, '#fff3d6', k);

// ---------------------------------------------------------------- strokes
export function stroke(ctx, pts, width, color) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}
function seg(ctx, ax, ay, bx, by, width, color) {
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}
export function blob(ctx, x, y, r, color, edge = 0) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  if (edge) {
    ctx.lineWidth = edge;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  }
}

// A clothed limb: wider above the joint than below it, outlined, shaded on the side away from the
// light. (a, b, c: shoulder, elbow, wrist, or hip, knee, ankle.)
function limb(ctx, a, b, c, wa, wc, color, far) {
  const base = far ? shade(color, 0.42) : color;
  seg(ctx, a.x, a.y, b.x, b.y, wa + 1.7, OUTLINE);
  seg(ctx, b.x, b.y, c.x, c.y, wc + 1.7, OUTLINE);
  seg(ctx, a.x, a.y, b.x, b.y, wa, base);
  seg(ctx, b.x, b.y, c.x, c.y, wc, base);
  if (far || !light.fine) return;
  const o = -light.dir * 0.27;
  ctx.beginPath();
  ctx.moveTo(a.x + wa * o, a.y + 0.5);
  ctx.lineTo(b.x + wa * o, b.y);
  ctx.lineTo(c.x + wc * o, c.y);
  ctx.lineWidth = wc * 0.42;
  ctx.strokeStyle = shade(color, 0.3);
  ctx.stroke();
}

const at = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

// A leg: trousers, wound puttees or a bare ink shin, and a boot or sandal with a toe.
function leg(ctx, J, near, kit) {
  const k = near ? J.kN : J.kF;
  const f = near ? J.fN : J.fF;
  const hip = { x: J.hip.x + (near ? 0.7 : -0.7), y: J.hip.y };
  if (kit.trousers) limb(ctx, hip, k, f, 4.4, 3.1, kit.trousers, !near);
  else {
    const ink = near ? light.ink : light.far;
    seg(ctx, hip.x, hip.y, k.x, k.y, 4, ink);
    seg(ctx, k.x, k.y, f.x, f.y, 3.1, ink);
  }
  // The foot follows the shin: flat when planted, toe dropping as the heel lifts.
  const a = Math.atan2(f.x - k.x, f.y - k.y);
  const tx = Math.cos(a * 0.55);
  const ty = -Math.sin(a * 0.55);
  const toe = { x: f.x + tx * 3.7, y: f.y + ty * 3.7 };
  if (kit.boots) {
    const boot = near ? kit.boots : shade(kit.boots, 0.4);
    const top = at(k, f, kit.bootTop ?? 0.42);
    seg(ctx, top.x, top.y, f.x, f.y, 4.5, OUTLINE);
    seg(ctx, f.x - tx * 0.6, f.y - ty * 0.6, toe.x, toe.y, 3.9, OUTLINE);
    seg(ctx, top.x, top.y, f.x, f.y, 3, boot);
    seg(ctx, f.x - tx * 0.6, f.y - ty * 0.6, toe.x, toe.y, 2.4, boot);
    if (near && light.fine) {
      // The cuff, and light along the shin.
      const nx = Math.cos(a) * 2.2;
      const ny = -Math.sin(a) * 2.2;
      seg(ctx, top.x - nx, top.y - ny, top.x + nx, top.y + ny, 1.2, lit(kit.boots, 0.3));
    }
  } else {
    seg(ctx, f.x - tx * 0.6, f.y - ty * 0.6, toe.x, toe.y, 2.6, near ? light.ink : light.far);
    if (near) seg(ctx, f.x - tx * 1.4, f.y + 1.3, toe.x, toe.y + 1.2, 1, '#8a5a33');
  }
  if (kit.wraps && near && light.fine) {
    for (let i = 0; i < 3; i++) {
      const p = at(k, f, 0.22 + i * 0.2);
      seg(ctx, p.x - 2, p.y - 0.7, p.x + 2, p.y + 0.7, 0.8, shade(kit.wraps, 0.25));
    }
  }
}

// An arm: a sleeve to the wrist or the elbow, a bracer, and a dark hand.
export function arm(ctx, J, near, kit) {
  const e = near ? J.eN : J.eF;
  const h = near ? J.hN : J.hF;
  const ink = near ? light.ink : light.far;
  const sh = { x: J.sh.x + (near ? 0.4 : -0.4), y: J.sh.y + 1 };
  const wrist = at(e, h, 0.86);
  if (kit.sleeve === 'short' || !kit.sleeves) {
    seg(ctx, e.x, e.y, h.x, h.y, 3.2, ink);
    if (!kit.sleeves) seg(ctx, sh.x, sh.y, e.x, e.y, 3.5, ink);
    else {
      const m = at(sh, e, 0.72);
      limb(ctx, sh, at(sh, e, 0.5), m, 4.6, 5, kit.sleeves, !near);
      seg(ctx, m.x, m.y, e.x, e.y, 3.3, ink);
    }
  } else limb(ctx, sh, e, wrist, 4.4, kit.wide ? 4.6 : 3.5, kit.sleeves, !near);
  if (kit.bracers) {
    const p = at(e, h, 0.45);
    seg(ctx, p.x, p.y, wrist.x, wrist.y, 4.6, OUTLINE);
    seg(ctx, p.x, p.y, wrist.x, wrist.y, 3.2, near ? kit.bracers : shade(kit.bracers, 0.4));
  }
  blob(ctx, h.x, h.y, 2.05, ink);
}

// The tunic, from the shoulders to a hem that rides on the thighs, so it opens with the stride.
function tunic(ctx, J, kit, seated) {
  const a = J.lean;
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  const nx = -uy;
  const ny = ux;
  const pt = (up, side) => ({ x: J.hip.x + ux * up + nx * side, y: J.hip.y + uy * up + ny * side });
  const L = seated ? 3 : kit.skirt;
  const t = L / 12.5;
  const fx = Math.max(J.kN.x, J.kF.x) - J.hip.x;
  const bx = Math.min(J.kN.x, J.kF.x) - J.hip.x;
  const flare = kit.flare ?? 2.3;
  const kneeY = Math.max(J.kN.y, J.kF.y) - J.hip.y;
  const hemY = J.hip.y + Math.max(L * 0.72, Math.min(L, (kneeY / 12.5) * L + 1));
  const F = { x: J.hip.x + Math.max(3.9, fx * t + flare), y: hemY - Math.max(0, fx * t) * 0.12 };
  const B = { x: J.hip.x + Math.min(-3.9, bx * t - flare), y: hemY };
  const sF = pt(16.6, 3.5);
  const sB = pt(16.6, -3.7);
  const cF = pt(11, 4.4);
  const cB = pt(11, -4.1);
  const wF = pt(1.6, 3.3);
  const wB = pt(1.6, -3.4);
  const col = kit.tunic;
  ctx.beginPath();
  ctx.moveTo(pt(17.8, 1.2).x, pt(17.8, 1.2).y);
  ctx.quadraticCurveTo(sF.x, sF.y, cF.x, cF.y);
  ctx.quadraticCurveTo(wF.x + nx * 0.4, wF.y + ny * 0.4, wF.x, wF.y);
  ctx.quadraticCurveTo(lerp(wF.x, F.x, 0.35), lerp(wF.y, F.y, 0.6), F.x, F.y);
  if (kit.ragged) {
    for (let i = 1; i <= 5; i++) ctx.lineTo(lerp(F.x, B.x, i / 6), hemY + (i % 2 ? -2 : 1.4));
    ctx.lineTo(B.x, B.y);
  } else ctx.quadraticCurveTo((F.x + B.x) / 2, hemY + 1.7, B.x, B.y);
  ctx.quadraticCurveTo(lerp(wB.x, B.x, 0.3), lerp(wB.y, B.y, 0.6), wB.x, wB.y);
  ctx.quadraticCurveTo(cB.x, cB.y, sB.x, sB.y);
  ctx.quadraticCurveTo(pt(18.2, -1.6).x, pt(18.2, -1.6).y, pt(17.8, 1.2).x, pt(17.8, 1.2).y);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  // The side away from the light: half the coat again, down its own edge. (No clipping: it is the
  // dearest thing a canvas does, and there are sixty of these men.)
  const d = light.dir;
  const [oS, oC, oW, oH] = d > 0 ? [sB, cB, wB, B] : [sF, cF, wF, F];
  const top = pt(17.9, 0);
  const hx = lerp(B.x, F.x, d > 0 ? 0.42 : 0.58);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.quadraticCurveTo(pt(9, -d * 1.6).x, pt(9, -d * 1.6).y, pt(2, -d * 0.6).x, pt(2, -d * 0.6).y);
  ctx.lineTo(hx, hemY + (kit.ragged ? -1 : 0.7));
  ctx.lineTo(oH.x, oH.y);
  ctx.quadraticCurveTo(lerp(oW.x, oH.x, 0.32), lerp(oW.y, oH.y, 0.6), oW.x, oW.y);
  ctx.quadraticCurveTo(oC.x, oC.y, oS.x, oS.y);
  ctx.closePath();
  ctx.fillStyle = shade(col, 0.32);
  ctx.fill();
  pattern(ctx, kit, pt, { F, B, hemY, wF, wB }, col);
  // Hem band, then the ink line round it all.
  if (kit.trim && !kit.ragged) {
    ctx.beginPath();
    ctx.moveTo(F.x - 0.6, F.y - 1.5);
    ctx.quadraticCurveTo((F.x + B.x) / 2, hemY + 0.2, B.x + 0.6, B.y - 1.5);
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = kit.trim;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(pt(17.8, 1.2).x, pt(17.8, 1.2).y);
  ctx.quadraticCurveTo(sF.x, sF.y, cF.x, cF.y);
  ctx.quadraticCurveTo(wF.x + nx * 0.4, wF.y + ny * 0.4, wF.x, wF.y);
  ctx.quadraticCurveTo(lerp(wF.x, F.x, 0.35), lerp(wF.y, F.y, 0.6), F.x, F.y);
  if (kit.ragged) {
    for (let i = 1; i <= 5; i++) ctx.lineTo(lerp(F.x, B.x, i / 6), hemY + (i % 2 ? -2 : 1.4));
    ctx.lineTo(B.x, B.y);
  } else ctx.quadraticCurveTo((F.x + B.x) / 2, hemY + 1.7, B.x, B.y);
  ctx.quadraticCurveTo(lerp(wB.x, B.x, 0.3), lerp(wB.y, B.y, 0.6), wB.x, wB.y);
  ctx.quadraticCurveTo(cB.x, cB.y, sB.x, sB.y);
  ctx.quadraticCurveTo(pt(18.2, -1.6).x, pt(18.2, -1.6).y, pt(17.8, 1.2).x, pt(17.8, 1.2).y);
  ctx.closePath();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // Light down the front (or back) edge.
  if (light.fine) {
    const p0 = pt(15.5, d * 2.6);
    const p1 = pt(9, d * 3.2);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(pt(12, d * 3.6).x, pt(12, d * 3.6).y, p1.x, p1.y);
    ctx.lineTo(pt(3, d * 2.2).x, pt(3, d * 2.2).y);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = lit(col, 0.42);
    ctx.stroke();
  }
}

// What is on the cloth: folds, a Roman's stripes, quilting, scales, a kaftan's facing.
function pattern(ctx, kit, pt, g, col) {
  if (!light.fine) return;
  const { F, B, hemY, wF, wB } = g;
  const dark = shade(col, 0.5);
  const line = (list, w, c) => stroke(ctx, list, w, c);
  if (kit.pattern === 'quilt') {
    ctx.beginPath();
    for (const s of [-2.6, 0, 2.6]) {
      const p = pt(17, s * 0.8);
      const q = pt(1, s);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.lineTo(lerp(B.x, F.x, 0.5 + s / 9), hemY);
    }
    for (const up of [13.5, 9.5, 5.5]) {
      ctx.moveTo(pt(up, -3.5).x, pt(up, -3.5).y);
      ctx.lineTo(pt(up - 0.6, 3.6).x, pt(up - 0.6, 3.6).y);
    }
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = shade(col, 0.45);
    ctx.stroke();
    return;
  }
  if (kit.pattern === 'scale') {
    ctx.beginPath();
    for (let up = 16, row = 0; up > 1; up -= 2.5, row++) {
      for (let s = -3; s <= 2; s += 2.4) {
        const p = pt(up, s + (row % 2) * 1.2);
        ctx.moveTo(p.x + 1.2, p.y);
        ctx.arc(p.x, p.y, 1.2, 0, Math.PI);
      }
    }
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = lit(col, 0.5);
    ctx.stroke();
  }
  if (kit.pattern === 'clavi') {
    // Two woven stripes from the shoulders to the hem.
    for (const s of [-1.9, 1.9]) line([pt(17, s * 0.9), pt(1.5, s * 0.8), { x: lerp(B.x, F.x, 0.5 + s / 8), y: hemY + 1 }], 1.5, kit.stripe);
  }
  if (kit.pattern === 'kaftan') {
    // A coat crossed over at the front, faced in a second colour.
    line([pt(17.5, 0.2), pt(9, 2.6), pt(1.5, 2.2), { x: lerp(B.x, F.x, 0.74), y: hemY + 2 }], 2.2, kit.stripe);
    line([pt(17.5, 0.2), pt(9, 2.6), pt(1.5, 2.2), { x: lerp(B.x, F.x, 0.74), y: hemY + 2 }], 0.6, dark);
  }
  if (kit.pattern === 'wrap') {
    for (const k of [0.25, 0.5, 0.75]) line([pt(1, lerp(-3, 3, k)), { x: lerp(B.x, F.x, k + 0.08), y: hemY + 1 }], 0.7, dark);
    line([pt(17, -3.6), pt(9, 0.5), pt(1.5, 3.4)], 2.6, kit.stripe ?? lit(col, 0.2));
  }
  // Folds from the belt.
  ctx.beginPath();
  for (const k of [0.3, 0.62]) {
    ctx.moveTo(lerp(wB.x, wF.x, k), lerp(wB.y, wF.y, k) + 1.5);
    ctx.quadraticCurveTo(lerp(B.x, F.x, k), hemY - 5, lerp(B.x, F.x, k - 0.04), hemY - 1.4);
  }
  // And one across the chest, from the arm.
  ctx.moveTo(pt(12, -3).x, pt(12, -3).y);
  ctx.quadraticCurveTo(pt(9.5, 0).x, pt(9.5, 0).y, pt(8.5, 2.8).x, pt(8.5, 2.8).y);
  ctx.lineWidth = 0.75;
  ctx.strokeStyle = dark;
  ctx.stroke();
}

// The whole figure but the near arm, which goes on last, over whatever he carries.
export function figure(ctx, J, kit, o = {}) {
  if (!o.hideFarArm) arm(ctx, J, false, kit);
  leg(ctx, J, false, kit);
  if (!o.seated) leg(ctx, J, true, kit);
  if (kit.tunic) tunic(ctx, J, kit, o.seated);
  else {
    // Bare-chested: ink shoulders, tapering to the belt.
    seg(ctx, J.hip.x, J.hip.y, J.neck.x, J.neck.y + 1, 5.4, light.ink);
    seg(ctx, J.sh.x - 1.8, J.sh.y + 1.6, J.sh.x + 1.8, J.sh.y + 1.6, 6, light.ink);
  }
  if (o.seated) leg(ctx, J, true, kit);
  headAndNeck(ctx, J, kit, o.headScale ?? 1);
}

export function headAndNeck(ctx, J, kit, scale = 1) {
  const r = 6.3 * scale;
  seg(ctx, J.neck.x, J.neck.y + 0.5, lerp(J.neck.x, J.head.x, 0.8), lerp(J.neck.y, J.head.y, 0.8), 3.9, light.ink);
  blob(ctx, J.head.x, J.head.y, r, light.ink);
  if (kit.collar) {
    // A scarf or collar closes the gap between coat and helmet.
    const a = J.lean;
    ctx.save();
    ctx.translate(J.neck.x + Math.sin(a) * 0.8, J.neck.y - Math.cos(a) * 0.8 + 0.6);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.7, 1.9, 0, 0, TAU);
    ctx.fillStyle = kit.collar;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    if (light.fine) seg(ctx, -2.6, 0.5, 2.2, 0.7, 0.6, shade(kit.collar, 0.4));
    ctx.restore();
  }
  // Light on the crown and cheek.
  if (light.rim) {
    const d = light.dir;
    const a0 = d > 0 ? -Math.PI * 0.62 : -Math.PI * 0.95;
    ctx.beginPath();
    ctx.arc(J.head.x, J.head.y, r - 0.4, a0, a0 + Math.PI * 0.6);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = light.rim;
    ctx.stroke();
  }
}

// A belt of cloth: wound twice, knotted at the hip, its two ends hanging and swinging.
export function belt(ctx, J, color, swing = 0) {
  const a = J.lean;
  ctx.save();
  ctx.translate(J.hip.x + Math.sin(a) * 1.8, J.hip.y - Math.cos(a) * 1.8);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(-2.6, 0.8);
  ctx.quadraticCurveTo(-4.6 - swing, 4, -5.2 - swing * 1.6, 8.2);
  ctx.lineTo(-2.9 - swing * 1.4, 8.8);
  ctx.quadraticCurveTo(-2.2 - swing * 0.6, 4, -1.2, 1);
  ctx.closePath();
  ctx.fillStyle = shade(color, 0.18);
  ctx.fill();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-4.3, -2, 8.6, 3.9, 1.3) : ctx.rect(-4.3, -2, 8.6, 3.9);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  if (light.fine) {
    seg(ctx, -3.6, 0.5, 3.8, -0.1, 0.65, shade(color, 0.42));
    seg(ctx, -3.4, -1, 3.6, -1.4, 0.6, lit(color, 0.45));
    blob(ctx, -2.3, 0.2, 1.35, lit(color, 0.12), 0.7);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- who wears what
const kits = new Map();
const LINEN = '#d9c9a2';
const UNDYED = '#b99f74';
const BROWN = '#5a4632';
const BOOT = '#6d4526';
const CHAR = '#3a322c';

export function kitFor(type, col) {
  const key = `${type}|${col.faction}|${col.accent}|${col.cloth ?? ''}`;
  let k = kits.get(key);
  if (!k) kits.set(key, (k = makeKit(type, col)));
  return k;
}

function makeKit(type, col) {
  const team = blend(col.accent, col.dark, 0.42); // the side's cloth: its colour, a tone down from its badges
  const deep = blend(col.accent, col.dark, 0.72);
  const gold = '#e0b04a';
  const f = col.faction;
  const roman = f === 'byzantine' || f === 'carthage';
  // Dress by people; then the trade changes what it must.
  let base;
  if (roman) base = { tunic: '#e9dcc0', pattern: 'clavi', stripe: team, trim: team, sleeves: '#e9dcc0', trousers: '#7a6a56', boots: '#5a3a22', bootTop: 0.3, collar: team, skirt: 11 };
  else if (f === 'persian') base = { tunic: team, pattern: 'kaftan', stripe: gold, trim: gold, sleeves: deep, trousers: '#c9b48c', wraps: '#c9b48c', boots: '#3b2a20', collar: deep, skirt: 13, flare: 3 };
  else if (f === 'khorasan') base = { tunic: team, pattern: 'kaftan', stripe: '#e9d9ae', trim: '#e9d9ae', sleeves: team, trousers: '#8a4a32', boots: '#33241a', bootTop: 0.2, collar: '#e9d9ae', skirt: 13, flare: 3 };
  else if (f === 'nubian') base = { tunic: '#efe6d2', pattern: 'wrap', stripe: team, trim: team, sleeves: null, trousers: null, boots: null, collar: gold, skirt: 12, flare: 2.8 };
  else if (f === 'ember') base = { tunic: blend(col.dark, '#4a3a30', 0.45), stripe: team, trim: null, sleeves: CHAR, trousers: '#4b3b30', boots: null, wraps: '#6b5744', collar: blend(col.accent, col.dark, 0.6), skirt: 12, flare: 2.8, ragged: true };
  else base = { tunic: team, stripe: LINEN, trim: LINEN, sleeves: LINEN, trousers: '#cdb98d', wraps: '#cdb98d', boots: BOOT, collar: LINEN, skirt: 11 };
  const tribes = f === 'tribes' || !f;
  switch (type) {
    case 'miner':
      return { ...base, tunic: roman ? '#b59f7c' : f === 'nubian' ? '#d9ccb0' : UNDYED, pattern: null, trim: null, sleeves: UNDYED, sleeve: 'short', trousers: f === 'nubian' ? null : BROWN, boots: null, wraps: null, collar: deep, skirt: 9, ragged: f === 'ember' };
    case 'archer':
      return { ...base, ...(tribes ? { tunic: deep, trim: col.accent, sleeves: LINEN, wide: true, skirt: 13, flare: 2.6 } : {}), bracers: BOOT };
    case 'shield':
      if (roman) return { ...base, tunic: '#8c949c', pattern: 'scale', trim: team, sleeves: team, sleeve: 'short', skirt: 10 };
      if (f === 'nubian') return { ...base };
      return { ...base, pattern: 'quilt', tunic: f === 'ember' ? base.tunic : deep, trim: f === 'ember' ? null : col.accent, sleeves: f === 'ember' ? CHAR : team, bracers: BOOT, bootTop: 0.24, skirt: 11, ragged: f === 'ember' };
    case 'mubariz':
      return { ...base, tunic: '#efe7d4', pattern: null, trim: '#a3242a', sleeves: '#efe7d4', trousers: deep, boots: '#4a2c18', bootTop: 0.2, bracers: '#c9973f', collar: '#a3242a', skirt: 13, flare: 3 };
    case 'sapper':
      return { ...base, tunic: blend(UNDYED, '#8a6a42', 0.45), pattern: null, trim: null, sleeves: LINEN, trousers: BROWN, boots: '#4a3020', bootTop: 0.25, bracers: '#6c492b', skirt: 10 };
    case 'banner':
      return { ...base, tunic: team, trim: gold, sleeves: roman ? '#e9dcc0' : f === 'nubian' ? null : '#f0e6cf', skirt: 14, flare: 3.2, bracers: f === 'nubian' ? null : '#c9973f', collar: gold, ragged: false };
    case 'storm': // the outlaws' is a kahin: see jinn.mjs for his robe
      if (f === 'ember') return { ...base, tunic: '#241b30', pattern: null, trim: col.accent, sleeves: '#241b30', trousers: '#2b2430', wraps: null, boots: '#33261b', bootTop: 0.15, collar: '#43305a', skirt: 13, flare: 3, ragged: false };
      return { ...base, tunic: '#77684f', pattern: null, trim: '#4b3a28', sleeves: '#77684f', trousers: '#40352a', boots: '#33261b', bootTop: 0.15, collar: col.accent, skirt: 13, flare: 3, ragged: false, bracers: '#4b3322' };
    case 'crew':
      return { ...base, sleeve: 'short', skirt: 9, ragged: false };
    default: // swordsmen and riders
      return { ...base, bracers: f === 'ember' || f === 'nubian' ? null : BOOT };
  }
}

// ---------------------------------------------------------------- what is not a man
// The Ghul and the Ifrit: heavy muscle under one skin, drawn like the beasts are. `skin` is its
// colour, `bulk` how thick its limbs are (1 for a big man's).
function brawn(ctx, a, b, c, wa, wc, skin, far) {
  const base = far ? shade(skin, 0.42) : skin;
  const m = at(a, b, 0.45);
  seg(ctx, a.x, a.y, b.x, b.y, wa * 0.78 + 2, OUTLINE);
  seg(ctx, b.x, b.y, c.x, c.y, wc + 2, OUTLINE);
  blob(ctx, m.x, m.y, wa * 0.56 + 1, OUTLINE);
  seg(ctx, a.x, a.y, b.x, b.y, wa * 0.78, base);
  seg(ctx, b.x, b.y, c.x, c.y, wc, base);
  blob(ctx, m.x, m.y, wa * 0.56, base);
  if (far || !light.fine) return;
  const o = light.dir * 0.24;
  stroke(ctx, [{ x: a.x + wa * o, y: a.y + 1 }, { x: m.x + wa * o * 1.3, y: m.y }, { x: b.x + wa * o * 0.6, y: b.y - 0.6 }], wa * 0.17, lit(skin, 0.28));
  stroke(ctx, [{ x: m.x - wa * o * 1.3, y: m.y }, { x: b.x - wa * o, y: b.y }, { x: c.x - wc * o, y: c.y }], wa * 0.2, shade(skin, 0.34));
}

// o: chest (how much broader he is above the ribs), hoof (hooves for clawed feet), head (false
// when a head of its own is drawn after: see jinn.mjs).
export function brute(ctx, J, skin, bulk = 1, scale = 1, { chest = 1, hoof = false, head = true } = {}) {
  const foot = (k, f, near) => {
    const c = near ? shade(skin, 0.16) : shade(skin, 0.5);
    if (hoof) {
      ctx.beginPath();
      ctx.moveTo(f.x - 2.4, f.y - 4.4);
      ctx.lineTo(f.x + 2.6, f.y - 4.6);
      ctx.lineTo(f.x + 6, f.y + 1.8);
      ctx.lineTo(f.x - 3.4, f.y + 1.8);
      ctx.closePath();
      ctx.fillStyle = near ? '#3a3028' : '#241e19';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      seg(ctx, f.x + 1.4, f.y - 2, f.x + 2.6, f.y + 1.6, 0.9, OUTLINE);
      for (const x of [-1.7, 0, 1.8]) seg(ctx, f.x + x * 0.8, f.y - 6.4, f.x + x * 1.2 - 0.4, f.y - 3, 1.7, near ? shade(skin, 0.42) : shade(skin, 0.62));
      return;
    }
    seg(ctx, f.x - 1.4, f.y - 0.6, f.x + 5, f.y + 0.2, 5.2, OUTLINE);
    seg(ctx, f.x - 1.4, f.y - 0.6, f.x + 5, f.y + 0.2, 3.4, c);
    for (const i of [0, 1, 2]) seg(ctx, f.x + 4.6 + i * 0.7, f.y - 1 + i * 0.9, f.x + 7 + i * 0.5, f.y + 0.4 + i * 0.7, 1.1, '#e2d5b6');
  };
  brawn(ctx, J.sh, J.eF, J.hF, 6.6 * bulk, 4.4 * bulk, skin, true);
  blob(ctx, J.hF.x, J.hF.y, 3.1 * bulk, shade(skin, 0.5), 1);
  brawn(ctx, J.hip, J.kF, J.fF, 7 * bulk, 4.4 * bulk, skin, true);
  foot(J.kF, J.fF, false);
  brawn(ctx, J.hip, J.kN, J.fN, 7.4 * bulk, 4.6 * bulk, skin, false);
  foot(J.kN, J.fN, true);
  const a = J.lean;
  const [ux, uy] = [Math.sin(a), -Math.cos(a)];
  const pt = (up, s) => {
    const w = s * bulk * (up > 9 ? chest : 1);
    return { x: J.hip.x + ux * up - uy * w, y: J.hip.y + uy * up + ux * w };
  };
  const shape = () => {
    const p = [pt(18.5, 1.5), pt(17, 5.6), pt(11, 6.4), pt(4, 4.2), pt(-2, 4.6), pt(-2.4, -4.6), pt(4, -4.4), pt(11, -6.6), pt(17.4, -6), pt(19.6, -2)];
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    ctx.quadraticCurveTo(p[1].x, p[1].y, p[2].x, p[2].y);
    ctx.quadraticCurveTo(p[3].x, p[3].y, p[4].x, p[4].y);
    ctx.lineTo(p[5].x, p[5].y);
    ctx.quadraticCurveTo(p[6].x, p[6].y, p[7].x, p[7].y);
    ctx.quadraticCurveTo(p[8].x, p[8].y, p[9].x, p[9].y);
    ctx.closePath();
  };
  shape();
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const d = light.dir;
  ctx.beginPath();
  for (const [i, [up, s]] of [[20, -d * 0.5], [10, -d * 2], [-3, -d * 1], [-3, -d * 14], [20, -d * 14]].entries()) ctx[i ? 'lineTo' : 'moveTo'](pt(up, s).x, pt(up, s).y);
  ctx.closePath();
  ctx.fillStyle = shade(skin, 0.36);
  ctx.fill();
  if (light.fine) {
    // Chest, ribs and belly.
    ctx.beginPath();
    for (const [u0, s0, u1, s1, u2, s2] of [[12.6, -0.4, 10.8, 3, 12.6, 6], [8.6, 1.4, 7.6, 3.4, 8.2, 5.6], [6, 1.2, 5, 3, 5.6, 5], [3.4, 1, 2.6, 2.6, 3, 4.6]]) {
      ctx.moveTo(pt(u0, s0).x, pt(u0, s0).y);
      ctx.quadraticCurveTo(pt(u1, s1).x, pt(u1, s1).y, pt(u2, s2).x, pt(u2, s2).y);
    }
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = shade(skin, 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pt(16, d * 4).x, pt(16, d * 4).y);
    ctx.quadraticCurveTo(pt(14, d * 5.6).x, pt(14, d * 5.6).y, pt(11.6, d * 5).x, pt(11.6, d * 5).y);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = lit(skin, 0.32);
    ctx.stroke();
  }
  ctx.restore();
  shape();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  const r = 6.3 * scale;
  seg(ctx, J.neck.x, J.neck.y + 1, J.head.x, J.head.y, 7.6 * bulk, OUTLINE);
  seg(ctx, J.neck.x, J.neck.y + 1, J.head.x, J.head.y, 5.8 * bulk, skin);
  if (!head) return;
  blob(ctx, J.head.x, J.head.y, r + 0.4, skin, 1.4);
  ctx.beginPath();
  ctx.arc(J.head.x, J.head.y, r, d > 0 ? Math.PI * 0.42 : -Math.PI * 0.42, d > 0 ? Math.PI * 1.42 : Math.PI * 0.42);
  ctx.quadraticCurveTo(J.head.x - d * r * 0.4, J.head.y, J.head.x + Math.cos(Math.PI * 0.42) * r * d, J.head.y + Math.sin(Math.PI * 0.42) * r);
  ctx.fillStyle = shade(skin, 0.34);
  ctx.fill();
}
export function bruteArm(ctx, J, skin, bulk = 1) {
  brawn(ctx, { x: J.sh.x, y: J.sh.y + 1 }, J.eN, J.hN, 7 * bulk, 4.6 * bulk, skin, false);
  blob(ctx, J.hN.x, J.hN.y, 3.2 * bulk, shade(skin, 0.14), 1.1);
}

// ---------------------------------------------------------------- the fallen
// A body as it tumbles and comes to rest. P: its loose joints in the field; look: what he wore in
// life ({ kit, jinn, cap, facing }). The body is laid back upright in its own frame, dressed as
// ever, and put down where it lies.
export function fallen(ctx, P, look, s) {
  const ux = P.neck.x - P.hip.x;
  const uy = P.neck.y - P.hip.y;
  const a = Math.atan2(ux, -uy);
  const f = look.facing < 0 ? -1 : 1;
  const [c, n] = [Math.cos(a), Math.sin(a)];
  const J = { lean: 0 };
  for (const k in P) {
    const dx = P[k].x - P.hip.x;
    const dy = P[k].y - P.hip.y;
    J[k] = { x: ((dx * c + dy * n) / s) * f, y: (-dx * n + dy * c) / s };
  }
  J.sh = { x: J.neck.x, y: J.neck.y + 2 };
  light.ink = OUTLINE;
  light.far = '#302a24';
  light.rim = null;
  light.dir = f;
  ctx.save();
  ctx.translate(P.hip.x, P.hip.y);
  ctx.rotate(a);
  ctx.scale(f * s, s);
  if (look.jinn) {
    J.headA = Math.atan2(J.head.x - J.neck.x, J.neck.y - J.head.y);
    brute(ctx, J, look.jinn.skin, look.jinn.bulk, 1, { ...look.jinn.build, head: false });
    look.jinn.head(ctx, J, { dead: true });
    bruteArm(ctx, J, look.jinn.skin, look.jinn.bulk);
  } else {
    figure(ctx, J, look.kit);
    if (look.cap) {
      const t = Math.atan2(J.head.x - J.neck.x, J.neck.y - J.head.y);
      ctx.save();
      ctx.translate(J.head.x, J.head.y);
      ctx.rotate(t);
      ctx.beginPath();
      ctx.arc(0, -0.6, 6.7, Math.PI, TAU);
      ctx.quadraticCurveTo(0, 1.6, -6.7, -0.6);
      ctx.closePath();
      ctx.fillStyle = look.cap;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.restore();
    }
    arm(ctx, J, true, look.kit);
  }
  ctx.restore();
}

// A fallen horse or camel: over on its side, neck stretched along the sand, legs drawn up. tip runs
// 0 to 1 as it goes down.
export function fallenMount(ctx, kind, tip, coat, cloth) {
  const camel = kind === 'camel';
  const y = camel ? lerp(-44, -11, tip) : lerp(-30, -9, tip);
  const L = camel ? 38 : 25;
  const curl = 1 - tip * 0.42;
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [x, a, far] of [[-16, 0.55, true], [9, 0.7, true], [-12, 1.05, false], [13, 1.2, false]]) {
    const r = { x, y: y + 3 };
    const k = { x: x + Math.sin(a * tip) * L * 0.5 * curl + tip * 3, y: r.y + Math.cos(a * tip) * L * 0.5 * (1 - tip * 0.35) };
    const e = { x: k.x + Math.sin(a * tip * 0.2) * L * 0.4 + tip * 7, y: Math.min(-1, k.y + Math.cos(a * tip) * L * 0.5 * curl) };
    const col = far ? shade(coat, 0.42) : coat;
    stroke(ctx, [r, k, e], 5.8, OUTLINE);
    stroke(ctx, [r, k], 4.4, col);
    stroke(ctx, [k, e], 3.2, col);
    seg(ctx, e.x, e.y, e.x + 2.2, e.y, 3.4, camel ? shade(coat, 0.3) : '#2a211a');
  }
  // Tail, body, neck and head.
  ctx.beginPath();
  ctx.moveTo(-20, y - 2);
  ctx.quadraticCurveTo(-29, y + 1, -33 + tip * 2, lerp(y + 13, -1.5, tip));
  ctx.lineWidth = camel ? 3 : 5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  const head = camel ? { x: lerp(40, 45, tip), y: lerp(y - 24, -5, tip) } : { x: lerp(26, 35, tip), y: lerp(y - 18, -5, tip) };
  const neck = (w, c) => {
    ctx.beginPath();
    ctx.moveTo(13, y - 1);
    ctx.quadraticCurveTo(lerp(24, 27, tip), lerp(y - 4, y - 1, tip), head.x, head.y);
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke();
  };
  neck(camel ? 9.4 : 11.4, OUTLINE);
  const nose = { x: head.x + (camel ? 9 : 10), y: Math.min(-2.4, head.y + 3) };
  seg(ctx, head.x, head.y, nose.x, nose.y, 8.6, OUTLINE);
  ctx.beginPath();
  if (camel) {
    ctx.moveTo(-21, y);
    ctx.bezierCurveTo(-20, y - 10, -13, y - 8, -11, y - 10);
    ctx.bezierCurveTo(-7, y - 21, 5, y - 21, 9, y - 9);
    ctx.quadraticCurveTo(20, y - 8, 19, y);
    ctx.quadraticCurveTo(16, y + 9.6, 0, y + 9.6);
    ctx.quadraticCurveTo(-19, y + 9.6, -21, y);
  } else {
    ctx.moveTo(-22, y);
    ctx.bezierCurveTo(-21, y - 10, -9, y - 9, -2, y - 7);
    ctx.bezierCurveTo(8, y - 8, 19, y - 9, 19, y);
    ctx.bezierCurveTo(18, y + 9, 4, y + 8, -3, y + 8);
    ctx.bezierCurveTo(-14, y + 9, -21, y + 8, -22, y);
  }
  ctx.closePath();
  ctx.fillStyle = coat;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-1, y + 5.6, 17, 3.2, 0, 0, TAU);
  ctx.fillStyle = shade(coat, 0.34);
  ctx.fill();
  neck(camel ? 6.8 : 8.8, coat);
  seg(ctx, head.x, head.y, nose.x, nose.y, 6, coat);
  seg(ctx, head.x + 1.8, head.y - 0.8, head.x + 4, head.y - 0.4, 1, OUTLINE);
  if (!camel) stroke(ctx, [{ x: 15, y: y - 6 }, { x: lerp(20, 24, tip), y: lerp(y - 12, y - 5, tip) }, { x: head.x - 1.4, y: head.y - 4 }], 3.2, shade(coat, 0.72));
  else seg(ctx, head.x - 1.6, head.y - 3, head.x - 3, head.y - 6, 2.4, OUTLINE);
  // The saddle cloth, slipped.
  ctx.beginPath();
  if (camel) {
    ctx.moveTo(-11, y - 9);
    ctx.bezierCurveTo(-7, y - 21, 5, y - 21, 9, y - 8.6);
  } else {
    ctx.moveTo(-9, y - 8);
    ctx.lineTo(7, y - 7.6);
  }
  ctx.lineTo(camel ? 10 : 8, y + 5);
  ctx.lineTo(camel ? -10 : -8, y + 5.6);
  ctx.closePath();
  ctx.fillStyle = cloth;
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  seg(ctx, camel ? -9.4 : -7.4, y + 3.6, camel ? 9.4 : 7.4, y + 3.1, 1.3, '#e0b04a');
  ctx.restore();
}
