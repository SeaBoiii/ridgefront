// Enemy commander. Uses exactly the same commands as the player (train, stance,
// research, miners) so difficulty comes from economy and decision quality, not cheats,
// apart from the configurable income multiplier on higher difficulties.
//
// Each enemy side also fights to a recognisable plan, announced by your scouts before it
// commits so you have time to answer it (the Makurians mass their archers behind spearmen):
//  - the Sa'alik raid: a few fast swordsmen and riders slip round to cut down your miners,
//    then withdraw before your army can catch them;
//  - the Persians screen: spearmen form up in front of the war elephants, and the whole line
//    commits together once the screen is ready;
//  - the Romans besiege: a braced shield wall walks forward in steps until their mangonels
//    reach your walls, then holds there while the stones fall.
// The AI sees your army's make-up only every few seconds, like a scout's report, and never
// reads what you are training.
//
// On Hard, and against a Veteran or Conqueror in a skirmish, the commander also plays his full
// hand (`tactics`): his riders swing round your line to hunt engines and archers, he spends the
// Resolve he earns (by the same rules as yours) on the war horn, he sends men back for a lost tower,
// and he buys masteries at the Forge.
import { UNITS, COMBAT_TYPES, AI_TRAINABLE, RESEARCH, ALL_RESEARCH } from '../data.mjs';

// Which unit types beat a given unit type.
export const COUNTERS = {
  blade: ['archer', 'storm', 'shield', 'elephant', 'horsearcher'],
  archer: ['lancer', 'blade', 'horsearcher'],
  shield: ['storm', 'catapult', 'ballista'],
  lancer: ['shield', 'blade', 'elephant', 'sapper'],
  storm: ['lancer', 'blade', 'horsearcher'],
  catapult: ['lancer', 'blade', 'horsearcher'],
  cataphract: ['shield', 'storm', 'mubariz', 'ballista'],
  brute: ['storm', 'mubariz', 'catapult', 'ballista'],
  warlord: ['storm', 'shield', 'mubariz', 'ballista'],
  elephant: ['shield', 'archer', 'mubariz', 'ballista', 'horsearcher'],
  mubariz: ['archer', 'lancer', 'horsearcher'],
  sapper: ['blade', 'storm', 'archer'],
  banner: ['archer', 'horsearcher', 'lancer'],
  horsearcher: ['archer', 'lancer', 'cataphract'],
  ballista: ['lancer', 'cataphract', 'storm', 'blade'],
  miner: [],
};

