// The Persian war elephant and its crew: a mahout astride the neck with his goad, and an archer
// and a spearman in the fighting tower (Bahman rides in a gilded one, under a canopy).
//
// Facing right, y down, origin at the feet, like every rig. E is the pose from elephantRig (see
// rig.mjs), and `kit` carries what is borrowed from there: solve, footHelm, turban, weapon,
// roundShield. The men are ordinary soldiers from dress.mjs, a little smaller, for scale.
import { light, figure, arm, belt, kitFor, shade, lit, blend, stroke, blob, OUTLINE } from './dress.mjs';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const GOLD = '#e8b84a';
const BRONZE = '#b8873a';
const IVORY = '#efe4c8';
const WOOD = '#8a5c33';
const HIDE = '#7d736a';
const HIDE_FAR = '#4f4741';

const poly = (ctx, pts) => {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
};
const ink = (ctx, w = 1.5) => {
  ctx.lineWidth = w;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
};

// A pillar of a leg: heavy at the top, narrowing to the knee, spreading at the foot, with the
// knee coming forward as the foot lifts.
function leg(ctx, root, L, near, front) {
  const foot = { x: root.x + Math.sin(L.a) * 42, y: -L.lift };
  const knee = { x: lerp(root.x, foot.x, 0.55) + (front ? 1 : -1) * (L.lift * 0.75) + (front ? 0.6 : -1.2), y: lerp(root.y, foot.y, 0.53) };
  const hide = near ? HIDE : HIDE_FAR;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(root.x - (front ? 7 : 10), root.y - 6);
    ctx.quadraticCurveTo(root.x - 7.4, lerp(root.y, knee.y, 0.6), knee.x - 5.4, knee.y);
    ctx.quadraticCurveTo(foot.x - 5.6, lerp(knee.y, foot.y, 0.6), foot.x - 6.2, foot.y - 0.6);
    ctx.quadraticCurveTo(foot.x, foot.y + 1.2, foot.x + 7, foot.y - 0.6);
    ctx.quadraticCurveTo(foot.x + 5.2, lerp(knee.y, foot.y, 0.6), knee.x + 5.6, knee.y);
    ctx.quadraticCurveTo(root.x + 8, lerp(root.y, knee.y, 0.5), root.x + (front ? 8 : 7), root.y - 6);
  };
  // (Filled as a closed shape; the ink runs down its sides only, so shoulder and hip flow into it.)
  outline();
  ctx.fillStyle = hide;
  ctx.fill();
  if (near) {
    ctx.save();
    ctx.clip();
    // Shade down the side away from the light, and a dusty foot.
    const d = light.dir;
    ctx.fillStyle = shade(hide, 0.36);
    poly(ctx, [[root.x - d * 1, root.y - 8], [knee.x - d * 1.4, knee.y], [foot.x - d * 1, foot.y + 2], [foot.x - d * 14, foot.y + 2], [root.x - d * 16, root.y - 8]]);
    ctx.fill();
    ctx.fillStyle = 'rgba(214,178,122,0.3)';
    ctx.fillRect(foot.x - 9, foot.y - 6, 18, 7);
    if (light.fine) {
      ctx.beginPath();
      for (const o of [-2.6, 0, 2.6]) {
        ctx.moveTo(knee.x - 4.6, knee.y + o);
        ctx.quadraticCurveTo(knee.x, knee.y + o + 1.8, knee.x + 4.8, knee.y + o - 0.4);
      }
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = shade(hide, 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(root.x + d * 5.6, root.y + 6);
      ctx.quadraticCurveTo(knee.x + d * 4.6, lerp(root.y, knee.y, 0.7), knee.x + d * 3.8, knee.y - 1);
      ctx.moveTo(knee.x + d * 3.8, knee.y + 5);
      ctx.lineTo(foot.x + d * 4.2, foot.y - 9);
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = lit(hide, 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }
  outline();
  ink(ctx);
  // Toenails, and a bronze anklet hung with bells.
  ctx.fillStyle = near ? '#e2d3b4' : '#a3967d';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.6;
  for (const k of [0.6, 3.4, 5.8]) {
    ctx.beginPath();
    ctx.ellipse(foot.x + k, foot.y - 1.1, 1.35, 1.7, 0, Math.PI, TAU);
    ctx.fill();
    ctx.stroke();
  }
  const ay = lerp(knee.y, foot.y, 0.62);
  const ax = lerp(knee.x, foot.x, 0.62);
  stroke(ctx, [{ x: ax - 5.3, y: ay + 0.4 }, { x: ax + 5.5, y: ay - 0.2 }], 3.4, OUTLINE);
  stroke(ctx, [{ x: ax - 5.1, y: ay + 0.4 }, { x: ax + 5.3, y: ay - 0.2 }], 1.9, near ? GOLD : shade(BRONZE, 0.35));
  if (near && light.fine) for (const k of [-3, 0, 3]) blob(ctx, ax + k, ay + 2.6, 1.05, GOLD, 0.6);
}

// The trunk is a chain of short links: it hangs and sways, swings, or is thrown up and curled.
function trunkPoints(h, tr) {
  const pts = [{ x: h.x + 12.5, y: h.y + 5 }];
  const raise = Math.max(0, -tr - 0.25) * 1.26;
  let a = 0.26 + raise * 1.1 + (raise ? 0 : tr * 0.6);
  const n = 12;
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    a += raise ? 0.02 + raise * 0.14 * k : -0.075 + tr * 0.05 + (k > 0.6 ? 0.26 : 0);
    const p = pts[i - 1];
    pts.push({ x: p.x + Math.sin(a) * 4.35, y: p.y + Math.cos(a) * 4.35, a });
  }
  pts[0].a = pts[1].a;
  return pts;
}
function trunk(ctx, pts, armour) {
  const n = pts.length - 1;
  const w = (i) => lerp(6.6, 2.1, (i / n) ** 0.85);
  const side = (i, s) => [pts[i].x + Math.cos(pts[i].a) * w(i) * s, pts[i].y - Math.sin(pts[i].a) * w(i) * s];
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(...side(0, -1));
    for (let i = 1; i <= n; i++) ctx.lineTo(...side(i, -1));
    const t = pts[n];
    ctx.quadraticCurveTo(t.x + Math.sin(t.a) * 3.4, t.y + Math.cos(t.a) * 3.4, ...side(n, 1));
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(...side(i, 1));
    ctx.closePath();
  };
  outline();
  ctx.fillStyle = HIDE;
  ctx.fill();
  // The underside in shade; rings of wrinkles; light along the front.
  ctx.beginPath();
  ctx.moveTo(...side(0, -1));
  for (let i = 1; i <= n; i++) ctx.lineTo(...side(i, -1));
  for (let i = n; i >= 0; i--) ctx.lineTo(...side(i, -0.15));
  ctx.closePath();
  ctx.fillStyle = shade(HIDE, 0.34);
  ctx.fill();
  if (light.fine) {
    ctx.beginPath();
    for (let i = 1; i < n; i++) {
      const [ax, ay] = side(i, -0.9);
      const [bx, by] = side(i, 0.85);
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(pts[i].x + Math.sin(pts[i].a) * 1.6, pts[i].y + Math.cos(pts[i].a) * 1.6, bx, by);
    }
    ctx.lineWidth = 0.75;
    ctx.strokeStyle = shade(HIDE, 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(...side(4, 0.6));
    for (let i = 5; i < n; i++) ctx.lineTo(...side(i, 0.55));
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = lit(HIDE, 0.28);
    ctx.stroke();
  }
  outline();
  ink(ctx, 1.4);
  // Plates down the top of the trunk, each lapping the next.
  for (let i = 4; i >= 0; i--) {
    const q = [side(i, -0.55), side(i, 1.12), side(i + 1, 1.12), side(i + 1, -0.35)];
    ctx.beginPath();
    ctx.moveTo(...q[0]);
    ctx.lineTo(...q[1]);
    ctx.lineTo(...q[2]);
    ctx.quadraticCurveTo(pts[i + 1].x + Math.sin(pts[i].a) * 2.4, pts[i + 1].y + Math.cos(pts[i].a) * 2.4, ...q[3]);
    ctx.closePath();
    ctx.fillStyle = armour.plate;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    if (light.fine) stroke(ctx, [{ x: q[3][0], y: q[3][1] }, { x: q[2][0], y: q[2][1] }], 0.8, GOLD);
  }
}

function tusk(ctx, h, far) {
  const o = far ? 3 : 0;
  ctx.beginPath();
  ctx.moveTo(h.x + 8 + o, h.y + 10);
  ctx.bezierCurveTo(h.x + 15 + o, h.y + 24, h.x + 28 + o, h.y + 23, h.x + 36 + o, h.y + 9);
  ctx.bezierCurveTo(h.x + 28 + o, h.y + 17, h.x + 19 + o, h.y + 16, h.x + 13 + o, h.y + 8);
  ctx.closePath();
  ctx.fillStyle = far ? '#a89c82' : IVORY;
  ctx.fill();
  ink(ctx, 1.2);
  if (far) return;
  ctx.beginPath();
  ctx.moveTo(h.x + 11, h.y + 14.5);
  ctx.bezierCurveTo(h.x + 17, h.y + 21.5, h.x + 25, h.y + 20.6, h.x + 30, h.y + 15.6);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(120,92,52,0.45)';
  ctx.stroke();
  // A steel point and two bronze rings.
  ctx.beginPath();
  ctx.moveTo(h.x + 29.4, h.y + 17.6);
  ctx.quadraticCurveTo(h.x + 35, h.y + 13.4, h.x + 40.5, h.y + 3.4);
  ctx.quadraticCurveTo(h.x + 33.4, h.y + 9.6, h.x + 27.6, h.y + 14.6);
  ctx.closePath();
  ctx.fillStyle = '#d7dee3';
  ctx.fill();
  ink(ctx, 1);
  for (const [x, y] of [[27.6, 16.8], [18.4, 18.1]]) {
    stroke(ctx, [{ x: h.x + x - 1.6, y: h.y + y - 3 }, { x: h.x + x + 1.4, y: h.y + y + 3 }], 3, OUTLINE);
    stroke(ctx, [{ x: h.x + x - 1.5, y: h.y + y - 2.6 }, { x: h.x + x + 1.3, y: h.y + y + 2.6 }], 1.7, GOLD);
  }
}

// A Sasanian roundel: a beaded ring with a star, woven in gold thread.
function roundel(ctx, x, y, r, field) {
  blob(ctx, x, y, r, GOLD);
  blob(ctx, x, y, r * 0.78, field);
  if (light.fine) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      ctx.moveTo(x + Math.cos(a) * r * 0.89 + 0.5, y + Math.sin(a) * r * 0.89);
      ctx.arc(x + Math.cos(a) * r * 0.89, y + Math.sin(a) * r * 0.89, 0.5, 0, TAU);
    }
    ctx.fillStyle = '#fff2cd';
    ctx.fill();
  }
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU - Math.PI / 2;
    const q = r * (i % 2 ? 0.24 : 0.58);
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.closePath();
  ctx.fillStyle = GOLD;
  ctx.fill();
}

