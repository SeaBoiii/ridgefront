// Every menu screen, every tab and the main flows, checked in a real browser at desktop, tablet and
// phone sizes, on a fresh profile and on a late-game save full of stars, veterans and records.
// Run with `npm run test:ui` (it builds first). What it checks on every screen:
//   - nothing sticks out past the edge of the screen, unless it sits in a strip made to scroll;
//   - no text is cut off (an ellipsis is fine, except on titles, menu names, tabs and buttons);
//   - Back and the screen's main action are on screen and not covered by anything;
//   - on touch screens, everything you can press is at least 32 px each way;
//   - the title's logo, menu, links and footer never overlap;
//   - no script errors.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { CAMPAIGN, MAPS, DIFFICULTIES, UNITS, FACTIONS, SHORT_NAME, TRAINABLE } from '../src/data.mjs';
import { TRIALS } from '../src/trials.mjs';
import { ACHIEVEMENTS } from '../src/meta.mjs';
import { dailyChallenge, recentDays, utcDay, PRESETS } from '../src/challenges.mjs';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'laptop', width: 1280, height: 720 },
  { name: 'tablet', width: 768, height: 1024, touch: true },
  { name: 'phone-sideways', width: 844, height: 390, touch: true },
  // The same phone in its browser, with the address bar at the top.
  { name: 'phone-in-browser', width: 844, height: 340, touch: true },
  { name: 'phone-upright', width: 390, height: 844, touch: true },
  { name: 'small-phone', width: 360, height: 640, touch: true },
];

// A save from deep in the game: every battle won, trials and dailies done, a full retinue.
const today = utcDay();
const VETERAN = {
  stars: Object.fromEntries(CAMPAIGN.map((l) => [l.id, 3])),
  hardWins: Object.fromEntries(CAMPAIGN.slice(0, 6).map((l) => [l.id, true])),
  honours: Object.fromEntries(CAMPAIGN.map((l) => [l.id, [true, true]])),
  skirmish: Object.fromEntries(DIFFICULTIES.map((d) => [d.id, 12])),
  ruleWins: Object.fromEntries(PRESETS.map((p) => [p.id, true])),
  survivalBest: 48,
  survivalByMap: Object.fromEntries(MAPS.map((m, i) => [m.id, 10 + i])),
  trials: Object.fromEntries(TRIALS.map((t) => [t.id, { time: 512, at: 1 }])),
  dailies: Object.fromEntries(recentDays(today, 7).map((d) => {
    const ch = dailyChallenge(d);
    return [`${ch.day}|r${ch.ruleset}`, { won: true, stars: 3, time: 431, tries: 4 }];
  })),
  achievements: Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, 1])),
  veterans: [
    { name: 'Abd al-Rahman ibn Awf', type: 'blade', kills: 41, battles: 9, trait: 'ironclad' },
    { name: 'Dirar ibn al-Azwar', type: 'lancer', kills: 37, battles: 8, trait: 'slayer' },
    { name: 'Qa\'qa ibn Amr al-Tamimi', type: 'archer', kills: 29, battles: 1, trait: 'marksman' },
  ],
  fallen: Array.from({ length: 6 }, (_, i) => ({ name: `Fallen soldier ${i + 1}`, kills: 5 + i, battle: CAMPAIGN[i].name })),
  campaignDiff: 'hard',
  doctrine: 'mobile',
  gambit: 'forcedMarch',
  campaignCustomLineup: true,
  campaignLineup: ['blade', 'archer', 'shield', 'sapper', 'banner', 'horsearcher', 'ballista'],
  skirmishDoctrine: 'siege',
  skirmishGambit: 'ironDiscipline',
  // The road into the last act has been told, and the road's end seen: the act card replays both.
  seen: { 'road-7': true, epilogue: true },
  v: 2,
};
const PROFILES = {
  fresh: { settings: { tips: false, speeches: false }, progress: null },
  veteran: { settings: { tips: false, speeches: false }, progress: VETERAN },
  // Asks for the painted battlefield even where the browser has to imitate a graphics card.
  high: { settings: { tips: false, speeches: false, quality: 'high' }, progress: VETERAN },
};

// Screens, and the steps that reach each state. `tabs` visits every tab of the screen.
const SCREENS = ['campaign', 'council', 'battles', 'skirmish', 'daily', 'survival', 'muster', 'collection', 'history', 'armoury', 'multi', 'settings', 'howto', 'credits'];
// A new save meets the campaign and the collection; the other modes and the War Council open later.
const FRESH_SCREENS = ['campaign', 'battles', 'collection', 'armoury', 'multi', 'settings', 'howto'];

