// Headless battle simulation. Rendering and audio read state and consume events;
// nothing here touches the DOM, so the whole battle can run inside node tests.
import {
  UNITS, DAMAGE, BRACE, RESEARCH, CAPSTONES, ALL_RESEARCH, MAPS, DIFFICULTIES, CAMPAIGN, CORE_TRAINABLE, TRAINABLE, ALL_TRAINABLE, COMBAT_TYPES,
  ROW_OFFSET, PLAYER_FORTRESS_HP, SURVIVAL, FACTIONS,
} from '../data.mjs';
import { Rng } from './rng.mjs';
import { AIController, PLANS } from './ai.mjs';
import { setupObjective, updateObjective, stepObjectiveUnit } from './objectives.mjs';
import { setupFeatures, updateFeatures, featureSpeed, featureDealt, featureTaken, featureRange, blockingTrench, trenchAhead, damageTrench, canSee, isLit, struck, linkChain, noteDeath, inMud } from './features.mjs';
import { applyPreset } from '../challenges.mjs';
import { trialOf, trialLevel } from '../trials.mjs';
import { CAMPAIGN_DIFFS, PLAYER_FACTIONS, GAMBITS, RESOLVE_ORDERS, pickRelics, veteranRank, traitForUnit } from '../council.mjs';

export const STEP = 1 / 60;
// The Waystation drop-off's distance from the centre vein (see wayDrop).
const WAY_DROP = 150;

// The Last Stand's escalation: every third wave from the sixth, the besiegers forge one of these
// (real Forge ids, checked by test/content.test.mjs), and from the seventh some waves carry a mutator.
export const SURVIVAL_TECH = ['steel', 'armor', 'bodkin', 'fire', 'barding', 'spears'];
export const SURVIVAL_MUTATORS = ['swift', 'ironclad', 'fiery'];
export const GRAVITY = 620;
export const FORT = { front: 175, back: 190, height: 300, door: 118, offset: 210 };
const DEFEND_LINE = 285;
// Soldiers form up at least this far in front of their own wall. Behind it they would be out
// of reach of enemy blades while the wall soaked up enemy arrows: untouchable.
const WALL_GAP = 18;
// Siege economy, so a side pinned at its own gate can still pay for a counter-attack.
// Sheltered miners work the citadel's inner vein (safe, but about a third of a working
// miner's pay), and enemies who fall in your own third of the field leave spoils (ghanima).
const VEIN_RATE = 0.8; // gold per second per sheltered miner
// A line on the march waits for its own ranks, not for recruits still further behind than this.
const ON_THE_ROAD = 450;
// Under siege, recruits gather inside the gate and go out together (see gatehouse): when they and
// the men outside are nearly a match for the besiegers, or when the yard is full.
const GATHER = { match: 0.9, yard: 8, reach: 480, bowReach: 640 };
// Soldiers out of the fight for `after` seconds are bandaged near their own gate, a share of their
// full health a second, while no enemy soldier is within `quiet` of it. (Without that a besieged
// line healed as fast as it was hurt, and attackers paid for it.)
export const MEND = { after: 5, reach: 330, quiet: 750, rate: 0.025 };
const VEIN_PULSE = 25; // show the inner vein's gold in pulses of about this size
const SPOILS = 0.2; // share of a fallen enemy's cost
const SPOILS_REACH = 0.3; // how far from your own citadel counts as home ground (share of the map)
export const QUEUE_MAX = 5;
const TURRET_RANGE = 600;
// The siege hour: a battle still undecided at 8:00 turns on the walls. Towers shoot slower and
// walls take more from every blow, more again at 12:00, so field fighting has to become siege
// progress instead of trading at the centre for half an hour. Announced 30 s ahead.
// Mission objectives that must be done to win (the enemy walls hold until they are).
const REQUIRED_OBJECTIVES = ['hold', 'escort', 'rescue', 'protect', 'beacons', 'chains', 'trap', 'wells'];
// The defender's safe income shrinks too (spoils from attackers falling at your gate, and the
// sheltered miners' inner vein), so sitting behind the walls stops paying.
export const SIEGE_HOUR = { at: 480, second: 720, warn: 30, wall: [1, 1.5, 2], tower: [1, 1.6, 2.2], safeIncome: [1, 0.5, 0.2] };
const BASE_POP = 30;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

function makeTeam(id, opts) {
  return {
    id,
    dir: id === 'player' ? 1 : -1,
    foe: id === 'player' ? 'enemy' : 'player',
    gold: opts.gold ?? 300,
    passive: opts.passive ?? 2,
    incomeMult: opts.incomeMult ?? 1,
    popCap: BASE_POP,
    allowed: new Set(opts.units ?? TRAINABLE),
    stance: 'defend',
    formationMode: 'normal', // normal | tight | loose
    holdX: null,
    marchX: 0,
    minerMode: 'work',
    queues: Object.fromEntries(ALL_TRAINABLE.map((t) => [t, { count: 0, t: 0 }])),
    // The Forge: what is finished, what is being worked and the one project waiting after it.
    research: { done: new Set(), active: null, queued: null },
    capstonePairs: new Set(),
    resolve: 20,
    mods: {
      melee: 1, arrow: 1, fire: false, hp: 1, carry: 1, mineSpeed: 1, chain: 0, magic: 1, turret: opts.turret ?? 1,
      impale: 1, vein: 1, spoils: 1, turretRate: 1, turretRange: 1, boulderFire: false, train: 1,
      armorPierce: 0, braceBonus: 1, boltPierce: 0, chargeReady: 1, globalCost: 1, globalDmg: 1,
    },
    // Per-unit upgrades (multipliers on hp, dmg, cd, range, speed, train, charge, abilityCd,
    // duel, splash) and the unit definitions they produce for this side (see Game.defOf).
    unitMods: {},
    defs: {},
    // How finished upgrades show on each kind of soldier (tags the rig draws: mail, steel...).
    looks: {},
    fortress: null,
    controlled: null,
    input: { move: 0, attack: false, aimX: null, ability: false, dodge: false, charging: false, releaseCharge: false },
    // Tallies for the battle report and the campaign's mission honours.
    stats: {
      trained: 0, lost: 0, kills: 0, mined: 0, spoils: 0, vein: 0, damage: 0, blows: 0,
      minersLost: 0, braced: 0, elephants: 0, ghuls: 0, chargeKills: 0, fireKills: 0, siegeDmg: 0, commanders: 0, duels: 0,
    },
    veinBank: 0,
    underAttackT: -99,
    routed: false,
  };
}

// What a siege engine is made to break: other engines and timber, beasts, and (for a Ballista's
// bolts) men and horses in iron.
const bigGame = (t, dtype) => t.def.armor === 'engine' || t.def.armor === 'siege' || t.def.armor === 'beast' || t.type === 'brute' || t.type === 'warlord' || !!t.def.commander
  || (dtype === 'pierce' && (t.def.armor === 'heavy' || t.type === 'cataphract'));

export class Game {
  constructor(opts = {}) {
    const { mode = 'skirmish', seed = 1 } = opts;
    this.mode = mode;
    this.seed = seed;
    this.rng = new Rng(seed);
    // A campaign battle by id, or a level written out in full (the practice drills).
    this.level = opts.levelDef ?? (opts.level ? CAMPAIGN.find((l) => l.id === opts.level) ?? null : null);
    // A Heroic battle or Challenge (src/trials.mjs) plays a changed copy of the level.
    this.trial = opts.trial ? trialOf(opts.trial) : null;
    if (this.trial && this.level) this.level = trialLevel(this.level, this.trial);
    const mapId = this.level?.map ?? opts.mapId;
    this.map = MAPS.find((m) => m.id === mapId) ?? MAPS[0];
    this.width = opts.width ?? this.level?.width ?? this.map.width;
    this.weather = this.level?.weather ?? this.map.weather;
    this.grade = this.level?.grade ?? this.map.grade;
    this.difficulty = DIFFICULTIES.find((d) => d.id === (this.level?.enemy.difficulty ?? opts.difficulty)) ?? DIFFICULTIES[1];
    // Which enemy the player faces: the Sa'alik outlaws, the Persians, the Byzantines or Makuria.
    this.playerFaction = mode === 'skirmish' && opts.playerFaction && PLAYER_FACTIONS.some((f) => f.id === opts.playerFaction) ? opts.playerFaction : 'arab';
    this.survivalFaction = mode === 'survival' ? (opts.survivalFaction ?? 'ember') : null;
    const faction = mode === 'survival'
      ? (this.survivalFaction === 'coalition' ? 'ember' : this.survivalFaction)
      : this.level?.enemy.faction ?? opts.faction ?? 'ember';
    this.faction = FACTIONS[faction] ? faction : 'ember';
    this.campaignDiff = mode === 'campaign' ? (CAMPAIGN_DIFFS.find((d) => d.id === opts.campaignDiff) ?? CAMPAIGN_DIFFS[1]) : null;
    this.doctrine = opts.doctrine && opts.doctrine !== 'none' ? opts.doctrine : null;
    this.gambit = opts.gambit && opts.gambit !== 'none' && GAMBITS.some((g) => g.id === opts.gambit) ? opts.gambit : null;
    this.relics = new Set();
    this.fallenVeterans = [];
    this.spawnedVeterans = [];

    this.time = 0;
    this.tickCount = 0;
    this.acc = 0;
    this.status = 'playing'; // playing | victory | defeat
    this.endTime = 0;
    this.units = [];
    this.unitMap = new Map();
    this.projectiles = [];
    this.storms = [];
    this.hazards = [];
    this.events = [];
    this.nextId = 1;
    this.formationT = 0;
    this.scriptDone = new Set();
    // Cheats (from the hidden menu). Any use marks the battle so it records nothing.
    this.cheats = { gold: false, train: false, research: false, citadel: false };
    this.cheated = false;
    // Battles that end when a citadel falls get the siege hour; Last Stand, drills and missions
    // with their own clocks (walls that cannot fall, survive-until) do not.
    const fortFloor = this.level?.enemy?.fortFloor != null;
    this.siege = (mode === 'skirmish' || (mode === 'campaign' && !fortFloor && !this.level?.objective)) && !opts.levelDef ? { stage: 0, warned: false } : null;
    // Last Stand: waves start on a timer and can overlap, so `cleared` counts the waves whose
    // every soldier has actually fallen (or fled), which is what the record measures.
    this.wave = mode === 'survival' ? { n: 0, next: SURVIVAL.firstWave, alive: 0, cleared: 0, relicOffered: new Set(), mutator: null } : null;
    this.bossId = null;

    const diff = this.difficulty;
    const lvl = this.level;
    const attract = mode === 'attract';
    const cDiff = this.campaignDiff;
    // The Grand Muster: the player fields any lineup of units, whichever side they come from.
    this.lineup = opts.lineup ? ['miner', ...opts.lineup.filter((t) => ALL_TRAINABLE.includes(t) && t !== 'miner')] : null;
    const pfDef = this.playerFaction !== 'arab' ? PLAYER_FACTIONS.find((f) => f.id === this.playerFaction) : null;
    const playerOpts = {
      gold: (lvl?.player.gold ?? (mode === 'survival' ? SURVIVAL.gold : attract ? 900 : 400)) + (cDiff?.playerGold ?? 0) + (opts.coop ? 150 : 0),
      units: this.lineup ?? lvl?.units ?? pfDef?.units ?? TRAINABLE,
    };
    const enemyOpts = {
      gold: opts.noEnemyAi ? playerOpts.gold : (lvl?.enemy.gold ?? (attract ? 900 : 400)),
      units: lvl?.enemy.units ?? FACTIONS[this.faction].units,
      incomeMult: opts.noEnemyAi ? 1 : (lvl?.enemy.incomeMult ?? diff.incomeMult) * ((cDiff?.id === 'hard' && lvl?.enemy.hardIncome) || (cDiff?.enemyIncome ?? 1)),
      turret: lvl?.enemy.turret ?? 1,
    };
    this.teams = { player: makeTeam('player', playerOpts), enemy: makeTeam('enemy', enemyOpts) };
    if (opts.coop) this.teams.player.popCap += 12;
    // Makurian archers were famed for their aim ("pupil-smiters" in the Arabic sources).
    const applyNubian = (t) => {
      t.mods.arrow *= 1.25;
      t.unitMods.archer = { ...(t.unitMods.archer ?? {}), range: (t.unitMods.archer?.range ?? 1) * 1.15 };
      t.unitMods.shield = { ...(t.unitMods.shield ?? {}), hp: (t.unitMods.shield?.hp ?? 1) * 1.2 };
      t.costMult = { ...(t.costMult ?? {}), archer: (t.costMult?.archer ?? 1) * 0.85 };
      delete t.defs.archer;
      delete t.defs.shield;
    };
    const applyCarthage = (t) => {
      t.unitMods.lancer = { ...(t.unitMods.lancer ?? {}), speed: (t.unitMods.lancer?.speed ?? 1) * 1.12 };
      t.unitMods.archer = { ...(t.unitMods.archer ?? {}), cd: (t.unitMods.archer?.cd ?? 1) * 0.9 };
      t.unitMods.shield = { ...(t.unitMods.shield ?? {}), hp: (t.unitMods.shield?.hp ?? 1) * 1.12 };
      t.costMult = { ...(t.costMult ?? {}), lancer: (t.costMult?.lancer ?? 1) * 0.9 };
      delete t.defs.lancer;
      delete t.defs.archer;
      delete t.defs.shield;
    };
    const applyKhorasan = (t) => {
      t.unitMods.horsearcher = { ...(t.unitMods.horsearcher ?? {}), dmg: (t.unitMods.horsearcher?.dmg ?? 1) * 1.15 };
      t.unitMods.lancer = { ...(t.unitMods.lancer ?? {}), hp: (t.unitMods.lancer?.hp ?? 1) * 1.12 };
      t.unitMods.ballista = { ...(t.unitMods.ballista ?? {}), cd: (t.unitMods.ballista?.cd ?? 1) * 0.9 };
      t.costMult = { ...(t.costMult ?? {}), horsearcher: (t.costMult?.horsearcher ?? 1) * 0.88 };
      delete t.defs.horsearcher;
      delete t.defs.lancer;
      delete t.defs.ballista;
    };
    if (this.faction === 'nubian') applyNubian(this.teams.enemy);
    if (this.playerFaction === 'nubian') applyNubian(this.teams.player);
    if (this.faction === 'carthage') applyCarthage(this.teams.enemy);
    if (this.playerFaction === 'carthage') applyCarthage(this.teams.player);
    if (this.faction === 'khorasan') applyKhorasan(this.teams.enemy);
    if (this.playerFaction === 'khorasan') applyKhorasan(this.teams.player);
    if (this.doctrine) this.applyDoctrine(this.doctrine);

    const W = this.width;
    // A battle can set the player's walls (Dongola's camp is weaker than a citadel).
    this.teams.player.fortress = this.makeFortress('player', FORT.offset, this.level?.player?.fortressHp ?? PLAYER_FORTRESS_HP);
    if (mode !== 'survival') {
      const eHp = opts.noEnemyAi ? PLAYER_FORTRESS_HP : Math.round((lvl?.enemy.fortressHp ?? diff.fortressHp) * (cDiff?.enemyFort ?? 1));
      this.teams.enemy.fortress = this.makeFortress('enemy', W - FORT.offset, eHp);
    }
    for (const team of Object.values(this.teams)) {
      team.marchX = this.defendLine(team);
    }
    if (this.gambit) this.applyGambit(this.gambit);

    const mineGold = mode === 'survival' ? 99999 : 9000;
    this.mines = [
      { id: 0, x: FORT.offset + 270, gold: mineGold, max: mineGold, cap: 4, workers: [], rich: false },
      { id: 1, x: FORT.offset + 410, gold: mineGold, max: mineGold, cap: 4, workers: [], rich: false },
      { id: 2, x: W / 2, gold: 12000, max: 12000, cap: 4, workers: [], rich: true },
    ];
    if (mode !== 'survival') {
      this.mines.push(
        { id: 3, x: W - FORT.offset - 410, gold: mineGold, max: mineGold, cap: 4, workers: [], rich: false },
        { id: 4, x: W - FORT.offset - 270, gold: mineGold, max: mineGold, cap: 4, workers: [], rich: false },
      );
    }

    // Opening forces.
    const pMiners = lvl?.player.miners ?? (mode === 'survival' ? SURVIVAL.miners : attract ? 4 : 3);
    for (let i = 0; i < pMiners; i++) this.spawn('player', 'miner', this.door('player') + i * 8);
    if (mode !== 'survival') {
      const eMiners = lvl?.enemy.miners ?? 3;
      for (let i = 0; i < eMiners; i++) this.spawn('enemy', 'miner', this.door('enemy') - i * 8);
    }
    if (attract) {
      for (const team of ['player', 'enemy']) {
        const last = team === 'player' ? 'storm' : this.faction === 'persian' ? 'elephant' : (this.faction === 'byzantine' || this.faction === 'carthage') ? 'shield' : this.faction === 'khorasan' ? 'horsearcher' : 'storm';
        for (const type of ['blade', 'blade', 'blade', 'blade', 'archer', 'archer', 'shield', 'lancer', last]) {
          this.spawn(team, type, this.door(team) + this.teams[team].dir * this.rng.range(80, 260));
        }
      }
    }
    // Some campaign battles open with an enemy army already in the field.
    for (const [i, type] of (lvl?.enemy.start ?? []).entries()) {
      this.spawn('enemy', type, this.door('enemy') - 60 - (i % 7) * 26 - Math.floor(i / 7) * 14);
    }
    // ...or with your commander and his guard already at your gate.
    for (const [i, type] of (lvl?.player.start ?? []).entries()) {
      const u = this.spawn('player', type, this.door('player') + 60 + i * 24, { z: i === 0 ? 0.55 : undefined });
      u.leash = true; // a commander at your side keeps to your stance rather than charging alone
    }
    // Persistent Veteran Retinue (War Council): up to 3 battle-hardened survivors join beside your gate.
    if (opts.veterans?.length && !attract) {
      let vi = 0;
      for (const v of opts.veterans) {
        if (vi >= 3 || !this.teams.player.allowed.has(v.type)) continue;
        const u = this.spawn('player', v.type, this.door('player') + 38 + vi * 22);
        const vr = veteranRank(v);
        const trait = v.trait ?? traitForUnit(v.type);
        u.veteran = {
          name: v.name, kills: v.kills ?? 0, battles: v.battles ?? 1,
          rank: vr.rank, stars: vr.stars, dmgMult: vr.dmgMult, trait,
        };
        u.maxHp *= vr.hpMult * (trait === 'ironclad' ? 1.15 : 1);
        u.hp = u.maxHp;
        if (trait === 'marksman' && u.def.atk) {
          u.def = { ...u.def, atk: { ...u.def.atk, range: u.def.atk.range * 1.14, cd: u.def.atk.cd * 0.9 } };
        }
        this.spawnedVeterans.push(v.name);
        vi++;
      }
    }

    // Controllers.
    this.ai = {};
    if (mode !== 'survival' && !lvl?.enemy.passive && !opts.noEnemyAi) {
      const cfg = { ...diff, ...(lvl?.enemy ?? {}), style: lvl?.enemy.style ?? PLANS[this.faction] };
      // In the campaign it is the difficulty you chose, not the battle's own commander, that
      // decides whether he plays his full hand (see AIController.tactics).
      if (cDiff) {
        cfg.tactics = !!cDiff.tactics;
        cfg.think = (cfg.think ?? 1.5) * (cDiff.think ?? 1);
      }
      this.ai.enemy = new AIController(this, 'enemy', cfg);
    }
    if (attract || opts.autoplayer) {
      this.ai.player = new AIController(this, 'player', { ...DIFFICULTIES[2], tactics: false, ...(opts.playerAi ?? {}) });
    }
    if (this.trial?.mods.noForge) this.teams.player.noForge = true;
    if (this.trial?.mods.popCap) this.teams.player.soldierCap = this.trial.mods.popCap;
    // Optional Skirmish environmental mutator (clear / night / mud / storms / ridge / trench / phases / coast).
    this.featureMode = !this.level && opts.feature && opts.feature !== 'none' ? opts.feature : null;
    this.skirmishFeatures = null;
    if (this.featureMode === 'night') this.skirmishFeatures = { night: { dark: 0.82 } };
    else if (this.featureMode === 'mud') this.skirmishFeatures = { mud: { at: 40, warn: 10, zones: [[0.35, 0.65]], dryFrom: 210, dry: 1.5 } };
    else if (this.featureMode === 'storms') this.skirmishFeatures = { storms: { first: 35, every: 70, last: 22 } };
    else if (this.featureMode === 'ridge') this.skirmishFeatures = { ridge: { zones: [[0.42, 0.58]], height: 22, ramp: 48 } };
    else if (this.featureMode === 'trench') {
      this.skirmishFeatures = {
        trench: [
          { x: 0.38, hp: 580, team: 'player', label: 'Your Earthworks' },
          { x: 0.62, hp: 580, team: 'enemy', label: 'Enemy Earthworks' },
        ],
      };
    }
    else if (this.featureMode === 'phases') {
      this.skirmishFeatures = {
        phases: [
          { at: 0, name: 'Day I · Dawn', sub: 'Both lines form under the first light', grade: { top: 'rgba(245, 175, 110, 0.14)', bottom: 'rgba(42, 22, 18, 0.2)' } },
          { at: 105, name: 'Day II · High Sun', sub: 'Fresh supplies reach the lines', gold: 120, weather: 'dust', grade: { top: 'rgba(235, 195, 105, 0.14)', bottom: 'rgba(55, 36, 12, 0.24)' } },
          { at: 210, name: 'Day III · Sandstorm', sub: 'Hot desert wind sweeps the plain', gold: 150, weather: 'sandstorm', storm: true, grade: { top: 'rgba(208, 124, 52, 0.24)', bottom: 'rgba(58, 22, 8, 0.42)' } },
        ],
      };
    } else if (this.featureMode === 'coast') {
      this.skirmishFeatures = { coast: { first: 24, every: 30, warn: 5, dmg: 38, r: 80, towers: [0.42, 0.64], take: 4 } };
    }
    this.feat = setupFeatures(this);
    this.objective = setupObjective(this);
    // Strategic Contested Center Waystation in Skirmish & Attract: holding the center mine
    // turns it into a forward drop-off (~3 g/s instead of 0.69 g/s), steady toll, and watch-post.
    this.waystation = (mode === 'skirmish' || mode === 'attract') && !this.objective
      ? { x: W / 2, owner: null, cap: 0, r: 140, trickle: 1.6, bank: 0 }
      : null;
    // A challenge preset (skirmish only): No cavalry, Small vanguard, Costly siege, Depleted veins.
    this.preset = !lvl && opts.preset && opts.preset !== 'standard' ? opts.preset : null;
    if (this.preset) applyPreset(this, this.preset);
    this.events.length = 0;
  }

  // ---------------------------------------------------------------- helpers

  makeFortress(team, x, hp) {
    return {
      team, isFort: true, id: `fort-${team}`, x, hp, maxHp: hp, alive: true,
      dir: team === 'player' ? 1 : -1, turretCd: 2, hitT: -9, destroyedAt: 0, sheltered: 0, stage: 0,
    };
  }

  door(teamId) {
    const team = this.teams[teamId];
    return (team.fortress?.x ?? (teamId === 'player' ? FORT.offset : this.width - FORT.offset)) + team.dir * FORT.door;
  }

  frontX(fort) {
    return fort.x + fort.dir * FORT.front;
  }

  // Where a team's soldiers must stand to fight: just outside their own wall (null with no wall).
  wallX(team) {
    const fort = team.fortress;
    return fort?.alive ? this.frontX(fort) + team.dir * WALL_GAP : null;
  }

