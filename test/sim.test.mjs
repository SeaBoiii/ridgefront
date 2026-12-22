import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/sim/game.mjs';
import { CAMPAIGN, DIFFICULTIES, MAPS, RESEARCH, ALL_RESEARCH, UNITS } from '../src/data.mjs';

function run(game, seconds, dt = 0.1) {
  for (let t = 0; t < seconds && game.status === 'playing'; t += dt) game.tick(dt);
}

function quietGame(opts = {}) {
  const game = new Game({ mode: 'skirmish', seed: 7, ...opts });
  game.ai = {}; // no enemy commander: isolated mechanics
  return game;
}

test('battles are deterministic for a given seed', () => {
  const play = () => {
    const g = new Game({ mode: 'skirmish', difficulty: 'soldier', seed: 42, autoplayer: true });
    run(g, 240);
    return JSON.stringify({ t: g.time.toFixed(3), units: g.units.map((u) => [u.type, Math.round(u.x), Math.round(u.hp)]), gold: Math.round(g.teams.player.gold) });
  };
  assert.equal(play(), play());
});

test('AI versus AI battles stay stable, fight hard, and resolve on the easier difficulties', () => {
  for (const diff of DIFFICULTIES) {
    for (const map of [MAPS[0], MAPS[2]]) {
      // A single seed is a coin flip in a chaotic simulation; judge a handful instead.
      const easy = diff.id === 'recruit' || diff.id === 'soldier';
      const seeds = easy ? [1, 2, 3, 4] : [3];
      let ended = 0;
      const kills = { player: 0, enemy: 0 };
      for (const seed of seeds) {
        const g = new Game({ mode: 'skirmish', difficulty: diff.id, mapId: map.id, seed, autoplayer: true });
        run(g, 1200, 0.25);
        assert.ok(g.units.every((u) => Number.isFinite(u.x) && Number.isFinite(u.hp)), 'unit state went non-finite');
        if (g.status !== 'playing') ended++;
        kills.player += g.teams.player.stats.kills;
        kills.enemy += g.teams.enemy.stats.kills;
      }
      assert.ok(kills.player > 10 && kills.enemy > 10, `${diff.id} on ${map.id}: armies barely fought`);
      if (easy) assert.ok(ended >= 3, `${diff.id} on ${map.id}: only ${ended} of ${seeds.length} battles ended`);
    }
  }
});

test('soldiers following a marching line glide instead of stuttering', () => {
  const g = quietGame({ seed: 5 });
  const team = g.teams.player;
  team.gold = 5000;
  for (let i = 0; i < 4; i++) g.train('player', 'blade');
  run(g, 25, STEP);
  g.setStance('player', 'attack');
  run(g, 4, STEP);
  const blades = g.units.filter((u) => u.type === 'blade' && u.team === 'player');
  assert.equal(blades.length, 4);
  const flips = new Map(blades.map((u) => [u.id, 0]));
  const was = new Map(blades.map((u) => [u.id, u.moving > 0]));
  for (let i = 0; i < 300; i++) {
    g.tick(STEP);
    for (const u of blades) {
      const now = u.moving > 0;
      if (now !== was.get(u.id)) flips.set(u.id, flips.get(u.id) + 1);
      was.set(u.id, now);
    }
  }
  for (const [id, n] of flips) assert.ok(n <= 2, `blade ${id} started and stopped ${n} times in five seconds of marching`);
});

test('every campaign battle can be won by a competent commander', () => {
  for (const level of CAMPAIGN) {
    const results = [];
    for (let seed = 1; seed <= 3 && !results.includes('victory'); seed++) {
      const g = new Game({ mode: 'campaign', level: level.id, seed, autoplayer: true, playerAi: { attackRatio: 1.15, maxMiners: 10 } });
      run(g, 2400, 0.25);
      results.push(g.status);
    }
    assert.ok(results.includes('victory'), `level ${level.id} (${level.name}) never won: ${results.join(', ')}`);
  }
});

