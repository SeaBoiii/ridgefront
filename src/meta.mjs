// Achievements and the cosmetics they unlock: army colours, banner emblems and banner
// styles. Plain data plus a pure checker, so the rules can be tested in node.
import { CAMPAIGN, ACTS, CORE_LEVELS, RESEARCH, TEAM_COLORS } from './data.mjs';
import { RULES, dailyWins } from './challenges.mjs';

export const PALETTES = [
  { id: 'lapis', name: 'Lapis', accent: '#4aa3ff', light: '#bcdcff', dark: '#1c3f7c', bolt: '#d6eeff', glow: 'rgba(90, 170, 255, 0.55)' },
  { id: 'turquoise', name: 'Turquoise', accent: '#2ec4c0', light: '#b4f1ee', dark: '#0f5c5a', bolt: '#d0fffb', glow: 'rgba(60, 220, 210, 0.55)', unlock: 'forged' },
  { id: 'saffron', name: 'Saffron', accent: '#f0a52a', light: '#ffe0a8', dark: '#7a4a0c', bolt: '#fff0c8', glow: 'rgba(255, 180, 60, 0.55)', unlock: 'rider' },
  { id: 'ivory', name: 'Ivory', accent: '#ebe3cd', light: '#fffaf0', dark: '#6b6352', bolt: '#ffffff', glow: 'rgba(255, 245, 220, 0.5)', unlock: 'walls' },
  { id: 'emerald', name: 'Emerald', accent: '#34c07a', light: '#b9f0d2', dark: '#145a36', bolt: '#d8ffe8', glow: 'rgba(70, 220, 140, 0.5)', unlock: 'hoard' },
  { id: 'indigo', name: 'Indigo', accent: '#8a7bff', light: '#d6d0ff', dark: '#2c2470', bolt: '#e6e2ff', glow: 'rgba(140, 120, 255, 0.55)', unlock: 'conqueror' },
  { id: 'carnelian', name: 'Carnelian', accent: '#e0704a', light: '#ffc9b0', dark: '#6e2410', bolt: '#ffe2d4', glow: 'rgba(240, 120, 80, 0.55)', unlock: 'daily' },
  { id: 'damascus', name: 'Damascus steel', accent: '#7da6c8', light: '#dcecf8', dark: '#273a4c', bolt: '#e8f6ff', glow: 'rgba(130, 185, 230, 0.55)', unlock: 'iron' },
  { id: 'gilded', name: 'Gilded', accent: '#f2c14e', light: '#fff1bf', dark: '#7a5a12', bolt: '#fff6d8', glow: 'rgba(255, 210, 90, 0.55)', unlock: 'perfect' },
];

export const EMBLEMS = [
  { id: 'falcon', name: 'Falcon' },
  { id: 'palm', name: 'Palm', unlock: 'first' },
  { id: 'swords', name: 'Crossed swords', unlock: 'leader' },
  { id: 'oryx', name: 'Oryx', unlock: 'hunter' },
  { id: 'horse', name: 'Horse', unlock: 'fronts' },
  { id: 'lion', name: 'Lion', unlock: 'tenwaves' },
];

export const BANNERS = [
  { id: 'pennant', name: 'Pennant' },
  { id: 'swallowtail', name: 'Swallowtail', unlock: 'duel' },
  { id: 'black', name: 'Black standard', unlock: 'trials' },
  { id: 'royal', name: 'Royal standard', unlock: 'campaign' },
];

// Head-cloth colour for turbans and head cloths, and coats for the player's mounts.
export const CLOTHS = [
  { id: 'colour', name: 'Army colour', color: null },
  { id: 'white', name: 'White', color: '#f1ece0' },
  { id: 'black', name: 'Black', color: '#24201c', unlock: 'leader' },
  { id: 'indigo', name: 'Indigo', color: '#2f428e', unlock: 'duel' },
  { id: 'saffron', name: 'Saffron', color: '#e0a23a', unlock: 'hoard' },
  { id: 'crimson', name: 'Crimson', color: '#9e2a2a', unlock: 'muster' },
  { id: 'nile', name: 'Nile green', color: '#3a7a5c', unlock: 'farroads' },
  { id: 'goldthread', name: 'Gold thread', color: '#c9a04a', unlock: 'week' },
];

