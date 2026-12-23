// The campaign map and the lessons that point: every battle has its place, no pin hides another,
// and every lesson is short and has something to point at.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACTS, CAMPAIGN, TIPS, UNITS } from '../src/data.mjs';
import { COAST, COAST_BOX, COAST_STEP } from '../src/atlas-coast.mjs';
import { TIMELINE } from '../src/timeline.mjs';
import { actPlace, isTale, spread } from '../src/atlas.mjs';

test('every campaign battle has one place on the map, inside its edges', () => {
  for (const l of CAMPAIGN) {
    const e = TIMELINE.filter((t) => t.level === l.id);
    assert.equal(e.length, 1, `${l.name}: one place in the timeline`);
    const { lon, lat } = e[0];
    assert.ok(lon > COAST_BOX.w + 1 && lon < COAST_BOX.e - 1 && lat > COAST_BOX.s + 1 && lat < COAST_BOX.n - 1, `${l.name}: ${lon}, ${lat} is inside the map`);
    assert.equal(isTale(l.id), !!e[0].tale, `${l.name}: told as a tale on the map if it is one in the Chronicle`);
  }
  for (const a of ACTS) assert.ok(actPlace(a.levels).every(Number.isFinite), `${a.name}: has a place on the whole map`);
});

test('the coast is a set of closed shapes in a small file', () => {
  assert.ok(COAST.length > 20 && COAST_STEP > 0);
  assert.ok(readFileSync(new URL('../src/atlas-coast.mjs', import.meta.url)).length < 20_000, 'the coast stays small to download');
});

test('pins are eased apart until each can be pressed, and stay on the map', () => {
  // Every battle of the longest act fought in the same town, on a small map and a large one.
  const n = Math.max(...ACTS.map((a) => a.levels.length));
  for (const [w, h, gap] of [[366, 230, 40], [560, 600, 48]]) {
    const laid = spread(Array.from({ length: n }, () => ({ x: w / 2, y: h / 2 })), gap, w, h);
    for (const [i, a] of laid.entries()) {
      assert.ok(a.sx >= 26 && a.sx <= w - 26 && a.sy >= 26 && a.sy <= h - 26, 'on the map');
      for (const b of laid.slice(i + 1)) assert.ok(Math.hypot(a.sx - b.sx, a.sy - b.sy) > gap - 1, `${w}×${h}: two pins ${Math.hypot(a.sx - b.sx, a.sy - b.sy).toFixed(1)} px apart`);
    }
  }
});

test('a lesson says one short thing', () => {
  for (const [id, tip] of Object.entries(TIPS)) {
    assert.ok(tip.brief, `${id}: has a short line`);
    assert.ok(tip.brief.split(/\s+/).length <= 9, `${id}: at most nine words ("${tip.brief}")`);
    assert.ok(tip.text.length > tip.brief.length, `${id}: More says more`);
  }
});

test('every lesson that points has a real card or control to point at', () => {
  const main = readFileSync(new URL('../src/main.mjs', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const table = (name) => main.slice(main.indexOf(`const ${name} = {`), main.indexOf('};', main.indexOf(`const ${name} = {`)));
  const cards = [...table('LESSON_CARD').matchAll(/(\w+): '(\w+)'/g)];
  const places = [...table('LESSON_AT').matchAll(/(\w+): '([^']+)'/g)];
  assert.ok(cards.length > 10 && places.length > 8);
  for (const [, id, unit] of cards) assert.ok(TIPS[id] && UNITS[unit], `${id} points at a ${unit} card`);
  for (const [, id, sel] of places) {
    assert.ok(TIPS[id], `${id} is a lesson`);
    const mark = sel.startsWith('#') ? `id="${sel.slice(1)}"` : sel.slice(1, -1);
    assert.ok(html.includes(mark), `${id} points at ${sel}, which is on the page`);
  }
});
