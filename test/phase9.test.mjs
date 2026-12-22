// Phase 9: Complete 8-Act / 40-Battle Epic — Exarchate of Carthage & Sogdian Coalition factions,
// painterly Carthage & Khorasan maps/fortresses/portraits, 6 playable factions, 16 Act Trials,
// signature commander powers, and Battles 33..40 setpiece verification.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CAMPAIGN, ACTS, FACTIONS, MAPS, UNITS, HERO_TYPES, COMMANDER_TYPES, MUSTER_SLOTS } from '../src/data.mjs';
import { PLAYER_FACTIONS, LAST_STAND_FOES } from '../src/council.mjs';
import { TRIALS } from '../src/trials.mjs';
import { TIMELINE, mapPoint, spreadPins } from '../src/timeline.mjs';
import { HISTORY, BATTLES } from '../src/history.mjs';
import { VOICES, BIOME_REVERB } from '../src/audio.mjs';
import { PLANS } from '../src/sim/ai.mjs';
import { Game } from '../src/sim/game.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

test('8-act epic reaches 40 campaign battles with balanced act lengths and 16 Act Trials', () => {
  assert.equal(ACTS.length, 8);
  assert.equal(CAMPAIGN.length, 40);
  assert.deepEqual(ACTS.map((a) => a.levels.length), [4, 7, 7, 4, 5, 5, 4, 4]);
  const ids = CAMPAIGN.map((l) => l.id).sort((a, b) => a - b);
  assert.deepEqual(ids, Array.from({ length: 40 }, (_, i) => i + 1));
  for (const l of CAMPAIGN) {
    assert.ok(l.units.length <= MUSTER_SLOTS + 1, `Battle ${l.id} exceeds 8 dock slots`);
  }
  assert.equal(TRIALS.length, 16);
  for (let act = 0; act < 8; act++) {
    const pair = TRIALS.filter((t) => t.act === act);
    assert.deepEqual(pair.map((t) => t.kind).sort(), ['challenge', 'heroic']);
  }
});

test('all 7 Phase 9 painterly maps, fortresses, and commander portraits exist on disk', () => {
  const files = [
    'assets/art/carthage.webp',
    'assets/art/khorasan.webp',
    'assets/art/fort-carthage.webp',
    'assets/art/fort-khorasan.webp',
    'assets/art/portraits/gregory.webp',
    'assets/art/portraits/ahnaf.webp',
    'assets/art/portraits/mahoe.webp',
  ];
  for (const rel of files) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `missing ${rel}`);
    assert.ok(fs.statSync(full).size > 20_000, `${rel} unexpectedly small`);
  }
  for (const id of ['carthage', 'khorasan']) {
    assert.ok(MAPS.some((m) => m.id === id && !m.campaignOnly));
    assert.ok(BIOME_REVERB[id] > 0.8);
    assert.equal(VOICES[id].id, id);
  }
});

test('6 playable factions, 6 enemy factions, faction perks, AI plans, and 6-empire Last Stand Coalition work cleanly', () => {
  assert.equal(Object.keys(FACTIONS).length, 6);
  assert.equal(PLAYER_FACTIONS.length, 6);
  assert.equal(LAST_STAND_FOES.length, 7);
  assert.equal(PLANS.carthage, 'flank');
  assert.equal(PLANS.khorasan, 'steppe');

  const gCarth = new Game({ mode: 'skirmish', mapId: 'carthage', playerFaction: 'carthage', faction: 'khorasan', seed: 7 });
  assert.ok(gCarth.defOf(gCarth.teams.player, 'lancer').speed > UNITS.lancer.speed, 'Carthage speeds up Numidian riders');
  assert.ok(gCarth.costOf('player', 'lancer') < UNITS.lancer.cost, 'Carthage discounts Numidian riders');
  assert.ok(gCarth.defOf(gCarth.teams.enemy, 'horsearcher').atk.dmg > UNITS.horsearcher.atk.dmg, 'Khorasan boosts Steppe Horse Archers');
  assert.ok(gCarth.costOf('enemy', 'horsearcher') < UNITS.horsearcher.cost, 'Khorasan discounts Steppe Horse Archers');

  // Verify Last Stand Coalition rotates through all 6 empires including Carthage (wave 5) & Khorasan (wave 6).
  const gSurv = new Game({ mode: 'survival', mapId: 'khorasan', survivalFaction: 'coalition', seed: 3 });
  const seen = new Set();
  for (let w = 0; w < 6; w++) {
    gSurv.time = gSurv.wave.next;
    gSurv.step(0.05);
    seen.add(gSurv.faction);
  }
  assert.deepEqual([...seen].sort(), ['byzantine', 'carthage', 'ember', 'khorasan', 'nubian', 'persian']);
});

