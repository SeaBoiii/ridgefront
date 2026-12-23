// How a battle feels, in numbers: campaign battles fought by three ordinary players.
//
//   node scripts/feel.mjs [seeds] [players] [difficulty] [battle ids]
//   node scripts/feel.mjs 3 casual,bold,careful normal 20,26,3
//
// A player mines first, trains a mixed army in turn, attacks with 8 soldiers (casual), 5 (bold) or
// 12 (careful), falls back when most are gone, and does what the briefing asks. No Forge, no war
// horn, no soldier commanded in person: somebody who has not learnt the finer points.
//
// The columns are what to watch when a rule changes:
//   won     battles won (a battle is stopped after 15 minutes)
//   time    seconds a battle lasts            first   seconds to the first blow
//   idle%   of the battle with no blow for 6 s
//   swings  how often the stronger side changes
//   mop     seconds from a hopeless lead (three to one) to the victory
//   stood%  of an attacking army's time in range of the tower spent doing nothing
//   gate%   of the player's dead who fell within 12 s of leaving the gate
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { Game } from '../src/sim/game.mjs';
import { AIController } from '../src/sim/ai.mjs';
import { CAMPAIGN, UNITS } from '../src/data.mjs';

const ATTACK_WITH = { casual: 8, bold: 5, careful: 12 };
const TRAINS = ['blade', 'archer', 'shield', 'blade', 'archer', 'lancer', 'storm', 'mubariz', 'catapult', 'banner', 'horsearcher', 'ballista'];
const TOWER = 600;

function play({ player, level, seed, difficulty }) {
  const g = new Game({ mode: 'campaign', level, seed, campaignDiff: difficulty });
  const me = g.teams.player;
  const pool = TRAINS.filter((t) => me.allowed.has(t));
  const briefing = new AIController(g, 'player', {}); // reads the objective, as a person would
  const hp = new Map();
  const born = new Map();
  let next = 0;
  let first = null;
  let quiet = 0;
  let idle = 0;
  let lead = 0;
  let swings = 0;
  let decided = null;
  let deaths = 0;
  let atGate = 0;
  let inRange = 0;
  let stood = 0;
  const strength = (team) => g.army(team).reduce((s, u) => s + (u.def.power * u.hp) / u.maxHp, 0);

  for (let tick = 0; tick < 9000 && g.status === 'playing'; tick++) {
    g.tick(0.1);
    for (const e of g.drainEvents()) {
      if (e.team !== 'player') continue;
      if (e.type === 'trained') born.set(e.id, g.time);
      if (e.type === 'death' && UNITS[e.utype]?.combat) {
        deaths++;
        if (g.time - (born.get(e.id) ?? -99) < 12) atGate++;
      }
    }
    let blow = false;
    for (const u of g.units) {
      if (!u.def.combat || u.dead) continue;
      if (u.hp < (hp.get(u.id) ?? 0) - 0.01) blow = true;
      hp.set(u.id, u.hp);
      const team = g.teams[u.team];
      const wall = g.teams[team.foe].fortress;
      if (wall?.alive && team.stance === 'attack' && !u.def.hero && team.dir * (g.frontX(wall) - u.x) < TOWER) {
        inRange++;
        if (u.target == null && !u.atk && u.moving < 5 && u.stun <= 0) stood++;
      }
    }
    if (blow) {
      first ??= g.time;
      quiet = 0;
    } else {
      quiet += 0.1;
      if (quiet > 6) idle += 0.1;
    }
    if (tick % 10) continue;

    const mine = strength('player');
    const theirs = strength('enemy');
    const now = mine > theirs * 1.35 ? 1 : theirs > mine * 1.35 ? -1 : lead;
    if (now !== lead) {
      if (lead) swings++;
      lead = now;
    }
    if (mine > theirs * 3 && mine > 600) decided ??= g.time;
    else decided = null;

    // The player's own decisions, once a second.
    const army = g.army('player').length;
    const miners = g.count('player', 'miner');
    if (me.allowed.has('miner') && miners < 7 && (miners < 4 || army >= 3)) g.train('player', 'miner');
    else {
      const r = g.train('player', pool[next % pool.length]);
      if (r.ok || (r.reason !== 'gold' && r.reason !== 'pop')) next++;
    }
    const enough = ATTACK_WITH[player];
    let stance = army >= enough ? 'attack' : army < enough * 0.4 ? 'defend' : me.stance;
    let holdX = null;
    const asked = g.objective && briefing.objectiveStance(me, g.army('player'), mine, theirs, g.frontX(me.fortress));
    if (asked) {
      stance = asked.stance;
      holdX = asked.holdX ?? null;
    }
    if (stance === 'hold' && holdX != null) {
      if (me.stance !== 'hold' || Math.abs((me.holdX ?? 0) - holdX) > 30) g.setHoldX('player', holdX);
    } else if (stance !== me.stance) g.setStance('player', stance);
  }
  const won = g.status === 'victory';
  return { won, time: g.time, first: first ?? g.time, idle, swings, mop: won && decided != null ? g.time - decided : null, deaths, atGate, inRange, stood };
}