test('training spends gold, respects the queue and spawns at the door', () => {
  const g = quietGame();
  const team = g.teams.player;
  team.gold = 1000;
  assert.equal(g.train('player', 'blade').ok, true);
  assert.equal(Math.round(team.gold), 880);
  assert.equal(g.train('player', 'warlord').ok, false);
  for (let i = 0; i < 4; i++) g.train('player', 'blade');
  assert.equal(g.train('player', 'blade').reason, 'queue');
  assert.equal(g.cancel('player', 'blade'), true);
  run(g, UNITS.blade.train + 0.2, STEP);
  const blades = g.units.filter((u) => u.type === 'blade' && u.team === 'player');
  assert.equal(blades.length, 1);
  assert.ok(Math.abs(blades[0].x - g.door('player')) < 30);
});

test('population cap blocks training', () => {
  const g = quietGame();
  g.teams.player.gold = 99999;
  g.teams.player.popCap = 4; // three miners already on the field
  assert.equal(g.train('player', 'blade').ok, true);
  assert.equal(g.train('player', 'blade').reason, 'pop');
});

test('miners haul gold home', () => {
  const g = quietGame();
  const start = g.teams.player.gold;
  run(g, 30);
  assert.ok(g.teams.player.stats.mined > 60, `mined only ${g.teams.player.stats.mined}`);
  assert.ok(g.teams.player.gold > start + 60);
  assert.ok(g.mines[0].gold < g.mines[0].max);
});

test('sheltered miners hide in the fortress and power the tower', () => {
  const g = quietGame();
  g.setMinerMode('player', 'shelter');
  run(g, 12);
  const miners = g.units.filter((u) => u.team === 'player' && u.type === 'miner');
  assert.ok(miners.every((m) => m.sheltered));
  g.setMinerMode('player', 'work');
  run(g, 1);
  assert.ok(miners.every((m) => !m.sheltered));
});

test('a braced shield wall shrugs off arrows', () => {
  const g = quietGame();
  const wall = g.spawn('player', 'shield', 1200);
  const open = g.spawn('player', 'shield', 1260);
  wall.braced = true;
  const archer = g.spawn('enemy', 'archer', 1500);
  g.damage(wall, 100, 'pierce', archer);
  g.damage(open, 100, 'pierce', archer);
  assert.ok(wall.maxHp - wall.hp < (open.maxHp - open.hp) * 0.3);
});

test('a charging lancer hits much harder, but impales itself on a braced wall', () => {
  const g = quietGame();
  const lancer = g.spawn('player', 'lancer', 1000);
  const victim = g.spawn('enemy', 'blade', 1030);
  lancer.chargeT = 2;
  lancer.facing = 1;
  g.resolveAttack(lancer, { target: victim.id });
  assert.ok(victim.dead || victim.maxHp - victim.hp > UNITS.lancer.atk.dmg * 1.8);

  const rider = g.spawn('player', 'lancer', 1400);
  const shield = g.spawn('enemy', 'shield', 1430);
  shield.braced = true;
  shield.facing = -1;
  rider.chargeT = 2;
  rider.facing = 1;
  g.resolveAttack(rider, { target: shield.id });
  assert.ok(rider.stun > 0.5);
  assert.ok(rider.hp < rider.maxHp);
});

test('the Forge works one project at a time, lines up one more and refunds a cancelled one', () => {
  const g = quietGame();
  const team = g.teams.player;
  team.gold = 3000;
  const blade = g.spawn('player', 'blade', 600);
  assert.equal(g.research('player', 'armor').ok, true);
  const next = g.research('player', 'steel');
  assert.equal(next.ok, true);
  assert.equal(next.queued, true);
  assert.equal(g.research('player', 'picks').reason, 'busy');
  run(g, 33, STEP);
  assert.ok(team.research.done.has('armor'));
  assert.ok(Math.abs(blade.maxHp - UNITS.blade.hp * 1.2) < 0.01);
  // The waiting project starts by itself; calling it off gives every coin back.
  assert.equal(team.research.active?.id, 'steel');
  const gold = team.gold;
  assert.equal(g.cancelResearch('player', 'steel'), true);
  assert.equal(team.gold, gold + RESEARCH.find((r) => r.id === 'steel').cost);
  assert.equal(team.research.active, null);
  // Naphtha Arrows need Bodkin Arrows, but may wait behind them.
  assert.equal(g.research('player', 'fire').reason, 'requires');
  assert.equal(g.research('player', 'bodkin').ok, true);
  assert.equal(g.research('player', 'fire').queued, true);
  // Calling off the Bodkin Arrows also calls off what was waiting on them.
  const before = team.gold;
  g.cancelResearch('player', 'bodkin');
  assert.equal(team.research.active, null);
  assert.equal(team.research.queued, null);
  assert.equal(team.gold, before + 280 + 380);
});