test('new commanders Gregory, Mahoe, and Ahnaf trigger their signature battlefield powers', () => {
  assert.ok(HERO_TYPES.includes('ahnaf'));
  assert.ok(COMMANDER_TYPES.includes('gregory'));
  assert.ok(COMMANDER_TYPES.includes('mahoe'));

  const g = new Game({ mode: 'skirmish', mapId: 'carthage', faction: 'carthage', seed: 9, noEnemyAi: true });
  const ah = g.spawn('player', 'ahnaf', 1000);
  const ally = g.spawn('player', 'blade', 1040);
  ally.shakenT = 4;
  ah.auraT = 0;
  g.step(0.05);
  assert.equal(ally.shakenT, 0, 'al-Ahnaf steadies morale of nearby allies');
  assert.ok((ally.hasteT ?? 0) > 0, 'al-Ahnaf grants haste aura');

  const greg = g.spawn('enemy', 'gregory', 1500);
  const s1 = g.spawn('enemy', 'shield', 1470);
  const s2 = g.spawn('enemy', 'shield', 1530);
  greg.powerCd = 0;
  g.step(0.05);
  assert.ok((s1.testudoT ?? 0) > 0 && (s2.testudoT ?? 0) > 0, 'Exarch Gregory locks Exarchate Testudo wall');

  const g2 = new Game({ mode: 'skirmish', mapId: 'khorasan', faction: 'khorasan', seed: 12, noEnemyAi: true });
  const mahoe = g2.spawn('enemy', 'mahoe', 1600);
  g2.spawn('enemy', 'horsearcher', 1560);
  g2.spawn('enemy', 'horsearcher', 1640);
  g2.spawn('player', 'blade', 1350);
  mahoe.powerCd = 0;
  g2.step(0.05);
  const ev = g2.drainEvents().find((e) => e.type === 'commanderPower' && e.hero === 'mahoe');
  assert.ok(ev && ev.label === 'Steppe Volley!', 'Mahoe orders Steppe Volley');
});

test('all 8 Phase 9 battles (33..40) instantiate and tick cleanly with bespoke mechanics', () => {
  const g33 = new Game({ mode: 'campaign', level: 33, seed: 1 });
  assert.equal(g33.level.objective.kind, 'wells');
  assert.ok(g33.feat.water);

  const g34 = new Game({ mode: 'campaign', level: 34, seed: 1 });
  assert.ok(g34.feat.coast);
  assert.equal(g34.feat.trenches.length, 1);

  const g35 = new Game({ mode: 'campaign', level: 35, seed: 1 });
  assert.equal(g35.map.id, 'carthage');
  assert.equal(g35.feat.ridges.length, 1);
  assert.ok(g35.feat.phases);

  const g36 = new Game({ mode: 'campaign', level: 36, seed: 1 });
  assert.equal(g36.level.objective.kind, 'hold');
  assert.equal(g36.feat.ridges.length, 1);

  const g37 = new Game({ mode: 'campaign', level: 37, seed: 1 });
  assert.equal(g37.feat.trenches.length, 2);

  const g38 = new Game({ mode: 'campaign', level: 38, seed: 1 });
  assert.equal(g38.map.id, 'khorasan');
  assert.equal(g38.level.objective.kind, 'protect');

  const g39 = new Game({ mode: 'campaign', level: 39, seed: 1 });
  assert.ok(g39.feat.mud);
  assert.equal(g39.feat.ridges.length, 1);

  const g40 = new Game({ mode: 'campaign', level: 40, seed: 1 });
  assert.equal(g40.map.id, 'khorasan');
  assert.equal(g40.feat.ridges.length, 1);
  assert.equal(g40.feat.trenches.length, 1);
  assert.ok(g40.feat.phases);

  for (const g of [g33, g34, g35, g36, g37, g38, g39, g40]) {
    for (let i = 0; i < 60; i++) g.tick(0.1);
    assert.ok(g.time >= 5.9);
  }
});

test('TIMELINE covers all 40 battles, each on the painted map, and HISTORY holds 28 linked figures', () => {
  assert.equal(TIMELINE.length, 40);
  assert.equal(HISTORY.length, 28);
  // From Carthage to Balkh and down to Makuria: no battle waits at the map's margin.
  for (const e of TIMELINE) assert.equal(mapPoint(e).off, false, `${e.place} is on the map`);
  const at = (level) => mapPoint(TIMELINE.find((e) => e.level === level));
  assert.ok(at(35).x < at(9).x && at(9).x < at(3).x && at(3).x < at(40).x, 'Sufetula, Palestine, Iraq and Balkh lie west to east');
  assert.ok(at(19).y > at(18).y, 'Dongola lies south of Babylon in Egypt');

  const battleIds = new Set(BATTLES.map((b) => b.id));
  for (const key of ['barqa', 'tripoli', 'sufetula', 'nishapur', 'merv', 'oxus', 'balkh']) {
    assert.ok(battleIds.has(key), `missing BATTLES entry ${key}`);
  }
  for (const h of HISTORY) {
    for (const b of h.battles) assert.ok(battleIds.has(b), `${h.id} references missing battle ${b}`);
  }
});

test('pins too close to tell apart are eased apart, and no further', () => {
  const pts = TIMELINE.map((e) => mapPoint(e));
  const gap = 0.02;
  const out = spreadPins(pts, gap);
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) {
      assert.ok(Math.hypot(out[i].x - out[j].x, (out[i].y - out[j].y) * 0.625) > gap * 0.9, `${TIMELINE[i].place} and ${TIMELINE[j].place}`);
    }
    assert.ok(Math.hypot(out[i].x - pts[i].x, out[i].y - pts[i].y) < 0.06, `${TIMELINE[i].place} stays near its place`);
  }
  assert.deepEqual(spreadPins([{ x: 0.2, y: 0.2 }, { x: 0.8, y: 0.8 }], gap), [{ x: 0.2, y: 0.2 }, { x: 0.8, y: 0.8 }]);
});
