// Static game data: units, damage tables, research, maps, campaign and difficulty.
// Everything here is plain data so the simulation can run headless in tests.
//
// Setting: Arabia and its frontiers early in the seventh century, with a thread of
// folklore. The player leads the Free Tribes of the oases. The campaign crosses the
// Persian front in Iraq and the Byzantine front in Syria, where famous commanders of the
// early conquests ride to the player's aid, and ends against the Sa'alik: the outlaw
// raiders of the desert, whose soothsayers (kahins) claimed djinn familiars and whose
// legends are full of ghuls. Their final champion is an Ifrit of folklore. The Free
// Tribes and the outlaw confederacy are fictional. No prophet, caliph or member of the
// Prophet's family is depicted.

// The rules of war have changed this many times. Bump it with any change to how a battle plays out
// (src/sim, or the numbers here): the same orders then lead somewhere else, so daily records are
// kept apart, an old replay says so before it plays, and two devices with different rules will not
// start a battle together.
export const RULES_VERSION = 3;

export const VIEW_H = 600;          // logical world units visible vertically
export const GROUND_Y = 512;        // centre line of the battle lane
export const LANE_DEPTH = 78;       // vertical spread of the lane (pseudo depth): ranks stand apart, not in a heap

// Enemy factions. Each has its own colours, fortress art, unit list and gear.
export const FACTIONS = {
  ember: {
    id: 'ember', name: "Sa'alik Outlaws", fort: 'outlaw stronghold', art: 'fort-outlaw.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm'],
    names: { miner: 'Outlaw Digger', storm: 'Kahin', lancer: 'Camel Raider', blade: 'Outlaw Swordsman', archer: 'Outlaw Archer', shield: 'Outlaw Spearman' },
    // Where a side's soldier is not what yours is: his trade, and a word about him.
    about: { storm: { role: 'Soothsayer', desc: 'A soothsayer with a djinn bound to his brass lamp. At his call it lunges from the spout, and its lightning leaps from man to man.', ability: false } },
    colors: { faction: 'ember', accent: '#ff4f2e', light: '#ffb39f', dark: '#6e1a10', bolt: '#ffc27a', glow: 'rgba(255, 110, 60, 0.55)', veil: '#2b100c' },
    blurb: 'Outlaw raiders of the lava fields. Their kahins claim djinn familiars.',
  },
  persian: {
    id: 'persian', name: 'Sasanian Persians', fort: 'Persian fortress', art: 'fort-persian.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult', 'elephant'],
    names: { miner: 'Persian Miner', blade: 'Persian Swordsman', archer: 'Persian Archer', shield: 'Wicker Spearman', lancer: 'Savaran Horseman', catapult: 'Persian Mangonel' },
    colors: { faction: 'persian', accent: '#b552e6', light: '#e9c8ff', dark: '#46195e', bolt: '#f0d7ff', glow: 'rgba(190, 100, 240, 0.55)', veil: null },
    blurb: 'Armoured horsemen, archers, wicker-shield spearmen and war elephants.',
  },
  byzantine: {
    id: 'byzantine', name: 'Byzantine Romans', fort: 'Roman fortress', art: 'fort-roman.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'],
    names: { miner: 'Roman Miner', blade: 'Roman Swordsman', archer: 'Toxotes Archer', shield: 'Skoutatos Spearman', lancer: 'Cataphract', catapult: 'Roman Mangonel' },
    colors: { faction: 'byzantine', accent: '#e8343c', light: '#ffb4ac', dark: '#6a1016', bolt: '#ffd6a0', glow: 'rgba(255, 90, 70, 0.55)', veil: null },
    blurb: 'Crested spearmen behind great oval shields, archers and cataphracts.',
  },
  nubian: {
    id: 'nubian', name: 'Makurian Nubians', fort: 'Makurian fortress', art: 'fort-nubian.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer'],
    names: { miner: 'Makurian Miner', blade: 'Makurian Swordsman', archer: 'Makurian Archer', shield: 'Makurian Spearman', lancer: 'Makurian Horseman' },
    colors: { faction: 'nubian', accent: '#2fb36b', light: '#c9f2d6', dark: '#0f5a33', bolt: '#e8ffd0', glow: 'rgba(60, 200, 120, 0.5)', veil: null },
    blurb: 'Archers of the kingdom on the Middle Nile, famed for their aim, behind cowhide-shielded spearmen.',
  },
  carthage: {
    id: 'carthage', name: 'Exarchate of Carthage', fort: 'Carthaginian citadel', art: 'fort-carthage.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'sapper', 'banner', 'catapult'],
    names: { miner: 'Carthaginian Digger', blade: 'Exarchate Guard', archer: 'Amazigh Skirmisher', shield: 'Africana Spearman', lancer: 'Numidian Rider', sapper: 'Harbor Engineer', banner: 'Exarchate Standard', catapult: 'Carthaginian Onager', cataphract: 'Exarchate Cataphract' },
    colors: { faction: 'carthage', accent: '#b8326a', light: '#f5b8d0', dark: '#541230', bolt: '#f6d8a8', glow: 'rgba(198, 72, 126, 0.52)', veil: null },
    blurb: 'Roman-African heavy spearmen paired with fast Amazigh skirmishers and Numidian horse.',
  },
  khorasan: {
    id: 'khorasan', name: 'Sogdian Coalition', fort: 'Sogdian citadel', art: 'fort-khorasan.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'horsearcher', 'banner', 'ballista'],
    names: { miner: 'Oasis Digger', blade: 'Sogdian Footman', archer: 'Bactrian Bow', shield: 'Iron-Clad Spearman', lancer: 'Sogdian Lancer', horsearcher: 'Steppe Horse Archer', banner: 'Tarkhan Banner', ballista: 'Khorasan Ballista', elephant: 'Eastern War Elephant' },
    colors: { faction: 'khorasan', accent: '#1fb5a3', light: '#aef2e8', dark: '#0e5850', bolt: '#ffe49e', glow: 'rgba(42, 204, 184, 0.54)', veil: null },
    blurb: 'Silk Road steppe horse archers, lamellar Sogdian lancers, and heavy torsion ballistae.',
  },
};

export const TEAM_COLORS = {
  player: { faction: 'tribes', accent: '#4aa3ff', light: '#bcdcff', dark: '#1c3f7c', bolt: '#d6eeff', glow: 'rgba(90, 170, 255, 0.55)', veil: null },
  enemy: FACTIONS.ember.colors,
};

// What a unit is called on its side of a given battle.
export function unitName(type, game, team) {
  if (team === 'enemy') return FACTIONS[game?.faction ?? 'ember']?.names?.[type] ?? UNITS[type]?.name ?? type;
  if (game?.playerFaction && game.playerFaction !== 'arab') {
    return FACTIONS[game.playerFaction]?.names?.[type] ?? UNITS[type]?.name ?? type;
  }
  return UNITS[type]?.name ?? type;
}

// Colours (and through them, gear) for a team in a given battle.
export function teamColors(game, team) {
  if (team !== 'enemy') {
    if (game?.playerFaction && game.playerFaction !== 'arab') {
      return { ...TEAM_COLORS.player, faction: game.playerFaction };
    }
    return TEAM_COLORS.player;
  }
  return FACTIONS[game?.faction ?? 'ember']?.colors ?? TEAM_COLORS.enemy;
}

// Attack types vs armour classes. `siege` is the slow timber you escort or burn (rams, wagons);
// `engine` is a crewed Mangonel or Ballista, helpless once riders or swords are in among the crew.
export const DAMAGE = {
  slash:  { light: 1.2,  medium: 1.0, heavy: 0.6,  mounted: 1.0, siege: 0.8, engine: 2.0, beast: 0.7, building: 0.5 },
  pierce: { light: 1.15, medium: 1.0, heavy: 0.45, mounted: 1.1, siege: 0.4, engine: 0.4, beast: 1.0, building: 0.25 },
  spear:  { light: 1.0,  medium: 1.0, heavy: 0.9,  mounted: 2.2, siege: 0.9, engine: 1.5, beast: 1.8, building: 0.5 },
  magic:  { light: 1.0,  medium: 1.0, heavy: 1.3,  mounted: 1.0, siege: 1.0, engine: 1.0, beast: 1.1, building: 0.5 },
  crush:  { light: 0.9,  medium: 1.0, heavy: 1.35, mounted: 1.0, siege: 1.3, engine: 1.3, beast: 0.9, building: 1.9 },
  fire:   { light: 1.0,  medium: 1.0, heavy: 1.0,  mounted: 1.0, siege: 1.2, engine: 1.2, beast: 1.4, building: 0.5 },
};

// Damage multiplier for a braced Spearman hit from the front.
export const BRACE = { slash: 0.55, pierce: 0.2, spear: 0.6, magic: 0.8, crush: 0.6, fire: 1 };

export const ROW_OFFSET = { shield: 0, brute: 0, warlord: 0, sapper: 10, elephant: 12, mubariz: 14, blade: 24, bahman: 30, banner: 38, lancer: 50, cataphract: 56, hormozd: 60, rostam: 60, theodore: 60, vahan: 60, jabalah: 60, george: 60, qalidurut: 60, khurrazad: 60, mardanshah: 60, gregory: 60, mahoe: 60, horsearcher: 112, archer: 130, storm: 190, ballista: 255, catapult: 285 };