function blanket(ctx, y0, col, sway) {
  const cloth = blend(col.accent, col.dark, 0.3);
  const hem = (x, k = 0) => y0 + 12 + Math.sin((x + 40) * 0.42) * 1.1 + sway * Math.sin(x * 0.12) * 0.8 + k;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(-37, y0 - 19);
    ctx.quadraticCurveTo(-24, y0 - 32.6, -8, y0 - 32.6);
    ctx.quadraticCurveTo(8, y0 - 32.4, 19, y0 - 25);
    ctx.quadraticCurveTo(23, y0 - 6, 21, hem(21));
    for (let x = 17; x >= -39; x -= 4) ctx.lineTo(x, hem(x));
    ctx.quadraticCurveTo(-42.5, y0 - 4, -37, y0 - 19);
    ctx.closePath();
  };
  // Tassels first, so the hem sits over their knots.
  for (let i = 0; i < 13; i++) {
    const x = -36.5 + i * 4.7;
    const s = sway * 1.6 + Math.sin(i * 1.7) * 0.4;
    stroke(ctx, [{ x, y: hem(x) }, { x: x - s, y: hem(x, 6.4) }], 2.6, OUTLINE);
    stroke(ctx, [{ x, y: hem(x) }, { x: x - s, y: hem(x, 6) }], 1.4, GOLD);
    blob(ctx, x, hem(x, 1.6), 1.2, '#fff0c4');
  }
  outline();
  ctx.fillStyle = cloth;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Quilting, then the fall of the cloth into shade.
  if (light.fine) {
    ctx.beginPath();
    for (let x = -70; x < 50; x += 7) {
      ctx.moveTo(x, y0 - 36);
      ctx.lineTo(x + 34, y0 + 16);
      ctx.moveTo(x + 34, y0 - 36);
      ctx.lineTo(x, y0 + 16);
    }
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = shade(cloth, 0.3);
    ctx.stroke();
  }
  const fall = ctx.createLinearGradient(0, y0 - 32, 0, y0 + 14);
  fall.addColorStop(0, 'rgba(255,236,196,0.3)');
  fall.addColorStop(0.35, 'rgba(255,236,196,0)');
  fall.addColorStop(1, 'rgba(18,8,14,0.44)');
  ctx.fillStyle = fall;
  ctx.fillRect(-46, y0 - 36, 72, 56);
  // The border: a dark band between gold cords, set with lozenges.
  const band = (k0, k1, c) => {
    ctx.beginPath();
    ctx.moveTo(26, hem(26, k0));
    for (let x = 22; x >= -46; x -= 4) ctx.lineTo(x, hem(x, k0));
    for (let x = -46; x <= 26; x += 4) ctx.lineTo(x, hem(x, k1));
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
  };
  band(-8.4, 1, col.dark);
  band(-9.4, -8.1, GOLD);
  band(-1.8, 0.4, GOLD);
  for (let x = -35; x < 22; x += 6.4) {
    const y = hem(x, -4.9);
    poly(ctx, [[x, y - 2.5], [x + 2.1, y], [x, y + 2.5], [x - 2.1, y]]);
    ctx.fillStyle = GOLD;
    ctx.fill();
  }
  for (const x of [-29, -9, 11]) roundel(ctx, x, y0 - 9.5, 6.2, shade(cloth, 0.28));
  ctx.restore();
  outline();
  ink(ctx, 1.4);
}

