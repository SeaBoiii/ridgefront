// The living backdrops, the lighting and the quality steps, as far as they can be checked without a
// browser: the data for every map, the masks that say what may move, the shared sprite sheets, and
// the governor that keeps the game smooth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, CAMPAIGN } from '../src/data.mjs';
import { Game } from '../src/sim/game.mjs';
import { Renderer } from '../src/render/renderer.mjs';
import { BATTLES, HISTORY } from '../src/history.mjs';
import { SCENERY, sceneryOf, skylineAt, inside, buildMask } from '../src/render/scenery.mjs';
import { buildNoise, WEATHER } from '../src/render/gl/compositor.mjs';
import { SpriteBatch, rgba, STRIDE } from '../src/render/gl/sprites.mjs';
import * as shaders from '../src/render/gl/shaders.mjs';
import { Sheets } from '../src/render/sheets.mjs';
import { Governor, STEPS } from '../src/render/quality.mjs';

const maps = Object.values(MAPS);

test('every battlefield says where its light, sky and water are', () => {
  for (const map of maps) {
    assert.ok(SCENERY[map.id], `${map.id} has scenery of its own`);
    const sc = sceneryOf(map);
    assert.ok(sc.dir === 1 || sc.dir === -1, `${map.id}: light from one side`);
    assert.equal(sc.sunColor.length, 3);
    assert.equal(sc.ambient.length, 3);
    assert.ok(sc.shade.a > 0 && sc.shade.a < 0.7, `${map.id}: a shadow you can see through`);
    assert.ok(sc.sky.length >= 2 && sc.sky[0][0] === 0 && sc.sky.at(-1)[0] === 1, `${map.id}: a skyline from edge to edge`);
    for (let i = 1; i < sc.sky.length; i++) assert.ok(sc.sky[i][0] >= sc.sky[i - 1][0], `${map.id}: skyline runs left to right`);
    for (const poly of sc.water ?? []) {
      assert.ok(poly.length >= 3);
      for (const [x, y] of poly) assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1, `${map.id}: water inside the painting`);
    }
  }
});

test('a map nobody has described still gets daylight', () => {
  const sc = sceneryOf({ id: 'nowhere' });
  assert.equal(sc.ambient.length, 3);
  assert.ok(sc.sky.length >= 2);
  assert.ok(sc.shade.a > 0);
});

test('skyline and outlines', () => {
  assert.equal(skylineAt([[0, 0.2], [1, 0.4]], 0.5).toFixed(3), '0.300');
  const square = [[0.2, 0.2], [0.8, 0.2], [0.8, 0.8], [0.2, 0.8]];
  assert.ok(inside(square, 0.5, 0.5));
  assert.ok(!inside(square, 0.1, 0.5));
});

test('the mask moves sky, leaves and water, and leaves rock alone', () => {
  const w = 40;
  const h = 40;
  const px = new Uint8Array(w * h * 4);
  const paint = (x0, y0, x1, y1, [r, g, b]) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px.set([r, g, b, 255], (y * w + x) * 4);
  };
  paint(0, 0, 40, 16, [190, 205, 225]);   // sky
  paint(0, 16, 20, 40, [120, 95, 75]);    // rock
  paint(20, 16, 30, 40, [60, 120, 40]);   // leaves
  paint(30, 16, 40, 40, [110, 150, 180]); // river
  const scenery = { sky: [[0, 0.4], [1, 0.4]], sun: [0.5, 0], water: [[[0.7, 0.42], [1, 0.42], [1, 0.74], [0.7, 0.74]]] };
  const mask = buildMask(px, w, h, scenery);
  const at = (x, y) => [...mask.slice((y * w + x) * 4, (y * w + x) * 4 + 3)];
  assert.ok(at(8, 5)[2] > 230, 'the sky drifts');
  assert.deepEqual(at(8, 24), [0, 0, 0], 'rock stands still');
  assert.ok(at(25, 24)[1] > 200 && at(25, 24)[2] === 0, 'leaves stir');
  assert.ok(at(35, 24)[0] > 200, 'water runs');
  assert.equal(at(35, 38)[0], 0, 'nothing moves where the ground covers it');
});