export const UNITS = {
  // Mission objective units: not trained, not fighters. Enemies go for them.
  column: { id: 'column', name: 'Retreating column', role: 'Escort them home', cost: 0, train: 0, pop: 0, objective: true, hp: 420, speed: 50, armor: 'medium', height: 52, hw: 16, scale: 1, power: 0, desc: 'Soldiers withdrawing in order. Cover them until they are home.' },
  wagon: { id: 'wagon', name: 'Supply wagon', role: 'Protect it', cost: 0, train: 0, pop: 0, objective: true, hp: 800, speed: 36, armor: 'siege', height: 50, hw: 30, scale: 1, power: 0, desc: 'A camel cart of food and water. Lose it and the army starves.' },
  captive: { id: 'captive', name: 'Captive', role: 'Free them', cost: 0, train: 0, pop: 0, objective: true, hp: 240, speed: 60, armor: 'light', height: 50, hw: 10, scale: 1, power: 0, desc: 'Prisoners held under guard. Break the guard, then bring them home.' },
  ram: { id: 'ram', name: 'Battering ram', role: 'Escort it to the walls', cost: 0, train: 0, pop: 0, objective: true, hp: 1500, speed: 28, armor: 'siege', height: 58, hw: 34, scale: 1, power: 0, batter: 70, desc: 'A roofed ram on wheels. Arrows barely scratch it; fire and stones break it.' },
  miner: {
    id: 'miner', name: 'Miner', role: 'Economy', hotkey: '1', cost: 50, train: 3.2, pop: 1,
    hp: 90, speed: 80, armor: 'light', height: 52, hw: 9, scale: 1,
    atk: { type: 'slash', dmg: 6, cd: 1.0, range: 26, windup: 0.3, dur: 0.6 },
    desc: 'Digs gold from the old desert veins and hauls it home. Your economy lives or dies with them.',
  },
  blade: {
    id: 'blade', name: 'Swordsman', role: 'Infantry', hotkey: '2', cost: 120, train: 4.4, pop: 1,
    hp: 150, speed: 92, armor: 'medium', height: 54, hw: 9, scale: 1, combat: true,
    atk: { type: 'slash', dmg: 17, cd: 0.85, range: 28, windup: 0.26, dur: 0.62 },
    ability: { id: 'whirl', name: 'Dust Devil', cd: 7, desc: 'Spin like a desert whirlwind and cut every enemy close by.' },
    desc: 'Straight sword and leather buckler. Fast and cheap: shreds archers and callers, struggles against spears.',
  },
  archer: {
    id: 'archer', name: 'Archer', role: 'Ranged', hotkey: '3', cost: 160, train: 5, pop: 1,
    hp: 95, speed: 76, armor: 'light', height: 54, hw: 9, scale: 1, combat: true, ranged: true,
    atk: { type: 'pierce', dmg: 18, cd: 1.7, range: 400, windup: 0.7, dur: 1.0, projectile: 'arrow' },
    ability: { id: 'volley', name: 'Volley', cd: 9, desc: 'Loose a fan of five arrows at the cursor.' },
    desc: 'Veiled bowmen with horn-and-sinew bows. Deadly to unarmoured troops, useless against a shield wall.',
  },
  shield: {
    id: 'shield', name: 'Spearman', role: 'Front line', hotkey: '4', cost: 230, train: 6.5, pop: 2,
    hp: 440, speed: 60, armor: 'heavy', height: 56, hw: 11, scale: 1, combat: true,
    atk: { type: 'spear', dmg: 22, cd: 1.25, range: 46, windup: 0.36, dur: 0.8 },
    ability: { id: 'brace', name: 'Shield Wall', cd: 0, desc: 'Plant the shield. Blocks arrows and stops charging riders cold.' },
    desc: 'Great round shield and long spear. Braces against arrows and impales charging riders.',
  },
  lancer: {
    id: 'lancer', name: 'Camel Rider', role: 'Cavalry', hotkey: '5', cost: 280, train: 7, pop: 2,
    hp: 330, speed: 158, armor: 'mounted', height: 90, hw: 24, scale: 1, combat: true,
    atk: { type: 'slash', dmg: 26, cd: 1.3, range: 42, windup: 0.28, dur: 0.7 },
    charge: { mult: 2.4, ready: 0.7, knock: 210 },
    ability: { id: 'gallop', name: 'Stampede', cd: 6, desc: 'Drive the camel into a full gallop.' },
    desc: 'Lancers on racing camels. Ride down archers and siege engines; a charged hit sends enemies flying.',
  },
  storm: {
    id: 'storm', name: 'Naffat', role: 'Fire thrower', hotkey: '6', cost: 360, train: 8.5, pop: 2,
    hp: 170, speed: 66, armor: 'light', height: 58, hw: 9, scale: 1, combat: true, ranged: true,
    atk: { type: 'magic', dmg: 26, cd: 2.6, range: 290, windup: 0.75, dur: 1.2, chain: 3 },
    ability: { id: 'tempest', name: 'Naphtha Barrage', cd: 20, auto: true, desc: 'Three fire pots burst over a packed crowd.' },
    desc: 'Hurls clay pots of burning naphtha. The fire leaps through packed ranks and sets them alight, and it burns hottest against heavy armour.',
  },
  catapult: {
    id: 'catapult', name: 'Mangonel', role: 'Siege', hotkey: '7', cost: 420, train: 10, pop: 4,
    hp: 480, speed: 40, armor: 'engine', height: 60, hw: 34, scale: 1, combat: true, ranged: true, vsTroops: 0.5,
    atk: { type: 'crush', dmg: 72, cd: 5, range: 640, minRange: 280, windup: 0.55, dur: 1.3, projectile: 'boulder', splash: 78 },
    ability: { id: 'heavy', name: 'Heavy Stone', cd: 12, desc: 'Haul together and hurl an oversized stone at the cursor.' },
    desc: 'A rope-pulled stone thrower. Out-ranges the tower and cracks walls. Its stones scatter soldiers more than they kill them, and swords or riders among the crew finish it: keep a line in front.',
  },
  mubariz: {
    id: 'mubariz', name: 'Mubariz', role: 'Champion duellist', hotkey: '8', cost: 300, train: 8, pop: 2,
    hp: 420, speed: 90, armor: 'medium', height: 56, hw: 10, scale: 1, combat: true, duel: 2,
    atk: { type: 'slash', dmg: 30, cd: 0.8, range: 30, windup: 0.22, dur: 0.58 },
    ability: { id: 'lunge', name: 'Challenge', cd: 9, auto: true, desc: 'Leap at the strongest foe nearby and strike for triple damage.' },
    desc: 'Champions who stepped out to duel before the lines met. Double damage against commanders, Ghuls and elephants.',
  },
  sapper: {
    id: 'sapper', name: 'Sapper', role: 'Field engineer', hotkey: '9', cost: 240, train: 6.8, pop: 2,
    hp: 320, speed: 76, armor: 'medium', height: 54, hw: 10, scale: 1, combat: true, mantlet: 0.5, siegeWall: 2.5,
    atk: { type: 'crush', dmg: 20, cd: 1.05, range: 30, windup: 0.3, dur: 0.68 },
    ability: { id: 'stakes', name: 'Spiked Stakes', cd: 14, auto: true, desc: 'Plant sharpened wooden stakes that impale charging cavalry.' },
    desc: 'Desert engineer behind a woven mantlet shield. Plants anti-cavalry stakes, mends friendly siege engines, and undermines walls and earthworks.',
  },
  banner: {
    id: 'banner', name: 'Standard-Bearer', role: 'Rallying standard', hotkey: '0', cost: 260, train: 7.2, pop: 2,
    hp: 360, speed: 74, armor: 'medium', height: 58, hw: 10, scale: 1, combat: true, bannerAura: 195,
    atk: { type: 'slash', dmg: 14, cd: 1.1, range: 34, windup: 0.28, dur: 0.64 },
    ability: { id: 'bannerRally', name: 'Raise the Standard', cd: 15, auto: true, desc: 'Rally nearby soldiers and mend light wounds.' },
    desc: 'Carries your standard into the front line. Soldiers around him strike faster, hold their nerve and bind their wounds between fights; if he falls, they waver.',
  },
  horsearcher: {
    id: 'horsearcher', name: 'Horse Archer', role: 'Mounted skirmisher', hotkey: '-', cost: 310, train: 7.6, pop: 2,
    hp: 240, speed: 148, armor: 'mounted', mount: 'horse', height: 84, hw: 22, scale: 1, combat: true, ranged: true, kite: 175,
    atk: { type: 'pierce', dmg: 16, cd: 1.35, range: 320, windup: 0.48, dur: 0.78, projectile: 'arrow' },
    ability: { id: 'parthian', name: 'Parthian Shot', cd: 10, auto: true, desc: 'Spur back while loosing a rapid three-arrow burst over the saddle.' },
    desc: 'Light horseman with a composite bow who rides back while shooting behind him. Cuts down slow infantry and war beasts, but outranged by foot archers.',
  },
  ballista: {
    id: 'ballista', name: 'Heavy Ballista', role: 'Heavy bolt-thrower', hotkey: '=', cost: 460, train: 10.5, pop: 4,
    hp: 440, speed: 44, armor: 'engine', height: 56, hw: 32, scale: 1, combat: true, ranged: true, vsTroops: 0.5,
    atk: { type: 'pierce', dmg: 82, cd: 4.0, range: 590, minRange: 240, windup: 0.55, dur: 1.15, projectile: 'bolt', pierceCount: 3, vsBeast: 2.2, vsHeavy: 1.5 },
    ability: { id: 'skewer', name: 'Iron Skewer', cd: 14, desc: 'Fire an over-drawn siege bolt that pierces up to five foes in a line.' },
    desc: 'Torsion bolt thrower on wheels. Made for big game: its iron bolts shred War Elephants, Ghuls, Cataphracts and shield walls. Light troops who reach the crew finish it.',
  },
  cataphract: {
    id: 'cataphract', name: 'Cataphract', role: 'Heavy cavalry', cost: 380, train: 9, pop: 3, mount: 'horse', musterOnly: true,
    hp: 560, speed: 138, armor: 'mounted', height: 82, hw: 24, scale: 1, combat: true, mass: 2.4,
    atk: { type: 'slash', dmg: 30, cd: 1.2, range: 44, windup: 0.28, dur: 0.7 },
    charge: { mult: 2.8, ready: 0.75, knock: 260 },
    ability: { id: 'gallop', name: 'Thundering Charge', cd: 7, desc: 'Drive the armoured horse into a full charge.' },
    desc: 'Rider and horse both in mail and scale. Slower than camels, far harder to stop.',
  },
  brute: {
    id: 'brute', name: 'Ghul', role: 'Champion', cost: 650, train: 16, pop: 4, enemyOnly: true,
    hp: 1500, speed: 54, armor: 'heavy', height: 110, hw: 22, scale: 2.0, combat: true, mass: 3,
    atk: { type: 'crush', dmg: 60, cd: 2.2, range: 62, windup: 0.75, dur: 1.4, cleave: true, knock: 260 },
    desc: 'A hulking desert ghoul with a bone club. Swats soldiers aside and shrugs off swords.',
  },
  warlord: {
    id: 'warlord', name: 'The Ifrit', role: 'Boss', cost: 0, train: 0, pop: 0, enemyOnly: true,
    hp: 3800, speed: 62, armor: 'heavy', height: 132, hw: 26, scale: 2.4, combat: true, mass: 5,
    atk: { type: 'slash', dmg: 70, cd: 1.8, range: 70, windup: 0.55, dur: 1.1, cleave: true, knock: 300 },
    ability: { id: 'warcry', name: 'Roar of Fire', cd: 16, auto: true, desc: 'Drives nearby allies into a frenzy.' },
    desc: 'A fire djinn crowned in flame, risen from the lava fields. Cleaves through lines with a great curved blade.',
  },
  elephant: {
    id: 'elephant', name: 'War Elephant', role: 'War beast', cost: 600, train: 14, pop: 4, aiOnly: true,
    hp: 1700, speed: 44, armor: 'beast', height: 118, hw: 34, scale: 1, combat: true, mass: 5,
    atk: { type: 'crush', dmg: 46, cd: 1.9, range: 62, windup: 0.55, dur: 1.2, cleave: true, knock: 240 },
    howdah: { dmg: 13, cd: 1.6, range: 380 },
    desc: 'A Persian war elephant with archers in a tower on its back. Tramples lines; spears and arrows bring it down.',
    beast: true,
  },
  // Enemy commanders lead their armies in campaign battles. Beaten, they withdraw from the field.
  hormozd: {
    id: 'hormozd', name: 'Hormozd', role: 'Persian commander', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'horse',
    hp: 2600, speed: 118, armor: 'mounted', height: 90, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 44, cd: 1.0, range: 50, windup: 0.25, dur: 0.65, cleave: true, knock: 160 },
    ability: { id: 'warcry', name: 'Rally', cd: 16, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'Persian governor of the frontier, who met Khalid at the Battle of Chains.',
  },
  bahman: {
    id: 'bahman', name: 'Bahman Jadhuyih', role: 'Persian general', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, beast: true,
    hp: 3600, speed: 42, armor: 'beast', height: 128, hw: 36, scale: 1.08, combat: true, mass: 6,
    atk: { type: 'crush', dmg: 56, cd: 1.8, range: 64, windup: 0.55, dur: 1.2, cleave: true, knock: 260 },
    howdah: { dmg: 16, cd: 1.3, range: 400 },
    ability: { id: 'warcry', name: 'Rally', cd: 18, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'The veteran general who brought war elephants to the Battle of the Bridge.',
  },
  rostam: {
    id: 'rostam', name: 'Rostam Farrokhzad', role: 'Persian commander-in-chief', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'horse',
    hp: 3400, speed: 112, armor: 'mounted', height: 92, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 52, cd: 0.95, range: 52, windup: 0.24, dur: 0.62, cleave: true, knock: 180 },
    ability: { id: 'warcry', name: 'Rally', cd: 15, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'The great general of the Sasanian empire, who commanded at al-Qadisiyyah.',
  },
  theodore: {
    id: 'theodore', name: 'Theodore', role: 'Roman general', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'horse',
    hp: 2800, speed: 114, armor: 'mounted', height: 92, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 46, cd: 0.95, range: 50, windup: 0.24, dur: 0.62, cleave: true, knock: 170 },
    ability: { id: 'warcry', name: 'Rally', cd: 16, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'Brother of the emperor Heraclius, who led the Roman army at Ajnadayn.',
  },
  vahan: {
    id: 'vahan', name: 'Vahan', role: 'Roman commander-in-chief', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'horse',
    hp: 3600, speed: 112, armor: 'mounted', height: 92, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 54, cd: 0.95, range: 52, windup: 0.24, dur: 0.62, cleave: true, knock: 180 },
    ability: { id: 'warcry', name: 'Rally', cd: 15, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'The Armenian general who commanded the great Roman army at the Yarmouk.',
  },
  jabalah: {
    id: 'jabalah', name: 'Jabalah ibn al-Aiham', role: 'Ghassanid king', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'camel',
    hp: 2600, speed: 150, armor: 'mounted', height: 92, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 42, cd: 0.9, range: 50, windup: 0.22, dur: 0.6, cleave: true, knock: 170 },
    ability: { id: 'warcry', name: 'Rally', cd: 16, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'The last king of the Ghassanid Arabs, Rome\'s allies on the desert frontier.',
  },
  // Heroes ride to the player's aid in scripted campaign battles. They cannot be trained,
  // commanded or killed.
  // Enemy commanders of the later campaigns.
  george: {
    id: 'george', name: 'George of Babylon', role: 'Roman garrison commander', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'horse',
    hp: 2800, speed: 110, armor: 'mounted', height: 92, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 46, cd: 1.0, range: 50, windup: 0.25, dur: 0.64, cleave: true, knock: 170 },
    ability: { id: 'warcry', name: 'Rally', cd: 16, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'A commander of the garrison of Babylon Fortress in Egypt; his name and role are uncertain in the sources.',
  },
  qalidurut: {
    id: 'qalidurut', name: 'Qalidurut', role: 'King of Makuria', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'horse',
    hp: 3200, speed: 112, armor: 'mounted', height: 92, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 50, cd: 0.95, range: 50, windup: 0.24, dur: 0.62, cleave: true, knock: 170 },
    ability: { id: 'warcry', name: 'Rally', cd: 15, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'The Makurian king remembered for agreeing the Baqt, the treaty that kept Nubia independent.',
  },
  khurrazad: {
    id: 'khurrazad', name: 'Khurrazad', role: 'Persian commander', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'horse',
    hp: 2700, speed: 116, armor: 'mounted', height: 90, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 44, cd: 1.0, range: 50, windup: 0.25, dur: 0.65, cleave: true, knock: 160 },
    ability: { id: 'warcry', name: 'Rally', cd: 16, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'The Persian commander al-Baladhuri names at Jalula, behind the earthworks on the Diyala road.',
  },
  mardanshah: {
    id: 'mardanshah', name: 'Mardanshah', role: 'Persian commander', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'horse',
    hp: 3400, speed: 112, armor: 'mounted', height: 92, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 52, cd: 0.95, range: 52, windup: 0.24, dur: 0.62, cleave: true, knock: 180 },
    ability: { id: 'warcry', name: 'Rally', cd: 15, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'A Persian commander of the army that held the approaches to Nahavand.',
  },
  gregory: {
    id: 'gregory', name: 'Exarch Gregory', role: 'Patrician of Carthage', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'horse',
    hp: 3400, speed: 114, armor: 'mounted', height: 92, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 52, cd: 0.95, range: 52, windup: 0.24, dur: 0.62, cleave: true, knock: 180 },
    ability: { id: 'warcry', name: 'Rally', cd: 15, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'The Byzantine Exarch of Africa who declared independence from Constantinople and met the Muslim host at Sufetula in 647.',
  },
  mahoe: {
    id: 'mahoe', name: 'Mahoe Suri', role: 'Marzban of Merv', cost: 0, train: 0, pop: 0, enemyOnly: true, commander: true, mount: 'horse',
    hp: 3600, speed: 116, armor: 'mounted', height: 92, hw: 24, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 54, cd: 0.92, range: 52, windup: 0.24, dur: 0.62, cleave: true, knock: 185 },
    ability: { id: 'warcry', name: 'Rally', cd: 15, auto: true, desc: 'Rallies nearby soldiers.' },
    desc: 'Governor of Merv and lord of the Silk Road marches who rallied Sogdian and steppe riders along the Oxus.',
  },
  // Heroes of the later campaigns.
  ahnaf: {
    id: 'ahnaf', name: 'al-Ahnaf ibn Qays', role: 'Commander of Khorasan', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 2700, speed: 164, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 60, cd: 0.85, range: 50, windup: 0.22, dur: 0.6, cleave: true, knock: 200 },
    desc: 'Tamimi commander famed for patience and discipline, who led the frontier campaigns across Khorasan to the Oxus.',
  },
  amr: {
    id: 'amr', name: 'Amr ibn al-As', role: 'Commander', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 2800, speed: 165, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 64, cd: 0.85, range: 50, windup: 0.22, dur: 0.6, cleave: true, knock: 210 },
    desc: 'The commander who led the conquest of Egypt, from Pelusium to Babylon and Alexandria.',
  },
  abdallah: {
    id: 'abdallah', name: "Abdallah ibn Sa'd", role: 'Commander', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 2600, speed: 165, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 56, cd: 0.85, range: 50, windup: 0.22, dur: 0.6, cleave: true, knock: 200 },
    desc: 'Governor of Egypt who led the expedition to Dongola in 652 and agreed the Baqt with Makuria.',
  },
  hashim: {
    id: 'hashim', name: 'Hashim ibn Utba', role: 'Commander', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 2600, speed: 168, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 60, cd: 0.85, range: 50, windup: 0.22, dur: 0.6, cleave: true, knock: 200 },
    desc: 'The commander the sources place at the head of the army at Jalula.',
  },
  numan: {
    id: 'numan', name: "Nu'man ibn Muqrin", role: 'Commander', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 2600, speed: 164, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 58, cd: 0.85, range: 50, windup: 0.22, dur: 0.6, cleave: true, knock: 200 },
    desc: 'Who commanded the army at Nahavand and fell there; Hudhayfa ibn al-Yaman took up the command.',
  },
  hudhayfa: {
    id: 'hudhayfa', name: 'Hudhayfa ibn al-Yaman', role: 'Commander', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 2800, speed: 166, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 62, cd: 0.85, range: 50, windup: 0.22, dur: 0.6, cleave: true, knock: 210 },
    desc: "Who carried the army forward at Nahavand after Nu'man ibn Muqrin fell.",
  },
  khalid: {
    id: 'khalid', name: 'Khalid ibn al-Walid', role: 'Commander', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 3000, speed: 170, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 80, cd: 0.8, range: 52, windup: 0.22, dur: 0.6, cleave: true, knock: 230 },
    desc: 'The undefeated general of the early conquests, who crossed from Iraq to Syria through the desert.',
  },
  qaqa: {
    id: 'qaqa', name: "al-Qa'qa' ibn Amr", role: 'Champion', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 2600, speed: 160, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 66, cd: 0.85, range: 50, windup: 0.22, dur: 0.6, cleave: true, knock: 200 },
    desc: 'Arrived with reinforcements in small bands so the enemy would count an army, and turned the war elephants back.',
  },
  khawlah: {
    id: 'khawlah', name: 'Khawlah bint al-Azwar', role: 'Champion', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 2400, speed: 178, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 58, cd: 0.7, range: 50, windup: 0.2, dur: 0.55, cleave: true, knock: 190 },
    desc: 'Veiled in black, she charged alone through the Roman lines to free her captured brother.',
  },
  dirar: {
    id: 'dirar', name: 'Dirar ibn al-Azwar', role: 'Champion', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 2400, speed: 182, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 60, cd: 0.7, range: 50, windup: 0.2, dur: 0.55, cleave: true, knock: 190 },
    desc: 'A famous champion of the Syrian campaign, remembered for charging the Roman ranks without his armour.',
  },
  muthanna: {
    id: 'muthanna', name: 'al-Muthanna ibn Haritha', role: 'Commander', cost: 0, train: 0, pop: 0, hero: true, immortal: true, mount: 'horse',
    hp: 2600, speed: 165, armor: 'mounted', height: 94, hw: 26, scale: 1, combat: true, mass: 3,
    atk: { type: 'slash', dmg: 58, cd: 0.85, range: 50, windup: 0.22, dur: 0.6, cleave: true, knock: 200 },
    desc: 'Chief of the Banu Shayban, who raided the Persian frontier and held the bridge for the retreat.',
  },
  guard: {
    id: 'guard', name: 'Mobile Guard', role: 'Elite cavalry', cost: 0, train: 0, pop: 0, hero: true, mount: 'horse',
    hp: 700, speed: 172, armor: 'mounted', height: 90, hw: 24, scale: 1, combat: true,
    atk: { type: 'slash', dmg: 36, cd: 0.95, range: 44, windup: 0.24, dur: 0.6 },
    charge: { mult: 2.6, ready: 0.5, knock: 250 },
    desc: 'Picked horsemen who rode with Khalid, the fastest cavalry of the age.',
  },
  rider: {
    id: 'rider', name: 'Tribal Rider', role: 'Reinforcement', cost: 0, train: 0, pop: 0, hero: true, mount: 'camel',
    hp: 520, speed: 160, armor: 'mounted', height: 90, hw: 24, scale: 1, combat: true,
    atk: { type: 'slash', dmg: 30, cd: 1.0, range: 44, windup: 0.26, dur: 0.65 },
    charge: { mult: 2.4, ready: 0.6, knock: 220 },
    desc: 'Reinforcements riding in on camels.',
  },
};

// Types the AI may train beyond the player's roster.
export const AI_TRAINABLE = ['elephant'];
export const HERO_TYPES = ['khalid', 'qaqa', 'khawlah', 'dirar', 'muthanna', 'amr', 'abdallah', 'hashim', 'numan', 'hudhayfa', 'ahnaf'];
export const COMMANDER_TYPES = ['hormozd', 'bahman', 'rostam', 'theodore', 'vahan', 'jabalah', 'george', 'qalidurut', 'khurrazad', 'mardanshah', 'gregory', 'mahoe'];

// The name a narrow unit card shows (a phone, a laptop with eight cards): one short word that fits
// at 12 px, never shrunk below it. The full name is on wide cards, in the tooltip and the
// accessible name.
export const SHORT_NAME = {
  miner: 'Miner', blade: 'Sword', archer: 'Archer', shield: 'Spear', lancer: 'Rider', storm: 'Naffat', catapult: 'Mangonel',
  mubariz: 'Mubariz', sapper: 'Sapper', banner: 'Banner', horsearcher: 'Horsebow', ballista: 'Ballista', cataphract: 'Armoured', elephant: 'Elephant',
};

export const CORE_TRAINABLE = ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'];
export const TRAINABLE = [...CORE_TRAINABLE, 'sapper', 'banner', 'horsearcher', 'ballista'];
export const COMBAT_TYPES = ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz', 'sapper', 'banner', 'horsearcher', 'ballista'];
export const ALL_TRAINABLE = [...TRAINABLE, 'elephant', 'cataphract', 'brute'];
// Units the Grand Muster lets the player field, whichever side they come from.
export const MUSTER_POOL = ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz', 'sapper', 'banner', 'horsearcher', 'ballista', 'cataphract', 'elephant', 'brute'];
export const MUSTER_SLOTS = 7;

for (const def of Object.values(UNITS)) {
  if (!def.atk) continue; // the mission objective units do not fight
  const dps = def.atk.dmg / def.atk.cd * (def.atk.splash || def.atk.cleave ? 1.6 : 1) * (def.atk.chain ? 1.8 : 1);
  def.power = Math.sqrt(def.hp * dps) * (def.ranged ? 1.25 : 1);
}

// The Forge: projects that last the whole battle. The smiths work on one at a time and one more
// can wait behind it. Each project names the soldiers it touches (`for`, shown as portraits and
// as a badge on their cards) and only appears when one of them (`needs`) can be trained.
// Effects: `team` multiplies (or switches on) a side-wide modifier, `unit` multiplies one kind
// of soldier's stats, `pop` raises the army limit, `fort` strengthens the citadel, and `looks`
// changes how the soldiers are drawn (mail shirts, longer spears, fire arrows...).
const FORGE_ARMY = ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz', 'sapper', 'banner', 'horsearcher', 'ballista'];
const lookAll = (types, tag) => Object.fromEntries(types.map((t) => [t, [tag]]));
export const RESEARCH = [
  // Camp and citadel.
  { id: 'picks', brief: 'miners carry 50% more', group: 'camp', name: 'Prospector Picks', cost: 220, time: 22, needs: ['miner'], for: ['miner'], desc: 'Miners carry 50% more and dig 25% faster.', team: { carry: 1.5, mineSpeed: 1.25 }, looks: { miner: ['picks'] } },
  { id: 'barracks', brief: 'army limit +12', group: 'camp', name: 'War Camp', cost: 280, time: 25, needs: ['miner'], for: [], desc: 'Room in camp for twelve more soldiers.', pop: 12 },
  { id: 'watch', brief: 'the tower shoots faster and further', group: 'camp', name: 'Watchmen', cost: 300, time: 25, needs: ['miner'], for: [], desc: 'The tower shoots 40% faster and 20% further.', team: { turretRate: 0.71, turretRange: 1.2 } },
  { id: 'walls', brief: 'citadel health +40%', group: 'camp', name: 'Mud-Brick Ramparts', cost: 380, time: 30, needs: ['miner'], for: [], desc: 'Citadel health +40%, and 30% of it repaired.', fort: { hp: 1.4, repair: 0.3 } },
  // The army.
  { id: 'steel', brief: 'melee hits 20% harder', group: 'army', name: 'Crucible Steel', cost: 320, time: 28, needs: ['blade', 'shield', 'lancer', 'mubariz'], for: ['blade', 'shield', 'lancer', 'mubariz'], desc: 'Swords, spears and lances hit 20% harder.', team: { melee: 1.2 }, looks: lookAll(['blade', 'shield', 'lancer', 'mubariz'], 'steel') },
  { id: 'armor', brief: 'every soldier +20% health', group: 'army', name: 'Mail Coats', cost: 400, time: 32, needs: FORGE_ARMY, for: FORGE_ARMY, desc: 'Every soldier +20% health, those fighting too.', team: { hp: 1.2 }, looks: lookAll(FORGE_ARMY, 'armor') },
  { id: 'bodkin', brief: 'arrows hit 25% harder', group: 'army', name: 'Bodkin Arrows', cost: 280, time: 24, needs: ['archer', 'horsearcher'], for: ['archer', 'horsearcher'], desc: 'Archers, Horse Archers and the tower hit 25% harder.', team: { arrow: 1.25, turret: 1.25 }, looks: { archer: ['bodkin'] } },
  { id: 'fire', brief: 'arrows set foes ablaze', group: 'army', name: 'Naphtha Arrows', cost: 380, time: 30, needs: ['archer', 'horsearcher'], after: 'bodkin', for: ['archer', 'horsearcher'], desc: 'Archers, Horse Archers and the tower set foes ablaze.', team: { fire: true }, looks: { archer: ['bodkin', 'fire'] } },
  { id: 'spears', brief: 'Spearmen reach 40% further', group: 'army', name: 'Long Spears', cost: 300, time: 26, needs: ['shield'], for: ['shield'], desc: 'Spearmen reach 40% further and impale riders twice as hard.', unit: { shield: { range: 1.4 } }, team: { impale: 2 }, looks: { shield: ['spears'] } },
  { id: 'barding', brief: 'riders +30% health', group: 'army', name: 'Iron Barding', cost: 340, time: 28, needs: ['lancer', 'cataphract'], for: ['lancer', 'cataphract'], desc: 'Camel Riders and Cataphracts +30% health; charges hit 20% harder.', unit: { lancer: { hp: 1.3, charge: 1.2 }, cataphract: { hp: 1.3, charge: 1.2 } }, looks: { lancer: ['barding'] } },
  { id: 'focus', brief: 'naphtha burns hotter and leaps further', group: 'army', name: 'Refined Naphtha', cost: 380, time: 30, needs: ['storm'], for: ['storm'], desc: 'Naffat fire burns 20% hotter and leaps to 2 more.', team: { chain: 2, magic: 1.2 }, looks: { storm: ['focus'] } },
  { id: 'firepots', brief: 'Mangonel stones burst into flame', group: 'army', name: 'Fire Pots', cost: 360, time: 30, needs: ['catapult'], for: ['catapult'], desc: 'Mangonel stones burn and splash 25% wider.', unit: { catapult: { splash: 1.25 } }, team: { boulderFire: true }, looks: { catapult: ['firepots'] } },
  { id: 'oath', brief: 'Mubarizun +35% health', group: 'army', name: "Champions' Oath", cost: 320, time: 28, needs: ['mubariz'], for: ['mubariz'], desc: 'Mubarizun +35% health; Challenge 40% sooner.', unit: { mubariz: { hp: 1.35, abilityCd: 0.6 } }, looks: { mubariz: ['oath'] } },
];

