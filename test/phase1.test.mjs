import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/sim/game.mjs';
import { CAMPAIGN, MAPS, UNITS } from '../src/data.mjs';
import { featureSpeed, featureDealt, MUD } from '../src/sim/features.mjs';
import { trialOf, trialLevel } from '../src/trials.mjs';
import { dailyChallenge } from '../src/challenges.mjs';

function run(game, seconds, dt = STEP) {
  for (let t = 0; t < seconds && game.status === 'playing'; t += dt) game.tick(dt);
}

test('Walaja: encirclement weakens enemies, ambush riders sweep left, and fast victory records trapSwift', () => {
  const g = new Game({ mode: 'campaign', level: 22, seed: 3 });
  assert.equal(g.feat, null);
  const foe = g.units.find((u) => u.team === 'enemy' && u.def.combat);
  assert.ok(foe);
  const baseMult = g.dmgMult(foe);
  foe.encircledT = 4;
  assert.ok(Math.abs(featureDealt(g, foe) - 0.8) < 1e-6);
  assert.ok(Math.abs(g.dmgMult(foe) - baseMult * 0.8) < 1e-6);

  // Advance until full trap strength so Muthanna spawns with the ambush columns.
  g.ai = {};
  g.time = 160;
  g.objective.charge = 1;
  assert.equal(g.springTrap('player'), true);
  const ambush = g.units.filter((u) => u.team === 'player' && u.ally);
  assert.ok(ambush.length >= 10);
  assert.ok(ambush.every((u) => u.order?.kind === 'sweep'), 'all ambush riders including hero receive sweep order');

  // Completing the objective in <25s after springing the trap still records st.swift.
  g.scriptDone.add(0);
  g.scriptDone.add(1);
  g.scriptDone.add(2);
  g.scriptDone.add(3);
  for (const u of g.units) if (u.team === 'enemy' && u.field) g.kill(u, null);
  g.step(STEP);
  assert.equal(g.status, 'victory');
  assert.ok(g.objective.swift != null && g.objective.swift >= 0.8, `expected swift ratio, got ${g.objective.swift}`);
});

test('Samawa wells: douse raids target held player wells', () => {
  const g = new Game({ mode: 'campaign', level: 24, seed: 4 });
  g.ai = {};
  assert.equal(typeof g.objective.douse, 'function');
  g.objective.wells[0].owner = 'player';
  const raiders = [g.spawn('enemy', 'blade', 2800), g.spawn('enemy', 'lancer', 2820)];
  g.objective.douse(g, raiders);
  assert.ok(raiders.every((u) => u.order?.kind === 'guard' && Math.abs(u.order.x - (g.objective.wells[0].x + 14)) < 1));
});

test('Fihl mud: mounted commanders slow at cavalry speed', () => {
  const g = new Game({ mode: 'campaign', level: 23, seed: 5 });
  g.feat.mud.on = true;
  const x = (g.feat.mud.zones[0][0] + g.feat.mud.zones[0][1]) / 2;
  const theo = g.spawn('enemy', 'theodore', x);
  assert.ok(Math.abs(featureSpeed(g, theo) - MUD.horse) < 1e-6, `expected ${MUD.horse}, got ${featureSpeed(g, theo)}`);
});

test('burn DoT kills credit the burner in stats.kills', () => {
  const g = new Game({ mode: 'skirmish', seed: 7 });
  g.ai = {};
  const victim = g.spawn('enemy', 'blade', 1200);
  victim.hp = 2;
  victim.burnT = 2;
  victim.burnBy = 'player';
  const before = g.teams.player.stats.kills;
  run(g, 0.5);
  assert.equal(victim.dead, true);
  assert.equal(g.teams.player.stats.kills, before + 1);
});

test('Jerusalem sally: beating George last triggers sallyBeaten resolve drop', () => {
  const g = new Game({ mode: 'campaign', level: 25, seed: 2 });
  g.ai = {};
  const george = g.spawn('enemy', 'george', 1600);
  george.sally = 3;
  const before = g.objective.resolve;
  g.damage(george, 99999, 'slash', g.spawn('player', 'mubariz', 1580));
  assert.equal(george.withdrawing, true);
  assert.ok(g.objective.beaten.has(3), 'sally 3 marked beaten on commander withdrawal');
  assert.equal(g.objective.resolve, before - (g.objective.def.sally ?? 8));
});

