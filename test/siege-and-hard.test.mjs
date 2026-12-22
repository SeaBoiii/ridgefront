// Siege engines need an escort, and riders sent round the line get round it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/sim/game.mjs';
import { DAMAGE, UNITS } from '../src/data.mjs';

const field = (opts = {}) => new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 5, noEnemyAi: true, faction: 'byzantine', ...opts });
const run = (g, s) => {
  const seen = [];
  for (let i = 0; i < s * 10; i++) {
    g.tick(0.1);
    seen.push(...g.drainEvents());
  }
  return seen;
};

test('swords and riders beat siege engines, as the cards say, and spare the rams you escort', () => {
  for (const t of ['catapult', 'ballista']) assert.equal(UNITS[t].armor, 'engine');
  assert.ok(DAMAGE.slash.engine >= 1.5 && DAMAGE.spear.engine > 1);
  assert.ok(DAMAGE.slash.siege < 1, 'rams and wagons are no easier to chop up');
  assert.equal(UNITS.ram.armor, 'siege');
  for (const row of Object.values(DAMAGE)) assert.ok(row.engine > 0, 'every kind of blow has a value against engines');
});

test('an engine hits soldiers half as hard, and walls, engines and big game in full', () => {
  const g = field();
  const cat = g.spawn('player', 'catapult', 600);
  const bal = g.spawn('player', 'ballista', 600);
  const hurt = (src, type, dtype) => {
    const u = g.spawn('enemy', type, 1200);
    const hp = u.hp;
    g.damage(u, 40, dtype, src);
    return (hp - u.hp) / (40 * DAMAGE[dtype][u.def.armor]);
  };
  const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.02, `${m}: ${a}`);
  near(hurt(cat, 'blade', 'crush'), 0.5, 'stones on swordsmen');
  near(hurt(cat, 'shield', 'crush'), 0.5, 'stones on spearmen');
  near(hurt(cat, 'catapult', 'crush'), 1, 'stones on engines');
  near(hurt(cat, 'elephant', 'crush'), 1, 'stones on elephants');
  near(hurt(bal, 'archer', 'pierce'), 0.5, 'bolts on archers');
  near(hurt(bal, 'shield', 'pierce'), 1, 'bolts on iron');
  const fort = g.teams.enemy.fortress;
  const hp = fort.hp;
  g.damage(fort, 40, 'crush', cat);
  near((hp - fort.hp) / (40 * DAMAGE.crush.building), 1, 'stones on walls');
});

// Four riders sent round a line at X, with two Ballistae behind it.
function flank(front) {
  const g = field();
  const X = 1300;
  front.forEach((t, i) => g.spawn('player', t, X - i * 12));
  const guns = [0, 1].map((i) => g.spawn('player', 'ballista', X - 260 - i * 40));
  const riders = [0, 1, 2, 3].map((i) => g.spawn('enemy', 'lancer', X + 520 + i * 30));
  g.setHoldX('player', X);
  run(g, 0.5);
  assert.equal(g.raidCavalry('enemy'), 4);
  run(g, 9);
  return { guns: guns.filter((u) => !u.dead).length, riders: riders.filter((u) => !u.dead).length };
}

test('riders sent round the line get past swordsmen and reach the engines', () => {
  assert.equal(flank(['blade', 'blade', 'blade', 'blade']).guns, 0);
});

test('braced spearmen are what stops them', () => {
  const r = flank(['shield', 'shield', 'shield']);
  assert.equal(r.guns, 2, 'the engines are safe behind spears');
  assert.ok(r.riders <= 1, `the riders pay for it (${r.riders} left)`);
});

test('commanders do not ride off on raids', () => {
  const g = field();
  g.spawn('enemy', 'vahan', 1800);
  assert.equal(g.raidCavalry('enemy'), 0);
});
