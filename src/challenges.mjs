// Seeded challenges (design research §3.3): rule presets for skirmish, and a daily challenge
// built from the UTC date, the ruleset version and a seed. The same day gives everyone the same
// battlefield, enemy, commander, rules and random seed; the last week can be replayed. Rewards
// are cosmetic only (see the achievements in meta.mjs).

import { MAPS, FACTIONS, RULES_VERSION } from './data.mjs';
import { Rng } from './sim/rng.mjs';

// Changes with the rules (or bump it here if the generator changes), so old records are kept apart
// from new ones.
export const RULESET = RULES_VERSION;

export const PRESETS = [
  { id: 'standard', name: 'Standard', desc: 'The usual rules of war.' },
  { id: 'nocav', name: 'No cavalry', desc: 'Your Camel Riders stay in camp. Win on foot.' },
  { id: 'vanguard', name: 'Small vanguard', desc: 'Soldiers may fill only 12 army places at once. Miners are free.' },
  { id: 'costly', name: 'Costly siege', desc: 'Mangonels cost twice as much, and the enemy walls are half again as strong.' },
  { id: 'depleted', name: 'Depleted veins', desc: 'Your home mines are nearly dug out. Fight for the rich vein in the middle.' },
];
export const RULES = PRESETS.filter((p) => p.id !== 'standard').map((p) => p.id);
export const presetOf = (id) => PRESETS.find((p) => p.id === id) ?? PRESETS[0];

export const VANGUARD_CAP = 12;
export const DEPLETED_GOLD = 2400;

// Apply a preset to a game that has just been set up (before its first tick).
export function applyPreset(game, id) {
  const p = game.teams.player;
  switch (id) {
    case 'nocav':
      p.allowed.delete('lancer');
      break;
    case 'vanguard':
      p.soldierCap = VANGUARD_CAP;
      break;
    case 'costly': {
      p.costMult = { catapult: 2 };
      const ef = game.teams.enemy.fortress;
      if (ef) {
        ef.maxHp *= 1.5;
        ef.hp = ef.maxHp;
      }
      break;
    }
    case 'depleted':
      for (const m of game.mines) {
        if (m.id <= 1) {
          m.gold = DEPLETED_GOLD;
          m.max = DEPLETED_GOLD;
        }
      }
      break;
    default:
      break;
  }
}

// FNV-1a, so a date string turns into the same seed everywhere.
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);

// The challenge for one UTC day ('2026-12-06').
export function dailyChallenge(day) {
  const seed = (hash(`ridgefront|${day}|r${RULESET}`) % 999999937) + 1;
  const rng = new Rng(seed);
  const map = rng.pick(MAPS.filter((m) => !m.campaignOnly));
  const faction = rng.pick(Object.keys(FACTIONS));
  let difficulty = rng.pick(['recruit', 'soldier', 'soldier', 'veteran']);
  const preset = rng.pick(RULES);
  // Keep every day winnable: a small army does not face a Veteran.
  if (preset === 'vanguard' && difficulty === 'veteran') difficulty = 'soldier';
  return {
    day, seed, ruleset: RULESET, mapId: map.id, faction, difficulty, preset,
    code: `${day.replaceAll('-', '')}-R${RULESET}-${seed.toString(36).toUpperCase()}`,
  };
}

// Today and the days before it, newest first.
export function recentDays(today, n = 7) {
  const [y, m, d] = today.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => utcDay(new Date(Date.UTC(y, m - 1, d - i))));
}

// A day's record: kept only when the battle is won, and only if better than before.
export function recordDaily(progress, ch, result) {
  progress.dailies ??= {};
  const key = `${ch.day}|r${ch.ruleset}`;
  const prev = progress.dailies[key];
  const tries = (prev?.tries ?? 0) + 1;
  if (!result.victory) {
    progress.dailies[key] = { ...(prev ?? { won: false }), tries };
    return { best: false, record: progress.dailies[key] };
  }
  const better = !prev?.won || result.stars > prev.stars || (result.stars === prev.stars && result.time < prev.time);
  progress.dailies[key] = better ? { won: true, stars: result.stars, time: result.time, tries } : { ...prev, tries };
  return { best: better, record: progress.dailies[key] };
}

export const dailyRecord = (progress, ch) => progress.dailies?.[`${ch.day}|r${ch.ruleset}`] ?? null;
export const dailyWins = (progress) => Object.values(progress.dailies ?? {}).filter((r) => r.won).length;