test('AI Forge saving picks affordable-later upgrades and Nahavand lure holds in front of walls', () => {
  const g = new Game({ mode: 'skirmish', difficulty: 'veteran', seed: 9 });
  g.teams.enemy.gold = 20;
  for (let i = 0; i < 6; i++) g.spawn('enemy', 'blade', 2000 + i * 10);
  const pick = g.ai.enemy.pickResearch(g.army('enemy'));
  assert.ok(pick, 'AI should pick a Forge project to save for even when currently short on gold');

  const nah = new Game({ mode: 'campaign', level: 16, seed: 3 });
  const ef = nah.teams.enemy.fortress;
  const ov = nah.ai.enemy.objectiveStance(nah.teams.enemy, nah.army('enemy'), 100, 100, nah.frontX(ef));
  assert.equal(ov.stance, 'hold');
  assert.ok(ov.holdX < nah.frontX(ef), `expected enemy holdX (${ov.holdX}) in front of walls (${nah.frontX(ef)})`);
});

test('bound captives do not absorb arrows and smite clears sheltered miners', () => {
  const g = new Game({ mode: 'campaign', level: 10, seed: 4 });
  g.ai = {};
  const captive = g.units.find((u) => u.type === 'captive' && u.bound);
  assert.ok(captive);
  // Fire an enemy arrow straight through the bound captive's position.
  g.projectiles.push({
    kind: 'arrow', team: 'enemy', src: null, x: captive.x, y: 20, px: captive.x + 5, py: 20,
    vx: -200, vy: 0, z: captive.z, dmg: 30, fire: false, age: 0,
  });
  g.step(STEP);
  assert.equal(g.projectiles.length, 1, 'arrow should pass through bound captive');

  const g2 = new Game({ mode: 'skirmish', seed: 4 });
  g2.ai = {};
  g2.teams.enemy.fortress.sheltered = 4;
  g2.cheat('smite');
  assert.equal(g2.teams.enemy.fortress.sheltered, 0);
});

test('controlled gallop preserves charge while stationary and Grand Muster Ghul gets Mail Coats HP', () => {
  const g = new Game({ mode: 'skirmish', seed: 8 });
  g.ai = {};
  g.teams.enemy.stance = 'attack';
  const lancer = g.spawn('player', 'lancer', 900);
  lancer.abilityCd = 0;
  lancer.cd = 0;
  const foe = g.spawn('enemy', 'blade', 945);
  g.control('player', lancer.id);
  g.setInput('player', { move: 0, ability: true, attack: false });
  g.step(STEP);
  assert.ok(lancer.chargeT >= lancer.def.charge.ready, 'gallop keeps charge ready while stationary during grace');
  g.setInput('player', { move: 0, ability: false, attack: true });
  run(g, 0.5);
  assert.ok(foe.dead || foe.maxHp - foe.hp > UNITS.lancer.atk.dmg * 1.8, 'stationary gallop strike lands as charge');

  const m = new Game({ mode: 'skirmish', seed: 8, muster: ['blade', 'brute'] });
  m.ai = {};
  m.teams.player.gold = 5000;
  const ghul = m.spawn('player', 'brute', 700);
  m.research('player', 'armor');
  run(m, 35);
  assert.ok(Math.abs(ghul.maxHp - UNITS.brute.hp * 1.2) < 0.01, 'existing player Ghul gains Mail Coats HP');
  const ghul2 = m.spawn('player', 'brute', 720);
  assert.ok(Math.abs(ghul2.maxHp - UNITS.brute.hp * 1.2) < 0.01, 'newly spawned player Ghul gains Mail Coats HP');
});

test('challenge-1 restricts its base level and dailyChallenge never picks campaignOnly maps', () => {
  const t = trialOf('challenge-1');
  const base = CAMPAIGN.find((l) => l.id === t.level);
  const copy = trialLevel(base, t);
  assert.ok(copy.units.length < base.units.length, 'challenge-1 should genuinely restrict its base level roster');

  const forbidden = new Set(MAPS.filter((m) => m.campaignOnly).map((m) => m.id));
  assert.ok(forbidden.size > 0);
  for (let d = 1; d <= 60; d++) {
    const dt = new Date(Date.UTC(2026, 0, d)).toISOString().slice(0, 10);
    const ch = dailyChallenge(dt);
    assert.ok(!forbidden.has(ch.mapId), `daily ${dt} picked campaignOnly map ${ch.mapId}`);
  }
});
