// Phase 6 verification: four new thematic units (Sapper, Standard-Bearer, Horse Archer,
// Heavy Ballista), Commander Resolve & War-Horn orders (including deterministic Replay & Lockstep),
// Tier-2 Capstone Forge mutual exclusion, Veteran Ranks I-III & Specialization Traits, and Pre-Battle Gambits.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Game, STEP } from '../src/sim/game.mjs';
import { UNITS, CAPSTONES, ALL_RESEARCH, TRAINABLE } from '../src/data.mjs';
import { GAMBITS, RESOLVE_ORDERS, VETERAN_TRAITS, veteranRank, traitForUnit, updateVeteransAfterBattle } from '../src/council.mjs';
import { ReplayRecorder, encodeReplay, verifyReplay } from '../src/sim/replay.mjs';
import { LockstepSession, createLoopbackPair } from '../src/net/lockstep.mjs';

function stepFor(g, seconds, dt = STEP) {
  const steps = Math.round(seconds / dt);
  const events = [];
  for (let i = 0; i < steps; i++) {
    g.step(dt);
    events.push(...g.drainEvents());
  }
  return events;
}

describe('Phase 6: Four New Thematic Units', () => {
  it('Sapper resists frontal arrows with mantlet, deals 2.5x wall dmg, repairs siege, and plants anti-cavalry stakes', () => {
    const g = new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 601 });
    g.ai = {};
    const sap = g.spawn('player', 'sapper', 900);
    const blade = g.spawn('player', 'blade', 940);
    const arch = g.spawn('enemy', 'archer', 1200);
    sap.facing = 1;
    blade.facing = 1;

    const dmgSap = g.damage(sap, 40, 'pierce', arch);
    const dmgBlade = g.damage(blade, 40, 'pierce', arch);
    assert.ok(dmgSap <= dmgBlade * 0.55, `Sapper mantlet should halve frontal arrow damage (${dmgSap} vs ${dmgBlade})`);

    // 2.5x damage against fortifications.
    const fort = g.teams.enemy.fortress;
    const before = fort.hp;
    const wallHit = g.damage(fort, 20, 'crush', sap);
    const bladeWallHit = g.damage(fort, 20, 'crush', blade);
    assert.ok(wallHit > bladeWallHit * 2.2, `Sapper should deal 2.5x wall damage (${wallHit} vs ${bladeWallHit})`);
    assert.ok(fort.hp < before);

    // Out-of-combat repair on nearby friendly siege engine.
    const cat = g.spawn('player', 'catapult', 860);
    cat.hp = cat.maxHp * 0.5;
    sap.lastHit = -10;
    sap.repairT = 0.05;
    const repEv = stepFor(g, 0.6);
    assert.ok(cat.hp > cat.maxHp * 0.5, 'Sapper should repair damaged friendly siege engine');
    assert.ok(repEv.some((e) => e.type === 'repair'), 'repair should emit repair event');

    // Spiked Stakes impale charging cavalry.
    g.addStakes(1050, 'player', 1);
    const rider = g.spawn('enemy', 'lancer', 1070);
    rider.facing = -1;
    rider.chargeT = 1.2;
    const impEv = stepFor(g, 0.25);
    assert.ok(rider.hp < rider.maxHp - 50, 'Stakes should deal heavy anti-cavalry spear damage');
    assert.ok(rider.stun > 0.5, 'Stakes should stun charging rider');
    assert.equal(rider.chargeT, 0, 'Stakes should break cavalry charge');
    assert.ok(impEv.some((e) => e.type === 'impale' && e.stakes), 'Stakes impalement should emit stakes impale event');
  });

  it('Standard-Bearer projects rally aura, bandaging & rally burst, and shocks allies on death', () => {
    const g = new Game({ mode: 'skirmish', mapId: 'damascus', seed: 602 });
    g.ai = {};
    const ban = g.spawn('player', 'banner', 900);
    const ally1 = g.spawn('player', 'blade', 950);
    const ally2 = g.spawn('player', 'blade', 990);
    ally1.hp = ally1.maxHp * 0.6;
    ally1.lastHit = -10;
    ban.bannerPulseT = 0.05;

    stepFor(g, 0.5);
    assert.ok(ally1.standardAuraT > 0 && ally2.standardAuraT > 0, 'Standard-Bearer should refresh standardAuraT on nearby allies');
    assert.ok(ally1.hp > ally1.maxHp * 0.6, 'Standard-Bearer should gently bandage out-of-combat allies');

    // Morale shock immunity while Standard-Bearer lives.
    g.moraleShock('player', 950, 200, 4);
    assert.equal(ally1.shakenT, 0, 'allies under the Standard should resist morale shock');

    // Raise the Standard ability heals and buffs.
    const hpBeforeRally = ally1.hp;
    g.resolveAttack(ban, { kind: 'bannerRally' });
    assert.ok(ally1.hp >= hpBeforeRally + 20, 'bannerRally should heal nearby allies');
    assert.ok(ally1.buffT >= 4.5, 'bannerRally should grant combat buff');

    // Killing the Standard-Bearer triggers morale shock on nearby troops.
    g.kill(ban, null);
    assert.ok(ally1.shakenT > 0 && ally2.shakenT > 0, 'Standard-Bearer falling should shake nearby troops');
  });

  it('Horse Archer kites backward from closing melee and executes Parthian Shot retreat burst', () => {
    const g = new Game({ mode: 'skirmish', mapId: 'ctesiphon', seed: 603 });
    g.ai = {};
    const ha = g.spawn('player', 'horsearcher', 1100);
    const foe = g.spawn('enemy', 'blade', 1190);
    g.setStance('player', 'hold');
    g.setHoldX('player', 1100, false);
    g.setStance('enemy', 'attack');
    ha.cd = 1.0; // on cooldown so it kites away from closing enemy blade
    const startX = ha.x;
    stepFor(g, 0.45);
    assert.ok(ha.x < startX - 20, `Horse Archer should kite backward when melee closes (${ha.x} vs ${startX})`);
    assert.equal(ha.facing, 1, 'Horse Archer keeps facing the pursuing enemy while kiting');

    // Parthian Shot leaps back and fires 3 arrows.
    const preX = ha.x;
    const prevProj = g.projectiles.length;
    g.resolveAttack(ha, { kind: 'parthian', target: foe.id, aimX: foe.x });
    assert.ok(ha.x < preX - 40, 'Parthian Shot should leap backward');
    assert.ok(ha.parthianT > 0.3, 'Parthian Shot should set parthianT pose timer');
    assert.equal(g.projectiles.length, prevProj + 3, 'Parthian Shot should fire 3 rapid arrows');
  });

  it('Heavy Ballista fires piercing iron bolts that skewer 3 foes in a line and shred elephants', () => {
    const g = new Game({ mode: 'skirmish', mapId: 'euphrates', faction: 'persian', seed: 604 });
    g.ai = {};
    const bal = g.spawn('player', 'ballista', 700);
    const b1 = g.spawn('enemy', 'blade', 1000);
    const b2 = g.spawn('enemy', 'blade', 1045);
    const b3 = g.spawn('enemy', 'blade', 1090);
    const b4 = g.spawn('enemy', 'blade', 1135);
    g.setStance('enemy', 'hold');
    g.setHoldX('enemy', 1050, false);

    g.fireBolt(bal, b1, null, 1, false);
    stepFor(g, 0.65);
    const hitCount = [b1, b2, b3, b4].filter((u) => u.dead || u.hp < u.maxHp).length;
    assert.equal(hitCount, 3, `Standard Ballista bolt should pierce exactly 3 foes in a line (hit ${hitCount})`);

    // Anti-beast 2.2x multiplier + target priority on War Elephant.
    const ele = g.spawn('enemy', 'elephant', 1060);
    const chosen = g.findTarget(bal, g.teams.player);
    assert.equal(chosen?.id, ele.id, 'Ballista should prioritize War Elephants over infantry');
    const eleHp0 = ele.hp;
    g.fireBolt(bal, ele, null, 1, true); // Iron Skewer!
    stepFor(g, 0.6);
    assert.ok(eleHp0 - ele.hp > UNITS.ballista.atk.dmg * 2.0, `Skewer bolt should shred War Elephant (${eleHp0 - ele.hp} dmg)`);
  });
});

