// Enemy commander. Uses exactly the same commands as the player (train, stance,
// research, miners) so difficulty comes from economy and decision quality, not cheats,
// apart from the configurable income multiplier on higher difficulties.
//
// Each enemy side also fights to a recognisable plan, announced by your scouts before it
// commits so you have time to answer it:
//  - the Sa'alik raid: a few fast swordsmen and riders slip round to cut down your miners,
//    then withdraw before your army can catch them;
//  - the Persians screen: spearmen form up in front of the war elephants, and the whole line
//    commits together once the screen is ready;
//  - the Romans besiege: a braced shield wall walks forward in steps until their mangonels
//    reach your walls, then holds there while the stones fall.
// The AI sees your army's make-up only every few seconds, like a scout's report, and never
// reads what you are training.
import { UNITS, COMBAT_TYPES, AI_TRAINABLE } from '../data.mjs';

// Which unit types beat a given unit type.
export const COUNTERS = {
  blade: ['archer', 'storm', 'shield', 'elephant'],
  archer: ['lancer', 'blade'],
  shield: ['storm', 'catapult'],
  lancer: ['shield', 'blade', 'elephant'],
  storm: ['lancer', 'blade'],
  catapult: ['lancer', 'blade'],
  brute: ['archer', 'storm', 'mubariz'],
  warlord: ['archer', 'storm', 'shield', 'mubariz'],
  elephant: ['shield', 'archer', 'mubariz'],
  mubariz: ['archer', 'lancer'],
  miner: [],
};

const BASE_MIX = { blade: 1.0, archer: 0.85, shield: 0.55, lancer: 0.5, storm: 0.4, catapult: 0.22, elephant: 0.3, mubariz: 0.25 };
const AI_TYPES = [...COMBAT_TYPES, ...AI_TRAINABLE];
const RESEARCH_ORDER = ['steel', 'picks', 'armor', 'bodkin', 'walls', 'barracks', 'focus', 'fire'];

const power = (list) => list.reduce((sum, u) => sum + u.def.power * Math.max(0.2, u.hp / u.maxHp), 0);

// Strength against a particular opposing force: units that counter what they face count for
// more, and units facing their own counters for less.
function effPower(list, vs) {
  if (!vs.length) return power(list);
  const share = {};
  for (const f of vs) share[f.type] = (share[f.type] ?? 0) + 1 / vs.length;
  let sum = 0;
  for (const u of list) {
    let good = 0;
    let bad = 0;
    for (const [t, sh] of Object.entries(share)) {
      if (COUNTERS[t]?.includes(u.type)) good += sh;
      if (COUNTERS[u.type]?.includes(t)) bad += sh;
    }
    sum += u.def.power * Math.max(0.2, u.hp / u.maxHp) * (1 + 0.3 * good - 0.25 * bad);
  }
  return sum;
}

// The plan each side fights to (see the top of this file).
export const PLANS = { ember: 'raid', persian: 'screen', byzantine: 'siege' };
const PLAN_MIX = {
  raid: { blade: 1.2, lancer: 1.3 },
  screen: { shield: 1.45, elephant: 1.4 },
  siege: { shield: 1.4, catapult: 1.7 },
};

export class AIController {
  constructor(game, teamId, cfg) {
    this.game = game;
    this.id = teamId;
    this.cfg = cfg;
    this.t = 0.8 + game.rng.range(0, 0.8);
    this.plan = null;
    this.vote = null;
    this.votes = 0;
    this.regroupUntil = 0;
    this.style = cfg.style ?? null;
    this.nextRaid = 75 + game.rng.range(0, 30);
    this.committed = false; // the screen or the siege has started
    this.seen = {};
    this.seenAt = -99;
    if (this.style === 'screen') game.teams[teamId].rowOffsets = { elephant: 78 }; // elephants behind the spears
  }

  // Tell the other side what is coming, once per plan.
  announce(kind, msg) {
    this.game.emit({ type: 'plan', team: this.id, kind, msg });
  }

