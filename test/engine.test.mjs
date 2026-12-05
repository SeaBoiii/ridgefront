import assert from 'node:assert/strict';
import test from 'node:test';
import { DIFFICULTIES, Game, MAPS, TUTORIAL_STEPS } from '../src/engine.mjs';

test('the tutorial unlocks forward deployment when the player captures an outpost', () => {
  const game = new Game({ tutorial: true, difficulty: 'scout' });
  assert.equal(game.setRally(0), false);
  assert.equal(game.recruit('runner'), true);
  assert.equal(TUTORIAL_STEPS[game.state.tutorialStep].action, 'advance');
  assert.equal(game.setOrder('advance'), true);

  for (let seconds = 0; seconds < 40 && game.state.outposts[0].team !== 'player'; seconds++) {
    game.tick(1);
  }

  assert.equal(game.state.outposts[0].team, 'player');
  assert.equal(TUTORIAL_STEPS[game.state.tutorialStep].action, 'rally');
  assert.equal(game.setRally(0), true);
  assert.equal(game.recruit('guard'), true);
  game.tick(6);
  assert.equal(TUTORIAL_STEPS[game.state.tutorialStep].action, 'finish');

  const reinforcement = game.drainEvents().find(event => event.type === 'recruit' && event.forward);
  assert.equal(reinforcement?.team, 'player');
  assert.ok(Math.abs(reinforcement.x - game.state.outposts[0].x) < 50);
  assert.deepEqual(game.drainEvents(), []);
});

test('simulation is independent of frame cadence across all skirmish maps and difficulties', () => {
  for (const map of MAPS) {
    for (const difficulty of DIFFICULTIES) {
      const options = { mapId: map.id, difficulty: difficulty.id, seed: 8421 };
      const fast = new Game(options);
      const slow = new Game(options);
      for (const game of [fast, slow]) {
        game.recruit('guard');
        game.recruit('slinger');
        game.setOrder('advance');
      }
      for (let frame = 0; frame < 3600; frame++) fast.tick(1 / 60);
      for (let frame = 0; frame < 300; frame++) slow.tick(1 / 5);
      assert.deepEqual(fast.state, slow.state, `${map.name} / ${difficulty.name}`);
    }
  }
});

test('an idle player can lose and a finished match freezes its economy and commands', () => {
  const game = new Game({ difficulty: 'warden', seed: 56 });
  game.tick(600);
  assert.equal(game.state.status, 'lost');
  assert.equal(game.state.bases.player.hp, 0);
  const { time, resources } = game.state;
  game.tick(10);
  assert.equal(game.state.time, time);
  assert.equal(game.state.resources, resources);
  assert.equal(game.recruit('runner'), false);
  assert.equal(game.setOrder('advance'), false);
  assert.equal(game.setRally(null), false);
  assert.equal(game.hireWorker(), false);
  assert.equal(game.soundHorn(), false);
  assert.equal(game.holdAt(500), false);
  assert.equal(game.drainEvents().filter(event => event.type === 'finish').length, 1);
});

test('workers spend supply upfront, increase income and respect the workforce limit', () => {
  const game = new Game({ tutorial: true });
  assert.equal(game.hireWorker(), true);
  assert.equal(game.state.resources, 85);
  assert.equal(game.state.income, 4.2);
  assert.equal(game.hireWorker(), false);
  game.tick(2);
  assert.equal(game.state.stats.supplyEarned, 8);
  assert.equal(game.hireWorker(), true);
  game.tick(24);
  assert.equal(game.hireWorker(), true);
  assert.equal(game.state.workers.count, game.state.workers.limit);
  assert.equal(game.hireWorker(), false);
});

test('the horn boosts marching speed, expires, and recharges on simulation time', () => {
  const ordinary = new Game({ tutorial: true });
  const inspired = new Game({ tutorial: true });
  for (const game of [ordinary, inspired]) game.setOrder('advance');
  assert.equal(inspired.soundHorn(), true);
  assert.equal(inspired.soundHorn(), false);
  for (const game of [ordinary, inspired]) game.tick(1);
  assert.ok(inspired.state.units[0].x > ordinary.state.units[0].x + 12);
  inspired.tick(7);
  assert.equal(inspired.state.horn.remaining, 0);
  assert.equal(inspired.soundHorn(), false);
  inspired.tick(37);
  assert.equal(inspired.soundHorn(), true);
});

test('the hold line can be repositioned and captured without issuing Advance', () => {
  const game = new Game({ tutorial: true });
  assert.equal(game.holdAt(NaN), false);
  const outpost = game.state.outposts[0];
  assert.equal(game.holdAt(outpost.x), true);
  assert.equal(game.state.holdX, outpost.x);
  for (let second = 0; second < 25 && !outpost.team; second++) game.tick(1);
  assert.equal(outpost.team, 'player');
  assert.equal(game.state.stats.captures, 1);
  game.setOrder('retreat');
  assert.equal(game.state.holdX, null);
  game.setOrder('hold');
  assert.ok(Number.isFinite(game.state.holdX));
});

test('a mixed army can beat the sling screen and the victory report matches battlefield events', () => {
  const game = new Game({ mapId: 'long-ridge', difficulty: 'warden', seed: 55 });
  const cycle = ['slinger', 'guard', 'guard', 'breaker', 'slinger', 'runner'];
  let nextRecruit = 0;
  let recruits = 0;
  let captures = 0;
  let enemyStrength = game.state.units.filter(unit => unit.team === 'enemy').length;
  game.hireWorker();
  game.recruit('guard');
  game.setOrder('advance');
  for (let second = 0; second < 480 && game.state.status === 'playing'; second++) {
    if (second > 35 && game.state.workers.count < game.state.workers.limit) game.hireWorker();
    const front = game.state.outposts.findLastIndex(post => post.team === 'player');
    if (front >= 0) game.setRally(front);
    if (game.recruit(cycle[nextRecruit % cycle.length])) nextRecruit++;
    if (second % 45 === 18) game.soundHorn();
    game.tick(1);
    for (const event of game.drainEvents()) {
      if (event.type === 'recruit' && event.team === 'player') recruits++;
      if (event.type === 'recruit' && event.team === 'enemy') enemyStrength++;
      if (event.type === 'capture' && event.team === 'player') captures++;
    }
  }
  assert.equal(game.state.enemyPlan.id, 'screen');
  assert.equal(game.state.status, 'won');
  assert.equal(game.state.bases.enemy.hp, 0);
  assert.equal(game.state.stats.recruited, recruits);
  assert.equal(game.state.stats.captures, captures);
  const surviving = game.state.units.filter(unit => unit.team === 'enemy').length;
  assert.equal(game.state.stats.defeated, enemyStrength - surviving);
});
