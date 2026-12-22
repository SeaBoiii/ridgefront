// Do your choices matter? Plays whole battles with bots that each follow one crude rule (only
// Swordsmen, only Mangonels, a bit of everything...), with no Forge, no orders and no hero.
// One kind of soldier should not win the war: if a single-unit bot beats the mixed one, that unit
// is too strong; if Hard changes nothing, Hard is not hard. `auto` is the game's own autoplayer.
//
//   node scripts/strategies.mjs campaign [seeds=2] [story|normal|hard] [bot,bot...]
//   node scripts/strategies.mjs skirmish [seeds=2] [recruit,soldier,veteran,warlord] [bot,bot...]
//   TWEAK='{"storm.atk.dmg": 24}' node scripts/strategies.mjs ...     try numbers without editing the game
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import os from 'node:os';
import { Game } from '../src/sim/game.mjs';
import { CAMPAIGN, DIFFICULTIES, FACTIONS, UNITS } from '../src/data.mjs';

for (const [path, value] of Object.entries(JSON.parse(process.env.TWEAK ?? '{}'))) {
  const keys = path.split('.');
  const last = keys.pop();
  keys.reduce((o, k) => o[k], UNITS)[last] = value;
}

const ALL = ['blade', 'archer', 'shield', 'lancer', 'storm', 'mubariz', 'catapult', 'banner', 'horsearcher', 'ballista', 'sapper'];
// mix: what it trains, in turn; at: the army size it attacks with (and falls back below 40% of).
const BOTS = {
  auto: { auto: true }, mix: { mix: ALL, at: 8 }, noengines: { mix: ALL.filter((t) => t !== 'catapult' && t !== 'ballista'), at: 8 },
  engines: { mix: ['catapult', 'ballista'], at: 5 }, escorted: { mix: ['shield', 'archer', 'catapult', 'ballista'], at: 6 },
  ...Object.fromEntries(ALL.filter((t) => t !== 'banner' && t !== 'sapper').map((t) => [t, { mix: [t], at: ['blade', 'archer'].includes(t) ? 8 : ['ballista', 'catapult'].includes(t) ? 5 : 6 }])),
};
const CAP = 900;

function play(bot, opts) {
  const b = BOTS[bot];
  const g = new Game(b.auto ? { ...opts, autoplayer: true } : opts);
  const me = g.teams.player;
  const pool = (b.mix ?? []).filter((t) => me.allowed.has(t));
  if (!b.auto && !pool.length) return null;
  for (let k = 0, i = 0; k < CAP * 10 && g.status === 'playing'; k++) {
    g.tick(0.1);
    g.drainEvents();
    if (b.auto || k % 10) continue;
    const army = g.army('player').filter((u) => !u.dead && u.def.combat).length;
    const miners = g.count('player', 'miner');
    if (me.allowed.has('miner') && miners < 7 && (miners < 4 || army >= 3)) g.train('player', 'miner');
    else {
      const r = g.train('player', pool[i % pool.length]);
      if (r.ok || (r.reason !== 'gold' && r.reason !== 'pop')) i++;
    }
    const stance = army >= b.at ? 'attack' : army < b.at * 0.4 ? 'defend' : me.stance;
    if (stance !== me.stance) g.setStance('player', stance);
  }
  return { won: g.status === 'victory', stalled: g.status === 'playing', time: g.time };
}

if (isMainThread) {
  const [mode = 'campaign', seeds = '2', which, only] = process.argv.slice(2);
  const bots = only ? only.split(',') : Object.keys(BOTS);
  const levels = mode === 'campaign' ? CAMPAIGN.map((l) => l.id) : (which ?? DIFFICULTIES.map((d) => d.id).join(',')).split(',');
  const jobs = [];
  for (const bot of bots) {
    for (const key of levels) {
      for (let seed = 1; seed <= Number(seeds); seed++) {
        if (mode === 'campaign') jobs.push({ bot, key, opts: { mode, level: key, seed, campaignDiff: which ?? 'normal' } });
        else for (const faction of Object.keys(FACTIONS)) jobs.push({ bot, key, opts: { mode, difficulty: key, faction, seed, mapId: 'sunscar' } });
      }
    }
  }
  const out = {};
  let next = 0;
  await Promise.all(Array.from({ length: Math.max(1, Math.floor(os.cpus().length * 0.7)) }, () => new Promise((done) => {
    const w = new Worker(new URL(import.meta.url));
    let job;
    const give = () => {
      job = jobs[next++];
      if (job) w.postMessage(job);
      else w.terminate().then(done);
    };
    w.on('message', (r) => {
      if (r) ((out[job.bot] ??= {})[job.key] ??= []).push(r);
      give();
    });
    give();
  })));
  console.log(`${mode} ${which ?? (mode === 'campaign' ? 'normal' : '')}: battles won${mode === 'campaign' ? ' (then wins per battle, in campaign order; - where it cannot be trained)' : ''}`);
  for (const bot of bots) {
    const all = Object.values(out[bot] ?? {}).flat();
    const wins = all.filter((r) => r.won);
    const time = wins.map((r) => r.time).sort((a, b) => a - b)[wins.length >> 1] ?? 0;
    const per = levels.map((k) => {
      const rows = out[bot]?.[k];
      if (!rows) return '-';
      const n = rows.filter((r) => r.won).length;
      return mode === 'campaign' ? n : `${k} ${n}/${rows.length}  `;
    }).join('');
    console.log(`${bot.padEnd(12)}${`${wins.length}/${all.length}`.padStart(8)}${`${Math.round((100 * wins.length) / Math.max(1, all.length))}%`.padStart(6)}  median ${String(Math.round(time)).padStart(3)}s  stalled ${String(all.filter((r) => r.stalled).length).padStart(2)}  ${per}`);
  }
} else parentPort.on('message', ({ bot, opts }) => parentPort.postMessage(play(bot, opts)));