// Tier-2 Capstone Forge pairs: mutually exclusive late-battle specializations.
// Picking one in a pair locks its counterpart for the rest of that battle.
export const CAPSTONES = [
  { id: 'cap-damascus', pair: 'arms', pairName: 'Arms', group: 'capstone', name: 'Damascus Temper', brief: 'melee hits 12% harder, through armour', cost: 420, time: 30, after: 'steel', needs: ['blade', 'shield', 'lancer', 'mubariz', 'sapper'], for: ['blade', 'mubariz', 'sapper'], desc: 'Watered-steel blades hit 12% harder and cut through a quarter of heavy armour.', team: { melee: 1.12, armorPierce: 0.25 } },
  { id: 'cap-bastion', pair: 'arms', pairName: 'Arms', group: 'capstone', name: 'Towering Shields', brief: 'shield troops 20% tougher', cost: 420, time: 30, after: 'armor', needs: ['shield', 'sapper', 'banner'], for: ['shield', 'sapper', 'banner'], desc: 'Spearmen, Sappers and Standard-Bearers have 20% more health, and brace harder against a charge.', unit: { shield: { hp: 1.2 }, sapper: { hp: 1.2 }, banner: { hp: 1.2 } }, team: { braceBonus: 0.8 } },
  { id: 'cap-counterweight', pair: 'siege', pairName: 'Siege', group: 'capstone', name: 'Counterweight Arm', brief: 'Mangonels reach farther, hit walls harder', cost: 440, time: 30, after: 'firepots', needs: ['catapult'], for: ['catapult'], desc: 'Mangonels throw 18% farther and hit 15% harder.', unit: { catapult: { range: 1.18, dmg: 1.15 } } },
  { id: 'cap-ironbolts', pair: 'siege', pairName: 'Siege', group: 'capstone', name: 'Heavy Iron Bolts', brief: 'bolts pierce two more and hit harder', cost: 440, time: 30, after: 'bodkin', needs: ['ballista'], for: ['ballista'], desc: 'Ballista bolts pass through two more soldiers in a line, and hit 20% harder.', unit: { ballista: { dmg: 1.2 } }, team: { boltPierce: 2 } },
  { id: 'cap-parthian', pair: 'saddle', pairName: 'Saddle', group: 'capstone', name: 'Parthian Drills', brief: 'Horse Archers shoot 20% faster', cost: 420, time: 28, after: 'bodkin', needs: ['horsearcher'], for: ['horsearcher'], desc: 'Horse Archers shoot 20% faster and ride 12% faster.', unit: { horsearcher: { cd: 0.8, speed: 1.12 } } },
  { id: 'cap-stirrups', pair: 'saddle', pairName: 'Saddle', group: 'capstone', name: 'Iron Stirrups', brief: 'charges hit 20% harder', cost: 420, time: 28, after: 'barding', needs: ['lancer', 'cataphract'], for: ['lancer', 'cataphract'], desc: 'Horsemen reach a full gallop sooner, and their charges hit 20% harder.', unit: { lancer: { charge: 1.2 }, cataphract: { charge: 1.2 } }, team: { chargeReady: 0.75 } },
];
export const ALL_RESEARCH = [...RESEARCH, ...CAPSTONES];

export const MAPS = [
  {
    id: 'sunscar', name: 'Red Wadi', art: 'sunscar.webp', horizon: 0.76, width: 3200, weather: 'dust',
    blurb: 'Red sandstone arches over a dry, wind-scoured valley on the caravan road.',
    ground: { top: '#b46a42', mid: '#8a4c2e', low: '#4f2a19', fleck: '#e6b08a', grass: '#a88a4a', path: '#a8714a' },
    grade: { top: 'rgba(255, 180, 90, 0.05)', bottom: 'rgba(50, 20, 10, 0.32)' }, haze: '#e2b48d', props: 'desert',
  },
  {
    id: 'fogfen', name: 'Reed Marshes', art: 'reed-marshes.webp', horizon: 0.73, width: 3000, weather: 'fireflies',
    blurb: 'Misty reed beds where the two great rivers meet the sea.',
    ground: { top: '#7d7a3c', mid: '#5c5a2a', low: '#2a2914', fleck: '#d2cc8e', grass: '#8c9c48', path: '#857a48' },
    grade: { top: 'rgba(255, 220, 170, 0.05)', bottom: 'rgba(16, 20, 8, 0.32)' }, haze: '#c9c2a6', props: 'marsh',
  },
  {
    id: 'iron-ridge', name: 'Juniper Heights', art: 'juniper-heights.webp', horizon: 0.75, width: 3000, weather: 'mist',
    blurb: 'Juniper woods and old farm terraces on the high Sarawat road, under a copper sky.',
    ground: { top: '#a8692a', mid: '#87521f', low: '#3e2410', fleck: '#ebb574', grass: '#9a8a40', path: '#b07a3a' },
    grade: { top: 'rgba(255, 150, 80, 0.06)', bottom: 'rgba(30, 14, 6, 0.34)' }, haze: '#c39478', props: 'highland',
  },
  {
    id: 'cinder', name: 'Harrat of Embers', art: 'harrat-of-embers.webp', horizon: 0.725, width: 3200, weather: 'embers',
    blurb: 'Black lava fields where the Ifrit holds court, ash drifting from a smouldering crater.',
    ground: { top: '#4b4142', mid: '#383032', low: '#1a1517', fleck: '#a89490', grass: '#5c4c48', path: '#554848' },
    grade: { top: 'rgba(255, 90, 40, 0.06)', bottom: 'rgba(14, 6, 6, 0.40)' }, haze: '#8f6a62', props: 'lava',
  },
  {
    id: 'frostmere', name: 'Taurus Snows', art: 'frostmere.webp', horizon: 0.765, width: 3200, weather: 'snow',
    blurb: 'A frozen pass in the Taurus mountains, on the Roman frontier.',
    ground: { top: '#c9d2e3', mid: '#9aa6bf', low: '#5f6a85', fleck: '#ffffff', grass: '#a7b2c9', path: '#b4bdd0' },
    grade: { top: 'rgba(120, 140, 200, 0.06)', bottom: 'rgba(30, 36, 70, 0.30)' }, haze: '#c7cee6', ink: '#161a26', props: 'snow',
  },
];

MAPS.push(
  {
    id: 'euphrates', name: 'Euphrates Crossing', art: 'euphrates.webp', horizon: 0.765, width: 3200, weather: 'mist',
    blurb: 'Palm groves and irrigation channels where a bridge of boats spans the river.',
    ground: { top: '#b97a42', mid: '#8f5a30', low: '#4a2e18', fleck: '#e8c08a', grass: '#9a9a52', path: '#b07a4a' },
    grade: { top: 'rgba(60, 60, 40, 0.08)', bottom: 'rgba(20, 16, 8, 0.34)' }, haze: '#b8b08e', props: 'river',
  },
  {
    id: 'ctesiphon', name: 'Plain of Ctesiphon', art: 'ctesiphon.webp', horizon: 0.735, width: 3400, weather: 'dust',
    blurb: 'The Tigris plain at dusk, below the great arch of the Persian palace.',
    ground: { top: '#b46d34', mid: '#8a4f26', low: '#472814', fleck: '#e6b07a', grass: '#a08a4a', path: '#a86c3c' },
    grade: { top: 'rgba(255, 150, 80, 0.06)', bottom: 'rgba(40, 16, 8, 0.36)' }, haze: '#d4a07a', props: 'persian',
  },
  {
    id: 'damascus', name: 'Orchards of Damascus', art: 'damascus.webp', horizon: 0.74, width: 3200, weather: 'mist',
    blurb: 'Olive and fruit orchards in a green valley below the walls of the city.',
    ground: { top: '#b0723c', mid: '#87552c', low: '#452a16', fleck: '#e2bb86', grass: '#8fa058', path: '#a87444' },
    grade: { top: 'rgba(60, 70, 40, 0.06)', bottom: 'rgba(16, 18, 8, 0.34)' }, haze: '#a9ad8c', props: 'orchard',
  },
  {
    id: 'nile', name: 'Nile Delta', art: 'nile-delta.webp', horizon: 0.724, width: 3200, weather: 'mist',
    blurb: 'Papyrus, palms and flooded fields on a branch of the Nile, below a Roman frontier town.',
    ground: { top: '#c98f55', mid: '#a06c3a', low: '#553719', fleck: '#f0c690', grass: '#9a9a52', path: '#b9834c' },
    grade: { top: 'rgba(255, 200, 120, 0.05)', bottom: 'rgba(30, 20, 8, 0.32)' }, haze: '#d6c6a4', props: 'nile',
  },
  {
    id: 'dongola', name: 'Dongola on the Nile', art: 'dongola.webp', horizon: 0.724, width: 3200, weather: 'dust',
    blurb: 'Granite boulders in the river and a town of mud brick and stone on the ridge: the heart of Makuria.',
    ground: { top: '#e8a556', mid: '#bf8139', low: '#64401c', fleck: '#ffd79a', grass: '#b0944a', path: '#d29a55' },
    grade: { top: 'rgba(255, 190, 100, 0.06)', bottom: 'rgba(50, 26, 8, 0.32)' }, haze: '#e6c9a0', props: 'nubia',
  },
  {
    id: 'nahavand', name: 'Valley of Nahavand', art: 'nahavand.webp', horizon: 0.72, width: 3200, weather: 'mist',
    blurb: 'A green upland valley in the Zagros, poplars along the river and snow on the far peaks.',
    ground: { top: '#8f7638', mid: '#6c5829', low: '#332a13', fleck: '#d8c48a', grass: '#8a9a4a', path: '#9a8040' },
    grade: { top: 'rgba(200, 220, 255, 0.05)', bottom: 'rgba(16, 18, 10, 0.32)' }, haze: '#b9bfae', props: 'zagros',
  },
  // The later campaign battles (paintings by Codex). The night wadi is the Red Wadi after dark,
  // for the Oasis Raid only.
  {
    id: 'nightwadi', name: 'The Wadi by Night', art: 'night-wadi.webp', horizon: 0.76, width: 3000, weather: 'fireflies', campaignOnly: true,
    blurb: 'The Red Wadi under the moon, where outlaws know every rock.',
    ground: { top: '#4a3a44', mid: '#33283a', low: '#16111c', fleck: '#8f86a8', grass: '#4d5a52', path: '#4a3c48' },
    grade: { top: 'rgba(60, 90, 170, 0.1)', bottom: 'rgba(6, 6, 20, 0.45)' }, haze: '#56607e', props: 'desert',
  },
  {
    id: 'walaja', name: 'Plain of Walaja', art: 'walaja.webp', horizon: 0.74, width: 3400, weather: 'dust',
    blurb: 'Open steppe near the Euphrates, with low rises on either hand where horsemen could hide.',
    ground: { top: '#b88848', mid: '#946a34', low: '#4c3418', fleck: '#ecc88c', grass: '#a89048', path: '#b08048' },
    grade: { top: 'rgba(255, 190, 110, 0.06)', bottom: 'rgba(40, 22, 8, 0.32)' }, haze: '#e0bc8c', props: 'plain',
  },
  {
    id: 'samawa', name: 'The Samawa', art: 'samawa.webp', horizon: 0.74, width: 4200, weather: 'dust',
    blurb: 'The waterless desert between Iraq and Syria, its old wells days apart.',
    ground: { top: '#c88c4c', mid: '#a46c34', low: '#53361a', fleck: '#f2cf94', grass: '#b09048', path: '#c08a4c' },
    grade: { top: 'rgba(255, 200, 120, 0.07)', bottom: 'rgba(50, 26, 8, 0.3)' }, haze: '#e8c08c', props: 'dunes',
  },
  {
    id: 'jerusalem', name: 'Hills of Jerusalem', art: 'jerusalem.webp', horizon: 0.74, width: 3600, weather: 'mist',
    blurb: 'Terraced olive groves in the Judean hills, and the walls of the holy city on its height.',
    ground: { top: '#a8844c', mid: '#86683a', low: '#3e301a', fleck: '#e4cc96', grass: '#8a9448', path: '#a8844e' },
    grade: { top: 'rgba(255, 215, 170, 0.06)', bottom: 'rgba(24, 20, 10, 0.3)' }, haze: '#d8c6a4', props: 'orchard',
  },
  {
    id: 'isfahan', name: 'Plains of Isfahan', art: 'isfahan.webp', horizon: 0.74, width: 3400, weather: 'dust',
    blurb: 'Golden steppe along the Zayanderud river, before the mud-brick towers of Jayy and the snow-capped Zagros.',
    ground: { top: '#cc9c5c', mid: '#a2763e', low: '#583d1e', fleck: '#f2d39c', grass: '#7d8e46', path: '#bf8e4e' },
    grade: { top: 'rgba(255, 200, 120, 0.06)', bottom: 'rgba(42, 24, 10, 0.30)' }, haze: '#e4c79a', props: 'persian',
  },
  {
    id: 'alexandria', name: 'Harbor of Alexandria', art: 'alexandria.webp', horizon: 0.762, width: 3400, weather: 'mist',
    blurb: 'Limestone sea-walls and classical porticoes across turquoise Mediterranean water, beneath the Pharos lighthouse.',
    ground: { top: '#d2ab72', mid: '#aa844e', low: '#5b4426', fleck: '#f4dcb0', grass: '#7f9254', path: '#c59d66' },
    grade: { top: 'rgba(130, 200, 255, 0.06)', bottom: 'rgba(28, 22, 12, 0.28)' }, haze: '#c4d8e4', props: 'orchard',
  },
  {
    id: 'carthage', name: 'Plains of Carthage', art: 'carthage.webp', horizon: 0.74, width: 3400, weather: 'dust',
    blurb: 'Roman forum ruins, limestone aqueduct arches and sunlit olive groves overlooking the Mediterranean coast of Ifriqiya.',
    ground: { top: '#d6ac6a', mid: '#ae8448', low: '#5c4220', fleck: '#f5d9a4', grass: '#7a8a48', path: '#c99f60' },
    grade: { top: 'rgba(255, 206, 128, 0.07)', bottom: 'rgba(38, 24, 10, 0.28)' }, haze: '#ebd1a0', props: 'orchard',
  },
  {
    id: 'khorasan', name: 'Steppe of Khorasan', art: 'khorasan.webp', horizon: 0.74, width: 3500, weather: 'dust',
    blurb: 'Jade river canals and mud-brick Silk Road walls beneath the snow-dusted peaks beyond the Oxus.',
    ground: { top: '#d0a360', mid: '#a87d42', low: '#583f1e', fleck: '#f3d6a0', grass: '#7a9050', path: '#c49656' },
    grade: { top: 'rgba(145, 215, 210, 0.05)', bottom: 'rgba(42, 26, 10, 0.30)' }, haze: '#e5cc9c', props: 'plain',
  },
);

export const DIFFICULTIES = [
  { id: 'recruit', name: 'Recruit', desc: 'A cautious foe that builds slowly.', incomeMult: 0.8, think: 2.2, maxMiners: 5, attackRatio: 1.6, minArmy: 5, research: 0.25, abilities: false, fortressHp: 3200 },
  { id: 'soldier', name: 'Soldier', desc: 'A fair fight with sensible counters.', incomeMult: 1.0, think: 1.5, maxMiners: 8, attackRatio: 1.3, minArmy: 5, research: 0.55, abilities: true, fortressHp: 3800 },
  { id: 'veteran', name: 'Veteran', desc: 'Strong economy, quick to punish mistakes. Its riders hunt your engines.', tactics: true, incomeMult: 1.2, think: 1.0, maxMiners: 10, attackRatio: 1.12, minArmy: 4, research: 0.85, abilities: true, fortressHp: 4300 },
  { id: 'warlord', name: 'Conqueror', desc: 'Relentless. Out-mines and out-thinks you, and sounds a war horn of its own.', tactics: true, incomeMult: 1.45, think: 0.7, maxMiners: 12, attackRatio: 0.98, minArmy: 4, research: 1, abilities: true, fortressHp: 5000 },
];

export const PLAYER_FORTRESS_HP = 4000;

