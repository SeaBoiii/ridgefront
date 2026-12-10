// Phase 4 verification: hero & commander signature powers, War Council (doctrines,
// campaign difficulty, persistent Veteran Retinue & Roll of the Fallen), playable Skirmish
// factions, roguelike Last Stand (coalition waves, post-wave-10 scaling, Caravan Supply relics),
// and new Iron/Trial achievements & cosmetics.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.mjs';
import { UNITS, unitName, teamColors } from '../src/data.mjs';
import { DOCTRINES, CAMPAIGN_DIFFS, PLAYER_FACTIONS, LAST_STAND_FOES, RELICS, pickRelics, updateVeteransAfterBattle } from '../src/council.mjs';
import { PALETTES, BANNERS, ACHIEVEMENTS, checkAchievements } from '../src/meta.mjs';
import { BANNER_SHAPES } from '../src/render/banner.mjs';

function stepFor(g, seconds, dt = 1 / 60) {
  const steps = Math.round(seconds / dt);
  const events = [];
  for (let i = 0; i < steps; i++) {
    g.tick(dt);
    events.push(...g.drainEvents());
  }
  return events;
}

describe('Phase 4: Hero & Enemy Commander signature powers', () => {
  it('Khalid grants Mobile Guard Aura haste and executes Breakthrough Charge', () => {
    const g = new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 401 });
    const k = g.spawn('player', 'khalid', 900);
    const ally = g.spawn('player', 'blade', 820);
    const foe = g.spawn('enemy', 'blade', 1020);
    k.powerCd = 0.05;
    g.teams.enemy.stance = 'hold';
    g.setHoldX('enemy', 1020, false);
    const ev = stepFor(g, 0.35);
    assert.ok(ally.hasteT > 0, 'nearby ally should receive Mobile Guard Aura haste');
    assert.ok(ev.some((e) => e.type === 'commanderPower' && e.power === 'breakthrough'), 'Khalid should trigger Breakthrough Charge');
    assert.ok(foe.hp < foe.maxHp, 'Breakthrough Charge should cleave nearby enemies');
  });

  it('Al-Qaqa Banner of Waves panics enemy war elephants', () => {
    const g = new Game({ mode: 'skirmish', mapId: 'euphrates', faction: 'persian', seed: 402 });
    const q = g.spawn('player', 'qaqa', 900);
    const ele = g.spawn('enemy', 'elephant', 1080);
    q.powerCd = 0.05;
    const ev = stepFor(g, 0.25);
    assert.ok(ev.some((e) => e.type === 'commanderPower' && e.power === 'waves'), 'Al-Qaqa should sound Banner of Waves');
    assert.ok(ele.panicMeter >= 40 || ele.panicT > 0, `elephant panicMeter should spike (got ${ele.panicMeter})`);
  });

  it('Khawlah Veiled Dash pierces past frontline to strike enemy ranged', () => {
    const g = new Game({ mode: 'skirmish', mapId: 'damascus', faction: 'byzantine', seed: 403 });
    const kh = g.spawn('player', 'khawlah', 900);
    g.spawn('enemy', 'shield', 1020);
    const arch = g.spawn('enemy', 'archer', 1140);
    kh.powerCd = 0.05;
    const ev = stepFor(g, 0.25);
    assert.ok(ev.some((e) => e.type === 'commanderPower' && e.power === 'veiledDash'), 'Khawlah should trigger Veiled Dash');
    assert.ok(arch.hp < arch.maxHp, 'Veiled Dash should strike the enemy archer behind the frontline');
  });

  it('Dirar Unarmored Duelist deals 1.45x bonus damage vs beasts/commanders and shocks morale on kill', () => {
    const g = new Game({ mode: 'skirmish', mapId: 'damascus', faction: 'byzantine', seed: 404 });
    const d = g.spawn('player', 'dirar', 900);
    const foeC = g.spawn('enemy', 'vahan', 940);
    const foeB = g.spawn('enemy', 'blade', 960);
    const foeB2 = g.spawn('enemy', 'blade', 980);
    const beforeC = foeC.hp;
    const dealt = g.damage(foeC, 20, 'slash', d);
    const dealtNorm = g.damage(foeB, 20, 'slash', d);
    assert.ok(dealt > dealtNorm * 1.3, `Dirar should deal bonus damage to commanders (${dealt} vs ${dealtNorm})`);
    assert.ok(beforeC - foeC.hp > 0);
    // Kill a foe near enemy blades (remove enemy commander so aura doesn't cancel morale shock).
    foeC.dead = true;
    foeC.hp = 0;
    const victim = g.spawn('enemy', 'blade', 945);
    g.damage(victim, 999, 'slash', d);
    assert.ok(foeB.shakenT > 0 || foeB2.shakenT > 0, 'Dirar kill should trigger morale shock on nearby enemies');
  });

  it('Amr Siege Master Aura speeds up and protects nearby siege engines', () => {
    const g = new Game({ mode: 'skirmish', mapId: 'nile', faction: 'byzantine', seed: 405 });
    const amr = g.spawn('player', 'amr', 900);
    const cat = g.spawn('player', 'catapult', 840);
    const baseSpeed = g.speedOf(cat);
    stepFor(g, 0.2);
    assert.ok(cat.siegeMasterT > 0, 'catapult near Amr should receive Siege Master Aura');
    assert.ok(g.speedOf(cat) > baseSpeed * 1.15, 'Siege Master Aura should boost siege movement speed');
    const dmgWithAura = g.damage(cat, 50, 'slash', null, { noFlank: true });
    cat.siegeMasterT = 0;
    const dmgNoAura = g.damage(cat, 50, 'slash', null, { noFlank: true });
    assert.ok(dmgWithAura < dmgNoAura * 0.85, `Siege Master Aura should reduce damage (${dmgWithAura} vs ${dmgNoAura})`);
  });

  it('Vahan Roman Testudo cuts incoming pierce arrow damage by 80% even while advancing', () => {
    const g = new Game({ mode: 'skirmish', mapId: 'yarmouk', faction: 'byzantine', seed: 406 });
    const v = g.spawn('enemy', 'vahan', 1200);
    const sh = g.spawn('enemy', 'shield', 1140);
    g.spawn('enemy', 'shield', 1160);
    g.spawn('player', 'archer', 950);
    v.powerCd = 0.05;
    const ev = stepFor(g, 0.25);
    assert.ok(ev.some((e) => e.type === 'commanderPower' && e.power === 'testudo'), 'Vahan should call Roman Testudo');
    assert.ok(sh.testudoT > 0, 'nearby Roman infantry should enter Testudo');
    sh.braced = false;
    const dmgTestudo = g.damage(sh, 40, 'pierce', null, { noFlank: true });
    sh.testudoT = 0;
    const dmgNormal = g.damage(sh, 40, 'pierce', null, { noFlank: true });
    assert.ok(dmgTestudo <= dmgNormal * 0.28, `Testudo should drastically cut pierce damage (${dmgTestudo} vs ${dmgNormal})`);
  });

  it('King Qalidurut Pupil-Smiter Volley fires synchronized arrows and Bahman calms elephants', () => {
    const g1 = new Game({ mode: 'skirmish', mapId: 'dongola', faction: 'nubian', seed: 407 });
    const qal = g1.spawn('enemy', 'qalidurut', 1200);
    g1.spawn('enemy', 'archer', 1160);
    g1.spawn('enemy', 'archer', 1230);
    g1.spawn('player', 'blade', 920);
    qal.powerCd = 0.05;
    const ev1 = stepFor(g1, 0.25);
    assert.ok(ev1.some((e) => e.type === 'commanderPower' && e.power === 'volleyOrder'), 'Qalidurut should fire Pupil-Smiter Volley');
    assert.ok(g1.projectiles.some((p) => p.team === 'enemy' && p.kind === 'arrow'), 'volley should spawn arrow projectiles');

    const g2 = new Game({ mode: 'skirmish', mapId: 'euphrates', faction: 'persian', seed: 408 });
    const bah = g2.spawn('enemy', 'bahman', 1200);
    const ele = g2.spawn('enemy', 'elephant', 1140);
    ele.panicMeter = 70;
    ele.panicT = 2.0;
    bah.powerCd = 0.05;
    const ev2 = stepFor(g2, 0.25);
    assert.ok(ev2.some((e) => e.type === 'commanderPower' && e.power === 'elephantDrive'), 'Bahman should activate Elephant Drive');
    assert.equal(ele.panicT, 0, 'Elephant Drive should calm panicked elephant');
    assert.ok(ele.panicMeter <= 20, `Elephant Drive should reduce panicMeter (got ${ele.panicMeter})`);
  });
});