// ------------------------------------------------------------------ the in-page audit
function audit({ touch }) {
  const W = innerWidth;
  const H = innerHeight;
  const out = [];
  const modal = [...document.querySelectorAll('.modal:not([hidden])')].at(-1);
  const scope = modal ?? document.querySelector('.screen.active');
  if (!scope) return ['no screen is showing'];
  const label = (el) => {
    const cls = typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
    const words = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return `${el.id ? `#${el.id}` : el.tagName.toLowerCase()}${cls}${words ? ` "${words}"` : ''}`;
  };
  const shown = (el) => {
    if (el.closest('[hidden]')) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const inView = (r) => r.left >= -1 && r.top >= -1 && r.right <= W + 1 && r.bottom <= H + 1;
  // Something past the edge is fine if a box on screen scrolls it into view (a sideways strip, a
  // scrolling panel) or clips it away. A clipping box that is itself off screen passes the
  // question up to its own parents.
  const contained = (el, axis) => {
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const o = getComputedStyle(p)[axis];
      if (o === 'visible') continue;
      if (o === 'auto' || o === 'scroll') return inView(p.getBoundingClientRect());
      if (inView(p.getBoundingClientRect())) return true;
    }
    return false;
  };
  if (document.documentElement.scrollWidth > W + 1) out.push(`the page scrolls sideways (${document.documentElement.scrollWidth}px wide)`);

  const MUST_FIT = '.panel-head h2, .menu-btn > span, .tab-btn, .tab-btn > span, .cta, .back, .history-tabs .tab, .modal-card h2';
  for (const el of scope.querySelectorAll('*')) {
    if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) continue;
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    // Out past an edge, unless inside a strip or panel that scrolls (and is itself on screen).
    if ((r.left < -1 || r.right > W + 1) && !contained(el, 'overflowX')) out.push(`off the side of the screen: ${label(el)} [${Math.round(r.left)}..${Math.round(r.right)}]`);
    if ((r.top < -1 || r.bottom > H + 1) && !contained(el, 'overflowY')) out.push(`off the top or bottom: ${label(el)} [${Math.round(r.top)}..${Math.round(r.bottom)}]`);
    // Text cut off, or too small to read.
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (ownText && parseFloat(cs.fontSize) < 11.95) out.push(`text under 12 px (${parseFloat(cs.fontSize).toFixed(1)}): ${label(el)}`);
    const scrolls = (o) => o === 'auto' || o === 'scroll';
    if (el.matches(MUST_FIT)) {
      if (el.scrollWidth > el.clientWidth + 1) out.push(`label does not fit: ${label(el)} (${el.scrollWidth} > ${el.clientWidth})`);
    } else if (ownText && !scrolls(cs.overflowX)) {
      const clamped = cs.webkitLineClamp && cs.webkitLineClamp !== 'none';
      if (cs.overflowX !== 'visible' && cs.textOverflow !== 'ellipsis' && !clamped && el.scrollWidth > el.clientWidth + 1) out.push(`text cut off at the side: ${label(el)}`);
      if (cs.overflowY !== 'visible' && !scrolls(cs.overflowY) && !clamped && el.scrollHeight > el.clientHeight + 2) out.push(`text cut off below: ${label(el)}`);
    }
  }

  // Back and the main action: on screen, and nothing on top of them.
  const reachable = (el, what) => {
    if (!el) return;
    if (!shown(el)) return out.push(`${what} is not visible: ${label(el)}`);
    const r = el.getBoundingClientRect();
    if (!inView(r)) return out.push(`${what} is not fully on screen: ${label(el)}`);
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit || !(el === hit || el.contains(hit))) out.push(`${what} is covered by ${hit ? label(hit) : 'nothing'}`);
  };
  if (!modal) {
    reachable(scope.querySelector('.panel-head .back'), 'Back');
    reachable(scope.querySelector('.panel-foot .cta'), 'the main action');
    if (scope.id === 'screen-title') for (const b of scope.querySelectorAll('.menu-btn, .link-btn:not([hidden])')) if (!b.closest('[hidden]')) reachable(b, 'a menu button');
  } else for (const b of modal.querySelectorAll('.modal-actions button:not([hidden])')) {
    // A tall dialog may scroll; each button must be reachable once scrolled to.
    b.scrollIntoView({ block: 'nearest' });
    reachable(b, 'a dialog button');
  }

  // Touch: big enough to press. (Not the war map's pins: they are dense by nature, and the
  // timeline beside the map picks the same battles. Not links inside running text either.)
  if (touch) {
    const PRESSABLE = 'button, [role="tab"], select, a[href], label.toggle, .segmented label, .file-btn, input[type="checkbox"]:not([class])';
    for (const el of scope.querySelectorAll(PRESSABLE)) {
      if (!shown(el)) continue;
      if (el.matches('.toggle input, .segmented input, .war-pin, p a, li a')) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
      if (r.height < 31.5 || r.width < 31.5) out.push(`too small to tap (${Math.round(r.width)}×${Math.round(r.height)}): ${label(el)}`);
    }
  }

  // The title: logo, menu, links, footer text and the sound button never overlap.
  if (!modal && scope.id === 'screen-title') {
    const parts = [...scope.querySelectorAll('.logo-wrap, .tagline, .menu-btn, .link-btn:not([hidden]), .title-foot > span, .title-sound .icon-btn')].filter(shown);
    for (let i = 0; i < parts.length; i++) {
      for (let j = i + 1; j < parts.length; j++) {
        if (parts[i].contains(parts[j]) || parts[j].contains(parts[i])) continue;
        const a = parts[i].getBoundingClientRect();
        const b = parts[j].getBoundingClientRect();
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 2 && h > 2) out.push(`overlap on the title: ${label(parts[i])} and ${label(parts[j])}`);
      }
    }
  }
  return [...new Set(out)];
}

// ------------------------------------------------------------------ the harness
let server;
let base;
let browser;

before(async () => {
  server = spawn(process.execPath, [fileURLToPath(new URL('../scripts/preview.mjs', import.meta.url))], { env: { ...process.env, PORT: '0' } });
  base = await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => {
      const m = String(d).match(/(http:\/\/\S+)/);
      if (m) resolve(m[1]);
    });
    server.on('exit', (code) => reject(new Error(`preview server exited (${code}); run npm run build first`)));
  });
  // CHROMIUM_PATH points at an installed browser where Playwright's own cannot be downloaded. Text is
  // drawn with full hinting, its widest: a name that fits here fits on any screen.
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--font-render-hinting=full'] });
});

after(async () => {
  await browser?.close();
  server?.kill();
});

async function open(vp, profile, { on = browser, reducedMotion = 'reduce' } = {}) {
  const ctx = await on.newContext({
    viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.touch, hasTouch: !!vp.touch, reducedMotion, serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e).slice(0, 300)));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text().slice(0, 300)));
  const { settings, progress } = PROFILES[profile];
  await page.addInitScript(([s, p]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    localStorage.setItem('ridgefront.settings', JSON.stringify(s));
    if (p) localStorage.setItem('ridgefront.progress', JSON.stringify(p));
  }, [settings, progress]);
  await page.goto(base);
  await page.waitForSelector('#loading', { state: 'detached', timeout: 30000 }).catch(() => {});
  await page.waitForSelector('#screen-title.active', { timeout: 30000 });
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 10000 });
  return page;
}