describe('Phase 6: Commander Resolve & War-Horn Orders + Deterministic Replay & Lockstep', () => {
  it('accrues Resolve in combat and executes Rally (50), Barrage (75), and Doctrine Vanguard (100)', () => {
    assert.equal(RESOLVE_ORDERS.length, 3);
    const g = new Game({ mode: 'skirmish', mapId: 'sunscar', doctrine: 'mobile', seed: 610 });
    g.ai = {};
    const b = g.spawn('player', 'blade', 900);
    const arch = g.spawn('player', 'archer', 820);
    const foe = g.spawn('enemy', 'blade', 940);
    const res0 = g.teams.player.resolve;
    g.kill(foe, b);
    assert.ok(g.teams.player.resolve > res0, 'slaying an enemy should build Resolve');

    // Rally (50) cleanses shaken and grants haste/rally.
    g.teams.player.resolve = 60;
    b.shakenT = 4;
    assert.equal(g.useResolveOrder('player', 'rally').ok, true);
    assert.equal(b.shakenT, 0, 'Sound the Rally should cleanse shakenT');
    assert.ok(b.hasteT >= 5 && b.rallyT >= 5, 'Sound the Rally should grant haste & rally');
    assert.ok(g.teams.player.resolve <= 11);

    // Barrage (75) fires arrows from citadel & living archers.
    g.teams.player.resolve = 80;
    g.spawn('enemy', 'shield', 1200);
    const proj0 = g.projectiles.length;
    assert.equal(g.useResolveOrder('player', 'barrage', 1200).ok, true);
    assert.ok(g.projectiles.length >= proj0 + 6, `Barrage should fire citadel + archer volley (${g.projectiles.length - proj0} arrows)`);

    // Doctrine Vanguard (100) with Mobile Guard spawns 2 elite Camel Riders.
    g.teams.player.resolve = 100;
    const lanc0 = g.count('player', 'lancer');
    assert.equal(g.useResolveOrder('player', 'vanguard').ok, true);
    assert.equal(g.count('player', 'lancer'), lanc0 + 2, 'Mobile Guard Vanguard should summon 2 Camel Riders');
    assert.ok(arch);
  });

  it('records and replays Resolve orders and Gambits bit-identically across Replay & Lockstep', () => {
    const meta = { mode: 'skirmish', mapId: 'sunscar', difficulty: 'soldier', seed: 611, gambit: 'forcedMarch', doctrine: 'ridge' };
    const g = new Game(meta);
    const rec = new ReplayRecorder(meta);
    const send = (team, cmd) => {
      g.applyCommand(team, cmd);
      rec.record(g.tickCount, team, cmd);
    };
    send('player', { c: 'train', u: 'sapper' });
    send('player', { c: 'stance', s: 'attack' });
    let rallied = false;
    for (let i = 0; i < 60 * 140 && g.status === 'playing'; i++) {
      g.step(STEP);
      if (!rallied && g.teams.player.resolve >= 50) {
        send('player', { c: 'order', id: 'rally' });
        rallied = true;
      }
    }
    assert.equal(rallied, true, 'Resolve should naturally accrue to 50+ and fire Sound the Rally');
    const data = rec.finish(g);
    const encoded = encodeReplay(data);
    const verified = verifyReplay(encoded);
    assert.equal(verified.matches, true, 'Replay with Resolve orders & Gambit must match bit-identically');

    // Also verify 1v1 Lockstep synchronization with Resolve orders & new units.
    const [txHost, txGuest] = createLoopbackPair();
    const gameOpts = { mapId: 'sunscar', playerFaction: 'arab', faction: 'persian', seed: 612, gambit: 'fullCoffers' };
    const host = new LockstepSession({ role: 'host', mode: '1v1', gameOpts, transport: txHost });
    const guest = new LockstepSession({ role: 'guest', mode: '1v1', gameOpts, transport: txGuest });
    host.game.teams.player.resolve = 100;
    guest.game.teams.player.resolve = 100;
    host.queueCommand({ c: 'order', id: 'vanguard' });
    guest.queueCommand({ c: 'train', u: 'horsearcher' });
    for (let i = 0; i < 60; i++) {
      host.stepTurn();
      guest.stepTurn();
    }
    assert.equal(host.desynced, false);
    assert.equal(guest.desynced, false);
    assert.equal(host.game.checksum(), guest.game.checksum(), 'Lockstep peers must stay bit-identical after Resolve orders');
  });
});

