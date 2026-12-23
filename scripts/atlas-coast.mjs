// Makes src/atlas-coast.mjs, the coastline of the campaign map, from Natural Earth's 1:50m land
// (public domain), as packed by the npm package world-atlas:
//   npm pack world-atlas@2 && tar xzf world-atlas-2*.tgz && node scripts/atlas-coast.mjs package/land-50m.json
import { readFileSync, writeFileSync } from 'node:fs';

const BOX = { w: -14, e: 77, s: 9, n: 48 }; // degrees: the Atlantic to the Pamirs, Ethiopia to the Don
const STEP = 0.02;     // degrees to one unit in the file
const EPS = 0.028;     // how far a simplified line may stray, in degrees
const MIN_AREA = 0.02; // square degrees: smaller islands are left out

const topo = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const { scale, translate } = topo.transform;
const arcs = topo.arcs.map((arc) => {
  let x = 0, y = 0;
  return arc.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]);
});
const ringOf = (ids) => ids.flatMap((i, k) => {
  const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i];
  return k ? a.slice(1) : a;
});
const rings = Object.values(topo.objects)[0].geometries.flatMap((g) => (g.type === 'Polygon' ? [g.arcs] : g.arcs)).flat().map(ringOf);

// Sutherland and Hodgman: a ring cut to the box, one side at a time.
const cut = (ring, inside, cross) => ring.flatMap((p, i) => {
  const q = ring[(i + ring.length - 1) % ring.length];
  if (inside(p)) return inside(q) ? [p] : [cross(q, p), p];
  return inside(q) ? [cross(q, p)] : [];
});
const atX = (x) => (a, b) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
const atY = (y) => (a, b) => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];
const clip = (r) => [
  [(p) => p[0] >= BOX.w, atX(BOX.w)], [(p) => p[0] <= BOX.e, atX(BOX.e)],
  [(p) => p[1] >= BOX.s, atY(BOX.s)], [(p) => p[1] <= BOX.n, atY(BOX.n)],
].reduce((ring, [inside, cross]) => (ring.length ? cut(ring, inside, cross) : ring), r);

// Douglas and Peucker: drop the points a line does not need.
function simplify(pts) {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay;
    const len = dx * dx + dy * dy;
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const t = len ? Math.max(0, Math.min(1, ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / len)) : 0;
      const d = Math.hypot(pts[i][0] - ax - t * dx, pts[i][1] - ay - t * dy);
      if (d > far) [far, at] = [d, i];
    }
    if (far > EPS) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

const out = [];
for (const ring of rings) {
  const c = clip(ring);
  if (c.length < 4 || area(c) < MIN_AREA) continue;
  // Split the closed ring in two, so that simplifying has two real ends to work between.
  const half = c.length >> 1;
  const s = [...simplify(c.slice(0, half + 1)).slice(0, -1), ...simplify([...c.slice(half), c[0]]).slice(0, -1)];
  let px = 0, py = 0;
  const flat = [];
  for (const [lon, lat] of s) {
    const x = Math.round((lon - BOX.w) / STEP), y = Math.round((BOX.n - lat) / STEP);
    if (flat.length && x === px && y === py) continue;
    flat.push(x - px, y - py);
    [px, py] = [x, y];
  }
  if (flat.length >= 8) out.push(flat);
}
out.sort((a, b) => b.length - a.length);
writeFileSync(new URL('../src/atlas-coast.mjs', import.meta.url), `// The coastline of the campaign map. Made by scripts/atlas-coast.mjs from Natural Earth's 1:50m land
// (public domain): do not edit by hand. Each ring is a run of steps, x then y, in units of ${STEP} degrees
// from the north-west corner of the box; a ring inside another (the Caspian) is water.
export const COAST_BOX = ${JSON.stringify(BOX).replace(/"/g, '')};
export const COAST_STEP = ${STEP};
export const COAST = [
${out.map((r) => `  [${r.join(',')}],`).join('\n')}
];
`);
console.log(`${out.length} rings, ${out.reduce((n, r) => n + r.length / 2, 0)} points`);