describe('Phase 4: War Council — Doctrines, Difficulty & Persistent Veteran Retinue', () => {
  it('all Tribal Doctrines apply their advertised combat and economy effects', () => {
    const base = new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 410 });
    const mob = new Game({ mode: 'skirmish', mapId: 'sunscar', doctrine: 'mobile', seed: 410 });
    const oas = new Game({ mode: 'skirmish', mapId: 'sunscar', doctrine: 'oasis', seed: 410 });
    const sge = new Game({ mode: 'skirmish', mapId: 'sunscar', doctrine: 'siege', seed: 410 });
    const rdg = new Game({ mode: 'skirmish', mapId: 'sunscar', doctrine: 'ridge', seed: 410 });

    assert.equal(DOCTRINES.length, 5);
    assert.ok(mob.costOf('player', 'lancer') < base.costOf('player', 'lancer'), 'Mobile Guard reduces lancer cost');
    assert.ok(mob.defOf('player', 'lancer').speed > base.defOf('player', 'lancer').speed, 'Mobile Guard speeds up lancers');
    assert.ok(mob.teams.player.mods.spoils > 1.25, 'Mobile Guard boosts spoils');

    assert.ok(oas.defOf('player', 'shield').hp > base.defOf('player', 'shield').hp, 'Shield of the Oasis buffs spearman HP');
    assert.ok(oas.teams.player.mods.turretRate < 0.9, 'Shield of the Oasis speeds citadel tower');
    assert.ok(oas.teams.player.mods.vein > 1.2, 'Shield of the Oasis boosts inner vein');

    assert.ok(sge.teams.player.mods.magic > 1.1, 'Greek Fire & Siege boosts Naffatun damage');
    assert.ok(sge.defOf('player', 'catapult').atk.splash > base.defOf('player', 'catapult').atk.splash, 'Greek Fire & Siege widens catapult splash');

    assert.ok(rdg.defOf('player', 'archer').atk.range > base.defOf('player', 'archer').atk.range, 'Skirmishers of the Ridge boosts archer range');
    assert.ok(rdg.teams.player.mods.carry > 1.1, 'Skirmishers of the Ridge increases miner haul');
  });

  it('Campaign Difficulty scales Story, Normal, and Hard parameters', () => {
    const story = new Game({ mode: 'campaign', level: 1, campaignDiff: 'story', seed: 411 });
    const normal = new Game({ mode: 'campaign', level: 1, campaignDiff: 'normal', seed: 411 });
    const hard = new Game({ mode: 'campaign', level: 1, campaignDiff: 'hard', seed: 411 });

    assert.equal(CAMPAIGN_DIFFS.length, 3);
    assert.equal(story.teams.player.gold, normal.teams.player.gold + 120);
    assert.ok(story.teams.enemy.fortress.maxHp < normal.teams.enemy.fortress.maxHp);
    assert.ok(hard.teams.enemy.fortress.maxHp > normal.teams.enemy.fortress.maxHp);
    assert.ok(hard.teams.enemy.incomeMult > normal.teams.enemy.incomeMult);
  });

  it('Veteran Retinue spawns with bonuses, resists morale shock, and updates/records fallen after battle', () => {
    const veterans = [
      { name: 'Tariq', type: 'blade', kills: 7, battles: 2 },
      { name: 'Salim', type: 'archer', kills: 4, battles: 1 },
      { name: 'Zayd', type: 'catapult', kills: 9, battles: 3 }, // locked out of level 1 -> preserved!
    ];
    const g = new Game({ mode: 'campaign', level: 1, veterans, seed: 412 });
    const spawnedVets = g.units.filter((u) => u.veteran);
    assert.equal(spawnedVets.length, 1, 'only allowed unit types in level 1 (blade) should spawn');
    const tariq = spawnedVets[0];
    assert.equal(tariq.veteran.name, 'Tariq');
    assert.ok(tariq.maxHp > UNITS.blade.hp * 1.1, 'veteran receives +12% HP');

    // Immune to moraleShock
    g.moraleShock('player', tariq.x, 300, 5);
    assert.equal(tariq.shakenT, 0, 'veteran must be immune to morale shock');

    // Promote a fresh survivor with 5 kills, and kill Tariq to test Roll of the Fallen
    const rookie = g.spawn('player', 'blade', 700);
    rookie.kills = 5;
    g.kill(tariq, null);
    const ev = g.drainEvents();
    assert.ok(ev.some((e) => e.type === 'veteranFallen' && e.name === 'Tariq'), 'falling veteran emits veteranFallen');

    const progress = { veterans: [...veterans], fallen: [] };
    const res = updateVeteransAfterBattle(g, progress, true);
    assert.equal(res.fallen.length, 1);
    assert.equal(res.fallen[0].name, 'Tariq');
    assert.equal(res.promoted.length, 1);
    assert.ok(progress.fallen.some((f) => f.name === 'Tariq'), 'Tariq recorded in Roll of the Fallen');
    assert.ok(!progress.veterans.some((v) => v.name === 'Tariq'), 'fallen veteran removed from active retinue');
    assert.ok(progress.veterans.some((v) => v.name === 'Zayd'), 'veteran locked out of mission is preserved');
    assert.ok(progress.veterans.some((v) => v.kills === 5), 'rookie promoted into Veteran Retinue');
  });
});

