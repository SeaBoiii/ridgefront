import assert from 'node:assert/strict';
import test from 'node:test';
import { ACHIEVEMENTS, PALETTES, EMBLEMS, BANNERS, CLOTHS, COATS, checkAchievements, unlocked, applyPalette, researchAvailable, rewardOf } from '../src/meta.mjs';
import { CAMPAIGN, CORE_LEVELS, TEAM_COLORS, TRAINABLE } from '../src/data.mjs';

const fresh = () => ({ stars: {}, achievements: {}, counters: {}, fronts: {} });

test('every cosmetic is unlocked by a real achievement, and the defaults are free', () => {
  const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
  for (const item of [...PALETTES, ...EMBLEMS, ...BANNERS, ...CLOTHS, ...COATS]) if (item.unlock) assert.ok(ids.has(item.unlock), `${item.name} needs unknown ${item.unlock}`);
  for (const list of [PALETTES, EMBLEMS, BANNERS, CLOTHS, COATS]) assert.ok(unlocked(fresh(), list[0]));
  assert.equal(unlocked(fresh(), PALETTES.find((p) => p.id === 'gilded')), false);
});

test('battle summaries and lifetime tallies earn achievements once', () => {
  const p = fresh();
  const base = { mode: 'campaign', levelId: 4, victory: true, fortFrac: 0.95, mined: 1200, researched: 2, available: 8, faction: 'persian', difficulty: 'warlord', wave: 0 };
  const first = checkAchievements(p, base);
  assert.deepEqual(new Set(first), new Set(['first', 'rider', 'walls']));
  assert.deepEqual(checkAchievements(p, base), [], 'nothing is earned twice');
  p.counters.elephants = 10;
  assert.deepEqual(checkAchievements(p), ['hunter']);
  for (const f of ['ember', 'persian', 'byzantine']) checkAchievements(p, { ...base, mode: 'skirmish', faction: f, fortFrac: 0.2 });
  assert.ok(p.achievements.fronts && p.achievements.conqueror);
  // The first four acts earn The Long Road (and open the Grand Muster); later acts never take it away.
  for (const id of CORE_LEVELS) p.stars[id] = 3;
  const core = checkAchievements(p);
  assert.ok(core.includes('campaign') && !core.includes('farroads') && !core.includes('perfect'));
  for (const l of CAMPAIGN) p.stars[l.id] = 3;
  const end = checkAchievements(p);
  assert.ok(end.includes('farroads') && end.includes('perfect'));
});

test('upgrades available depend on the units a battle allows; palettes recolour the army', () => {
  // Every Forge project has a use when every unit can be trained; a two-unit battle shows six.
  assert.equal(researchAvailable(new Set(TRAINABLE)), 13);
  assert.equal(researchAvailable(new Set(['miner', 'blade'])), 6);
  applyPalette('saffron');
  assert.equal(TEAM_COLORS.player.accent, PALETTES.find((x) => x.id === 'saffron').accent);
  applyPalette('lapis');
  assert.equal(TEAM_COLORS.player.accent, '#4aa3ff');
});

test('flawless and muster victories, and rewards that unlock more than one thing', () => {
  const p = fresh();
  const earned = checkAchievements(p, { mode: 'skirmish', victory: true, fortFrac: 0.4, mined: 0, researched: 0, available: 8, faction: 'ember', difficulty: 'soldier', wave: 0, lost: 0, muster: true });
  assert.ok(earned.includes('flawless') && earned.includes('muster'));
  assert.match(rewardOf('first'), /Emblem: Palm/);
  assert.match(rewardOf('first'), /Mount coat: Desert sand/);
  applyPalette('lapis', 'black', 'sand');
  assert.ok(TEAM_COLORS.player.cloth && TEAM_COLORS.player.coat);
  applyPalette('lapis');
  assert.equal(TEAM_COLORS.player.cloth, null);
});

test('equipped cosmetics that are not unlocked fall back to the defaults', async () => {
  const { validCosmetics } = await import('../src/meta.mjs');
  const progress = { achievements: { first: true }, cosmetics: { palette: 'gilded', emblem: 'palm', banner: 'royal', cloth: 'white', coat: 'nope' } };
  const c = validCosmetics(progress);
  assert.equal(c.palette, 'lapis', 'Gilded needs "Without Equal"');
  assert.equal(c.emblem, 'palm', 'Palm is unlocked by First Victory');
  assert.equal(c.banner, 'pennant');
  assert.equal(c.cloth, 'white', 'White cloth is free');
  assert.equal(c.coat, 'ink', 'unknown ids reset too');
  assert.equal(validCosmetics(progress, true).palette, 'gilded', 'the Armoury cheat allows anything');
});