const settle = (page) => page.waitForTimeout(150);
async function check(page, vp, what) {
  const issues = await page.evaluate(audit, { touch: !!vp.touch });
  const errors = page.errors.splice(0);
  assert.deepEqual([...issues, ...errors.map((e) => `script error: ${e}`)], [], `${vp.name} · ${what}`);
}
async function press(page, vp, selector) {
  const target = page.locator(selector).first();
  if (vp.touch) await target.tap();
  else await target.click();
  await settle(page);
}
async function goTo(page, screen) {
  // Back until the title (on a phone, Back first steps out of a campaign battle to its list).
  for (let i = 0; i < 3 && !(await page.locator('#screen-title.active').count()); i++) {
    await page.evaluate(() => document.querySelector('.screen.active .panel-head .back')?.click());
    await settle(page);
  }
  await page.waitForSelector('#screen-title.active');
  // The War Council opens from the campaign.
  if (screen === 'council') {
    await page.evaluate(() => document.querySelector('#screen-title [data-go="campaign"]').click());
    await page.waitForSelector('#screen-campaign.active');
    await page.evaluate(() => document.querySelector('#war-council .council-edit').click());
  } else await page.evaluate((s) => document.querySelector(`#screen-title [data-go="${s}"], [data-go="${s}"]`).click(), screen);
  // A new save's Start opens the first battle's briefing; its "View campaign" leads to the map.
  if (screen === 'campaign' && await page.locator('#brief-campaign:not([hidden])').count()) {
    await page.evaluate(() => document.querySelector('#brief-campaign').click());
  }
  await page.waitForSelector(`#screen-${screen}.active`);
  await settle(page);
}
// Visit every tab of the screen (Skirmish, Settings, Chronicle), checking each.
async function eachTab(page, vp, screen) {
  // Skirmish and Last Stand open on their first page: More options shows the rest.
  if (await page.locator(`#screen-${screen} .panel.quick .more-options:not([hidden])`).count()) await press(page, vp, `#screen-${screen} .more-options`);
  const tabs = page.locator(`#screen-${screen} .tabbar .tab-btn, #screen-${screen} .history-tabs .tab`);
  const n = await tabs.count();
  for (let i = 0; i < n; i++) {
    const tab = tabs.nth(i);
    const name = (await tab.textContent()).trim().replace(/\s+/g, ' ');
    if (vp.touch) await tab.tap();
    else await tab.click();
    await settle(page);
    assert.equal(await tab.getAttribute('aria-selected'), 'true', `${vp.name} · ${screen}: the "${name}" tab is marked selected`);
    if (await page.locator(`#screen-${screen} .tabbar`).count()) {
      const showing = await page.evaluate((s) => [...document.querySelectorAll(`#screen-${s} .tab-body > [class]`)].filter((p) => !p.hidden && /pane|set-group/.test(p.className)).length, screen);
      assert.equal(showing, 1, `${vp.name} · ${screen}: one page shows for "${name}"`);
    }
    await check(page, vp, `${screen} → ${name}`);
  }
}