export const COATS = [
  { id: 'ink', name: 'Ink', color: null },
  { id: 'sand', name: 'Desert sand', color: '#b8895a', unlock: 'first' },
  { id: 'dun', name: 'Dun', color: '#7d5f3e', unlock: 'flawless' },
  { id: 'white', name: 'White', color: '#e6ddcb', unlock: 'campaign' },
  { id: 'grey', name: 'Dapple grey', color: '#9a978e', unlock: 'farroads' },
  { id: 'black', name: 'Black', color: '#2a2420', unlock: 'rules' },
];

export const ACHIEVEMENTS = [
  { id: 'first', name: 'First Victory', desc: 'Win your first battle.' },
  { id: 'rider', name: 'Help from the Desert', desc: 'Win "The Sword Arrives".' },
  { id: 'walls', name: 'Unbroken Walls', desc: 'Win a campaign battle with your citadel above 90% health.' },
  { id: 'hunter', name: 'Elephant Hunter', desc: 'Bring down 10 war elephants.', counter: 'elephants', goal: 10 },
  { id: 'leader', name: 'Lead from the Front', desc: 'Land 100 blows with soldiers you command.', counter: 'blows', goal: 100 },
  { id: 'duel', name: 'Champion', desc: 'Drive an enemy commander from the field.' },
  { id: 'forged', name: 'Fully Forged', desc: 'Finish every upgrade available in a single battle.' },
  { id: 'hoard', name: 'Golden Hoard', desc: 'Mine 5,000 gold in a single battle.' },
  { id: 'tenwaves', name: 'Hold the Wells', desc: 'Survive 10 waves in Last Stand.' },
  { id: 'conqueror', name: 'Conqueror', desc: 'Win a skirmish on Conqueror difficulty.' },
  { id: 'fronts', name: 'Three Fronts', desc: "Win skirmishes against the Sa'alik, the Persians and the Romans." },
  { id: 'empires', name: 'Every Empire', desc: 'Win skirmishes against all six sides.' },
  { id: 'flawless', name: 'Not One Lost', desc: 'Win a battle without losing a single soldier.' },
  { id: 'muster', name: 'The Grand Muster', desc: 'Win a Grand Muster battle.' },
  { id: 'daily', name: 'Daily Drill', desc: 'Win a daily challenge.' },
  { id: 'week', name: 'A Week Under Arms', desc: 'Win seven daily challenges.' },
  { id: 'rules', name: 'By Every Rule', desc: 'Win a skirmish under each of the four challenge rules.' },
  { id: 'campaign', name: 'The Long Road', desc: `Win the ${CORE_LEVELS.length} battles from the Wells to the Ifrit.` },
  { id: 'farroads', name: 'Beyond the Rivers', desc: 'Win every battle on the Road to Nahavand and on the Nile.' },
  { id: 'edge', name: 'The Edge of the World', desc: 'Win every battle of the Western Frontier and Beyond the Oxus.' },
  { id: 'forty', name: 'Forty Banners', desc: `Win all ${CAMPAIGN.length} campaign battles.` },
  { id: 'trials', name: 'Tested in Fire', desc: 'Win any Heroic battle or Act Challenge.' },
  { id: 'iron', name: 'Iron Will', desc: 'Win a campaign battle on Hard difficulty.' },
  { id: 'perfect', name: 'Without Equal', desc: `Earn all ${CAMPAIGN.length * 3} campaign stars.` },
];

// What each achievement unlocks, for display.
export function rewardOf(id) {
  const out = [];
  for (const [kind, list] of [['Colour', PALETTES], ['Emblem', EMBLEMS], ['Banner', BANNERS], ['Head cloth', CLOTHS], ['Mount coat', COATS]]) {
    for (const item of list) if (item.unlock === id) out.push(`${kind}: ${item.name}`);
  }
  return out.join(', ');
}

export const unlocked = (progress, item) => !item.unlock || !!progress.achievements?.[item.unlock];

// The equipped cosmetics, with anything not (or no longer) unlocked put back to the default.
export function validCosmetics(progress, all = false) {
  const c = { ...(progress.cosmetics ?? {}) };
  for (const [kind, list] of [['palette', PALETTES], ['emblem', EMBLEMS], ['banner', BANNERS], ['cloth', CLOTHS], ['coat', COATS]]) {
    const item = list.find((x) => x.id === c[kind]);
    if (!item || (!all && !unlocked(progress, item))) c[kind] = list[0].id;
  }
  return c;
}