test('a unit upgrade reaches soldiers in the field and those trained later, on one side only', () => {
  const g = quietGame();
  const team = g.teams.player;
  team.gold = 3000;
  const old = g.spawn('player', 'shield', 600);
  const rider = g.spawn('player', 'lancer', 640);
  g.research('player', 'spears');
  g.research('player', 'barding');
  run(g, 60, STEP);
  assert.ok(team.research.done.has('spears') && team.research.done.has('barding'));
  const reach = UNITS.shield.atk.range * 1.4;
  assert.ok(Math.abs(old.def.atk.range - reach) < 0.01);
  assert.ok(Math.abs(g.spawn('player', 'shield', 700).def.atk.range - reach) < 0.01);
  assert.ok(Math.abs(rider.maxHp - UNITS.lancer.hp * 1.3) < 0.01);
  assert.equal(g.spawn('enemy', 'shield', 2000).def.atk.range, UNITS.shield.atk.range);
  assert.equal(UNITS.shield.atk.range, 46);
  assert.ok(team.looks.shield.has('spears'));
  assert.equal(team.mods.impale, 2);
});

test('the enemy commander spends at the Forge on what its army is made of', () => {
  const g = new Game({ mode: 'skirmish', difficulty: 'veteran', seed: 5, autoplayer: true });
  run(g, 420);
  const done = [...g.teams.enemy.research.done];
  assert.ok(done.length >= 1, 'the enemy should finish at least one project');
  for (const id of done) assert.ok(ALL_RESEARCH.some((r) => r.id === id));
});

test('a commanded unit follows input and hits harder', () => {
  const g = quietGame();
  const blade = g.spawn('player', 'blade', 900);
  assert.equal(g.control('player', blade.id), true);
  g.setInput('player', { move: 1 });
  run(g, 1, STEP);
  assert.ok(blade.x > 990, `moved to ${blade.x}`);
  const foe = g.spawn('enemy', 'blade', blade.x + 20);
  g.setInput('player', { move: 0, attack: true });
  run(g, 0.4, STEP);
  assert.ok(foe.hp < foe.maxHp - UNITS.blade.atk.dmg * 1.3);
  g.control('player', null);
  assert.equal(g.teams.player.controlled, null);
});

test('destroying the enemy fortress wins the battle', () => {
  const g = quietGame();
  const fort = g.teams.enemy.fortress;
  g.damage(fort, fort.maxHp * 10, 'crush', { x: fort.x - 300, team: 'player' });
  assert.equal(g.status, 'victory');
  assert.ok(g.drainEvents().some((e) => e.type === 'end' && e.status === 'victory'));
});

test('last stand sends ever larger waves', () => {
  const g = new Game({ mode: 'survival', seed: 5 });
  assert.equal(g.teams.enemy.fortress, null);
  run(g, 40);
  assert.equal(g.wave.n, 1);
  const first = g.units.filter((u) => u.team === 'enemy').length;
  assert.ok(first > 0);
  assert.ok(g.waveGroup(10).length > g.waveGroup(2).length);
  assert.ok(g.waveGroup(10).includes('warlord'));
});

test('scripted campaign reinforcements arrive on time', () => {
  const g = new Game({ mode: 'campaign', level: 13, seed: 2 });
  run(g, 112);
  assert.ok(g.units.some((u) => u.type === 'brute'));
  assert.ok(g.drainEvents().some((e) => e.type === 'script'));
});