  defendLine(team) {
    if (team.fortress) return team.fortress.x + team.dir * DEFEND_LINE;
    return this.width - 160; // survival horde has no fortress
  }

  emit(event) {
    this.events.push(event);
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  // A unit's definition for one side: the shared one, or a copy carrying that side's Forge
  // upgrades. Every soldier holds its side's copy in u.def, so ranges, speeds, cooldowns and
  // the rest pick up an upgrade wherever the simulation reads them.
  defOf(teamOrId, type) {
    const team = typeof teamOrId === 'string' ? this.teams[teamOrId] : teamOrId;
    const base = UNITS[type];
    const m = team.unitMods[type];
    if (!m || !base) return base;
    if (team.defs[type]) return team.defs[type];
    const k = (key) => m[key] ?? 1;
    const d = { ...base, hp: base.hp * k('hp'), speed: base.speed * k('speed'), train: base.train * k('train') };
    if (base.atk) {
      d.atk = { ...base.atk, dmg: base.atk.dmg * k('dmg'), cd: base.atk.cd * k('cd'), range: base.atk.range * k('range') };
      if (base.atk.splash) d.atk.splash = base.atk.splash * k('splash');
    }
    if (base.charge) d.charge = { ...base.charge, mult: base.charge.mult * k('charge') };
    if (base.ability) d.ability = { ...base.ability, cd: base.ability.cd * k('abilityCd') };
    if (base.duel) d.duel = base.duel * k('duel');
    if (base.power) d.power = base.power * Math.sqrt((k('hp') * k('dmg')) / k('cd'));
    team.defs[type] = d;
    return d;
  }

  // What a unit costs this team (a challenge or gambit can make some dearer).
  costOf(teamId, type) {
    const team = this.teams[teamId];
    return Math.round(UNITS[type].cost * (team.costMult?.[type] ?? 1) * (team.mods.globalCost ?? 1));
  }

  chargeReadyOf(u) {
    return u.def.charge ? u.def.charge.ready * (this.teams[u.team].mods.chargeReady ?? 1) : Infinity;
  }

  frontlineX(teamId) {
    const team = this.teams[teamId];
    const army = this.army(teamId);
    if (!army.length) return this.defendLine(team);
    return army.reduce((best, u) => (team.dir * u.x > team.dir * best ? u.x : best), army[0].x);
  }

  // Whether one more of this unit fits the army limit (and a challenge's soldier limit).
  popRoom(teamId, type) {
    const team = this.teams[teamId];
    const def = UNITS[type];
    if (this.popUsed(teamId) + def.pop > team.popCap) return false;
    if (team.soldierCap != null && type !== 'miner' && this.soldierPop(teamId) + def.pop > team.soldierCap) return false;
    return true;
  }

  soldierPop(teamId) {
    const team = this.teams[teamId];
    let pop = 0;
    for (const u of this.units) if (u.team === teamId && !u.dead && !u.scripted && u.type !== 'miner') pop += u.def.pop;
    for (const type of ALL_TRAINABLE) if (type !== 'miner') pop += team.queues[type].count * UNITS[type].pop;
    return pop;
  }

  popUsed(teamId) {
    let pop = 0;
    // Scripted arrivals (campaign Ghuls, bosses) do not count against the army limit.
    for (const u of this.units) if (u.team === teamId && !u.dead && !u.scripted) pop += u.def.pop;
    const team = this.teams[teamId];
    for (const type of ALL_TRAINABLE) pop += team.queues[type].count * UNITS[type].pop;
    return pop;
  }

  count(teamId, type) {
    let n = 0;
    for (const u of this.units) if (u.team === teamId && u.type === type && !u.dead) n++;
    return n;
  }

  massOf(u) {
    let m = u.def.mass ?? (u.def.charge || u.type === 'catapult' || u.type === 'ballista' ? 2 : u.type === 'shield' ? 1.5 : u.def.ranged ? 0.85 : 1);
    if (u.braced) m *= 2.2;
    if (u.chain) m *= 1.6;
    return m;
  }

  windAt() {
    const stormOn = !!(this.feat?.storm?.on || this.feat?.phases?.stormOn);
    if (!stormOn && this.weather !== 'sandstorm') return 0;
    return Math.sin(this.time * 0.14 + 0.6) * (stormOn ? 95 : 42);
  }

  speedOf(u, moveDir = null) {
    let s = u.def.speed;
    if (u.buffT > 0) s *= 1.15;
    if ((u.hasteT ?? 0) > 0) s *= 1.15;
    if ((u.siegeMasterT ?? 0) > 0) s *= 1.25;
    if (u.gallopT > 0) s *= 1.55;
    if (this.teams[u.team].controlled === u.id) s *= 1.18;
    if (u.braced) s *= 0;
    if (this.feat || u.rallyT > 0) s *= featureSpeed(this, u, moveDir);
    if (this.weather === 'blizzard' && u.def.combat && !u.def.hero && !u.def.beast) {
      if (Math.abs(u.x - this.door(u.team)) > 420) s *= 0.91;
    }
    return s;
  }

  dmgMult(u) {
    const team = this.teams[u.team];
    let m = team.mods.globalDmg ?? 1;
    const melee = !u.def.ranged;
    if (melee && u.type !== 'miner') m *= team.mods.melee;
    if (u.type === 'archer' || u.type === 'horsearcher') m *= team.mods.arrow;
    if (u.type === 'storm') m *= team.mods.magic;
    if (u.buffT > 0) m *= 1.35;
    if ((u.bannerAuraT ?? 0) > 0) m *= 1.08;
    if (u.veteran) m *= (u.veteran.dmgMult ?? 1.1);
    if ((u.riposteT ?? 0) > 0) m *= 1.5;
    if ((u.shakenT ?? 0) > 0) m *= 0.88;
    if (team.controlled === u.id) m *= 1.4;
    if (team.routed) m *= 0.5;
    if (this.feat || u.rallyT > 0 || u.encircledT > 0) m *= featureDealt(this, u);
    return m;
  }

  // ---------------------------------------------------------------- commands (player & AI share these)

  train(teamId, type) {
    const team = this.teams[teamId];
    const def = UNITS[type];
    if (!def || !ALL_TRAINABLE.includes(type) || this.status !== 'playing') return { ok: false, reason: 'unavailable' };
    if (!team.allowed.has(type)) return { ok: false, reason: 'locked' };
    if (team.queues[type].count >= QUEUE_MAX) return { ok: false, reason: 'queue' };
    const cost = this.costOf(teamId, type);
    if (team.gold < cost) return { ok: false, reason: 'gold' };
    if (!this.popRoom(teamId, type)) return { ok: false, reason: 'pop' };
    team.gold -= cost;
    team.queues[type].count++;
    return { ok: true };
  }

  cancel(teamId, type) {
    const team = this.teams[teamId];
    const q = team.queues[type];
    if (!q || q.count <= 0) return false;
    q.count--;
    if (q.count === 0) q.t = 0;
    team.gold += this.costOf(teamId, type);
    return true;
  }

  setStance(teamId, stance) {
    const team = this.teams[teamId];
    if (!['defend', 'hold', 'attack'].includes(stance)) return false;
    if (stance === team.stance && stance !== 'hold') return false;
    const army = this.army(teamId);
    const front = army.length ? army.reduce((best, u) => (team.dir * u.x > team.dir * best ? u.x : best), army[0].x) : this.defendLine(team);
    if (stance === 'attack' && team.stance !== 'attack') {
      const base = team.stance === 'hold' && team.holdX != null ? team.holdX : this.defendLine(team);
      team.marchX = team.dir > 0 ? Math.max(base, front - 40) : Math.min(base, front + 40);
    }
    if (stance === 'hold' && team.holdX == null) {
      this.setHoldX(teamId, team.stance === 'attack' ? front : this.width / 2 - team.dir * this.width * 0.12, false);
    }
    team.stance = stance;
    this.emit({ type: 'stance', team: teamId, stance, army: army.length, x: front });
    return true;
  }

  setFormation(teamId, mode) {
    const team = this.teams[teamId];
    if (!['normal', 'tight', 'loose'].includes(mode) || team.formationMode === mode) return false;
    team.formationMode = mode;
    this.formation(team);
    this.emit({ type: 'formation', team: teamId, mode });
    return true;
  }

  raidCavalry(teamId) {
    if (this.status !== 'playing') return 0;
    const team = this.teams[teamId];
    const cav = this.units.filter((u) => u.team === teamId && !u.dead && !u.sheltered && !u.def.hero && !u.def.commander && !u.def.objective && !u.chain
      && team.controlled !== u.id && (u.def.charge || u.def.mount) && u.hp > u.maxHp * 0.35 && u.order?.kind !== 'raid');
    if (!cav.length) return 0;
    const picked = cav.slice(0, 4);
    for (const u of picked) {
      u.order = { kind: 'raid', until: this.time + 18, flank: true, waitT: 0 };
      u.chargeT = Math.max(u.chargeT, u.def.charge ? u.def.charge.ready * 0.6 : 0);
    }
    this.emit({ type: 'cavalryRaid', team: teamId, count: picked.length, x: picked[0].x });
    return picked.length;
  }

  applyDoctrine(id) {
    const t = this.teams.player;
    const modU = (type, patch) => {
      const um = (t.unitMods[type] ??= {});
      for (const [k, v] of Object.entries(patch)) um[k] = (um[k] ?? 1) * v;
      delete t.defs[type];
    };
    if (id === 'mobile') {
      t.mods.spoils *= 1.3;
      t.costMult = {
        ...(t.costMult ?? {}),
        lancer: (t.costMult?.lancer ?? 1) * 0.85,
        cataphract: (t.costMult?.cataphract ?? 1) * 0.85,
        horsearcher: (t.costMult?.horsearcher ?? 1) * 0.85,
      };
      modU('lancer', { speed: 1.12 });
      modU('cataphract', { speed: 1.12 });
      modU('horsearcher', { speed: 1.12 });
    } else if (id === 'oasis') {
      modU('shield', { hp: 1.15 });
      modU('sapper', { hp: 1.15 });
      modU('banner', { hp: 1.15 });
      t.mods.turretRate *= 0.85;
      t.mods.vein *= 1.25;
    } else if (id === 'siege') {
      t.mods.magic *= 1.15;
      modU('catapult', { dmg: 1.15, splash: 1.2 });
      modU('ballista', { dmg: 1.15 });
    } else if (id === 'ridge') {
      modU('archer', { range: 1.1, speed: 1.12 });
      modU('horsearcher', { range: 1.1 });
      t.mods.carry *= 1.15;
    }
  }

  applyGambit(id) {
    const p = this.teams.player;
    const e = this.teams.enemy;
    if (id === 'forcedMarch') {
      p.gold = Math.max(0, p.gold - 140);
      for (let i = 0; i < 2; i++) this.spawn('player', 'lancer', this.door('player') + 44 + i * 28);
    } else if (id === 'nightSabotage') {
      if (e.fortress?.alive) {
        e.fortress.hp = Math.max(1, Math.round(e.fortress.maxHp * 0.82));
        e.fortress.stage = Math.min(4, Math.floor((1 - e.fortress.hp / e.fortress.maxHp) * 5 + 1e-6));
      }
      e.incomeMult *= 1.12;
    } else if (id === 'fullCoffers') {
      p.gold += 250;
      p.popCap = Math.max(12, p.popCap - 4);
    } else if (id === 'ironDiscipline') {
      p.mods.globalDmg *= 1.12;
      p.mods.globalCost *= 1.10;
    }
  }

  addResolve(teamId, amount) {
    const team = this.teams[teamId];
    if (!team || this.status !== 'playing' || amount <= 0) return 0;
    team.resolve = clamp((team.resolve ?? 0) + amount, 0, 100);
    return team.resolve;
  }

  useResolveOrder(teamId, orderId, aimX = null) {
    if (this.status !== 'playing') return { ok: false, reason: 'ended' };
    const team = this.teams[teamId];
    const ord = RESOLVE_ORDERS.find((o) => o.id === orderId);
    if (!team || !ord) return { ok: false, reason: 'unknown' };
    if ((team.resolve ?? 0) < ord.cost) return { ok: false, reason: 'resolve' };
    team.resolve = Math.max(0, team.resolve - ord.cost);
    let effectX = aimX ?? this.door(teamId);
    if (orderId === 'rally') {
      for (const u of this.units) {
        if (u.team !== teamId || u.dead || !u.def.combat) continue;
        u.shakenT = 0;
        u.rallyT = Math.max(u.rallyT ?? 0, 6);
        u.hasteT = Math.max(u.hasteT ?? 0, 6);
      }
      effectX = this.frontlineX(teamId);
    } else if (orderId === 'barrage') {
      const foes = this.units.filter((e) => e.team === team.foe && !e.dead && !e.sheltered && !e.bound);
      const foeFort = this.teams[team.foe].fortress;
      const frontFoe = foes.length ? foes.reduce((b, e) => (team.dir * e.x < team.dir * b.x ? e : b), foes[0]).x : null;
      const targetX = aimX ?? frontFoe ?? (foeFort?.alive ? this.frontX(foeFort) : this.width / 2);
      effectX = targetX;
      if (team.fortress?.alive) {
        const f = team.fortress;
        for (let i = -2; i <= 2; i++) {
          const sx = f.x - team.dir * 70;
          const sy = 300;
          const tx = clamp(targetX + i * 36, 40, this.width - 40);
          const T = clamp(Math.abs(tx - sx) / 700 + 0.4, 0.45, 1.35);
          this.projectiles.push({
            kind: 'arrow', team: teamId, src: null, x: sx, y: sy, px: sx, py: sy, z: 0.5,
            vx: (tx - sx) / T, vy: (20 - sy + 0.5 * GRAVITY * T * T) / T,
            dmg: 22 * team.mods.turret, fire: team.mods.fire, age: 0, turret: true,
          });
        }
      }
      for (const u of this.units) {
        if (u.team !== teamId || u.dead || u.sheltered || (u.type !== 'archer' && u.type !== 'horsearcher')) continue;
        const tx = clamp(targetX + this.rng.range(-55, 55), 40, this.width - 40);
        this.fireArrow(u, null, tx, this.dmgMult(u) * 1.1);
      }
    } else if (orderId === 'vanguard') {
      const door = this.door(teamId);
      effectX = door;
      const doc = teamId === 'player' ? this.doctrine : null;
      const band = doc === 'mobile' ? ['lancer', 'lancer']
        : doc === 'oasis' ? ['shield', 'shield']
        : doc === 'siege' ? ['storm', 'storm']
        : doc === 'ridge' ? ['archer', 'archer', 'archer']
        : teamId === 'enemy' ? (team.allowed.has('lancer') ? ['lancer', 'lancer'] : ['blade', 'blade', 'blade'])
        : ['mubariz', 'blade', 'blade'];
      // The band may take the army past its limit, but it counts toward it: no more are trained
      // until there is room again. (Uncounted, repeated Vanguards stacked an army without limit.)
      band.forEach((type, i) => {
        const u = this.spawn(teamId, type, door + team.dir * (36 + i * 24));
        u.vanguard = true;
        u.buffT = 8;
        u.rallyT = 8;
      });
      if (doc === 'oasis' && team.fortress?.alive) {
        team.fortress.hp = Math.min(team.fortress.maxHp, team.fortress.hp + team.fortress.maxHp * 0.12);
        team.fortress.stage = Math.min(team.fortress.stage, Math.floor((1 - team.fortress.hp / team.fortress.maxHp) * 5 + 1e-6));
      }
      if (doc === 'siege') this.addFirePatch(this.frontlineX(teamId) + team.dir * 80, teamId, 68, 6);
    }
    this.emit({ type: 'resolveOrder', team: teamId, id: orderId, x: effectX });
    return { ok: true, id: orderId, x: effectX };
  }

  applyRelic(id) {
    const t = this.teams.player;
    this.relics.add(id);
    if (id === 'boilingOil') {
      t.mods.fire = true;
      t.mods.turretRate *= 0.75;
      t.mods.turretRange *= 1.2;
    } else if (id === 'cataphracts') {
      t.allowed.add('cataphract');
      for (let i = 0; i < 2; i++) this.spawn('player', 'cataphract', this.door('player') + 36 + i * 28);
    } else if (id === 'gildedPicks') {
      t.mods.mineSpeed *= 1.25;
      t.mods.carry *= 1.25;
    } else if (id === 'masons' && t.fortress?.alive) {
      t.fortress.maxHp *= 1.2;
      t.fortress.hp = Math.min(t.fortress.maxHp, t.fortress.hp + t.fortress.maxHp * 0.35);
      t.fortress.stage = Math.min(t.fortress.stage, Math.floor((1 - t.fortress.hp / t.fortress.maxHp) * 5));
    } else if (id === 'damascus') {
      t.mods.melee *= 1.2;
    } else if (id === 'greekFire') {
      t.mods.boulderFire = true;
      t.mods.chain += 1;
    } else if (id === 'warCamp') {
      t.popCap += 10;
      t.mods.train *= 0.85;
    } else if (id === 'banner') {
      t.mods.hp *= 1.15;
      for (const u of this.units) {
        if (u.team === 'player' && !u.dead && u.def.combat) {
          u.maxHp *= 1.15;
          u.hp *= 1.15;
        }
      }
      this.rally('player', 8);
    }
    this.emit({ type: 'relicApplied', id, x: this.door('player') });
    return true;
  }

  moraleShock(teamId, x, radius, dur = 3.2) {
    const heroes = this.units.filter((h) => h.team === teamId && !h.dead && (h.def.hero || h.def.commander || h.type === 'banner'));
    const ctrl = this.teams[teamId]?.controlled;
    let affected = 0;
    for (const u of this.units) {
      if (u.team !== teamId || u.dead || u.sheltered || u.bound || !u.def.combat || u.veteran) continue;
      if (u.id === ctrl || u.def.hero || u.def.commander || u.def.beast || u.type === 'catapult' || u.type === 'ballista' || u.type === 'brute' || u.type === 'warlord' || u.chain) continue;
      if ((u.rallyT ?? 0) > 0 || (u.standardAuraT ?? 0) > 0 || Math.abs(u.x - x) > radius) continue;
      if (heroes.some((h) => Math.abs(h.x - u.x) <= (h.def.bannerAura ?? 220))) continue;
      u.shakenT = Math.max(u.shakenT ?? 0, dur);
      affected++;
    }
    if (affected >= 2) this.emit({ type: 'moraleBreak', team: teamId, x, count: affected });
  }

  setHoldX(teamId, x, announce = true) {
    const team = this.teams[teamId];
    const own = team.fortress ? this.frontX(team.fortress) + team.dir * 80 : (team.dir > 0 ? 300 : this.width - 120);
    const foe = this.teams[team.foe].fortress;
    const far = foe ? this.frontX(foe) - team.dir * 120 : (team.dir > 0 ? this.width - 220 : 300);
    team.holdX = clamp(x, Math.min(own, far), Math.max(own, far));
    if (announce) {
      const changed = team.stance !== 'hold';
      team.stance = 'hold';
      this.emit({ type: 'stance', team: teamId, stance: 'hold', moved: !changed });
    }
    return team.holdX;
  }

  setMinerMode(teamId, mode) {
    const team = this.teams[teamId];
    if (mode !== 'work' && mode !== 'shelter') return false;
    if (team.minerMode === mode) return false;
    team.minerMode = mode;
    this.emit({ type: 'miners', team: teamId, mode });
    return true;
  }

  // Whether a Forge project can be bought now. With a project already working it can still be
  // bought as the one project to follow it (`queue: true`), as long as nothing waits yet.
  canResearch(teamId, id) {
    const team = this.teams[teamId];
    const r = ALL_RESEARCH.find((x) => x.id === id);
    if (!r || this.status !== 'playing' || team.noForge) return { ok: false, reason: 'unavailable' };
    const R = team.research;
    if (R.done.has(id)) return { ok: false, reason: 'done' };
    if (R.active?.id === id || R.queued?.id === id) return { ok: false, reason: 'working' };
    if (r.pair && (team.capstonePairs.has(r.pair) || R.active?.pair === r.pair || R.queued?.pair === r.pair)) {
      return { ok: false, reason: 'lockedPair' };
    }
    if (r.needs && !r.needs.some((t) => team.allowed.has(t))) return { ok: false, reason: 'locked' };
    if (r.after && !R.done.has(r.after) && R.active?.id !== r.after) return { ok: false, reason: 'requires' };
    if (R.active && R.queued) return { ok: false, reason: 'busy' };
    // A project can only wait behind the one it follows if that one is the one working.
    if (r.after && !R.done.has(r.after) && R.queued) return { ok: false, reason: 'requires' };
    if (team.gold < r.cost) return { ok: false, reason: 'gold' };
    return { ok: true, r, queue: !!R.active };
  }

  research(teamId, id) {
    const check = this.canResearch(teamId, id);
    if (!check.ok) return check;
    const team = this.teams[teamId];
    team.gold -= check.r.cost;
    const job = { id, t: 0, time: check.r.time, pair: check.r.pair ?? null };
    if (check.queue) {
      team.research.queued = job;
      this.emit({ type: 'researchQueued', team: teamId, id });
    } else {
      team.research.active = job;
      this.emit({ type: 'researchStart', team: teamId, id });
    }
    return { ok: true, queued: check.queue };
  }

  // Call off a project, working or waiting, for the full price back. Calling off the working
  // project also calls off one that waits on it; otherwise the waiting one starts.
  cancelResearch(teamId, id) {
    const team = this.teams[teamId];
    const R = team.research;
    const refund = (job) => {
      team.gold += ALL_RESEARCH.find((x) => x.id === job.id).cost;
      this.emit({ type: 'researchCancel', team: teamId, id: job.id });
    };
    if (R.queued?.id === id) {
      refund(R.queued);
      R.queued = null;
      return true;
    }
    if (R.active?.id !== id) return false;
    refund(R.active);
    R.active = null;
    const next = R.queued;
    R.queued = null;
    if (next) {
      const r = ALL_RESEARCH.find((x) => x.id === next.id);
      if (r.after && !R.done.has(r.after)) refund(next);
      else {
        R.active = next;
        this.emit({ type: 'researchStart', team: teamId, id: next.id });
      }
    }
    return true;
  }

  control(teamId, unitId) {
    const team = this.teams[teamId];
    if (unitId == null) {
      if (team.controlled != null) this.emit({ type: 'release', team: teamId, id: team.controlled });
      team.controlled = null;
      return true;
    }
    const u = this.unitMap.get(unitId);
    if (!u || u.dead || u.team !== teamId || u.sheltered || u.def.hero) return false;
    team.controlled = u.id;
    u.atk = null;
    u.target = null;
    if (u.type === 'miner') this.releaseMine(u);
    this.emit({ type: 'control', team: teamId, id: u.id, utype: u.type });
    return true;
  }

  setInput(teamId, input) {
    Object.assign(this.teams[teamId].input, input);
  }

  // Deterministic command router used by replays and lockstep multiplayer.
  applyCommand(teamId, cmd) {
    if (!cmd || !this.teams[teamId]) return false;
    switch (cmd.c) {
      case 'train': return this.train(teamId, cmd.u).ok;
      case 'cancel': return this.cancel(teamId, cmd.u);
      case 'stance': return this.setStance(teamId, cmd.s);
      case 'holdX': return this.setHoldX(teamId, cmd.x) != null;
      case 'miners': return this.setMinerMode(teamId, cmd.m);
      case 'formation': return this.setFormation(teamId, cmd.f);
      case 'raid': return this.raidCavalry(teamId) > 0;
      case 'research': return this.research(teamId, cmd.id).ok;
      case 'cancelResearch': return this.cancelResearch(teamId, cmd.id);
      case 'control': return this.control(teamId, cmd.id ?? null);
      case 'input': this.setInput(teamId, cmd.i ?? {}); return true;
      case 'trap': return this.springTrap();
      case 'relic': return this.applyRelic(cmd.id);
      case 'rally': this.rally(teamId, cmd.dur ?? 5); return true;
      case 'order': return this.useResolveOrder(teamId, cmd.id, cmd.x ?? null).ok;
      default: return false;
    }
  }

  // Fast 32-bit FNV-1a determinism hash for replay verification & lockstep desync detection.
  checksum() {
    let h = 0x811c9dc5;
    const mix = (n) => {
      h ^= (n | 0);
      h = Math.imul(h, 0x01000193) >>> 0;
    };
    mix(this.tickCount);
    mix(this.rng.s);
    mix(this.status === 'victory' ? 1 : this.status === 'defeat' ? 2 : 0);
    for (const id of ['player', 'enemy']) {
      const t = this.teams[id];
      mix(Math.round(t.gold * 10));
      mix(Math.round((t.resolve ?? 0) * 10));
      mix(Math.round((t.fortress?.hp ?? 0) * 10));
      mix(t.stats.kills);
      mix(t.stats.lost);
      mix(t.research.done.size);
    }
    mix(this.units.length);
    for (const u of this.units) {
      mix(u.id);
      mix(Math.round(u.x * 4));
      mix(Math.round(u.hp * 4));
    }
    if (this.feat?.phases) mix(this.feat.phases.idx + 1);
    if (this.feat?.trenches) {
      for (const tr of this.feat.trenches) {
        mix(Math.round(tr.hp * 4));
        mix(tr.intact ? 1 : 0);
      }
    }
    if (this.feat?.coast) {
      mix(this.feat.coast.silenced ? 1 : 0);
      for (const tw of this.feat.coast.towers) mix(tw.owner === 'player' ? 1 : 0);
    }
    return h >>> 0;
  }

  army(teamId) {
    return this.units.filter((u) => u.team === teamId && !u.dead && u.def.combat && !u.def.hero);
  }

  // ---------------------------------------------------------------- units

  spawn(teamId, type, x, extra = {}) {
    const team = this.teams[teamId];
    const def = this.defOf(team, type);
    const hpMult = def.combat && (!def.enemyOnly || teamId === 'player') ? team.mods.hp : 1;
    const u = {
      id: this.nextId++, type, team: teamId, def,
      x: clamp(x, -1200, this.width + 1200), px: x,
      z: extra.z ?? this.rng.range(0.08, 0.92),
      hp: def.hp * hpMult, maxHp: def.hp * hpMult,
      facing: team.dir, state: 'idle', moving: 0,
      target: null, atk: null, cd: this.rng.range(0, 0.4), swingN: 0,
      retarget: this.rng.range(0, 0.25), engage: this.rng.range(0.72, 1),
      slotX: x, carry: 0, mine: null, mineT: 0, swings: 0,
      braced: false, braceT: 0, chargeT: 0, chargeGrace: 0, gallopT: 0, stun: 0, kb: 0,
      burnT: 0, buffT: 0, abilityCd: def.ability ? def.ability.cd * 0.4 : 0,
      panicT: 0, panicMeter: 0, panicImmunity: 0,
      atkBuf: 0, dodgeT: 0, dodgeCd: 0, dodgeDir: 0, parryT: 0, parryCd: 0, riposteT: 0, drawT: 0, shakenT: 0,
      hasteT: 0, siegeMasterT: 0, bannerAuraT: 0, standardAuraT: 0, testudoT: 0, parthianT: 0, kiting: false,
      powerCd: def.hero || def.commander ? 5 + this.rng.range(0, 3) : 0,
      lastHit: -9, born: this.time, sheltered: false, dead: false, heavyNext: false,
    };
    this.units.push(u);
    this.unitMap.set(u.id, u);
    this.emit({ type: 'spawn', team: teamId, id: u.id, utype: type, x: u.x });
    return u;
  }

  kill(u, src, opt = {}) {
    if (u.dead) return;
    u.dead = true;
    u.hp = 0;
    this.releaseMine(u);
    const team = this.teams[u.team];
    team.stats.lost++;
    if (u.type === 'miner') team.stats.minersLost++;
    if (u.def.objective) {
      team.stats.escortsLost = (team.stats.escortsLost ?? 0) + 1;
      if (this.objective && u.team === 'player') this.objective.lost++;
    }
    // Burning has no attacker of its own: credit whoever set the fire.
    const killer = src && this.teams[src.team] ? this.teams[src.team] : u.burnBy && opt.dtype === 'fire' ? this.teams[u.burnBy] : null;
    if (killer) {
      killer.stats.kills++;
      // Each soldier's own tally, and the side's best soldier of the battle (for the report).
      if (src && src.id != null && !src.isFort) {
        src.kills = (src.kills ?? 0) + 1;
        if (!killer.stats.ace || src.kills > killer.stats.ace.kills) killer.stats.ace = { id: src.id, type: src.type, kills: src.kills };
      }
      this.spoils(killer, u);
      this.addResolve(killer.id, (u.def.beast || u.def.commander || u.type === 'brute' || u.type === 'warlord') ? 8 : 2.5);
      if (u.def.beast) killer.stats.elephants++;
      if (u.type === 'brute') killer.stats.ghuls++;
      if (opt.charge) killer.stats.chargeKills++;
      if (opt.dtype === 'fire' || src?.type === 'storm') killer.stats.fireKills++;
    }
    if (u.type === 'warlord') this.ifritDown = this.time;
    if (u.veteran) {
      const totalKills = (u.veteran.kills ?? 0) + (u.kills ?? 0);
      this.fallenVeterans.push({ name: u.veteran.name, type: u.type, kills: totalKills });
      this.emit({ type: 'veteranFallen', name: u.veteran.name, utype: u.type, kills: totalKills, x: u.x, z: u.z });
    }
    if (this.feat) noteDeath(this, u, src, killer?.id ?? null);
    if (this.objective?.onDeath) this.objective.onDeath(this, u);
    if (team.controlled === u.id) {
      team.controlled = null;
      this.emit({ type: 'controlLost', team: u.team, id: u.id });
    }
    if (this.bossId === u.id) this.emit({ type: 'bossDown', x: u.x });
    if (u.type === 'banner') {
      // Standard falls: drop standardAuraT on nearby allies if no other Standard-Bearer covers them, then shock morale.
      for (const a of this.units) {
        if (a.team === u.team && !a.dead && Math.abs(a.x - u.x) <= 210) a.standardAuraT = 0;
      }
      this.moraleShock(u.team, u.x, 195, 2.8);
    }
    if (opt.heavy && opt.dtype === 'crush') this.moraleShock(u.team, u.x, 140, 2.6);
    else if (opt.flank) this.moraleShock(u.team, u.x, 120, 2.4);
    else if (src?.type === 'dirar') this.moraleShock(u.team, u.x, 190, 3.2);
    const away = src ? sign(u.x - src.x) || -u.facing : -u.facing;
    this.emit({
      type: 'death', id: u.id, utype: u.type, team: u.team, x: u.x, z: u.z, facing: u.facing,
      kx: away * (opt.knock ? Math.min(420, Math.abs(opt.knock) * 1.2) : this.rng.range(60, 150)),
      ky: opt.knock ? this.rng.range(160, 300) : this.rng.range(40, 140),
      dtype: opt.dtype ?? 'slash', carry: u.carry,
    });
  }

  // Ghanima: an enemy who falls on your home ground leaves arms and coin behind.
  spoils(team, u) {
    const home = team.fortress?.x ?? (team.dir > 0 ? FORT.offset : this.width - FORT.offset);
    if (Math.abs(u.x - home) > this.width * SPOILS_REACH) return;
    const amount = Math.round((u.def.cost ?? 0) * SPOILS * team.mods.spoils * team.incomeMult * SIEGE_HOUR.safeIncome[this.siege?.stage ?? 0]);
    if (amount <= 0) return;
    team.gold += amount;
    team.stats.spoils += amount;
    this.emit({ type: 'spoils', team: team.id, x: u.x, amount });
  }

  damage(target, amount, dtype, src, opt = {}) {
    if (!target || amount <= 0) return 0;
    // A fiery Last Stand wave sets whatever it hits alight.
    if (src?.fiery && !opt.burn && !target.isFort && !target.isTrench) opt = { ...opt, burn: 2 };
    if (target.isFort) {
      if (!target.alive) return 0;
      if (target.team === 'player' && this.cheats.citadel) return 0;
      let dmg = amount * (DAMAGE[dtype]?.building ?? 1) * this.wallMult() * (src?.def?.siegeWall ?? 1);
      // Some walls cannot be broken in the time a battle lasts (Dongola): they stop at a floor.
      // In a mission the objective is the way to win: until it is done, the enemy walls stop at
      // 15%, so a relief force cannot win it by flattening the citadel instead.
      const obj = this.objective;
      const required = obj && !obj.done && REQUIRED_OBJECTIVES.includes(obj.kind);
      const floor = target.team === 'enemy' ? this.level?.enemy.fortFloor ?? (required ? 0.15 : null) : null;
      if (floor != null) {
        dmg = Math.min(dmg, Math.max(0, target.hp - target.maxHp * floor));
        if (dmg <= 0) {
          if (!this.floorSaid) {
            this.floorSaid = true;
            this.emit({ type: 'script', msg: this.level.enemy.floorMsg ?? (required ? `The walls hold: ${obj.def.label ?? 'complete the objective'} to win this battle.` : 'These walls will not fall.') });
          }
          return 0;
        }
      }
      target.hp -= dmg;
      target.hitT = this.time;
      if (src && this.teams[src.team]) {
        this.teams[src.team].stats.damage += dmg;
        if (src.type === 'catapult' || src.type === 'ballista' || src.type === 'sapper') this.teams[src.team].stats.siegeDmg += dmg;
      }
      this.emit({ type: 'fortHit', team: target.team, x: opt.x ?? this.frontX(target), y: opt.y ?? this.rng.range(30, 200), ang: opt.ang, dtype, amount: dmg, stage: target.stage });
      this.alertUnderAttack(target.team);
      // Damage stages at 80, 60, 40 and 20% health: walls crack, burn and are breached.
      const stage = Math.min(4, Math.floor((1 - Math.max(0, target.hp) / target.maxHp) * 5 + 1e-6));
      if (stage > target.stage && target.hp > 0) {
        target.stage = stage;
        this.emit({ type: 'fortStage', team: target.team, x: target.x, stage });
      }
      if (target.hp <= 0) this.destroyFortress(target);
      return dmg;
    }
    if (target.isTrench) return damageTrench(this, target, amount, dtype, src, opt);
    if (target.dead || target.sheltered || target.bound) return 0;
    if ((target.dodgeT ?? 0) > 0 && !opt.silent) return 0;
    if ((target.parryT ?? 0) > 0 && !opt.silent && dtype !== 'fire' && dtype !== 'magic') {
      target.parryT = 0;
      target.riposteT = 1.6;
      target.cd = Math.min(target.cd, 0.05);
      if (src && !src.isFort && !src.def?.ranged && Math.abs(src.x - target.x) < 120) {
        src.stun = Math.max(src.stun, 0.65);
        src.atk = null;
      }
      this.addResolve(target.team, 4);
      this.emit({ type: 'parry', id: target.id, by: src?.id ?? null, x: target.x, z: target.z, team: target.team });
      return 0;
    }
    let mult = DAMAGE[dtype]?.[target.def.armor] ?? 1;
    // Siege engines are for walls, other engines and big game: against ordinary soldiers their
    // stones and bolts do half as much. (A line of unescorted Ballistae used to win every battle.)
    if (src?.def?.vsTroops && !bigGame(target, dtype)) mult *= src.def.vsTroops;
    if (target.def.armor === 'heavy' && src && !src.isFort && this.teams[src.team]?.mods.armorPierce && mult < 1) {
      mult += (1 - mult) * this.teams[src.team].mods.armorPierce;
    }
    let blocked = false;
    let flanked = false;
    const dxSrc = src && src.x != null ? src.x - target.x : 0;
    if (target.braced && src && sign(dxSrc) === target.facing) {
      let bMult = (BRACE[dtype] ?? 1) * (this.teams[target.team].mods.braceBonus ?? 1);
      if (this.teams[target.team].formationMode === 'tight') bMult *= 0.85;
      if (opt.pierceBrace) bMult = 1 - (1 - bMult) * 0.5;
      mult *= bMult;
      blocked = true;
    } else if (target.def.mantlet && dtype === 'pierce' && (!src || sign(dxSrc) === target.facing)) {
      mult *= target.def.mantlet * (this.teams[target.team].mods.braceBonus ?? 1);
      blocked = true;
    } else if (src && !src.isFort && !opt.noFlank && Math.abs(dxSrc) > 8 && sign(dxSrc) === -target.facing) {
      flanked = true;
      mult *= 1.25;
    }
    if (this.teams[target.team].controlled === target.id) mult *= 0.7;
    if ((target.testudoT ?? 0) > 0 && dtype === 'pierce') {
      mult *= 0.2;
      blocked = true;
    }
    if ((target.siegeMasterT ?? 0) > 0) mult *= 0.78;
    if (target.veteran?.trait === 'ironclad') mult *= 0.85;
    if (src?.veteran?.trait === 'slayer' && this.isChampion(target)) mult *= 1.3;
    if (src?.type === 'dirar' && this.isChampion(target)) mult *= 1.45;
    if (target.panicT > 0) mult *= 1.6;
    if (this.feat) {
      mult *= featureTaken(this, target, dtype, src);
      struck(this, target, src);
    }
    const dmg = amount * mult;
    target.hp -= dmg;
    if (src && this.teams[src.team]?.controlled === src.id) this.teams[src.team].stats.blows++;
    // Heroes are wounded but never fall.
    if (target.def.immortal) target.hp = Math.max(target.hp, target.maxHp * 0.3);
    // A beaten commander does not die on the field: he withdraws behind his walls.
    // A champion who crosses blades with a commander has fought the duel.
    if (target.def.commander && src?.type === 'mubariz') target.duelled = true;
    if (target.def.commander && target.hp <= 0 && !target.withdrawing) {
      target.hp = 1;
      this.withdraw(target, src);
    }
    if (target.withdrawing) target.hp = Math.max(target.hp, 1);
    target.lastHit = this.time;
    if (src && this.teams[src.team]) this.teams[src.team].stats.damage += dmg;
    if (!opt.silent) {
      this.emit({
        type: 'hit', id: target.id, team: target.team, utype: target.type, x: target.x, z: target.z,
        y: opt.y ?? target.def.height * 0.55, dtype, blocked, flank: flanked, amount: dmg, heavy: !!opt.heavy, dir: src ? sign(target.x - src.x) : 0, by: src?.id,
      });
    }
    if (opt.knock && !target.chain && !(blocked && dtype !== 'crush')) {
      const mass = target.def.mass ?? (target.def.charge || target.type === 'catapult' ? 2 : target.type === 'shield' ? 1.5 : 1);
      target.kb += opt.knock / mass;
      if (Math.abs(opt.knock) >= 120 && !opt.domino) {
        const kdir = sign(opt.knock);
        let bowled = 0;
        for (const e of this.units) {
          if (bowled >= 2) break;
          if (e.id === target.id || e.dead || e.sheltered || e.bound || e.chain || e.braced || e.team !== target.team) continue;
          const d = (e.x - target.x) * kdir;
          if (d <= 4 || d >= 38) continue;
          e.kb += (opt.knock * 0.45) / this.massOf(e);
          e.stun = Math.max(e.stun, 0.25 / (e.def.mass ?? 1));
          this.emit({ type: 'domino', id: e.id, from: target.id, x: e.x, z: e.z, team: e.team });
          bowled++;
        }
      }
    }
    if (opt.stun && !target.chain) target.stun = Math.max(target.stun, opt.stun / (target.def.mass ?? 1));
    if (opt.burn) {
      target.burnT = Math.max(target.burnT, opt.burn === true ? 3 : opt.burn);
      if (src && this.teams[src.team]) target.burnBy = src.team;
    }
    // Historical fire & spear panic on War Elephants: concentrated fire or spears drive beasts
    // into a stampede back through their own lines.
    if (target.def.beast && !target.dead && !target.withdrawing && (target.panicT ?? 0) <= 0 && (target.panicImmunity ?? 0) <= 0) {
      let gain = 0;
      if (dtype === 'fire') gain += dmg * 2.2;
      else if (opt.burn) gain += 22 + dmg * 0.45;
      else if (dtype === 'spear') gain += dmg * 0.9;
      else if (dtype === 'pierce') gain += dmg * 0.22;
      else if (dtype === 'crush' && opt.heavy) gain += dmg * 0.35;
      if (target.def.commander) gain *= 0.4;
      if (gain > 0) {
        target.panicMeter = Math.min(100, (target.panicMeter ?? 0) + gain);
        if (target.panicMeter >= 100) {
          target.panicMeter = 0;
          target.panicImmunity = 5;
          this.panic(target, 6.5);
          this.emit({ type: 'elephantPanic', id: target.id, x: target.x, team: target.team });
        }
      }
    }
    if (target.team === 'player' && target.type === 'miner') this.alertUnderAttack('player', true);
    if (target.hp <= 0) this.kill(target, src, { ...opt, dtype, flank: flanked });
    return dmg;
  }

  withdraw(u, src) {
    u.withdrawing = true;
    u.atk = null;
    u.target = null;
    u.stun = 0;
    if (src && this.teams[src.team]) {
      const st = this.teams[src.team].stats;
      st.kills++;
      st.commanders++;
      if (src.type === 'mubariz' || u.duelled) st.duels++; // champions fought him before he fled
      this.addResolve(src.team, 10);
    }
    this.emit({ type: 'withdraw', id: u.id, utype: u.type, team: u.team, x: u.x, by: src?.type ?? null });
    this.moraleShock(u.team, u.x, 340, 4.0);
    if (this.objective?.onDeath) this.objective.onDeath(this, u);
    if (this.bossId === u.id) this.emit({ type: 'bossDown', x: u.x, utype: u.type });
  }

  alertUnderAttack(teamId, minerOnly = false) {
    const team = this.teams[teamId];
    if (this.time - team.underAttackT > 14) {
      team.underAttackT = this.time;
      this.emit({ type: 'underAttack', team: teamId, miners: minerOnly });
    }
  }

  // End the battle on an objective. Rams that reach the walls end it by bringing them down.
  finish(status) {
    if (this.status !== 'playing') return;
    const ef = this.teams.enemy.fortress;
    if (status === 'victory' && this.objective?.def.to === 'enemy' && !this.objective.def.terms && ef?.alive) {
      this.destroyFortress(ef);
      return;
    }
    this.status = status;
    this.endTime = this.time;
    this.emit({ type: 'end', status, objective: this.objective?.kind ?? null });
  }

  destroyFortress(fort) {
    if (!fort.alive) return;
    fort.alive = false;
    fort.hp = 0;
    fort.destroyedAt = this.time;
    this.emit({ type: 'fortDestroyed', team: fort.team, x: fort.x });
    if (this.status === 'playing') {
      this.status = fort.team === 'player' ? 'defeat' : 'victory';
      this.endTime = this.time;
      this.emit({ type: 'end', status: this.status });
    }
  }

  // ---------------------------------------------------------------- main loop

  updateSiege() {
    const s = this.siege;
    const H = SIEGE_HOUR;
    if (!s.warned && this.time >= H.at - H.warn) {
      s.warned = true;
      this.emit({ type: 'siegeSoon', at: H.at });
    }
    const stage = this.time >= H.second ? 2 : this.time >= H.at ? 1 : 0;
    if (stage > s.stage) {
      s.stage = stage;
      this.emit({ type: 'siegeHour', stage });
    }
  }

  // How hard walls are hit, and how slowly towers shoot, at this point of the battle.
  wallMult() {
    return SIEGE_HOUR.wall[this.siege?.stage ?? 0];
  }

  tick(dt) {
    this.acc += Math.min(dt, 0.25);
    let steps = 0;
    while (this.acc >= STEP && steps < 20) {
      this.step(STEP);
      this.acc -= STEP;
      steps++;
    }
  }

  step(dt) {
    this.tickCount++;
    this.time += dt;
    const playing = this.status === 'playing';
    for (const team of Object.values(this.teams)) {
      if (team.fearT > 0) team.fearT -= dt;
      if (playing) this.economy(team, dt);
      if (team.fortress?.alive && playing) this.turret(team, dt);
    }
    if (playing && this.siege) this.updateSiege();
    if (playing) {
      for (const ai of Object.values(this.ai)) ai.update(dt);
      this.scripts();
      const result = updateObjective(this, dt);
      if (result) this.finish(result);
      // A Challenge's rule: too many soldiers lost and the battle is lost.
      const cap = this.trial?.mods.maxLost;
      if (cap != null && this.status === 'playing') {
        const st = this.teams.player.stats;
        if (st.lost - st.minersLost - (st.escortsLost ?? 0) > cap) {
          this.trialFailed = true;
          this.emit({ type: 'trialFailed', msg: `More than ${cap} soldiers lost` });
          this.finish('defeat');
        }
      }
      // Drills are won by holding out.
      if (this.level?.surviveUntil && this.time >= this.level.surviveUntil && this.teams.player.fortress?.alive) {
        this.status = 'victory';
        this.endTime = this.time;
        this.emit({ type: 'end', status: this.status });
      }
    }

    this.formationT -= dt;
    if (this.formationT <= 0) {
      this.formationT = 0.2;
      for (const team of Object.values(this.teams)) {
        this.gatehouse(team);
        team.quiet = !!team.fortress?.alive && !this.units.some((e) => e.team !== team.id && !e.dead && !e.sheltered && !e.bound && !e.withdrawing
          && e.def.combat && Math.abs(e.x - this.door(team.id)) < MEND.quiet);
        this.formation(team);
      }
    }
    for (const team of Object.values(this.teams)) if (team.stance === 'attack') this.march(team, dt);
    if (this.feat) updateFeatures(this, dt, playing);

    for (const u of this.units) if (!u.dead) this.updateUnit(u, dt);
    if (playing) this.resolveFrontline(dt);
    if (playing && this.waystation) this.updateWaystation(dt);
    this.updateHazards(dt);
    this.updateProjectiles(dt);
    this.updateStorms(dt);

    if (this.units.some((u) => u.dead)) {
      this.units = this.units.filter((u) => {
        if (u.dead) this.unitMap.delete(u.id);
        return !u.dead;
      });
    }
    // The step that decided the battle: a replay ends here, and its checksum is taken here, not
    // seconds later when the result screen opens (the field keeps moving under the ending).
    if (this.status !== 'playing' && this.decidedTick == null) {
      this.decidedTick = this.tickCount;
      this.decidedHash = this.checksum();
    }
  }

  economy(team, dt) {
    team.gold += team.passive * team.incomeMult * dt;
    if (this.units.some((u) => u.team === team.id && !u.dead && u.def.combat)) this.addResolve(team.id, 0.35 * dt);
    const sheltered = team.fortress?.alive ? team.fortress.sheltered ?? 0 : 0;
    if (sheltered > 0) {
      const g = sheltered * VEIN_RATE * team.mods.carry * team.mods.vein * team.incomeMult * SIEGE_HOUR.safeIncome[this.siege?.stage ?? 0] * dt;
      team.gold += g;
      team.stats.vein += g;
      team.veinBank += g;
      if (team.veinBank >= VEIN_PULSE) {
        this.emit({ type: 'deposit', team: team.id, x: this.door(team.id), amount: Math.round(team.veinBank), vein: true });
        team.veinBank = 0;
      }
    }
    const mine = team.id === 'player';
    if (mine && this.cheats.gold) team.gold = Math.max(team.gold, 99999);
    for (const type of ALL_TRAINABLE) {
      const q = team.queues[type];
      if (q.count <= 0) continue;
      q.t += dt * (mine && this.cheats.train ? 30 : 1);
      if (q.t >= this.defOf(team, type).train * team.mods.train) {
        q.t = 0;
        q.count--;
        const x = this.door(team.id) + team.dir * this.rng.range(-6, 10);
        const u = this.spawn(team.id, type, x);
        if (u.def.combat && team.fortress?.alive) u.recruit = true;
        team.stats.trained++;
        if (type !== 'miner') team.stats.combatTrained = (team.stats.combatTrained ?? 0) + 1;
        this.emit({ type: 'trained', team: team.id, utype: type, id: u.id, x });
      }
    }
    const active = team.research.active;
    if (active) {
      active.t += dt * (mine && this.cheats.research ? 60 : 1);
      if (active.t >= active.time) {
        team.research.active = null;
        team.research.done.add(active.id);
        this.applyResearch(team, active.id);
        this.emit({ type: 'researchDone', team: team.id, id: active.id });
        const next = team.research.queued;
        if (next) {
          team.research.queued = null;
          team.research.active = next;
          this.emit({ type: 'researchStart', team: team.id, id: next.id });
        }
      }
    }
  }

  // An upgrade's effects come from its entry in RESEARCH: `team` multiplies (or switches on) a
  // side-wide modifier, `unit` multiplies stats of particular soldiers, `pop` raises the army
  // limit and `fort` strengthens the citadel. Soldiers already on the field are upgraded too.
  applyResearch(team, id) {
    const r = ALL_RESEARCH.find((x) => x.id === id);
    if (!r) return;
    if (r.pair) team.capstonePairs.add(r.pair);
    const m = team.mods;
    for (const [key, v] of Object.entries(r.team ?? {})) {
      if (typeof v === 'boolean') m[key] = v;
      else if (key === 'chain' || key === 'armorPierce' || key === 'boltPierce') m[key] = (m[key] ?? 0) + v;
      else m[key] = (m[key] ?? 1) * v;
    }
    if (r.team?.hp) {
      for (const u of this.units) {
        if (u.team === team.id && u.def.combat && (!u.def.enemyOnly || team.id === 'player')) {
          u.maxHp *= r.team.hp;
          u.hp *= r.team.hp;
        }
      }
    }
    for (const [type, mods] of Object.entries(r.unit ?? {})) {
      const before = this.defOf(team, type);
      const um = (team.unitMods[type] ??= {});
      for (const [key, v] of Object.entries(mods)) um[key] = (um[key] ?? 1) * v;
      delete team.defs[type];
      const after = this.defOf(team, type);
      const ratio = after.hp / before.hp;
      for (const u of this.units) {
        if (u.team !== team.id || u.type !== type || u.dead) continue;
        u.def = after;
        u.maxHp *= ratio;
        u.hp *= ratio;
      }
    }
    for (const [type, tags] of Object.entries(r.looks ?? {})) {
      const set = (team.looks[type] ??= new Set());
      for (const t of tags) set.add(t);
    }
    if (r.pop) team.popCap += r.pop;
    if (r.fort && team.fortress) {
      const f = team.fortress;
      f.maxHp *= r.fort.hp ?? 1;
      f.hp = Math.min(f.maxHp, f.hp * (r.fort.hp ?? 1) + f.maxHp * (r.fort.repair ?? 0));
    }
  }

  scripts() {
    const lvl = this.level;
    if (lvl?.enemy.script) {
      const fort = this.teams.enemy.fortress;
      lvl.enemy.script.forEach((s, i) => {
        if (this.scriptDone.has(i)) return;
        const due = (s.t != null && this.time >= s.t) || (s.hp != null && fort && fort.hp / fort.maxHp <= s.hp);
        if (!due) return;
        this.scriptDone.add(i);
        // A wave can march in from the open plain (`at`, a fraction of the field) rather than out
        // of the enemy's gate, so an army camped at their walls is caught between the two.
        const group = s.rear ? this.spawnRear(s.spawn) : s.at != null ? this.spawnAt(s.spawn, this.width * s.at, s.boss) : this.spawnGroup('enemy', s.spawn, s.boss);
        if (s.chain) linkChain(this, group);
        if (s.sally) for (const u of group) u.sally = i + 1;
        if (s.field) for (const u of group) u.field = true;
        // A column sent across the field at you, whatever the rest of their army does.
        if (s.advance) for (const u of group) u.order = { kind: 'raid', until: this.time + (s.raidFor ?? 45) };
        if (s.douse) this.objective?.douse?.(this, group);
        if (s.rear) for (const u of group) u.order = { kind: 'raid', until: this.time + (s.raidFor ?? 60) };
        // A scripted raid rides straight for the miners (it teaches Defend, then Shelter).
        if (s.raid) for (const u of group) u.order = { kind: 'raid', until: this.time + (s.raidFor ?? 40) };
        if (s.stance) this.setStance('enemy', s.stance);
        this.emit({ type: 'script', msg: s.msg, sub: s.sub, boss: !!s.boss, raid: !!s.raid });
      });
    }
    for (const [i, s] of (lvl?.allies ?? []).entries()) {
      const key = `ally${i}`;
      if (this.scriptDone.has(key)) continue;
      const pf = this.teams.player.fortress;
      const ef = this.teams.enemy.fortress;
      // Relief comes on time, or sooner in a crisis (your walls failing) or after a breakthrough
      // (theirs cracking). Remember which, for the mission honours.
      const by = s.playerHp != null && pf && pf.hp / pf.maxHp <= s.playerHp ? 'crisis'
        : s.enemyHp != null && ef && ef.hp / ef.maxHp <= s.enemyHp ? 'assault'
        : s.t != null && this.time >= s.t ? 'time' : null;
      if (!by) continue;
      this.scriptDone.add(key);
      this.relief ??= { by, t: this.time, hero: s.hero };
      // A relief that breaks the enemy (Khalid at the Sword Arrives) breaks it on its own hour. If
      // the walls fail first, the vanguard rides in early to save them, but the line breaks only
      // when the whole column arrives: losing ground is never the quicker way to win.
      // Early relief (the walls failing) is the hero and half the band: enough to save the walls
      // with your help, not to win without you. The rest, and any rout, come on the hour.
      if (by === 'crisis' && s.t != null && this.time < s.t) {
        const [lead, ...band] = s.spawn;
        const now = [lead, ...band.slice(0, Math.ceil(band.length / 2))];
        const later = band.slice(now.length - 1);
        this.reinforce({ ...s, spawn: now, rout: false, sub: s.rout ? 'His vanguard rides in to save the walls. Hold on: the rest of the column is coming.' : s.sub });
        if (later.length || s.rout) this.pendingRelief = { at: s.t, spawn: later, rout: !!s.rout, hero: s.hero };
      } else this.reinforce(s);
    }
    if (this.pendingRelief && this.time >= this.pendingRelief.at) {
      const pr = this.pendingRelief;
      this.pendingRelief = null;
      if (pr.rout) for (const u of this.units) if (u.ally && !u.dead) u.leash = false;
      this.reinforce({ spawn: pr.spawn.length ? pr.spawn : ['guard'], hero: null, rout: pr.rout, msg: pr.rout ? 'The rest of the column!' : 'More help arrives', sub: pr.rout ? 'The line breaks!' : 'The rest of the relief rides in' });
    }
    if (this.wave && this.time >= this.wave.next) {
      this.wave.n++;
      const wn = this.wave.n;
      this.wave.next = this.time + SURVIVAL.interval + Math.min(20, wn * 1.5);
      // Coalition rotates waves across all six empires; single-faction Last Stand stays thematic.
      const waveFac = this.survivalFaction === 'coalition'
        ? ['ember', 'persian', 'byzantine', 'nubian', 'carthage', 'khorasan'][(wn - 1) % 6]
        : (this.survivalFaction ?? 'ember');
      if (FACTIONS[waveFac]) this.faction = waveFac;
      // Scale enemy strength beyond wave 10 with periodic Forge tech & wave mutators.
      const foe = this.teams.enemy;
      if (wn >= 6 && wn % 3 === 0) {
        const tech = SURVIVAL_TECH[Math.floor((wn - 6) / 3) % SURVIVAL_TECH.length];
        if (!foe.research.done.has(tech)) {
          foe.research.done.add(tech);
          this.applyResearch(foe, tech);
        }
      }
      const mutator = wn >= 7 && wn % 4 === 3 ? this.rng.pick(SURVIVAL_MUTATORS) : null;
      this.wave.mutator = mutator;
      const group = this.waveGroup(wn, waveFac);
      for (const u of this.spawnGroup('enemy', group, wn % 10 === 0, true)) {
        u.wave = wn;
        if (mutator === 'swift') u.buffT = 18;
        else if (mutator === 'ironclad') { u.maxHp *= 1.25; u.hp = u.maxHp; }
        else if (mutator === 'fiery') u.fiery = true; // their blows and arrows set what they hit alight
      }
      this.teams.enemy.stance = 'attack';
      this.emit({ type: 'wave', n: wn, size: group.length, faction: waveFac, mutator });
    }
    if (this.wave) {
      while (this.wave.cleared < this.wave.n && !this.units.some((u) => !u.dead && u.wave === this.wave.cleared + 1)) {
        this.wave.cleared++;
        const c = this.wave.cleared;
        if (c > 0 && c % 3 === 0 && !this.wave.relicOffered.has(c)) {
          this.wave.relicOffered.add(c);
          this.emit({ type: 'relicChoice', wave: c, choices: pickRelics(this.rng, this.relics, 3) });
        }
      }
    }
  }

  // The hidden cheat menu. Returns false for an action it does not know.
  cheat(action, value) {
    const team = this.teams.player;
    const foe = this.teams.enemy;
    this.cheated = true;
    // Switches (Bottomless treasury, Instant research and so on) pass a value; some share a
    // name with a one-off button (+1,000 gold, Finish every upgrade), so check them first.
    if (value !== undefined && action in this.cheats) {
      this.cheats[action] = !!value;
      this.emit({ type: 'cheat', action, value });
      return true;
    }
    switch (action) {
      case 'gold': team.gold += 1000; break;
      case 'army': team.popCap += 50; break;
      case 'research':
        for (const r of RESEARCH) {
          if (team.research.done.has(r.id)) continue;
          team.research.done.add(r.id);
          this.applyResearch(team, r.id);
          this.emit({ type: 'researchDone', team: 'player', id: r.id });
        }
        team.research.active = null;
        team.research.queued = null;
        break;
      case 'smite':
        for (const u of this.units) {
          if (u.team !== 'enemy' || u.dead) continue;
          if (u.def.commander) this.withdraw(u, null);
          else this.kill(u, null, { knock: 260, dtype: 'magic' });
        }
        if (foe.fortress) foe.fortress.sheltered = 0;
        break;
      case 'win':
        if (foe.fortress?.alive) this.destroyFortress(foe.fortress);
        else for (const u of this.units) if (u.team === 'enemy' && !u.dead) this.kill(u, null, {});
        break;
      case 'lose':
        if (team.fortress?.alive) this.destroyFortress(team.fortress);
        break;
      case 'batter':
      case 'batterOwn': {
        // Knock a fifth off a fortress's walls, to see (and test) the damage stages.
        const fort = (action === 'batter' ? foe : team).fortress;
        if (fort?.alive) this.damage(fort, fort.maxHp * 0.2, 'cheat', null, { y: 150 });
        break;
      }
      case 'heroes':
        this.reinforce({ spawn: ['khalid', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard'], hero: 'khalid', msg: 'Khalid ibn al-Walid!', sub: 'The Mobile Guard rides in' });
        break;
      case 'ghul':
      case 'elephant':
        this.spawnGroup('enemy', [action === 'ghul' ? 'brute' : 'elephant'], false, this.mode === 'survival');
        break;
      default:
        if (action in this.cheats) this.cheats[action] = !!value;
        else return false;
    }
    this.emit({ type: 'cheat', action, value });
    return true;
  }

  spawnAt(types, x0, boss = false) {
    const group = this.spawnGroup('enemy', types, boss);
    group.forEach((u, i) => {
      u.x = u.px = x0 + (i % 8) * 18 + Math.floor(i / 8) * 9;
    });
    return group;
  }

  // An enemy column that comes up the road behind your army, between it and your walls.
  spawnRear(types) {
    const x0 = this.door('player') + 420;
    return types.map((type, i) => {
      const u = this.spawn('enemy', type, x0 + (i % 6) * 22 + Math.floor(i / 6) * 10);
      u.scripted = true;
      u.chargeT = 0.6;
      return u;
    });
  }

  // Spring the trap (Walaja): the columns that have been circling round fall on the enemy's rear.
  springTrap(teamId = 'player') {
    const st = this.objective;
    if (teamId !== 'player' || st?.kind !== 'trap' || st.phase !== 0 || this.time < (st.def.minAt ?? 30)) return false;
    st.spring(this);
    return true;
  }

  // A commander's speech: every soldier of the side fights harder for a while.
  rally(teamId, seconds = 8) {
    for (const u of this.units) if (u.team === teamId && !u.dead && u.def.combat) u.rallyT = Math.max(u.rallyT ?? 0, seconds);
    this.emit({ type: 'rally', team: teamId, t: seconds });
  }

  // Allies ride in from behind the player's citadel.
  reinforce(s) {
    let heroId = null;
    s.spawn.forEach((type, i) => {
      const u = this.spawn('player', type, s.spawnAt != null ? s.spawnAt - i * 26 : -30 - i * 26, { z: i === 0 ? 0.55 : undefined });
      u.ally = true;
      u.chargeT = 0.6;
      // Relief fights beside your line and joins your attack, but the final push is yours: only a
      // relief that routs the enemy outright (Khalid at the Sword Arrives) sweeps on by itself.
      if (UNITS[type].hero && !s.rout) u.leash = true;
      if (type === s.hero) heroId = u.id;
    });
    const enemy = this.teams.enemy;
    if (s.rout) {
      // The enemy line breaks: no more training, half damage, the tower falters.
      enemy.routed = true;
      enemy.mods.turret *= 0.4;
      for (const type of ALL_TRAINABLE) {
        enemy.queues[type].count = 0;
        enemy.queues[type].t = 0;
      }
      if (enemy.stance !== 'defend') this.setStance('enemy', 'defend');
    }
    if (s.panic) {
      enemy.fearT = 25;
      for (const u of this.units) if (u.team === 'enemy' && u.def.beast && !u.dead) { u.feared = true; this.panic(u); }
    }
    this.emit({ type: 'heroes', hero: s.hero, id: heroId, msg: s.msg, sub: s.sub, rout: !!s.rout, panic: !!s.panic, x: 60 });
  }

  panic(u, dur = null) {
    u.panicT = dur ?? (9 + this.rng.range(0, 4));
    u.atk = null;
    u.stun = Math.max(u.stun, 0.55);
    this.emit({ type: 'panic', id: u.id, x: u.x, team: u.team });
    if (u.def.beast) this.moraleShock(u.team, u.x, 280, 3.5);
  }

  addFirePatch(x, teamId, radius = 48, dur = 4.8) {
    const cx = clamp(x, 40, this.width - 40);
    if (this.weather === 'rain' || (this.feat?.mud && inMud(this, cx))) dur *= 0.5;
    for (const h of this.hazards) {
      if (h.kind === 'fire' && h.team === teamId && Math.abs(h.x - cx) < 28) {
        h.t = Math.max(h.t, dur);
        h.maxT = Math.max(h.maxT, dur);
        h.r = Math.max(h.r, radius);
        return h;
      }
    }
    if (this.hazards.length >= 12) this.hazards.shift();
    const h = { id: this.nextId++, kind: 'fire', team: teamId, x: cx, r: radius, t: dur, maxT: dur };
    this.hazards.push(h);
    this.emit({ type: 'firePatch', x: cx, r: radius, team: teamId });
    return h;
  }

  addStakes(x, teamId, facing = 1) {
    const cx = clamp(x, 60, this.width - 60);
    const ownStakes = this.hazards.filter((h) => h.kind === 'stakes' && h.team === teamId);
    if (ownStakes.length >= 4) {
      const oldest = ownStakes[0];
      const idx = this.hazards.indexOf(oldest);
      if (idx >= 0) this.hazards.splice(idx, 1);
    }
    const h = { id: this.nextId++, kind: 'stakes', team: teamId, x: cx, facing, r: 30, t: 30, maxT: 30, uses: 3, hitAt: {} };
    this.hazards.push(h);
    this.emit({ type: 'stakes', team: teamId, x: cx, facing });
    return h;
  }

  updateHazards(dt) {
    if (!this.hazards.length) return;
    const rainMult = this.weather === 'rain' ? 1.8 : 1;
    let write = 0;
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      if (h.kind === 'stakes') {
        h.t -= dt;
        if (h.t <= 0 || h.uses <= 0) continue;
        if (this.status === 'playing') {
          for (const e of this.units) {
            if (e.dead || e.sheltered || e.bound || e.team === h.team) continue;
            if (Math.abs(e.x - h.x) > h.r + e.def.hw * 0.4) continue;
            if (this.time - (h.hitAt[e.id] ?? -9) < 1.0) continue;
            h.hitAt[e.id] = this.time;
            if (e.def.charge || e.def.mount || e.def.beast) {
              e.chargeT = 0;
              e.chargeGrace = 0;
              this.damage(e, 75, 'spear', { x: h.x, team: h.team }, { knock: -e.facing * 170, stun: 1.2, heavy: true, noFlank: true });
              this.emit({ type: 'impale', x: h.x, z: e.z, team: h.team, stakes: true });
              h.uses -= 1;
            } else {
              this.damage(e, 16, 'spear', { x: h.x, team: h.team }, { stun: 0.25, noFlank: true });
              h.uses -= 0.5;
            }
            if (h.uses <= 0) break;
          }
        }
        if (h.uses > 0) this.hazards[write++] = h;
        continue;
      }
      const mudMult = this.feat?.mud && inMud(this, h.x) ? 1.8 : 1;
      h.t -= dt * Math.max(rainMult, mudMult);
      if (h.t <= 0) continue;
      if (this.status === 'playing' && h.kind === 'fire') {
        for (const e of this.units) {
          if (e.dead || e.sheltered || e.bound || e.team === h.team) continue;
          if (Math.abs(e.x - h.x) > h.r + e.def.hw * 0.5) continue;
          e.burnT = Math.max(e.burnT, 1.8);
          e.burnBy = h.team;
          this.damage(e, 10 * dt, 'fire', null, { silent: true, noFlank: true });
        }
      }
      this.hazards[write++] = h;
    }
    this.hazards.length = write;
  }

  // Where a team that holds the Waystation drops its gold: on its own side of the post, a short
  // carry from the centre vein. Dropping at the vein itself paid a miner about 7.6 gold a second,
  // against 3.1 at home: whoever won the first clash in the middle ran away with the battle.
  wayDrop(team) {
    const w = this.waystation;
    if (!w || w.owner !== team.id) return null;
    return w.x - team.dir * WAY_DROP;
  }

  updateWaystation(dt) {
    const w = this.waystation;
    if (!w) return;
    let p = 0;
    let e = 0;
    for (const u of this.units) {
      if (u.dead || u.sheltered || u.bound || !u.def.combat || Math.abs(u.x - w.x) > w.r) continue;
      if (u.team === 'player') p++;
      else e++;
    }
    if (p > 0 && e === 0) w.cap = clamp(w.cap + 0.25 * dt, -1, 1);
    else if (e > 0 && p === 0) w.cap = clamp(w.cap - 0.25 * dt, -1, 1);
    const prev = w.owner;
    if (w.cap >= 1) w.owner = 'player';
    else if (w.cap <= -1) w.owner = 'enemy';
    else if ((w.owner === 'player' && w.cap <= 0) || (w.owner === 'enemy' && w.cap >= 0)) w.owner = null;
    if (w.owner !== prev) {
      this.emit({ type: 'waystation', owner: w.owner, prev, x: w.x });
    }
    if (w.owner) {
      const team = this.teams[w.owner];
      const g = w.trickle * team.incomeMult * dt;
      team.gold += g;
      team.stats.mined += g;
      this.addResolve(w.owner, 0.5 * dt);
      w.bank += g;
      if (w.bank >= 25) {
        this.emit({ type: 'deposit', team: w.owner, x: w.x, amount: Math.round(w.bank), waystation: true });
        w.bank = 0;
      }
    }
  }

  waveGroup(n, fac = this.faction) {
    const pool = ['blade'];
    if (n >= 2) pool.push('archer');
    if (n >= 3) pool.push(fac === 'nubian' ? 'archer' : 'blade');
    if (n >= 4) pool.push('shield');
    if (n >= 5) pool.push(fac === 'byzantine' ? 'cataphract' : fac === 'khorasan' ? 'horsearcher' : 'lancer');
    if (n >= 6) pool.push(fac === 'ember' ? 'storm' : fac === 'persian' ? 'elephant' : fac === 'khorasan' ? 'horsearcher' : 'shield', 'archer');
    if (n >= 8 && (fac === 'persian' || fac === 'byzantine' || fac === 'ember' || fac === 'carthage')) pool.push('catapult');
    if (n >= 8 && fac === 'khorasan') pool.push('ballista');
    let budget = 260 + n * 200 + n * n * 14;
    const group = [];
    if (n % 5 === 0) {
      const heavy = fac === 'persian' ? 'elephant' : (fac === 'byzantine' || fac === 'carthage') ? 'cataphract' : fac === 'khorasan' ? 'ballista' : fac === 'nubian' ? 'shield' : 'brute';
      for (let i = 0; i < Math.floor(n / 5); i++) group.push(heavy);
    }
    if (n % 10 === 0) {
      const boss = fac === 'persian' ? 'bahman' : fac === 'byzantine' ? 'vahan' : fac === 'nubian' ? 'qalidurut' : fac === 'carthage' ? 'gregory' : fac === 'khorasan' ? 'mahoe' : 'warlord';
      group.push(boss);
    }
    const maxUnits = Math.min(44, 34 + Math.max(0, n - 10) * 2);
    while (budget > 100 && group.length < maxUnits) {
      const type = this.rng.pick(pool);
      group.push(type);
      budget -= UNITS[type].cost;
    }
    return group;
  }

  spawnGroup(teamId, types, boss = false, offscreen = false) {
    const team = this.teams[teamId];
    const made = [];
    types.forEach((type, i) => {
      const x = offscreen
        ? (team.dir < 0 ? this.width + 40 + i * 26 : -40 - i * 26)
        : this.door(teamId) - team.dir * (i * 16 + this.rng.range(0, 10));
      const u = this.spawn(teamId, type, x);
      u.scripted = true;
      made.push(u);
      if (type === 'warlord') this.ifritAt ??= this.time;
      if (type === 'warlord' || (boss && (type === 'brute' || UNITS[type].commander) && !this.bossId)) {
        this.bossId = u.id;
        this.emit({ type: 'boss', id: u.id, utype: type });
      } else if (UNITS[type].commander && teamId === 'enemy') {
        // A commander who is not the battle's boss still rides in to be seen (and heard).
        this.emit({ type: 'commanderArrives', id: u.id, utype: type });
      }
    });
    return made;
  }

  formation(team) {
    const line = team.stance === 'defend' ? this.defendLine(team) : team.stance === 'hold' ? team.holdX ?? this.defendLine(team) : team.marchX;
    const rows = {};
    for (const u of this.units) {
      if (u.team !== team.id || u.dead || !u.def.combat || u.def.hero || u.chain || team.controlled === u.id) continue;
      (rows[u.type] ??= []).push(u);
    }
    const wall = this.wallX(team);
    const fScale = team.formationMode === 'tight' ? 0.68 : team.formationMode === 'loose' ? 1.55 : 1;
    for (const [type, list] of Object.entries(rows)) {
      list.sort((a, b) => a.id - b.id);
      const off = team.rowOffsets?.[type] ?? ROW_OFFSET[type] ?? 0;
      const baseGap = (type === 'catapult' || type === 'ballista') ? 70 : UNITS[type]?.beast ? 64 : type === 'lancer' || UNITS[type]?.mount ? 34 : 15;
      const gap = baseGap * ((type === 'catapult' || type === 'ballista') ? Math.max(0.85, fScale) : fScale);
      list.forEach((u, i) => {
        const back = off + (i % 5) * gap + Math.floor(i / 5) * 21;
        let x = line - team.dir * back;
        // Rear rows that would end up behind the wall gather at its foot instead.
        if (wall != null && team.dir * (x - wall) < 0) x = wall + team.dir * ((i % 4) * 7 + Math.floor(i / 4) * 3);
        u.slotX = clamp(x, 30, this.width - 30);
      });
    }
  }

  // The gate under siege. While you Defend against a stronger force at the walls, recruits wait
  // inside (safe, unseen) instead of walking out one at a time into its arrows, and sally out
  // together. Attack or Hold sends them out at once. It works the same for both sides.
  gatehouse(team) {
    let waiting = 0;
    for (const u of this.units) if (u.recruit && u.team === team.id && !u.dead) waiting++;
    if (!waiting) return;
    const wall = this.wallX(team);
    let shut = false;
    if (wall != null && team.stance === 'defend' && waiting < GATHER.yard) {
      let mine = 0;
      let theirs = 0;
      let besiegers = 0;
      for (const u of this.units) {
        if (u.dead || u.bound || u.withdrawing || !u.def.combat) continue;
        const inside = u.recruit && u.team === team.id;
        if (!inside && (u.sheltered || Math.abs(u.x - wall) > (u.def.ranged ? GATHER.bowReach : GATHER.reach))) continue;
        const p = u.def.power * (u.hp / u.maxHp);
        if (u.team === team.id) mine += p;
        else {
          theirs += p;
          besiegers++;
        }
      }
      shut = besiegers >= 2 && mine < theirs * GATHER.match;
    }
    let out = 0;
    for (const u of this.units) {
      if (!u.recruit || u.team !== team.id || u.dead) continue;
      if (shut) {
        if (u.sheltered) continue;
        u.sheltered = true;
        u.moving = 0;
        u.target = null;
        u.x = this.door(team.id);
        if (!team.gathering) this.emit({ type: 'gather', team: team.id, x: u.x });
        team.gathering = true;
      } else {
        if (u.sheltered) out++;
        u.recruit = false;
        u.sheltered = false;
      }
    }
    if (!shut) {
      if (out >= 2) this.emit({ type: 'sortie', team: team.id, count: out, x: wall ?? this.door(team.id) });
      team.gathering = false;
    }
  }

  march(team, dt) {
    const army = this.units.filter((u) => u.team === team.id && !u.dead && u.def.combat && !u.def.hero && !u.order && !u.chain && team.controlled !== u.id);
    const foeFort = this.teams[team.foe].fortress;
    let limit;
    if (foeFort?.alive) limit = this.frontX(foeFort) - team.dir * 30;
    else if (team.dir > 0) limit = this.width - 200;
    else limit = this.teams.player.fortress ? this.frontX(this.teams.player.fortress) + 30 : 200;
    if (!army.length) return;
    // The line moves with the soldiers who are in it. Recruits still on the road from the gate are
    // not waited for, and archers loosing over the front rank do not halt it: only hand-to-hand
    // fighting does. (It used to stop for both, and stand under the enemy tower's arrows with the
    // Swordsmen a few paces short of anyone to strike.)
    let ranks = 0;
    let lagging = 0;
    let engaged = 0;
    let foot = 0;
    let footEngaged = 0;
    for (const u of army) {
      const behind = team.dir * (u.slotX - u.x);
      if (u.target == null && behind > ON_THE_ROAD) continue;
      ranks++;
      if (!u.def.ranged) foot++;
      if (u.target != null) {
        engaged++;
        if (!u.def.ranged) footEngaged++;
      } else if (behind > 90) lagging++;
    }
    if (ranks < Math.max(Math.min(3, army.length), army.length * 0.4)) return; // wait for company
    if (lagging <= ranks * 0.3 && (foot ? footEngaged <= foot * 0.45 : engaged <= ranks * 0.45)) {
      team.marchX += team.dir * 58 * dt;
    }
    team.marchX = team.dir > 0 ? Math.min(team.marchX, limit) : Math.max(team.marchX, limit);
  }

  clampX(u, prevX = u.px) {
    const team = this.teams[u.team];
    const foe = this.teams[team.foe].fortress;
    let lo = 15;
    let hi = this.width - 15;
    if (this.mode === 'survival' && u.team === 'enemy') hi = this.width + 400;
    if (foe?.alive) {
      const front = this.frontX(foe);
      if (team.dir > 0) hi = Math.min(hi, front - 4);
      else lo = Math.max(lo, front + 4);
    }
    u.x = clamp(u.x, lo, hi);
    if (this.feat?.trenches) {
      const hit = blockingTrench(this, u, prevX ?? u.x, u.x);
      if (hit) {
        u.x = hit.stopX;
        if (u.def?.charge && u.chargeT >= this.chargeReadyOf(u) && !u.dead) {
          u.chargeT = 0;
          u.chargeGrace = 0;
          this.damage(u, 28, 'spear', { x: hit.trench.x, team: hit.trench.team }, { knock: -u.facing * 95, stun: 0.45, noFlank: true });
          this.emit({ type: 'impale', x: hit.trench.x, z: u.z, team: hit.trench.team, trench: true });
        }
      }
    }
  }

  // Physical frontline: braced spearmen intercept charging cavalry before they phase past to
  // archers, opposing melee formations push with real mass, and engaged ranks fan out slightly.
  resolveFrontline(dt) {
    const active = [];
    for (const u of this.units) {
      if (u.dead || u.sheltered || u.bound || u.withdrawing || !u.def.combat || u.def.objective) continue;
      active.push(u);
    }
    if (active.length < 2) return;

    // 1. Solid braced spearman interception against charging cavalry.
    for (const u of active) {
      if (!u.def.charge || u.chargeT < this.chargeReadyOf(u) || u.stun > 0 || u.atk || (u.dodgeT ?? 0) > 0) continue;
      const lo = Math.min(u.px, u.x);
      const hi = Math.max(u.px, u.x);
      let wall = null;
      let bestD = Infinity;
      for (const s of active) {
        if (s.team === u.team || s.type !== 'shield' || !s.braced || s.stun > 0) continue;
        // Must be facing the charging rider's approach.
        const approach = sign(u.px - s.x) || -u.facing;
        if (approach !== s.facing) continue;
        const mode = this.teams[s.team].formationMode;
        const reach = mode === 'tight' ? 28 : mode === 'loose' ? 14 : 22;
        if (s.x < lo - reach || s.x > hi + reach) continue;
        const d = Math.abs(s.x - u.px);
        if (d < bestD) {
          bestD = d;
          wall = s;
        }
      }
      if (wall) {
        u.x = wall.x + wall.facing * (wall.def.hw + u.def.hw * 0.65);
        this.clampX(u);
        u.chargeT = 0;
        u.chargeGrace = 0;
        const dmg = u.def.atk.dmg * this.dmgMult(u);
        this.damage(u, 60 * this.teams[wall.team].mods.impale, 'spear', wall, { knock: -u.facing * 160, stun: 1.4, noFlank: true });
        this.damage(wall, dmg * 0.6, 'slash', u, { noFlank: true });
        this.emit({ type: 'impale', x: wall.x, z: wall.z, team: wall.team });
      }
    }

    // 2. O(N log N) X-sorted sweep for mass-weighted opposing push and gentle engaged rank spacing.
    active.sort((a, b) => a.x - b.x);
    for (let i = 0; i < active.length; i++) {
      const a = active[i];
      if (a.dead) continue;
      for (let j = i + 1; j < active.length; j++) {
        const b = active[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        if (dx > 46) break;
        if ((a.dodgeT ?? 0) > 0 || (b.dodgeT ?? 0) > 0) continue;
        if (a.team !== b.team) {
          const aWall = a.braced && a.facing > 0;
          const bWall = b.braced && b.facing < 0;
          // Riders on their way round the line are not in it: only braced spears bar their road.
          if ((a.order?.flank && !bWall) || (b.order?.flank && !aWall)) continue;
          if (!aWall && !bWall && (a.def.ranged || b.def.ranged)) continue;
          let pad = (aWall || bWall) ? 0.9 : 0.68;
          if (aWall) {
            const m = this.teams[a.team].formationMode;
            if (m === 'loose') pad *= 0.5;
            else if (m === 'tight') pad *= 1.1;
          }
          if (bWall) {
            const m = this.teams[b.team].formationMode;
            if (m === 'loose') pad *= 0.5;
            else if (m === 'tight') pad *= 1.1;
          }
          const minSep = (a.def.hw + b.def.hw) * pad;
          if (dx >= minSep) continue;
          const overlap = minSep - dx;
          const ma = this.massOf(a);
          const mb = this.massOf(b);
          const push = Math.min(overlap, 115 * dt);
          const aShare = a.chain ? 0 : mb / (ma + mb);
          const bShare = b.chain ? 0 : ma / (ma + mb);
          if (aShare > 0) {
            a.x -= push * aShare;
            const wa = this.wallX(this.teams[a.team]);
            if (wa != null && this.teams[a.team].dir * (a.px - wa) >= -2 && this.teams[a.team].dir * (a.x - wa) < -2) a.x = wa;
            this.clampX(a);
          }
          if (bShare > 0) {
            b.x += push * bShare;
            const wb = this.wallX(this.teams[b.team]);
            if (wb != null && this.teams[b.team].dir * (b.px - wb) >= -2 && this.teams[b.team].dir * (b.x - wb) < -2) b.x = wb;
            this.clampX(b);
          }
        } else if (a.target != null && b.target != null && !a.def.ranged && !b.def.ranged && !a.chain && !b.chain && dx < 10) {
          const push = Math.min((10 - dx) * 0.5, 22 * dt);
          a.x -= push;
          b.x += push;
          this.clampX(a);
          this.clampX(b);
        }
      }
    }
  }

  // arrive > 0 eases the unit into the spot (speed capped at gap * arrive), so a unit
  // tracking a slot that drifts forward glides at the slot's pace instead of sprinting,
  // stopping and sprinting again every few ticks.
  moveToward(u, x, dt, mult = 1, arrive = 0) {
    const dx = x - u.x;
    const dir = sign(dx);
    let sp = this.speedOf(u, dir) * mult;
    if (arrive > 0) sp = Math.min(sp, Math.max(12, Math.abs(dx) * arrive));
    const stepLen = Math.min(Math.abs(dx), sp * dt);
    if (stepLen <= 0.01) {
      u.moving = 0;
      return true;
    }
    const before = u.x;
    u.x += dir * stepLen;
    u.facing = dir;
    this.clampX(u, before);
    u.moving = Math.abs(u.x - before) / dt;
    return Math.abs(x - u.x) < 2;
  }

  // ---------------------------------------------------------------- unit behaviour

  updateUnit(u, dt) {
    u.px = u.x;
    const team = this.teams[u.team];
    if (u.cd > 0) u.cd -= dt;
    if (u.abilityCd > 0) u.abilityCd -= dt;
    if (u.buffT > 0) u.buffT -= dt;
    if (u.gallopT > 0) u.gallopT -= dt;
    if (u.chargeGrace > 0) u.chargeGrace -= dt;
    if (u.rallyT > 0) u.rallyT -= dt;
    if (u.encircledT > 0) u.encircledT -= dt;
    if (u.revealT > 0) u.revealT -= dt;
    if ((u.atkBuf ?? 0) > 0) u.atkBuf -= dt;
    if ((u.dodgeCd ?? 0) > 0) u.dodgeCd -= dt;
    if ((u.parryT ?? 0) > 0) u.parryT -= dt;
    if ((u.parryCd ?? 0) > 0) u.parryCd -= dt;
    if ((u.riposteT ?? 0) > 0) u.riposteT -= dt;
    if ((u.hasteT ?? 0) > 0) u.hasteT -= dt;
    if ((u.siegeMasterT ?? 0) > 0) u.siegeMasterT -= dt;
    if ((u.bannerAuraT ?? 0) > 0) u.bannerAuraT -= dt;
    if ((u.standardAuraT ?? 0) > 0) u.standardAuraT -= dt;
    if ((u.testudoT ?? 0) > 0) u.testudoT -= dt;
    if ((u.parthianT ?? 0) > 0) u.parthianT -= dt;
    if (this.status === 'playing' && (u.def.hero || u.def.commander) && !u.withdrawing) this.stepCommanderPowers(u, dt);
    // Standard-Bearer & Veteran Banner-Guard passive aura (attack speed, morale immunity, out-of-combat bandaging).
    if (this.status === 'playing' && (u.def.bannerAura || u.veteran?.trait === 'guard') && !u.sheltered && u.stun <= 0) {
      u.bannerPulseT = (u.bannerPulseT ?? 0) - dt;
      if (u.bannerPulseT <= 0) {
        u.bannerPulseT = 0.25;
        const R = u.def.bannerAura ?? 130;
        for (const a of this.units) {
          if (a.dead || a.sheltered || a.team !== u.team || !a.def.combat) continue;
          if (Math.abs(a.x - u.x) > R) continue;
          a.standardAuraT = Math.max(a.standardAuraT ?? 0, 0.45);
          a.shakenT = 0;
          if (u.def.bannerAura && a.id !== u.id && this.time - a.lastHit > 3.0 && a.hp < a.maxHp) {
            a.hp = Math.min(a.maxHp, a.hp + 1.5);
          }
        }
      }
    }
    // Fall back and mend: near his own gate, with no enemy about, a hurt soldier is bandaged.
    u.mending = team.quiet && this.status === 'playing' && u.hp < u.maxHp && u.def.combat && this.time - u.lastHit > MEND.after
      && !u.def.immortal && !u.def.commander && !u.def.objective && !u.chain && u.def.armor !== 'engine' && u.def.armor !== 'siege'
      && Math.abs(u.x - this.door(team.id)) < MEND.reach;
    if (u.mending) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * MEND.rate * dt);
    // Sapper field repair: mends damaged friendly siege engines, rams, wagons, or citadel wall out of combat.
    if (this.status === 'playing' && u.type === 'sapper' && !u.sheltered && !u.atk && u.stun <= 0 && this.time - u.lastHit > 1.8) {
      u.repairT = (u.repairT ?? 0) - dt;
      if (u.repairT <= 0) {
        u.repairT = 0.5;
        let fix = null;
        for (const a of this.units) {
          if (a.dead || a.team !== u.team || a.hp >= a.maxHp) continue;
          if (a.type !== 'catapult' && a.type !== 'ballista' && a.type !== 'ram' && a.type !== 'wagon') continue;
          if (Math.abs(a.x - u.x) <= 85) { fix = a; break; }
        }
        if (fix) {
          fix.hp = Math.min(fix.maxHp, fix.hp + 8);
          this.emit({ type: 'repair', id: u.id, target: fix.id, x: fix.x, team: u.team });
        } else {
          const fort = team.fortress;
          if (fort?.alive && fort.hp < fort.maxHp && Math.abs(this.frontX(fort) - u.x) <= 95) {
            fort.hp = Math.min(fort.maxHp, fort.hp + 14);
            fort.stage = Math.min(fort.stage, Math.floor((1 - fort.hp / fort.maxHp) * 5 + 1e-6));
            this.emit({ type: 'repair', id: u.id, target: fort.id, x: this.frontX(fort), team: u.team });
          }
        }
      }
    }
    if ((u.shakenT ?? 0) > 0) {
      if ((u.rallyT ?? 0) > 0 || this.units.some((h) => h.team === u.team && !h.dead && (h.def.hero || h.def.commander) && Math.abs(h.x - u.x) <= 220)) {
        u.shakenT = 0;
      } else {
        u.shakenT = Math.max(0, u.shakenT - dt);
      }
    }
    if (team.controlled === u.id && team.input.attack) u.atkBuf = 0.15;
    if ((u.dodgeT ?? 0) > 0) {
      u.dodgeT = Math.max(0, u.dodgeT - dt);
      u.x += (u.dodgeDir || -u.facing) * 310 * dt;
      this.clampX(u);
      u.moving = 310;
      return;
    }
    u.braceT = clamp(u.braceT + (u.braced ? dt : -dt) * 5, 0, 1);
    if (u.burnT > 0) {
      const extinguish = this.weather === 'rain' || (this.feat?.mud && inMud(this, u.x)) ? 2 : 1;
      u.burnT -= dt * extinguish;
      this.damage(u, 8 * dt, 'fire', null, { silent: true, noFlank: true });
      if (u.dead) return;
    }
    if (u.kb) {
      u.x += u.kb * dt;
      u.kb *= Math.exp(-6 * dt);
      if (Math.abs(u.kb) < 5) u.kb = 0;
      this.clampX(u);
    }
    if (u.stun > 0) {
      u.stun -= dt;
      u.atk = null;
      u.moving = 0;
      return;
    }
    if (u.withdrawing) {
      // Ride back through the gate and leave the battle.
      u.atk = null;
      this.moveToward(u, this.door(u.team) + team.dir * -40, dt, 1.1);
      if (Math.abs(u.x - (this.door(u.team) - team.dir * 40)) < 12 || u.x > this.width + 60 || u.x < -60) {
        u.dead = true;
        u.hp = 0;
        this.releaseMine(u);
      }
      return;
    }
    if (u.def.beast && team.fearT > 0 && !u.feared) {
      u.feared = true;
      this.panic(u);
    }
    if (u.panicT > 0) {
      // A panicked elephant turns and stampedes back towards its own lines, trampling allies!
      u.panicT -= dt;
      u.atk = null;
      u.target = null;
      this.moveToward(u, this.door(u.team), dt, 1.25);
      if (u.def.beast && this.status === 'playing') {
        u.trampleAt ??= {};
        for (const f of this.units) {
          if (f.id === u.id || f.team !== u.team || f.dead || f.sheltered || f.bound || f.def.beast || f.def.immortal) continue;
          if (Math.abs(f.x - u.x) >= u.def.hw + f.def.hw * 0.5) continue;
          if (this.time - (u.trampleAt[f.id] ?? -9) < 0.75) continue;
          u.trampleAt[f.id] = this.time;
          this.damage(f, 34, 'crush', u, { knock: u.facing * 150, stun: 0.45, heavy: true, noFlank: true });
          this.emit({ type: 'trample', id: u.id, target: f.id, x: f.x, z: f.z, team: u.team });
        }
      }
      return;
    }
    if (u.def.beast) {
      if ((u.panicImmunity ?? 0) > 0) u.panicImmunity = Math.max(0, u.panicImmunity - dt);
      else if ((u.panicMeter ?? 0) > 0 && u.burnT <= 0) u.panicMeter = Math.max(0, u.panicMeter - 6 * dt);
    }
    if (u.def.howdah && this.status === 'playing') this.howdah(u, dt);
    if (u.atk) {
      this.progressAttack(u, dt);
      return;
    }
    if (u.sheltered && team.minerMode === 'shelter') return;

    if (this.status !== 'playing') {
      u.moving = 0;
      const won = (this.status === 'victory') === (u.team === 'player');
      u.state = won ? 'cheer' : 'idle';
      return;
    }

    if (u.def.objective) {
      stepObjectiveUnit(this, u, dt);
      return;
    }
    if (team.controlled === u.id) {
      this.updateControlled(u, team, dt);
      return;
    }
    if (u.def.hero) {
      if (u.order?.kind === 'sweep' && this.followOrder(u, team, dt)) return;
      this.updateHero(u, team, dt);
      return;
    }
    if (u.type === 'miner') {
      this.updateMiner(u, team, dt);
      return;
    }
    this.updateSoldier(u, team, dt);
  }

  // Archers in an elephant's tower shoot at whatever is in front of the beast.
  howdah(u, dt) {
    const h = u.def.howdah;
    u.howdahCd = (u.howdahCd ?? this.rng.range(0.5, 1.5)) - dt;
    if (u.howdahCd > 0) return;
    let best = null;
    let bd = h.range;
    for (const e of this.units) {
      if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
      if (this.feat && !canSee(this, u, e)) continue;
      const dx = (e.x - u.x) * u.facing;
      if (dx < -20 || dx > bd) continue;
      bd = dx;
      best = e;
    }
    if (!best) {
      u.howdahCd = 0.4;
      return;
    }
    u.howdahCd = h.cd * this.rng.range(0.9, 1.15);
    this.fireArrow(u, best, null, this.teams[u.team].routed ? 0.5 : 1, { sy: 104, dmg: h.dmg, sx: -4 });
  }

  // Heroes and their riders ignore the stance: they sweep through the nearest enemies
  // and then ride at the walls.
  updateHero(u, team, dt) {
    const def = u.def;
    u.retarget -= dt;
    // A leashed commander fights near the army's line unless it is attacking.
    const anchor = u.leash && team.stance !== 'attack' ? (team.stance === 'hold' && team.holdX != null ? team.holdX : this.door(u.team) + team.dir * 140) : null;
    let target = u.target != null ? this.lookup(u.target) : null;
    if (target && target.isFort && !target.alive) target = null;
    if (target && target.isTrench && !target.intact) target = null;
    if (target && anchor != null && (target.isFort || target.isTrench || Math.abs(target.x - anchor) > 340)) target = null;
    if (!target || u.retarget <= 0) {
      u.retarget = 0.2 + this.rng.range(0, 0.1);
      let best = null;
      let bd = Infinity;
      for (const e of this.units) {
        if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
        if (this.feat && !canSee(this, u, e)) continue;
        if (anchor != null && Math.abs(e.x - anchor) > 340) continue;
        const d = Math.abs(e.x - u.x) + (team.dir * (e.x - u.x) < -40 ? 500 : 0) + (e.type === 'miner' ? 120 : 0);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      const fort = this.teams[team.foe].fortress;
      if (anchor == null && fort?.alive && (!best || this.distTo(u, fort) < Math.abs(best.x - u.x) - 200)) best = fort;
      if (best && this.feat?.trenches) {
        const bx = best.isFort ? this.frontX(best) : best.x;
        const block = trenchAhead(this, u.team, u.x, bx);
        if (block) best = block;
      }
      target = best;
      u.target = best ? best.id : null;
    }
    if (!target) {
      if (anchor != null && Math.abs(u.x - anchor) > 20) {
        u.state = 'walk';
        this.moveToward(u, anchor, dt);
      } else u.moving = 0;
      return;
    }
    const tx = target.isFort ? this.frontX(target) : target.x;
    if (this.distTo(u, target) <= def.atk.range) {
      u.moving = 0;
      if (Math.abs(tx - u.x) > 1) u.facing = sign(tx - u.x);
      if (u.cd <= 0) this.startAttack(u, target);
      return;
    }
    this.moveToward(u, tx, dt);
    if (def.charge) u.chargeT = u.moving > def.speed * 0.7 ? u.chargeT + dt : 0;
  }

  // Signature battlefield auras & active tactics for named heroes and enemy commanders.
  stepCommanderPowers(u, dt) {
    // Passive battlefield auras (refreshed gently every ~0.25s).
    u.auraT = (u.auraT ?? 0) - dt;
    if (u.auraT <= 0) {
      u.auraT = 0.25;
      for (const a of this.units) {
        if (a.dead || a.sheltered || a.team !== u.team || a.id === u.id) continue;
        const d = Math.abs(a.x - u.x);
        if ((u.type === 'khalid' || u.type === 'ahnaf') && d <= 240 && a.def.combat) {
          a.hasteT = Math.max(a.hasteT ?? 0, 0.45);
          if (u.type === 'ahnaf') a.shakenT = 0;
        }
        else if (u.type === 'amr' && d <= 280 && (a.type === 'catapult' || a.type === 'ballista' || a.type === 'ram' || a.type === 'wagon')) a.siegeMasterT = Math.max(a.siegeMasterT ?? 0, 0.45);
        else if (u.def.hero && d <= 230 && a.def.combat) a.bannerAuraT = Math.max(a.bannerAuraT ?? 0, 0.45);
      }
    }
    if (u.stun > 0 || u.atk || u.panicT > 0) return;
    u.powerCd = (u.powerCd ?? 6) - dt;
    if (u.powerCd > 0) return;

    if (u.type === 'khalid') {
      // Breakthrough Charge: surges through the enemy front rank with shock knockback.
      const foes = this.enemiesNear(u, 220, false);
      if (!foes.length) { u.powerCd = 1.5; return; }
      const dir = sign(foes[0].x - u.x) || u.facing;
      u.facing = dir;
      const from = u.x;
      u.x += dir * 92;
      this.clampX(u);
      let hits = 0;
      for (const e of this.units) {
        if (hits >= 3 || e.dead || e.sheltered || e.bound || e.team === u.team) continue;
        const lo = Math.min(from, u.x) - 24;
        const hi = Math.max(from, u.x) + 32;
        if (e.x >= lo && e.x <= hi) {
          this.damage(e, 90, 'slash', u, { knock: dir * 185, stun: 0.5, heavy: true });
          hits++;
        }
      }
      u.powerCd = 10;
      this.emit({ type: 'commanderPower', id: u.id, hero: 'khalid', power: 'breakthrough', label: 'Breakthrough Charge!', from, x: u.x, z: u.z, team: u.team });
      return;
    }

    if (u.type === 'qaqa') {
      // Banner of Waves: war-horn burst spiking enemy War Elephant panic and rallying allies.
      const beasts = this.units.filter((e) => e.team !== u.team && !e.dead && e.def.beast && Math.abs(e.x - u.x) <= 360);
      const allies = this.units.filter((a) => a.team === u.team && !a.dead && a.def.combat && Math.abs(a.x - u.x) <= 320);
      if (!beasts.length && allies.length < 3) { u.powerCd = 2; return; }
      for (const b of beasts) {
        if ((b.panicT ?? 0) <= 0 && (b.panicImmunity ?? 0) <= 0) {
          b.panicMeter = Math.min(100, (b.panicMeter ?? 0) + (b.def.commander ? 22 : 48));
          if (b.panicMeter >= 100) {
            b.panicMeter = 0;
            b.panicImmunity = 5;
            this.panic(b, 6.5);
            this.emit({ type: 'elephantPanic', id: b.id, x: b.x, team: b.team });
          }
        }
      }
      for (const a of allies) a.buffT = Math.max(a.buffT, 4.5);
      u.powerCd = 9.5;
      this.emit({ type: 'commanderPower', id: u.id, hero: 'qaqa', power: 'waves', label: 'Banner of Waves!', x: u.x, z: u.z, team: u.team });
      return;
    }

    if (u.type === 'khawlah') {
      // Veiled Dash: pierces straight through front ranks to strike enemy archers or siege.
      let prey = null;
      let bd = 340;
      for (const e of this.units) {
        if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
        if (e.type !== 'archer' && e.type !== 'horsearcher' && e.type !== 'storm' && e.type !== 'catapult' && e.type !== 'ballista' && e.type !== 'banner') continue;
        if (this.feat && !canSee(this, u, e)) continue;
        const d = Math.abs(e.x - u.x);
        if (d < bd) { bd = d; prey = e; }
      }
      if (!prey) { u.powerCd = 2; return; }
      const from = u.x;
      u.facing = sign(prey.x - u.x) || u.facing;
      u.x = prey.x - u.facing * 20;
      this.clampX(u);
      this.damage(prey, 115, 'slash', u, { knock: u.facing * 130, stun: 0.45, heavy: true });
      u.powerCd = 8.5;
      this.emit({ type: 'commanderPower', id: u.id, hero: 'khawlah', power: 'veiledDash', label: 'Veiled Dash!', from, x: u.x, z: u.z, team: u.team });
      return;
    }

    if (u.type === 'bahman') {
      // Elephant Drive: steadies nearby Persian War Elephants and spurs them forward.
      const beasts = this.units.filter((a) => a.team === u.team && !a.dead && a.def.beast && a.id !== u.id && Math.abs(a.x - u.x) <= 360);
      if (!beasts.length) { u.powerCd = 2.5; return; }
      for (const b of beasts) {
        b.panicMeter = Math.max(0, (b.panicMeter ?? 0) - 55);
        b.panicT = 0;
        b.buffT = Math.max(b.buffT, 5);
      }
      u.powerCd = 11;
      this.emit({ type: 'commanderPower', id: u.id, hero: 'bahman', power: 'elephantDrive', label: 'Elephant Drive!', x: u.x, z: u.z, team: u.team });
      return;
    }

    if (u.type === 'vahan' || u.type === 'theodore' || u.type === 'george' || u.type === 'gregory') {
      // Roman / Exarchate Testudo: locks nearby infantry shields against arrows while advancing.
      const foot = this.units.filter((a) => a.team === u.team && !a.dead && (a.type === 'shield' || a.type === 'blade') && Math.abs(a.x - u.x) <= 270);
      if (foot.length < 2) { u.powerCd = 2.5; return; }
      for (const a of foot) {
        a.testudoT = Math.max(a.testudoT ?? 0, 4.2);
        a.shakenT = 0;
      }
      u.powerCd = 12;
      this.emit({ type: 'commanderPower', id: u.id, hero: u.type, power: 'testudo', label: u.type === 'gregory' ? 'Exarchate Wall!' : 'Testudo!', x: u.x, z: u.z, team: u.team });
      return;
    }

    if (u.type === 'qalidurut' || u.type === 'mahoe') {
      // Synchronized ranged volley (Pupil-Smiter Volley for Qalidurut, Steppe Volley for Mahoe).
      const archers = this.units.filter((a) => a.team === u.team && !a.dead && (a.type === 'archer' || a.type === 'horsearcher') && Math.abs(a.x - u.x) <= 380).slice(0, 5);
      const foes = this.units.filter((e) => e.team !== u.team && !e.dead && !e.sheltered && !e.bound && Math.abs(e.x - u.x) <= 580);
      if (archers.length < 2 || !foes.length) { u.powerCd = 2.5; return; }
      for (const a of archers) {
        const tgt = foes[Math.floor(this.rng.next() * foes.length)];
        this.fireArrow(a, tgt, null, this.dmgMult(a) * 0.85);
      }
      u.powerCd = 10;
      this.emit({ type: 'commanderPower', id: u.id, hero: u.type, power: 'volleyOrder', label: u.type === 'mahoe' ? 'Steppe Volley!' : 'Pupil-Smiter Volley!', x: u.x, z: u.z, team: u.team });
      return;
    }

    if (u.def.commander || u.def.hero) {
      // Imperial Banner / Commander Rally: steadies & inspires nearby troops.
      const allies = this.units.filter((a) => a.team === u.team && !a.dead && a.def.combat && a.id !== u.id && Math.abs(a.x - u.x) <= 260).slice(0, 6);
      if (allies.length < 2) { u.powerCd = 3; return; }
      for (const a of allies) {
        a.buffT = Math.max(a.buffT, 4.5);
        a.shakenT = 0;
      }
      u.powerCd = 11.5;
      this.emit({ type: 'commanderPower', id: u.id, hero: u.type, power: 'banner', label: u.def.hero ? 'Rally!' : 'Imperial Banner!', x: u.x, z: u.z, team: u.team });
    }
  }

  progressAttack(u, dt) {
    const a = u.atk;
    const rate = (u.buffT > 0 ? 1.15 : 1) * ((u.hasteT ?? 0) > 0 ? 1.15 : 1) * ((u.standardAuraT ?? 0) > 0 ? 1.12 : 1);
    a.t += dt * rate;
    const windup = a.windup ?? u.def.atk.windup;
    if (!a.fired && a.t >= windup) {
      a.fired = true;
      this.resolveAttack(u, a);
    }
    if (a.t >= (a.dur ?? u.def.atk.dur)) u.atk = null;
  }

  startAttack(u, target, extra = {}) {
    u.atk = {
      t: 0, target: target ? target.id : null, fort: target?.isFort ? target : null,
      trench: target?.isTrench ? target : null, variant: u.swingN++ % 2, fired: false, ...extra,
    };
    u.cd = (extra.cd ?? u.def.atk.cd) * ((u.shakenT ?? 0) > 0 ? 1.15 : 1) * this.rng.range(0.96, 1.08);
    const tx = target ? (target.isFort ? this.frontX(target) : target.x) : extra.aimX;
    if (tx != null && Math.abs(tx - u.x) > 1) u.facing = sign(tx - u.x);
    u.moving = 0;
    this.emit({ type: 'swing', id: u.id, utype: u.type, team: u.team, x: u.x, kind: extra.kind ?? 'attack' });
  }

  resolveTarget(u, a) {
    if (a.fort) return a.fort.alive ? a.fort : null;
    if (a.trench) return a.trench.intact ? a.trench : null;
    if (a.target == null) return null;
    const t = this.unitMap.get(a.target);
    return t && !t.dead && !t.sheltered ? t : null;
  }

  distTo(u, t) {
    if (t.isFort) return Math.max(0, sign(u.x - t.x) * (u.x - t.x) - FORT.front);
    if (t.isTrench) return Math.max(0, Math.abs(t.x - u.x) - t.hw);
    return Math.abs(t.x - u.x);
  }

  resolveAttack(u, a) {
    const def = u.def;
    const mult = this.dmgMult(u);
    const kind = a.kind ?? 'attack';

    if (kind === 'whirl') {
      for (const e of this.enemiesNear(u, 58)) this.damage(e, def.atk.dmg * 1.7 * mult, 'slash', u, { knock: sign(e.x - u.x) * 120 });
      return;
    }
    if (kind === 'tempest') {
      const fire = this.fiery(u);
      this.storms.push({ team: u.team, x: a.aimX, t: 0, strikes: [0.15, 0.55, 0.95], idx: 0, src: u.id, dmg: 60 * mult, fire });
      this.emit({ type: 'tempest', team: u.team, x: a.aimX, fire });
      return;
    }
    if (kind === 'warcry') {
      for (const ally of this.units) {
        if (ally.team === u.team && !ally.dead && Math.abs(ally.x - u.x) < 400) ally.buffT = 8;
      }
      this.emit({ type: 'warcry', team: u.team, x: u.x, id: u.id });
      return;
    }
    if (kind === 'volley') {
      for (let i = -2; i <= 2; i++) this.fireArrow(u, null, a.aimX + i * 34, mult * 0.9);
      return;
    }
    if (kind === 'stakes') {
      this.addStakes(u.x + u.facing * 24, u.team, u.facing);
      return;
    }
    if (kind === 'bannerRally') {
      for (const ally of this.units) {
        if (ally.team !== u.team || ally.dead || ally.sheltered || !ally.def.combat) continue;
        if (Math.abs(ally.x - u.x) > 220) continue;
        ally.buffT = Math.max(ally.buffT, 5);
        ally.shakenT = 0;
        ally.hp = Math.min(ally.maxHp, ally.hp + 25);
      }
      this.emit({ type: 'bannerWave', id: u.id, team: u.team, x: u.x, z: u.z });
      return;
    }
    if (kind === 'parthian') {
      const team = this.teams[u.team];
      const wall = this.wallX(team);
      const from = u.x;
      const target0 = a.target != null ? this.lookup(a.target) : null;
      const aimX = target0 ? (target0.isFort ? this.frontX(target0) : target0.x) : (a.aimX ?? u.x + u.facing * 220);
      const threatDir = sign(aimX - u.x) || u.facing;
      let dest = u.x - threatDir * 85;
      if (wall != null && team.dir * (dest - wall) < 0) dest = wall + team.dir * 6;
      u.x = dest;
      this.clampX(u);
      u.facing = threatDir;
      u.parthianT = 0.65;
      for (let i = -1; i <= 1; i++) {
        this.fireArrow(u, null, aimX + i * 24, mult * 0.78);
      }
      this.emit({ type: 'parthian', id: u.id, team: u.team, from, x: u.x, z: u.z });
      return;
    }
    if (kind === 'lunge') {
      const prey = a.target != null ? this.lookup(a.target) : null;
      if (prey && !prey.isFort && !prey.dead) {
        // Leap in and strike.
        const from = u.x;
        u.x = prey.x - u.facing * (prey.def.hw + 12);
        this.clampX(u);
        this.damage(prey, def.atk.dmg * mult * 3 * (this.isChampion(prey) ? def.duel ?? 1 : 1), 'slash', u, { knock: u.facing * 140, stun: 0.6, heavy: true });
        this.emit({ type: 'lunge', id: u.id, team: u.team, from, x: u.x, z: u.z });
      }
      return;
    }
    if (kind === 'dig') {
      const mine = this.mines[u.digMine];
      if (mine && mine.gold > 0) {
        const team = this.teams[u.team];
        const amount = Math.min(mine.gold, (mine.rich ? 7 : 5) * team.mods.carry);
        mine.gold -= amount;
        u.carry += amount;
        this.emit({ type: 'dig', team: u.team, x: mine.x, id: u.id, rich: mine.rich });
      }
      return;
    }

    let target = this.resolveTarget(u, a);
    const reach = def.atk.range * 1.45 + (target?.isFort ? 10 : 0);

    if (def.atk.projectile === 'arrow') {
      const aOpts = a.ap ? { ap: true, dmg: def.atk.dmg * 1.5 } : {};
      if (a.aimX != null) this.fireArrow(u, null, a.aimX, mult, aOpts);
      else if (target) this.fireArrow(u, target, null, mult, aOpts);
      u.riposteT = 0;
      return;
    }
    if (def.atk.projectile === 'boulder') {
      if (a.aimX != null || target) this.fireBoulder(u, target, a.aimX, mult, !!a.heavy);
      return;
    }
    if (def.atk.projectile === 'bolt') {
      if (a.aimX != null || target) this.fireBolt(u, target, a.aimX, mult, !!a.skewer);
      return;
    }
    if (def.atk.chain) {
      if (!target && a.aimX != null) target = this.nearestEnemy(u, a.aimX, 120);
      if (target) this.lightning(u, target, mult);
      else this.emit({ type: 'lightning', team: u.team, pts: [[u.x + u.facing * 16, 64], [a.aimX ?? u.x + u.facing * 200, 0]], fizzle: true, fire: this.fiery(u) });
      return;
    }

    // Melee.
    if (def.atk.cleave) {
      let hit = 0;
      // A charged (heavy) strike from a cleaving giant (an elephant, a Ghul) hits harder, throws
      // further and breaks a braced shield wall, as a heavy strike does for anyone else.
      const heavyStrike = kind === 'heavyStrike';
      const cm = heavyStrike ? 1.55 : 1;
      for (const e of this.enemiesNear(u, def.atk.range + 14, true)) {
        if (heavyStrike && e.braced) {
          e.braced = false;
          e.braceT = 0;
        }
        this.damage(e, def.atk.dmg * mult * cm, def.atk.type, u, { knock: u.facing * (def.atk.knock ?? 0) * (heavyStrike ? 1.4 : 1), stun: heavyStrike ? 0.45 : 0.35, heavy: true, pierceBrace: heavyStrike });
        hit++;
      }
      if (heavyStrike && hit) this.emit({ type: 'heavyStrike', id: u.id, x: u.x + u.facing * def.atk.range * 0.8, z: u.z, team: u.team });
      const fort = this.teams[this.teams[u.team].foe].fortress;
      if (fort?.alive && this.distTo(u, fort) <= def.atk.range + 10) {
        this.damage(fort, def.atk.dmg * mult, def.atk.type, u, { x: this.frontX(fort), y: 40 });
        hit++;
      }
      if (this.feat?.trenches) {
        for (const tr of this.feat.trenches) {
          if (tr.intact && tr.team !== u.team && this.distTo(u, tr) <= def.atk.range + 14) {
            this.damage(tr, def.atk.dmg * mult, def.atk.type, u, { heavy: true });
            hit++;
          }
        }
      }
      this.emit({ type: 'smash', team: u.team, x: u.x + u.facing * def.atk.range * 0.8, z: u.z, hit, utype: u.type });
      return;
    }

    if (!target || this.distTo(u, target) > reach) {
      // Controlled swings snap to anyone in front.
      target = this.enemiesNear(u, def.atk.range * 1.3, true)[0] ?? null;
      if (!target && this.feat?.trenches) {
        target = this.feat.trenches.find((tr) => tr.intact && tr.team !== u.team && this.distTo(u, tr) <= def.atk.range + 16) ?? null;
      }
      if (!target) {
        const fort = this.teams[this.teams[u.team].foe].fortress;
        if (fort?.alive && this.distTo(u, fort) <= def.atk.range + 8) target = fort;
      }
      if (!target) {
        this.emit({ type: 'whiff', id: u.id, team: u.team, utype: u.type, x: u.x });
        return;
      }
    }

    let dmg = def.atk.dmg * mult;
    if (def.duel && !target.isFort && !target.isTrench && this.isChampion(target)) dmg *= def.duel;
    const opt = { x: target.isFort ? this.frontX(target) : undefined };
    if (kind === 'heavyStrike') {
      dmg *= 1.55;
      opt.knock = u.facing * 145;
      opt.stun = 0.45;
      opt.heavy = true;
      opt.pierceBrace = true;
      if (!target.isFort && !target.isTrench && target.braced) {
        target.braced = false;
        target.braceT = 0;
      }
      this.emit({ type: 'heavyStrike', id: u.id, x: target.isFort ? this.frontX(target) : target.x, z: u.z, team: u.team });
    }
    if (def.charge && u.chargeT >= this.chargeReadyOf(u) && !target.isFort && !target.isTrench) {
      if (target.type === 'shield' && target.braced && sign(u.x - target.x) === target.facing) {
        // Impaled on the shield wall.
        u.chargeT = 0;
        u.chargeGrace = 0;
        u.riposteT = 0;
        this.damage(u, 60 * this.teams[target.team].mods.impale, 'spear', target, { knock: -u.facing * 160, stun: 1.4 });
        this.damage(target, dmg * 0.6, 'slash', u, {});
        this.emit({ type: 'impale', x: target.x, z: target.z, team: target.team });
        return;
      }
      dmg *= def.charge.mult;
      opt.knock = u.facing * def.charge.knock;
      opt.stun = 0.5;
      opt.heavy = true;
      opt.charge = true;
      this.emit({ type: 'charge', id: u.id, x: target.x, team: u.team });
    }
    u.chargeT = 0;
    u.chargeGrace = 0;
    u.riposteT = 0;
    this.damage(target, dmg, def.atk.type, u, opt);
  }

  enemiesNear(u, range, frontOnly = false) {
    const out = [];
    for (const e of this.units) {
      if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
      const dx = e.x - u.x;
      if (Math.abs(dx) > range + e.def.hw) continue;
      if (frontOnly && dx * u.facing < -12) continue;
      out.push(e);
    }
    out.sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x));
    return out;
  }

  nearestEnemy(u, x, range) {
    let best = null;
    let bd = range;
    for (const e of this.units) {
      if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
      if (this.feat && !canSee(this, u, e)) continue;
      const d = Math.abs(e.x - x);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  fireArrow(u, target, aimX, mult, opts = {}) {
    const sx = u.x + u.facing * (opts.sx ?? 12);
    const sy = opts.sy ?? 42;
    let tx;
    let ty;
    if (target) {
      if (target.isFort) {
        tx = this.frontX(target) - target.dir * this.rng.range(0, 60);
        ty = this.rng.range(60, 200);
      } else if (target.isTrench) {
        tx = target.x + this.rng.range(-10, 10);
        ty = 26;
      } else {
        const flight = clamp(Math.abs(target.x - sx) / 560 + 0.32, 0.35, 1.25);
        const lead = target.moving ? target.facing * target.moving * flight * 0.85 : 0;
        tx = target.x + lead + this.rng.range(-6, 6);
        ty = target.def.height * 0.55;
      }
    } else {
      const maxR = u.def.atk.range * featureRange(this, u) * 1.3;
      tx = u.x + clamp(aimX - u.x, -maxR, maxR);
      ty = 0;
      u.facing = sign(tx - u.x) || u.facing;
    }
    const dx = tx - sx;
    const T = clamp(Math.abs(dx) / (opts.ap ? 800 : 560) + (opts.ap ? 0.2 : 0.32), opts.ap ? 0.22 : 0.35, opts.ap ? 0.92 : 1.3);
    const vx = dx / T;
    const vy = (ty - sy + 0.5 * GRAVITY * T * T) / T;
    const team = this.teams[u.team];
    this.projectiles.push({
      kind: 'arrow', team: u.team, src: u.id, x: sx, y: sy, px: sx, py: sy, vx, vy, z: u.z,
      dmg: (opts.dmg ?? u.def.atk.dmg) * mult, fire: team.mods.fire, ap: !!opts.ap, age: 0,
    });
    this.emit({ type: 'shoot', team: u.team, x: sx, kind: opts.ap ? 'apArrow' : 'arrow' });
  }

  fireBoulder(u, target, aimX, mult, heavy) {
    const sx = u.x - u.facing * 10;
    const sy = 92;
    let tx;
    let ty = 0;
    if (aimX != null) {
      const maxR = u.def.atk.range * featureRange(this, u) * 1.2;
      tx = u.x + clamp(aimX - u.x, -maxR, maxR);
    } else if (target.isFort) {
      tx = this.frontX(target) - target.dir * this.rng.range(10, 90);
      ty = this.rng.range(60, 160);
    } else if (target.isTrench) {
      tx = target.x + this.rng.range(-12, 12);
      ty = 20;
    } else {
      const T0 = clamp(1.05 + Math.abs(target.x - sx) / 900, 1.1, 2.0);
      const lead = target.moving ? target.facing * target.moving * T0 * 0.55 : 0;
      const aim = target.x + lead + this.rng.range(-14, 14);
      const minR = u.def.atk.minRange ?? 0;
      const maxR = u.def.atk.range * featureRange(this, u) * 1.15;
      const dAim = aim - u.x;
      const clamped = Math.abs(dAim) < minR ? u.x + sign(dAim || u.facing) * minR : u.x + clamp(dAim, -maxR, maxR);
      tx = clamp(clamped, 30, this.width - 30);
    }
    const dx = tx - sx;
    const T = clamp(1.05 + Math.abs(dx) / 900, 1.1, 2.0);
    this.projectiles.push({
      kind: 'boulder', team: u.team, src: u.id, x: sx, y: sy, px: sx, py: sy, z: u.z,
      vx: dx / T, vy: (ty - sy + 0.5 * GRAVITY * T * T) / T,
      dmg: u.def.atk.dmg * mult * (heavy ? 1.6 : 1), splash: u.def.atk.splash * (heavy ? 1.45 : 1), heavy, age: 0, spin: this.rng.range(-8, 8),
      fire: this.teams[u.team].mods.boulderFire,
    });
    this.emit({ type: 'launch', team: u.team, x: u.x, heavy });
  }

  fireBolt(u, target, aimX, mult, skewer = false) {
    const sx = u.x + u.facing * 26;
    const sy = 34;
    let tx;
    let ty = 34;
    if (target) {
      if (target.isFort) {
        tx = this.frontX(target);
        ty = 65;
      } else if (target.isTrench) {
        tx = target.x;
        ty = 32;
      } else {
        const flight = clamp(Math.abs(target.x - sx) / (skewer ? 1040 : 900), 0.12, 0.85);
        const lead = target.moving ? target.facing * target.moving * flight * 0.5 : 0;
        tx = target.x + lead;
        ty = Math.min(54, Math.max(16, target.def.height * 0.45));
      }
    } else {
      const maxR = u.def.atk.range * featureRange(this, u) * 1.15;
      tx = u.x + clamp(aimX - u.x, -maxR, maxR);
      ty = 26;
      u.facing = sign(tx - u.x) || u.facing;
    }
    const dir = sign(tx - sx) || u.facing;
    u.facing = dir;
    const dx = Math.max(40, Math.abs(tx - sx)) * dir;
    const speed = skewer ? 1040 : 900;
    const grav = GRAVITY * 0.16;
    const T = clamp(Math.abs(dx) / speed, 0.12, 0.9);
    const vx = dir * speed;
    const vy = (ty - sy + 0.5 * grav * T * T) / T;
    const team = this.teams[u.team];
    const pierceLeft = (u.def.atk.pierceCount ?? 3) + (team.mods.boltPierce ?? 0) + (skewer ? 2 : 0);
    this.projectiles.push({
      kind: 'bolt', team: u.team, src: u.id, x: sx, y: sy, px: sx, py: sy, z: u.z,
      vx, vy, grav,
      dmg: u.def.atk.dmg * mult * (skewer ? 1.25 : 1),
      vsBeast: u.def.atk.vsBeast ?? 2.2,
      vsHeavy: u.def.atk.vsHeavy ?? 1.5,
      pierceLeft, hitIds: new Set(), skewer, age: 0,
    });
    this.emit({ type: 'shoot', team: u.team, x: sx, kind: skewer ? 'skewerBolt' : 'bolt' });
  }

  // Naffatun throw fire; only the outlaws' kahins call down djinn lightning.
  fiery(u) {
    return u.team === 'player' || this.faction !== 'ember';
  }

  lightning(u, target, mult) {
    const team = this.teams[u.team];
    const fire = this.fiery(u);
    // A kahin's comes from the hands of his djinn, out over the lamp.
    const pts = [fire ? [u.x + u.facing * 16, 66] : [u.x + u.facing * Math.min(42, Math.abs(target.x - u.x) * 0.6), 58]];
    let dmg = u.def.atk.dmg * mult * (fire ? 0.88 : 1);
    if (target.isFort) {
      pts.push([this.frontX(target) + target.dir * 20, this.rng.range(80, 180)]);
      this.damage(target, dmg, 'magic', u);
      if (fire) this.addFirePatch(this.frontX(target), u.team, 44, 4.5);
      this.emit({ type: 'lightning', team: u.team, pts, fire });
      return;
    }
    if (target.isTrench) {
      pts.push([target.x, 34]);
      this.damage(target, dmg, 'magic', u);
      if (fire) this.addFirePatch(target.x, u.team, 44, 4.5);
      this.emit({ type: 'lightning', team: u.team, pts, fire });
      return;
    }
    const hits = new Set();
    let cur = target;
    const max = u.def.atk.chain + team.mods.chain;
    for (let i = 0; i < max && cur; i++) {
      hits.add(cur.id);
      pts.push([cur.x, cur.def.height * 0.55]);
      this.damage(cur, dmg, 'magic', u, { stun: 0.12, burn: fire && 1.6 });
      dmg *= 0.82;
      let next = null;
      let nd = 150;
      for (const e of this.units) {
        if (e.dead || e.sheltered || e.bound || e.team === u.team || hits.has(e.id)) continue;
        if (this.feat && !canSee(this, u, e)) continue;
        const d = Math.abs(e.x - cur.x);
        if (d < nd) {
          nd = d;
          next = e;
        }
      }
      cur = next;
    }
    if (fire) this.addFirePatch(target.x, u.team, 44, 4.5);
    this.emit({ type: 'lightning', team: u.team, pts, fire });
  }

  // Soldiers follow the stance, pick targets, and fight.
  // Orders from the AI commander: a raid on the enemy's miners, then the ride home.
  followOrder(u, team, dt) {
    const o = u.order;
    const def = u.def;
    if (o.kind === 'sweep') {
      // Riders loosed on the enemy's rear (Walaja): cut through whatever is nearest, wherever it
      // stands, until no enemy is left anywhere near.
      const e = this.nearestEnemy(u, u.x, 900);
      if (!e || e.isFort) {
        u.order = null;
        return false;
      }
      u.target = e.id;
      const reach = def.atk.range * (def.ranged ? 1 : u.engage);
      if (this.distTo(u, e) <= reach) {
        u.moving = 0;
        if (Math.abs(e.x - u.x) > 1) u.facing = sign(e.x - u.x);
        if (u.cd <= 0) this.startAttack(u, e);
      } else {
        this.moveToward(u, e.x, dt);
        if (def.charge) u.chargeT = u.moving > def.speed * 0.7 ? u.chargeT + dt : 0;
      }
      return true;
    }
    if (o.kind === 'raid') {
      if (this.time > o.until || u.hp < u.maxHp * 0.4) {
        u.order = { kind: 'return', flank: o.flank, z0: o.z0 };
        return true;
      }
      // Flanking riders swing wide, along the far edge of the field.
      if (o.flank) {
        o.z0 ??= u.z;
        u.z += clamp(0.03 - u.z, -1.4 * dt, 1.4 * dt);
      }
      // Strike whatever is in reach; flank raids hunt ranged/siege/miners, outlaw raids hunt miners.
      let best = null;
      let bd = Infinity;
      for (const e of this.units) {
        if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
        const d = Math.abs(e.x - u.x);
        const prio = o.flank
          ? (e.type === 'catapult' || e.type === 'ballista' || e.type === 'storm' || e.type === 'archer' || e.type === 'horsearcher' || e.type === 'banner' || e.type === 'miner' || e.def.objective)
          : (e.type === 'miner' || e.def.objective);
        // Whoever is in reach will do for an outlaw raid; riders sent round the line keep riding,
        // past the front rank, and only turn on it once there is nothing softer left behind it.
        const score = prio ? d - (e.type === 'catapult' || e.type === 'ballista' || e.type === 'storm' || e.type === 'banner' ? 120 : 0) : o.flank ? d + 3000 : d < def.atk.range + 60 ? d + 50 : Infinity;
        if (score < bd) {
          bd = score;
          best = e;
        }
      }
      if (!best) {
        // Resist 1-second shelter-cancel exploit: linger briefly or harass nearest exposed foe.
        o.waitT = (o.waitT ?? 0) + dt;
        const near = this.nearestEnemy(u, u.x, 260);
        if (near && !near.isFort) {
          best = near;
        } else if (o.waitT < 2.5) {
          u.moving = 0;
          return true;
        } else {
          u.order = { kind: 'return', flank: o.flank, z0: o.z0 };
          return true;
        }
      } else {
        o.waitT = 0;
      }
      u.target = best.id;
      if (this.distTo(u, best) <= def.atk.range * (def.ranged ? 1 : u.engage)) {
        u.moving = 0;
        if (Math.abs(best.x - u.x) > 1) u.facing = sign(best.x - u.x);
        if (u.cd <= 0) this.startAttack(u, best);
        return true;
      }
      this.moveToward(u, best.x, dt, 1.05);
      if (def.charge) u.chargeT = u.moving > def.speed * 0.7 ? u.chargeT + dt : 0;
      return true;
    }
    if (o.kind === 'sally') {
      // Out of the gate for the engines that pound the walls, cutting down whoever bars the way.
      let engine = null;
      let bar = null;
      for (const e of this.units) {
        if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
        const d = Math.abs(e.x - u.x);
        if (e.def.armor === 'engine') {
          if (!engine || d < Math.abs(engine.x - u.x)) engine = e;
        } else if (e.def.combat && !o.flank && d < 70 && (!bar || d < Math.abs(bar.x - u.x))) bar = e;
      }
      if (!engine || this.time > o.until) {
        u.order = { kind: 'return', flank: o.flank, z0: o.z0 };
        return true;
      }
      // Riders swing wide of the line; men on foot go straight at it.
      if (o.flank) {
        o.z0 ??= u.z;
        u.z += clamp(0.03 - u.z, -1.4 * dt, 1.4 * dt);
      }
      const prey = bar && Math.abs(engine.x - u.x) > def.atk.range + 20 ? bar : engine;
      u.target = prey.id;
      if (this.distTo(u, prey) <= def.atk.range * u.engage) {
        u.moving = 0;
        if (Math.abs(prey.x - u.x) > 1) u.facing = sign(prey.x - u.x);
        if (u.cd <= 0) this.startAttack(u, prey);
        return true;
      }
      this.moveToward(u, prey.x, dt, 1.05);
      if (def.charge) u.chargeT = u.moving > def.speed * 0.7 ? u.chargeT + dt : 0;
      return true;
    }
    if (o.kind === 'guard') {
      // Guarding a point: fight anyone near the post, or anyone threatening us on the road there.
      const selfR = 160;
      let best = null;
      let bd = Infinity;
      for (const e of this.units) {
        if (e.dead || e.sheltered || e.bound || e.team === u.team || !e.def.combat) continue;
        const dPost = Math.abs(e.x - o.x);
        const dSelf = Math.abs(e.x - u.x);
        if (dPost >= 220 && dSelf >= selfR) continue;
        const d = dPost < 220 ? dPost : dSelf + 40;
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (best) {
        u.target = best.id;
        const reach = def.atk.range * (def.ranged ? 1 : u.engage);
        if (this.distTo(u, best) <= reach) {
          u.moving = 0;
          if (Math.abs(best.x - u.x) > 1) u.facing = sign(best.x - u.x);
          if (u.cd <= 0) this.startAttack(u, best);
        } else this.moveToward(u, best.x, dt);
        return true;
      }
      u.target = null;
      if (Math.abs(u.x - o.x) > 6) this.moveToward(u, o.x, dt);
      else {
        u.moving = 0;
        u.facing = -team.dir;
      }
      return true;
    }
    if (o.kind === 'return') {
      u.target = null;
      if (o.z0 != null) u.z += clamp(o.z0 - u.z, -1.4 * dt, 1.4 * dt);
      if (Math.abs(u.slotX - u.x) < 40) {
        u.order = null;
        return false;
      }
      this.moveToward(u, u.slotX, dt, 1.1);
      return true;
    }
    u.order = null;
    return false;
  }

  updateSoldier(u, team, dt) {
    const def = u.def;
    const isShield = u.type === 'shield';
    u.kiting = false;
    if (u.recruit && u.sheltered) return; // waiting in the yard (see gatehouse)

    // Recruits from the gate, and anyone knocked back inside, step out before they fight.
    const wall = this.wallX(team);
    if (wall != null && team.dir * (u.x - wall) < -4) {
      u.target = null;
      u.braced = false;
      u.chargeT = 0;
      this.moveToward(u, wall + team.dir * 6, dt);
      return;
    }
    if (u.order && this.followOrder(u, team, dt)) return;

    if (def.ability?.auto && u.abilityCd <= 0 && this.ai[u.team]?.cfg.abilities !== false) {
      if (this.tryAutoAbility(u, team)) return;
    }

    u.retarget -= dt;
    let target = u.target != null ? this.lookup(u.target) : null;
    if (target && target.isFort && !target.alive) target = null;
    if (target && target.isTrench && !target.intact) target = null;
    if (!target || u.retarget <= 0) {
      u.retarget = 0.22 + this.rng.range(0, 0.12);
      target = this.findTarget(u, team);
      u.target = target ? target.id : null;
    }

    // Shield wall logic.
    if (isShield) {
      const threat = this.shieldThreat(u, team);
      const reach = target ? this.distTo(u, target) <= def.atk.range : false;
      const atSlot = Math.abs(u.slotX - u.x) < 24;
      u.braced = threat === 'charge' || (threat === 'ranged' && team.stance !== 'attack' && (reach || (!target && atSlot)));
    }

    if (target) {
      let dist = this.distTo(u, target);
      const perched = (u.type === 'archer' || u.type === 'horsearcher') && this.waystation?.owner === u.team && Math.abs(u.x - this.waystation.x) <= this.waystation.r;
      const ridgeR = featureRange(this, u);
      const reach = def.atk.range * (def.ranged ? (perched ? 1.08 : 1) * ridgeR : u.engage);
      // Horse Archers kite backward away from approaching melee threats while on bow cooldown.
      if (def.kite && !target.isFort && !target.isTrench && u.cd > 0.12) {
        let threat = null;
        let bd = def.kite;
        for (const e of this.units) {
          if (e.dead || e.sheltered || e.bound || e.team === u.team || e.def.ranged) continue;
          const d = Math.abs(e.x - u.x);
          if (d < bd) { bd = d; threat = e; }
        }
        if (threat) {
          const away = sign(u.x - threat.x) || -team.dir;
          let back = clamp(u.x + away * 70, 40, this.width - 40);
          if (wall != null && team.dir * (back - wall) < 0) back = wall + team.dir * 6;
          if (Math.abs(back - u.x) >= 4) {
            this.moveToward(u, back, dt, 0.95);
            u.kiting = true;
            u.facing = sign(threat.x - u.x) || team.dir;
            return;
          }
        }
      }
      if (def.atk.minRange && dist < def.atk.minRange && !target.isFort) {
        // Siege engines back away from melee, but never behind their own wall.
        let back = u.x - team.dir * 60;
        if (wall != null && team.dir * (back - wall) < 0) back = wall;
        if (Math.abs(u.x - back) >= 4) {
          this.moveToward(u, back, dt, 0.8);
          u.chargeT = 0;
          return;
        }
        // Pinned against our own wall: fire at a distant target or enemy fort instead of freezing.
        let alt = null;
        let bestC = -1;
        for (const e of this.units) {
          if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
          const d = Math.abs(e.x - u.x);
          if (d < def.atk.minRange || d > reach) continue;
          if (this.feat && !canSee(this, u, e)) continue;
          const c = this.clusterAt(e.x, u.team);
          if (c > bestC) {
            bestC = c;
            alt = e;
          }
        }
        if (!alt) {
          const foeFort = this.teams[team.foe].fortress;
          if (foeFort?.alive && this.distTo(u, foeFort) <= reach) alt = foeFort;
        }
        if (alt) {
          target = alt;
          u.target = alt.id;
          dist = this.distTo(u, target);
        } else {
          u.moving = 0;
          return;
        }
      }
      if (dist <= reach) {
        u.moving = 0;
        const tx = target.isFort ? this.frontX(target) : target.x;
        if (Math.abs(tx - u.x) > 1) u.facing = sign(tx - u.x);
        if (u.cd <= 0) this.startAttack(u, target);
        return;
      }
      if (u.braced) return;
      const tx = target.isFort ? this.frontX(target) : target.x;
      this.moveToward(u, tx, dt);
      if (def.charge) u.chargeT = u.moving > def.speed * 0.7 ? u.chargeT + dt : 0;
      return;
    }

    u.target = null;
    if (u.braced && Math.abs(u.slotX - u.x) < 30) return;
    // Shaken soldiers yield a few paces back until steadied by a commander or rally.
    const goalX = (u.shakenT ?? 0) > 0 && !u.chain ? clamp(u.slotX - team.dir * 70, 30, this.width - 30) : u.slotX;
    // Hysteresis: start moving once the slot is 6 away, keep going until nearly on it.
    if (Math.abs(goalX - u.x) > (u.moving > 0 ? 1 : 6)) {
      this.moveToward(u, goalX, dt, team.stance === 'attack' ? 0.92 : 1, 4);
      if (def.charge) u.chargeT = u.moving > def.speed * 0.7 ? u.chargeT + dt : 0;
    } else {
      u.moving = 0;
      u.facing = team.dir;
      u.chargeT = 0;
    }
  }

  lookup(id) {
    if (typeof id === 'string') {
      if (id.startsWith('trench-')) {
        const tr = this.feat?.trenches?.find((t) => t.id === id);
        return tr?.intact ? tr : null;
      }
      const f = id === 'fort-player' ? this.teams.player.fortress : this.teams.enemy.fortress;
      return f?.alive ? f : null;
    }
    const t = this.unitMap.get(id);
    return t && !t.dead && !t.sheltered ? t : null;
  }

  findTarget(u, team) {
    const def = u.def;
    const stance = team.stance;
    const fort = team.fortress;
    const rRange = def.ranged ? def.atk.range * featureRange(this, u) : def.atk.range;
    const aggro = def.ranged ? rRange + 30 : def.charge ? 340 : 250;
    let best = null;
    let bestScore = Infinity;
    for (const e of this.units) {
      if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
      const d = Math.abs(e.x - u.x);
      if (d > aggro + (e.def.objective ? 120 : 0)) continue;
      if (this.feat && !canSee(this, u, e)) continue;
      if (stance === 'defend' && fort && team.dir * (e.x - fort.x) > 900) continue;
      if (stance === 'hold' && team.holdX != null && team.dir * (e.x - team.holdX) > (def.ranged ? rRange : 260)) continue;
      let score = d;
      if (def.charge && (e.def.ranged || e.type === 'miner' || e.type === 'banner')) score -= 160;
      if (u.type === 'catapult') score = -this.clusterAt(e.x, u.team);
      if (u.type === 'ballista') {
        if (e.def.beast) score -= 380;
        else if (e.type === 'brute' || e.type === 'warlord') score -= 320;
        else if (e.def.commander) score -= 260;
        else if (e.type === 'cataphract') score -= 220;
        else if (e.def.armor === 'siege' || e.def.armor === 'engine') score -= 200;
        else if (e.def.armor === 'heavy') score -= 120;
      }
      if (e.type === 'miner' && !def.charge) score += 60;
      if (e.def.objective) score -= 110; // the wagons, columns and rams are what the fight is about
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    if (this.feat?.trenches) {
      // Melee units cannot walk through an intact opposing earthwork: breach it first!
      if (best && !def.ranged) {
        const block = trenchAhead(this, u.team, u.x, best.x);
        if (block) return block;
      }
      // Sappers, siege engines and advancing forces actively clear opposing earthworks ahead of them.
      if (!best || ((u.type === 'sapper' || u.type === 'catapult' || u.type === 'ballista') && Math.abs(best.x - u.x) > 220)) {
        const reachScan = stance === 'attack' ? aggro + 220 : stance === 'hold' ? aggro + 80 : aggro;
        const ahead = trenchAhead(this, u.team, u.x, u.x + team.dir * reachScan);
        if (ahead && (!best || this.distTo(u, ahead) <= Math.abs(best.x - u.x) + (u.type === 'sapper' ? 180 : 60))) {
          return ahead;
        }
      }
    }
    if (u.type === 'catapult' && best && this.clusterAt(best.x, u.team) < 2) {
      const foeFort = this.teams[team.foe].fortress;
      if (foeFort?.alive && this.distTo(u, foeFort) <= rRange) return foeFort;
    }
    if (best) return best;
    const foeFort = this.teams[team.foe].fortress;
    // Siege engines out-range the tower: with no field army to shoot at they roll up to
    // bombard the walls, unless pulled back to defend. That forces the defender to sortie.
    if ((u.type === 'catapult' || u.type === 'ballista') && foeFort?.alive && stance !== 'defend' && this.distTo(u, foeFort) <= rRange + 220) return foeFort;
    if (foeFort?.alive && stance === 'attack') {
      const d = this.distTo(u, foeFort);
      if (d <= aggro + 40) return foeFort;
    }
    return null;
  }

  clusterAt(x, teamId) {
    let n = 0;
    for (const e of this.units) if (!e.dead && !e.sheltered && e.team !== teamId && Math.abs(e.x - x) < 75) n++;
    return n;
  }

  shieldThreat(u, team) {
    const dir = u.facing || team.dir;
    for (const e of this.units) {
      if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
      const dx = (e.x - u.x) * dir;
      if ((e.def.charge || e.def.beast || e.def.mount) && dx > 0 && dx < 190 && e.moving > 40) return 'charge';
    }
    for (const e of this.units) {
      if (e.dead || e.sheltered || e.bound || e.team === u.team || !e.def.ranged) continue;
      const dx = (e.x - u.x) * dir;
      if (dx > 0 && dx < e.def.atk.range + 40) return 'ranged';
    }
    return null;
  }

  tryAutoAbility(u, team) {
    const id = u.def.ability.id;
    if (id === 'tempest') {
      let bestX = null;
      let bestN = 3;
      for (const e of this.units) {
        if (e.dead || e.sheltered || e.bound || e.team === u.team) continue;
        if (this.feat && !canSee(this, u, e)) continue;
        if (Math.abs(e.x - u.x) > u.def.atk.range + 60) continue;
        const n = this.clusterAt(e.x, u.team);
        if (n > bestN) {
          bestN = n;
          bestX = e.x;
        }
      }
      if (bestX != null) {
        u.abilityCd = u.def.ability.cd;
        this.startAttack(u, null, { kind: 'tempest', aimX: bestX, windup: 0.6, dur: 1.1, cd: 1.2 });
        return true;
      }
    }
    if (id === 'lunge') {
      const prey = this.duelTarget(u);
      if (prey) {
        u.abilityCd = u.def.ability.cd;
        this.startAttack(u, prey, { kind: 'lunge', windup: 0.32, dur: 0.7, cd: 0.8 });
        return true;
      }
    }
    if (id === 'warcry') {
      if (this.enemiesNear(u, 320).length >= 2) {
        u.abilityCd = u.def.ability.cd;
        this.startAttack(u, null, { kind: 'warcry', windup: 0.5, dur: 1.2, cd: 1.3 });
        return true;
      }
    }
    if (id === 'stakes') {
      const spot = u.x + u.facing * 24;
      const crowded = this.hazards.some((h) => h.kind === 'stakes' && h.team === u.team && Math.abs(h.x - spot) < 95);
      if (!crowded) {
        const threat = this.units.some((e) => !e.dead && !e.sheltered && !e.bound && e.team !== u.team && (e.x - u.x) * u.facing > 0
          && Math.abs(e.x - u.x) < ((e.def.charge || e.def.mount || e.def.beast) ? 310 : 180));
        if (threat) {
          u.abilityCd = u.def.ability.cd;
          this.startAttack(u, null, { kind: 'stakes', windup: 0.4, dur: 0.75, cd: 0.8 });
          return true;
        }
      }
    }
    if (id === 'bannerRally') {
      let allies = 0;
      let hurt = false;
      for (const a of this.units) {
        if (a.team !== u.team || a.dead || a.sheltered || !a.def.combat || a.id === u.id) continue;
        if (Math.abs(a.x - u.x) > 220) continue;
        allies++;
        if (a.hp < a.maxHp * 0.78) hurt = true;
      }
      if (allies >= 2 && (hurt || this.enemiesNear(u, 280).length > 0)) {
        u.abilityCd = u.def.ability.cd;
        this.startAttack(u, null, { kind: 'bannerRally', windup: 0.3, dur: 0.7, cd: 0.8 });
        return true;
      }
    }
    if (id === 'parthian') {
      const near = this.enemiesNear(u, 210, false)[0];
      if (near && this.distTo(u, near) <= u.def.atk.range) {
        u.abilityCd = u.def.ability.cd;
        this.startAttack(u, near, { kind: 'parthian', aimX: near.x, windup: 0.18, dur: 0.55, cd: 0.85 });
        return true;
      }
    }
    return false;
  }

  updateControlled(u, team, dt) {
    const inp = team.input;
    const def = u.def;
    // The same rule as for everyone else: nobody fights from behind their own wall. A commanded
    // soldier can walk in and out, but strikes, shots and abilities wait until it is outside.
    const wall = this.wallX(team);
    const inside = u.type !== 'miner' && wall != null && team.dir * (u.x - wall) < -4;
    if (inp.ability) {
      inp.ability = false;
      if (!inside) this.useAbility(u, team);
      if (u.atk) return;
    }
    if (inp.dodge) {
      inp.dodge = false;
      if (!inside && !u.atk) {
        if (inp.move || def.ranged || u.type === 'miner') {
          if ((u.dodgeCd ?? 0) <= 0) {
            u.dodgeDir = inp.move || -u.facing;
            u.dodgeT = 0.24;
            u.dodgeCd = 2.4;
            u.drawT = 0;
            u.braced = false;
            this.emit({ type: 'dodge', id: u.id, dir: u.dodgeDir, x: u.x, z: u.z, team: u.team });
            return;
          }
        } else if ((u.parryCd ?? 0) <= 0) {
          u.parryT = 0.3;
          u.parryCd = 2.2;
          u.drawT = 0;
          this.emit({ type: 'parryStance', id: u.id, x: u.x, z: u.z, team: u.team });
          return;
        }
      }
    }
    const canCharge = !inside && !u.braced && (u.type === 'archer' || u.type === 'horsearcher' || (!def.ranged && u.type !== 'miner' && u.type !== 'catapult' && u.type !== 'ballista'));
    if (inp.charging && canCharge && u.cd <= 0) {
      u.drawT = Math.min(1, (u.drawT ?? 0) + dt);
      if ((u.type === 'archer' || u.type === 'horsearcher') && inp.aimX != null && Math.abs(inp.aimX - u.x) > 8) u.facing = sign(inp.aimX - u.x);
    } else if (!inp.charging && !inp.releaseCharge && (u.drawT ?? 0) > 0) {
      u.drawT = 0;
    }
    if (inp.releaseCharge) {
      inp.releaseCharge = false;
      inp.charging = false;
      const dtDraw = u.drawT ?? 0;
      u.drawT = 0;
      if (canCharge && u.cd <= 0 && dtDraw >= 0.45) {
        if (u.type === 'archer' || u.type === 'horsearcher') {
          const aim = inp.aimX ?? u.x + u.facing * def.atk.range * 0.75;
          this.startAttack(u, null, { aimX: aim, ap: dtDraw >= 0.55, windup: 0.08, dur: 0.25, cd: def.atk.cd * 0.85 });
          return;
        }
        const t = this.enemiesNear(u, def.atk.range * 1.4, true)[0] ?? null;
        this.startAttack(u, t, { kind: 'heavyStrike', windup: 0.16, dur: 0.45, cd: def.atk.cd * 1.05 });
        return;
      }
      u.atkBuf = 0.15;
    }
    if (inp.move && !u.braced) {
      const before = u.x;
      u.x += inp.move * this.speedOf(u, inp.move) * ((u.drawT ?? 0) > 0 ? 0.45 : 1) * dt;
      this.clampX(u, before);
      u.moving = Math.abs(u.x - before) / dt;
      u.facing = inp.move;
      if (def.charge) {
        if (u.moving > def.speed * 0.7) {
          u.chargeT += dt;
          if (u.chargeT >= this.chargeReadyOf(u)) u.chargeGrace = Math.max(u.chargeGrace, 0.15);
        } else if (u.chargeGrace <= 0) {
          u.chargeT = 0;
        }
      }
    } else {
      u.moving = 0;
      if (u.def.charge && u.chargeGrace <= 0) u.chargeT = 0;
      if (def.ranged && inp.aimX != null && Math.abs(inp.aimX - u.x) > 8) u.facing = sign(inp.aimX - u.x);
    }
    if (u.type === 'miner' && u.carry > 0) {
      const wd = this.wayDrop(team);
      const drop = wd != null && Math.abs(u.x - wd) < 42 ? wd : this.door(team.id);
      if (Math.abs(u.x - drop) < 38) this.deposit(u, team);
    }
    if (inp.attack) u.atkBuf = 0.15;
    if ((u.atkBuf ?? 0) > 0 && u.cd <= 0 && !inside && !inp.charging) {
      u.atkBuf = 0;
      if (def.ranged) {
        const aim = inp.aimX ?? u.x + u.facing * def.atk.range * 0.6;
        if (def.atk.minRange && Math.abs(aim - u.x) < def.atk.minRange) return;
        this.startAttack(u, null, { aimX: aim });
      } else if (u.type === 'miner') {
        const mine = this.mines.find((m) => Math.abs(m.x - u.x) < 34 && m.gold > 0);
        if (mine && !this.enemiesNear(u, 30, true).length) {
          this.startAttack(u, null, { kind: 'dig', windup: 0.32, dur: 0.62, cd: 0.62 });
          u.digMine = mine.id;
        } else {
          this.startAttack(u, this.enemiesNear(u, def.atk.range * 1.3, true)[0] ?? null, {});
        }
      } else {
        const t = this.enemiesNear(u, def.atk.range * 1.3, true)[0] ?? null;
        this.startAttack(u, t);
      }
    }
  }

  useAbility(u, team) {
    const ab = u.def.ability;
    if (!ab) return;
    const aim = team.input.aimX ?? u.x + u.facing * 200;
    if (ab.id === 'brace') {
      u.braced = !u.braced;
      this.emit({ type: 'brace', id: u.id, on: u.braced, x: u.x });
      return;
    }
    if (u.abilityCd > 0) {
      this.emit({ type: 'abilityNotReady', id: u.id });
      return;
    }
    u.abilityCd = ab.cd;
    if (ab.id === 'whirl') this.startAttack(u, null, { kind: 'whirl', windup: 0.3, dur: 0.65, cd: 0.7 });
    if (ab.id === 'volley') this.startAttack(u, null, { kind: 'volley', aimX: aim, windup: 0.55, dur: 0.9, cd: 1.2 });
    if (ab.id === 'gallop') {
      u.gallopT = 1.6;
      u.chargeT = this.chargeReadyOf(u) + 0.1;
      u.chargeGrace = 0.45;
      this.emit({ type: 'gallop', id: u.id, x: u.x });
    }
    if (ab.id === 'tempest') {
      const maxR = u.def.atk.range * 1.4;
      this.startAttack(u, null, { kind: 'tempest', aimX: u.x + clamp(aim - u.x, -maxR, maxR), windup: 0.6, dur: 1.1, cd: 1.2 });
    }
    if (ab.id === 'heavy') this.startAttack(u, null, { aimX: aim, heavy: true });
    if (ab.id === 'skewer') this.startAttack(u, null, { aimX: aim, skewer: true, windup: 0.65, dur: 1.25, cd: u.def.atk.cd * 1.1 });
    if (ab.id === 'stakes') this.startAttack(u, null, { kind: 'stakes', windup: 0.4, dur: 0.75, cd: 0.8 });
    if (ab.id === 'bannerRally') this.startAttack(u, null, { kind: 'bannerRally', windup: 0.3, dur: 0.7, cd: 0.8 });
    if (ab.id === 'parthian') this.startAttack(u, null, { kind: 'parthian', aimX: aim, windup: 0.18, dur: 0.55, cd: 0.85 });
    if (ab.id === 'lunge') {
      const prey = this.duelTarget(u, true);
      if (prey) this.startAttack(u, prey, { kind: 'lunge', windup: 0.32, dur: 0.7, cd: 0.8 });
      else {
        u.abilityCd = 0;
        this.emit({ type: 'abilityNotReady', id: u.id });
      }
    }
  }

  // The strongest enemy within a leap in front of a champion.
  duelTarget(u, anyone = false) {
    let best = null;
    let bv = 0;
    for (const e of this.units) {
      if (e.dead || e.sheltered || e.bound || e.withdrawing || e.team === u.team) continue;
      if (this.feat && !canSee(this, u, e)) continue;
      const dx = (e.x - u.x) * u.facing;
      if (dx < -10 || dx > 150) continue;
      const v = e.maxHp * (this.isChampion(e) ? 3 : 1);
      if (v > bv && (anyone || this.isChampion(e) || e.maxHp >= 400)) {
        bv = v;
        best = e;
      }
    }
    return best;
  }

  isChampion(e) {
    return !!(e.def.commander || e.def.beast || e.type === 'brute' || e.type === 'warlord');
  }

  // ---------------------------------------------------------------- miners

  releaseMine(u) {
    if (u.mine == null) return;
    const mine = this.mines[u.mine];
    if (mine) mine.workers = mine.workers.filter((id) => id !== u.id);
    u.mine = null;
  }

  assignMine(u, team) {
    const home = team.fortress?.x ?? FORT.offset;
    const ownsCenter = this.waystation?.owner === team.id;
    let best = null;
    let bd = Infinity;
    for (const m of this.mines) {
      if (m.gold <= 0 || m.workers.length >= m.cap) continue;
      const dHome = Math.abs(m.x - home);
      if (dHome > this.width * 0.56) continue;
      // Holding the center Waystation turns the rich center vein into the closest drop-off.
      const score = ownsCenter && m.rich ? Math.abs(m.x - this.waystation.x) + 40 : dHome;
      if (score < bd) {
        bd = score;
        best = m;
      }
    }
    if (best) {
      best.workers.push(u.id);
      u.mine = best.id;
    }
    return best;
  }

  updateMiner(u, team, dt) {
    const door = this.door(team.id);
    if (team.minerMode === 'shelter') {
      if (Math.abs(u.x - door) < 6) {
        if (u.carry) this.deposit(u, team);
        this.releaseMine(u);
        u.sheltered = true;
        u.state = 'sheltered';
        u.moving = 0;
        if (team.fortress) team.fortress.sheltered = this.units.filter((m) => m.team === team.id && m.sheltered && m.type === 'miner').length;
        return;
      }
      u.state = 'walk';
      this.moveToward(u, door, dt, 1.2);
      return;
    }
    if (u.sheltered) {
      u.sheltered = false;
      u.x = door;
      if (team.fortress) team.fortress.sheltered = 0;
    }
    if (u.carry > 0 && u.state !== 'mining') {
      u.state = 'carry';
      const wd = this.wayDrop(team);
      const drop = wd != null && Math.abs(u.x - wd) < Math.abs(u.x - door) ? wd : door;
      if (this.moveToward(u, drop, dt, 0.92) || Math.abs(u.x - drop) < 6) this.deposit(u, team);
      return;
    }
    let mine = u.mine != null ? this.mines[u.mine] : null;
    if (!mine || mine.gold <= 0) {
      this.releaseMine(u);
      mine = this.assignMine(u, team);
      if (!mine) {
        u.state = 'idle';
        this.moveToward(u, door + team.dir * 40, dt);
        return;
      }
    }
    const slot = mine.workers.indexOf(u.id);
    const side = sign(door - mine.x) || -team.dir;
    const spot = mine.x + side * (26 + slot * 13);
    if (u.state !== 'mining') {
      u.state = 'walk';
      if (!this.moveToward(u, spot, dt) && Math.abs(u.x - spot) > 3) return;
      u.state = 'mining';
      u.mineT = 0;
      u.swings = 0;
    }
    u.facing = sign(mine.x - u.x) || team.dir;
    u.moving = 0;
    const swing = 0.8 / team.mods.mineSpeed;
    const before = u.mineT;
    u.mineT += dt;
    if (before % swing < swing * 0.55 && u.mineT % swing >= swing * 0.55) {
      this.emit({ type: 'dig', team: u.team, x: mine.x, id: u.id, rich: mine.rich });
    }
    if (u.mineT >= swing * 3) {
      const amount = Math.min(mine.gold, (mine.rich ? 24 : 16) * team.mods.carry);
      mine.gold -= amount;
      u.carry = amount;
      u.state = 'carry';
      if (mine.gold <= 0) {
        this.emit({ type: 'mineDepleted', id: mine.id, x: mine.x });
        for (const id of [...mine.workers]) {
          const w = this.unitMap.get(id);
          if (w) this.releaseMine(w);
        }
      }
    }
  }

  deposit(u, team) {
    const amount = Math.round(u.carry * team.incomeMult);
    team.gold += amount;
    team.stats.mined += amount;
    u.carry = 0;
    u.state = 'walk';
    this.emit({ type: 'deposit', team: team.id, x: u.x, amount });
  }

  // ---------------------------------------------------------------- fortress, projectiles, storms

  turret(team, dt) {
    const f = team.fortress;
    f.turretCd -= dt;
    if (f.turretCd > 0) return;
    const front = this.frontX(f);
    let target = null;
    const reach = TURRET_RANGE * team.mods.turretRange;
    let bd = reach;
    for (const e of this.units) {
      if (e.dead || e.sheltered || e.bound || e.team === team.id) continue;
      // At night the tower too shoots only at what it can see.
      if (this.feat?.dark && team.id === 'player' && !(e.revealT > 0) && !isLit(this, e.x)) continue;
      const d = team.dir * (e.x - front);
      if (d < -FORT.front - 40 || d > reach) continue;
      const ad = Math.abs(d);
      if (ad < bd) {
        bd = ad;
        target = e;
      }
    }
    if (!target) {
      f.turretCd = 0.3;
      return;
    }
    f.turretCd = (bd < 280 ? 1.0 : 1.7) * team.mods.turretRate * SIEGE_HOUR.tower[this.siege?.stage ?? 0]; // desperate defence at the walls
    const shots = 1 + Math.floor((f.sheltered ?? 0) / 3);
    for (let i = 0; i < shots; i++) {
      const sx = f.x - team.dir * 70;
      const sy = 300;
      const tx = target.x + (target.moving ? target.facing * target.moving * 0.7 : 0) + this.rng.range(-10, 10) + i * 14 * team.dir;
      const T = clamp(Math.abs(tx - sx) / 650 + 0.45, 0.5, 1.3);
      this.projectiles.push({
        kind: 'arrow', team: team.id, src: null, x: sx, y: sy, px: sx, py: sy, z: 0.5,
        vx: (tx - sx) / T, vy: (target.def.height * 0.5 - sy + 0.5 * GRAVITY * T * T) / T,
        dmg: 18 * team.mods.turret, fire: team.mods.fire, age: 0, turret: true,
      });
    }
    this.emit({ type: 'shoot', team: team.id, x: f.x - team.dir * 70, kind: 'turret' });
  }

  updateProjectiles(dt) {
    const keep = [];
    const wind = this.windAt();
    for (const p of this.projectiles) {
      p.px = p.x;
      p.py = p.y;
      p.age += dt;
      p.vy -= (p.kind === 'bolt' ? (p.grav ?? GRAVITY * 0.16) : GRAVITY) * dt;
      if (p.kind === 'arrow' && wind) p.vx += wind * 0.38 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const foeId = p.team === 'player' ? 'enemy' : 'player';
      const fort = this.teams[foeId].fortress;
      const src = p.src != null ? this.unitMap.get(p.src) ?? { x: p.x - Math.sign(p.vx) * 50, team: p.team } : { x: p.x - Math.sign(p.vx) * 50, team: p.team };
      let done = false;

      if (p.kind === 'arrow') {
        if (p.y < 140) {
          for (const e of this.units) {
            if (e.dead || e.sheltered || e.bound || e.team !== foeId) continue;
            if (Math.abs(e.x - p.x) > e.def.hw || p.y > e.def.height || p.y < 0) continue;
            const braced = e.braced && sign(src.x - e.x) === e.facing;
            this.damage(e, p.dmg, 'pierce', src, { y: p.y, burn: p.fire, pierceBrace: !!p.ap });
            if (braced) this.teams[e.team].stats.braced++;
            this.emit({ type: 'arrowHit', x: p.x, y: p.y, id: e.id, ang: Math.atan2(p.vy, p.vx), blocked: braced, team: e.team });
            done = true;
            break;
          }
        }
        if (!done && this.feat?.trenches && p.y > 0 && p.y <= 42 && p.vy < 0) {
          for (const tr of this.feat.trenches) {
            if (tr.intact && tr.team !== p.team && Math.abs(p.x - tr.x) <= tr.hw) {
              this.damage(tr, p.dmg, 'pierce', src, { x: p.x, y: p.y });
              done = true;
              break;
            }
          }
        }
        if (!done && fort?.alive && Math.abs(p.x - fort.x) < FORT.back && p.y < FORT.height && p.y > 0 && sign(p.vx) === -fort.dir) {
          this.damage(fort, p.dmg, 'pierce', src, { x: p.x, y: p.y, ang: Math.atan2(p.vy, p.vx) });
          this.emit({ type: 'arrowStickFort', team: fort.team, x: p.x, y: p.y, ang: Math.atan2(p.vy, p.vx) });
          done = true;
        }
        if (!done && p.y <= 0) {
          this.emit({ type: 'arrowStick', x: p.x, z: p.z, ang: Math.atan2(p.vy, p.vx), fire: p.fire });
          done = true;
        }
        if (!done && (p.x < -100 || p.x > this.width + 300 || p.age > 5)) done = true;
      } else if (p.kind === 'bolt') {
        const lo = Math.min(p.px, p.x);
        const hi = Math.max(p.px, p.x);
        const dir = sign(p.vx) || 1;
        const hits = [];
        for (const e of this.units) {
          if (e.dead || e.sheltered || e.bound || e.team !== foeId || p.hitIds.has(e.id)) continue;
          if (e.x + e.def.hw < lo || e.x - e.def.hw > hi) continue;
          if (p.y > e.def.height + 6 || p.y < -4) continue;
          hits.push(e);
        }
        hits.sort((a, b) => (a.x - b.x) * dir);
        for (const e of hits) {
          p.hitIds.add(e.id);
          let bDmg = p.dmg;
          if (e.def.beast || e.type === 'brute' || e.type === 'warlord') bDmg *= p.vsBeast;
          else if (e.def.armor === 'heavy' || e.type === 'cataphract' || e.def.armor === 'siege' || e.def.armor === 'engine') bDmg *= p.vsHeavy;
          this.damage(e, bDmg, 'pierce', src, {
            y: Math.max(10, p.y), knock: dir * (p.skewer ? 165 : 115), heavy: true, pierceBrace: true, burn: this.teams[p.team].mods.fire,
          });
          this.emit({ type: 'boltHit', x: e.x, y: Math.max(12, p.y), id: e.id, ang: Math.atan2(p.vy, p.vx), team: e.team, skewer: p.skewer });
          p.pierceLeft--;
          p.dmg *= 0.85;
          if (p.pierceLeft <= 0) {
            done = true;
            break;
          }
        }
        if (!done && this.feat?.trenches && p.y > 0 && p.y <= 56) {
          for (const tr of this.feat.trenches) {
            if (tr.intact && tr.team !== p.team && !p.hitIds.has(tr.id) && tr.x + tr.hw >= lo && tr.x - tr.hw <= hi) {
              p.hitIds.add(tr.id);
              this.damage(tr, p.dmg, 'pierce', src, { heavy: true, x: tr.x, y: p.y });
              p.pierceLeft--;
              if (p.pierceLeft <= 0) {
                done = true;
                break;
              }
            }
          }
        }
        if (!done && fort?.alive && Math.abs(p.x - fort.x) < FORT.front && p.y < FORT.height && p.y > 0 && sign(p.vx) === -fort.dir) {
          this.damage(fort, p.dmg * 1.35, 'crush', src, { x: p.x, y: Math.max(20, p.y) });
          this.emit({ type: 'arrowStickFort', team: fort.team, x: p.x, y: Math.max(20, p.y), ang: Math.atan2(p.vy, p.vx) });
          done = true;
        }
        if (!done && (p.y <= 0 || p.x < -100 || p.x > this.width + 300 || p.age > 3)) {
          if (p.y <= 0) this.emit({ type: 'arrowStick', x: p.x, z: p.z, ang: Math.atan2(p.vy, p.vx), fire: false });
          done = true;
        }
      } else if (p.kind === 'boulder') {
        if (fort?.alive && Math.abs(p.x - fort.x) < FORT.front && p.y < FORT.height * 0.85) {
          this.explode(p, src, p.x, Math.max(0, p.y), fort);
          done = true;
        } else if (p.y <= 0) {
          this.explode(p, src, p.x, 0, fort);
          done = true;
        }
      }
      if (!done) keep.push(p);
    }
    this.projectiles = keep;
  }

  explode(p, src, x, y, fort) {
    const foeId = p.team === 'player' ? 'enemy' : 'player';
    for (const e of this.units) {
      if (e.dead || e.sheltered || e.bound || e.team !== foeId) continue;
      const d = Math.abs(e.x - x);
      if (d > p.splash + e.def.hw) continue;
      const fall = 1 - 0.5 * Math.min(1, d / p.splash);
      this.damage(e, p.dmg * fall, 'crush', src, { knock: sign(e.x - x || 1) * 160 * fall, heavy: true, burn: p.fire && 3 });
    }
    if (fort?.alive && Math.abs(x - fort.x) < FORT.front + p.splash * 0.6) {
      this.damage(fort, p.dmg, 'crush', src, { x, y: Math.max(20, y) });
    }
    if (this.feat?.trenches) {
      for (const tr of this.feat.trenches) {
        if (tr.intact && tr.team !== p.team && Math.abs(x - tr.x) < tr.hw + p.splash * 0.75) {
          this.damage(tr, p.dmg, 'crush', src, { x, y: Math.max(15, y), heavy: true });
        }
      }
    }
    if (p.fire) this.addFirePatch(x, p.team, 64, 5.5);
    this.emit({ type: 'boulderImpact', team: p.team, x, y, heavy: p.heavy, z: p.z });
  }

  updateStorms(dt) {
    for (const s of this.storms) {
      s.t += dt;
      while (s.idx < s.strikes.length && s.t >= s.strikes[s.idx]) {
        const x = s.x + this.rng.range(-55, 55);
        const src = this.unitMap.get(s.src) ?? { x: s.x, team: s.team };
        for (const e of this.units) {
          if (e.dead || e.sheltered || e.bound || e.team === s.team) continue;
          if (Math.abs(e.x - x) < 62 + e.def.hw) this.damage(e, s.dmg, 'magic', src, { stun: 0.4, knock: sign(e.x - x || 1) * 60, burn: s.fire && 2.5 });
        }
        const fort = this.teams[s.team === 'player' ? 'enemy' : 'player'].fortress;
        if (fort?.alive && Math.abs(x - fort.x) < FORT.front + 40) this.damage(fort, s.dmg, 'magic', src, { x, y: 100 });
        if (this.feat?.trenches) {
          for (const tr of this.feat.trenches) {
            if (tr.intact && tr.team !== s.team && Math.abs(x - tr.x) < tr.hw + 62) {
              this.damage(tr, s.dmg, 'magic', src, { x, y: 30 });
            }
          }
        }
        this.emit({ type: 'strike', team: s.team, x, fire: s.fire });
        s.idx++;
      }
    }
    this.storms = this.storms.filter((s) => s.idx < s.strikes.length);
  }

  // ---------------------------------------------------------------- queries for UI

  snapshotScore(teamId = 'player') {
    const p = this.teams[teamId];
    const fort = p.fortress;
    return {
      time: this.endTime || this.time,
      trained: p.stats.trained,
      lost: p.stats.lost,
      kills: p.stats.kills,
      mined: Math.round(p.stats.mined),
      fortress: fort ? Math.max(0, fort.hp / fort.maxHp) : 0,
      wave: this.wave?.n ?? 0,
      cleared: this.wave?.cleared ?? 0,
    };
  }
}

export { COMBAT_TYPES };