describe('Phase 4: Playable Skirmish Factions', () => {
  it('unlocks authentic rosters, faction perks, names, and colors for Persia, Byzantium, and Makuria', () => {
    assert.equal(PLAYER_FACTIONS.length, 6);
    const persia = new Game({ mode: 'skirmish', mapId: 'euphrates', playerFaction: 'persian', faction: 'byzantine', seed: 420 });
    const rome = new Game({ mode: 'skirmish', mapId: 'damascus', playerFaction: 'byzantine', faction: 'persian', seed: 421 });
    const nubia = new Game({ mode: 'skirmish', mapId: 'dongola', playerFaction: 'nubian', faction: 'ember', seed: 422 });
    const arab = new Game({ mode: 'skirmish', mapId: 'sunscar', playerFaction: 'arab', faction: 'ember', seed: 423 });

    assert.ok(persia.teams.player.allowed.has('elephant'), 'Persian player can train War Elephants');
    assert.ok(!persia.teams.player.allowed.has('mubariz'), 'Persian player does not get Arab Mubariz');
    assert.equal(unitName('blade', persia, 'player'), 'Persian Swordsman');
    assert.equal(unitName('lancer', persia, 'player'), 'Savaran Horseman');
    assert.equal(teamColors(persia, 'player').faction, 'persian', 'Persian player wears Sasanian kit');
    assert.equal(teamColors(persia, 'player').accent, teamColors(arab, 'player').accent, 'player keeps their Armoury palette');

    assert.ok(rome.teams.player.allowed.has('cataphract'), 'Byzantine player can train Cataphracts');
    assert.equal(unitName('shield', rome, 'player'), 'Skoutatos Spearman');
    assert.equal(teamColors(rome, 'player').faction, 'byzantine', 'Byzantine player wears Roman kit');
    assert.equal(teamColors(arab, 'player').faction, 'tribes', 'Free Tribes keep the default kit');

    assert.ok(nubia.teams.player.mods.arrow > arab.teams.player.mods.arrow * 1.2, 'Makurian archers deal +25% damage');
    assert.ok(nubia.defOf('player', 'archer').atk.range > arab.defOf('player', 'archer').atk.range * 1.1, 'Makurian archers have +15% range');
    assert.ok(nubia.costOf('player', 'archer') < arab.costOf('player', 'archer'), 'Makurian archers cost less');
  });
});