test('the noise repeats without a seam and uses its whole range', () => {
  const n = 64;
  const noise = buildNoise(n, 7);
  assert.equal(noise.length, n * n * 4);
  assert.deepEqual(noise, buildNoise(n, 7), 'the same every time');
  for (let c = 0; c < 3; c++) {
    let lo = 255;
    let hi = 0;
    let seam = 0;
    let step = 0;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = noise[(y * n + x) * 4 + c];
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      seam += Math.abs(noise[y * n * 4 + c] - noise[(y * n + n - 1) * 4 + c]);
      step += Math.abs(noise[(y * n + 1) * 4 + c] - noise[y * n * 4 + c]);
    }
    assert.ok(lo < 6 && hi > 249, `channel ${c} runs from dark to light`);
    assert.ok(seam < step * 2.5 + n, `channel ${c} joins up at the edge`);
  }
});

test('colours are read once and read right', () => {
  assert.deepEqual(rgba('#fff'), [1, 1, 1, 1]);
  assert.deepEqual(rgba('#ff0000').slice(0, 3), [1, 0, 0]);
  assert.deepEqual(rgba('rgba(0, 255, 0, 0.5)'), [0, 1, 0, 0.5]);
  assert.equal(rgba('#ff0000'), rgba('#ff0000'));
});

test('a sprite batch never overruns', () => {
  const b = new SpriteBatch(3);
  for (let i = 0; i < 5; i++) b.push(i, 0, 1, 0, [1, 1, 1, 1], 1, 0, 0, 0, 1);
  assert.equal(b.n, 3);
  assert.equal(b.data[STRIDE * 2], 2);
  b.clear();
  assert.equal(b.n, 0);
});

test('every kind of weather the maps ask for is drawn', () => {
  for (const map of maps) if (map.weather && !['none', 'mist'].includes(map.weather)) // mist is part of the backdrop
    assert.ok(WEATHER[map.weather], `${map.id}: ${map.weather}`);
  const ids = Object.values(WEATHER).map((w) => w.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('the shaders are whole', () => {
  for (const [name, src] of Object.entries(shaders)) {
    if (typeof src !== 'string') continue;
    assert.ok(src.startsWith('#version 300 es'), `${name} starts with its version`);
    assert.equal(src.split('{').length, src.split('}').length, `${name} closes what it opens`);
    assert.ok(!src.includes('undefined') && !src.includes('NaN'), name);
  }
});

const paper = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) });

test('soldiers share sheets, and a place goes to the next man once it is free', () => {
  const sh = new Sheets(paper);
  sh.next();
  const men = Array.from({ length: 60 }, (_, i) => ({ i }));
  const slots = men.map((m) => sh.place(m, 150, 120));
  assert.ok(sh.pages.length <= 3, `${sh.pages.length} sheets for sixty men`);
  const seen = new Set(slots.map((s) => `${s.page.index}:${s.x}:${s.y}`));
  assert.equal(seen.size, 60, 'no two men share a place');
  for (const s of slots) assert.ok(s.x + s.w <= s.page.w && s.y + s.h <= s.page.h);
  // Ten fall; the rest are still drawn every frame.
  for (let f = 0; f < 8; f++) {
    sh.next();
    for (const s of slots.slice(10)) s.used = sh.frame;
  }
  const recruit = {};
  const s = sh.place(recruit, 150, 120);
  assert.ok(slots.slice(0, 10).includes(s), 'the recruit takes a fallen man’s place');
  assert.equal(s.owner, recruit);
  assert.ok(sh.pages.length <= 3);
});

test('sheets never pile up when the zoom keeps changing', () => {
  const sh = new Sheets(paper);
  for (let f = 0; f < 200; f++) {
    sh.next();
    for (let i = 0; i < 40; i++) sh.place({}, 100 + (f % 50) * 5, 90 + (f % 50) * 4);
  }
  assert.ok(sh.pages.length <= 14, `${sh.pages.length} sheets`);
});

const run = (g, ms, seconds) => {
  const steps = [];
  for (let t = 0; t < seconds * 1000; t += ms) if (g.frame(ms)) steps.push([Math.round(t / 1000), g.step]);
  return steps;
};