// The head, seen from the side: a high double dome, a hollow temple, a small wise eye.
function head(ctx, h, col, E, armour) {
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(h.x - 14, h.y + 14);
    ctx.bezierCurveTo(h.x - 21, h.y + 2, h.x - 17, h.y - 16, h.x - 5, h.y - 19.5);
    ctx.bezierCurveTo(h.x + 1, h.y - 21.5, h.x + 11, h.y - 19, h.x + 14, h.y - 10.5);
    ctx.bezierCurveTo(h.x + 18, h.y - 5, h.x + 19.4, h.y + 1, h.x + 19, h.y + 7);
    ctx.quadraticCurveTo(h.x + 14, h.y + 14, h.x + 8, h.y + 14);
    ctx.quadraticCurveTo(h.x + 7, h.y + 20, h.x + 1, h.y + 20);
    ctx.quadraticCurveTo(h.x - 7, h.y + 20, h.x - 14, h.y + 14);
    ctx.closePath();
  };
  outline();
  ctx.fillStyle = HIDE;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shade(HIDE, 0.34);
  ctx.beginPath();
  ctx.ellipse(h.x - 8, h.y + 17, 24, 9, 0.12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = lit(HIDE, 0.2);
  ctx.beginPath();
  ctx.ellipse(h.x + 1, h.y - 15, 13, 7, 0.25, 0, TAU);
  ctx.fill();
  ctx.fillStyle = shade(HIDE, 0.2);
  ctx.beginPath();
  ctx.ellipse(h.x + 4, h.y - 2, 5.4, 6.4, -0.3, 0, TAU);
  ctx.fill();
  ctx.restore();
  outline();
  ink(ctx, 1.5);
  // The mouth, and the eye in its wrinkles.
  ctx.beginPath();
  ctx.moveTo(h.x + 9, h.y + 13.4);
  ctx.quadraticCurveTo(h.x + 4, h.y + 14.6, h.x, h.y + 11.6);
  ctx.lineWidth = 1;
  ctx.strokeStyle = shade(HIDE, 0.62);
  ctx.stroke();
  const ex = h.x + 9.4;
  const ey = h.y + 0.8;
  ctx.beginPath();
  ctx.ellipse(ex, ey, 2.7, 1.9, 0.2, 0, TAU);
  ctx.fillStyle = '#241a14';
  ctx.fill();
  blob(ctx, ex + 0.4, ey, 1.25, '#c98a2c');
  blob(ctx, ex + 0.6, ey + 0.1, 0.65, '#120c08');
  blob(ctx, ex + 1, ey - 0.6, 0.4, '#fff6dc');
  if (light.fine) {
    ctx.beginPath();
    ctx.moveTo(ex - 3.6, ey - 1.6);
    ctx.quadraticCurveTo(ex, ey - 4.2, ex + 3.4, ey - 1.6);
    ctx.moveTo(ex - 3.4, ey + 2);
    ctx.quadraticCurveTo(ex - 0.4, ey + 4, ex + 2.8, ey + 2.4);
    ctx.lineWidth = 0.75;
    ctx.strokeStyle = shade(HIDE, 0.55);
    ctx.stroke();
  }
  // Head armour: rows of gilt-edged scales over the brow, a jewelled boss, a strap under the jaw.
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(h.x - 7, h.y - 19.4);
    ctx.bezierCurveTo(h.x + 1, h.y - 23, h.x + 12.6, h.y - 20.4, h.x + 15.6, h.y - 11);
    ctx.bezierCurveTo(h.x + 19.4, h.y - 5, h.x + 20.6, h.y + 1, h.x + 20.2, h.y + 7.4);
    ctx.lineTo(h.x + 13.8, h.y + 8);
    ctx.quadraticCurveTo(h.x + 14.4, h.y - 1.5, h.x + 9.4, h.y - 4.4);
    ctx.quadraticCurveTo(h.x + 2, h.y - 8, h.x - 1.4, h.y - 13);
    ctx.closePath();
  };
  shape();
  ctx.fillStyle = armour.plate;
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (light.fine) {
    ctx.beginPath();
    for (let r = 0; r < 9; r++) {
      for (let k = 0; k < 8; k++) {
        const x = h.x - 8 + k * 4 + (r % 2) * 2;
        const y = h.y - 21 + r * 3.4;
        ctx.moveTo(x + 2, y);
        ctx.arc(x, y, 2, 0, Math.PI);
      }
    }
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = lit(armour.plate, 0.45);
    ctx.stroke();
  }
  ctx.restore();
  shape();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  stroke(ctx, [{ x: h.x - 1.4, y: h.y - 13 }, { x: h.x - 1.6, y: h.y + 4 }, { x: h.x + 3, y: h.y + 19.4 }], 2.4, OUTLINE);
  stroke(ctx, [{ x: h.x - 1.4, y: h.y - 13 }, { x: h.x - 1.6, y: h.y + 4 }, { x: h.x + 3, y: h.y + 19.4 }], 1.2, BRONZE);
  blob(ctx, h.x + 9.6, h.y - 11.4, 3.5, GOLD, 1);
  blob(ctx, h.x + 9.6, h.y - 11.4, 1.8, col.accent, 0.6);
  blob(ctx, h.x + 9.1, h.y - 12.1, 0.6, '#fff8e4');
}

