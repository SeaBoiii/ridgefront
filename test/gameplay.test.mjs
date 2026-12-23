// How a battle keeps moving: the line does not halt under the tower for its own archers, recruits
// gather inside a besieged gate, the hurt mend beside it, and unguarded engines are sallied for.
// The measurements behind these rules are in research/gameplay-review.md.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, MEND } from '../src/sim/game.mjs';
import { RULES_VERSION } from '../src/data.mjs';
import { RULESET } from '../src/challenges.mjs';
import { ReplayRecorder, sameRules } from '../src/sim/replay.mjs';
import { checkRules } from '../src/net/rtc.mjs';

const field = (opts = {}) => new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 5, noEnemyAi: true, faction: 'byzantine', ...opts });
const run = (g, s) => {
  const seen = [];
  for (let i = 0; i < s * 10; i++) {
    g.tick(0.1);
    seen.push(...g.drainEvents());
  }
  return seen;
};
const many = (g, team, type, n, x, step = 12) => Array.from({ length: n }, (_, i) => g.spawn(team, type, x + i * step));

// ------------------------------------------------------------------ the line
// A marching army with every soldier in his place, some of them fighting.
function line(ranks) {
  const g = field();
  const team = g.teams.player;
  g.setStance('player', 'attack');
  team.marchX = 1500;
  for (const [type, n, fighting, behind = 0] of ranks) {
    for (const u of many(g, 'player', type, n, 1500, 0)) {
      u.slotX = u.x;
      u.x -= behind;
      u.target = fighting ? 1 : null;
    }
  }
  g.march(team, 1);
  return team.marchX - 1500;
}
test('archers shooting over the front rank do not halt it; hand-to-hand fighting does', () => {
  assert.ok(line([['blade', 4, false], ['archer', 4, true]]) > 0, 'the Swordsmen go on');
  assert.equal(line([['blade', 4, true], ['archer', 4, false]]), 0, 'the Swordsmen are fighting');
  assert.equal(line([['archer', 6, true]]), 0, 'archers on their own stand and shoot');
});
test('the line waits for its own ranks, but not for recruits far down the road', () => {
  assert.ok(line([['blade', 5, false], ['archer', 3, false, 700]]) > 0, 'recruits at the gate are not waited for');
  assert.equal(line([['blade', 3, false], ['archer', 5, false, 200]]), 0, 'stragglers of the line are');
  assert.equal(line([['blade', 2, false], ['archer', 8, false, 700]]), 0, 'two men do not go on without the army');
});

// ------------------------------------------------------------------ the gate
function siege(foes = 6) {
  const g = field();
  const wall = g.wallX(g.teams.player);
  g.setStance('player', 'defend');
  for (const u of many(g, 'enemy', 'blade', foes, wall + 330)) u.stun = 99; // they stand there
  g.teams.player.gold = 5000;
  return { g, wall, recruits: () => g.units.filter((u) => u.team === 'player' && u.type === 'blade' && !u.dead) };
}
test('under siege recruits wait inside, out of reach, and go out together when they are a match', () => {
  const { g, recruits } = siege(6);
  g.train('player', 'blade');
  const seen = run(g, 9);
  assert.equal(recruits().length, 1);
  assert.ok(recruits()[0].sheltered, 'one man waits');
  assert.equal(recruits()[0].hp, recruits()[0].maxHp);
  assert.equal(seen.filter((e) => e.type === 'gather').length, 1, 'said once');
  for (let i = 0; i < 5; i++) g.train('player', 'blade');
  let out = null;
  for (let t = 0; t < 60 && !out; t++) out = run(g, 1).find((e) => e.type === 'sortie');
  assert.ok(out, 'they sally out');
  assert.ok(out.count >= 3, `together: ${out.count}`); // the tower has thinned the besiegers meanwhile
  assert.ok(recruits().every((u) => !u.sheltered));
});
test('an order to attack or hold opens the gate at once, and a quiet gate never shuts', () => {
  for (const stance of ['attack', 'hold']) {
    const { g, recruits } = siege(8);
    g.train('player', 'blade');
    run(g, 9);
    assert.ok(recruits()[0].sheltered);
    g.setStance('player', stance);
    run(g, 0.5);
    assert.ok(!recruits()[0].sheltered, stance);
  }
  const { g, recruits } = siege(0);
  g.train('player', 'blade');
  const seen = run(g, 9);
  assert.equal(recruits().length, 1);
  assert.ok(!recruits()[0].sheltered && !seen.some((e) => e.type === 'gather' || e.type === 'sortie'));
});
test('waiting recruits neither man the tower nor work the vein, and cannot be commanded', () => {
  const { g, recruits } = siege(8);
  g.train('player', 'blade');
  run(g, 9);
  g.setMinerMode('player', 'shelter');
  run(g, 8);
  const miners = g.units.filter((u) => u.team === 'player' && u.type === 'miner' && u.sheltered).length;
  assert.equal(g.teams.player.fortress.sheltered, miners, 'only miners are counted');
  assert.equal(g.control('player', recruits()[0].id), false);
});

