// Phase 8: Thickening Acts I, IV, V & VI (+7 battles -> 32 total), painted Isfahan & Alexandria maps,
// progressive Phase 6 unit unlocks, Campaign 7-slot custom lineup, and Chronicle/Timeline integrity.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CAMPAIGN, ACTS, MAPS, TRAINABLE, COMBAT_TYPES, MUSTER_SLOTS, levelNo } from '../src/data.mjs';
import { TIMELINE } from '../src/timeline.mjs';
import { HISTORY, BATTLES } from '../src/history.mjs';
import { SPEECHES, SPEAKERS } from '../src/speeches.mjs';
import { Game } from '../src/sim/game.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

test('campaign reaches 32+ battles across Acts I-VI with unique IDs 1..N and <= 8 unit slots', () => {
  assert.ok(CAMPAIGN.length >= 32);
  assert.deepEqual(ACTS.slice(0, 6).map((a) => a.levels.length), [4, 7, 7, 4, 5, 5]);
  const ids = CAMPAIGN.map((l) => l.id).sort((a, b) => a - b);
  assert.deepEqual(ids, Array.from({ length: CAMPAIGN.length }, (_, i) => i + 1));
  const actIds = ACTS.flatMap((a) => a.levels);
  assert.equal(new Set(actIds).size, CAMPAIGN.length);
  assert.equal(actIds.length, CAMPAIGN.length);

  for (const lvl of CAMPAIGN) {
    assert.ok(lvl.units.length <= MUSTER_SLOTS + 1, `Battle ${lvl.id} (${lvl.name}) exceeds 8 dock slots: ${lvl.units.length}`);
    assert.equal(lvl.units[0], 'miner', `Battle ${lvl.id} must open with miner`);
    assert.ok(levelNo(lvl.id) >= 1 && levelNo(lvl.id) <= CAMPAIGN.length);
  }
});

test('new painterly Isfahan and Alexandria maps exist in MAPS and on disk as WebP art', () => {
  for (const id of ['isfahan', 'alexandria']) {
    const map = MAPS.find((m) => m.id === id);
    assert.ok(map, `missing map ${id}`);
    assert.ok(!map.campaignOnly, `${id} should also be playable in Skirmish and Last Stand`);
    assert.ok(map.horizon >= 0.7 && map.horizon <= 0.8, `${id} horizon ${map.horizon} out of expected panoramic band`);
    const file = path.join(ROOT, 'assets', 'art', map.art);
    assert.ok(fs.existsSync(file), `missing map artwork ${file}`);
    assert.ok(fs.statSync(file).size > 50_000, `${id} artwork looks suspiciously small`);
  }
});

test('all four Phase 6 units unlock progressively across Acts IV-VI and every trainable unit appears in campaign', () => {
  const byId = (id) => CAMPAIGN.find((l) => l.id === id);
  assert.equal(byId(27).unlock, 'sapper');
  assert.ok(byId(27).units.includes('sapper'));
  assert.equal(byId(28).unlock, 'banner');
  assert.ok(byId(28).units.includes('banner'));
  assert.equal(byId(29).unlock, 'horsearcher');
  assert.ok(byId(29).units.includes('horsearcher'));
  assert.equal(byId(32).unlock, 'ballista');
  assert.ok(byId(32).units.includes('ballista'));

  assert.equal(COMBAT_TYPES.length, 11);
  for (const u of TRAINABLE) {
    assert.ok(CAMPAIGN.some((l) => l.units.includes(u)), `trainable unit ${u} never appears in campaign`);
  }
});

test('campaign accepts custom 7-slot lineup while preserving battle map, enemies, and terrain features', () => {
  const custom = ['blade', 'archer', 'shield', 'sapper', 'banner', 'horsearcher', 'ballista'];
  const g = new Game({ mode: 'campaign', level: 29, lineup: custom, seed: 42 });
  assert.equal(g.map.id, 'isfahan');
  assert.deepEqual(g.lineup, ['miner', ...custom]);
  assert.equal(g.teams.player.allowed.size, 8);
  for (const u of custom) assert.ok(g.teams.player.allowed.has(u), `custom unit ${u} missing from player allowed set`);
  assert.equal(g.feat.ridges.length, 1, 'Isfahan high-ground ridge preserved with custom lineup');
});