// The ear: broad and thin, veined, its edge gone pink and ragged, fanning as it stands.
function ear(ctx, h, flap) {
  ctx.save();
  ctx.translate(h.x - 5, h.y - 9);
  ctx.rotate(flap * 0.35);
  ctx.scale(1 + flap * 0.45, 1);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(0.5, -1);
    ctx.bezierCurveTo(-7, -7, -19, -3, -20, 8);
    ctx.bezierCurveTo(-20.6, 17, -15, 25, -9.6, 28.4);
    ctx.bezierCurveTo(-6.4, 26, -5.6, 20, -2, 15.4);
    ctx.bezierCurveTo(1.4, 11, 3, 4, 0.5, -1);
    ctx.closePath();
  };
  shape();
  ctx.fillStyle = shade(HIDE, 0.14);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-20, 6);
  ctx.bezierCurveTo(-19, 18, -14, 25, -9, 27);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(196,140,120,0.5)';
  ctx.stroke();
  if (light.fine) {
    ctx.beginPath();
    for (const [x, y] of [[-17, 4], [-17.5, 13], [-12, 22], [-6, 21]]) {
      ctx.moveTo(-1.5, 3);
      ctx.quadraticCurveTo(x * 0.5, y * 0.35 + 2, x, y);
    }
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = shade(HIDE, 0.46);
    ctx.stroke();
  }
  ctx.restore();
  shape();
  ink(ctx, 1.4);
  // A gold ring through the lobe.
  ctx.beginPath();
  ctx.arc(-9, 29.4, 2, 0, TAU);
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- the crew

function man(ctx, x, y, s, draw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  draw();
  ctx.restore();
}

