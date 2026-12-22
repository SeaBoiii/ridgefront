// Siege engines need an escort, riders sent round the line get round it, and Hard plays harder.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/sim/game.mjs';
import { DAMAGE, UNITS, DIFFICULTIES } from '../src/data.mjs';
import { CAMPAIGN_DIFFS } from '../src/council.mjs';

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

test('Hard plays its full hand; Story and Normal do not', () => {
  const cfg = (d) => new Game({ mode: 'campaign', level: 12, seed: 3, campaignDiff: d }).ai.enemy.cfg;
  assert.equal(cfg('hard').tactics, true);
  assert.equal(cfg('normal').tactics, false);
  assert.equal(cfg('story').tactics, false);
  assert.ok(cfg('hard').think < cfg('normal').think);
  const inc = Object.fromEntries(CAMPAIGN_DIFFS.map((d) => [d.id, d.enemyIncome]));
  assert.ok(inc.story < inc.normal && inc.hard >= inc.normal * 1.4, 'Hard is a difference you can feel');
  assert.deepEqual(DIFFICULTIES.filter((d) => d.tactics).map((d) => d.id), ['veteran', 'warlord']);
});

test('on Hard the enemy sends riders round and sounds his own war horn, paying for it like you', () => {
  const seen = new Set();
  for (const level of [12, 9, 35]) {
    const g = new Game({ mode: 'campaign', level, seed: 2, campaignDiff: 'hard', autoplayer: true });
    for (let i = 0; i < 4200 && g.status === 'playing' && seen.size < 2; i++) {
      const before = g.teams.enemy.resolve ?? 0;
      g.tick(0.1);
      for (const e of g.drainEvents()) {
        if (e.team !== 'enemy') continue;
        if (e.type === 'cavalryRaid') seen.add('raid');
        if (e.type === 'resolveOrder') {
          seen.add('horn');
          assert.ok(g.teams.enemy.resolve < before, `${e.id} costs him Resolve`);
        }
      }
    }
  }
  assert.deepEqual([...seen].sort(), ['horn', 'raid']);
});

test('on Hard a signal tower left unguarded can be won back', () => {
  const tower = (diff) => {
    const g = new Game({ mode: 'campaign', level: 32, seed: 1, campaignDiff: diff });
    const tw = g.feat.coast.towers[0];
    tw.owner = 'player';
    for (const u of g.units) if (u.def.combat) u.x = u.team === 'player' ? 200 : g.width - 200;
    const man = g.spawn('enemy', 'blade', tw.x);
    for (let i = 0; i < 300 && tw.owner === 'player'; i++) {
      man.x = tw.x;
      man.hp = man.maxHp;
      g.tick(0.1);
    }
    return tw.owner;
  };
  assert.equal(tower('hard'), 'enemy');
  assert.equal(tower('normal'), 'player');
});
