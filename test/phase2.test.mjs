import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/sim/game.mjs';
import { UNITS } from '../src/data.mjs';

function run(game, seconds, dt = STEP) {
  for (let t = 0; t < seconds && game.status === 'playing'; t += dt) game.tick(dt);
}

test('frontline interception: braced spearman impales cavalry charging past toward an archer', () => {
  const g = new Game({ mode: 'skirmish', seed: 11 });
  g.ai = {};
  g.teams.player.stance = 'hold';
  g.setHoldX('player', 1000, false);
  g.teams.enemy.stance = 'attack';
  const spear = g.spawn('player', 'shield', 1000);
  spear.braced = true;
  spear.facing = 1;
  const archer = g.spawn('player', 'archer', 880);
  const lancer = g.spawn('enemy', 'lancer', 1120);
  lancer.facing = -1;
  lancer.chargeT = lancer.def.charge.ready + 0.2;
  lancer.target = archer.id;
  lancer.retarget = 5;

  let impaled = false;
  for (let i = 0; i < 90; i++) {
    g.step(STEP);
    if (g.drainEvents().some((e) => e.type === 'impale')) {
      impaled = true;
      break;
    }
  }
  assert.ok(impaled, 'braced spearman should intercept and impale charging lancer targeting rear archer');
  assert.ok(lancer.x > spear.x, 'lancer should be stopped in front of the spearman');
  assert.equal(archer.hp, archer.maxHp, 'rear archer should remain untouched');
});

test('mass push, domino knockback and rear flanking bonus', () => {
  const g = new Game({ mode: 'skirmish', seed: 12 });
  g.ai = {};
  const blade = g.spawn('player', 'blade', 1000);
  const elephant = g.spawn('enemy', 'elephant', 1010);
  const b0 = blade.x;
  const e0 = elephant.x;
  for (let i = 0; i < 15; i++) g.resolveFrontline(STEP);
  assert.ok((b0 - blade.x) > (elephant.x - e0) * 2.5, 'heavier elephant should push light swordsman further');

  // Domino knockback bowls over a second soldier standing behind.
  const g2 = new Game({ mode: 'skirmish', seed: 13 });
  g2.ai = {};
  const attacker = g2.spawn('player', 'blade', 960);
  const front = g2.spawn('enemy', 'blade', 1000);
  const back = g2.spawn('enemy', 'blade', 1022);
  g2.damage(front, 20, 'crush', attacker, { knock: 160, heavy: true });
  assert.ok(back.stun > 0 && back.kb > 0, 'domino knockback should stagger and shove soldier behind');

  // Rear flanking deals +25% damage and bypasses frontal bracing.
  const g3 = new Game({ mode: 'skirmish', seed: 14 });
  g3.ai = {};
  const srcFront = g3.spawn('player', 'blade', 970);
  const srcRear = g3.spawn('player', 'blade', 1030);
  const victimA = g3.spawn('enemy', 'blade', 1000);
  const victimB = g3.spawn('enemy', 'blade', 1000);
  victimA.facing = -1;
  victimB.facing = -1;
  const dFront = g3.damage(victimA, 40, 'slash', srcFront);
  const dFlank = g3.damage(victimB, 40, 'slash', srcRear);
  assert.ok(Math.abs(dFlank / dFront - 1.25) < 0.01, `expected 1.25x rear flank bonus, got ${dFlank / dFront}`);

  const shield = g3.spawn('enemy', 'shield', 1000);
  shield.facing = -1;
  shield.braced = true;
  const dShieldFront = g3.damage(shield, 40, 'pierce', srcFront);
  const dShieldRear = g3.damage(shield, 40, 'pierce', srcRear);
  assert.ok(dShieldRear > dShieldFront * 3, 'rear attack must bypass frontal shield brace');
});