  update(dt) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = (this.cfg.think ?? 1.5) * this.game.rng.range(0.8, 1.2);
    this.think();
  }

  think() {
    const g = this.game;
    const team = g.teams[this.id];
    if (team.routed) {
      // A broken army trains nothing and falls back to its walls.
      if (team.stance !== 'defend') g.setStance(this.id, 'defend');
      return;
    }
    const foeId = team.foe;
    const mine = g.units.filter((u) => u.team === this.id && !u.dead);
    const theirs = g.units.filter((u) => u.team === foeId && !u.dead && !u.sheltered);
    const army = mine.filter((u) => u.def.combat && !u.order); // raiders out on a raid are not in the line
    const foeArmy = theirs.filter((u) => u.def.combat);
    const myPower = effPower(army, foeArmy);
    const foeFort = g.teams[foeId].fortress;
    const foePower = effPower(foeArmy, army) + (foeFort?.alive ? 55 * g.teams[foeId].mods.turret : 0);
    // A scout's report of the enemy's make-up, refreshed every few seconds.
    if (g.time - this.seenAt > 8) {
      this.seen = {};
      for (const u of foeArmy) this.seen[u.type] = (this.seen[u.type] ?? 0) + Math.max(1, u.def.pop);
      this.seenAt = g.time;
    }
    const fort = team.fortress;
    const home = fort ? g.frontX(fort) : g.width - 200;
    const threats = foeArmy.filter((u) => team.dir * (u.x - home) < 650);
    const threatPower = power(threats);

    // Economy.
    const miners = mine.filter((u) => u.type === 'miner').length + team.queues.miner.count;
    const home0 = team.fortress?.x ?? g.width - 200;
    const slots = g.mines.filter((m) => m.gold > 0 && Math.abs(m.x - home0) < g.width * 0.56).reduce((s, m) => s + m.cap, 0);
    const targetMiners = Math.min(this.cfg.maxMiners ?? 8, slots, 3 + Math.floor(g.time / 22));
    if (team.allowed.has('miner') && miners < targetMiners && team.queues.miner.count < 2 && (threatPower === 0 || army.length > 2)) {
      g.train(this.id, 'miner');
    }

    // Production.
    if (!this.plan) this.plan = this.choose(army);
    if (this.plan) {
      const res = g.train(this.id, this.plan);
      if (res.ok || res.reason === 'pop' || res.reason === 'locked' || res.reason === 'queue' || res.reason === 'unavailable') {
        this.plan = null;
      } else if (res.reason === 'gold' && threatPower > myPower && UNITS[this.plan].cost > 200 && team.allowed.has('blade')) {
        this.plan = 'blade';
      }
    }

    // Research when rich and safe.
    if (!team.research.active && team.gold > 480 && army.length >= 4 && !threats.length && g.rng.chance(this.cfg.research ?? 0.5)) {
      for (const id of RESEARCH_ORDER) {
        if (g.canResearch(this.id, id).ok) {
          g.research(this.id, id);
          break;
        }
      }
    }

    // Stance.
    let stance;
    const minArmy = this.cfg.minArmy ?? 5;
    const regrouping = g.time < this.regroupUntil;
    // How is the spearhead doing? Compare the units at the front with what they face there.
    let frontOk = true;
    let lead = home;
    if (army.length) lead = army.reduce((b, u) => (team.dir * u.x > team.dir * b ? u.x : b), army[0].x);
    if ((team.stance === 'attack' || team.stance === 'hold') && army.length) {
      const near = army.filter((u) => Math.abs(u.x - lead) < 360);
      const facing = foeArmy.filter((u) => team.dir * (u.x - lead) > -120 && team.dir * (u.x - lead) < 480);
      const atWalls = foeFort?.alive && Math.abs(g.frontX(foeFort) - lead) < 700;
      const local = effPower(facing, near) + (atWalls && !this.siegeLine(team) ? 55 * g.teams[foeId].mods.turret : 0);
      frontOk = effPower(near, facing) >= local * 0.85 || near.length >= army.length * 0.7;
      if (!frontOk) {
        this.regroupUntil = g.time + 18;
        this.committed = false;
      }
    }
    // Falling back regroups on a line part-way home, not all the way to the walls.
    const regroupLine = () => {
      const back = lead - team.dir * 260;
      const minLine = home + team.dir * 320;
      return team.dir * (back - minLine) < 0 ? minLine : back;
    };
    if (threats.length && !(team.stance === 'attack' && myPower > threatPower * 1.6)) stance = 'defend';
    else if ((team.stance === 'attack' || team.stance === 'hold') && !frontOk) stance = team.dir * (lead - home) > 520 ? 'regroup' : 'defend';
    else if (this.style && !regrouping && this.followPlan(team, army, foeArmy, myPower, foePower, home)) stance = this.planStance;
    else if (!regrouping && army.length >= minArmy && myPower >= foePower * (this.cfg.attackRatio ?? 1.3)) stance = 'attack';
    else if (team.stance === 'attack' && myPower >= foePower * 0.8 && army.length >= 3) stance = 'attack';
    else if (myPower < foePower * 0.9 || army.length < 3) stance = 'defend';
    else stance = 'hold';
    if (!regrouping && g.popUsed(this.id) >= team.popCap - 2 && army.length >= 6 && !threats.length) stance = 'attack';

    if (stance !== team.stance) {
      if (this.vote === stance) this.votes++;
      else {
        this.vote = stance;
        this.votes = 1;
      }
      const needed = stance === 'defend' && threats.length ? 1 : 2;
      if (this.votes >= needed) {
        if (stance === 'hold') {
          const mid = g.width / 2;
          g.setHoldX(this.id, this.planHoldX ?? home + (mid - home) * 0.7, true);
        } else if (stance === 'regroup') {
          g.setHoldX(this.id, regroupLine(), true);
        } else {
          g.setStance(this.id, stance);
        }
        this.votes = 0;
      }
    } else {
      this.votes = 0;
      // A plan that holds a line may move it (the Roman shield wall's steps forward).
      if (stance === 'hold' && this.planHoldX != null && team.holdX != null && Math.abs(team.holdX - this.planHoldX) > 20) {
        g.setHoldX(this.id, this.planHoldX, false);
      }
    }
    this.planHoldX = null;

    if (this.style === 'raid') this.raid(team, army, theirs, threats);

    // Shelter miners when raided and outmatched.
    if (this.cfg.abilities !== false) {
      const raided = foeArmy.some((e) => mine.some((m) => m.type === 'miner' && !m.sheltered && Math.abs(m.x - e.x) < 180));
      if (raided && myPower < threatPower * 1.1) g.setMinerMode(this.id, 'shelter');
      else if (team.minerMode === 'shelter' && !threats.length) g.setMinerMode(this.id, 'work');
    }
  }

  // The siege line: where the shield wall must stand for its mangonels to reach the walls.
  siegeLine(team) {
    const g = this.game;
    const foeFort = g.teams[team.foe].fortress;
    if (this.style !== 'siege' || !foeFort?.alive) return null;
    const reach = UNITS.catapult.atk.range - 285 - 30; // the mangonels stand 285 behind the line
    return g.frontX(foeFort) - team.dir * reach;
  }

  // Decide the stance the plan wants this turn. Returns false to fall back on the default
  // logic; otherwise sets this.planStance (and this.planHoldX for a held line).
  followPlan(team, army, foeArmy, myPower, foePower, home) {
    const g = this.game;
    const count = (t) => army.filter((u) => u.type === t).length;
    const ratio = this.cfg.attackRatio ?? 1.3;
    if (this.style === 'screen') {
      const ready = count('elephant') >= 1 && count('shield') >= 3 && army.length >= (this.cfg.minArmy ?? 5);
      if (!ready) {
        if (this.committed && myPower >= foePower * 0.8) return (this.planStance = 'attack', true);
        this.committed = false;
        return false;
      }
      if (myPower >= foePower * ratio * 0.9 || this.committed) {
        if (!this.committed) this.announce('screen', 'The Persian spearmen are screening their war elephants. The whole line is coming.');
        this.committed = true;
        this.planStance = 'attack';
        return true;
      }
      // Form the screen part-way out and wait for the moment.
      this.planStance = 'hold';
      this.planHoldX = home + (g.width / 2 - home) * 0.55;
      return true;
    }
    if (this.style === 'siege') {
      const line = this.siegeLine(team);
      const ready = count('shield') >= 3 && count('catapult') >= 1;
      if (!ready || line == null) {
        this.committed = false;
        return false;
      }
      const foeFort = g.teams[team.foe].fortress;
      // Once the walls are cracking, or the field is clearly won, storm them.
      if (foeFort.hp / foeFort.maxHp < 0.5 || myPower >= foePower * ratio * 1.25) {
        this.planStance = 'attack';
        return true;
      }
      if (!this.committed) {
        if (myPower < foePower * 0.8) return false;
        this.committed = true;
        this.announce('siege', 'The Roman shield wall is advancing with its siege engines.');
      }
      // Step the wall forward while its line holds together, until the mangonels are in range.
      const cur = team.stance === 'hold' && team.holdX != null ? team.holdX : home + team.dir * 300;
      const formed = army.filter((u) => Math.abs(u.slotX - u.x) < 90).length >= army.length * 0.7;
      const next = formed ? cur + team.dir * 90 : cur;
      this.planStance = 'hold';
      this.planHoldX = team.dir * (next - line) > 0 ? line : next;
      return true;
    }
    return false;
  }

  // The outlaws' raids on the miners: pick a few fast fighters, send them, then pull them back.
  raid(team, army, theirs, threats) {
    const g = this.game;
    const out = g.units.some((u) => u.team === this.id && !u.dead && u.order);
    if (out || g.time < this.nextRaid || threats.length || team.stance === 'attack') return;
    const working = theirs.filter((u) => u.type === 'miner' && !u.sheltered);
    if (working.length < 2) return;
    const party = army
      .filter((u) => (u.type === 'blade' || u.type === 'lancer') && u.target == null && !u.order && u.hp > u.maxHp * 0.7)
      .slice(0, 4);
    if (party.length < 2) return;
    for (const u of party) u.order = { kind: 'raid', until: g.time + 28 };
    this.nextRaid = g.time + 80 + g.rng.range(0, 40);
    this.announce('raid', 'Outlaw raiders are slipping round to strike your miners.');
  }

  choose(army) {
    const g = this.game;
    const team = g.teams[this.id];
    const allowed = AI_TYPES.filter((t) => team.allowed.has(t));
    if (!allowed.length) return null;
    const foeCounts = this.seen;
    const ownCounts = {};
    let front = 0;
    let ranged = 0;
    for (const u of army) {
      ownCounts[u.type] = (ownCounts[u.type] ?? 0) + 1;
      if (u.def.ranged) ranged++;
      else front++;
    }
    const weights = allowed.map((t) => {
      let w = (BASE_MIX[t] ?? 0.5) * (PLAN_MIX[this.style]?.[t] ?? 1);
      for (const [ft, n] of Object.entries(foeCounts)) if (COUNTERS[ft]?.includes(t)) w += n * 0.32;
      w /= 1 + (ownCounts[t] ?? 0) * 0.14;
      if (UNITS[t].cost > 250) w *= Math.min(1, 0.3 + g.time / 240);
      if (UNITS[t].ranged && front < ranged * 0.9) w *= 0.55;
      if (t === 'catapult' && (ownCounts.catapult ?? 0) >= 3) w *= 0.2;
      if (t === 'elephant' && (ownCounts.elephant ?? 0) >= 3) w *= 0.2;
      return Math.max(0.02, w);
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = g.rng.next() * total;
    for (let i = 0; i < allowed.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return allowed[i];
    }
    return allowed[allowed.length - 1];
  }
}