for (const vp of VIEWPORTS) {
  for (const profile of ['veteran', 'fresh']) {
    describe(`${vp.name} (${vp.width}×${vp.height}) · ${profile} save`, () => {
      let page;
      before(async () => { page = await open(vp, profile); });
      after(async () => { await page?.context().close(); });

      test('title', async () => {
        await check(page, vp, 'title');
      });
      for (const screen of profile === 'veteran' ? SCREENS : FRESH_SCREENS) {
        test(screen, async () => {
          await goTo(page, screen);
          await check(page, vp, screen);
          if (['council', 'skirmish', 'survival', 'settings', 'history'].includes(screen)) await eachTab(page, vp, screen);
        });
      }
      if (profile === 'veteran') {
        test("the road between the acts, and the road's end", async () => {
          await goTo(page, 'campaign');
          // The last act's card replays its road, and the road's end.
          await page.evaluate(() => [...document.querySelectorAll('.act-card-road button')].find((b) => b.textContent === 'The road here').click());
          await page.waitForSelector('#road:not([hidden])');
          await page.waitForTimeout(400);
          await check(page, vp, 'the road into the last act');
          const go = page.locator('#road-actions .cta');
          assert.equal((await go.textContent()).trim(), 'March on', `${vp.name}: the road moves on with March on`);
          await page.keyboard.press('Escape');
          await settle(page);
          assert.ok(await page.locator('#road[hidden]').count(), `${vp.name}: Escape leaves the road`);
          assert.ok(await page.locator('#screen-campaign.active').count(), `${vp.name}: back on the campaign`);
          await page.evaluate(() => [...document.querySelectorAll('.act-card-road button')].find((b) => b.textContent === "The road's end").click());
          await page.waitForSelector('#road.epilogue:not([hidden])');
          await page.waitForTimeout(400);
          await check(page, vp, "the road's end");
          const choices = await page.locator('#road-actions button').allTextContents();
          assert.deepEqual(choices, ['See the Chronicle', 'Open the War Council', 'Finish'], `${vp.name}: the road's end offers the Chronicle, the War Council and the menu`);
          await press(page, vp, '#road-actions .cta');
          assert.ok(await page.locator('#screen-title.active').count(), `${vp.name}: Finish goes to the title`);
        });
      }
      if (profile !== 'veteran') {
        test('a new save: the other modes open as the campaign goes, and the War Council after it', async () => {
          await goTo(page, 'battles');
          for (const mode of ['skirmish', 'daily', 'survival', 'muster']) {
            await page.evaluate((m) => document.querySelector(`#screen-battles [data-go="${m}"]`).click(), mode);
            await settle(page);
            assert.ok(await page.locator('#screen-battles.active').count(), `${vp.name}: a locked ${mode} does not open`);
            assert.ok(await page.locator(`#screen-battles [data-go="${mode}"].locked`).count(), `${vp.name}: the ${mode} tile shows its lock`);
          }
          await goTo(page, 'campaign');
          assert.equal(await page.locator('#war-council .council-edit').count(), 0, `${vp.name}: no War Council before New Game+`);
          assert.equal(await page.locator('#war-council .diff-pill').count(), 3, `${vp.name}: the campaign's one choice is the difficulty`);
          await page.evaluate(() => document.querySelector('[data-go="council"]')?.click());
          assert.equal(await page.locator('#screen-council.active').count(), 0, `${vp.name}: the council screen stays shut`);
        });
        if (vp.width >= vp.height) {
          test('a first battle: a few controls, and one thing at a time', async () => {
            // With the speeches and tips on, as a new player has them.
            await page.evaluate(() => {
              const s = JSON.parse(localStorage.getItem('ridgefront.settings') ?? '{}');
              localStorage.setItem('ridgefront.settings', JSON.stringify({ ...s, speeches: true, tips: true }));
            });
            await page.reload();
            await page.waitForSelector('#screen-title.active', { timeout: 30000 });
            // Start, on a new save, opens battle 1's briefing directly.
            await page.evaluate(() => document.querySelector('#screen-title [data-go="campaign"]').click());
            await page.waitForSelector('#modal-brief:not([hidden])');
            assert.ok(await page.locator('#brief-campaign:not([hidden])').count(), `${vp.name}: the first briefing offers the campaign map`);
            assert.equal(await page.locator('#brief-diff .diff-pill').count(), 3, `${vp.name}: and the difficulty`);
            // A focused "bonus goals" button answers Enter itself: it never starts the battle.
            await page.locator('#brief-more').focus();
            await page.keyboard.press('Enter');
            await settle(page);
            assert.ok(await page.locator('#modal-brief:not([hidden])').count(), `${vp.name}: Enter on a focused button inside the briefing does not start the battle`);
            await page.evaluate(() => document.querySelector('#modal-brief:not([hidden]) .cta')?.click());
            const overlaps = [];
            for (let i = 0; i < 8; i++) {
              await page.waitForTimeout(700);
              overlaps.push(...await page.evaluate(() => {
                const vis = (sel) => [...document.querySelectorAll(sel)].filter((e) => {
                  const r = e.getBoundingClientRect();
                  const cs = getComputedStyle(e);
                  return r.width && r.height && !e.closest('[hidden]') && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05;
                }).map((e) => [e.id || e.className, e.getBoundingClientRect()]);
                const boxes = vis('#speech .speech-card, #tip, #coach-card, #announce, .tutorial-card, #objective, #water, .hud-chips');
                const out = [];
                for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
                  const [n1, r1] = boxes[a];
                  const [n2, r2] = boxes[b];
                  if (r1.left < r2.right && r2.left < r1.right && r1.top < r2.bottom && r2.top < r1.bottom) out.push(`${n1} over ${n2}`);
                }
                return out;
              }));
            }
            assert.deepEqual([...new Set(overlaps)], [], `${vp.name}: speech, tip and announcement never overlap`);
            // The first lesson stands over the Miner card and points at it; doing it moves on to the next.
            const lesson = () => page.evaluate(() => {
              const l = document.querySelector('#lesson:not([hidden])')?.getBoundingClientRect();
              const card = document.querySelector('.cards .card.taught');
              const c = card?.getBoundingClientRect();
              return l && c && { over: l.bottom <= c.top + 1 && l.left < c.right && l.right > c.left, inside: l.left >= 0 && l.right <= innerWidth && l.top >= 0, card: card.getAttribute('aria-label'), tally: document.querySelector('#lesson-n:not([hidden])')?.textContent ?? null };
            });
            const first = await lesson();
            assert.ok(first?.over && first.inside && /Miner/.test(first.card), `${vp.name}: the first lesson points at the Miner card (${JSON.stringify(first)})`);
            await page.locator('.cards .card').first().click();
            await page.waitForFunction(() => /Swordsman/.test(document.querySelector('.cards .card.taught')?.getAttribute('aria-label') ?? ''), null, { timeout: 15000 });
            await page.locator('.cards .card').nth(1).click();
            await page.waitForFunction(() => document.querySelector('#lesson-n')?.textContent === '1 of 5', null, { timeout: 5000 });
            assert.ok((await lesson())?.over, `${vp.name}: the second lesson points at the Swordsman card and counts`);
            const controls = await page.evaluate(() => [...document.querySelectorAll('.dock button, .topbar button')].filter((b) => {
              const r = b.getBoundingClientRect();
              return r.width && !b.closest('[hidden]') && getComputedStyle(b).visibility !== 'hidden';
            }).length);
            assert.ok(controls <= 8, `${vp.name}: battle 1 shows at most 8 controls (shows ${controls})`);
            // Paused, a training key spends nothing and queues nothing.
            await page.evaluate(() => document.querySelector('#pause-btn').click());
            await page.waitForSelector('#modal-pause:not([hidden])');
            const before = await page.evaluate(() => ({ gold: Math.floor(window.ridgefront.S.game.teams.player.gold), q: Object.values(window.ridgefront.S.game.teams.player.queues).reduce((a, x) => a + x.count, 0) }));
            await page.keyboard.press('Digit1');
            await page.keyboard.press('Digit2');
            await settle(page);
            const after = await page.evaluate(() => ({ gold: Math.floor(window.ridgefront.S.game.teams.player.gold), q: Object.values(window.ridgefront.S.game.teams.player.queues).reduce((a, x) => a + x.count, 0) }));
            assert.deepEqual(after, before, `${vp.name}: keys behind the pause menu do nothing`);
            assert.equal(await page.locator('.taught').count(), 1, `${vp.name}: one control is being taught`);
            await page.evaluate(() => document.querySelector('#modal-pause [data-act="quit"]').click());
            assert.equal(await page.locator('.taught, #lesson:not([hidden])').count(), 0, `${vp.name}: leaving the battle ends its lesson`);
          });
        }
        return;
      }

      test('Chronicle: a battle opens to its account and its sources', async () => {
        await goTo(page, 'history');
        await press(page, vp, '#history-tabs .tab >> nth=3');
        await press(page, vp, '#history-list .history-card >> nth=0');
        const cards = page.locator('#history-detail .battle-card');
        assert.ok(await cards.count(), `${vp.name}: a commander's battles are listed`);
        await press(page, vp, '#history-detail .battle-card summary >> nth=0');
        assert.ok(await cards.first().getByRole('link').first().isVisible(), `${vp.name}: an open battle shows a source to follow`);
        await check(page, vp, 'history → an open battle');
        await goTo(page, 'history');
      });

      if (vp.width <= 640) {
        test('Chronicle on a phone: Back steps from an entry to its list, then out', async () => {
          await goTo(page, 'history');
          await press(page, vp, '#history-tabs .tab >> nth=1');
          await press(page, vp, '#history-list .history-card >> nth=0');
          assert.ok(await page.locator('#history-detail').isVisible(), `${vp.name}: an entry opens full screen`);
          await page.evaluate(() => document.querySelector('#screen-history .panel-head .back').click());
          await settle(page);
          assert.ok(await page.locator('#screen-history.active #history-list').isVisible(), `${vp.name}: Back returns to the list`);
          await page.evaluate(() => document.querySelector('#screen-history .panel-head .back').click());
          await settle(page);
          assert.ok(await page.locator('#screen-collection.active').count(), `${vp.name}: Back again returns to the Collection`);
        });
      }

      test('campaign: pick a battle, read it, and come back', async () => {
        await goTo(page, 'campaign');
        await press(page, vp, '#levels .level:not(:disabled) >> nth=1');
        await check(page, vp, 'campaign → a battle');
        const phone = vp.width <= 640;
        const listShown = await page.locator('#screen-campaign .campaign-left').isVisible();
        assert.equal(listShown, !phone, `${vp.name}: ${phone ? 'a phone shows only the battle once picked' : 'the list stays beside the battle'}`);
        if (phone) {
          await press(page, vp, '#level-detail .detail-back');
          assert.ok(await page.locator('#screen-campaign .campaign-left').isVisible(), `${vp.name}: "‹ Act battles" returns to the list`);
          await press(page, vp, '#levels .level:not(:disabled) >> nth=0');
          await press(page, vp, '#screen-campaign .panel-head .back');
          assert.ok(await page.locator('#screen-campaign.active .campaign-left').isVisible(), `${vp.name}: Back steps out of a battle to the list first`);
        }
        // Every act, every trial. The battles' names on the map stay clear of what lies over it, and
        // the list shows every name whole.
        const covered = () => page.evaluate(() => {
          const over = (a, b) => Math.min(Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) > 0;
          const box = (sel) => document.querySelector(sel)?.getBoundingClientRect() ?? { width: 0 };
          const map = box('#atlas'), lids = { 'the button': box('#atlas-wide'), "the act's card": box('#act-card') };
          const names = [...document.querySelectorAll('.atlas-pin .pin-name')].filter((n) => n.offsetWidth).map((n) => [n.textContent, n.getBoundingClientRect()]);
          const bad = names.flatMap(([text, r]) => [
            ...Object.entries(lids).filter(([, l]) => l.width && over(r, l)).map(([lid]) => `${text} is under ${lid}`),
            // Its own margin may cross the edge, its letters may not.
            ...(r.left < map.left - 8 || r.right > map.right + 8 || r.top < map.top - 3 || r.bottom > map.bottom + 3 ? [`${text} runs off the map`] : []),
          ]);
          for (const e of document.querySelectorAll('#levels .level strong')) if (e.offsetWidth && e.scrollWidth > e.clientWidth + 1) bad.push(`${e.textContent} is cut short in the list`);
          return { bad, names: names.length };
        });
        const sideways = await page.locator('#atlas-switch').isVisible();
        const acts = await page.locator('#acts .act-tab').count();
        for (let i = 0; i < acts; i++) {
          await press(page, vp, `#acts .act-tab >> nth=${i}`);
          await check(page, vp, `campaign → act ${i + 1}`);
          if (sideways) {
            assert.deepEqual((await covered()).bad, [], `${vp.name}: act ${i + 1}, the list`);
            await press(page, vp, '#atlas-switch');
          }
          await page.waitForFunction(() => document.querySelector('#atlas.settled'));
          const seen = await covered();
          assert.ok(seen.names >= 4, `${vp.name}: act ${i + 1} names its battles on the map`);
          assert.deepEqual(seen.bad, [], `${vp.name}: act ${i + 1}, the map`);
          if (sideways) await press(page, vp, '#atlas-switch');
        }
        await press(page, vp, '#levels .level.trial >> nth=0');
        await check(page, vp, 'campaign → a trial');
        // A battle's epilogue sits in the details, never inside the pinned "March out" footer.
        if (phone) await press(page, vp, '#level-detail .detail-back');
        await press(page, vp, `#acts .act-tab >> nth=0`);
        await press(page, vp, '#levels .level:not(:disabled):not(.trial) >> nth=0');
        assert.equal(await page.locator('#level-detail .detail-foot p').count(), 0, `${vp.name}: the pinned footer holds only the button`);
      });

      test('lineup picker: take a unit out, put one in, and the keys follow the slots', async () => {
        await goTo(page, 'skirmish');
        if (await page.locator('#screen-skirmish .panel.quick .more-options:not([hidden])').count()) await press(page, vp, '#screen-skirmish .more-options');
        await press(page, vp, '[data-sk="lineup"]');
        const count = () => page.locator('#sk-lineup .slot:not(.empty):not(.fixed)').count();
        const before = await count();
        assert.ok(before >= 2, `${vp.name}: the skirmish lineup starts with units`);
        await press(page, vp, '#sk-lineup .slot:not(.empty):not(.fixed) >> nth=0');
        assert.equal(await count(), before - 1, `${vp.name}: picking a slot takes the unit out`);
        await press(page, vp, '#sk-lineup .pool-unit:not(.chosen):not(:disabled) >> nth=0');
        assert.equal(await count(), before, `${vp.name}: picking a unit puts it in`);
        const keys = await page.locator('#sk-lineup .slot kbd').allTextContents();
        assert.deepEqual(keys.slice(0, 3), ['1', '2', '3'], `${vp.name}: the slots carry the train keys in order`);
        await check(page, vp, 'skirmish lineup after changes');
      });

      test('daily challenge: into battle, pause, and back to the daily screen', async () => {
        await goTo(page, 'daily');
        await press(page, vp, '#sk-daily .daily-day >> nth=3');
        await check(page, vp, 'daily → an earlier day');
        await press(page, vp, '#daily-start');
        await page.waitForFunction(() => document.querySelector('.app').dataset.screen === 'battle', null, { timeout: 30000 });
        const brief = page.locator('#modal-brief:not([hidden]) .cta');
        const upright = vp.touch && vp.width < vp.height && vp.width <= 720;
        if (await brief.count()) {
          if (!upright) await check(page, vp, 'battle briefing');
          await brief.first().evaluate((b) => b.click());
        }
        await page.waitForTimeout(1500);
        if (vp.width >= vp.height) {
          const hud = await page.evaluate(() => [...document.querySelectorAll('.topbar, .dock, #pause-btn')].map((el) => {
            const r = el.getBoundingClientRect();
            return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 ? '' : el.className || el.id;
          }).filter(Boolean));
          assert.deepEqual(hud, [], `${vp.name}: the battle HUD fits the screen`);
          const hudIssues = await page.evaluate(() => {
            const out = [];
            const box = (el) => el.getBoundingClientRect();
            const dock = box(document.querySelector('.dock'));
            const horn = document.querySelector('#resolve-strip');
            if (!horn || horn.hidden) out.push('the war horn is not in the dock');
            else {
              const r = box(horn);
              if (r.top < dock.top - 1 || r.bottom > dock.bottom + 1) out.push('the war horn spills out of the dock');
              for (const b of horn.querySelectorAll('.horn-btn')) {
                const s = b.querySelector('span');
                if (s.scrollWidth > s.clientWidth + 1) out.push(`war-horn label cut off: ${s.textContent}`);
                const k = b.querySelector('kbd');
                const c = b.querySelector('small');
                if (k && getComputedStyle(k).display !== 'none' && box(c).right > box(k).left + 1) out.push(`${s.textContent}: its cost runs into its key`);
              }
            }
            // Every order and tool is whole: inside the window, its words inside it and clear of its key.
            for (const b of document.querySelectorAll('.order, .tool')) {
              const r = box(b);
              if (!r.width) continue;
              const words = b.textContent.trim().replace(/\s+/g, ' ');
              if (r.right > innerWidth - 4) out.push(`${words} runs off the screen (${Math.round(r.right)} of ${innerWidth})`);
              if (b.scrollWidth > b.clientWidth + 1) out.push(`${words} does not fit its button`);
            }
            for (const n of document.querySelectorAll('.card .name')) if (n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1) out.push(`unit card name cut off: ${n.textContent}`);
            const top = [...document.querySelectorAll('.topbar, .hud-stack > :not([hidden])')].filter((e) => getComputedStyle(e).display !== 'none').map(box);
            for (const r of top) if (r.bottom > dock.top + 1 && r.height) out.push('something at the top of the screen reaches into the dock');
            return out;
          });
          if (vp.height >= 600) assert.deepEqual(hudIssues, [], `${vp.name}: the dock, the war horn and the unit cards`);
          if (vp.touch) {
            // Touch: every battle control is big enough to press, nothing at the top reaches the
            // dock, and tapping a card trains without opening anything over the field.
            const touchIssues = await page.evaluate(() => {
              const out = [];
              const box = (el) => el.getBoundingClientRect();
              for (const b of document.querySelectorAll('.dock button, .topbar button')) {
                const r = box(b);
                if (!r.width || getComputedStyle(b).visibility === 'hidden' || b.closest('[hidden]') || b.closest('.forge-panel')) continue;
                if (r.width < 43.5 || r.height < 43.5) out.push(`too small to tap (${Math.round(r.width)}×${Math.round(r.height)}): ${b.id || b.className}`);
              }
              const dock = box(document.querySelector('.dock'));
              for (const e of document.querySelectorAll('.hud-stack, .topbar')) if (box(e).bottom > dock.top + 1) out.push(`${e.className} reaches into the dock`);
              return out;
            });
            assert.deepEqual(touchIssues, [], `${vp.name}: battle controls on touch`);
            await page.locator('.cards .card').nth(1).tap();
            await page.waitForTimeout(300);
            assert.equal(await page.locator('#inspect:not([hidden])').count(), 0, `${vp.name}: a tap on a card opens no panel over the field`);
          }
        }
        if (!upright) {
          // Every unit card shows a name and a price, at low gold too, with the wait for gold never
          // on top of the price, and a full accessible name.
          await page.evaluate(() => { window.ridgefront.S.game.teams.player.gold = 30; });
          await page.waitForTimeout(400);
          const cardIssues = await page.evaluate(() => {
            const out = [];
            const box = (el) => el.getBoundingClientRect();
            const shown = (el) => el && box(el).width > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
            for (const c of document.querySelectorAll('.cards .card')) {
              const label = c.getAttribute('aria-label') ?? '';
              if (!/^Train .+, \d+ gold$/.test(label)) out.push(`card accessible name: "${label}"`);
              const name = [...c.querySelectorAll('.name, .short')].find(shown);
              if (!name) out.push(`no name on the card: ${label}`);
              else if (name.scrollWidth > name.clientWidth + 1) out.push(`card name cut off: ${name.textContent}`);
              const cost = c.querySelector('.cost');
              if (!shown(cost)) out.push(`no price on the card: ${label}`);
              const eta = c.querySelector('.eta');
              if (shown(eta) && shown(cost)) {
                const a = box(eta);
                const b = box(cost);
                if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`the wait sits on the price: ${label}`);
              }
            }
            return out;
          });
          assert.deepEqual(cardIssues, [], `${vp.name}: every unit card shows a name and a price`);
          await page.evaluate(() => { window.ridgefront.S.game.teams.player.gold = 900; });
          // The price sits inside its card, not cut by the card's edge.
          const cut = await page.evaluate(() => [...document.querySelectorAll('.cards .card')].filter((c) => c.querySelector('.cost-row').getBoundingClientRect().bottom > c.getBoundingClientRect().bottom - 1).length);
          assert.equal(cut, 0, `${vp.name}: no card cuts off its price`);
          // On a phone, messages come one at a time, in a line under your walls' health.
          if (vp.height <= 520) {
            const notes = await page.evaluate(async () => {
              const g = window.ridgefront.S.game;
              for (const id of ['barracks', 'steel', 'armor']) g.emit({ type: 'researchDone', team: 'player', id });
              g.emit({ type: 'coastTowerLost', name: 'The west tower', x: 900 });
              await new Promise((r) => setTimeout(r, 400));
              const boxes = [...document.querySelectorAll('#toasts > *')].map((t) => t.getBoundingClientRect());
              return { n: boxes.length, bottom: Math.max(0, ...boxes.map((b) => b.bottom)), right: Math.max(0, ...boxes.map((b) => b.right)), pause: document.querySelector('#pause-btn').getBoundingClientRect().left };
            });
            assert.ok(notes.n === 1, `${vp.name}: one message at a time (${notes.n})`);
            assert.ok(notes.bottom <= 64 && notes.right <= notes.pause, `${vp.name}: messages keep to the top corner (${JSON.stringify(notes)})`);
          }
          // The Forge is a side panel (the field beside it stays clear); on a phone it takes the
          // dock's place, over nothing else. Either way a solo battle slows.
          // (A daily whose rules close the Forge has nothing to open.)
          const forgeOpen = await page.evaluate(() => !window.ridgefront.S.game.teams.player.noForge);
          await page.evaluate(() => { window.ridgefront.S.game.teams.player.gold = 900; document.querySelector('#forge-btn').click(); });
          await page.waitForTimeout(400);
          const forge = await page.evaluate(() => {
            const f = document.querySelector('#forge').getBoundingClientRect();
            const st = document.querySelector('#stage').getBoundingClientRect();
            const dock = document.querySelector('#dock').getBoundingClientRect();
            const list = document.querySelector('#forge-list').getBoundingClientRect();
            const tiles = [...document.querySelectorAll('#forge .tech')].map((t) => t.getBoundingClientRect());
            const cutPrice = [...document.querySelectorAll('#forge .tech')].filter((t) => t.querySelector('.tech-state').getBoundingClientRect().bottom > t.getBoundingClientRect().bottom).length;
            return {
              clearLeft: f.left - st.left, width: st.width, field: st.height, inDock: f.top >= dock.top - 1 && f.bottom <= dock.bottom + 1,
              whole: tiles.filter((t) => t.left >= list.left - 1 && t.right <= list.right + 1).length, low: Math.min(...tiles.map((t) => t.height)), cutPrice,
              close: document.querySelector('#forge-close').getBoundingClientRect().toJSON(),
            };
          });
          if (forgeOpen && vp.height <= 520) {
            assert.ok(forge.inDock, `${vp.name}: the Forge keeps to the dock, clear of the field, the clock and the minimap`);
            assert.ok(forge.whole >= 2 && forge.low >= 44, `${vp.name}: whole projects to tap (${forge.whole} showing, ${Math.round(forge.low)} px tall)`);
            assert.equal(forge.cutPrice, 0, `${vp.name}: every project shows its whole price`);
            assert.ok(forge.close.width >= 44 && forge.close.height >= 44, `${vp.name}: a Close button big enough to hit`);
          } else if (forgeOpen) assert.ok(forge.clearLeft >= forge.width * 0.45, `${vp.name}: the Forge leaves the left of the field clear (${Math.round(forge.clearLeft)} of ${Math.round(forge.width)} px)`);
          assert.ok(forge.field >= 230, `${vp.name}: the field keeps 230 px of height (${Math.round(forge.field)})`);
          const t0 = await page.evaluate(() => window.ridgefront.S.game.time);
          await page.waitForTimeout(1000);
          const ran = (await page.evaluate(() => window.ridgefront.S.game.time)) - t0;
          if (forgeOpen) assert.ok(ran < 0.5, `${vp.name}: the battle slows while the Forge is open (${ran.toFixed(2)} s in 1 s)`);
          await page.evaluate(() => document.querySelector('#forge-close').click());
          // The Hold banner moves by dragging it.
          await page.evaluate(() => {
            const { S, renderer } = window.ridgefront;
            const st = document.querySelector('#stage').getBoundingClientRect();
            S.game.setStance('player', 'hold');
            S.game.setHoldX('player', renderer.screenToWorld(st.width * 0.4, st.height * 0.5).x);
          });
          await page.waitForTimeout(200);
          const from = await page.evaluate(() => {
            const { renderer, S, laneY } = window.ridgefront;
            const foot = renderer.worldToScreen(S.game.teams.player.holdX, laneY(0.05));
            const st = document.querySelector('#stage').getBoundingClientRect();
            return { x: st.left + foot.x, y: st.top + foot.y - 20, hx: S.game.teams.player.holdX };
          });
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(from.x + 60, from.y, { steps: 4 });
          await page.mouse.move(from.x + 120, from.y, { steps: 4 });
          await page.mouse.up();
          await page.waitForTimeout(200);
          const hx = await page.evaluate(() => window.ridgefront.S.game.teams.player.holdX);
          assert.ok(hx > from.hx + 40, `${vp.name}: dragging the Hold banner moves the line (${Math.round(from.hx)} → ${Math.round(hx)})`);
        }
        await page.evaluate(() => document.querySelector('#pause-btn').click());
        await page.waitForSelector('#modal-pause:not([hidden])');
        if (upright) {
          // An upright phone is asked to turn sideways for the battle itself.
          assert.ok(await page.locator('.rotate-hint').isVisible(), `${vp.name}: an upright phone is asked to turn sideways in battle`);
        } else await check(page, vp, 'pause menu');
        await page.evaluate(() => document.querySelector('#modal-pause [data-act="quit"]').click());
        await page.waitForSelector('#screen-daily.active', { timeout: 15000 });
        await check(page, vp, 'daily, after leaving the battle');
      });
    });
  }
}