// ------------------------------------------------------------------ mending
test('the hurt mend beside their own gate while it is quiet; engines and far-off men do not', () => {
  const g = field();
  const home = g.door('player');
  const near = g.spawn('player', 'blade', home + 150);
  const far = g.spawn('player', 'blade', home + MEND.reach + 700);
  const engine = g.spawn('player', 'catapult', home + 100);
  const fresh = g.spawn('player', 'shield', home + 150);
  for (const u of [near, far, engine, fresh]) u.hp = u.maxHp * 0.4;
  for (const u of [near, far, engine, fresh]) u.stun = 99;
  g.time += 20;
  fresh.lastHit = g.time;
  run(g, 4);
  assert.ok(Math.abs(near.hp / near.maxHp - (0.4 + 4 * MEND.rate)) < 0.02, `a share a second: ${near.hp / near.maxHp}`);
  assert.ok(near.mending);
  assert.equal(fresh.hp, fresh.maxHp * 0.4, 'not straight after a blow');
  assert.equal(far.hp, far.maxHp * 0.4);
  assert.equal(engine.hp, engine.maxHp * 0.4, 'engines need a Sapper');
  const foe = g.spawn('enemy', 'blade', home + MEND.quiet - 80);
  foe.stun = 99;
  const hp = (run(g, 0.5), near.hp);
  run(g, 3);
  assert.ok(near.hp <= hp && !near.mending, 'nor with an enemy at the gate');
  g.kill(foe, null, {});
  run(g, 40);
  assert.equal(near.hp, near.maxHp, 'and never past full');
  assert.ok(!near.mending);
});

// ------------------------------------------------------------------ sallies
function bombard(escort) {
  const g = new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 5, faction: 'byzantine', difficulty: 'soldier' });
  const wall = g.wallX(g.teams.enemy);
  g.teams.enemy.gold = 0;
  g.teams.enemy.incomeMult = 0;
  many(g, 'player', 'catapult', 2, wall - 560);
  if (escort) many(g, 'player', 'shield', 12, wall - 420);
  many(g, 'enemy', 'lancer', 2, wall - 60);
  many(g, 'enemy', 'blade', 3, wall - 60);
  let party = 0;
  const seen = [];
  for (let i = 0; i < 100; i++) {
    seen.push(...run(g, 0.1));
    party = Math.max(party, g.units.filter((u) => u.team === 'enemy' && u.order?.kind === 'sally').length);
  }
  return { party, warned: seen.some((e) => e.type === 'plan' && /siege engines/.test(e.msg)) };
}
test('engines left alone before a wall are sallied for, with a warning; guarded ones are not', () => {
  const alone = bombard(false);
  assert.ok(alone.party >= 2, `a party goes: ${alone.party}`);
  assert.ok(alone.warned, 'you are told first');
  const guarded = bombard(true);
  assert.equal(guarded.party, 0);
});

// ------------------------------------------------------------------ the rules are numbered
test('old replays and other versions of the game are told apart', () => {
  assert.equal(RULESET, RULES_VERSION);
  const rec = new ReplayRecorder({ mode: 'skirmish', seed: 3 }).toData();
  assert.ok(sameRules(rec));
  assert.ok(!sameRules({ ...rec, rules: undefined }), 'a replay from before the numbering');
  checkRules({ rules: RULES_VERSION });
  assert.throws(() => checkRules({}), /different version/);
  assert.throws(() => checkRules({ rules: RULES_VERSION + 1 }), /different version/);
});