test('the hopeless battle turns when Khalid rides in (the line breaks on the hour), and his men cannot be commanded', () => {
  const g = new Game({ mode: 'campaign', level: 4, seed: 3 });
  assert.equal(g.faction, 'persian');
  assert.ok(g.units.filter((u) => u.team === 'enemy' && u.def.combat).length >= 10, 'the Persian army starts in the field');
  // Leave the player idle: the walls fall to the trigger point long before the enemy dies.
  let arrived = null;
  for (let t = 0; t < 400 && g.status === 'playing' && !arrived; t += 0.25) {
    g.tick(0.25);
    arrived = g.drainEvents().find((e) => e.type === 'heroes');
  }
  assert.ok(arrived, 'Khalid never arrived');
  assert.equal(arrived.hero, 'khalid');
  assert.equal(g.status, 'playing');
  const khalid = g.unitMap.get(arrived.id);
  assert.ok(khalid && khalid.def.hero && khalid.ally);
  assert.equal(g.control('player', khalid.id), false);
  // Called in early by the failing walls, his vanguard saves them, but the Persian line breaks
  // only when the rest of the column arrives on the hour: losing ground is never the quick win.
  assert.equal(g.relief.by, 'crisis');
  assert.equal(g.teams.enemy.routed, false, 'an early relief does not break the enemy by itself');
  while (g.time < 331 && g.status === 'playing') g.tick(0.25);
  assert.equal(g.teams.enemy.routed, true, 'the line breaks when the column arrives');
  run(g, 400);
  assert.equal(g.status, 'victory', 'the Mobile Guard should sweep the field');
  assert.ok(g.unitMap.get(khalid.id), 'Khalid never falls');
});

test('war elephants trample, shoot from the tower and panic when al-Qaqa arrives', () => {
  const g = quietGame({ faction: 'persian' });
  const e = g.spawn('enemy', 'elephant', 900);
  const victims = [0, 1, 2].map((i) => g.spawn('player', 'blade', 860 - i * 6));
  const archerFar = g.spawn('player', 'archer', 600);
  g.setHoldX('player', 860);
  g.setHoldX('enemy', 900);
  let shot = false;
  for (let i = 0; i < 600; i++) {
    g.step(STEP);
    if (g.drainEvents().some((ev) => ev.type === 'shoot' && ev.team === 'enemy')) shot = true;
  }
  assert.ok(victims.filter((v) => v.dead || v.hp < v.maxHp).length >= 2, 'the trample should hit several soldiers at once');
  assert.ok(shot, 'the tower archers should shoot');
  assert.ok(archerFar);
  const before = g.unitMap.get(e.id) ? e.x : null;
  g.reinforce({ spawn: ['qaqa', 'rider'], hero: 'qaqa', panic: true, msg: 'x' });
  assert.ok(e.panicT > 0, 'the elephant should panic');
  for (let i = 0; i < 120; i++) g.step(STEP);
  if (before != null && !e.dead) assert.ok(e.x > before, 'a panicked elephant runs back towards its own lines');
});

test('the Grand Muster fields any lineup, including other sides\' units', () => {
  const g = new Game({ mode: 'skirmish', faction: 'persian', seed: 9, lineup: ['elephant', 'cataphract', 'brute', 'mubariz'] });
  g.ai = {};
  assert.deepEqual(g.lineup, ['miner', 'elephant', 'cataphract', 'brute', 'mubariz']);
  assert.equal(g.teams.player.allowed.has('blade'), false, 'only the lineup can be trained');
  g.teams.player.gold = 5000;
  for (const t of ['elephant', 'cataphract', 'brute']) assert.equal(g.train('player', t).ok, true, `${t} should be trainable`);
  assert.equal(g.train('player', 'blade').reason, 'locked');
  run(g, 20, STEP);
  const mine = g.units.filter((u) => u.team === 'player').map((u) => u.type);
  for (const t of ['elephant', 'cataphract', 'brute']) assert.ok(mine.includes(t), `${t} should have been raised`);
});

test('scripted arrivals do not count against the army limit', () => {
  const g = new Game({ mode: 'campaign', level: 13, seed: 1 });
  const before = g.popUsed('enemy');
  g.spawnGroup('enemy', ['brute', 'brute']);
  assert.equal(g.popUsed('enemy'), before);
});