const BASE_MIX = { blade: 1.0, archer: 0.85, shield: 0.55, lancer: 0.5, storm: 0.4, catapult: 0.22, elephant: 0.3, mubariz: 0.25, sapper: 0.28, banner: 0.2, horsearcher: 0.38, ballista: 0.22 };
const AI_TYPES = [...COMBAT_TYPES, ...AI_TRAINABLE];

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
export const PLANS = { ember: 'raid', persian: 'screen', byzantine: 'siege', nubian: 'volley', carthage: 'flank', khorasan: 'steppe' };
const PLAN_MIX = {
  volley: { archer: 1.7, shield: 1.35 },
  raid: { blade: 1.2, lancer: 1.3 },
  screen: { shield: 1.45, elephant: 1.4 },
  siege: { shield: 1.4, catapult: 1.7 },
  flank: { lancer: 1.5, archer: 1.35, shield: 1.25 },
  steppe: { horsearcher: 1.75, lancer: 1.25, ballista: 1.35 },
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

    // The Forge. Now and then, with a steady army and nothing at the gates, set coin aside for
    // a project (it would otherwise spend every coin on soldiers), and buy it once it is saved.
    // A threat or a long wait calls the saving off.
    if (this.saving && (threats.length || g.time > this.saving.until || team.research.active)) this.saving = null;
    if (!this.saving && !team.research.active && army.length >= 5 && !threats.length && g.time > 60 && g.time > (this.forgeNext ?? 0)) {
      this.forgeNext = g.time + 20;
      if (g.rng.chance(this.cfg.research ?? 0.5)) {
        const id = this.pickResearch(army);
        if (id) this.saving = { id, until: g.time + 30 };
      }
    }
    let saving = false;
    if (this.saving) {
      const res = g.research(this.id, this.saving.id);
      if (res.ok || res.reason !== 'gold') this.saving = null;
      else saving = true;
    }

    // Production (paused while saving for the Forge). When booming, allow a second parallel queue pick.
    if (!this.plan && !saving) this.plan = this.choose(army);
    if (this.plan && !saving) {
      const res = g.train(this.id, this.plan);
      if (res.ok || res.reason === 'pop' || res.reason === 'locked' || res.reason === 'queue' || res.reason === 'unavailable') {
        this.plan = null;
        if (res.ok && team.gold > 320) {
          const extra = this.choose(army);
          if (extra) g.train(this.id, extra);
        }
      } else if (res.reason === 'gold' && threatPower > myPower && UNITS[this.plan].cost > 200 && team.allowed.has('blade')) {
        this.plan = 'blade';
      }
    }

    // Tactical formation adaptation: spread against heavy AoE (Naffatun / Mangonels), tighten shield lines vs arrows/cavalry.
    const foeSplash = (this.seen.storm ?? 0) + (this.seen.catapult ?? 0);
    const foePoke = (this.seen.archer ?? 0) + (this.seen.lancer ?? 0) + (this.seen.cataphract ?? 0);
    const myShields = army.filter((u) => u.type === 'shield').length;
    const wantForm = foeSplash >= 4 ? 'loose' : (myShields >= 3 && foePoke >= 4) ? 'tight' : 'normal';
    if (team.formationMode !== wantForm) g.setFormation(this.id, wantForm);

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
    // No dent in their walls for a long while: stop trading blows at the centre and commit to a
    // push on the walls, as long as the army is not clearly outmatched. (Long matches used to
    // stall for half an hour with both citadels untouched.)
    if (this.foeFortHp == null || (foeFort && foeFort.hp < this.foeFortHp - 1)) this.lastDent = g.time;
    this.foeFortHp = foeFort?.hp ?? null;
    // Campaign battles are paced by their scripts, so their commanders wait longer before forcing it.
    const patience = (g.mode === 'campaign' ? 240 : 150) - (g.siege?.stage ? 60 : 0);
    // Missions (hold, escort, protect...) have their own pacing and objectives: not there.
    const stuck = !g.objective && g.time > 150 && g.time - (this.lastDent ?? 0) > patience;
    // A cautious commander (Recruit) still wants an edge before forcing it; a bold one does not.
    const forceAt = Math.max(0.75, (this.cfg.attackRatio ?? 1.3) * 0.8);
    if (stuck && !threats.length && army.length >= minArmy && myPower >= foePower * forceAt) {
      stance = 'attack';
      this.regroupUntil = 0;
    }
    const full = g.popUsed(this.id) >= team.popCap - 2 || (team.soldierCap != null && g.soldierPop(this.id) >= team.soldierCap - 1);
    if (!regrouping && full && army.length >= (team.soldierCap != null ? 4 : 6) && !threats.length) stance = 'attack';
    // Contest the center Waystation in Skirmish when the army is ready.
    if (g.waystation && !threats.length && !regrouping && stance === 'hold' && g.time > 25 && army.length >= 3
      && g.waystation.owner !== this.id && myPower >= foePower * 0.82 && this.planHoldX == null) {
      this.planHoldX = g.waystation.x - team.dir * 30;
    }
    // Capture Coastal Signal Towers to silence offshore Greek Fire galleys.
    if (g.feat?.coast && !g.feat.coast.silenced && this.id === 'player' && !threats.length && !regrouping && stance === 'hold' && army.length >= 4 && myPower >= foePower * 0.85) {
      const nextTower = g.feat.coast.towers.find((tw) => tw.owner !== 'player');
      if (nextTower) this.planHoldX = nextTower.x + 10;
    }
    // Seize High-Ground Ridge terraces when unthreatened.
    if (g.feat?.ridges?.length && !threats.length && !regrouping && stance === 'hold' && army.length >= 3 && myPower >= foePower * 0.82 && this.planHoldX == null) {
      const r = g.feat.ridges[0];
      this.planHoldX = (r.a + r.b) / 2;
    }
    // Avoid parking a cavalry-heavy hold line inside Fihl's flooded mud.
    if (g.feat?.mud?.on && stance === 'hold' && this.planHoldX != null) {
      const mountedN = army.filter((u) => u.def.charge || u.def.mount || u.def.beast).length;
      if (mountedN >= army.length * 0.35) {
        for (const [za, zb] of g.feat.mud.zones) {
          if (this.planHoldX >= za && this.planHoldX <= zb) {
            this.planHoldX = team.dir > 0 ? za - 45 : zb + 45;
          }
        }
      }
    }
    // A mission objective overrides the usual plan (see sim/objectives.mjs).
    const ov = threats.length && this.id === 'enemy' ? null : this.objectiveStance(team, army, myPower, foePower, home);
    if (ov) {
      stance = ov.stance;
      if (ov.holdX != null) this.planHoldX = ov.holdX;
    }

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
    if (this.cfg.abilities !== false) this.sally(team, army, foeArmy);
    if (this.cfg.tactics) this.tactics(team, army, foeArmy, threats, lead);

    // Shelter miners when raided and outmatched.
    if (this.cfg.abilities !== false) {
      const raided = foeArmy.some((e) => mine.some((m) => m.type === 'miner' && !m.sheltered && Math.abs(m.x - e.x) < 180));
      if (raided && myPower < threatPower * 1.1) g.setMinerMode(this.id, 'shelter');
      else if (team.minerMode === 'shelter' && !threats.length) g.setMinerMode(this.id, 'work');
    }
  }

  // Engines that pound the walls out of the tower's reach, with too few soldiers to guard them,
  // are gone for: the fastest men and riders gather, and three seconds later the gates open.
  sally(team, army, foeArmy) {
    const g = this.game;
    const wall = g.wallX(team);
    if (wall == null) return;
    if (this.sallyPrep) {
      if (g.time < this.sallyPrep.at) return;
      const party = this.sallyPrep.ids.map((id) => g.unitMap.get(id)).filter((u) => u && !u.dead && !u.order);
      this.sallyPrep = null;
      this.nextSally = g.time + 30;
      if (party.length < 2) return;
      for (const u of party) u.order = { kind: 'sally', until: g.time + 24, flank: !!(u.def.charge || u.def.mount) };
      return;
    }
    if (g.time < (this.nextSally ?? 0) || team.stance === 'attack') return;
    const out = (u) => team.dir * (u.x - wall);
    const engines = foeArmy.filter((u) => u.def.armor === 'engine' && out(u) < u.def.atk.range + 60);
    if (!engines.length) return;
    const far = engines.reduce((s, u) => s + out(u), 0) / engines.length;
    const escort = foeArmy.filter((u) => u.def.armor !== 'engine' && out(u) < far + 160);
    const party = army
      .filter((u) => !u.def.ranged && !u.def.commander && !u.chain && !u.sheltered && u.hp > u.maxHp * 0.4)
      .sort((a, b) => b.def.speed - a.def.speed || a.id - b.id)
      .slice(0, 6);
    if (party.length < 2 || power(party) < power(escort) * (this.cfg.tactics ? 0.8 : 1.1)) return;
    this.sallyPrep = { at: g.time + 3, ids: party.map((u) => u.id) };
    this.announce('sally', 'The gates open! They are coming out for your siege engines. Guard them!');
  }

  // The full hand: things you can do too, that an easier commander never does.
  tactics(team, army, foeArmy, threats, lead) {
    const g = this.game;
    // Riders round the line. They gather first (your scouts see it, the first time), then ride.
    if (this.strikeAt != null) {
      if (g.time >= this.strikeAt) {
        this.strikeAt = null;
        this.nextStrike = g.time + 40 + g.rng.range(0, 15);
        g.raidCavalry(this.id);
      }
    } else if (g.time >= (this.nextStrike ?? 50)) {
      const engines = foeArmy.filter((u) => u.def.armor === 'engine').length;
      const soft = foeArmy.filter((u) => u.type === 'archer' || u.type === 'storm' || u.type === 'horsearcher' || u.type === 'banner').length;
      const riders = army.filter((u) => (u.def.charge || u.def.mount) && !u.def.commander && !u.chain && u.hp > u.maxHp * 0.5);
      // While your line has its hands full with his.
      const busy = foeArmy.filter((u) => Math.abs(u.x - lead) < 260).length >= 3;
      if ((engines >= 1 || soft >= 4) && riders.length >= 2 && busy) {
        this.strikeAt = g.time + 4;
        if (!this.struck) this.announce('strike', engines ? 'Enemy riders are swinging round to reach your engines. Guard them!' : 'Enemy riders are swinging round to reach your archers. Guard them!');
        this.struck = true;
      }
    }
    // A lost signal tower: three men go back for it, and stay to hold it.
    const coast = g.feat?.coast;
    if (coast && !coast.silenced) {
      const lost = coast.towers.find((tw) => tw.owner === 'player');
      const party = army.concat(g.units.filter((u) => u.team === this.id && !u.dead && u.order?.kind === 'guard'));
      if (!lost) for (const u of party) if (u.order?.kind === 'guard') u.order = { kind: 'return' };
      if (lost && !threats.length && army.length >= 7 && !party.some((u) => u.order?.kind === 'guard')) {
        for (const u of army.filter((v) => (v.type === 'blade' || v.type === 'shield') && !v.chain).slice(0, 3)) u.order = { kind: 'guard', x: lost.x };
      }
    }
    // The war horn.
    if (g.time < 75 || g.time < (this.nextHorn ?? 0) || !foeArmy.length) return;
    const charge = team.resolve ?? 0;
    const horn = (id, x) => {
      if (g.useResolveOrder(this.id, id, x).ok) this.nextHorn = g.time + 20;
    };
    const near = foeArmy.filter((u) => Math.abs(u.x - lead) < 420);
    // Help at the gate when hard pressed; arrows where you stand thickest; else heart for a fight.
    if (charge >= 100 && threats.length >= Math.max(3, army.length * 0.7)) return horn('vanguard');
    if (charge >= 75) {
      let best = null;
      let most = 0;
      for (const u of near) {
        const n = near.filter((v) => Math.abs(v.x - u.x) < 80).length;
        if (n > most) [best, most] = [u, n];
      }
      if (most >= 6) return horn('barrage', best.x);
    }
    if (charge >= 90 && near.length >= 4 && army.filter((u) => Math.abs(u.x - lead) < 420).length >= 4) horn('rally');
  }

  // How a commander plays a mission objective. The enemy contests a position you must hold;
  // the player's side (the autoplayer used in tests and the title screen) plays every kind.
  objectiveStance(team, army, myPower, foePower, home) {
    const g = this.game;
    const st = g.objective;
    if (!st || st.done || st.failed) return null;
    const o = st.def;
    const mid = st.zone ? (st.zone[0] + st.zone[1]) / 2 : null;
    if (this.id === 'enemy') {
      if (st.kind === 'hold' && team.stance !== 'attack') return { stance: 'hold', holdX: mid + 60 };
      // A feigned retreat works on a commander who sees a beaten foe: when the other side falls
      // back to its walls, he comes out after it.
      if (st.kind === 'lure' && st.phase === 0) {
        if (st.provoked && army.length >= 6 && g.teams[team.foe].stance === 'defend') return { stance: 'attack' };
        const ef = team.fortress;
        return ef?.alive ? { stance: 'hold', holdX: g.frontX(ef) + team.dir * 220 } : null;
      }
      return null;
    }
    const strong = myPower >= foePower * 0.8 && army.length >= 3;
    const mine = (pred) => g.units.filter((u) => u.team === this.id && !u.dead && pred(u));
    switch (st.kind) {
      case 'hold':
        return strong ? { stance: 'hold', holdX: mid } : null;
      case 'escort': {
        const escorts = mine((u) => u.def.objective);
        if (o.to === 'enemy') {
          const lead = escorts.length ? Math.max(...escorts.map((u) => u.x)) : home;
          return myPower >= foePower * 1.1 ? { stance: 'attack' } : { stance: 'hold', holdX: lead + 140 };
        }
        const far = escorts.length ? Math.max(...escorts.map((u) => u.x)) : st.fromX;
        return { stance: 'hold', holdX: Math.max(far + 150, home + 380) };
      }
      case 'rescue': {
        if (st.phase === 0) return strong ? { stance: 'hold', holdX: st.x + 110 } : null;
        const freed = mine((u) => u.type === 'captive');
        const far = freed.length ? Math.max(...freed.map((u) => u.x)) : home;
        return { stance: 'hold', holdX: Math.max(far + 150, home + 380) };
      }
      case 'protect': {
        const wagons = mine((u) => u.type === 'wagon');
        const far = wagons.length ? Math.max(...wagons.map((u) => u.x)) : home;
        return { stance: 'hold', holdX: far + 150 };
      }
      case 'survive':
        return { stance: 'defend' };
      case 'lure':
        // Show yourself before their works with a strong enough army, then fall back.
        if (st.phase === 0 && !st.provoked) return army.length >= 10 ? { stance: 'attack' } : { stance: 'defend' };
        return st.phase === 0 ? { stance: 'defend' } : { stance: 'attack' };
      case 'beacons': {
        // Guard a beacon being put out, else push the light on to the next one.
        const threat = st.beacons.find((b) => b.lit && b.d > 0);
        if (threat) return { stance: 'hold', holdX: threat.x + 20 };
        const next = st.beacons.find((b) => !b.lit);
        const lit = st.beacons.filter((b) => b.lit);
        if (next && strong) return { stance: 'hold', holdX: next.x + 30 };
        return lit.length ? { stance: 'hold', holdX: lit[lit.length - 1].x + 20 } : { stance: 'defend' };
      }
      case 'chains': {
        // Khalid's feint: meet approaching chains and fall back ahead of them so they tire; strike when exhausted.
        const blocks = g.feat?.blocks?.filter((b) => !b.broken) ?? [];
        if (blocks.some((b) => b.tired) && myPower >= foePower * 0.6) return { stance: 'attack' };
        if (!blocks.length) return strong ? { stance: 'attack' } : { stance: 'defend' };
        const lead = blocks.reduce((a, b) => (b.x < a.x ? b : a));
        const stop = g.feat?.chainMin ?? home + 400;
        if (lead.x > stop + 40) return { stance: 'hold', holdX: Math.max(home + 160, lead.x - 320) };
        return strong ? { stance: 'attack' } : { stance: 'defend' };
      }
      case 'trap': {
        if (st.phase === 0) {
          const pf = team.fortress;
          if (st.charge >= 0.9 || (pf && pf.hp / pf.maxHp < 0.55 && g.time >= (o.minAt ?? 30))) g.springTrap(this.id);
          return { stance: 'hold', holdX: g.width * 0.36 };
        }
        return { stance: 'attack' };
      }
      case 'wells': {
        const w = st.wells[st.next] ?? st.wells[st.wells.length - 1];
        const water = g.feat?.water?.level ?? 100;
        const prev = st.wells[st.next - 1];
        // Thirsty and weak: go back and drink first.
        // Strong enough for the men at the next well (not the whole outlaw camp)?
        const mine = army.length;
        const there = g.units.filter((u) => u.team !== this.id && !u.dead && u.def.combat && Math.abs(u.x - w.x) < 380).length;
        // Thirst forces the march: when the skins run low, go even at even odds.
        const ready = mine >= Math.max(5, there * (water < 45 ? 0.85 : 1.2));
        if (prev && water < 30 && !ready) return { stance: 'hold', holdX: prev.x + 20 };
        return ready || st.next >= st.wells.length ? { stance: 'hold', holdX: w.x + 20 } : prev ? { stance: 'hold', holdX: prev.x + 20 } : { stance: 'defend' };
      }
      case 'resolve': {
        if (st.relief?.phase === 1) {
          const rel = st.relief.ids.map((id) => g.unitMap.get(id)).filter((u) => u && !u.dead);
          if (rel.length) return { stance: 'hold', holdX: Math.min(...rel.map((u) => u.x)) - 40 };
        }
        const next = st.posts.find((p) => p.owner !== 'player');
        const held = st.posts.filter((p) => p.owner === 'player');
        if (next && strong) return { stance: 'hold', holdX: next.x + 20 };
        return held.length ? { stance: 'hold', holdX: held[held.length - 1].x } : { stance: 'defend' };
      }
      default:
        return null;
    }
  }

  // The siege line: where the shield wall must stand for its mangonels to reach the walls,
  // staying outside the enemy tower's range (including Watchmen) whenever possible.
  siegeLine(team) {
    const g = this.game;
    const foeFort = g.teams[team.foe].fortress;
    if (this.style !== 'siege' || !foeFort?.alive) return null;
    const catRange = g.defOf(team, 'catapult').atk.range;
    const foeTower = 600 * g.teams[team.foe].mods.turretRange;
    const ideal = Math.max(catRange - 285 - 30, foeTower - 245);
    const reach = Math.min(catRange - 295, ideal);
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
    if (this.style === 'volley') {
      // The Makurian archers mass behind their spearmen, out of reach, and only come on once
      // the arrows have done their work.
      const ready = count('archer') >= 6 && count('shield') >= 2;
      if (!ready) return false;
      if (!this.committed) {
        this.committed = true;
        this.announce('volley', 'The Makurian archers have formed their line. Their arrows will find you at long range.');
      }
      if (myPower >= foePower * ratio * 1.1) {
        this.planStance = 'attack';
        return true;
      }
      this.planStance = 'hold';
      this.planHoldX = home + (g.width / 2 - home) * 0.6;
      return true;
    }
    if (this.style === 'flank') {
      // Carthage holds a disciplined shield-and-skirmisher center while Numidian horse sweep forward.
      const ready = count('lancer') >= 2 && (count('shield') >= 2 || count('archer') >= 3);
      if (!ready) return false;
      if (!this.committed) {
        this.committed = true;
        this.announce('flank', 'Exarchate shields and Numidian horse are advancing together.');
      }
      if (myPower >= foePower * ratio * 0.95) {
        this.planStance = 'attack';
        return true;
      }
      this.planStance = 'hold';
      this.planHoldX = home + (g.width / 2 - home) * 0.65;
      return true;
    }
    if (this.style === 'steppe') {
      // Khorasan masses Steppe Horse Archers and Heavy Ballistae behind iron-clad Sogdian foot.
      const ready = (count('horsearcher') + count('archer')) >= 4 && (count('shield') + count('lancer')) >= 2;
      if (!ready) return false;
      if (!this.committed) {
        this.committed = true;
        this.announce('steppe', 'Sogdian horse archers and torsion ballistae are wheeling into range.');
      }
      if (myPower >= foePower * ratio * 1.0) {
        this.planStance = 'attack';
        return true;
      }
      this.planStance = 'hold';
      this.planHoldX = home + (g.width / 2 - home) * 0.62;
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
    // A raid is seen gathering before it rides: the scouts warn, and six seconds later the riders
    // go (if they are still fit and free), so there is time to shelter the miners or meet them.
    if (this.raidPrep) {
      if (g.time < this.raidPrep.at) return;
      const party = this.raidPrep.ids.map((id) => g.unitMap.get(id)).filter((u) => u && !u.dead && !u.order && u.hp > u.maxHp * 0.5);
      this.raidPrep = null;
      if (party.length < 2 || threats.length) return;
      for (const u of party) u.order = { kind: 'raid', until: g.time + 28 };
      this.announce('raid', 'The raiders ride for your miners!');
      return;
    }
    const out = g.units.some((u) => u.team === this.id && !u.dead && u.order);
    if (out || g.time < this.nextRaid || threats.length || team.stance === 'attack') return;
    const working = theirs.filter((u) => u.type === 'miner' && !u.sheltered);
    if (working.length < 2) return;
    const party = army
      .filter((u) => (u.type === 'blade' || u.type === 'lancer') && u.target == null && !u.order && u.hp > u.maxHp * 0.7)
      .slice(0, 4);
    if (party.length < 2) return;
    this.raidPrep = { at: g.time + 6, ids: party.map((u) => u.id) };
    this.nextRaid = g.time + 80 + g.rng.range(0, 40);
    this.announce('raidSoon', 'Scouts: outlaw riders are gathering to slip round and strike your miners.');
  }

  // The Forge project that helps most now: upgrades for the soldiers that make up most of the
  // army's strength, the War Camp when the army is near its limit, ramparts when the walls are
  // hurt, and the economy early on. Like the player, it can only afford a few in a battle.
  pickResearch(army) {
    const g = this.game;
    const team = g.teams[this.id];
    const weight = {};
    let total = 0;
    for (const u of army) {
      weight[u.type] = (weight[u.type] ?? 0) + u.def.power;
      total += u.def.power;
    }
    const fort = team.fortress;
    let best = null;
    let bestScore = 0.12;
    // A master smith's work (the capstones) once what it builds on is done.
    for (const r of this.cfg.tactics ? ALL_RESEARCH : RESEARCH) {
      const chk = g.canResearch(this.id, r.id);
      if (!chk.ok && chk.reason !== 'gold') continue;
      let score = 0;
      for (const t of r.for ?? []) score += (weight[t] ?? 0) / (total || 1);
      if (r.id === 'barracks') score = g.popUsed(this.id) >= team.popCap - 4 ? 0.9 : 0.1;
      if (r.id === 'walls') score = fort ? (1 - fort.hp / fort.maxHp) * 1.2 : 0;
      if (r.id === 'watch') score = fort && fort.hp / fort.maxHp < 0.8 ? 0.35 : 0.08;
      if (r.id === 'picks') score = g.time < 150 ? 0.5 : 0.15;
      // A little cheaper is a little better; ties go to the earlier entry.
      score *= 1 + (400 - r.cost) / 2000;
      if (score > bestScore) {
        bestScore = score;
        best = r.id;
      }
    }
    return best;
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
    const hasTrench = g.feat?.trenches?.some((tr) => tr.intact && tr.team !== this.id);
    const hasRidge = !!g.feat?.ridges?.length;
    const weights = allowed.map((t) => {
      let w = (BASE_MIX[t] ?? 0.5) * (PLAN_MIX[this.style]?.[t] ?? 1);
      for (const [ft, n] of Object.entries(foeCounts)) if (COUNTERS[ft]?.includes(t)) w += n * 0.32;
      if (hasTrench && t === 'sapper') w *= 2.2;
      if (hasTrench && (t === 'catapult' || t === 'ballista')) w *= 1.45;
      if (hasRidge && (t === 'archer' || t === 'horsearcher')) w *= 1.2;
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
