// Text drawn on the battlefield scales with the field, so on a phone a 10 px label would show at
// 6 or 7 px. The renderer sets the smallest world size that still reads at 12 screen px, and
// every label asks for at least that.
export const TEXT_MIN = { px: 0 };
export const tpx = (n) => Math.max(n, TEXT_MIN.px);

// Every word on the battlefield: the display face with a soft dark edge, so it reads on snow and on
// night alike.
export function label(ctx, text, x, y, { color = '#f3e3c0', size = 12, weight = 700, edge = 4 } = {}) {
  ctx.font = `${weight} ${Math.round(tpx(size))}px "Reem Kufi", "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round'; // a pointed M or A would grow spikes
  ctx.lineWidth = edge;
  ctx.strokeStyle = 'rgba(14, 10, 12, 0.82)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// A small bar over a head: a dark well with a lit top edge.
export function bar(ctx, x, y, w, h, frac, color, rim = null) {
  ctx.fillStyle = 'rgba(8, 7, 10, 0.82)';
  ctx.fillRect(x - w / 2 - 1.2, y - 1.2, w + 2.4, h + 2.4);
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - w / 2 - 1.7, y - 1.7, w + 3.4, h + 3.4);
  }
  const full = w * Math.max(0, Math.min(1, frac));
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2, y, full, h);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.fillRect(x - w / 2, y, full, h * 0.36);
}