// Decide which achievements a finished battle (or a running tally) has earned.
// summary: { mode, levelId, victory, fortFrac, mined, researched, available, faction, difficulty, wave }
export function checkAchievements(progress, summary) {
  const have = progress.achievements ?? {};
  const c = progress.counters ?? {};
  const earned = [];
  const grant = (id, ok) => {
    if (ok && !have[id]) {
      have[id] = true;
      earned.push(id);
    }
  };
  if (summary) {
    const { mode, victory } = summary;
    grant('first', victory);
    grant('rider', victory && mode === 'campaign' && summary.levelId === 4);
    grant('walls', victory && mode === 'campaign' && summary.fortFrac > 0.9);
    grant('forged', summary.available > 0 && summary.researched >= summary.available);
    grant('hoard', summary.mined >= 5000);
    // summary.wave counts waves actually cleared.
    grant('tenwaves', mode === 'survival' && summary.wave >= 10);
    grant('conqueror', victory && mode === 'skirmish' && summary.difficulty === 'warlord');
    grant('flawless', victory && summary.lost === 0);
    grant('muster', victory && !!summary.muster);
    grant('trials', victory && !!summary.trial);
    grant('iron', victory && mode === 'campaign' && summary.campaignDiff === 'hard');
    if (victory && summary.preset && RULES.includes(summary.preset)) progress.ruleWins = { ...(progress.ruleWins ?? {}), [summary.preset]: true };
    if (victory && mode === 'skirmish') {
      progress.fronts = { ...(progress.fronts ?? {}), [summary.faction]: true };
    }
    grant('fronts', ['ember', 'persian', 'byzantine'].every((f) => progress.fronts?.[f]));
  }
  // Wins and records from before achievements existed still count.
  grant('first', Object.values(progress.stars ?? {}).some((v) => v > 0) || Object.values(progress.skirmish ?? {}).some((v) => v > 0));
  grant('tenwaves', (progress.survivalBest ?? 0) >= 10);
  grant('daily', dailyWins(progress) >= 1);
  grant('week', dailyWins(progress) >= 7);
  grant('rules', RULES.every((r) => progress.ruleWins?.[r]));
  grant('rider', (progress.stars?.[4] ?? 0) > 0);
  grant('hunter', (c.elephants ?? 0) >= 10);
  grant('leader', (c.blows ?? 0) >= 100);
  grant('duel', (c.commanders ?? 0) >= 1);
  grant('campaign', CORE_LEVELS.every((id) => (progress.stars?.[id] ?? 0) > 0));
  const actWon = (name) => ACTS.find((a) => a.name === name)?.levels.every((id) => (progress.stars?.[id] ?? 0) > 0) ?? false;
  grant('farroads', actWon('The Road to Nahavand') && actWon('The Nile'));
  grant('edge', actWon('The Western Frontier') && actWon('Beyond the Oxus'));
  grant('forty', CAMPAIGN.every((l) => (progress.stars?.[l.id] ?? 0) > 0));
  grant('empires', ['ember', 'persian', 'byzantine', 'nubian', 'carthage', 'khorasan'].every((f) => progress.fronts?.[f]));
  grant('trials', Object.values(progress.trials ?? {}).some(Boolean));
  grant('iron', Object.values(progress.hardWins ?? {}).some(Boolean));
  grant('perfect', CAMPAIGN.every((l) => (progress.stars?.[l.id] ?? 0) >= 3));
  progress.achievements = have;
  return earned;
}

// How many upgrades a team could research with the units it may train.
export function researchAvailable(allowed) {
  return RESEARCH.filter((r) => !r.needs || r.needs.some((t) => allowed.has(t))).length;
}

// Dress the player's army in the chosen colours, head cloths and mount coats.
export function applyPalette(id, cloth = null, coat = null) {
  const p = PALETTES.find((x) => x.id === id) ?? PALETTES[0];
  Object.assign(TEAM_COLORS.player, { accent: p.accent, light: p.light, dark: p.dark, bolt: p.bolt, glow: p.glow });
  TEAM_COLORS.player.cloth = CLOTHS.find((x) => x.id === cloth)?.color ?? null;
  TEAM_COLORS.player.coat = COATS.find((x) => x.id === coat)?.color ?? null;
  return p;
}
