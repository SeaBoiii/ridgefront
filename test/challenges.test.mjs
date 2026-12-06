import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.mjs';
import { UNITS } from '../src/data.mjs';
import { PRESETS, RULES, dailyChallenge, recentDays, recordDaily, dailyRecord, applyPreset, VANGUARD_CAP, DEPLETED_GOLD } from '../src/challenges.mjs';

test('the daily challenge is the same for everyone on a day and changes from day to day', () => {
  const a = dailyChallenge('2026-12-06');
  assert.deepEqual(dailyChallenge('2026-12-06'), a);
  assert.match(a.code, /^20261206-R1-/);
  assert.ok(RULES.includes(a.preset));
  const days = recentDays('2026-12-06', 30).map(dailyChallenge);
  assert.ok(new Set(days.map((d) => d.seed)).size === 30, 'each day has its own seed');
  assert.ok(new Set(days.map((d) => d.preset)).size >= 3, 'the rules vary');
  for (const d of days) assert.ok(d.difficulty !== 'warlord' && !(d.preset === 'vanguard' && d.difficulty === 'veteran'), 'every day stays winnable');
});

test('the last seven days, newest first, across a month and a year', () => {
  assert.deepEqual(recentDays('2027-01-02', 4), ['2027-01-02', '2027-01-01', '2026-12-31', '2026-12-30']);
  assert.equal(recentDays('2026-12-06').length, 7);
});

test('each preset changes the rules it says it does', () => {
  const make = (preset) => new Game({ mode: 'skirmish', mapId: 'sunscar', difficulty: 'soldier', faction: 'persian', seed: 3, preset });
  assert.equal(PRESETS[0].id, 'standard');
  const std = make('standard');
  assert.equal(std.preset, null);

  const nocav = make('nocav');
  nocav.teams.player.gold = 5000;
  assert.equal(nocav.train('player', 'lancer').reason, 'locked');
  assert.ok(nocav.train('player', 'shield').ok);

  const van = make('vanguard');
  van.teams.player.gold = 99999;
  for (let i = 0; i < VANGUARD_CAP - 1; i++) van.spawn('player', 'blade', 300 + i * 10);
  assert.ok(van.train('player', 'blade').ok, 'the twelfth place is free');
  assert.equal(van.train('player', 'archer').reason, 'pop');
  assert.ok(van.train('player', 'miner').ok, 'miners do not count against the vanguard');

  const costly = make('costly');
  assert.equal(costly.costOf('player', 'catapult'), UNITS.catapult.cost * 2);
  assert.equal(costly.costOf('player', 'blade'), UNITS.blade.cost);
  assert.equal(costly.teams.enemy.fortress.maxHp, std.teams.enemy.fortress.maxHp * 1.5);
  costly.teams.player.gold = UNITS.catapult.cost * 2;
  assert.ok(costly.train('player', 'catapult').ok);
  assert.equal(costly.teams.player.gold, 0);
  costly.cancel('player', 'catapult');
  assert.equal(costly.teams.player.gold, UNITS.catapult.cost * 2, 'a cancelled unit refunds what it cost');

  const dep = make('depleted');
  assert.deepEqual(dep.mines.filter((m) => m.id <= 1).map((m) => m.gold), [DEPLETED_GOLD, DEPLETED_GOLD]);
  assert.ok(dep.mines.find((m) => m.rich).gold > DEPLETED_GOLD);

  // Presets never touch the campaign.
  const camp = new Game({ mode: 'campaign', level: 3, seed: 1, preset: 'nocav' });
  assert.equal(camp.preset, null);
  assert.equal(typeof applyPreset, 'function');
});

test('daily records keep the best result and count the tries', () => {
  const p = {};
  const ch = dailyChallenge('2026-12-06');
  recordDaily(p, ch, { victory: false });
  assert.equal(dailyRecord(p, ch).tries, 1);
  assert.equal(dailyRecord(p, ch).won, false);
  assert.ok(recordDaily(p, ch, { victory: true, stars: 2, time: 600 }).best);
  assert.ok(!recordDaily(p, ch, { victory: true, stars: 1, time: 300 }).best);
  assert.ok(recordDaily(p, ch, { victory: true, stars: 2, time: 500 }).best);
  assert.deepEqual(dailyRecord(p, ch), { won: true, stars: 2, time: 500, tries: 4 });
});

test('every challenge rule can be won by a competent commander', () => {
  for (const preset of RULES) {
    const results = [];
    for (let seed = 1; seed <= 3 && !results.includes('victory'); seed++) {
      const g = new Game({ mode: 'skirmish', mapId: 'sunscar', difficulty: 'recruit', faction: 'persian', seed, preset, autoplayer: true });
      for (let t = 0; t < 2400 && g.status === 'playing'; t += 0.25) {
        g.tick(0.25);
        g.events.length = 0;
      }
      results.push(g.status);
    }
    assert.ok(results.includes('victory'), `${preset} never won: ${results.join(', ')}`);
  }
});