describe('Phase 4: Roguelike Last Stand & Caravan Supply Relics', () => {
  it('supports Coalition rotating waves, post-wave-6 enemy Forge scaling, and Relic choice after wave 3', () => {
    assert.equal(LAST_STAND_FOES.length, 7);
    assert.equal(RELICS.length, 8);
    const g = new Game({ mode: 'survival', mapId: 'sunscar', survivalFaction: 'coalition', seed: 430 });

    const seenFactions = [];
    let relicEvent = null;
    for (let w = 1; w <= 7; w++) {
      // Force next wave spawn immediately
      g.wave.next = g.time;
      g.tick(1 / 60);
      const evs = g.drainEvents();
      const wev = evs.find((e) => e.type === 'wave');
      assert.ok(wev, `wave ${w} should emit`);
      seenFactions.push(wev.faction);
      // Clear wave enemies cleanly
      for (const u of g.units) {
        if (u.team === 'enemy' && !u.dead) g.kill(u, null);
      }
      g.tick(1 / 60);
      const clearEvs = g.drainEvents();
      const rc = clearEvs.find((e) => e.type === 'relicChoice');
      if (rc) relicEvent = rc;
    }
    assert.deepEqual(seenFactions.slice(0, 4), ['ember', 'persian', 'byzantine', 'nubian'], 'Coalition rotates across all 4 empires');
    assert.ok(g.teams.enemy.research.done.size >= 1, 'waves >= 6 grant periodic enemy Forge research');
    assert.ok(relicEvent, 'clearing wave 3 (and 6) must emit relicChoice');
    assert.equal(relicEvent.choices.length, 3, 'relicChoice offers 3 Caravan Supply relics');

    // Apply all 8 relics and confirm measurable game state changes
    const t = g.teams.player;
    const basePop = t.popCap;
    const baseFortMax = t.fortress.maxHp;
    for (const r of RELICS) g.applyRelic(r.id);
    assert.equal(t.mods.fire, true, 'boilingOil enables tower fire arrows');
    assert.ok(t.allowed.has('cataphract'), 'cataphracts relic unlocks Cataphracts');
    assert.ok(g.units.some((u) => u.team === 'player' && u.type === 'cataphract'), 'cataphracts relic spawns mercenary riders');
    assert.ok(t.mods.mineSpeed > 1.2 && t.mods.carry > 1.2, 'gildedPicks speeds and enlarges mining');
    assert.ok(t.fortress.maxHp > baseFortMax * 1.15, 'masons reinforces citadel walls');
    assert.ok(t.mods.melee >= 1.2, 'damascus buffs melee damage');
    assert.equal(t.mods.boulderFire, true, 'greekFire sets catapult boulders ablaze');
    assert.equal(t.popCap, basePop + 10, 'warCamp raises army cap by 10');
    assert.ok(t.mods.hp >= 1.15, 'banner buffs army HP');

    // pickRelics avoids duplicating already-owned non-repeatable relics
    const picked = pickRelics(g.rng, new Set(['boilingOil', 'gildedPicks', 'damascus', 'greekFire', 'warCamp', 'banner']), 3);
    assert.ok(picked.every((r) => r.id === 'masons' || r.id === 'cataphracts'));
  });
});

