// Stones in flight. A mangonel's ball turns over and over in the air, but the sun does not turn with
// it: the rock is stamped at its own angle, and the light and shade laid over it stay put.
import { INK } from './rig.mjs';
import { seeded } from './ground.mjs';

const TAU = Math.PI * 2;
const SIZE = 64;
const R = 24;
const made = {};

function sprite(name, paint) {
  if (made[name]) return made[name];
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  g.translate(SIZE / 2, SIZE / 2);
  paint(g);
  return (made[name] = c);
}

function rock(burning) {
  return sprite(burning ? 'pot' : 'rock', (g) => {
    const r = seeded(burning ? 11 : 5);
    const pts = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 13) * TAU;
      const d = R * (0.86 + r() * 0.16);
      return [Math.cos(a) * d, Math.sin(a) * d];
    });
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = burning ? '#4a3022' : '#8b8175';
    g.fill();
    g.clip();
    // Chisel marks and pits.
    for (let i = 0; i < 16; i++) {
      const x = (r() - 0.5) * R * 1.8;
      const y = (r() - 0.5) * R * 1.8;
      g.fillStyle = i % 2 ? 'rgba(40,32,28,0.34)' : 'rgba(226,214,194,0.3)';
      g.beginPath();
      g.ellipse(x, y, 2 + r() * 5, 1.4 + r() * 2.4, r() * TAU, 0, TAU);
      g.fill();
    }
    g.strokeStyle = 'rgba(28,20,18,0.7)';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(-R * 0.6, -R * 0.4);
    g.lineTo(-R * 0.1, -R * 0.05);
    g.lineTo(R * 0.15, R * 0.4);
    g.moveTo(-R * 0.1, -R * 0.05);
    g.lineTo(R * 0.45, -R * 0.25);
    g.stroke();
    if (burning) {
      // Rags bound round it with cord.
      g.strokeStyle = 'rgba(196,140,84,0.8)';
      g.lineWidth = 3;
      for (const d of [-10, 2, 13]) {
        g.beginPath();
        g.ellipse(d * 0.3, 0, Math.abs(d) + 4, R, 0.5, 0, TAU);
        g.stroke();
      }
    }
  });
}

const shine = () => sprite('shine', (g) => {
  const gr = g.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.1, 0, 0, R);
  gr.addColorStop(0, 'rgba(255,244,220,0.6)');
  gr.addColorStop(0.45, 'rgba(255,240,215,0)');
  gr.addColorStop(0.62, 'rgba(20,10,16,0)');
  gr.addColorStop(1, 'rgba(20,10,16,0.62)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(0, 0, R * 0.94, 0, TAU);
  g.fill();
});

export function drawStone(ctx, x, y, r, turn, vx, vy, burning) {
  const k = (r / R) * SIZE;
  // The air it tears through.
  const v = Math.hypot(vx, vy) || 1;
  const len = Math.min(46, v * 0.075);
  const [ux, uy] = [vx / v, -vy / v];
  if (!burning) {
    ctx.beginPath();
    ctx.moveTo(x - uy * r * 0.8, y + ux * r * 0.8);
    ctx.lineTo(x - ux * len * 1.6, y - uy * len * 1.6);
    ctx.lineTo(x + uy * r * 0.8, y - ux * r * 0.8);
    ctx.closePath();
    ctx.fillStyle = 'rgba(240,228,206,0.2)';
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.drawImage(rock(burning), -k / 2, -k / 2, k, k);
  ctx.rotate(-turn);
  ctx.drawImage(shine(), -k / 2, -k / 2, k, k);
  ctx.restore();
}
