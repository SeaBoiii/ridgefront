import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/sim/game.mjs';
import { TRAINABLE } from '../src/data.mjs';
import { objectiveStatus } from '../src/sim/objectives.mjs';

const level = (objective, extra = {}) => ({
  id: 99, name: 'Test', map: 'sunscar', width: 2400, units: TRAINABLE,
  player: { gold: 0, miners: 0 },
  enemy: { faction: 'ember', difficulty: 'recruit', units: ['blade'], fortressHp: 5000, gold: 0, miners: 0, passive: true },
  objective, ...extra,
});
const game = (objective, seed = 3) => new Game({ mode: 'campaign', levelDef: level(objective), seed });
const run = (g, seconds) => {
  for (let t = 0; t < seconds && g.status === 'playing'; t += STEP) g.tick(STEP);
};

test('hold: control the zone for the time it asks', () => {
  const g = game({ kind: 'hold', zone: [0.45, 0.55], seconds: 20, label: 'Hold the spring' });
  for (let i = 0; i < 3; i++) g.spawn('player', 'blade', g.width * 0.5);
  g.setHoldX('player', g.width * 0.5, true);
  run(g, 10);
  assert.equal(g.objective.control, 'player');
  assert.ok(objectiveStatus(g).text.startsWith('Hold the spring'));
  run(g, 15);
  assert.equal(g.status, 'victory');
});

test('escort home: columns arrive, and the battle is lost if too many fall', () => {
  const g = game({ kind: 'escort', from: 'field', fromAt: 0.4, groups: 3, need: 2, every: 4, start: 1, unit: 'column', label: 'Withdraw' });
  run(g, 60);
  assert.equal(g.objective.arrived, 3);
  assert.equal(g.status, 'victory');
  const g2 = game({ kind: 'escort', from: 'field', fromAt: 0.4, groups: 3, need: 2, every: 4, start: 1, unit: 'column', label: 'Withdraw' });
  run(g2, 6);
  for (const u of g2.units.filter((x) => x.type === 'column')) g2.kill(u, null, {});
  run(g2, 6);
  for (const u of g2.units.filter((x) => x.type === 'column' && !x.dead)) g2.kill(u, null, {});
  run(g2, 2);
  assert.equal(g2.status, 'defeat');
});

test('rams that reach the walls bring the stronghold down', () => {
  const g = game({ kind: 'escort', to: 'enemy', groups: 2, need: 2, every: 2, start: 0.5, unit: 'ram', label: 'Bring the rams up' });
  run(g, 140);
  assert.equal(g.objective.arrived, 2);
  assert.equal(g.status, 'victory');
  assert.equal(g.teams.enemy.fortress.alive, false);
});

test('rescue: captives are untouchable while bound, freed once the guard is broken, then brought home', () => {
  const g = game({ kind: 'rescue', at: 0.5, captives: 3, need: 2, guards: ['blade', 'blade'], label: 'Free the captives' });
  const captive = g.units.find((u) => u.type === 'captive');
  assert.equal(g.damage(captive, 100, 'slash', null), 0, 'bound captives cannot be hurt');
  for (const guard of g.units.filter((u) => u.order?.kind === 'guard')) g.kill(guard, null, {});
  g.spawn('player', 'blade', g.width * 0.5 - 20);
  run(g, 2);
  assert.equal(g.objective.phase, 1);
  run(g, 60);
  assert.equal(g.status, 'victory');
});

test('protect: wagons wait until it is time, then roll home', () => {
  const g = game({ kind: 'protect', at: 0.25, wagons: 2, need: 2, until: 10, label: 'Guard the wagons' });
  run(g, 5);
  assert.ok(g.units.filter((u) => u.type === 'wagon').every((u) => u.parked));
  run(g, 60);
  assert.equal(g.status, 'victory');
});

test('lure: drawing enough of them past the line springs the ambush, then their army must break', () => {
  const g = game({ kind: 'lure', line: 0.5, lure: 3, kills: 2, label: 'Draw them out', ambush: { spawn: ['rider', 'rider'], msg: 'Now!' } });
  const events = [];
  const foes = [0, 1, 2].map((i) => g.spawn('enemy', 'blade', g.width * 0.45 - i * 10));
  g.tick(STEP);
  for (const e of g.drainEvents()) events.push(e.type);
  assert.ok(events.includes('ambush'));
  assert.ok(g.units.some((u) => u.type === 'rider' && u.team === 'player'));
  const killer = g.spawn('player', 'blade', 100);
  g.kill(foes[0], killer, {});
  g.kill(foes[1], killer, {});
  run(g, 1);
  assert.equal(g.status, 'victory');
});

test('survive: hold out until the time', () => {
  const g = game({ kind: 'survive', until: 12, label: 'Hold out' });
  run(g, 14);
  assert.equal(g.status, 'victory');
});
