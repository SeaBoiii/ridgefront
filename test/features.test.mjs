// The later campaign battles: night, chained blocks, the trap, mud, thirst and the siege.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/sim/game.mjs';
import { CAMPAIGN, levelNo, prevLevel, nextLevel } from '../src/data.mjs';
import { canSee, isLit, inMud, featureSpeed, CHAIN } from '../src/sim/features.mjs';

const run = (g, secs) => {
  for (let t = 0; t < secs && g.status === 'playing'; t += 0.1) g.tick(0.1);
};
const level = (id) => CAMPAIGN.find((l) => l.id === id);

test('campaign order: numbers, neighbours and the new battles in their acts', () => {
  assert.equal(levelNo(1), 1);
  assert.equal(levelNo(20), 3, 'the Oasis Raid is the third battle of Act I');
  assert.equal(levelNo(26), 4, 'the Salt Flats closes Act I');
  assert.equal(nextLevel(level(2)).id, 20);
  assert.equal(prevLevel(level(3)).id, 26);
  assert.equal(prevLevel(level(1)), null);
  assert.equal(nextLevel(CAMPAIGN[CAMPAIGN.length - 1]), null);
});

test('night: your archers cannot pick out an outlaw in the dark, but can by a lit beacon', () => {
  const g = new Game({ mode: 'campaign', level: 20, seed: 3 });
  run(g, 1);
  const archer = g.spawn('player', 'archer', 600);
  const dark = g.spawn('enemy', 'blade', 1050);
  g.feat.lights = [];
  g.step(1 / 60);
  assert.equal(canSee(g, archer, dark), false, 'unlit and far away');
  dark.revealT = 1;
  assert.equal(canSee(g, archer, dark), true, 'an enemy who strikes shows himself');
  dark.revealT = 0;
  const b = g.objective.beacons[1];
  b.lit = true;
  dark.x = b.x + 40;
  g.step(1 / 60);
  assert.ok(isLit(g, dark.x));
  assert.equal(canSee(g, archer, dark), true);
});

test('beacons: a soldier lights one, a raider left alone puts it out', () => {
  const g = new Game({ mode: 'campaign', level: 20, seed: 4 });
  // The second beacon: the first stands under your tower, which shoots any raider there.
  const b = g.objective.beacons[1];
  for (const u of g.units) if (u.team === 'enemy' && u.def.combat) u.dead = true;
  const s = g.spawn('player', 'blade', b.x);
  s.order = { kind: 'guard', x: b.x };
  for (let i = 0; i < 60 * 4; i++) g.step(1 / 60);
  assert.ok(b.lit, 'lit after standing by it');
  s.dead = true;
  const r = g.spawn('enemy', 'blade', b.x);
  r.order = { kind: 'guard', x: b.x };
  for (let i = 0; i < 60 * 7; i++) g.step(1 / 60);
  assert.ok(!b.lit, 'put out by an unopposed raider');
  assert.equal(g.objective.doused, 1);
});

test('chains: a chained block keeps together, tires as it chases and breaks at three dead', () => {
  const g = new Game({ mode: 'campaign', level: 21, seed: 5 });
  run(g, 8);
  const block = g.feat.blocks[0];
  assert.ok(block, 'the first block marches out');
  const men = block.ids.map((id) => g.unitMap.get(id));
  assert.ok(men.every((u) => u.chain === block.id));
  const kb = men[0].kb;
  g.damage(men[0], 1, 'slash', null, { knock: 400, stun: 1 });
  assert.equal(men[0].kb, kb, 'chained men are not knocked back');
  assert.equal(men[0].stun, 0);
  assert.ok(featureSpeed(g, men[0]) * men[0].def.speed <= CHAIN.pace + 1e-6, 'the block marches at its pace');
  block.stamina = 10;
  run(g, 0.2);
  assert.ok(block.tired, 'exhausted below the threshold');
  for (const u of men.slice(0, 3)) g.kill(u, null);
  run(g, 0.2);
  assert.ok(block.broken, 'three dead cut the chain');
  assert.ok(men.slice(3).every((u) => u.dead || u.panicT > 0), 'the rest run');
});

test('the trap: more riders the longer you wait, and springing it puts them behind the enemy', () => {
  const g = new Game({ mode: 'campaign', level: 22, seed: 6 });
  run(g, 10);
  assert.equal(g.springTrap('player'), false, 'not before the columns are in place');
  run(g, 25);
  const before = g.units.filter((u) => u.team === 'player').length;
  assert.equal(g.springTrap('player'), true);
  const after = g.units.filter((u) => u.team === 'player');
  assert.ok(after.length - before >= 4, 'at least four riders');
  const riders = after.filter((u) => u.ally);
  assert.ok(riders.every((u) => u.x > g.width * 0.4), 'they come in behind the Persian line');
  assert.equal(g.objective.phase, 1);
  assert.equal(g.springTrap('player'), false, 'only once');
});

test('mud: the flood comes on time, slows horses most and dries from the edges', () => {
  const g = new Game({ mode: 'campaign', level: 23, seed: 7, autoplayer: true });
  const x = g.width * 0.5;
  assert.equal(inMud(g, x), false);
  run(g, 61);
  assert.ok(inMud(g, x), 'flooded at 1:00');
  const foot = g.spawn('player', 'blade', x);
  const horse = g.spawn('player', 'lancer', x);
  assert.ok(featureSpeed(g, horse) < featureSpeed(g, foot));
  const [a0, b0] = g.feat.mud.zones[0];
  run(g, 120);
  const [a1, b1] = g.feat.mud.zones[0];
  assert.ok(a1 > a0 && b1 < b0, 'drying from both edges');
});

test('thirst: the water drains faster with a bigger army and wells refill it', () => {
  const g = new Game({ mode: 'campaign', level: 24, seed: 8 });
  run(g, 1);
  const small = g.feat.water.drain;
  for (let i = 0; i < 10; i++) g.spawn('player', 'blade', 500);
  run(g, 0.5);
  assert.ok(g.feat.water.drain > small);
  g.feat.water.level = 0.5;
  run(g, 1);
  assert.ok(g.feat.water.dry && g.feat.water.ever);
  const w = g.objective.wells[0];
  w.owner = 'player';
  g.objective.next = 1;
  const s = g.spawn('player', 'blade', w.x);
  s.order = { kind: 'guard', x: w.x };
  run(g, 3);
  assert.ok(g.feat.water.level > 0 && !g.feat.water.dry, 'refilled at a held well');
});

test('the siege: walls cannot fall, held posts wear the resolve down, surrender is victory', () => {
  const g = new Game({ mode: 'campaign', level: 25, seed: 9 });
  const ef = g.teams.enemy.fortress;
  g.damage(ef, 99999, 'crush', null, {});
  assert.equal(ef.hp, ef.maxHp, 'the walls of Jerusalem are not stormed');
  for (const p of g.objective.posts) p.owner = 'player';
  for (const u of g.units) if (u.team === 'enemy' && u.def.combat) u.dead = true;
  g.objective.def.relief = null;
  const r0 = g.objective.resolve;
  run(g, 5);
  assert.ok(g.objective.resolve < r0);
  g.objective.resolve = 0.01;
  run(g, 1);
  assert.equal(g.status, 'victory');
});