test('War Elephant fire panic stampedes and tramples friendly soldiers', () => {
  const g = new Game({ mode: 'skirmish', seed: 15, faction: 'persian' });
  g.ai = {};
  const elephant = g.spawn('enemy', 'elephant', 1100);
  const ally = g.spawn('enemy', 'blade', 1140);
  const naffat = g.spawn('player', 'storm', 920);
  // Apply concentrated fire damage to drive panicMeter to 100.
  for (let i = 0; i < 4 && elephant.panicT <= 0; i++) {
    g.damage(elephant, 35, 'magic', naffat, { burn: 2.5 });
  }
  assert.ok(elephant.panicT > 0, 'concentrated fire should trigger War Elephant panic');
  const hp0 = ally.hp;
  run(g, 1.8);
  assert.ok(ally.dead || ally.hp < hp0, 'panicked stampeding elephant should trample friendly soldier behind it');
});

test('fire hazards ignite crossers, rain extinguishes fire 2x faster, and sandstorm shifts arrows', () => {
  const g = new Game({ mode: 'skirmish', seed: 16 });
  g.ai = {};
  g.addFirePatch(1000, 'player', 55, 5);
  assert.equal(g.hazards.length, 1);
  const foe = g.spawn('enemy', 'blade', 1005);
  const hp0 = foe.hp;
  run(g, 0.5);
  assert.ok(foe.burnT > 0 && foe.hp < hp0, 'ground fire patch should ignite and damage opposing soldiers');

  const gRain = new Game({ mode: 'skirmish', seed: 16 });
  gRain.ai = {};
  gRain.weather = 'rain';
  const u1 = gRain.spawn('enemy', 'blade', 900);
  u1.burnT = 2;
  gRain.step(STEP);
  assert.ok(u1.burnT < 2 - STEP * 1.9, 'rain should extinguish burning twice as fast');

  const gStorm = new Game({ mode: 'skirmish', seed: 16, feature: 'storms' });
  gStorm.ai = {};
  gStorm.weather = 'sandstorm';
  assert.notEqual(gStorm.windAt(), 0, 'sandstorm should generate deterministic horizontal wind');
});

test('Contested Center Waystation captures, enables forward drop-off and archer range bonus', () => {
  const g = new Game({ mode: 'skirmish', seed: 17 });
  g.ai = {};
  assert.ok(g.waystation, 'skirmish mode should have a Contested Center Waystation');
  const guard = g.spawn('player', 'blade', g.waystation.x);
  g.teams.player.stance = 'hold';
  g.setHoldX('player', g.waystation.x, false);
  run(g, 4.5);
  assert.equal(g.waystation.owner, 'player', 'uncontested guard should capture the Waystation in ~4s');

  // A miner carrying gold from the center vein drops it at the Waystation's drop-off, a short
  // carry back toward home (not at the vein itself, which paid far too much, and not at home).
  const drop = g.wayDrop(g.teams.player);
  assert.ok(drop < g.waystation.x && drop > g.door('player') + 600, 'the drop-off sits on our side of the post, far from home');
  const miner = g.spawn('player', 'miner', g.waystation.x + 25);
  miner.carry = 24;
  miner.state = 'carry';
  const goldBefore = g.teams.player.gold;
  let depositX = null;
  for (let i = 0; i < 60 * 4 && depositX == null; i++) {
    g.step(STEP);
    if (miner.carry === 0) depositX = miner.x;
  }
  assert.ok(depositX != null, 'miner should deposit at the Waystation drop-off instead of walking home');
  assert.ok(Math.abs(depositX - drop) < 60, 'the deposit happens at the drop-off');
  assert.ok(g.teams.player.gold >= goldBefore + 24, 'Waystation deposit should credit team gold');
  void guard;
});