describe('Phase 4: Iron Will & Tested in Fire achievements + cosmetics', () => {
  it('awards trials and iron achievements and defines damascus palette & black standard banner', () => {
    assert.ok(ACHIEVEMENTS.some((a) => a.id === 'trials'));
    assert.ok(ACHIEVEMENTS.some((a) => a.id === 'iron'));
    assert.ok(PALETTES.some((p) => p.id === 'damascus' && p.unlock === 'iron'));
    assert.ok(BANNERS.some((b) => b.id === 'black' && b.unlock === 'trials'));
    assert.ok(Array.isArray(BANNER_SHAPES.black?.outline) && BANNER_SHAPES.black.outline.length >= 4, 'black standard banner outline must exist');

    const prog = { stars: {}, skirmish: {}, achievements: {}, counters: {}, fronts: {} };
    const got1 = checkAchievements(prog, { mode: 'campaign', levelId: 1, victory: true, trial: 'act1-heroic' });
    assert.ok(got1.includes('trials'), 'winning a trial unlocks Tested in Fire');
    const got2 = checkAchievements(prog, { mode: 'campaign', levelId: 1, victory: true, campaignDiff: 'hard' });
    assert.ok(got2.includes('iron'), 'winning a Hard campaign battle unlocks Iron Will');
  });
});
