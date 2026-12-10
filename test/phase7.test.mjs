// Phase 7: High-Ground Ridges, Destructible Trenches, Multi-Day Phases, Coastal Fire-Ships,
// Skirmish mutators, and retrofitted campaign setpieces (Battles 3, 6, 7, 12, 13).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/sim/game.mjs';
import { RIDGE, ridgeAt, featureRange, featureSpeed, featureDealt, featureTaken } from '../src/sim/features.mjs';
import { ReplayRecorder, ReplayPlayer } from '../src/sim/replay.mjs';

const run = (g, secs) => {
  for (let t = 0; t < secs && g.status === 'playing'; t += 0.1) g.tick(0.1);
};

test('high-ground ridge grants +20% range, +15% damage, 0.85x melee taken, and slows uphill climb', () => {
  const g = new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 11, feature: 'ridge', noEnemyAi: true });
  const r = g.feat.ridges[0];
  const crestX = (r.a + r.b) / 2;
  const flatX = r.a - r.ramp - 60;
  const uphillX = r.a - r.ramp * 0.5;

  assert.equal(ridgeAt(g, flatX).on, false);
  assert.equal(ridgeAt(g, flatX).h, 0);
  assert.equal(ridgeAt(g, crestX).on, true);
  assert.equal(ridgeAt(g, crestX).h, r.h);

  const archFlat = g.spawn('player', 'archer', flatX);
  const archCrest = g.spawn('player', 'archer', crestX);
  assert.equal(featureRange(g, archFlat), 1);
  assert.equal(featureRange(g, archCrest), RIDGE.range);
  assert.ok(Math.abs(featureDealt(g, archCrest) / featureDealt(g, archFlat) - RIDGE.dmg) < 1e-6);

  const bladeFlat = g.spawn('player', 'blade', flatX);
  const bladeCrest = g.spawn('player', 'blade', crestX);
  const enemyBlade = g.spawn('enemy', 'blade', crestX + 20);
  const enemyCat = g.spawn('enemy', 'catapult', crestX + 350);
  assert.equal(featureTaken(g, bladeFlat, 'slash', enemyBlade), 1);
  assert.equal(featureTaken(g, bladeCrest, 'slash', enemyBlade), RIDGE.meleeTaken);
  assert.equal(featureTaken(g, bladeCrest, 'crush', enemyCat), 1, 'ranged siege boulders ignore melee high-ground reduction');

  const climber = g.spawn('player', 'blade', uphillX);
  climber.facing = 1;
  assert.equal(featureSpeed(g, climber, 1), RIDGE.uphill, 'climbing uphill is slowed');
  assert.equal(featureSpeed(g, climber, -1), 1, 'descending downhill is not slowed');
});

test('destructible earthwork trench stops cavalry charges, takes 2.5x from Sappers, and opens once breached', () => {
  const g = new Game({ mode: 'campaign', level: 7, seed: 12 });
  g.ai = {};
  for (const u of g.units) if (u.def.combat) u.dead = true;
  const tr = g.feat.trenches[0];
  assert.ok(tr && tr.intact, 'Battle 7 has Tigris Earthworks');

  // Charging cavalry slams into the intact enemy trench and has its charge broken.
  const rider = g.spawn('player', 'lancer', tr.x - tr.hw - 55);
  rider.chargeT = 3;
  rider.facing = 1;
  const hpBefore = rider.hp;
  const prevX = rider.x;
  rider.x = tr.x + 10;
  g.clampX(rider, prevX);
  assert.ok(rider.x < tr.x, 'cavalry cannot pass intact enemy earthwork');
  assert.equal(rider.chargeT, 0, 'charge broken on earthwork spikes');
  assert.ok(rider.hp < hpBefore, 'rider takes spike damage on impact');

  // Sapper deals 2.5x siege damage to earthworks and breaches it cleanly.
  const sapper = g.spawn('player', 'sapper', tr.x - tr.hw - 10);
  const blade = g.spawn('player', 'blade', tr.x - tr.hw - 10);
  const dBlade = g.damage(tr, 40, 'slash', blade);
  const dSapper = g.damage(tr, 40, 'crush', sapper);
  assert.ok(dSapper > dBlade * 2.2, `sapper (${dSapper}) should shred earthworks vs blade (${dBlade})`);

  let breached = false;
  g.damage(tr, tr.hp + 50, 'crush', sapper);
  for (const ev of g.drainEvents()) if (ev.type === 'trenchBreached') breached = true;
  assert.equal(tr.intact, false, 'earthwork is breached at 0 HP');
  assert.equal(breached, true, 'trenchBreached event emitted');

  // Units now advance freely through the breached gap.
  const prev2 = blade.x;
  blade.x = tr.x + 40;
  g.clampX(blade, prev2);
  assert.equal(blade.x, tr.x + 40, 'units cross freely once earthwork is breached');
});