test('direct control: parry + riposte, dodge invulnerability, attack buffer, heavy strike and AP arrow', () => {
  const g = new Game({ mode: 'skirmish', seed: 18 });
  g.ai = {};
  const hero = g.spawn('player', 'blade', 1000);
  const foe = g.spawn('enemy', 'blade', 1030);
  hero.facing = 1;
  foe.facing = -1;
  g.control('player', hero.id);

  // Timed parry negates hit, stuns melee attacker and grants riposte.
  g.setInput('player', { move: 0, dodge: true });
  g.step(STEP);
  assert.ok(hero.parryT > 0, 'stationary dodge triggers timed parry stance');
  const dmgParried = g.damage(hero, 40, 'slash', foe);
  assert.equal(dmgParried, 0, 'parry must negate incoming damage');
  assert.ok(foe.stun >= 0.6, 'parry must stagger melee attacker');
  assert.ok(hero.riposteT > 1.0, 'parry must open riposte damage window');

  // Quick-step dodge grants invulnerability.
  hero.dodgeCd = 0;
  hero.parryT = 0;
  g.setInput('player', { move: -1, dodge: true });
  g.step(STEP);
  assert.ok(hero.dodgeT > 0, 'moving dodge triggers quick-step');
  assert.equal(g.damage(hero, 40, 'slash', foe), 0, 'quick-step dodge must grant invulnerability');

  // Charged melee heavy strike breaks shield brace.
  hero.dodgeT = 0;
  hero.cd = 0;
  const shield = g.spawn('enemy', 'shield', 1020);
  shield.facing = -1;
  shield.braced = true;
  hero.x = 995;
  hero.facing = 1;
  g.setInput('player', { move: 0, charging: true });
  run(g, 0.55);
  assert.ok(hero.drawT >= 0.45, 'holding charge builds melee drawT');
  g.setInput('player', { charging: false, releaseCharge: true });
  run(g, 0.35);
  assert.equal(shield.braced, false, 'charged heavy strike should break shield brace');

  // Full-draw archer fires high-velocity AP arrow.
  const arch = g.spawn('player', 'archer', 800);
  arch.cd = 0;
  g.control('player', arch.id);
  g.setInput('player', { move: 0, aimX: 1100, charging: true });
  run(g, 0.6);
  g.setInput('player', { charging: false, releaseCharge: true });
  run(g, 0.15);
  const apArrow = g.projectiles.find((p) => p.kind === 'arrow' && p.ap);
  assert.ok(apArrow, 'full-draw archer release should launch an armor-piercing arrow');
});

test('formation modes, cavalry flank raid, local morale shock and Skirmish mutators', () => {
  const g = new Game({ mode: 'skirmish', seed: 19, feature: 'night' });
  g.ai = {};
  assert.ok(g.feat?.dark > 0.5, 'Skirmish night mutator should enable darkness');

  const s1 = g.spawn('player', 'shield', 900);
  const s2 = g.spawn('player', 'shield', 900);
  g.setFormation('player', 'tight');
  const tightGap = Math.abs(s1.slotX - s2.slotX);
  g.setFormation('player', 'loose');
  const looseGap = Math.abs(s1.slotX - s2.slotX);
  assert.ok(looseGap > tightGap * 1.8, 'loose formation should spread slots wider than tight formation');

  // Tight formation adds +15% frontal shield resist.
  s1.facing = 1;
  s1.braced = true;
  const foeArch = g.spawn('enemy', 'archer', 1100);
  g.setFormation('player', 'normal');
  const dNorm = g.damage(s1, 40, 'pierce', foeArch);
  g.setFormation('player', 'tight');
  const dTight = g.damage(s1, 40, 'pierce', foeArch);
  assert.ok(dTight < dNorm * 0.9, 'tight formation braced shield should take less frontal damage');

  // Cavalry flank raid dispatches fit cavalry.
  const l1 = g.spawn('player', 'lancer', 850);
  const l2 = g.spawn('player', 'lancer', 870);
  const sent = g.raidCavalry('player');
  assert.equal(sent, 2);
  assert.equal(l1.order?.kind, 'raid');
  assert.equal(l2.order?.flank, true);

  // Morale shock shakes regular soldiers unless steadied by a nearby hero.
  const b1 = g.spawn('enemy', 'blade', 1300);
  g.moraleShock('enemy', 1310, 200, 3);
  assert.ok(b1.shakenT > 2, 'regular soldier should be shaken by morale shock');
  const cmd = g.spawn('enemy', 'rostam', 1330);
  g.step(STEP);
  assert.equal(b1.shakenT, 0, 'nearby commander/hero should steady shaken soldiers');
  void cmd;
  void UNITS;
});