describe('Phase 6: Tier-2 Capstone Forge Pairs', () => {
  it('enforces mutual exclusion per pair and applies Damascus, Iron Bolts, and Stirrups effects', () => {
    assert.equal(CAPSTONES.length, 6);
    assert.equal(ALL_RESEARCH.length, 19);
    const g = new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 620 });
    g.ai = {};
    const team = g.teams.player;
    team.gold = 9999;

    // Prerequisite required before capstone.
    assert.equal(g.canResearch('player', 'cap-damascus').reason, 'requires');
    team.research.done.add('steel');
    team.research.done.add('armor');
    team.research.done.add('bodkin');
    team.research.done.add('barding');

    // Starting cap-damascus immediately locks cap-bastion (same 'arms' pair).
    assert.equal(g.research('player', 'cap-damascus').ok, true);
    assert.equal(g.canResearch('player', 'cap-bastion').reason, 'lockedPair');
    stepFor(g, 31);
    assert.ok(team.research.done.has('cap-damascus'));
    assert.ok(team.capstonePairs.has('arms'));
    assert.equal(g.canResearch('player', 'cap-bastion').reason, 'lockedPair');
    assert.ok(team.mods.armorPierce >= 0.24, 'Damascus Temper should grant heavy armor pierce');

    // Heavy Iron Bolts adds +2 pierce to Ballista bolts and locks Counterweight Arm.
    assert.equal(g.research('player', 'cap-ironbolts').ok, true);
    stepFor(g, 31);
    assert.equal(team.mods.boltPierce, 2);
    assert.equal(g.canResearch('player', 'cap-counterweight').reason, 'lockedPair');

    // Iron Stirrups lowers cavalry charge ready threshold and locks Parthian Drills.
    const lancer = g.spawn('player', 'lancer', 800);
    const readyBefore = g.chargeReadyOf(lancer);
    assert.equal(g.research('player', 'cap-stirrups').ok, true);
    stepFor(g, 29);
    assert.ok(g.chargeReadyOf(lancer) < readyBefore * 0.8, 'Iron Stirrups should shorten cavalry charge ready time');
    assert.equal(g.canResearch('player', 'cap-parthian').reason, 'lockedPair');
  });
});