// Which units a battle deals changes from day to day, so every unit's name is tried on the cards,
// at the widths between the checked sizes too: eight cards on a small laptop are the tightest.
describe('unit cards', () => {
  test('every unit name fits its card, whatever the line-up and the window', async () => {
    const vp = { name: 'laptop', width: 1280, height: 720 };
    const page = await open(vp, 'veteran');
    await goTo(page, 'daily');
    await press(page, vp, '#daily-start');
    await page.waitForFunction(() => document.querySelector('.app').dataset.screen === 'battle', null, { timeout: 30000 });
    await page.evaluate(() => document.querySelector('#modal-brief:not([hidden]) .cta')?.click());
    await page.waitForTimeout(600);
    const full = [...new Set(TRAINABLE.flatMap((t) => [UNITS[t].name, ...Object.values(FACTIONS).map((f) => f.names?.[t] ?? UNITS[t].name)]))];
    const names = { '.short': TRAINABLE.map((t) => SHORT_NAME[t]), '.name': full };
    for (const width of [1110, 1180, 1240, 1280, 1366, 1600, 1920]) {
      await page.setViewportSize({ width, height: 720 });
      await page.waitForTimeout(150);
      const cut = await page.evaluate((lists) => {
        const card = document.querySelector('.cards .card:nth-child(2)');
        const out = [];
        for (const [cls, list] of Object.entries(lists)) {
          const el = card.querySelector(cls);
          if (getComputedStyle(el).display === 'none') continue;
          for (const text of list) {
            el.textContent = text;
            if (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1) out.push(`${text}: ${el.scrollWidth} px in ${el.clientWidth}`);
          }
        }
        return out;
      }, names);
      assert.deepEqual(cut, [], `${width} px wide: names cut off`);
    }
    await page.context().close();
  });
});