function mahout(ctx, x, y, col, rig, now, urging) {
  const kit = { ...kitFor('blade', col), tunic: '#efe6d2', pattern: 'kaftan', stripe: col.dark, trim: col.accent, sleeves: '#efe6d2', trousers: '#b98f55', wraps: null, boots: null, bracers: null, collar: col.accent };
  man(ctx, x, y, 0.78, () => {
    const dip = Math.sin(now * 2.1) * 0.06;
    const J = rig.solve({ seat: { x: 0, y: 0 }, lean: 0.12 + (urging ? 0.18 : 0), head: -0.04, lN: [1.02, -1.2], lF: [0.9, -1.1], aF: { x: 9, y: 9, bend: -1 }, aN: urging ? [2.35 + dip, 0.35] : [1.15 + dip, 0.75] });
    arm(ctx, J, false, kit);
    figure(ctx, J, kit, { seated: true, hideFarArm: true });
    belt(ctx, J, col.accent, 0.3);
    rig.turban(ctx, J, '#f1e7d0', col.accent);
    // The ankus: a staff with a bronze spike and hook.
    const a = urging ? 1.25 : 0.75;
    const end = rig.weapon(ctx, { x: J.hN.x - Math.sin(a) * 6, y: J.hN.y + Math.cos(a) * 6 }, a, 25, 1.9, WOOD);
    const tx = Math.sin(a);
    const ty = -Math.cos(a);
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(end.x + tx * 6, end.y + ty * 6);
    ctx.moveTo(end.x + tx, end.y + ty);
    ctx.quadraticCurveTo(end.x - ty * 6 + tx * 3, end.y + tx * 6 + ty * 3, end.x - ty * 6 - tx * 2.4, end.y + tx * 6 - ty * 2.4);
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    arm(ctx, J, true, kit);
  });
}

function towerArcher(ctx, x, y, s, col, rig, E, now) {
  const kit = kitFor('archer', col);
  man(ctx, x, y, s, () => {
    const up = E.aiming;
    const draw = E.draw;
    const e = 0.16;
    const d = { x: Math.cos(-e * up + (1 - up) * 1.1), y: Math.sin(-e * up + (1 - up) * 1.1) };
    const hF = { x: d.x * 18 + 1, y: d.y * 18 };
    const pull = 4 + draw * 14;
    const J = rig.solve({ lean: 0.05, head: 0, lN: [0.2, -0.1], lF: [-0.2, -0.05], aF: { x: hF.x, y: hF.y, bend: -1 }, aN: { x: hF.x - d.x * pull, y: hF.y - d.y * pull, bend: 1 } });
    figure(ctx, J, kit);
    belt(ctx, J, col.accent, 0.1);
    rig.footHelm(ctx, J, col, 'archer');
    const p = { x: -d.y, y: d.x };
    const at = (u, f) => ({ x: J.hF.x + p.x * u + d.x * f, y: J.hF.y + p.y * u + d.y * f });
    const b = draw * 3;
    const [t0, c1, c2, g, c3, c4, t1] = [at(-16, 1.5 - b / 2), at(-13, -6 - b), at(-5, 5), at(0, 2.5), at(5, 5), at(13, -6 - b), at(16, 1.5 - b / 2)];
    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, g.x, g.y);
    ctx.bezierCurveTo(c3.x, c3.y, c4.x, c4.y, t1.x, t1.y);
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#a8703a';
    ctx.stroke();
    const n = draw > 0.05 ? J.hN : at(0, -4);
    stroke(ctx, [at(-14, -3.5 - b), n, at(14, -3.5 - b)], 0.9, 'rgba(244,238,220,0.95)');
    if (up > 0.5 && draw > 0.05) {
      const tip = { x: n.x + d.x * 26, y: n.y + d.y * 26 };
      stroke(ctx, [n, tip], 1.5, '#3b2a1a');
      poly(ctx, [[tip.x + d.x * 5, tip.y + d.y * 5], [tip.x + p.x * 1.8, tip.y + p.y * 1.8], [tip.x - p.x * 1.8, tip.y - p.y * 1.8]]);
      ctx.fillStyle = '#e6ecef';
      ctx.fill();
    }
    arm(ctx, J, true, kit);
  });
}

function towerSpearman(ctx, x, y, s, col, rig, E, now) {
  const kit = kitFor('shield', col);
  man(ctx, x, y, s, () => {
    const jab = E.rear < 0 ? 7 : 0;
    const J = rig.solve({ lean: 0.02, head: 0.02, lN: [0.16, -0.08], lF: [-0.16, -0.04], aF: { x: 9, y: 9, bend: -1 }, aN: { x: 5 + jab, y: 1, bend: 1 } });
    figure(ctx, J, kit);
    belt(ctx, J, col.accent, 0.1);
    rig.footHelm(ctx, J, col, 'shield');
    const a = 0.32 + (jab ? 0.7 : 0) + Math.sin(now * 1.4) * 0.02;
    const tip = rig.weapon(ctx, { x: J.hN.x - Math.sin(a) * 20, y: J.hN.y + Math.cos(a) * 20 }, a, 58, 2, '#8c6a43');
    const tx = Math.sin(a);
    const ty = -Math.cos(a);
    poly(ctx, [[tip.x + tx * 10, tip.y + ty * 10], [tip.x - ty * 2.8 + tx * 2, tip.y + tx * 2.8 + ty * 2], [tip.x, tip.y], [tip.x + ty * 2.8 + tx * 2, tip.y - tx * 2.8 + ty * 2]]);
    ctx.fillStyle = '#e4eaee';
    ctx.fill();
    ink(ctx, 1);
    arm(ctx, J, true, kit);
  });
}

