// Field School: the battle controls join the HUD as the campaign reaches them, the way the units
// already do. A first battle is the whole game in its simplest form (earn, train, defend, attack,
// win); each later control arrives in the battle that needs it, is announced after the victory
// before it, and is shown once, with the battle paused, the first time it is there.
//
// `at` is a battle's place in the campaign (1-based, the order of CAMPAIGN). Defend, Attack and
// the unit cards are always there.
export const FIELD_SCHOOL = [
  { id: 'hold', at: 2, name: 'Hold', icon: 'ui/hud-hold', target: '[data-stance="hold"]', line: 'Plant a banner where your army should stand. Drag the banner to move the line.' },
  { id: 'shelter', at: 3, name: 'Shelter miners', icon: 'ui/hud-shelter', target: '#miners-btn', line: 'When raiders come, send your miners inside the walls, where they man the tower.' },
  { id: 'forge', at: 4, name: 'The Forge', icon: 'ui/hud-forge', target: '#forge-btn', line: 'Buy upgrades for this battle. Try the suggested one.' },
  { id: 'formation', at: 5, name: 'Formation', icon: 'ui/hud-formation', target: '#formation-btn', line: 'Close your ranks into a tight shield wall, or spread them loose against fire.' },
  { id: 'command', at: 6, name: 'Command a soldier', icon: 'ui/hud-command', target: '#control-btn', line: 'Take one soldier and fight in the front rank yourself.' },
  { id: 'flank', at: 7, name: 'Flank', icon: 'ui/hud-flank', target: '#raid-btn', line: 'Send your riders round the side to hunt archers, engines and miners.' },
  { id: 'rally', at: 10, name: 'War horn: Rally', icon: 'ui/order-rally', target: '[data-order="rally"]', line: "Your army's Resolve grows as it fights. At 50, sound the Rally." },
  { id: 'barrage', at: 12, name: 'War horn: Barrage', icon: 'ui/order-barrage', target: '[data-order="barrage"]', line: 'At 75 Resolve, your tower and every archer loose one volley together.' },
  { id: 'vanguard', at: 14, name: 'War horn: Vanguard', icon: 'ui/order-vanguard', target: '[data-order="vanguard"]', line: 'At 100 Resolve, a fresh band marches out of your gate.' },
  { id: 'capstones', at: 19, name: 'Forge mastery', icon: 'forge/cap-damascus', target: '#forge-btn', line: 'The Forge now offers mastery upgrades: pick one of each pair.' },
];

export const fieldItem = (id) => FIELD_SCHOOL.find((f) => f.id === id) ?? null;

// The furthest campaign battle reached: one past the last battle won in campaign order (a save
// that skipped ahead with cheats counts what it has won).
export function reachedBattle(stars, campaign) {
  let last = 0;
  campaign.forEach((l, i) => {
    if ((stars[l.id] ?? 0) > 0) last = Math.max(last, i + 1);
  });
  return Math.min(campaign.length, last + 1);
}

// The Field School follows what has been learned: each campaign victory (in any order, so a player
// who takes Syria before Persia after Act I is taught the same way) brings the next control.
// `learned` is the lesson number this battle teaches: one more than the battles won.
export function learnedLevel(stars, campaign) {
  return 1 + campaign.filter((l) => (stars[l.id] ?? 0) > 0).length;
}

// The controls on screen in a battle. `battle` is this campaign battle's place (0 outside the
// campaign); `reached` is the furthest battle reached; `all` shows every control.
export function controlsFor({ battle = 0, reached = 1, all = false }) {
  const upTo = Math.max(battle, reached);
  return new Set(FIELD_SCHOOL.filter((f) => all || f.at <= upTo).map((f) => f.id));
}

// The control this campaign battle introduces, if any.
export const introducedAt = (battle) => FIELD_SCHOOL.filter((f) => f.at === battle);