describe('Phase 6: War Council Veteran Ranks, Traits & Pre-Battle Gambits', () => {
  it('applies Veteran Ranks I-III and Specialization Traits (Ironclad, Giant-Slayer, Marksman, Banner-Guard)', () => {
    assert.equal(Object.keys(VETERAN_TRAITS).length, 4);
    assert.equal(veteranRank({ battles: 1 }).rank, 1);
    assert.equal(veteranRank({ battles: 2 }).rank, 2);
    assert.equal(veteranRank({ battles: 4 }).rank, 3);
    assert.equal(traitForUnit('shield'), 'ironclad');
    assert.equal(traitForUnit('mubariz'), 'slayer');
    assert.equal(traitForUnit('archer'), 'marksman');
    assert.equal(traitForUnit('banner'), 'guard');

    const vets = [
      { name: 'Tariq', type: 'shield', kills: 12, battles: 4, trait: 'ironclad' },
      { name: 'Salim', type: 'mubariz', kills: 8, battles: 2, trait: 'slayer' },
      { name: 'Zayd', type: 'archer', kills: 6, battles: 1, trait: 'marksman' },
    ];
    const g = new Game({ mode: 'skirmish', mapId: 'sunscar', veterans: vets, seed: 630 });
    g.ai = {};
    const tariq = g.units.find((u) => u.veteran?.name === 'Tariq');
    const salim = g.units.find((u) => u.veteran?.name === 'Salim');
    const zayd = g.units.find((u) => u.veteran?.name === 'Zayd');
    assert.equal(tariq.veteran.stars, '★★★');
    assert.ok(tariq.maxHp > UNITS.shield.hp * 1.5, 'Rank III Ironclad should stack rank & trait HP');
    assert.ok(zayd.def.atk.range > UNITS.archer.atk.range * 1.12, 'Marksman veteran should gain +14% range');

    // Giant-Slayer deals +30% vs War Elephants.
    const regMub = g.spawn('player', 'mubariz', 850);
    const ele = g.spawn('enemy', 'elephant', 920);
    const dmgSlayer = g.damage(ele, 30, 'slash', salim);
    const dmgNormal = g.damage(ele, 30, 'slash', regMub);
    assert.ok(dmgSlayer > dmgNormal * 1.25, `Giant-Slayer should deal +30% vs elephants (${dmgSlayer} vs ${dmgNormal})`);

    // Banner-Guard trait projects standardAuraT to adjacent allies.
    const g2 = new Game({ mode: 'skirmish', mapId: 'sunscar', veterans: [{ name: 'Malik', type: 'blade', kills: 5, battles: 2, trait: 'guard' }], seed: 631 });
    g2.ai = {};
    const malik = g2.units.find((u) => u.veteran?.name === 'Malik');
    const buddy = g2.spawn('player', 'blade', malik.x + 60);
    malik.bannerPulseT = 0.05;
    stepFor(g2, 0.3);
    assert.ok(buddy.standardAuraT > 0, 'Banner-Guard veteran should project standard aura');

    // Post-battle veteran update preserves and assigns traits.
    const progress = { veterans: [...vets], fallen: [] };
    updateVeteransAfterBattle(g, progress, true);
    assert.ok(progress.veterans.every((v) => !!v.trait), 'all surviving veterans should persist a trait');
  });

  it('applies all four Pre-Battle Gambits with advertised upside and trade-off', () => {
    assert.equal(GAMBITS.length, 5);
    const base = new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 640 });
    const fm = new Game({ mode: 'skirmish', mapId: 'sunscar', gambit: 'forcedMarch', seed: 640 });
    const ns = new Game({ mode: 'skirmish', mapId: 'sunscar', gambit: 'nightSabotage', seed: 640 });
    const fc = new Game({ mode: 'skirmish', mapId: 'sunscar', gambit: 'fullCoffers', seed: 640 });
    const id = new Game({ mode: 'skirmish', mapId: 'sunscar', gambit: 'ironDiscipline', seed: 640 });

    assert.equal(fm.count('player', 'lancer'), 2);
    assert.equal(fm.teams.player.gold, base.teams.player.gold - 140);

    assert.ok(ns.teams.enemy.fortress.hp < base.teams.enemy.fortress.maxHp * 0.85);
    assert.ok(ns.teams.enemy.incomeMult > base.teams.enemy.incomeMult * 1.1);

    assert.equal(fc.teams.player.gold, base.teams.player.gold + 250);
    assert.equal(fc.teams.player.popCap, base.teams.player.popCap - 4);

    assert.ok(id.costOf('player', 'blade') > base.costOf('player', 'blade'));
    assert.ok(id.teams.player.mods.globalDmg > 1.1);
    assert.equal(TRAINABLE.length, 12);
  });
});