// Bahman himself, seated high in cloth of gold.
function general(ctx, x, y, s, col, rig, now) {
  const kit = { ...kitFor('banner', col), tunic: '#8c2f8f', pattern: 'kaftan', stripe: GOLD, trim: GOLD, sleeves: '#5a1f66', bracers: GOLD, collar: GOLD };
  man(ctx, x, y, s, () => {
    const point = 0.12 + Math.sin(now * 0.9) * 0.06;
    const J = rig.solve({ lean: 0.04, head: 0, lN: [0.2, -0.1], lF: [-0.2, -0.05], aF: { x: 7, y: 10, bend: -1 }, aN: [1.6 + point, -0.12] });
    figure(ctx, J, kit);
    belt(ctx, J, GOLD, 0.1);
    rig.footHelm(ctx, J, { ...col, accent: GOLD }, 'blade');
    // A crown over the helmet, ribbons flying from it.
    const hx = J.head.x;
    const hy = J.head.y - 8.6;
    for (const k of [0, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx - 5, hy + 3 + k * 2);
      ctx.quadraticCurveTo(hx - 13, hy + 1 + k * 3 + Math.sin(now * 5 + k) * 2, hx - 20, hy + 5 + k * 4 + Math.sin(now * 5 + k + 1) * 3);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = col.accent;
      ctx.stroke();
    }
    poly(ctx, [[hx - 6.4, hy + 3], [hx - 7, hy - 4], [hx - 3.4, hy - 0.6], [hx, hy - 6], [hx + 3.4, hy - 0.6], [hx + 7, hy - 4], [hx + 6.4, hy + 3]]);
    ctx.fillStyle = GOLD;
    ctx.fill();
    ink(ctx, 1);
    blob(ctx, hx, hy - 7, 1.7, col.accent, 0.8);
    arm(ctx, J, true, kit);
  });
}