test('nobody fights from behind their own wall', () => {
  const g = quietGame();
  for (const teamId of ['player', 'enemy']) {
    const team = g.teams[teamId];
    team.stance = 'defend';
    for (const type of ['shield', 'blade', 'archer', 'archer', 'archer', 'archer', 'archer', 'archer', 'storm', 'storm', 'catapult', 'catapult', 'catapult']) {
      g.spawn(teamId, type, g.door(teamId));
    }
    g.formation(team);
    const wall = g.wallX(team);
    for (const u of g.units) {
      if (u.team === teamId && u.def.combat) assert.ok(team.dir * (u.slotX - wall) >= 0, `${teamId} ${u.type} slot ${Math.round(u.slotX)} is behind the wall at ${Math.round(wall)}`);
    }
  }
  // An archer fresh from the gate holds fire until it is outside, where it can be hit back.
  const g2 = quietGame();
  const archer = g2.spawn('player', 'archer', g2.door('player'));
  g2.spawn('enemy', 'blade', g2.wallX(g2.teams.player) + 60);
  g2.tick(STEP);
  assert.equal(archer.atk, null);
  assert.ok(archer.x > g2.door('player'));
  run(g2, 3, STEP);
  assert.ok(archer.x >= g2.wallX(g2.teams.player) - 4);
  // A commanded archer is held to the same rule: no shooting from behind the wall.
  const g3 = quietGame();
  const wall3 = g3.wallX(g3.teams.player);
  const held = g3.spawn('player', 'archer', wall3 - 70);
  g3.spawn('enemy', 'blade', wall3 + 140);
  g3.control('player', held.id);
  g3.setInput('player', { move: 0, attack: true, aimX: wall3 + 140 });
  let shots = 0;
  for (let t = 0; t < 4; t += STEP) {
    g3.tick(STEP);
    for (const e of g3.drainEvents()) if (e.type === 'shoot' && e.team === 'player' && e.kind !== 'turret') shots++;
  }
  assert.equal(shots, 0);
});

test('cheats mark the battle, and Win now ends it at once', () => {
  const g = quietGame();
  assert.equal(g.cheated, false);
  g.cheat('gold');
  assert.equal(g.cheated, true);
  assert.ok(g.teams.player.gold >= 1000);
  // Switches that share a name with a one-off button set the switch, not the button.
  const gold = g.teams.player.gold;
  g.cheat('gold', true);
  assert.equal(g.cheats.gold, true);
  assert.equal(g.teams.player.gold, gold);
  g.cheat('research', true);
  assert.equal(g.cheats.research, true);
  assert.equal(g.teams.player.research.done.size, 0);
  g.cheat('win');
  assert.equal(g.status, 'victory');
});

test('a besieged side still earns: sheltered miners work the inner vein', () => {
  const g = quietGame();
  const team = g.teams.player;
  g.setMinerMode('player', 'shelter');
  run(g, 4, STEP); // walk home
  const miners = g.units.filter((u) => u.team === 'player' && u.type === 'miner' && u.sheltered).length;
  assert.ok(miners >= 3);
  const before = team.gold;
  run(g, 30, STEP);
  const earned = team.gold - before - team.passive * team.incomeMult * 30;
  assert.ok(earned > miners * 20, `inner vein paid only ${Math.round(earned)}`);
  assert.ok(team.stats.vein > 0);
});

test('enemies who fall on your home ground leave spoils, but not at their own gate', () => {
  const g = quietGame();
  const team = g.teams.player;
  const near = g.spawn('enemy', 'blade', g.wallX(team) + 120);
  const before = team.gold;
  g.kill(near, g.spawn('player', 'blade', near.x - 20));
  assert.equal(Math.round(team.gold - before), Math.round(UNITS.blade.cost * 0.2));
  const far = g.spawn('enemy', 'blade', g.wallX(g.teams.enemy) - 40);
  const mid = team.gold;
  g.kill(far, g.spawn('player', 'blade', far.x - 20));
  assert.equal(team.gold, mid);
});

test('a scripted raid rides for the miners, then rides home', () => {
  const g = new Game({ mode: 'campaign', level: 1, seed: 5 });
  g.ai = {};
  run(g, 101, STEP);
  const raiders = g.units.filter((u) => u.team === 'enemy' && u.order?.kind === 'raid');
  assert.equal(raiders.length, 2);
  const start = raiders[0].x;
  run(g, 6, STEP);
  assert.ok(raiders[0].x < start - 100, 'raiders head for the miners');
  run(g, 40, STEP);
  assert.ok(raiders.every((u) => u.dead || u.order?.kind !== 'raid'), 'the raid ends');
});