if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage({ ...job, r: play(job) }));
} else {
  const [seeds = '1', players = 'casual', difficulty = 'normal', ids = ''] = process.argv.slice(2);
  const only = ids ? ids.split(',').map(Number) : null;
  const jobs = [];
  for (const player of players.split(',')) {
    if (!ATTACK_WITH[player]) throw new Error(`Unknown player "${player}": ${Object.keys(ATTACK_WITH).join(', ')}`);
    for (const l of CAMPAIGN) {
      if (only && !only.includes(l.id)) continue;
      for (let seed = 1; seed <= Number(seeds); seed++) jobs.push({ player, level: l.id, seed, difficulty });
    }
  }
  const done = [];
  let n = 0;
  const workers = Math.max(1, Math.min(jobs.length, Number(process.env.JOBS) || availableParallelism()));
  await Promise.all(Array.from({ length: workers }, () => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url));
    const give = () => (n < jobs.length ? w.postMessage(jobs[n++]) : w.terminate().then(resolve));
    w.on('message', (m) => { done.push(m); give(); });
    w.on('error', reject);
    give();
  })));

  const sum = (rs, k) => rs.reduce((s, r) => s + (r[k] ?? 0), 0);
  const cols = {
    won: (rs) => `${sum(rs, 'won')}/${rs.length}`,
    time: (rs) => (sum(rs, 'time') / rs.length).toFixed(0),
    first: (rs) => (sum(rs, 'first') / rs.length).toFixed(0),
    'idle%': (rs) => ((100 * sum(rs, 'idle')) / sum(rs, 'time')).toFixed(0),
    swings: (rs) => (sum(rs, 'swings') / rs.length).toFixed(1),
    mop: (rs) => { const m = rs.filter((r) => r.mop != null); return m.length ? (sum(m, 'mop') / m.length).toFixed(0) : '-'; },
    'stood%': (rs) => ((100 * sum(rs, 'stood')) / Math.max(1, sum(rs, 'inRange'))).toFixed(0),
    'gate%': (rs) => ((100 * sum(rs, 'atGate')) / Math.max(1, sum(rs, 'deaths'))).toFixed(0),
  };
  const row = (name, cells) => console.log(name.padEnd(30) + cells.map((c) => String(c).padStart(8)).join(''));
  for (const player of players.split(',')) {
    const mine = done.filter((d) => d.player === player);
    console.log(`\n${player}, ${difficulty}`);
    row('', Object.keys(cols));
    CAMPAIGN.forEach((l, i) => {
      const rs = mine.filter((d) => d.level === l.id).map((d) => d.r);
      if (rs.length) row(`${i + 1}. ${l.name}`, Object.values(cols).map((f) => f(rs)));
    });
    row('all', Object.values(cols).map((f) => f(mine.map((d) => d.r))));
  }
}