// `enemy.hardIncome` sets how much more a battle's enemy earns on Hard, where the usual figure
// (CAMPAIGN_DIFFS) would turn a close battle into a wall.
export const CAMPAIGN = [
  {
    id: 1, act: 'The Wells', name: 'The Caravan Road', map: 'sunscar', width: 2600, par: 420,
    honours: [{ kind: 'minersLost', n: 0, text: 'Lose no miners' }, { kind: 'time', n: 420, text: 'Win within 7:00' }],
    units: ['miner', 'blade'], unlock: 'blade',
    brief: 'Sa\'alik outlaws, raiders cast out by their own tribes, have seized the wells of the Red Wadi. Put miners to work, raise a few Swordsmen and burn their camp before it grows.',
    player: { gold: 300, miners: 2 },
    enemy: {
      faction: 'ember', difficulty: 'recruit', units: ['miner', 'blade'], fortressHp: 1300, gold: 100, miners: 2, maxMiners: 3, incomeMult: 0.65, attackRatio: 2.2, minArmy: 6,
      style: 'none', // no raids of its own: one scripted raid teaches Defend (Shelter joins in battle 3)
      script: [{ t: 100, spawn: ['blade', 'blade'], raid: true, raidFor: 35, msg: 'Raiders are going for your miners!', sub: 'Defend: your soldiers fall back to the mines and the walls' }],
    },
    tutorial: true,
  },
  {
    id: 2, act: 'The Wells', name: 'The Ridge Road', map: 'iron-ridge', width: 2800, par: 480,
    honours: [{ kind: 'objectiveTime', n: 120, text: 'Take the spring within 2:00' }, { kind: 'soldiersLost', n: 10, text: 'Lose no more than 10 soldiers' }],
    objective: { kind: 'hold', zone: [0.43, 0.53], seconds: 60, label: 'Hold the spring', place: 'The spring', summary: 'Hold the ridge spring for 60 seconds: keep more of your fighters there than theirs.' },
    units: ['miner', 'blade', 'archer'], unlock: 'archer',
    brief: 'The outlaws who fled the wadi hold the high road and the only spring on it. Take the spring and keep it: plant a Hold banner there (right-click) and hold the ground for a full minute. Their archers hit hard from behind a wall of Swordsmen.',
    player: { gold: 350, miners: 3 },
    enemy: { faction: 'ember', difficulty: 'recruit', units: ['miner', 'blade', 'archer'], fortressHp: 1800, gold: 150, miners: 3, incomeMult: 0.8 },
    tips: ['archer', 'hold'],
  },
  {
    id: 20, act: 'The Wells', name: 'The Oasis Raid', map: 'nightwadi', width: 2800, par: 420, history: 'oasis',
    honours: [{ kind: 'noDouse', n: 0, text: 'Let no beacon be put out' }, { kind: 'lightKills', n: 8, text: "Archers bring down 8 outlaws in the beacons' light" }],
    objective: {
      kind: 'beacons', at: [0.286, 0.446, 0.607, 0.768], light: 3, douse: 6, label: 'Light the beacons',
      reveal: { 1: ['blade', 'blade', 'blade'], 3: ['blade', 'blade', 'blade', 'blade', 'archer'] },
      summary: 'Night. Your archers can only shoot what the fire shows them. Stand a soldier by each of the four beacons until it catches, and keep the outlaws from putting them out. All four burning wins the night.',
    },
    features: { night: { dark: 0.9 } },
    units: ['miner', 'blade', 'archer'],
    tips: ['night', 'beacons'],
    brief: "Night on the caravan road. Outlaws have fallen on a caravan camped in the Red Wadi, and in the dark they are everywhere and nowhere. Your soldiers carry lanterns, so the outlaws can always see you, but your archers can only shoot what the fire shows them. Light the four beacons along the wadi one by one, and the dark will have nowhere left to hide.",
    epilogue: "The night raid is the game's fiction. Caravans crossing Arabia did travel with guards and watch-fires against raiders like the Sa'alik, the outlaw poets of the desert.",
    player: { gold: 500, miners: 4, start: ['blade', 'blade', 'archer'] },
    enemy: {
      faction: 'ember', difficulty: 'recruit', units: ['miner', 'blade', 'archer'], fortressHp: 3000, turret: 0, gold: 250, miners: 3, incomeMult: 0.7, research: 0, attackRatio: 1.8,
      start: ['blade', 'blade', 'archer'],
      script: [
        { t: 55, spawn: ['blade', 'blade'], douse: true, msg: 'Raiders slip through the dark towards your beacon!' },
        { t: 125, spawn: ['blade', 'blade', 'archer'], douse: true, msg: 'More of them, creeping for the fire!' },
        { t: 205, spawn: ['blade', 'blade', 'blade', 'archer'], douse: true, msg: 'The outlaws come for the beacons again!' },
        { t: 290, spawn: ['blade', 'blade', 'blade', 'archer', 'archer'], douse: true, msg: 'Their last band comes out of the rocks!' },
      ],
    },
  },
  {
    id: 26, act: 'The Wells', name: 'The Salt Flats', map: 'sunscar', width: 2800, par: 480,
    grade: { top: 'rgba(255, 226, 155, 0.14)', bottom: 'rgba(62, 32, 12, 0.28)' },
    honours: [{ kind: 'fort', n: 0.65, text: 'Keep your citadel above 65% health' }, { kind: 'time', n: 480, text: 'Win within 8:00' }],
    features: { ridge: { zones: [[0.43, 0.57]], height: 22, ramp: 46 } },
    units: ['miner', 'blade', 'archer'],
    brief: 'At the northern rim of the Red Wadi, a sandstone ridge divides the blazing salt flats. Outlaw bowmen claim the crest to out-shoot any line below. Seize the high ground first, where soldiers shoot 20% farther and strike harder, then break their camp and open the road north to Iraq.',
    epilogue: 'With the northern flats cleared, the caravan road out of the Red Wadi lay open toward the frontier of Iraq.',
    player: { gold: 450, miners: 4, start: ['blade', 'archer'] },
    enemy: {
      faction: 'ember', difficulty: 'recruit', units: ['miner', 'blade', 'archer'], fortressHp: 2100, gold: 180, miners: 3, incomeMult: 0.8, attackRatio: 1.4,
      start: ['blade', 'archer', 'archer'],
      script: [
        { t: 85, spawn: ['blade', 'blade', 'archer', 'archer'], msg: 'Outlaw bowmen rush for the high ridge!' },
        { t: 180, spawn: ['blade', 'blade', 'blade', 'archer', 'archer'], stance: 'attack', msg: 'The salt-flat raiders press from the crest!' },
      ],
    },
    tips: ['archer', 'hold'],
  },
  {
    id: 3, act: 'The Persian Front', name: 'Among the Reeds', map: 'fogfen', width: 2800, par: 540,
    honours: [{ kind: 'braced', n: 30, text: 'Block 30 arrows with braced Spearmen' }, { kind: 'elephants', n: 1, text: 'Bring down the war elephant' }],
    features: {
      mud: { zones: [[0.30, 0.41], [0.58, 0.69]] },
      ridge: { zones: [[0.43, 0.56]], height: 18, ramp: 40 },
    },
    units: ['miner', 'blade', 'archer', 'shield'], unlock: 'shield',
    brief: 'North to Iraq, where flooded reed channels split the frontier around a single firm-ground rise. Seize the dry island in the centre: your archers shoot farther from the ridge while Persian horsemen bog down in the reeds. Brace Spearmen against volleys, then push.',
    player: { gold: 550, miners: 3 },
    enemy: {
      hardIncome: 1.3, faction: 'persian', difficulty: 'recruit', units: ['miner', 'blade', 'archer', 'shield'], fortressHp: 1800, gold: 200, miners: 3, incomeMult: 0.8, attackRatio: 1.45,
      script: [
        { t: 70, spawn: ['blade', 'blade', 'blade', 'archer', 'archer'], msg: 'A Persian war band wades out of the reeds!' },
        { t: 165, spawn: ['lancer', 'lancer'], stance: 'attack', msg: 'Persian horsemen are charging your line!' },
        { t: 250, spawn: ['elephant'], msg: 'A war elephant! Spears and arrows will bring it down.' },
      ],
    },
    tips: ['shield', 'elephant'],
  },
  {
    id: 4, act: 'The Persian Front', name: 'The Sword Arrives', map: 'sunscar', width: 3000, par: 330,
    honours: [{ kind: 'relief', by: 'time', text: 'Hold out until Khalid arrives at 5:30, without your walls falling below 45%' }, { kind: 'minersLost', n: 2, text: 'Lose no more than 2 miners' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer'], unlock: 'lancer',
    brief: 'Hormozd, the Persian governor of the frontier, marches on the citadel with an army many times the size of yours. You cannot win this alone. Hold the walls for as long as you can: riders have been sent for help.',
    player: { gold: 650, miners: 4 },
    enemy: {
      faction: 'persian', difficulty: 'warlord', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'elephant'], fortressHp: 6000, turret: 1.4,
      gold: 1400, miners: 6, maxMiners: 12, incomeMult: 2.4, attackRatio: 0.9, minArmy: 4, think: 0.8,
      start: ['blade', 'blade', 'blade', 'blade', 'blade', 'archer', 'archer', 'archer', 'archer', 'shield', 'shield', 'lancer', 'lancer'],
      script: [
        { t: 20, spawn: ['hormozd'], msg: 'Hormozd rides at the head of the Persian army.', boss: true },
        { t: 45, spawn: ['elephant', 'elephant'], msg: 'Persian war elephants lead the advance!' },
      ],
    },
    allies: [{
      playerHp: 0.45, t: 330, spawn: ['khalid', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard'],
      hero: 'khalid', msg: 'Khalid ibn al-Walid!', sub: 'He crosses the desert with the Mobile Guard. The Persian line breaks!', rout: true,
    }],
    tips: ['lancer', 'control'],
    note: 'Keep your walls above 45% until Khalid arrives for the second star.',
  },
  {
    id: 21, act: 'The Persian Front', name: 'The Chains', map: 'euphrates', width: 3200, par: 600, history: 'chains',
    honours: [{ kind: 'tiredBreaks', n: 3, text: 'Break 3 blocks while they are exhausted' }, { kind: 'commanders', n: 1, text: 'Drive Hormozd from the field' }],
    objective: { kind: 'chains', need: 5, label: 'Break the chains', summary: 'Five blocks of Persian foot, chained together. Fall back and make them march after you until the chain turns amber; then strike. Three of them down and the chain is cut.' },
    features: { chains: true },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer'],
    tips: ['chains'],
    brief: "Khalid ibn al-Walid has come north into Iraq, and Hormozd, the Persian governor of the frontier, waits for him at Kazima. The Persian foot are bound together with chains, the story goes, so that none of them can run. A chained line will not break by force. But it cannot run, and it tires. Fall back and make them march after you; when the chain turns amber, turn and strike.",
    epilogue: "The Battle of Chains (Dhat al-Salasil, 633) opened Khalid's campaign in Iraq. Its chains, and Khalid's duel with Hormozd, come from the account of Sayf ibn Umar; some historians doubt it was a separate battle at all.",
    player: { gold: 700, miners: 5, start: ['khalid', 'guard', 'guard', 'guard'] },
    enemy: {
      faction: 'persian', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'lancer'], fortressHp: 5200, turret: 1.2, gold: 400, miners: 5, incomeMult: 0.85, research: 0.4, attackRatio: 1.6,
      script: [
        { t: 6, spawn: ['shield', 'shield', 'blade', 'blade', 'shield', 'shield'], chain: true, msg: 'A block of chained Persian foot marches out.' },
        { t: 80, spawn: ['shield', 'shield', 'blade', 'blade', 'shield', 'shield'], chain: true, msg: 'A second chained block comes on.' },
        { t: 86, spawn: ['lancer', 'lancer'], msg: 'Persian horsemen ride beside the chains!' },
        { t: 150, spawn: ['shield', 'shield', 'blade', 'blade', 'shield', 'shield'], chain: true, msg: 'Two more chained blocks!' },
        { t: 170, spawn: ['shield', 'shield', 'blade', 'blade', 'archer', 'shield'], chain: true },
        { t: 228, spawn: ['hormozd'], boss: true, msg: 'Hormozd rides out ahead of his last block!' },
        { t: 232, spawn: ['shield', 'shield', 'blade', 'blade', 'shield', 'shield'], chain: true },
      ],
    },
  },
  {
    id: 22, act: 'The Persian Front', name: 'Walaja', map: 'walaja', width: 3400, par: 480, history: 'walaja',
    honours: [{ kind: 'trapFull', text: 'Spring the trap at full strength' }, { kind: 'trapSwift', n: 0.6, text: 'Break 60% of their army within 25 s of springing it' }],
    objective: {
      kind: 'trap', ready: 150, minAt: 30, min: 4, max: 12, columns: ['rider', 'rider', 'guard'], hero: 'muthanna', breakAt: 0.8, swiftIn: 25, label: 'Spring the trap',
      summary: 'Hold your line while two hidden columns ride round behind the Persians. Sound the horn to spring the trap when you choose: the longer you wait, the more riders, but the harder the Persians press. Then break their army.',
    },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer'],
    tips: ['trap'],
    brief: "At Walaja the Persian army and its Arab allies stand on an open plain, sure of their numbers. In the night Khalid sent two columns of horsemen round behind the low rises on either flank. Hold the centre against the whole Persian army. When you sound the horn, the columns fall on their rear: wait longer and more riders are in place, but your line must hold until then.",
    epilogue: "Walaja (633) is remembered as a double envelopment: Khalid held the Persian army in front while hidden cavalry struck its rear. It became one of the most studied battles of the conquests.",
    player: { gold: 650, miners: 5, start: ['khalid', 'blade', 'blade', 'archer', 'archer'] },
    enemy: {
      faction: 'persian', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer'], fortressHp: 5200, turret: 1.2, gold: 400, miners: 6, incomeMult: 1.0, research: 0.4, attackRatio: 1.0, minArmy: 3,
      start: ['shield', 'shield', 'shield', 'shield', 'blade', 'blade', 'blade', 'blade', 'archer', 'archer', 'archer', 'archer'],
      script: [
        { t: 20, spawn: [], stance: 'attack', field: true },
        { t: 60, spawn: ['blade', 'blade', 'blade', 'blade', 'blade', 'shield', 'shield', 'shield', 'archer', 'archer', 'archer', 'lancer', 'lancer', 'lancer'], field: true, at: 0.7, stance: 'attack', msg: 'The Persian army presses your line!' },
        { t: 95, spawn: ['bahman', 'shield', 'shield', 'shield', 'shield', 'shield', 'blade', 'blade', 'blade', 'blade', 'archer', 'archer', 'archer', 'archer', 'lancer', 'lancer'], field: true, at: 0.72, boss: true, stance: 'attack', msg: 'Bahman throws in the heavy infantry!' },
        { t: 125, spawn: ['lancer', 'lancer', 'lancer', 'lancer', 'lancer', 'blade', 'blade', 'blade', 'blade', 'blade', 'shield', 'shield', 'shield', 'archer', 'archer', 'archer', 'archer', 'blade'], field: true, at: 0.7, stance: 'attack', msg: 'Their reserve charges: hold the line!' },
      ],
    },
  },
  {
    id: 5, act: 'The Persian Front', name: 'The Bridge', map: 'euphrates', width: 3200, par: 660,
    honours: [{ kind: 'escortsLost', n: 1, text: 'Bring at least five of the six columns home' }, { kind: 'elephants', n: 2, text: 'Bring down both war elephants' }],
    objective: { kind: 'escort', from: 'field', fromAt: 0.55, groups: 6, need: 4, every: 26, start: 12, unit: 'column', label: 'Cover the withdrawal', summary: 'Six columns are falling back across the bridge of boats. Bring at least four of them home.' },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer'],
    brief: 'The battle at the bridge of boats is lost: Bahman Jadhuyih’s elephants broke the line, and the army is falling back across the Euphrates in columns. Hold the far bank long enough for them to cross. Al-Muthanna ibn Haritha is holding the bridge with the Banu Shayban and will ride to cover the retreat.',
    player: { gold: 650, miners: 4 },
    enemy: {
      faction: 'persian', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'elephant'], fortressHp: 3800, gold: 350, miners: 4, incomeMult: 1.05,
      script: [
        { t: 60, spawn: ['elephant', 'elephant'], msg: 'Elephants cross the plain!' },
        { t: 120, spawn: ['bahman', 'shield', 'shield'], msg: 'Bahman Jadhuyih rides after the retreat on his war elephant!', boss: true },
      ],
    },
    allies: [{
      t: 110, playerHp: 0.5, spawn: ['muthanna', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'muthanna', msg: 'al-Muthanna ibn Haritha!', sub: 'The Banu Shayban ride to hold the bridge',
    }],
    tips: ['elephant'],
  },
  {
    id: 6, act: 'The Persian Front', name: 'Day of the Elephants', map: 'fogfen', width: 3200, par: 720,
    honours: [{ kind: 'elephants', n: 4, text: 'Bring down 4 war elephants' }, { kind: 'fort', n: 0.5, text: 'Keep your citadel above half health' }],
    features: {
      phases: [
        { at: 0, name: 'Day I · Armagh', sub: 'Persian elephants test the line at dawn', grade: { top: 'rgba(235, 195, 125, 0.14)', bottom: 'rgba(38, 30, 18, 0.24)' } },
        { at: 120, name: 'Day II · Aghwath', sub: 'Fresh supplies reach camp as the clash intensifies', gold: 130, weather: 'dust', grade: { top: 'rgba(220, 165, 90, 0.18)', bottom: 'rgba(48, 28, 12, 0.30)' } },
        { at: 240, name: 'Day III · Laylat al-Harir', sub: 'Night of Clamour: endure until al-Qa\'qa\' breaks the herd', gold: 160, dark: 0.36, grade: { top: 'rgba(46, 36, 62, 0.28)', bottom: 'rgba(22, 14, 16, 0.42)' } },
      ],
    },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer'],
    brief: 'Rostam Farrokhzad, the great general of Persia, has brought the whole army and its elephants to al-Qadisiyyah for a three-day struggle. Endure each day\'s assault (fresh supplies arrive at each turning) and hold until al-Qa\'qa\' ibn Amr rides in from Syria.',
    player: { gold: 700, miners: 4 },
    enemy: {
      faction: 'persian', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'elephant'], fortressHp: 4200, gold: 350, miners: 4, incomeMult: 1.05,
      script: [
        { t: 90, spawn: ['elephant', 'elephant'], msg: 'Two war elephants trumpet on the far bank!' },
        { t: 160, spawn: ['rostam', 'lancer', 'lancer'], msg: 'Rostam Farrokhzad takes the field.', boss: true },
        { t: 300, spawn: ['elephant', 'elephant', 'elephant', 'blade', 'blade'], msg: 'A great white elephant leads the herd!' },
      ],
    },
    allies: [{
      t: 330, playerHp: 0.5, spawn: ['qaqa', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'qaqa', msg: "al-Qa'qa' ibn Amr!", sub: 'His riders come in band after band. The elephants panic!', panic: true,
    }],
  },
  {
    id: 7, act: 'The Persian Front', name: 'The White Palace', map: 'ctesiphon', width: 3400, par: 780,
    honours: [{ kind: 'siege', n: 0.4, text: 'Let your Mangonels do 40% of the damage to the palace walls' }, { kind: 'time', n: 780, text: 'Win within 13:00' }],
    features: {
      trench: [{ x: 0.62, hp: 640, team: 'enemy', label: 'Tigris Earthworks' }],
    },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], unlock: 'catapult',
    brief: 'The road ends at the Persian capital on the Tigris. Before its thick walls stands a spiked river earthwork blocking cavalry charges. Roll Mangonels up behind your Spearmen to smash the earthwork and crack the palace brick beyond.',
    player: { gold: 700, miners: 4 },
    enemy: {
      faction: 'persian', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'elephant'], fortressHp: 4800, turret: 1.6, gold: 300, miners: 4, incomeMult: 1.0,
    },
    tips: ['catapult'],
  },
  {
    id: 8, act: 'The Byzantine Front', name: 'The Black City', map: 'cinder', width: 3200, par: 720,
    honours: [{ kind: 'fireKills', n: 15, text: 'Naffat fire fells 15 enemies' }, { kind: 'fort', n: 0.5, text: 'Keep your citadel above half health' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult'], unlock: 'storm',
    brief: 'West into Syria, to Bosra, the city of black basalt on the Roman frontier. Naffatun hurl pots of burning naphtha that leap through packed ranks. Beware the crested Roman spearmen behind their great shields.',
    player: { gold: 700, miners: 4 },
    enemy: { hardIncome: 1.1, faction: 'byzantine', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 5000, turret: 1.6, gold: 300, miners: 4, incomeMult: 1.05 },
    tips: ['storm'],
  },
  {
    id: 9, act: 'The Byzantine Front', name: 'Ajnadayn', map: 'iron-ridge', width: 3200, par: 720,
    honours: [{ kind: 'duels', n: 1, text: 'Let your Mubarizun duel Theodore and drive him from the field' }, { kind: 'time', n: 720, text: 'Win within 12:00' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'], unlock: 'mubariz',
    brief: 'Theodore, brother of the emperor, has gathered a Roman army in the hills. Before the lines met, champions stepped out to duel: train Mubarizun to hunt down his officers. Dirar ibn al-Azwar will not stay out of this fight for long.',
    player: { gold: 750, miners: 4 },
    enemy: {
      faction: 'byzantine', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 4400, gold: 350, miners: 4, incomeMult: 1.05,
      script: [{ t: 150, spawn: ['theodore', 'shield', 'shield', 'blade', 'blade'], msg: 'Theodore leads the Roman centre forward.', boss: true }],
    },
    allies: [{
      t: 270, playerHp: 0.5, spawn: ['dirar', 'rider', 'rider', 'rider', 'rider'],
      hero: 'dirar', msg: 'Dirar ibn al-Azwar!', sub: 'He throws off his armour and charges the Roman ranks',
    }],
    tips: ['mubariz'],
  },
  {
    id: 10, act: 'The Byzantine Front', name: "Khawlah's Charge", map: 'damascus', width: 3200, par: 720,
    honours: [{ kind: 'escortsLost', n: 0, text: 'Bring every captive home' }, { kind: 'chargeKills', n: 6, text: 'Camel Riders fell 6 enemies at the charge' }],
    objective: { kind: 'rescue', at: 0.56, captives: 3, need: 2, guards: ['shield', 'shield', 'blade', 'blade', 'archer', 'archer'], label: 'Free the captives', summary: 'Break the guard on the Roman camp, free Dirar and the other captives, and bring at least two home.' },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'Roman cataphracts have broken out of the orchards of Damascus and taken prisoners, Dirar among them, to a guarded camp in the olive groves. Cut through the guard, free the captives and cover them all the way home. His sister Khawlah bint al-Azwar has sworn to ride to the rescue.',
    player: { gold: 750, miners: 4 },
    enemy: {
      faction: 'byzantine', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 4200, gold: 350, miners: 4, incomeMult: 1.05,
      script: [
        { t: 100, spawn: ['lancer', 'lancer', 'lancer', 'shield', 'shield'], msg: 'Cataphracts thunder out of the orchards!' },
        { t: 280, spawn: ['lancer', 'lancer', 'lancer', 'lancer', 'shield', 'shield', 'archer', 'archer'], msg: 'The Roman counter-attack!' },
      ],
    },
    allies: [{
      t: 200, playerHp: 0.5, spawn: ['khawlah', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'khawlah', msg: 'Khawlah bint al-Azwar!', sub: 'Veiled in black, she cuts through the Roman lines',
    }],
  },
  {
    id: 23, act: 'The Byzantine Front', name: 'Fihl', map: 'fogfen', width: 3200, par: 660, history: 'fihl', weather: 'mist',
    honours: [{ kind: 'mudKills', n: 10, text: 'Bring down 10 enemies caught in the mud' }, { kind: 'mudLost', n: 3, text: 'Lose no more than 3 soldiers in the mud' }],
    features: { mud: { at: 60, warn: 12, zones: [[0.406, 0.594]], dryFrom: 150, dry: 2 }, nightfall: { at: 330, over: 40, dark: 0.55, cosmetic: true } },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    tips: ['mud'],
    brief: "The Roman army has fallen back to Pella (Fihl) in the Jordan valley and broken the dikes behind it, flooding the fields between the two armies. Anyone who crosses the mud wades: men slowly, horses and engines hardly at all, and every archer on the far bank has an easy mark. Let them come to you across it. The fields dry from the edges as the days pass.",
    epilogue: "At Fihl (635) the Byzantines flooded the plain from the dikes of Baysan. The Muslim army waited for the ground to dry, and when the Romans attacked at night they were beaten, many of them caught in the mud.",
    player: { gold: 650, miners: 5, start: ['shield', 'archer', 'archer', 'blade', 'blade'] },
    enemy: {
      faction: 'byzantine', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer'], fortressHp: 5000, turret: 1.3, gold: 300, miners: 5, incomeMult: 0.8, research: 0.5,
      start: ['shield', 'shield', 'archer', 'archer'],
      script: [
        { t: 66, spawn: ['blade', 'blade', 'blade', 'blade', 'shield'], advance: true, raidFor: 50, msg: 'Roman foot wade into the flood after you!' },
        { t: 200, spawn: ['lancer', 'lancer', 'lancer', 'shield', 'shield'], advance: true, raidFor: 50, msg: 'Roman horsemen charge across the drying fields!' },
        { t: 330, spawn: ['theodore', 'shield', 'shield', 'blade', 'blade', 'archer', 'archer'], boss: true, stance: 'attack', msg: 'Night falls, and the Romans attack in the dark!' },
      ],
    },
  },
  {
    id: 11, act: 'The Byzantine Front', name: 'The Winter Pass', map: 'frostmere', width: 3200, par: 780, weather: 'blizzard',
    honours: [{ kind: 'escortsLost', n: 0, text: 'Lose none of the wagons' }, { kind: 'soldiersLost', n: 20, text: 'Lose no more than 20 soldiers' }],
    objective: { kind: 'protect', at: 0.2, wagons: 3, need: 2, until: 300, label: 'Guard the wagons', summary: 'Keep at least two of the three supply wagons safe until the pass opens at 5:00, then bring them home.' },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'A raid deep into the Taurus mountains goes wrong as winter closes the passes. The army’s food and water are in three supply wagons, and Roman riders will come for them. Keep at least two safe until the pass opens at five minutes, then bring them home. No help is coming.',
    player: { gold: 800, miners: 5 },
    enemy: {
      faction: 'byzantine', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 4600, turret: 1.3, gold: 400, miners: 5, incomeMult: 1.15, research: 0.9,
      script: [
        { t: 90, spawn: ['lancer', 'lancer'], raid: true, raidFor: 40, msg: 'Roman riders are going for the wagons!' },
        { t: 200, spawn: ['lancer', 'lancer', 'lancer', 'archer', 'archer', 'archer'], msg: 'Cataphracts come down out of the snow!' },
        { t: 250, spawn: ['lancer', 'lancer', 'blade'], raid: true, raidFor: 40, msg: 'Another raid on the wagons!' },
      ],
    },
  },
  {
    id: 12, act: 'The Byzantine Front', name: 'The Yarmouk', map: 'sunscar', width: 3400, par: 840, weather: 'dust', grade: { top: 'rgba(200, 120, 50, 0.2)', bottom: 'rgba(60, 24, 8, 0.4)' },
    honours: [{ kind: 'relief', by: 'assault', text: 'Bring Khalid in early by breaking their walls to 60%' }, { kind: 'commanders', n: 2, text: 'Drive both Vahan and Jabalah from the field' }],
    features: {
      ridge: { zones: [[0.42, 0.56]], height: 20, ramp: 46 },
      phases: [
        { at: 0, name: 'Day I · The Phalanx', sub: 'Hold the ridge above the Yarmouk ravine', weather: 'dust', grade: { top: 'rgba(224, 165, 92, 0.16)', bottom: 'rgba(54, 28, 12, 0.28)' } },
        { at: 140, name: 'Day IV · Day of Lost Eyes', sub: 'Volleys sweep the heights under fierce sun', gold: 140, weather: 'dust', grade: { top: 'rgba(218, 145, 68, 0.20)', bottom: 'rgba(58, 26, 10, 0.34)' } },
        { at: 280, name: 'Day VI · The Sandstorm', sub: 'Hot wind blinds the Roman ranks. Break their walls!', gold: 170, weather: 'sandstorm', storm: true, grade: { top: 'rgba(200, 120, 50, 0.24)', bottom: 'rgba(60, 24, 8, 0.44)' } },
      ],
    },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'Vahan has brought the great Roman army south to the Yarmouk ravine, with Jabalah\'s Ghassanid riders on its flank. Seize the central ridge across six brutal days of battle until the sandstorm turns in your favour; when their walls weaken, Khalid will lead the Mobile Guard into the gap.',
    player: { gold: 800, miners: 5 },
    enemy: {
      hardIncome: 1.25, faction: 'byzantine', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 5200, turret: 1.2, gold: 350, miners: 5, incomeMult: 1.05, research: 0.8,
      script: [
        { t: 120, spawn: ['vahan', 'shield', 'shield', 'archer'], msg: 'Vahan commands the Roman army.', boss: true },
        { t: 240, spawn: ['jabalah', 'lancer', 'lancer', 'lancer'], msg: 'Jabalah\'s Ghassanid riders sweep around the flank!' },
        { t: 360, spawn: ['shield', 'shield', 'shield', 'shield', 'archer', 'archer', 'lancer', 'lancer'], msg: 'The Roman phalanx advances in the dust!' },
      ],
    },
    allies: [{
      enemyHp: 0.6, playerHp: 0.4, t: 540, spawn: ['khalid', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard'],
      hero: 'khalid', msg: 'Khalid ibn al-Walid!', sub: 'The Mobile Guard charges into the gap',
    }],
  },
  {
    id: 25, act: 'The Byzantine Front', name: 'Jerusalem', map: 'jerusalem', width: 3200, par: 600, history: 'jerusalem',
    honours: [{ kind: 'soldiersLost', n: 15, text: 'Lose no more than 15 soldiers' }, { kind: 'reliefPosts', n: 2, text: 'Turn back the relief before it retakes 2 posts' }],
    objective: {
      kind: 'resolve', posts: [0.406, 0.531, 0.656], names: ['The Jaffa road', 'The Damascus road', 'The Jericho road'], take: 4, lose: 6, drain: [0, 0.08, 0.2, 0.36], sally: 8, loss: 0.5, lossCap: 20,
      relief: { when: 50, in: 30, x: 0.344, spawn: ['cataphract', 'cataphract', 'lancer', 'lancer', 'lancer', 'shield', 'shield', 'shield', 'shield', 'blade', 'blade', 'blade', 'blade', 'archer', 'archer', 'archer'], beaten: 20, floor: 20 },
      label: 'Besiege the city',
      summary: 'Its walls are not to be stormed. Take the three road posts round the city: the more you hold, the faster its resolve fails. Beat back its sallies, and turn the Roman relief when it comes. At nothing, the city opens its gates.',
    },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'mubariz'],
    tips: ['siege'],
    brief: "After the Yarmouk no Roman army stands between you and Jerusalem. Its walls are strong and its people would rather starve than be stormed, and you have no wish to storm them. Close the roads and wait. Every post you hold on the roads round the city wears its resolve down; every sally you beat back takes its hope. Somewhere on the coast road a Roman relief is gathering.",
    epilogue: "Jerusalem surrendered in 637 after a long siege. The Patriarch Sophronius asked to hand the city over to the caliph Umar in person, and its people were given a covenant of safety for their lives, property and churches.",
    player: { gold: 800, miners: 5 },
    enemy: {
      names: { george: 'The garrison commander' }, faction: 'byzantine', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer'], fortressHp: 6000, fortFloor: 1, floorMsg: 'The walls of Jerusalem are not to be stormed. Hold the road posts until the city yields.',
      turret: 1.2, gold: 250, miners: 4, maxMiners: 5, incomeMult: 0.55, research: 0.4, attackRatio: 2.6,
      start: ['shield', 'shield', 'archer', 'archer'],
      script: [
        { t: 70, spawn: ['blade', 'blade', 'blade', 'shield', 'archer', 'archer'], sally: true, douse: true, msg: 'The garrison sallies from the gate!' },
        { t: 170, spawn: ['shield', 'shield', 'blade', 'blade', 'blade', 'lancer', 'lancer', 'archer', 'archer'], sally: true, douse: true, msg: 'A bigger sally: they want their road back!' },
        { t: 290, spawn: ['george', 'shield', 'shield', 'blade', 'blade', 'blade', 'archer', 'archer', 'lancer'], sally: true, boss: true, douse: true, msg: 'The garrison commander leads a sally himself!' },
        { t: 420, spawn: ['shield', 'shield', 'blade', 'blade', 'blade', 'blade', 'archer', 'archer', 'archer', 'lancer', 'lancer'], sally: true, douse: true, msg: 'One last sally from the gates!' },
      ],
    },
  },
  {
    id: 24, act: 'The Ifrit', name: 'The Desert March', map: 'samawa', width: 3800, par: 540, history: 'samawa', weather: 'dust',
    honours: [{ kind: 'neverDry', text: 'Never let the water run out' }, { kind: 'combatTrained', n: 25, text: 'Train no more than 25 soldiers (Miners do not count)' }],
    objective: {
      kind: 'wells', at: [0.26, 0.45, 0.64], take: 4, radius: 90, hold: 30, label: 'The wells',
      guards: [['blade', 'blade', 'blade', 'archer', 'archer'], ['blade', 'blade', 'blade', 'blade', 'archer', 'archer', 'archer', 'lancer'], ['brute', 'blade', 'blade', 'blade', 'blade', 'archer', 'archer', 'storm', 'lancer']],
      counter: { spawn: ['blade', 'blade', 'blade', 'lancer', 'lancer', 'archer', 'archer', 'storm'], msg: 'The outlaws come out of the dust to take back the last well!' },
      reinforce: { every: 30, cap: 8, spawn: ['blade', 'archer'] },
      summary: 'Water runs out as you march, faster the bigger your army. Take the three wells along the road in turn (stand by one, with no outlaw near, to claim it and refill), then hold the last one.',
    },
    features: { thirst: { drain: 0.65, per: 0.065, refill: 6, radius: 90 }, storms: { first: 150, every: 110, last: 18 } },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    tips: ['thirst'],
    brief: "Word comes from home that the Ifrit's outlaws are burning the wells of the Red Wadi. The quickest road back is across the Samawa, where the old wells are days apart, and the outlaws have reached them first. Every man you bring must drink. Take the wells one by one along the road; a big army is strong, but it drinks the skins dry.",
    epilogue: "The march is the game's fiction, but the Samawa was real: in 634 Khalid ibn al-Walid led his army across this waterless desert from Iraq to Syria, watering camels before the march so that their stomachs could be opened for water on the way.",
    player: { gold: 600, miners: 5, start: ['blade', 'blade', 'blade', 'archer', 'archer'] },
    enemy: {
      faction: 'ember', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'lancer', 'storm'], fortressHp: 4200, turret: 1, gold: 200, miners: 3, maxMiners: 4, incomeMult: 0.45, research: 0, attackRatio: 2.4,
      script: [
        { t: 160, spawn: ['blade', 'blade', 'lancer', 'archer'], douse: true, msg: 'Outlaws ride out of the sandstorm for your well!' },
        { t: 300, spawn: ['brute', 'blade', 'blade', 'archer', 'archer'], douse: true, boss: true, msg: 'A Ghul leads them back for the wells!' },
      ],
    },
  },
  {
    id: 13, act: 'The Ifrit', name: 'Out of the Ash', map: 'cinder', width: 3200, par: 720, weather: 'embers', grade: { top: 'rgba(90, 30, 20, 0.2)', bottom: 'rgba(30, 8, 6, 0.42)' },
    honours: [{ kind: 'ghuls', n: 2, text: 'Bring down two Ghuls' }, { kind: 'fort', n: 0.5, text: 'Keep your citadel above half health' }],
    features: {
      ridge: { zones: [[0.34, 0.46]], height: 20, ramp: 44 },
      trench: [{ x: 0.64, hp: 620, team: 'enemy', label: 'Ash-Wood Barricade' }],
    },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'Back home, the wells are burning. The Sa\'alik have fortified the black lava fields behind an ash-wood barricade while their kahins call up Ghuls out of the old tales. Hold the basalt ridge to cut down the Ghuls with arrows and fire, then smash through their barricade.',
    player: { gold: 700, miners: 4 },
    enemy: {
      hardIncome: 1.15, faction: 'ember', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm'], fortressHp: 3600, gold: 300, miners: 4, incomeMult: 1.0,
      script: [
        { t: 110, spawn: ['brute'], msg: 'A Ghul lurches out of the ash!' },
        { t: 260, spawn: ['brute', 'blade', 'blade'], msg: 'Another Ghul comes howling.' },
        { t: 420, spawn: ['brute', 'brute'], msg: 'Two Ghuls lead the outlaw assault!' },
      ],
    },
  },
  {
    id: 27, act: 'The Ifrit', name: 'The Obsidian Gate', map: 'cinder', width: 3200, par: 660, weather: 'embers',
    grade: { top: 'rgba(110, 32, 18, 0.2)', bottom: 'rgba(32, 8, 6, 0.44)' },
    honours: [{ kind: 'ghuls', n: 2, text: 'Bring down two Ghuls' }, { kind: 'time', n: 660, text: 'Win within 11:00' }],
    features: { trench: [{ x: 0.56, hp: 660, team: 'enemy', label: 'Obsidian Barricade' }] },
    units: ['miner', 'blade', 'archer', 'shield', 'sapper', 'lancer', 'storm', 'catapult'], unlock: 'sapper',
    brief: 'The canyon road into the Ifrit\'s crater is barred by a spiked obsidian-and-timber barricade. Field Sappers join your army: their woven mantlets shrug off arrow fire, their Spiked Stakes impale charging riders, and they smash earthworks and walls at 2.5× speed. Breach the gate and clear the crater road.',
    epilogue: 'The obsidian barricade shattered under Sapper picks and naphtha pots, opening the final descent to the Ifrit\'s throne.',
    player: { gold: 750, miners: 5, start: ['sapper', 'sapper', 'shield'] },
    enemy: {
      hardIncome: 1.15, faction: 'ember', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm'], fortressHp: 3800, turret: 1.2, gold: 320, miners: 4, incomeMult: 0.95, research: 0.6,
      start: ['blade', 'blade', 'archer', 'archer'],
      script: [
        { t: 90, spawn: ['brute', 'blade', 'blade'], msg: 'A Ghul guards the obsidian barricade!' },
        { t: 210, spawn: ['lancer', 'lancer', 'lancer', 'storm'], msg: 'Outlaw riders surge through the smoke! Plant Sapper stakes!' },
        { t: 330, spawn: ['brute', 'storm', 'blade', 'blade'], msg: 'Kahins and a second Ghul rally behind the ruins!' },
      ],
    },
    tips: ['sapper'],
  },
  {
    id: 14, act: 'The Ifrit', name: 'Throne of the Ifrit', map: 'cinder', width: 3400, par: 900, weather: 'inferno', grade: { top: 'rgba(120, 20, 10, 0.16)', bottom: 'rgba(30, 4, 4, 0.45)' },
    epilogue: 'The Ifrit is sealed and the wells run clear. Ridgefront stands.',
    honours: [{ kind: 'ifrit', n: 120, text: 'Defeat the Ifrit within 2 minutes of its arrival' }, { kind: 'time', n: 900, text: 'Win within 15:00' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'Deep in the harrat, the outlaws\' greatest kahin has bound an Ifrit, a fire djinn of the old tales. Break the outlaws, survive their champion and end the fire for good.',
    player: { gold: 750, miners: 5 },
    enemy: {
      hardIncome: 1.25, faction: 'ember', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm'], fortressHp: 4200, turret: 1.2, gold: 300, miners: 4, incomeMult: 0.95, maxMiners: 10, research: 0.8,
      script: [
        { t: 210, spawn: ['brute'], msg: 'A Ghul guards the approach.' },
        { hp: 0.6, spawn: ['warlord', 'blade', 'blade', 'blade'], msg: 'The Ifrit takes the field!', boss: true },
        { t: 480, spawn: ['brute', 'brute'], msg: 'The outlaws send their Ghuls.' },
      ],
    },
  },
  {
    id: 15, act: 'The Road to Nahavand', name: 'The Trenches of Jalula', map: 'ctesiphon', width: 3300, par: 780,
    honours: [{ kind: 'escortsLost', n: 0, text: 'Bring all three groups home' }, { kind: 'commanders', n: 1, text: 'Drive Khurrazad from the field' }],
    objective: { kind: 'rescue', at: 0.6, captives: 3, need: 2, guards: ['shield', 'shield', 'shield', 'archer', 'archer', 'archer', 'blade', 'blade'], label: 'Free the tribesmen', summary: 'Break the guard by the Persian earthworks, free the three captive groups and bring at least two of them home.' },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'North-east up the Diyala road, where Iraq rises toward the mountains. The Persian army has dug in behind ditches and earthworks at Jalula, and every gap in them draws arrows. Three groups of tribesmen taken in a skirmish are held under guard beside the Persian camp. Break a path, free them and bring them back through your line. Hashim ibn Utba is bringing the main army up the road.',
    epilogue: 'The rescue is the game’s invention. Jalula is remembered as a hard-won victory in 637 that opened the road into the Iranian highlands, though the accounts disagree about its commanders and its course.',
    player: { gold: 800, miners: 5 },
    enemy: {
      faction: 'persian', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'elephant'], fortressHp: 4800, turret: 1.3, gold: 400, miners: 5, incomeMult: 1.1, research: 0.8,
      script: [
        { t: 80, spawn: ['archer', 'archer', 'archer', 'shield', 'shield'], msg: 'Persian archers line the earthworks!' },
        { t: 160, spawn: ['khurrazad', 'shield', 'shield', 'lancer', 'lancer'], msg: 'Khurrazad leads a sortie out of the trenches.', boss: true },
        { t: 320, spawn: ['elephant', 'lancer', 'lancer', 'blade', 'blade'], msg: 'The Persians throw in their reserve!' },
      ],
    },
    allies: [{
      t: 240, playerHp: 0.5, spawn: ['hashim', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'hashim', msg: 'Hashim ibn Utba!', sub: 'The main army comes up the Diyala road',
    }],
  },
  {
    id: 28, act: 'The Road to Nahavand', name: 'Hulwan Pass', map: 'frostmere', width: 3200, par: 720, weather: 'snow',
    honours: [{ kind: 'fort', n: 0.6, text: 'Keep your citadel above 60% health' }, { kind: 'soldiersLost', n: 22, text: 'Lose no more than 22 soldiers' }],
    features: { ridge: { zones: [[0.44, 0.58]], height: 22, ramp: 48 } },
    units: ['miner', 'blade', 'archer', 'shield', 'sapper', 'banner', 'lancer', 'catapult'], unlock: 'banner',
    brief: 'Beyond Jalula, the Royal Road climbs into the snowy Zagros defile at Hulwan. Standard-Bearers now carry your banner into the line: their aura speeds attacks, steadies morale, and mends light wounds between clashes. Seize the high mountain ridge and force the pass.',
    epilogue: 'Hulwan guarded the ancient highway from Mesopotamia onto the Iranian plateau. After Jalula in 637 the town was taken as Persian forces withdrew deeper into the Zagros. One tradition gives the pursuit to al-Qa\'qa\' ibn Amr; another names Jarir ibn Abdallah.',
    player: { gold: 800, miners: 5, start: ['banner', 'shield', 'shield', 'archer'] },
    enemy: {
      faction: 'persian', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'elephant'], fortressHp: 4400, turret: 1.3, gold: 380, miners: 5, incomeMult: 1.0, research: 0.7,
      start: ['shield', 'shield', 'archer', 'archer'],
      script: [
        { t: 100, spawn: ['lancer', 'lancer', 'archer', 'archer'], msg: 'Persian hill horsemen sweep down the snowy ridge!' },
        { t: 220, spawn: ['elephant', 'shield', 'shield', 'blade', 'blade'], msg: 'A war elephant climbs the mountain road!' },
        { t: 200, spawn: ['khurrazad', 'shield', 'shield', 'lancer', 'lancer'], msg: 'Persian mountain reserves counter-attack!', boss: true },
      ],
    },
    allies: [{
      t: 215, playerHp: 0.45, spawn: ['qaqa', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'qaqa', msg: "al-Qa'qa' ibn Amr!", sub: 'His vanguard secures the heights of Hulwan',
    }],
    tips: ['banner'],
  },
  {
    id: 16, act: 'The Road to Nahavand', name: 'Nahavand', map: 'nahavand', width: 3400, par: 840,
    honours: [{ kind: 'objectiveTime', n: 420, text: 'Break their army within 7:00' }, { kind: 'commanders', n: 1, text: 'Drive Mardanshah from the field' }],
    objective: {
      kind: 'lure', line: 0.42, lure: 8, kills: 30, label: 'Draw them out',
      summary: 'Advance on their works until they see you, then fall back and draw at least eight of their soldiers past the marker. Then turn and break their army: 30 of them.',
      ambush: { spawn: ['hudhayfa', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard'], hero: 'hudhayfa', msg: 'Hudhayfa ibn al-Yaman!', sub: 'He takes up the banner: the army turns and strikes' },
      ambushMsg: 'The retreat was a trap!',
      handover: { from: 'numan', msg: "Nu'man ibn Muqrin has fallen", sub: 'Hudhayfa ibn al-Yaman takes up the command' },
    },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    meets: ['numan'],
    brief: "The Persian army has gathered in the Zagros valleys before Nahavand and will not come out from behind its works. Nu'man ibn Muqrin commands. The conquest stories tell of his answer: fall back as if beaten, draw the defenders out after you, then turn at the rally point. Show yourself before their works, then give ground without scattering, bring at least eight of them past the marker, and strike.",
    epilogue: "Nu'man ibn Muqrin fell at Nahavand in 642, and Hudhayfa ibn al-Yaman carried the army forward. The Persian field army broke; al-Baladhuri reports that its commander was killed, not that he withdrew. Resistance in Iran went on for years.",
    player: { gold: 800, miners: 5, start: ['numan', 'guard', 'guard', 'guard'] },
    enemy: {
      faction: 'persian', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'elephant'], fortressHp: 5600, fortFloor: 0.6, floorMsg: 'The Persian works are too strong to storm. Fall back and draw their army out.', turret: 1.4, gold: 450, miners: 5, incomeMult: 1.15, research: 0.8,
      start: ['shield', 'shield', 'shield', 'shield', 'archer', 'archer', 'archer', 'blade', 'blade'],
      script: [
        { t: 40, spawn: ['mardanshah', 'shield', 'shield', 'archer', 'archer'], msg: 'Mardanshah commands the Persian army behind its works.', boss: true },
        { t: 200, spawn: ['elephant', 'elephant', 'lancer', 'lancer'], msg: 'War elephants come down the valley!' },
      ],
    },
  },
  {
    id: 29, act: 'The Road to Nahavand', name: 'The Gates of Isfahan', map: 'isfahan', width: 3400, par: 720, weather: 'dust',
    honours: [{ kind: 'elephants', n: 2, text: 'Bring down 2 war elephants' }, { kind: 'time', n: 720, text: 'Win within 12:00' }],
    features: { ridge: { zones: [[0.46, 0.60]], height: 18, ramp: 46 } },
    units: ['miner', 'blade', 'archer', 'shield', 'banner', 'horsearcher', 'lancer', 'catapult'], unlock: 'horsearcher',
    brief: 'East of Nahavand, the golden plain of the Zayanderud opens before the mud-brick towers of Jayy, the old city of Isfahan. Horse Archers join your host: fast mounted bowmen who fall back and loose Parthian bursts over the saddle. Outmanoeuvre the Persian riders and elephants across the steppe.',
    epilogue: 'After the victory at Nahavand in 642, Muslim columns pressed into central Iran. Jayy (Isfahan) came to terms after sharp fighting outside its gates, opening the eastern highland roads.',
    player: { gold: 850, miners: 5, start: ['horsearcher', 'horsearcher', 'shield', 'banner'] },
    enemy: {
      faction: 'persian', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'horsearcher', 'elephant'], fortressHp: 4500, turret: 1.3, gold: 380, miners: 5, incomeMult: 1.0, research: 0.75,
      start: ['horsearcher', 'horsearcher', 'shield', 'shield'],
      script: [
        { t: 95, spawn: ['horsearcher', 'horsearcher', 'lancer', 'lancer'], msg: 'Persian mounted archers ride out from Jayy!' },
        { t: 210, spawn: ['elephant', 'shield', 'shield', 'horsearcher', 'horsearcher'], msg: 'War elephants lumber across the Zayanderud!' },
        { t: 330, spawn: ['elephant', 'lancer', 'lancer', 'blade', 'blade', 'archer'], msg: 'The garrison of Isfahan sallies in full force!' },
      ],
    },
    tips: ['horsearcher'],
  },
  {
    id: 30, act: 'The Road to Nahavand', name: 'The Elburz Road', map: 'nahavand', width: 3400, par: 780, weather: 'mist',
    honours: [{ kind: 'fort', n: 0.55, text: 'Keep your citadel above 55% health' }, { kind: 'time', n: 780, text: 'Win within 13:00' }],
    features: {
      trench: [
        { x: 0.52, hp: 560, team: 'enemy', label: 'Outer Ditch' },
        { x: 0.70, hp: 600, team: 'enemy', label: 'Inner Palisade' },
      ],
      chains: true,
    },
    units: ['miner', 'blade', 'archer', 'shield', 'sapper', 'banner', 'horsearcher', 'catapult'],
    brief: 'Persian nobles loyal to the fallen court have fortified the upland road toward Rayy behind two spiked earthworks and chained infantry blocks. Combine Sappers to breach both ditches, Standard-Bearers to hold the line, and Horse Archers to bleed the defenders from afar.',
    epilogue: 'Local resistance across northern Iran persisted around Hamadan, Qazvin, and Rayy for years after Nahavand before the highways toward Khorasan lay open.',
    player: { gold: 850, miners: 5, start: ['sapper', 'sapper', 'banner', 'horsearcher'] },
    enemy: {
      faction: 'persian', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'horsearcher'], fortressHp: 4500, turret: 1.3, gold: 380, miners: 5, incomeMult: 1.0, research: 0.75,
      start: ['shield', 'shield', 'archer', 'archer'],
      script: [
        { t: 55, spawn: ['shield', 'shield', 'blade', 'blade', 'shield', 'shield'], chain: true, msg: 'Chained Persian foot march out ahead of the ditches!' },
        { t: 160, spawn: ['horsearcher', 'horsearcher', 'lancer', 'lancer'], msg: 'Savaran riders counter-charge behind the palisade!' },
        { t: 280, spawn: ['elephant', 'shield', 'shield', 'blade', 'blade'], msg: 'The last upland reserve marches down the Elburz road!' },
      ],
    },
    tips: ['sapper', 'chains'],
  },
  {
    id: 17, act: 'The Nile', name: 'The Gate of Egypt', map: 'nile', width: 3200, par: 720,
    honours: [{ kind: 'objectiveTime', n: 360, text: 'Hold the gate road within 6:00' }, { kind: 'soldiersLost', n: 18, text: 'Lose no more than 18 soldiers' }],
    objective: { kind: 'hold', zone: [0.55, 0.65], seconds: 90, label: 'Hold the gate road', place: 'The gate road', summary: 'Take the road before the gate of Pelusium and hold it for 90 seconds: keep more of your fighters there than theirs.' },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'West across Sinai to Pelusium, the fortress at the edge of the Nile Delta. Amr ibn al-As has laid siege to it, but the garrison keeps sallying out of its gates. Catch them on the open road before the gate and hold it while the army comes forward. Brace your Spearmen: Roman archers shoot from the walls.',
    epilogue: 'The gate fight is the game’s fiction. Pelusium fell to Amr ibn al-As after a siege of about a month in early 640, and the road into Egypt lay open.',
    player: { gold: 800, miners: 5 },
    enemy: {
      faction: 'byzantine', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 5000, turret: 1.4, gold: 400, miners: 5, incomeMult: 1.1, research: 0.8,
      script: [
        { t: 45, spawn: ['blade', 'blade', 'blade', 'shield', 'shield', 'archer', 'archer'], msg: 'The garrison sallies out of the gate!' },
        { t: 200, spawn: ['lancer', 'lancer', 'lancer', 'shield', 'shield'], msg: 'Roman horsemen ride out to clear the road!' },
        { t: 330, spawn: ['shield', 'shield', 'shield', 'archer', 'archer', 'archer', 'blade', 'blade'], msg: 'Another sally from the gate!' },
      ],
    },
    allies: [{
      t: 240, playerHp: 0.5, spawn: ['amr', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'amr', msg: 'Amr ibn al-As!', sub: 'The army comes up from Sinai',
    }],
  },
  {
    id: 31, act: 'The Nile', name: 'Heliopolis', map: 'nile', width: 3400, par: 540, weather: 'dust',
    honours: [{ kind: 'trapFull', text: 'Spring the ambush at full strength' }, { kind: 'commanders', n: 1, text: 'Drive Theodore from the field' }],
    objective: {
      kind: 'trap', ready: 140, minAt: 30, min: 4, max: 12, columns: ['rider', 'rider', 'guard'], hero: 'amr', breakAt: 0.78, swiftIn: 25, label: 'Spring the ambush',
      summary: 'Hold the ridge before Heliopolis (Ayn Shams) while Amr\'s hidden columns circle behind Theodore\'s Roman army. Sound the horn to spring the ambush, then shatter their host.',
    },
    features: { ridge: { zones: [[0.36, 0.50]], height: 18, ramp: 44 } },
    units: ['miner', 'blade', 'archer', 'shield', 'banner', 'horsearcher', 'lancer', 'mubariz'],
    brief: 'In July 640, the Byzantine commander Theodore marched the imperial field army out of Babylon to meet Amr ibn al-As on the open plain near Heliopolis (Ayn Shams). Overnight Amr hid flanking riders behind the ruins. Hold the high ground until the ambush is ready, then sound the horn and break the Roman line.',
    epilogue: 'At Heliopolis in July 640, Amr ibn al-As drew Theodore\'s field army into a prepared flank ambush, shattering imperial field resistance in Egypt and isolating Babylon.',
    player: { gold: 800, miners: 5, start: ['shield', 'shield', 'archer', 'archer', 'banner'] },
    enemy: {
      faction: 'byzantine', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer'], fortressHp: 5200, turret: 1.2, gold: 400, miners: 5, incomeMult: 0.95, research: 0.6,
      start: ['shield', 'shield', 'shield', 'blade', 'blade', 'blade', 'archer', 'archer', 'archer'],
      script: [
        { t: 25, spawn: [], stance: 'attack', field: true },
        { t: 65, spawn: ['theodore', 'shield', 'shield', 'shield', 'blade', 'blade', 'blade', 'archer', 'archer', 'lancer', 'lancer'], field: true, at: 0.72, boss: true, stance: 'attack', msg: 'Theodore marches the Roman field army toward Heliopolis!' },
        { t: 115, spawn: ['cataphract', 'cataphract', 'shield', 'shield', 'blade', 'blade', 'archer', 'archer'], field: true, at: 0.74, stance: 'attack', msg: 'Roman cataphracts press the ridge: hold until the horn sounds!' },
      ],
    },
    tips: ['trap'],
  },
  {
    id: 18, act: 'The Nile', name: 'The Walls of Babylon', map: 'nile', width: 3400, par: 840,
    honours: [{ kind: 'escortsLost', n: 0, text: 'Lose none of the rams' }, { kind: 'commanders', n: 1, text: 'Drive George from the field' }],
    objective: { kind: 'escort', to: 'enemy', groups: 3, need: 2, every: 35, start: 70, unit: 'ram', terms: true, label: 'Bring the rams to the gate', summary: 'Three roofed rams roll out from your lines. Get at least two to the walls of Babylon: when they batter the gate, the garrison asks for terms.' },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'Babylon, the great Roman fortress where the Nile meets the Delta, its moat fed by the river and its boats beyond your reach. Amr’s army has sat before it for months. Roll roofed rams down the open approach and keep the garrison’s sorties off them. The rams are the game’s invention; the fortress was worn down, not battered in.',
    epilogue: 'No ram broke Babylon. The fortress held out for months and surrendered on terms in the spring of 641, and its garrison left by the river. Alexandria came to terms that November.',
    player: { gold: 850, miners: 5 },
    enemy: {
      faction: 'byzantine', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer'], fortressHp: 5600, fortFloor: 0.45, floorMsg: 'The walls of Babylon are too thick to break: get the rams to the gate.', turret: 1.5, gold: 350, miners: 5, incomeMult: 1.0, research: 0.8,
      script: [
        { t: 110, spawn: ['lancer', 'lancer'], msg: 'Roman riders sally out against the rams!' },
        { t: 150, spawn: ['george', 'shield', 'shield', 'blade', 'blade'], msg: 'George, commander of the garrison, leads a sortie.', boss: true },
        { t: 300, spawn: ['catapult', 'shield', 'shield', 'archer', 'archer'], msg: 'The garrison brings up a mangonel!' },
      ],
    },
    allies: [{
      t: 170, playerHp: 0.5, spawn: ['amr', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'amr', msg: 'Amr ibn al-As!', sub: 'He presses the siege',
    }],
  },
  {
    id: 32, act: 'The Nile', name: 'Alexandria', map: 'alexandria', width: 3400, par: 780, weather: 'mist',
    honours: [{ kind: 'fort', n: 0.55, text: 'Keep your camp above 55% health' }, { kind: 'time', n: 780, text: 'Win within 13:00' }],
    features: {
      coast: { first: 28, every: 32, warn: 5, dmg: 38, r: 78, towers: [0.43, 0.64], names: ['Western Mole Tower', 'Pharos Signal Tower'], take: 4 },
      trench: [{ x: 0.58, hp: 580, team: 'enemy', label: 'Harbor Barricade' }],
    },
    units: ['miner', 'blade', 'archer', 'shield', 'sapper', 'banner', 'horsearcher', 'ballista'], unlock: 'ballista',
    brief: 'The great Mediterranean port of Alexandria stands behind limestone sea-walls and an imperial fleet of dromon fire-ships. Heavy Ballistae join your host: their iron bolts skewer Cataphracts and packed Roman ranks in a line. Seize both Signal Towers to drive off the Greek Fire fleet, breach the harbor barricade, and take the city.',
    epilogue: 'Alexandria, greatest port of the eastern Mediterranean, held out behind its walls and sea-supply until terms were agreed in November 641; the imperial garrison sailed for Constantinople the following year.',
    player: { gold: 850, miners: 5, start: ['ballista', 'shield', 'shield', 'sapper'] },
    enemy: {
      faction: 'byzantine', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 4600, turret: 1.4, gold: 380, miners: 5, incomeMult: 1.0, research: 0.75,
      start: ['shield', 'shield', 'archer', 'archer'],
      script: [
        { t: 90, spawn: ['cataphract', 'cataphract', 'shield', 'shield'], msg: 'Imperial cataphracts sally along the sea-wall!' },
        { t: 200, spawn: ['theodore', 'shield', 'shield', 'archer', 'archer', 'catapult'], msg: 'Theodore directs the defense of Alexandria\'s harbor!', boss: true },
        { t: 320, spawn: ['cataphract', 'cataphract', 'blade', 'blade', 'archer', 'archer'], msg: 'Fresh troops disembark from the imperial fleet!' },
      ],
    },
    allies: [{
      t: 270, playerHp: 0.45, spawn: ['amr', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'amr', msg: 'Amr ibn al-As!', sub: 'He brings up the siege lines against the harbor wall',
    }],
    tips: ['ballista'],
  },
  {
    id: 19, act: 'The Nile', name: 'The Archers of Dongola', map: 'dongola', width: 3200, par: 300,
    honours: [{ kind: 'braced', n: 40, text: 'Block 40 arrows with braced Spearmen' }, { kind: 'fort', n: 0.6, text: 'Keep your citadel above 60% health' }],
    objective: { kind: 'survive', until: 300, label: 'Hold the camp', summary: 'Hold out before Dongola for five minutes, until the fighting gives way to talks. Its walls will not fall.' },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: "South up the Nile into Makuria. Ten years ago the Nubian archers, the 'pupil-smiters', drove an expedition back down the river. Now Abdallah ibn Sa'd has brought an army and mangonels to the walls of Dongola, and King Qalidurut's archers line every rise. You cannot take the city: hold your ground until both sides are ready to talk.",
    epilogue: 'Neither side could break the other. Abdallah ibn Sa’d and King Qalidurut agreed the Baqt: Makuria sent a yearly tribute of enslaved people (360 or 300, by different accounts) and Egypt sent grain, cloth and wine in return. Makuria stayed independent for more than six centuries.',
    player: { gold: 900, miners: 5, fortressHp: 2800 },
    enemy: {
      faction: 'nubian', difficulty: 'warlord', units: ['miner', 'blade', 'archer', 'shield', 'lancer'], fortressHp: 7000, fortFloor: 0.35, floorMsg: 'The walls of Dongola hold. Hold out for terms.', turret: 1.5,
      gold: 500, miners: 5, incomeMult: 1.3, research: 0.9,
      script: [
        { t: 60, spawn: ['archer', 'archer', 'archer', 'archer', 'archer', 'archer', 'shield', 'shield'], msg: 'Makurian archers come down to the river!' },
        { t: 130, spawn: ['qalidurut', 'lancer', 'lancer', 'lancer', 'shield', 'shield'], stance: 'attack', msg: 'King Qalidurut leads his horsemen out of Dongola.', boss: true },
        { t: 220, spawn: ['archer', 'archer', 'archer', 'archer', 'archer', 'archer', 'blade', 'blade', 'blade'], stance: 'attack', msg: 'More archers fill the riverbank!' },
        { t: 235, spawn: ['shield', 'shield', 'shield', 'lancer', 'lancer', 'lancer', 'archer', 'archer', 'archer', 'archer'], stance: 'attack', msg: 'A last assault before the talks: hold the camp!' },
      ],
    },
    allies: [{
      t: 230, playerHp: 0.35, spawn: ['abdallah', 'guard', 'guard', 'guard', 'guard'],
      hero: 'abdallah', msg: "Abdallah ibn Sa'd!", sub: 'The governor of Egypt brings up his guard',
    }],
  },
  // Act VII: The Western Frontier (Ifriqiya, 642-650)
  {
    id: 33, act: 'The Western Frontier', name: 'Barqa', map: 'samawa', width: 3400, par: 540, weather: 'dust',
    honours: [{ kind: 'neverDry', text: 'Never let the water run out' }, { kind: 'combatTrained', n: 28, text: 'Train no more than 28 soldiers (Miners do not count)' }],
    objective: {
      kind: 'wells', at: [0.27, 0.47, 0.67], take: 4, radius: 90, hold: 25, label: 'Take the Cyrenaican wells',
      guards: [
        ['blade', 'blade', 'archer', 'archer', 'lancer'],
        ['shield', 'blade', 'blade', 'archer', 'archer', 'lancer', 'lancer'],
        ['shield', 'shield', 'blade', 'blade', 'archer', 'archer', 'lancer', 'lancer', 'banner'],
      ],
      counter: { spawn: ['lancer', 'lancer', 'lancer', 'archer', 'archer', 'blade', 'blade'], msg: 'Numidian riders sweep out of the dunes for the last well!' },
      reinforce: { every: 34, cap: 8, spawn: ['blade', 'archer'] },
      summary: 'Cross the dry shelf of Cyrenaica from well to well. Water drains faster with a larger host; hold the third well to open the road to Barqa.',
    },
    features: { thirst: { drain: 0.55, per: 0.055, refill: 7, radius: 90 }, storms: { first: 140, every: 110, last: 16 } },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'sapper', 'banner', 'horsearcher'],
    brief: 'West from Alexandria the coastal desert runs to Barqa in Cyrenaica, defended by swift Numidian horsemen and Amazigh skirmishers loyal to Carthage. Every soldier drinks from the skins: march light, claim the three oasis wells in turn, and hold the final spring.',
    epilogue: 'Barqa submitted on terms to Amr ibn al-As in 642, giving the expedition a western base on the coast of Libya.',
    player: { gold: 700, miners: 5, start: ['shield', 'blade', 'blade', 'archer', 'horsearcher'] },
    enemy: {
      faction: 'carthage', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer'], fortressHp: 4200, turret: 1, gold: 240, miners: 3, maxMiners: 4, incomeMult: 0.5, research: 0.25, attackRatio: 2.2,
      script: [
        { t: 150, spawn: ['lancer', 'lancer', 'archer', 'archer'], douse: true, msg: 'Amazigh skirmishers ride out of the dust!' },
        { t: 280, spawn: ['shield', 'shield', 'lancer', 'lancer', 'archer', 'archer'], douse: true, msg: 'Carthaginian frontier cavalry counter-attacks!' },
      ],
    },
    tips: ['thirst'],
  },
  {
    id: 34, act: 'The Western Frontier', name: 'Walls of Tripoli', map: 'alexandria', width: 3400, par: 720, weather: 'mist',
    honours: [{ kind: 'fort', n: 0.55, text: 'Keep your camp above 55% health' }, { kind: 'time', n: 720, text: 'Win within 12:00' }],
    features: {
      coast: { first: 30, every: 32, warn: 5, dmg: 38, r: 78, towers: [0.42, 0.64], names: ['Harbor Watch', 'Sea-Gate Beacon'], take: 4 },
      trench: [{ x: 0.56, hp: 600, team: 'enemy', label: 'Sea-Wall Ditch' }],
    },
    units: ['miner', 'blade', 'archer', 'shield', 'sapper', 'banner', 'ballista', 'catapult'],
    brief: 'Further west stands the port of Tripoli, walled against the sea and screened by Carthaginian fire-ships and a deep ditch before the gate. Capture both coastal beacons to drive off the galleys, breach the ditch with Field Sappers, and batter down the citadel.',
    epilogue: 'Tripoli fell after a month-long siege in 643, opening the coastal road toward the Exarchate of Carthage.',
    player: { gold: 850, miners: 5, start: ['shield', 'shield', 'sapper', 'ballista'] },
    enemy: {
      faction: 'carthage', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'sapper', 'catapult'], fortressHp: 4500, turret: 1.35, gold: 380, miners: 5, incomeMult: 1, research: 0.7,
      start: ['shield', 'shield', 'archer', 'archer'],
      script: [
        { t: 95, spawn: ['lancer', 'lancer', 'shield', 'archer', 'archer'], msg: 'Numidian riders sally around the sea-wall!' },
        { t: 205, spawn: ['cataphract', 'cataphract', 'shield', 'shield', 'banner', 'archer'], msg: 'Exarchate heavy guard reinforces the harbor!' },
      ],
    },
    allies: [{
      t: 200, playerHp: 0.45, spawn: ['amr', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'amr', msg: 'Amr ibn al-As!', sub: 'He leads the assault along the sea-wall',
    }],
    tips: ['sapper', 'ballista'],
  },
  {
    id: 35, act: 'The Western Frontier', name: 'Sufetula', map: 'carthage', width: 3400, par: 720, weather: 'dust',
    honours: [{ kind: 'commanders', n: 1, text: 'Drive Exarch Gregory from the field' }, { kind: 'fort', n: 0.55, text: 'Keep your camp above 55% health' }],
    features: {
      ridge: { zones: [[0.42, 0.56]], height: 20, ramp: 44 },
      phases: [
        { at: 0, name: 'Morning Skirmish', weather: 'dust', grade: { top: 'rgba(255, 225, 165, 0.08)', bottom: 'rgba(38, 22, 10, 0.24)' } },
        { at: 120, name: 'High Noon Heat', sub: 'Noon heat sweeps Sufetula. Fresh supplies reach your lines!', weather: 'sandstorm', storm: true, gold: 200, grade: { top: 'rgba(255, 192, 95, 0.16)', bottom: 'rgba(65, 36, 12, 0.36)' } },
        { at: 225, name: 'Evening Breakthrough', sub: 'Dusk falls over the ruins. Launch the final assault!', weather: 'dust', gold: 220, grade: { top: 'rgba(235, 130, 80, 0.16)', bottom: 'rgba(36, 16, 18, 0.38)' } },
      ],
    },
    units: ['miner', 'blade', 'shield', 'lancer', 'banner', 'horsearcher', 'ballista', 'mubariz'],
    brief: 'In 647, Exarch Gregory broke from Constantinople and gathered the armies of Roman Africa and the Amazigh tribes on the olive plain of Sufetula. Seize the limestone ridge through the noon heat, meet Gregory himself in battle, and shatter the Exarchate host.',
    epilogue: 'At Sufetula in 647, Abdallah ibn Sa\'d defeated Exarch Gregory, who fell in the fighting; Byzantine Africa paid a heavy tribute for peace and never regained its former strength.',
    player: { gold: 940, miners: 5, start: ['shield', 'shield', 'horsearcher', 'banner', 'ballista'] },
    enemy: {
      faction: 'carthage', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'banner'], fortressHp: 6000, turret: 1.25, gold: 340, miners: 5, incomeMult: 1, research: 0.6,
      start: ['shield', 'shield', 'archer', 'archer'],
      script: [
        { t: 95, spawn: ['lancer', 'lancer', 'archer', 'archer', 'shield'], msg: 'Numidian horse and Amazigh skirmishers rush the ridge!' },
        { t: 110, spawn: ['gregory', 'cataphract', 'shield', 'shield', 'banner', 'archer'], boss: true, msg: 'Exarch Gregory rides forth beneath the sunburst banner!' },
        { t: 230, spawn: ['cataphract', 'lancer', 'lancer', 'shield', 'shield', 'archer'], msg: 'The evening reserve of Carthage advances!' },
      ],
    },
    allies: [{
      t: 160, playerHp: 0.55, spawn: ['abdallah', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard'],
      hero: 'abdallah', msg: "Abdallah ibn Sa'd!", sub: 'His reserve charges into the weakened Roman-African centre',
    }],
    tips: ['banner', 'horsearcher'],
  },
  {
    id: 36, act: 'The Western Frontier', name: 'The Atlas Pass', map: 'iron-ridge', width: 3400, par: 540,
    honours: [{ kind: 'objectiveTime', n: 340, text: 'Hold the Atlas Pass within 5:40' }, { kind: 'soldiersLost', n: 20, text: 'Lose no more than 20 soldiers' }],
    objective: {
      kind: 'hold', zone: [0.46, 0.58], seconds: 85, label: 'Hold the Atlas Pass', place: 'The Atlas Pass',
      summary: 'Climb to the fortified ridge of the Atlas foothills and hold the pass for 85 seconds against Numidian horse and Amazigh skirmishers.',
    },
    features: { ridge: { zones: [[0.44, 0.60]], height: 24, ramp: 46 } },
    units: ['miner', 'blade', 'archer', 'shield', 'sapper', 'banner', 'horsearcher', 'ballista'],
    brief: 'West of Sufetula the foothills of the Atlas bar the high interior. Fast Amazigh skirmishers and Numidian horse hold the narrow mountain crest. Plant Spiked Stakes with Sappers, claim the ridge with Standard-Bearers and Ballistae, and hold the pass.',
    epilogue: 'With the highland passes secured and tribute agreed, the first expedition returned east to Egypt; a generation later new armies would push all the way to the Atlantic.',
    player: { gold: 860, miners: 5, start: ['shield', 'shield', 'sapper', 'banner', 'archer'] },
    enemy: {
      faction: 'carthage', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'banner'], fortressHp: 5600, fortFloor: 0.25, floorMsg: 'Their mountain keep stands. Hold the Atlas Pass to secure the western frontier.', turret: 1.4, gold: 400, miners: 5, incomeMult: 1.0, research: 0.75,
      start: ['shield', 'shield', 'archer', 'archer', 'lancer'],
      script: [
        { t: 60, spawn: ['lancer', 'lancer', 'archer', 'archer', 'archer'], msg: 'Swift Numidian riders race up the pass!' },
        { t: 155, spawn: ['cataphract', 'shield', 'shield', 'archer', 'archer', 'banner'], msg: 'Exarchate heavy infantry counter-marches for the crest!' },
        { t: 255, spawn: ['lancer', 'lancer', 'lancer', 'blade', 'blade', 'archer', 'archer'], msg: 'Highland skirmishers surge from both flanks!' },
      ],
    },
    allies: [{
      t: 185, playerHp: 0.45, spawn: ['abdallah', 'guard', 'guard', 'guard', 'guard', 'guard'],
      hero: 'abdallah', msg: "Abdallah ibn Sa'd!", sub: 'He brings up cavalry to secure the mountain crest',
    }],
    tips: ['sapper', 'hold'],
  },
  // Act VIII: Beyond the Oxus (Khorasan and Transoxiana, 643-654)
  {
    id: 37, act: 'Beyond the Oxus', name: 'The Works of Nishapur', map: 'nahavand', width: 3400, par: 720, weather: 'mist',
    honours: [{ kind: 'fort', n: 0.55, text: 'Keep your camp above 55% health' }, { kind: 'time', n: 720, text: 'Win within 12:00' }],
    features: {
      trench: [
        { x: 0.48, hp: 520, team: 'enemy', label: 'Outer Rampart' },
        { x: 0.68, hp: 620, team: 'enemy', label: 'Inner Ditch' },
      ],
    },
    units: ['miner', 'blade', 'archer', 'shield', 'sapper', 'banner', 'catapult', 'ballista'],
    brief: 'Far east across the Iranian plateau lies Khorasan. Before the great Silk Road oasis of Nishapur, local marzbans and steppe allies have dug two concentric ramparts backed by heavy torsion ballistae. Screen your Sappers and siege engines, crack both lines, and take Nishapur.',
    epilogue: 'Nishapur came to terms in the early 650s under Abdallah ibn Amir\'s eastern campaigns, opening the road across Khorasan toward Merv.',
    player: { gold: 900, miners: 5, start: ['shield', 'shield', 'sapper', 'sapper', 'ballista'] },
    enemy: {
      hardIncome: 1.3, faction: 'khorasan', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'horsearcher', 'ballista'], fortressHp: 4600, turret: 1.35, gold: 400, miners: 5, incomeMult: 1, research: 0.75,
      start: ['shield', 'shield', 'horsearcher', 'horsearcher', 'ballista'],
      script: [
        { t: 90, spawn: ['horsearcher', 'horsearcher', 'horsearcher', 'lancer', 'lancer'], msg: 'Steppe horse archers wheel out from behind the outer rampart!' },
        { t: 210, spawn: ['shield', 'shield', 'lancer', 'lancer', 'ballista', 'banner'], msg: 'Sogdian lancers and ballistae reinforce the inner ditch!' },
      ],
    },
    tips: ['sapper', 'ballista'],
  },
  {
    id: 38, act: 'Beyond the Oxus', name: 'Oasis of Merv', map: 'khorasan', width: 3400, par: 540, weather: 'dust',
    honours: [{ kind: 'escortsLost', n: 0, text: 'Lose none of the supply wagons' }, { kind: 'soldiersLost', n: 20, text: 'Lose no more than 20 soldiers' }],
    objective: {
      kind: 'protect', at: 0.42, wagons: 3, need: 2, until: 190, label: 'Protect the Merv caravans',
      summary: 'Three camel supply wagons have stalled along the irrigation canals of Merv. Keep at least two alive for 3:10 against Steppe Horse Archers, then escort them safely home.',
    },
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'banner', 'horsearcher', 'ballista'],
    brief: 'Merv, the jewel of the Silk Road, stands amid green irrigation canals fed by the Murghab river. Steppe horsemen raid the stalled supply train with Parthian volleys. Keep foot archers and braced spearmen around your wagons until they roll home and al-Ahnaf ibn Qays arrives to clear the canals.',
    epilogue: 'Merv yielded on treaty terms in 651, becoming the great garrison city from which future campaigns reached Transoxiana.',
    player: { gold: 900, miners: 5, start: ['shield', 'shield', 'archer', 'archer', 'banner'] },
    enemy: {
      faction: 'khorasan', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'horsearcher'], fortressHp: 5600, fortFloor: 0.3, floorMsg: 'Keep the wagons safe: the garrison yields once your supply train reaches camp.', turret: 1.4, gold: 360, miners: 5, incomeMult: 1, research: 0.6,
      start: ['shield', 'horsearcher', 'horsearcher'],
      script: [
        { t: 72, spawn: ['horsearcher', 'horsearcher', 'lancer', 'lancer'], msg: 'Steppe horse archers sweep toward the first caravan!' },
        { t: 145, spawn: ['horsearcher', 'horsearcher', 'horsearcher', 'lancer', 'lancer', 'blade'], msg: 'Sogdian riders ambush along the irrigation canals!' },
        { t: 215, spawn: ['lancer', 'lancer', 'horsearcher', 'horsearcher', 'shield', 'shield', 'banner'], msg: 'A full sortie rides out of Merv for the final wagon!' },
      ],
    },
    allies: [{
      t: 210, playerHp: 0.45, spawn: ['ahnaf', 'guard', 'guard', 'guard', 'guard', 'guard'],
      hero: 'ahnaf', msg: 'al-Ahnaf ibn Qays!', sub: 'He steadies the line and drives the raiders off the canals',
    }],
    tips: ['horsearcher', 'banner'],
  },
  {
    id: 39, act: 'Beyond the Oxus', name: 'The Oxus Crossing', map: 'euphrates', width: 3400, par: 720, weather: 'rain',
    honours: [{ kind: 'commanders', n: 1, text: 'Drive Mahoe Suri from the field' }, { kind: 'fort', n: 0.55, text: 'Keep your camp above 55% health' }],
    features: {
      mud: { zones: [[0.28, 0.39], [0.60, 0.71]], at: 35 },
      ridge: { zones: [[0.43, 0.56]], height: 20, ramp: 44 },
    },
    units: ['miner', 'blade', 'archer', 'shield', 'sapper', 'banner', 'horsearcher', 'ballista'],
    brief: 'At the broad crossings of the Oxus (Amu Darya), spring snowmelt turns the river flats to clinging mud around a single raised earthen causeway. Mahoe Suri leads a coalition of Sogdian lancers and steppe horse archers to bar the ford. Hold the dry ridge, counter their horsemen with foot archers and Ballistae, and cross the river.',
    epilogue: 'Al-Ahnaf ibn Qays held the Oxus frontier with measured patience, turning back steppe counter-offensives before advancing toward Balkh.',
    player: { gold: 960, miners: 5, start: ['shield', 'shield', 'archer', 'archer', 'banner', 'ballista'] },
    enemy: {
      faction: 'khorasan', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'horsearcher', 'banner', 'ballista'], fortressHp: 5200, turret: 1.3, gold: 360, miners: 5, incomeMult: 1.05, research: 0.65,
      start: ['shield', 'shield', 'horsearcher', 'horsearcher'],
      script: [
        { t: 90, spawn: ['horsearcher', 'horsearcher', 'shield', 'shield'], msg: 'Steppe bowmen race for the dry causeway!' },
        { t: 195, spawn: ['mahoe', 'lancer', 'lancer', 'horsearcher', 'horsearcher', 'banner'], boss: true, msg: 'Mahoe Suri brings the Sogdian host to the Oxus!' },
        { t: 315, spawn: ['lancer', 'lancer', 'horsearcher', 'horsearcher', 'shield', 'shield', 'ballista'], msg: 'Fresh riders cross the muddy flats from Transoxiana!' },
      ],
    },
    allies: [{
      t: 195, playerHp: 0.55, spawn: ['ahnaf', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard'],
      hero: 'ahnaf', msg: 'al-Ahnaf ibn Qays!', sub: 'He anchors the causeway and presses the counter-attack',
    }],
    tips: ['mud', 'ballista'],
  },
  {
    id: 40, act: 'Beyond the Oxus', name: 'Balkh, the Edge of the World', map: 'khorasan', width: 3600, par: 840, weather: 'dust',
    honours: [{ kind: 'commanders', n: 1, text: 'Drive Mahoe Suri from the field' }, { kind: 'fort', n: 0.55, text: 'Keep your camp above 55% health' }],
    features: {
      ridge: { zones: [[0.40, 0.52]], height: 22, ramp: 46 },
      trench: [{ x: 0.65, hp: 640, team: 'enemy', label: 'Balkh Wall-Ditch' }],
      phases: [
        { at: 0, name: 'Dawn of the Steppe', weather: 'dust', grade: { top: 'rgba(165, 215, 220, 0.08)', bottom: 'rgba(34, 24, 14, 0.24)' } },
        { at: 130, name: 'High Sun Coalition', sub: 'Dust storms sweep the Silk Road. Fresh supplies reach your lines!', weather: 'sandstorm', storm: true, gold: 240, grade: { top: 'rgba(255, 198, 105, 0.16)', bottom: 'rgba(58, 34, 14, 0.36)' } },
        { at: 255, name: 'Dusk of Khorasan', sub: 'Dusk settles over Balkh. Break the last citadel!', weather: 'dust', gold: 260, grade: { top: 'rgba(240, 128, 86, 0.18)', bottom: 'rgba(26, 16, 26, 0.42)' } },
      ],
    },
    units: ['miner', 'blade', 'shield', 'sapper', 'banner', 'horsearcher', 'ballista', 'mubariz'],
    brief: 'Ancient Balkh, Mother of Cities, beneath the snow-crowned Hindu Kush. Here stands the final test of the eight-act campaign: high-ground ridges, forward earthworks, Steppe Horse Archers, Heavy Ballistae, Eastern War Elephants, and Mahoe Suri himself. Command every lesson learned from the Red Wadi to the Oxus, and bring the long march to its close.',
    epilogue: 'Al-Ahnaf ibn Qays entered Balkh on terms in 652, closing the first great wave of campaigns that stretched from the wells of Arabia to the Mediterranean and the Silk Road.',
    player: { gold: 980, miners: 5, start: ['shield', 'shield', 'sapper', 'banner', 'horsearcher', 'ballista'] },
    enemy: {
      faction: 'khorasan', difficulty: 'warlord', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'horsearcher', 'banner', 'ballista'], fortressHp: 5800, turret: 1.45, gold: 440, miners: 5, incomeMult: 1.1, research: 0.85,
      start: ['shield', 'shield', 'horsearcher', 'horsearcher', 'ballista'],
      script: [
        { t: 85, spawn: ['horsearcher', 'horsearcher', 'lancer', 'lancer', 'shield', 'shield'], msg: 'The Sogdian vanguard sweeps forward across the plateau!' },
        { t: 185, spawn: ['mahoe', 'elephant', 'lancer', 'lancer', 'horsearcher', 'horsearcher', 'banner'], boss: true, msg: 'Mahoe Suri unleashes an eastern war elephant and steppe cavalry!' },
        { t: 315, hp: 0.45, spawn: ['elephant', 'lancer', 'lancer', 'horsearcher', 'horsearcher', 'shield', 'shield', 'ballista'], msg: 'The last reserve of Balkh marches out to save its walls!' },
      ],
    },
    allies: [{
      t: 225, playerHp: 0.45, spawn: ['ahnaf', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard', 'guard'],
      hero: 'ahnaf', msg: 'al-Ahnaf ibn Qays!', sub: 'He leads the Tamimi vanguard for the final push on Balkh',
    }],
    tips: ['ballista', 'resolve'],
  },
];

// The campaign's acts, in order, for the campaign screen. The first four are the original
// campaign (the Grand Muster and "The Long Road" ask for those); the rest came later.
// Campaign order is the order of CAMPAIGN; ids are only save keys (the later battles were
// slotted in among the first nineteen).
export const levelNo = (id) => CAMPAIGN.findIndex((l) => l.id === id) + 1;
export const prevLevel = (lvl) => CAMPAIGN[CAMPAIGN.indexOf(lvl) - 1] ?? null;
export const nextLevel = (lvl) => CAMPAIGN[CAMPAIGN.indexOf(lvl) + 1] ?? null;

export const ACTS = [
  { name: 'The Wells', map: 'sunscar', core: true, blurb: 'Outlaws hold the wells of the Red Wadi.' },
  { name: 'The Persian Front', map: 'fogfen', core: true, blurb: 'North into Iraq, against the armies of Sasanian Persia.' },
  { name: 'The Byzantine Front', map: 'damascus', core: true, blurb: 'West into Syria, against the Roman empire.' },
  { name: 'The Ifrit', map: 'cinder', core: true, blurb: 'Home again, where the wells are burning.' },
  { name: 'The Road to Nahavand', map: 'nahavand', blurb: 'Up the Diyala road into the Zagros mountains.' },
  { name: 'The Nile', map: 'nile', blurb: 'Into Egypt, and south to the kingdom of Makuria.' },
  { name: 'The Western Frontier', map: 'carthage', blurb: 'West across Cyrenaica and Tripoli to the olive plains of Carthage.' },
  { name: 'Beyond the Oxus', map: 'khorasan', blurb: 'East along the Silk Road to Merv, the Oxus, and ancient Balkh.' },
].map((a) => ({ ...a, levels: CAMPAIGN.filter((l) => l.act === a.name).map((l) => l.id) }));
export const CORE_LEVELS = ACTS.filter((a) => a.core).flatMap((a) => a.levels);

// A lesson: a title, `brief` (one short line, shown beside the control it is about) and `text` (the
// whole of it, for whoever asks for more).
export const TIPS = {
  intro: { title: 'Train a Miner', brief: 'Miners dig the gold that pays for everything.', text: 'Press [train1] (or click the Miner card) to train another Miner. Gold pays for everything.', touch: 'Tap the Miner card to train another Miner. Gold pays for everything.' },
  blade: { title: 'Train Swordsmen', brief: 'Five can take the fight to the enemy.', text: 'Press [train2] to train Swordsmen. They gather in front of your citadel while you Defend.', touch: 'Tap the Swordsman card to train Swordsmen. They gather in front of your citadel while you Defend.' },
  attack: { title: 'Now attack', brief: 'March on the enemy stronghold.', text: 'With five or more Swordsmen, press [attack] to Attack. Press [defend] to fall back and Defend.', touch: 'With five or more Swordsmen, tap Attack (the crossed swords). Tap Defend (the shield) to fall back.' },
  control: { title: 'Lead from the front', brief: 'Take over one soldier and fight as him.', text: 'Click one of your soldiers, or press [command], to command it yourself. Commanded soldiers hit 40% harder, move 18% faster and take 30% less damage. Esc releases.', touch: 'Tap one of your soldiers, or Command, to lead it yourself: hold the pad to move and tap the field to strike. Commanded soldiers hit 40% harder, move 18% faster and take 30% less damage. Tap Command again to let go.' },
  archer: { title: 'Archers', brief: 'Keep them behind the front rank.', text: 'Archers stay behind the front rank. Protect them. They die quickly up close.' },
  night: { title: 'Fight by firelight', brief: 'Archers only shoot what the light shows them.', text: 'Your archers and your tower only shoot what the light shows them: lanterns, beacons, your walls, and an outlaw for a moment after he strikes.', touch: 'Your archers and your tower only shoot what the light shows them: lanterns, beacons, your walls, and an outlaw for a moment after he strikes.' },
  beacons: { title: 'Light the beacons', brief: 'Stand a soldier by one, with no outlaw near.', text: 'Stand a soldier by a beacon, with no outlaw near, until it catches. A raider left alone at a lit beacon will put it out: strike him and he stops.', touch: 'Stand a soldier by a beacon, with no outlaw near, until it catches. A raider left alone at a lit beacon will put it out: strike him and he stops.' },
  chains: { title: 'Draw them after you', brief: 'Fall back: chained soldiers tire as they march.', text: 'Chained blocks tire as they chase you. Fall back ([defend]) and let them march; when the chain turns amber they are exhausted. Then [attack].', touch: 'Chained blocks tire as they chase you. Fall back (Defend) and let them march; when the chain turns amber they are exhausted. Then Attack.' },
  trap: { title: 'Wait, or sound the horn', brief: 'Every second brings more riders behind them.', text: 'Press [trap] (or the horn button) to spring the trap. Every second you hold, more riders are in place behind the Persians.', touch: 'Tap the horn button to spring the trap. Every second you hold, more riders are in place behind the Persians.' },
  mud: { title: 'Hold the dry ground', brief: 'Let them wade to you, and shoot.', text: 'In the mud everyone wades and horses can barely move. Let them cross to you, and shoot them while they are stuck.', touch: 'In the mud everyone wades and horses can barely move. Let them cross to you, and shoot them while they are stuck.' },
  thirst: { title: 'Every soldier drinks', brief: 'Take a well and stand by it to refill.', text: 'The bigger your army, the faster the water runs out. Take a well and stand by it to refill.', touch: 'The bigger your army, the faster the water runs out. Take a well and stand by it to refill.' },
  siege: { title: 'Close the roads', brief: 'Every road post you hold drains the city’s hope.', text: 'Each road post you hold makes the city lose hope faster. Posts stay yours until the enemy stands on one, unopposed, for a while.', touch: 'Each road post you hold makes the city lose hope faster. Posts stay yours until the enemy stands on one, unopposed, for a while.' },
  hold: { title: 'Plant a banner', brief: 'Choose exactly where your line will stand.', text: 'Right-click the battlefield (or press [hold]) to Hold a line exactly where you want to fight.', touch: 'Tap Hold (the flag), then tap the battlefield to plant the banner exactly where you want to fight.' },
  shield: { title: 'Shield wall', brief: 'Spearmen raise it by themselves when arrows fly.', text: 'Spearmen brace automatically when arrows fly. Commanded, press [ability] to toggle the wall.', touch: 'Spearmen brace automatically when arrows fly. Commanding one, tap the ability button to toggle the wall.' },
  lancer: { title: 'Camel riders', brief: 'Send them past the front to hit archers.', text: 'Camel Riders charge from a full gallop for huge damage. Send them past the front line to hit archers and mangonels.' },
  storm: { title: 'Naffatun', brief: 'Their fire leaps between enemies packed together.', text: 'Fire pots burst and leap between packed enemies, setting them alight. Naffatun loose a Naphtha Barrage on big crowds by themselves.' },
  mubariz: { title: 'Mubarizun', brief: 'Champions: send them after the enemy commander.', text: 'Champions deal double damage to commanders, Ghuls and elephants, and leap at the strongest foe nearby by themselves. Send them after the enemy general.' },
  elephant: { title: 'War elephants', brief: 'Spears and arrows hurt them. Swords barely scratch.', text: 'Elephants trample whole ranks and carry archers on their backs. Spears and arrows hurt them most; swords barely scratch them.' },
  catapult: { title: 'Siege', brief: 'Mangonels hit walls hardest, from out of reach.', text: 'Mangonels out-range the enemy tower and shell the walls whenever nothing else is in range. Keep riders away from them.' },
  siegeNudge: { title: 'Bring up a Mangonel', brief: 'It hits walls from beyond their tower.', text: 'Their walls have not been touched. A Mangonel throws further than their tower reaches and hits walls hardest of all: keep a line in front of it and riders away from it.' },
  forge: { title: 'The Forge', brief: 'Spend spare gold on upgrades for this battle.', text: 'Spare gold? Open the Forge ([forge]). Each upgrade shows the soldiers it improves, costs as much as two or three of them and lasts the whole battle: worth it once your line is safe, not while it is breaking. Pick a second and it waits its turn.', touch: 'Spare gold? Tap Forge. Each upgrade shows the soldiers it improves, costs as much as two or three of them and lasts the whole battle: worth it once your line is safe, not while it is breaking. Pick a second and it waits its turn.' },
  raidDefend: { title: 'Raiders at the veins!', brief: 'Call your soldiers back to the mines.', text: 'Press [defend]: your soldiers fall back to the walls and the mines, and meet the raiders there. Attack again once they are beaten.', touch: 'Tap Defend: your soldiers fall back to the walls and the mines, and meet the raiders there. Attack again once they are beaten.' },
  mend: { title: 'Fall back and mend', brief: 'Hurt soldiers heal beside your own gate.', text: 'Your army is badly hurt. Press [defend] to bring it home: soldiers near your gate and out of the fight are bandaged, and go back out whole.', touch: 'Your army is badly hurt. Tap Defend (the shield) to bring it home: soldiers near your gate and out of the fight are bandaged, and go back out whole.' },
  gather: { title: 'Inside the gate', brief: 'Recruits wait there, then sally out together.', text: 'They are at your gate in strength, so your recruits wait inside until there are enough to break out together. Press [attack] to send them out now.', touch: 'They are at your gate in strength, so your recruits wait inside until there are enough to break out together. Tap Attack (the crossed swords) to send them out now.' },
  shelter: { title: 'Raiders at the veins!', brief: 'Bring your miners inside the walls.', text: 'Press [miners] to shelter your miners. Inside the walls they are safe, add an arrow to the tower for every three, and keep earning from the inner vein. Press [miners] again once the raiders are gone.', touch: 'Tap Mining to shelter your miners. Inside the walls they are safe, add an arrow to the tower for every three, and keep earning from the inner vein. Tap it again once the raiders are gone.' },
  vein: { title: 'Safe income', brief: 'Sheltered miners still earn a little gold.', text: 'Sheltered miners still earn: see "vein" under your gold. Enemies who fall in your own third of the field leave spoils too, so holding the gate pays for your counter-attack.' },
  holdArchers: { title: 'Out of their reach', brief: 'Gather your line beyond their arrows, then push.', text: 'Their archers outrange your swordsmen. Right-click the field (or press [hold]) to plant a Hold banner where your line gathers safely, then push through together, or let your own archers answer.', touch: 'Their archers outrange your swordsmen. Tap Hold (the flag), then tap the field to plant a banner where your line gathers safely, then push through together, or let your own archers answer.' },
  brace: { title: 'Brace for the charge', brief: 'Spearmen in front stop a charge cold.', text: 'Riders are coming. Spearmen in the front rank brace by themselves and impale a charging horse or camel. Keep them in front of your archers.' },
  sapper: { title: 'Field Sappers', brief: 'They mend engines and plant stakes against riders.', text: 'Sappers carry woven mantlets that shrug off half of arrow fire, repair friendly siege engines, undermine walls, and plant Spiked Stakes that impale cavalry.' },
  banner: { title: 'Standard-Bearers', brief: 'Soldiers near the banner fight faster and steadier.', text: 'Standard-Bearers carry your banner into battle, boosting nearby attack speed, steadying morale and bandaging light wounds. Keep archers off them!' },
  horsearcher: { title: 'Horse Archers', brief: 'They shoot, ride off and shoot again.', text: 'Horse Archers ride back when melee closes in, loosing Parthian shots over the saddle. Foot archers outrange them.' },
  ballista: { title: 'Heavy Ballistae', brief: 'One bolt pierces three soldiers in a line.', text: 'Heavy Ballistae fire flat iron bolts that pierce three soldiers in a line and shred War Elephants, Ghuls and Cataphracts.' },
  resolve: { title: 'The war horn', brief: 'Your army’s spirit pays for these orders.', text: 'Your army\'s Resolve grows as it kills, parries and holds its ground. Spend it in the dock: a Rally for 50 ([horn]), an Arrow Storm for 75 ([barrage]), or your Doctrine\'s Vanguard for 100 ([vanguard]).' },
};

// Practice drills: short battles outside the campaign, each built around one decision.
// They use the campaign's level format, are won by holding out (surviveUntil) or breaking a
// weak stronghold, and record nothing.
export const DRILLS = [
  {
    id: 'shelter', name: 'Raiders at the Veins', map: 'sunscar', width: 2400, surviveUntil: 150, lesson: 'Shelter',
    brief: 'Outlaw raiders will ride for your miners again and again. Shelter them (R) when the raiders come, man the tower, keep earning from the inner vein, and send them back out between raids. Hold out for two and a half minutes.',
    units: ['miner', 'blade', 'archer'],
    player: { gold: 260, miners: 6 },
    enemy: {
      faction: 'ember', difficulty: 'recruit', units: ['blade'], fortressHp: 99999, gold: 0, miners: 0, passive: true,
      script: [
        { t: 14, spawn: ['blade', 'blade', 'blade'], raid: true, raidFor: 50, msg: 'Raiders are riding for your miners!' },
        { t: 70, spawn: ['blade', 'blade', 'lancer', 'lancer'], raid: true, raidFor: 50, msg: 'A second raid!' },
        { t: 118, spawn: ['lancer', 'lancer', 'lancer', 'blade', 'blade'], raid: true, raidFor: 40, msg: 'The last raid, and the biggest' },
      ],
    },
    tips: ['shelter', 'vein'],
  },
  {
    id: 'hold', name: 'Hold the Line', map: 'iron-ridge', width: 2400, lesson: 'Hold',
    brief: 'Outlaw archers hold the ridge behind a few spearmen. Plant a Hold banner (right-click, or W) just out of their reach, gather your army there, then break through together and burn their small camp.',
    units: ['miner', 'blade', 'archer', 'shield'],
    player: { gold: 900, miners: 3 },
    enemy: {
      faction: 'ember', difficulty: 'recruit', units: ['archer', 'shield'], fortressHp: 900, gold: 0, miners: 0, passive: true,
      script: [
        { t: 2, spawn: ['shield', 'shield', 'archer', 'archer', 'archer', 'archer'], stance: 'defend' },
        { t: 75, spawn: ['archer', 'archer', 'archer', 'shield'], msg: 'More archers join their line' },
      ],
    },
    tips: ['holdArchers'],
  },
  {
    id: 'brace', name: 'Brace for the Charge', map: 'euphrates', width: 2400, surviveUntil: 140, lesson: 'Brace',
    brief: 'Persian horsemen will charge your line again and again. Keep Spearmen in the front rank: they brace by themselves and impale a charge, while your archers shoot over them. Hold out for two minutes and twenty seconds.',
    units: ['miner', 'archer', 'shield'],
    player: { gold: 700, miners: 3 },
    enemy: {
      faction: 'persian', difficulty: 'recruit', units: ['lancer'], fortressHp: 99999, gold: 0, miners: 0, passive: true,
      script: [
        { t: 30, spawn: ['lancer', 'lancer', 'lancer'], stance: 'attack', msg: 'Savaran horsemen are charging!' },
        { t: 75, spawn: ['lancer', 'lancer', 'lancer', 'lancer'], stance: 'attack', msg: 'Another charge' },
        { t: 110, spawn: ['lancer', 'lancer', 'lancer', 'lancer', 'lancer'], stance: 'attack', msg: 'The heaviest charge yet' },
      ],
    },
    tips: ['brace'],
  },
];

export const SURVIVAL = { firstWave: 35, interval: 48, gold: 500, miners: 3 };