// A card pressed too soon is not refused: it waits its turn, one at a time, and can be called off.
describe('next in line', () => {
  for (const vp of [{ name: 'laptop', width: 1280, height: 720 }, { name: 'phone, sideways', width: 844, height: 390, touch: true }]) {
    test(`${vp.name}: a unit there is no gold for yet is marked Next, and trained when there is`, async () => {
      const page = await open(vp, 'veteran');
      await goTo(page, 'skirmish');
      await press(page, vp, '#skirmish-start');
      await page.waitForFunction(() => document.querySelector('.app').dataset.screen === 'battle', null, { timeout: 30000 });
      await page.evaluate(() => document.querySelector('#modal-brief:not([hidden]) .cta')?.click());
      await page.waitForTimeout(400);
      const purse = (gold) => page.evaluate((n) => { window.ridgefront.S.game.teams.player.gold = n; }, gold);
      const state = () => page.evaluate(() => {
        const { S } = window.ridgefront;
        return {
          next: S.nextUp,
          tagged: [...document.querySelectorAll('.card')].flatMap((c, i) => (c.querySelector('.next-tag').hidden ? [] : [S.lineup[i]])),
          queued: Object.fromEntries(S.lineup.map((t) => [t, S.game.teams.player.queues[t].count])),
        };
      });
      const [one, two] = await page.evaluate(() => { const { S } = window.ridgefront; S.game.teams.player.incomeMult = 0; return S.lineup.filter((t) => t !== 'miner').slice(0, 2); });
      const card = (t) => page.evaluate((x) => window.ridgefront.S.lineup.indexOf(x) + 1, t).then((n) => `.cards .card:nth-child(${n})`);
      await purse(0);
      await press(page, vp, await card(one));
      await press(page, vp, await card(two));
      await press(page, vp, await card(two));
      await page.waitForTimeout(200);
      let s = await state();
      assert.deepEqual([s.next, s.tagged], [two, [two]], 'one at a time, and pressing again keeps it');
      assert.equal(s.queued[two], 0);
      await page.evaluate((sel) => document.querySelector(sel).click(), `${await card(two)} .next-tag`);
      await page.waitForTimeout(200);
      s = await state();
      assert.deepEqual([s.next, s.tagged], [null, []], 'the tag calls it off');
      await press(page, vp, await card(one));
      await purse(5000);
      await page.waitForFunction((t) => window.ridgefront.S.game.teams.player.queues[t].count === 1, one, { timeout: 5000 });
      await page.waitForTimeout(200);
      s = await state();
      assert.deepEqual([s.next, s.tagged], [null, []], 'once, not for ever');
      assert.equal(s.queued[one], 1);
      await page.context().close();
    });
  }
});