test('all 7 new Phase 8 battles instantiate cleanly with their terrain setpieces and objectives', () => {
  const g26 = new Game({ mode: 'campaign', level: 26, seed: 1 });
  assert.equal(g26.feat.ridges.length, 1);
  assert.ok(g26.level.grade && g26.level.grade.top && g26.level.grade.bottom);

  const g27 = new Game({ mode: 'campaign', level: 27, seed: 1 });
  assert.equal(g27.feat.trenches.length, 1);
  assert.equal(g27.feat.trenches[0].label, 'Obsidian Barricade');

  const g28 = new Game({ mode: 'campaign', level: 28, seed: 1 });
  assert.equal(g28.feat.ridges.length, 1);
  assert.equal(g28.level.allies?.[0]?.hero, 'qaqa');

  const g29 = new Game({ mode: 'campaign', level: 29, seed: 1 });
  assert.equal(g29.map.id, 'isfahan');
  assert.equal(g29.feat.ridges.length, 1);

  const g30 = new Game({ mode: 'campaign', level: 30, seed: 1 });
  assert.equal(g30.feat.trenches.length, 2);
  assert.ok(g30.level.features.chains);

  const g31 = new Game({ mode: 'campaign', level: 31, seed: 1 });
  assert.equal(g31.level.objective.kind, 'trap');
  assert.equal(g31.level.objective.hero, 'amr');
  assert.equal(g31.feat.ridges.length, 1);

  const g32 = new Game({ mode: 'campaign', level: 32, seed: 1 });
  assert.equal(g32.map.id, 'alexandria');
  assert.ok(g32.feat.coast, 'Alexandria must have coastal fire-ships');
  assert.equal(g32.feat.coast.towers.length, 2);
  assert.equal(g32.feat.trenches.length, 1);
  assert.equal(g32.feat.trenches[0].label, 'Harbor Barricade');

  // Tick every new battle briefly to confirm zero runtime exceptions.
  for (const g of [g26, g27, g28, g29, g30, g31, g32]) {
    for (let i = 0; i < 60; i++) g.tick(0.1);
    assert.ok(g.time >= 5.9);
  }
});

test('TIMELINE covers all campaign battles and HISTORY links cleanly to new Phase 8 battles', () => {
  assert.equal(TIMELINE.length, CAMPAIGN.length);
  const tIds = new Set(TIMELINE.map((e) => e.level));
  assert.equal(tIds.size, CAMPAIGN.length);
  for (const l of CAMPAIGN) assert.ok(tIds.has(l.id), `TIMELINE missing level ${l.id} (${l.name})`);

  assert.ok(HISTORY.length >= 25);
  const battleMap = new Map(BATTLES.map((b) => [b.id, b]));
  for (const key of ['hulwan', 'isfahan', 'heliopolis', 'alexandria']) {
    const b = battleMap.get(key);
    assert.ok(b, `missing BATTLES entry ${key}`);
    assert.ok(b.summary.length > 40);
  }
  for (const h of HISTORY) {
    assert.ok(Array.isArray(h.battles) && h.battles.length > 0, `HISTORY figure ${h.id} has no battles`);
    for (const b of h.battles) assert.ok(battleMap.has(b), `HISTORY figure ${h.id} references unknown battle ${b}`);
  }
  const george = HISTORY.find((h) => h.id === 'george-babylon');
  assert.deepEqual(george.battles, ['babylon'], 'George of Babylon stays scoped strictly to Babylon');
});

test('the commander at Jerusalem goes unnamed, and is not George of Babylon', () => {
  const at = CAMPAIGN.find((l) => l.name === 'Jerusalem');
  assert.ok(at.enemy.script.some((s) => s.spawn.includes('george')), 'he borrows the figure');
  assert.equal(at.enemy.names.george, 'The garrison commander');
  const says = SPEECHES[at.id].find((s) => s.utype === 'george');
  assert.notEqual(says.who, 'george');
  assert.ok(!/George/.test(SPEAKERS[says.who].name));
});
