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
  const game = new Game({ difficulty: 'warden' });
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
  assert.equal(game.drainEvents().filter(event => event.type === 'finish').length, 1);
});