// Added to the Home Screen there is no address bar, and the page runs under the phone's clock and
// camera: nothing may be left as an empty strip up there, and nothing may be hidden by them.
describe('installed app', () => {
  for (const vp of [
    { name: 'installed, upright', width: 393, height: 852, touch: true, insets: { top: 59, bottom: 34 } },
    { name: 'installed, sideways', width: 852, height: 393, touch: true, insets: { left: 59, right: 59, bottom: 21 } },
    { name: 'installed, small and sideways', width: 667, height: 375, touch: true, insets: {} },
  ]) {
    test(`${vp.name}: the title uses the whole screen`, async () => {
      const page = await open(vp, 'veteran');
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: vp.insets });
      await settle(page);
      await check(page, vp, 'title');
      const top = await page.evaluate(() => {
        const band = getComputedStyle(document.querySelector('.title-screen'), '::before');
        return { band: band.borderBottomWidth, app: document.querySelector('#app').clientHeight, tall: innerHeight, sound: document.querySelector('.title-sound').getBoundingClientRect().top };
      });
      assert.equal(top.band, '0px', 'no dark band across the top');
      assert.equal(top.app, top.tall, 'the page is as tall as the screen');
      const inset = vp.insets.top ?? 0;
      assert.ok(top.sound >= inset && top.sound <= Math.max(8, inset) + 4, `the sound button sits right under the clock (${top.sound} px, clock ${inset} px)`);
      await goTo(page, 'campaign');
      await check(page, vp, 'campaign');
      await page.context().close();
    });
  }
});

