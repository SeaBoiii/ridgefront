// Trials: reasons to come back to a campaign act once it is won. Each act has a Heroic battle
// (one of its battles, harder in a way that suits it) and a Challenge (a puzzle with a rule).
// They open when every battle of the act is won, and record the best time they were won in.
//
// `mods` change a copy of the battle's level: `waves` multiplies the enemy's scripted waves,
// `enemyIncome` and `enemyFort` scale its economy and walls, `allyDelay` holds back the relief,
// `objective` overrides the mission's numbers, `units`/`without` set the army you may train.
// Three are rules in the battle itself: `noForge`, `popCap` and `maxLost` (lose more and the
// battle is lost).

export const TRIALS = [
  { id: 'heroic-1', act: 0, kind: 'heroic', level: 20, name: 'The Oasis Raid', rule: 'More raiders, and a beacon goes out in three seconds.', mods: { waves: 1.6, objective: { douse: 3 } } },
  { id: 'challenge-1', act: 0, kind: 'challenge', level: 2, name: 'Swords Only', rule: 'Take the Ridge Road against outlaw archers with nothing but Miners and Swordsmen.', mods: { units: ['miner', 'blade'] } },
  { id: 'heroic-2', act: 1, kind: 'heroic', level: 22, name: 'Walaja', rule: 'The Persian army is half as strong again, and only ten riders wait behind the hills.', mods: { waves: 1.5, objective: { max: 10 } } },
  { id: 'challenge-2', act: 1, kind: 'challenge', level: 21, name: "Khalid's Feint", rule: 'Break the chains without a single Camel Rider.', mods: { without: ['lancer'] } },
  { id: 'heroic-3', act: 2, kind: 'heroic', level: 12, name: 'The Yarmouk', rule: 'The Romans earn half as much again, and Khalid rides in a minute later.', mods: { enemyIncome: 1.5, allyDelay: 60 } },
  { id: 'challenge-3', act: 2, kind: 'challenge', level: 25, name: 'Mercy', rule: 'Take Jerusalem losing no more than 8 soldiers. Lose a ninth and the siege fails.', mods: { maxLost: 8 } },
  { id: 'heroic-4', act: 3, kind: 'heroic', level: 14, name: 'Throne of the Ifrit', rule: "No Forge, and the Ifrit's walls stand a third stronger.", mods: { noForge: true, enemyFort: 1.33 } },
  { id: 'challenge-4', act: 3, kind: 'challenge', level: 24, name: 'A Small Company', rule: 'Cross the Samawa with an army of no more than 20 (a Spearman counts as 2), but the outlaws send no more men to the wells.', mods: { popCap: 20, objective: { reinforce: null } } },
  { id: 'heroic-5', act: 4, kind: 'heroic', level: 16, name: 'Nahavand', rule: 'Draw out twelve and break forty, against a richer enemy.', mods: { objective: { lure: 12, kills: 40 }, enemyIncome: 1.2 } },
  { id: 'challenge-5', act: 4, kind: 'challenge', level: 15, name: 'No Engines', rule: 'Break the trenches of Jalula without Mangonels or Naffat.', mods: { without: ['catapult', 'storm'] } },
  { id: 'heroic-6', act: 5, kind: 'heroic', level: 18, name: 'The Walls of Babylon', rule: 'The garrison sallies with half as many men again.', mods: { waves: 1.5 } },
  { id: 'challenge-6', act: 5, kind: 'challenge', level: 19, name: 'Shields Up', rule: 'Hold at Dongola with only Spearmen and Archers.', mods: { units: ['miner', 'shield', 'archer'] } },
  { id: 'heroic-7', act: 6, kind: 'heroic', level: 35, name: 'Sufetula', rule: 'Exarch Gregory fields half as many troops again with richer coffers.', mods: { waves: 1.5, enemyIncome: 1.25 } },
  { id: 'challenge-7', act: 6, kind: 'challenge', level: 34, name: 'Iron Tide', rule: 'Break Tripoli and silence its fleet without Mangonels or Ballistae: Sappers and your own blades must open the walls.', mods: { without: ['catapult', 'ballista'] } },
  { id: 'heroic-8', act: 7, kind: 'heroic', level: 40, name: 'Balkh', rule: 'The final citadel stands a third stronger and its waves surge 40% larger.', mods: { waves: 1.4, enemyFort: 1.33 } },
  { id: 'challenge-8', act: 7, kind: 'challenge', level: 37, name: "Sapper's Breach", rule: 'Crack both trenches and take Nishapur with no Forge upgrades.', mods: { noForge: true } },
];

export const trialOf = (id) => TRIALS.find((t) => t.id === id) ?? null;

// A copy of the battle's level with the trial's changes (the campaign's own data is untouched).
export function trialLevel(level, trial) {
  const m = trial.mods;
  const l = structuredClone(level);
  const scale = (list, k) => Array.from({ length: Math.round(list.length * k) }, (_, i) => list[i % list.length]);
  if (m.waves) for (const s of l.enemy.script ?? []) if (s.spawn?.length) s.spawn = scale(s.spawn, m.waves);
  if (m.enemyIncome) l.enemy.incomeMult = (l.enemy.incomeMult ?? 1) * m.enemyIncome;
  if (m.enemyFort && l.enemy.fortressHp) l.enemy.fortressHp = Math.round(l.enemy.fortressHp * m.enemyFort);
  if (m.allyDelay) for (const a of l.allies ?? []) if (a.t != null) a.t += m.allyDelay;
  if (m.objective && l.objective) Object.assign(l.objective, m.objective);
  if (m.units) l.units = m.units.filter((u) => l.units.includes(u) || u === 'miner');
  if (m.without) l.units = l.units.filter((u) => !m.without.includes(u));
  return l;
}