test('multi-day battle phases shift weather/atmosphere, award supplies, and stay replay-deterministic', () => {
  const cfg = { mode: 'skirmish', mapId: 'sunscar', seed: 19, feature: 'phases', noEnemyAi: true };
  const g1 = new Game(cfg);
  const rec = new ReplayRecorder(cfg);
  let phaseEvents = 0;

  assert.equal(g1.feat.phases.idx, 0);
  const gold0 = g1.teams.player.gold;
  const injured = g1.spawn('player', 'blade', 700);
  injured.hp = injured.maxHp * 0.5;
  injured.shakenT = 4;

  // Step through Day II (105s) and Day III Sandstorm (210s).
  for (let i = 0; i < 60 * 215; i++) {
    g1.step(1 / 60);
    for (const ev of g1.drainEvents()) if (ev.type === 'battlePhase') phaseEvents++;
  }
  assert.equal(phaseEvents, 2, 'shifted through Day II and Day III');
  assert.equal(g1.feat.phases.idx, 2);
  assert.equal(g1.weather, 'sandstorm');
  assert.equal(g1.feat.phases.stormOn, true);
  assert.ok(Math.abs(g1.windAt()) > 1, 'sandstorm phase produces wind');
  assert.ok(g1.teams.player.gold > gold0 + 200, 'supply bursts awarded across phases');
  assert.equal(injured.shakenT, 0, 'morale cleansed on phase shift');

  // Determinism check with ReplayPlayer on the exact same config.
  const gA = new Game(cfg);
  const recA = new ReplayRecorder(cfg);
  for (let i = 0; i < 60 * 112; i++) {
    if (i === 120) {
      recA.record(gA.tickCount, 'player', { c: 'train', u: 'blade' });
      gA.applyCommand('player', { c: 'train', u: 'blade' });
    }
    gA.step(1 / 60);
    gA.drainEvents();
  }
  const rep = recA.finish(gA);
  const player = new ReplayPlayer(rep);
  const res = player.runToEnd();
  assert.equal(res.matches, true, 'multi-day phase battle replays bit-identically');
  assert.equal(res.hash, gA.checksum(), 'multi-day phase checksum matches');
});

test('coastal fire-ships telegraph and fire Greek Fire until all Signal Towers are captured', () => {
  const g = new Game({ mode: 'skirmish', mapId: 'damascus', seed: 23, feature: 'coast', noEnemyAi: true });
  const c = g.feat.coast;
  assert.ok(c && c.towers.length === 2 && !c.silenced);

  // Place a target squad in the midfield so fire-ships telegraph and strike them.
  const squad = [
    g.spawn('player', 'blade', g.width * 0.48),
    g.spawn('player', 'blade', g.width * 0.49),
    g.spawn('player', 'archer', g.width * 0.50),
  ];
  for (const u of squad) u.order = { kind: 'guard', x: u.x };
  const hpSum0 = squad.reduce((s, u) => s + u.hp, 0);

  let warned = false;
  let volleyed = false;
  for (let i = 0; i < 60 * 32; i++) {
    g.step(1 / 60);
    for (const ev of g.drainEvents()) {
      if (ev.type === 'coastWarn') warned = true;
      if (ev.type === 'coastVolley') volleyed = true;
    }
  }
  assert.ok(warned, 'fire-ships telegraphed Greek Fire warning');
  assert.ok(volleyed, 'fire-ships fired Greek Fire volley');
  const hpSum1 = squad.reduce((s, u) => s + u.hp, 0);
  assert.ok(hpSum1 < hpSum0, 'Greek Fire volley damaged shoreline units');
  assert.ok(g.hazards.some((h) => h.kind === 'fire'), 'Greek Fire left burning shoreline patches');

  // Capture both Signal Towers to silence the fleet permanently.
  for (const tw of c.towers) {
    const cap = g.spawn('player', 'shield', tw.x);
    cap.order = { kind: 'guard', x: tw.x };
  }
  let silenced = false;
  for (let i = 0; i < 60 * 6; i++) {
    g.step(1 / 60);
    for (const ev of g.drainEvents()) if (ev.type === 'coastSilenced') silenced = true;
  }
  assert.equal(c.silenced, true, 'all towers captured silences offshore fire-ships');
  assert.equal(silenced, true, 'coastSilenced event emitted');
});

test('all five retrofitted campaign assaults initialize their Phase 7 setpiece mechanics', () => {
  const b3 = new Game({ mode: 'campaign', level: 3, seed: 1 });
  assert.ok(b3.feat?.mud?.on && b3.feat?.ridges?.length === 1, 'Battle 3 has reed mud channels + dry ridge island');

  const b6 = new Game({ mode: 'campaign', level: 6, seed: 1 });
  assert.equal(b6.feat?.phases?.list?.length, 3, 'Battle 6 has 3-day Qadisiyyah phases');

  const b7 = new Game({ mode: 'campaign', level: 7, seed: 1 });
  assert.ok(b7.feat?.trenches?.length === 1 && b7.feat.trenches[0].intact, 'Battle 7 has Tigris Earthworks trench');

  const b12 = new Game({ mode: 'campaign', level: 12, seed: 1 });
  assert.ok(b12.feat?.ridges?.length === 1 && b12.feat?.phases?.list?.length === 3, 'Battle 12 has Yarmouk ridge + 3 phases');

  const b13 = new Game({ mode: 'campaign', level: 13, seed: 1 });
  assert.ok(b13.feat?.ridges?.length === 1 && b13.feat?.trenches?.length === 1, 'Battle 13 has basalt ridge + ash-wood barricade');
});