// The painted battlefield (WebGL2). Every test above asks for reduced motion, which leaves it off, so
// it is checked here on its own: that it draws a battle, and that a lost graphics card costs nothing
// but the effects.
describe('painted light', () => {
  const vp = { name: 'desktop', width: 1280, height: 720 };
  let painted;
  before(async () => {
    painted = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });
  });
  after(() => painted?.close());

  // How much the picture on screen varies, over a coarse grid: a blank or black field gives next to none.
  const picture = (page) => page.evaluate(() => {
    const { renderer, S } = window.ridgefront;
    renderer.render(S.game ?? S.attract, 1 / 60, null);
    const shown = renderer.painted ? renderer.gl.canvas : document.querySelector('#stage');
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 18;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(shown, 0, 0, 32, 18);
    const px = g.getImageData(0, 0, 32, 18).data;
    const lum = [];
    for (let i = 0; i < px.length; i += 4) lum.push(px[i] * 0.3 + px[i + 1] * 0.6 + px[i + 2] * 0.1);
    const mean = lum.reduce((x, y) => x + y, 0) / lum.length;
    return { painted: renderer.painted, mean, spread: Math.sqrt(lum.reduce((x, y) => x + (y - mean) ** 2, 0) / lum.length) };
  });
  const isPicture = (p, what) => assert.ok(p.mean > 20 && p.mean < 235 && p.spread > 10, `${what} is a picture, not a blank (mean ${p.mean.toFixed(1)}, spread ${p.spread.toFixed(1)})`);

  test('a battle is drawn by the compositor, and goes on without it', async () => {
    const page = await open(vp, 'high', { on: painted, reducedMotion: 'no-preference' });
    await goTo(page, 'campaign');
    await page.evaluate(() => document.querySelector('#screen-campaign.active .cta, #campaign-detail .cta').click());
    await page.waitForFunction(() => window.ridgefront.S.game && window.ridgefront.renderer.painted, null, { timeout: 30000 });
    isPicture(await picture(page), 'the painted battle');

    await page.evaluate(() => {
      window.lose = window.ridgefront.renderer.gl.gl.getExtension('WEBGL_lose_context');
      window.lose.loseContext();
    });
    await page.waitForFunction(() => !window.ridgefront.renderer.painted, null, { timeout: 30000 });
    const plain = await picture(page);
    assert.equal(plain.painted, false, 'without a graphics card the field is drawn in plain 2D');
    isPicture(plain, 'the plain battle');
    assert.ok(await page.evaluate(() => document.querySelector('.scene-gl').hidden && document.querySelector('.scene-over').hidden), 'the dead layers are out of the way');

    await page.evaluate(() => window.lose.restoreContext());
    await page.waitForFunction(() => window.ridgefront.renderer.painted, null, { timeout: 30000 });
    isPicture(await picture(page), 'the battle once the card is back');
    assert.deepEqual(page.errors, [], 'no script errors');
    await page.context().close();
  });
});

// Installed once, the game must start with no connection: every module and the art of the first
// screens come from the service worker's shell.
describe('offline start', () => {
  test('after one visit, the game starts offline', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'allow', reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
    await page.goto(base);
    await page.waitForSelector('#screen-title.active', { timeout: 30000 });
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
      return !!reg.active;
    });
    await ctx.setOffline(true);
    await page.reload();
    await page.waitForSelector('#screen-title.active', { timeout: 20000 });
    assert.deepEqual(errors, [], 'no script errors offline');
    await ctx.close();
  });
});