test('the governor leaves a smooth machine at full quality', () => {
  const g = new Governor({ dpr: 2 });
  assert.deepEqual(run(g, 16.7, 60), []);
  assert.equal(g.step, 0);
  const fast = new Governor({ dpr: 2 });
  assert.deepEqual(run(fast, 8.3, 60), [], 'and a 120 Hz one');
});

test('the governor steps down when frames stay slow, further when they are very slow', () => {
  const g = new Governor({ dpr: 2 });
  run(g, 30, 4);
  assert.equal(g.step, 1);
  const crawl = new Governor({ dpr: 2 });
  run(crawl, 90, 4);
  assert.ok(crawl.step >= 2, `step ${crawl.step}`);
  run(crawl, 90, 30);
  assert.equal(crawl.step, STEPS.length - 1, 'all the way down in the end');
});

test('one hitch changes nothing', () => {
  const g = new Governor({ dpr: 2 });
  run(g, 16.7, 5);
  for (let i = 0; i < 6; i++) g.frame(120);
  g.frame(900); // the tab was away
  run(g, 16.7, 5);
  assert.equal(g.step, 0);
});

test('the governor climbs back, and waits longer after a climb that failed', () => {
  const g = new Governor({ step: 1, dpr: 2 });
  assert.equal(g.step, 1);
  const up = run(g, 16.7, 25);
  assert.equal(up.length, 1);
  assert.equal(g.step, 0);
  run(g, 32, 3.2); // full quality was too much
  assert.equal(g.step, 1);
  assert.deepEqual(run(g, 16.7, 25), [], 'no second try so soon');
  assert.equal(run(g, 16.7, 20).length, 1, 'but later there is one');
});

test('steps that would change nothing on this screen are skipped', () => {
  const g = new Governor({ dpr: 1 });
  run(g, 40, 4);
  assert.equal(STEPS[g.step].painted, false, 'on a screen of one pixel per pixel the next step is plain 2D');
});

test('an enemy champion is announced where he stands, and the ground still shakes', () => {
  // Hormozd leads a battle; the Ifrit is a champion wherever he appears.
  for (const type of ['hormozd', 'warlord']) {
    const game = new Game({ mode: 'campaign', levelDef: CAMPAIGN[3], seed: 7 });
    game.drainEvents();
    const [champion] = game.spawnGroup('enemy', [type], true);
    const events = game.drainEvents().filter((e) => e.type === 'boss');
    assert.equal(events.length, 1, `${type} takes the field as a champion`);
    // Only what the event touches: there is no canvas here.
    const shakes = [];
    const renderer = Object.assign(Object.create(Renderer.prototype), {
      game, now: 0, alerts: [], cam: { x: 0 }, view: { w: 900 }, fx: { shake: (n) => shakes.push(n) },
    });
    renderer.handleEvents(events);
    assert.deepEqual(renderer.alerts.map((a) => [a.label, a.x]), [['Enemy champion arrives!', champion.x]]);
    assert.equal(shakes.length, 1);
  }
});

test('every battle and commander in the Chronicle names its sources', () => {
  for (const x of [...HISTORY, ...BATTLES]) {
    assert.ok(x.sources?.length >= 1, `${x.id} has a source`);
    for (const s of x.sources) {
      assert.ok(s.title.length > 12, `${x.id}: ${s.title}`);
      assert.match(s.url, /^https:\/\//, `${x.id}: ${s.url}`);
    }
    assert.equal(new Set(x.sources.map((s) => s.title)).size, x.sources.length, `${x.id} cites nothing twice`);
  }
  // One address, one work: a link must not stand for two different books.
  const works = new Map();
  for (const x of [...HISTORY, ...BATTLES]) {
    for (const s of x.sources) {
      const work = s.title.replace(/[,:;(].*$/, '').replace(/^Al-Baladhuri$/i, 'al-Baladhuri');
      const had = works.get(s.url);
      assert.ok(!had || had === work, `${s.url} is cited as ${had} and as ${work}`);
      works.set(s.url, work);
    }
  }
});
