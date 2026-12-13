// Balance check: seeded skirmishes with the autoplayer (the same commander the enemy uses) on the
// player's side, per enemy faction and difficulty, across maps. Not human win rates, but a
// steady yardstick for "did that change make battles longer, shorter, easier or stall?".
//
//   node scripts/balance.mjs [seeds=4] [cap=900] [difficulty,...] [faction,...]
//   node scripts/balance.mjs campaign [seeds=3] [cap=900]
import { Game } from '../src/sim/game.mjs';
import { DIFFICULTIES, FACTIONS, MAPS, CAMPAIGN } from '../src/data.mjs';

const args = process.argv.slice(2);
const campaign = args[0] === 'campaign';
if (campaign) args.shift();
const seeds = Number(args[0] ?? (campaign ? 3 : 4));
const cap = Number(args[1] ?? 900);
const diffs = args[2] ? args[2].split(',') : DIFFICULTIES.map((d) => d.id);
const factions = args[3] ? args[3].split(',') : Object.keys(FACTIONS);

function play(opts) {
  const g = new Game({ autoplayer: true, ...opts });
  const pf0 = g.teams.player.fortress?.hp;
  const ef0 = g.teams.enemy.fortress?.hp;
  let firstHit = null;
  for (let t = 0; t < cap && g.status === 'playing'; t += 0.1) {
    g.tick(0.1);
    if (firstHit == null && (g.teams.player.fortress?.hp < pf0 - 1 || g.teams.enemy.fortress?.hp < ef0 - 1)) firstHit = g.time;
  }
  return { status: g.status, time: g.time, firstHit, forge: g.teams.player.research.done.size, eForge: g.teams.enemy.research.done.size };
}
const median = (xs) => {
  const s = xs.filter((x) => x != null).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};
// Round first, so 299.6 s reads 5:00, not 4:60.
const mmss = (s) => {
  if (s == null) return '  -  ';
  const r = Math.round(s);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
};

if (campaign) {
  for (const lvl of CAMPAIGN) {
    const rows = [];
    for (let seed = 1; seed <= seeds; seed++) rows.push(play({ mode: 'campaign', level: lvl.id, seed }));
    const won = rows.filter((r) => r.status === 'victory').length;
    const stalled = rows.filter((r) => r.status === 'playing').length;
    console.log(`${String(lvl.id).padStart(2)} ${lvl.name.padEnd(28)} won ${won}/${seeds}${stalled ? `  stalled ${stalled}` : ''}  median ${mmss(median(rows.filter((r) => r.status !== 'playing').map((r) => r.time)))}  times ${rows.map((r) => r.status[0] + mmss(r.time).trim()).join(' ')}`);
  }
} else {
  console.log(`difficulty faction    won  stalled  median  first hit  forge p/e   (${seeds} seeds, maps vary, cap ${cap}s)`);
  for (const d of diffs) {
    for (const f of factions) {
      const rows = [];
      for (let seed = 1; seed <= seeds; seed++) rows.push(play({ mode: 'skirmish', difficulty: d, faction: f, seed, mapId: MAPS[(seed * 3 + f.length) % MAPS.length].id }));
      const won = rows.filter((r) => r.status === 'victory').length;
      const stalled = rows.filter((r) => r.status === 'playing').length;
      const done = rows.filter((r) => r.status !== 'playing').map((r) => r.time);
      const avg = (k) => (rows.reduce((a, r) => a + r[k], 0) / rows.length).toFixed(1);
      console.log(`${d.padEnd(10)} ${f.padEnd(10)} ${String(won).padStart(2)}/${seeds}  ${String(stalled).padStart(4)}    ${mmss(median(done))}   ${mmss(median(rows.map((r) => r.firstHit)))}     ${avg('forge')}/${avg('eForge')}`);
    }
  }
}
