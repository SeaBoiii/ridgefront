// Enemy commander. Uses exactly the same commands as the player (train, stance,
// research, miners) so difficulty comes from economy and decision quality, not cheats,
// apart from the configurable income multiplier on higher difficulties.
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
    const army = mine.filter((u) => u.def.combat);
    const foeArmy = theirs.filter((u) => u.def.combat);
    const myPower = power(army);
    const foeFort = g.teams[foeId].fortress;
    const foePower = power(foeArmy) + (foeFort?.alive ? 55 * g.teams[foeId].mods.turret : 0);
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
    if (!this.plan) this.plan = this.choose(foeArmy, army);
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
    if (team.stance === 'attack' && army.length) {
      const lead = army.reduce((b, u) => (team.dir * u.x > team.dir * b ? u.x : b), army[0].x);
      const near = army.filter((u) => Math.abs(u.x - lead) < 360);
      const facing = foeArmy.filter((u) => team.dir * (u.x - lead) > -120 && team.dir * (u.x - lead) < 480);
      const atWalls = foeFort?.alive && Math.abs(g.frontX(foeFort) - lead) < 700;
      const local = power(facing) + (atWalls ? 55 * g.teams[foeId].mods.turret : 0);
      frontOk = power(near) >= local * 0.85 || near.length >= army.length * 0.7;
      if (!frontOk) this.regroupUntil = g.time + 18;
    }
    if (threats.length && !(team.stance === 'attack' && myPower > threatPower * 1.6)) stance = 'defend';
    else if (team.stance === 'attack' && !frontOk) stance = 'defend';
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
          g.setHoldX(this.id, home + (mid - home) * 0.7, true);
        } else {
          g.setStance(this.id, stance);
        }
        this.votes = 0;
      }
    } else {
      this.votes = 0;
    }

    // Shelter miners when raided and outmatched.
    if (this.cfg.abilities !== false) {
      const raided = foeArmy.some((e) => mine.some((m) => m.type === 'miner' && !m.sheltered && Math.abs(m.x - e.x) < 180));
      if (raided && myPower < threatPower * 1.1) g.setMinerMode(this.id, 'shelter');
      else if (team.minerMode === 'shelter' && !threats.length) g.setMinerMode(this.id, 'work');
    }
  }

  choose(foeArmy, army) {
    const g = this.game;
    const team = g.teams[this.id];
    const allowed = AI_TYPES.filter((t) => team.allowed.has(t));
    if (!allowed.length) return null;
    const foeCounts = {};
    for (const u of foeArmy) foeCounts[u.type] = (foeCounts[u.type] ?? 0) + Math.max(1, u.def.pop);
    const ownCounts = {};
    let front = 0;
    let ranged = 0;
    for (const u of army) {
      ownCounts[u.type] = (ownCounts[u.type] ?? 0) + 1;
      if (u.def.ranged) ranged++;
      else front++;
    }
    const weights = allowed.map((t) => {
      let w = BASE_MIX[t] ?? 0.5;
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