// The tower: a carved box on a padded saddle, lashed under the belly, shields hung on its side.
function tower(ctx, b, col, rig, u, E, now) {
  const chief = u.type === 'bahman';
  const s = 0.76;
  const wall = 15;
  // The far rail and corner posts, then the men, then the near wall over their legs.
  stroke(ctx, [{ x: b.x - 17, y: b.y - wall - 1 }, { x: b.x + 17, y: b.y - wall - 1 }], 3.4, OUTLINE);
  stroke(ctx, [{ x: b.x - 17, y: b.y - wall - 1 }, { x: b.x + 17, y: b.y - wall - 1 }], 1.8, shade(WOOD, 0.4));
  // A pennon at the back corner; the general's great standard.
  const px = b.x - 17;
  const top = b.y - (chief ? 74 : 56);
  stroke(ctx, [{ x: px, y: b.y - 8 }, { x: px, y: top }], 3, OUTLINE);
  stroke(ctx, [{ x: px, y: b.y - 8 }, { x: px, y: top }], 1.5, BRONZE);
  const wv = Math.sin(now * 4.4 + u.id) * 2.2;
  const wv2 = Math.sin(now * 4.4 + u.id - 1.3) * 3.2;
  const L = chief ? 34 : 21;
  const H = chief ? 20 : 11;
  ctx.beginPath();
  ctx.moveTo(px, top + 2);
  ctx.quadraticCurveTo(px - L * 0.5, top + 1 + wv, px - L, top + 3 + wv2);
  ctx.lineTo(px - L * 0.76, top + 2 + H * 0.5 + wv2 * 0.8);
  ctx.lineTo(px - L, top + 1 + H + wv2);
  ctx.quadraticCurveTo(px - L * 0.5, top + H + 1 + wv, px, top + H + 2);
  ctx.closePath();
  ctx.fillStyle = col.accent;
  ctx.fill();
  ink(ctx, 1.3);
  stroke(ctx, [{ x: px - 1.5, y: top + H - 0.4 }, { x: px - L * 0.5, y: top + H - 1.2 + wv }, { x: px - L * 0.78, y: top + H - 0.6 + wv2 * 0.9 }], 1.2, GOLD);
  if (chief) roundel(ctx, px - L * 0.42, top + 2 + H * 0.5 + wv * 0.8, 5.6, shade(col.accent, 0.4));
  blob(ctx, px, top - 1, 2.3, GOLD, 0.9);
  if (chief) {
    general(ctx, b.x + 6, b.y - 0.5, s * 1.04, col, rig, now);
  } else {
    towerSpearman(ctx, b.x - 9, b.y - 0.5, s, col, rig, E, now);
    towerArcher(ctx, b.x + 6, b.y - 0.5, s, col, rig, E, now);
  }
  // The near wall: planks in a frame, a carved lattice, a gilt rail.
  ctx.beginPath();
  ctx.moveTo(b.x - 19, b.y + 1);
  ctx.lineTo(b.x - 20, b.y - wall);
  ctx.lineTo(b.x + 20, b.y - wall);
  ctx.lineTo(b.x + 19, b.y + 1);
  ctx.closePath();
  ctx.fillStyle = WOOD;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(16,8,4,0.3)';
  ctx.fillRect(light.dir > 0 ? b.x - 21 : b.x + 4, b.y - wall, 17, wall + 2);
  ctx.fillRect(b.x - 21, b.y - 3.4, 42, 5);
  if (light.fine) {
    ctx.beginPath();
    for (let x = -18; x <= 20; x += 5) {
      ctx.moveTo(b.x + x, b.y - wall + 3.4);
      ctx.lineTo(b.x + x + 5, b.y - 3.4);
      ctx.moveTo(b.x + x + 5, b.y - wall + 3.4);
      ctx.lineTo(b.x + x, b.y - 3.4);
    }
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = shade(WOOD, 0.5);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(b.x - 19, b.y + 1);
  ctx.lineTo(b.x - 20, b.y - wall);
  ctx.moveTo(b.x + 20, b.y - wall);
  ctx.lineTo(b.x + 19, b.y + 1);
  ink(ctx, 1.6);
  for (const [y, c] of [[-wall, GOLD], [1, shade(WOOD, 0.2)]]) {
    stroke(ctx, [{ x: b.x - 21, y: b.y + y }, { x: b.x + 21, y: b.y + y }], 4, OUTLINE);
    stroke(ctx, [{ x: b.x - 20.4, y: b.y + y }, { x: b.x + 20.4, y: b.y + y }], 2.4, c);
  }
  for (const x of [-10.5, 8.5]) rig.roundShield(ctx, { x: b.x + x, y: b.y - 6.6 }, 7.4, { ...col, accent: chief ? GOLD : col.accent }, 0, 0.94);
  if (chief) {
    // Bahman's canopy: gilded posts and a fringed, striped awning.
    for (const x of [-18, 18]) {
      stroke(ctx, [{ x: b.x + x, y: b.y - wall }, { x: b.x + x, y: b.y - 48 }], 3.2, OUTLINE);
      stroke(ctx, [{ x: b.x + x, y: b.y - wall }, { x: b.x + x, y: b.y - 48 }], 1.7, GOLD);
    }
    const y = b.y - 47;
    const awning = () => {
      ctx.beginPath();
      ctx.moveTo(b.x - 24, y + 2);
      ctx.quadraticCurveTo(b.x - 14, y - 11, b.x, y - 15);
      ctx.quadraticCurveTo(b.x + 14, y - 11, b.x + 24, y + 2);
      for (let i = 0; i < 6; i++) ctx.quadraticCurveTo(b.x + 20 - i * 8, y + 7, b.x + 16 - i * 8, y + 2);
      ctx.closePath();
    };
    awning();
    ctx.fillStyle = col.accent;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = GOLD;
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      poly(ctx, [[b.x, y - 16], [b.x + k * 13 - 3, y + 8], [b.x + k * 13 + 3, y + 8]]);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(20,8,16,0.28)';
    ctx.fillRect(b.x - light.dir * 25 - (light.dir > 0 ? 0 : 20), y - 16, 20, 26);
    ctx.restore();
    awning();
    ink(ctx, 1.4);
    blob(ctx, b.x, y - 16.6, 2.6, GOLD, 1);
  }
}

export function drawElephant(ctx, E, u, col, now, rig) {
  const y0 = -56 + E.bob;
  const armour = { plate: u.type === 'bahman' ? '#c79a3c' : blend(col.dark, '#5b5560', 0.35) };
  ctx.save();
  // It rears round its hind feet.
  ctx.translate(-30, 0);
  ctx.rotate(-0.26 * Math.max(0, E.rear) + 0.05 * Math.min(0, E.rear));
  ctx.translate(30, 0);
  const h = { x: 33, y: y0 - 15 + E.nod };
  leg(ctx, { x: 13, y: y0 + 14 }, E.legs[1], false, true);
  leg(ctx, { x: -22, y: y0 + 14 }, E.legs[3], false, false);
  // Tail, with its tuft.
  const ts = Math.sin(now * 1.9 + u.id) * 3;
  ctx.beginPath();
  ctx.moveTo(-41, y0 - 9);
  ctx.quadraticCurveTo(-49, y0 + 2, -47 - ts, y0 + 17);
  ctx.lineWidth = 4;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 2.3;
  ctx.strokeStyle = HIDE;
  ctx.stroke();
  stroke(ctx, [{ x: -47 - ts, y: y0 + 16 }, { x: -47.6 - ts * 1.3, y: y0 + 23 }], 3.6, OUTLINE);
  tusk(ctx, h, true);
  // The body: a high arched back, a deep belly, a sloping rump.
  const bodyShape = () => {
    ctx.beginPath();
    ctx.moveTo(-43, y0 - 4);
    ctx.bezierCurveTo(-44, y0 - 21, -28, y0 - 32, -8, y0 - 32);
    ctx.bezierCurveTo(8, y0 - 32, 20, y0 - 28, 30, y0 - 22);
    ctx.bezierCurveTo(38, y0 - 8, 34, y0 + 11, 24, y0 + 17);
    ctx.bezierCurveTo(12, y0 + 24, -12, y0 + 25, -26, y0 + 19);
    ctx.bezierCurveTo(-38, y0 + 18, -43, y0 + 9, -43, y0 - 4);
    ctx.closePath();
  };
  bodyShape();
  ctx.fillStyle = HIDE;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shade(HIDE, 0.38);
  ctx.beginPath();
  ctx.ellipse(-8, y0 + 25, 46, 14, 0, 0, TAU);
  ctx.fill();
  if (light.fine) {
    ctx.beginPath();
    for (const [x, y, w] of [[-34, 6, 9], [-31, 11, 10], [22, -2, 8], [24, 4, 8], [22, 10, 9], [-38, -4, 6]]) {
      ctx.moveTo(x - w / 2, y0 + y);
      ctx.quadraticCurveTo(x, y0 + y + 2.4, x + w / 2, y0 + y - 0.6);
    }
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = shade(HIDE, 0.46);
    ctx.stroke();
  }
  ctx.restore();
  bodyShape();
  ink(ctx, 1.7);
  leg(ctx, { x: -31, y: y0 + 13 }, E.legs[2], true, false);
  leg(ctx, { x: 21, y: y0 + 13 }, E.legs[0], true, true);
  blanket(ctx, y0, col, E.sway);
  // Girths and a breast strap hung with bells.
  for (const x of [-27, 8]) {
    stroke(ctx, [{ x, y: y0 - 30 }, { x: x + 1, y: y0 + 12 }], 3.8, OUTLINE);
    stroke(ctx, [{ x, y: y0 - 30 }, { x: x + 1, y: y0 + 12 }], 2.2, '#6b4326');
    if (light.fine) blob(ctx, x + 0.4, y0 + 1, 1.8, GOLD, 0.7);
  }
  ctx.beginPath();
  ctx.moveTo(18, y0 - 10);
  ctx.quadraticCurveTo(30, y0 + 6, 33, y0 + 1);
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = col.dark;
  ctx.stroke();
  // The saddle pad, the tower and its men.
  const b = { x: -10, y: y0 - 33 };
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 2.6, 24, 4.4, 0, 0, TAU);
  ctx.fillStyle = col.dark;
  ctx.fill();
  ink(ctx, 1.3);
  tower(ctx, b, col, rig, u, E, now);
  // Head and trunk; the mahout on the neck, his knees behind the ears.
  trunk(ctx, trunkPoints(h, E.trunk), armour);
  head(ctx, h, col, E, armour);
  tusk(ctx, h, false);
  mahout(ctx, h.x - 13, h.y - 15, col, rig, now, !!u.atk || E.rear > 0.2);
  ear(ctx, h, E.ear);
  ctx.restore();
}

