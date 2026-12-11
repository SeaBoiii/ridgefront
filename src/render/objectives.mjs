// Ink drawings for the mission objective units and field markers (see sim/objectives.mjs):
// retreating columns, roped captives, camel supply wagons and roofed battering rams, plus the
// banner poles of a position to hold and the stakes of a lure line.
import { INK } from './rig.mjs';
import { tpx } from './text.mjs';
import { art } from './art.mjs';

const TAU = Math.PI * 2;
const CLOTH = '#efe8d8';

// A small walking stick figure: feet on the ground at (x, y), `t` is the stride phase.
function walker(ctx, x, y, s, t, facing, opts = {}) {
  const h = 44 * s;
  const hipY = y - h * 0.45;
  const neckY = y - h * 0.82;
  const swing = Math.sin(t) * 7 * s;
  const kneel = opts.kneel;
  ctx.lineWidth = 3 * s;
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.beginPath();
  if (kneel) {
    ctx.moveTo(x, hipY + h * 0.18);
    ctx.lineTo(x - facing * 9 * s, y - 2 * s);
    ctx.lineTo(x - facing * 2 * s, y);
    ctx.moveTo(x, hipY + h * 0.18);
    ctx.lineTo(x + facing * 6 * s, y - 1);
  } else {
    ctx.moveTo(x, hipY);
    ctx.lineTo(x + swing, y);
    ctx.moveTo(x, hipY);
    ctx.lineTo(x - swing, y);
  }
  const top = kneel ? neckY + h * 0.2 : neckY;
  const bodyX = x + facing * (opts.stoop ?? 0) * s;
  ctx.moveTo(x, kneel ? hipY + h * 0.18 : hipY);
  ctx.lineTo(bodyX, top);
  // Arms: tied behind for captives, otherwise one forward and one carrying.
  if (opts.tied) {
    ctx.moveTo(bodyX, top + 6 * s);
    ctx.lineTo(bodyX - facing * 5 * s, top + 15 * s);
  } else {
    ctx.moveTo(bodyX, top + 5 * s);
    ctx.lineTo(bodyX + facing * 8 * s, top + 14 * s - swing * 0.3);
    ctx.moveTo(bodyX, top + 5 * s);
    ctx.lineTo(bodyX - facing * 5 * s, top + 12 * s + swing * 0.3);
  }
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(bodyX + facing * (opts.bow ? 2 * s : 0), top - 6.5 * s + (opts.bow ? 2 * s : 0), 5.6 * s, 0, TAU);
  ctx.fill();
  if (opts.cloth) {
    ctx.fillStyle = opts.cloth;
    ctx.beginPath();
    ctx.ellipse(bodyX, top - 9.5 * s, 5.4 * s, 2.6 * s, 0, Math.PI, TAU);
    ctx.fill();
  }
  if (opts.spear) {
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(bodyX - facing * 4 * s, top + 14 * s);
    ctx.lineTo(bodyX - facing * 14 * s, top - 26 * s);
    ctx.stroke();
    ctx.fillStyle = '#c9c4b8';
    ctx.beginPath();
    ctx.moveTo(bodyX - facing * 14 * s, top - 26 * s);
    ctx.lineTo(bodyX - facing * 16 * s, top - 33 * s);
    ctx.lineTo(bodyX - facing * 12 * s, top - 27 * s);
    ctx.fill();
  }
  if (opts.bundle) {
    ctx.fillStyle = '#b58a55';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.ellipse(bodyX - facing * 4 * s, top - 1 * s, 5 * s, 4 * s, 0.3, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
}

// A spoked wooden wheel: an iron-shod rim, six spokes and a hub, turning as it rolls.
function wheel(ctx, x, y, r, spin, s) {
  ctx.lineWidth = r * 0.42 + 1.6 * s;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, r - r * 0.12, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = r * 0.3;
  ctx.strokeStyle = '#7a5232';
  ctx.stroke();
  ctx.lineWidth = Math.max(0.6, r * 0.08);
  ctx.strokeStyle = '#4a4440';
  ctx.beginPath();
  ctx.arc(x, y, r - r * 0.02, 0, TAU);
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI) / 3;
    ctx.moveTo(x - Math.cos(a) * r * 0.78, y - Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
  }
  ctx.lineWidth = Math.max(1.4, r * 0.2);
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = Math.max(0.8, r * 0.1);
  ctx.strokeStyle = '#9a6a3e';
  ctx.stroke();
  ctx.fillStyle = '#5a3d22';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.22, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1.2 * s;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function camel(ctx, x, y, s, t, facing) {
  const f = facing;
  const leg = Math.sin(t) * 6 * s;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [dx, ph] of [[-10, 1], [-4, -1], [10, -1], [16, 1]]) {
    ctx.moveTo(x + f * dx * s, y - 30 * s);
    ctx.lineTo(x + f * dx * s + ph * leg, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#b8895a';
  ctx.beginPath();
  ctx.ellipse(x + f * 3 * s, y - 34 * s, 17 * s, 8 * s, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + f * 1 * s, y - 42 * s, 7 * s, 6 * s, 0, Math.PI, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + f * 17 * s, y - 36 * s);
  ctx.quadraticCurveTo(x + f * 26 * s, y - 40 * s, x + f * 24 * s, y - 54 * s);
  ctx.lineWidth = 5 * s;
  ctx.strokeStyle = '#b8895a';
  ctx.stroke();
  ctx.lineWidth = 1.4 * s;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = '#b8895a';
  ctx.beginPath();
  ctx.ellipse(x + f * 27 * s, y - 55 * s, 5.5 * s, 3.4 * s, 0.2 * f, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

export function drawObjectiveUnit(ctx, u, x, y, s, now, vis, col) {
  const f = u.facing || 1;
  const t = vis?.walk ?? now * 4;
  const moving = u.moving > 1;
  const phase = moving ? t : 0;
  if (u.type === 'column') {
    for (let i = 0; i < 3; i++) walker(ctx, x + (i - 1) * 11 * s * -f, y + (i % 2) * 1.5, s * 0.92, phase + i * 1.9, f, { cloth: col.accent, spear: i !== 1, bundle: i === 1 });
  } else if (u.type === 'captive') {
    const bound = u.bound;
    for (let i = 0; i < 2; i++) walker(ctx, x + (i - 0.5) * 12 * s, y, s * 0.88, phase + i * 2.2, bound ? -1 : f, { kneel: bound, tied: true, bow: bound, cloth: CLOTH });
    // The rope between them.
    ctx.strokeStyle = '#a07a46';
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(x - 9 * s, y - 24 * s);
    ctx.quadraticCurveTo(x, y - (bound ? 14 : 18) * s, x + 9 * s, y - 24 * s);
    ctx.stroke();
  } else if (u.type === 'wagon' && art('siege/cart-bed.webp')) {
    // The painted cart: bed, load and awning; the wheel turns and the camel walks in ink.
    const img = art('siege/cart-bed.webp');
    const W = 66 * s;
    const H = (W * img.height) / img.width;
    const r = 10 * s;
    const wx = x - f * 6 * s;
    const wy = y - r;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(f, 1);
    ctx.drawImage(img, -0.332 * W, -0.927 * H, W, H);
    ctx.restore();
    wheel(ctx, wx, wy, r, phase * 0.5, s);
    camel(ctx, x + f * 36 * s, y, s * 0.95, phase, f);
  } else if (u.type === 'wagon') {
    camel(ctx, x + f * 34 * s, y, s * 0.95, phase, f);
    // Shafts, the bed and a canopy over the stores.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(x + f * 10 * s, y - 20 * s);
    ctx.lineTo(x + f * 30 * s, y - 30 * s);
    ctx.stroke();
    ctx.fillStyle = '#8a5f37';
    ctx.fillRect(x - 22 * s, y - 24 * s, 34 * s, 8 * s);
    ctx.strokeRect(x - 22 * s, y - 24 * s, 34 * s, 8 * s);
    ctx.fillStyle = col.light;
    ctx.beginPath();
    ctx.moveTo(x - 22 * s, y - 24 * s);
    ctx.quadraticCurveTo(x - 5 * s, y - 50 * s, x + 12 * s, y - 24 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = col.accent;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(x - 14 * s, y - 33 * s);
    ctx.quadraticCurveTo(x - 5 * s, y - 40 * s, x + 4 * s, y - 33 * s);
    ctx.stroke();
    wheel(ctx, x - 6 * s, y - 9 * s, 9 * s, phase * 0.5, s);
  } else if (u.type === 'ram' && art('siege/ram-shed.webp')) {
    // The painted shed of hides over its timber frame; through its open sides the pushers'
    // legs and the slung log show, and the iron head swings out of the front at the gate.
    const img = art('siege/ram-shed.webp');
    const swing = u.state === 'batter' ? Math.max(0, Math.sin(now * 3.9)) * 13 * s : 0;
    const W = 96 * s;
    const H = (W * img.height) / img.width;
    const r = 9 * s;
    const ay = y - r;
    for (let i = 0; i < 4; i++) {
      const lx = x + (i - 1.5) * 15 * s;
      const sw = Math.sin(phase + i * 1.7) * 5 * s;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx, y - 20 * s);
      ctx.lineTo(lx + sw, y);
      ctx.moveTo(lx, y - 20 * s);
      ctx.lineTo(lx - sw, y);
      ctx.stroke();
    }
    const logY = ay - H * 0.42;
    const tail = x - f * 40 * s + f * swing;
    const head = x + f * (W / 2 + 7 * s) + f * swing;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.4 * s;
    ctx.beginPath();
    ctx.moveTo(tail, logY);
    ctx.lineTo(head, logY);
    ctx.stroke();
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 6 * s;
    ctx.stroke();
    ctx.fillStyle = '#4a4744';
    ctx.lineWidth = 1.6 * s;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(head, logY - 5.5 * s);
    ctx.lineTo(head + f * 10 * s, logY);
    ctx.lineTo(head, logY + 5.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.translate(x, ay);
    ctx.scale(f, 1);
    ctx.drawImage(img, -W / 2, -0.905 * H, W, H);
    ctx.restore();
    wheel(ctx, x + f * (0.21 - 0.5) * W, ay, r, phase * 0.4, s);
    wheel(ctx, x + f * (0.776 - 0.5) * W, ay, r, phase * 0.4, s);
  } else if (u.type === 'ram') {
    const swing = u.state === 'batter' ? Math.max(0, Math.sin(now * 3.9)) * 12 * s : 0;
    // The pushers' legs under the roof.
    for (let i = 0; i < 3; i++) {
      const lx = x + (i - 1) * 14 * s;
      const sw = Math.sin(phase + i * 2) * 5 * s;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      ctx.moveTo(lx, y - 18 * s);
      ctx.lineTo(lx + sw, y);
      ctx.moveTo(lx, y - 18 * s);
      ctx.lineTo(lx - sw, y);
      ctx.stroke();
    }
    // The hanging log and its iron head.
    ctx.fillStyle = '#6b4a2b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6 * s;
    const lx = x - f * 22 * s + f * swing;
    ctx.fillRect(Math.min(lx, lx + f * 56 * s), y - 30 * s, 56 * s, 7 * s);
    ctx.strokeRect(Math.min(lx, lx + f * 56 * s), y - 30 * s, 56 * s, 7 * s);
    ctx.fillStyle = '#4a4744';
    ctx.beginPath();
    const hx = lx + f * 56 * s;
    ctx.moveTo(hx, y - 32 * s);
    ctx.lineTo(hx + f * 9 * s, y - 26.5 * s);
    ctx.lineTo(hx, y - 21 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // The roof of wet hides, against fire and arrows.
    ctx.fillStyle = '#8b6a45';
    ctx.beginPath();
    ctx.moveTo(x - 30 * s, y - 20 * s);
    ctx.lineTo(x, y - 52 * s);
    ctx.lineTo(x + 30 * s, y - 20 * s);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2.2 * s;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(40,24,12,0.6)';
    ctx.lineWidth = 1 * s;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 30 * s + i * 7.5 * s, y - 20 * s - i * 8 * s);
      ctx.lineTo(x + 30 * s - i * 7.5 * s, y - 20 * s - i * 8 * s);
      ctx.stroke();
    }
    wheel(ctx, x - 20 * s, y - 6 * s, 6 * s, phase * 0.4, s);
    wheel(ctx, x + 20 * s, y - 6 * s, 6 * s, phase * 0.4, s);
  }
}

// Markers on the field: the banner poles of a position to hold, the stakes of a lure line.
export function drawObjectiveField(ctx, game, now, laneY, teamColors) {
  const st = game.objective;
  if (!st) return;
  const top = laneY(0);
  const bottom = laneY(1);
  if (st.kind === 'hold') {
    const [x0, x1] = st.zone;
    const tint = { player: teamColors(game, 'player').accent, enemy: teamColors(game, 'enemy').accent, contested: '#f0c14b', none: '#f3ead8' }[st.control];
    ctx.save();
    ctx.globalAlpha = 0.12 + (st.control === 'player' ? 0.06 * (0.5 + 0.5 * Math.sin(now * 3)) : 0);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.ellipse((x0 + x1) / 2, (top + bottom) / 2, (x1 - x0) / 2, (bottom - top) / 2 + 6, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    for (const x of [x0, x1]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, top + 4);
      ctx.lineTo(x, top - 56);
      ctx.stroke();
      ctx.fillStyle = tint;
      ctx.beginPath();
      const wave = Math.sin(now * 2.4 + x) * 3;
      ctx.moveTo(x, top - 56);
      ctx.lineTo(x + 20, top - 50 + wave);
      ctx.lineTo(x, top - 44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (st.def.label) {
      ctx.font = `700 ${Math.round(tpx(13))}px "Reem Kufi", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(16,12,10,0.85)';
      ctx.strokeText(st.def.place ?? st.def.label, (x0 + x1) / 2, top - 62);
      ctx.fillStyle = '#f3e3c0';
      ctx.fillText(st.def.place ?? st.def.label, (x0 + x1) / 2, top - 62);
    }
  } else if (st.kind === 'lure' && st.phase === 0) {
    ctx.strokeStyle = 'rgba(240,193,75,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(st.line, top - 4);
    ctx.lineTo(st.line, bottom + 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `700 ${Math.round(tpx(12))}px "Reem Kufi", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f0c14b';
    ctx.fillText('the line', st.line, top - 10);
  }
}