test('each enemy side fights to its own plan', () => {
  const seen = { ember: new Set(), persian: new Set(), byzantine: new Set() };
  for (const faction of ['ember', 'persian', 'byzantine']) {
    for (const seed of [1, 2, 3]) {
      const g = new Game({ mode: 'skirmish', difficulty: 'soldier', seed, faction, autoplayer: true });
      for (let t = 0; t < 900 && g.status === 'playing'; t += 0.25) {
        g.tick(0.25);
        for (const e of g.drainEvents()) if (e.type === 'plan' && e.team === 'enemy') seen[faction].add(e.kind);
      }
    }
  }
  assert.ok(seen.ember.has('raid'), `ember plans: ${[...seen.ember].join(', ')}`);
  assert.ok(seen.persian.has('screen'), `persian plans: ${[...seen.persian].join(', ')}`);
  assert.ok(seen.byzantine.has('siege'), `byzantine plans: ${[...seen.byzantine].join(', ')}`);
});

test('arrows turned by a braced spearman are counted, and champions get credit for duels', () => {
  const g = quietGame();
  const sp = g.spawn('player', 'shield', g.door('player'));
  g.formation(g.teams.player);
  sp.x = sp.slotX;
  g.spawn('enemy', 'archer', sp.x + 260);
  g.setHoldX('enemy', sp.x + 140, false); // keep the archer's line where it can shoot
  g.teams.enemy.stance = 'hold';
  run(g, 8, STEP);
  assert.ok(g.teams.player.stats.braced >= 1, `braced blocks: ${g.teams.player.stats.braced}`);
  const g2 = new Game({ mode: 'campaign', level: 9, seed: 1 });
  g2.ai = {};
  const theo = g2.spawn('enemy', 'theodore', 1500);
  const champ = g2.spawn('player', 'mubariz', 1480);
  g2.damage(theo, 100, 'slash', champ);
  g2.damage(theo, theo.hp + 50, 'slash', g2.spawn('player', 'blade', 1480));
  assert.equal(g2.teams.player.stats.duels, 1);
});

test('the siege hour weakens walls and safe income from 8:00, more at 12:00', () => {
  const g = quietGame();
  assert.ok(g.siege, 'skirmish has a siege hour');
  const fort = g.teams.enemy.fortress;
  const hit = () => {
    const before = fort.hp;
    g.damage(fort, 100, 'crush', null, {});
    return before - fort.hp;
  };
  const base = hit();
  let events = [];
  while (g.time < 481) {
    g.step(STEP);
    events.push(...g.drainEvents());
  }
  assert.ok(events.some((e) => e.type === 'siegeSoon'));
  assert.ok(events.some((e) => e.type === 'siegeHour' && e.stage === 1));
  assert.ok(Math.abs(hit() / base - 1.5) < 0.01);
  while (g.time < 721) g.step(STEP);
  assert.equal(g.siege.stage, 2);
  assert.ok(Math.abs(hit() / base - 2) < 0.01);
  // Missions keep their own clocks.
  assert.equal(new Game({ mode: 'campaign', level: 2, seed: 1 }).siege, null);
});

test('a mission is won by its objective: relief cannot flatten the walls instead', () => {
  const g = new Game({ mode: 'campaign', level: 2, seed: 1 });
  g.ai = {};
  assert.equal(g.objective.kind, 'hold');
  const fort = g.teams.enemy.fortress;
  for (let i = 0; i < 200; i++) g.damage(fort, 500, 'crush', null, {});
  assert.ok(fort.alive);
  assert.ok(Math.abs(fort.hp - fort.maxHp * 0.15) < 1);
  assert.ok(g.drainEvents().some((e) => e.type === 'script' && /walls hold/.test(e.msg)));
});

test('relief heroes fight at your line unless the relief routs the enemy', () => {
  const g = new Game({ mode: 'campaign', level: 12, seed: 1 });
  g.ai = {};
  g.reinforce(g.level.allies[0]);
  const khalid = g.units.find((u) => u.type === 'khalid');
  assert.ok(khalid.leash, 'a relief that does not rout stays leashed');
  const g4 = new Game({ mode: 'campaign', level: 4, seed: 1 });
  g4.ai = {};
  g4.reinforce(g4.level.allies[0]);
  assert.ok(!g4.units.find((u) => u.type === 'khalid').leash, 'the rout at the Sword Arrives sweeps on');
});