// Fallen: over on its side, legs out, trunk along the sand, the tower broken from its back.
// `tip` runs 0 to 1 as it goes down.
export function drawFallenElephant(ctx, tip, color) {
  const y = lerp(-54, -21, tip);
  const cloth = blend(color, '#1a0f14', 0.3);
  ctx.save();
  ctx.rotate(tip * 0.05);
  // The tower, rolling clear behind.
  ctx.save();
  ctx.translate(-14 - tip * 38, y - 30 + tip * 38);
  ctx.rotate(-tip * 1.35);
  ctx.beginPath();
  ctx.rect(-19, -15, 38, 16);
  ctx.fillStyle = WOOD;
  ctx.fill();
  ink(ctx, 1.6);
  for (const k of [-15, -7, 1, 9, 17]) stroke(ctx, [{ x: k, y: -14 }, { x: k, y: 0 }], 0.9, shade(WOOD, 0.4));
  for (const x of [-9, 9]) {
    blob(ctx, x, -7, 6.2, blend(color, '#1a0f14', 0.3), 1.6);
    blob(ctx, x, -7, 2, GOLD, 0.8);
  }
  ctx.restore();
  for (const [x, a] of [[-30, 0.5], [-17, 1.15], [13, 0.75], [24, 1.3]]) {
    const L = lerp(a * 0.2, a, tip);
    const e = { x: x + Math.sin(L) * 40 * lerp(0.4, 1, tip), y: y + 14 + Math.cos(L) * lerp(40, 12, tip) };
    stroke(ctx, [{ x, y: y + 9 }, e], 13.6, OUTLINE);
    stroke(ctx, [{ x, y: y + 9 }, e], 10.8, a > 1 ? HIDE : HIDE_FAR);
  }
  ctx.beginPath();
  ctx.ellipse(-7, y, 38, 24 - tip * 3, 0, 0, TAU);
  ctx.fillStyle = HIDE;
  ctx.fill();
  ink(ctx, 1.7);
  // The blanket, still girthed on: a broad band over back and belly, with its border and roundels.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-7, y, 37, 23.2 - tip * 3, 0, 0, TAU);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-31, y - 30);
  ctx.quadraticCurveTo(-36, y, -29, y + 12);
  ctx.quadraticCurveTo(-8, y + 17, 15, y + 11);
  ctx.quadraticCurveTo(20, y - 6, 15, y - 30);
  ctx.closePath();
  ctx.fillStyle = cloth;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = shade(cloth, 0.45);
  ctx.beginPath();
  ctx.moveTo(-29, y + 7);
  ctx.quadraticCurveTo(-8, y + 12, 15, y + 6);
  ctx.stroke();
  for (const x of [-20, -7, 6]) {
    blob(ctx, x, y - 6, 4.2, shade(cloth, 0.4), 0);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    blob(ctx, x, y - 6, 1.3, GOLD);
  }
  // The underside of the beast lies in shadow.
  ctx.fillStyle = 'rgba(16,10,12,0.26)';
  ctx.beginPath();
  ctx.ellipse(-7, y + 20, 40, 13, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  for (let k = 0; k < 7; k++) {
    const x = -25 + k * 6.2;
    const ty = y + 13.4 - Math.abs(k - 3) * 0.5;
    stroke(ctx, [{ x, y: ty }, { x: x + tip * 1.6, y: ty + 5 }], 2.8, OUTLINE);
    stroke(ctx, [{ x, y: ty }, { x: x + tip * 1.6, y: ty + 4.6 }], 1.5, GOLD);
  }
  const h = { x: 36, y: y + lerp(-10, 5, tip) };
  ctx.beginPath();
  ctx.moveTo(h.x + 9, h.y + 4);
  ctx.quadraticCurveTo(h.x + 26, h.y + lerp(20, 12, tip), h.x + 46, h.y + lerp(34, 13, tip));
  ctx.lineWidth = 10;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.strokeStyle = HIDE;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(h.x, h.y, 16, 17, 0.2, 0, TAU);
  ctx.fillStyle = HIDE;
  ctx.fill();
  ink(ctx, 1.6);
  tusk(ctx, { x: h.x - 2, y: h.y - 4 }, false);
  stroke(ctx, [{ x: h.x + 6, y: h.y - 1 }, { x: h.x + 11, y: h.y + 0.4 }], 1.2, shade(HIDE, 0.6));
  ear(ctx, { x: h.x - 2, y: h.y }, -0.2);
  ctx.restore();
}
