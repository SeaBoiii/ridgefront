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

export const VIEW_H = 600;          // logical world units visible vertically
export const GROUND_Y = 500;        // centre line of the battle lane
export const LANE_DEPTH = 46;       // vertical spread of the lane (pseudo depth)

// Enemy factions. Each has its own colours, fortress art, unit list and gear.
export const FACTIONS = {
  ember: {
    id: 'ember', name: "Sa'alik Outlaws", fort: 'outlaw stronghold', art: 'fort-outlaw.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm'],
    names: { miner: 'Outlaw Digger', storm: 'Kahin', lancer: 'Camel Raider', blade: 'Outlaw Swordsman', archer: 'Outlaw Archer', shield: 'Outlaw Spearman' },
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
};

export const TEAM_COLORS = {
  player: { faction: 'tribes', accent: '#4aa3ff', light: '#bcdcff', dark: '#1c3f7c', bolt: '#d6eeff', glow: 'rgba(90, 170, 255, 0.55)', veil: null },
  enemy: FACTIONS.ember.colors,
};

// What a unit is called on its side of a given battle.
export function unitName(type, game, team) {
  if (team === 'enemy') return FACTIONS[game?.faction ?? 'ember']?.names?.[type] ?? UNITS[type]?.name ?? type;
  return UNITS[type]?.name ?? type;
}

// Colours (and through them, gear) for a team in a given battle.
export function teamColors(game, team) {
  if (team !== 'enemy') return TEAM_COLORS.player;
  return FACTIONS[game?.faction ?? 'ember']?.colors ?? TEAM_COLORS.enemy;
}

// Attack types vs armour classes.
export const DAMAGE = {
  slash:  { light: 1.2,  medium: 1.0, heavy: 0.6,  mounted: 1.0, siege: 0.8, beast: 0.7, building: 0.5 },
  pierce: { light: 1.15, medium: 1.0, heavy: 0.45, mounted: 1.1, siege: 0.4, beast: 1.0, building: 0.25 },
  spear:  { light: 1.0,  medium: 1.0, heavy: 0.9,  mounted: 2.2, siege: 0.9, beast: 1.8, building: 0.5 },
  magic:  { light: 1.0,  medium: 1.0, heavy: 1.3,  mounted: 1.0, siege: 1.0, beast: 1.1, building: 0.5 },
  crush:  { light: 0.9,  medium: 1.0, heavy: 1.35, mounted: 1.0, siege: 1.3, beast: 0.9, building: 1.9 },
  fire:   { light: 1.0,  medium: 1.0, heavy: 1.0,  mounted: 1.0, siege: 1.2, beast: 1.4, building: 0.5 },
};

// Damage multiplier for a braced Spearman hit from the front.
export const BRACE = { slash: 0.55, pierce: 0.2, spear: 0.6, magic: 0.8, crush: 0.6, fire: 1 };

export const ROW_OFFSET = { shield: 0, brute: 0, warlord: 0, elephant: 12, cataphract: 56, bahman: 30, mubariz: 14, hormozd: 60, rostam: 60, theodore: 60, vahan: 60, jabalah: 60, blade: 24, lancer: 50, archer: 130, storm: 190, catapult: 285 };

export const UNITS = {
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
    atk: { type: 'magic', dmg: 30, cd: 2.6, range: 330, windup: 0.75, dur: 1.2, chain: 3 },
    ability: { id: 'tempest', name: 'Naphtha Barrage', cd: 20, auto: true, desc: 'Three fire pots burst over a packed crowd.' },
    desc: 'Hurls clay pots of burning naphtha. The fire leaps through packed ranks and sets them alight, and it burns hottest against heavy armour.',
  },
  catapult: {
    id: 'catapult', name: 'Mangonel', role: 'Siege', hotkey: '7', cost: 420, train: 10, pop: 3,
    hp: 480, speed: 40, armor: 'siege', height: 60, hw: 34, scale: 1, combat: true, ranged: true,
    atk: { type: 'crush', dmg: 72, cd: 5, range: 640, minRange: 150, windup: 0.55, dur: 1.3, projectile: 'boulder', splash: 78 },
    ability: { id: 'heavy', name: 'Heavy Stone', cd: 12, desc: 'Haul together and hurl an oversized stone at the cursor.' },
    desc: 'A rope-pulled stone thrower. Out-ranges the tower, cracks walls and scatters tight formations.',
  },
  mubariz: {
    id: 'mubariz', name: 'Mubariz', role: 'Champion duellist', hotkey: '8', cost: 300, train: 8, pop: 2,
    hp: 420, speed: 90, armor: 'medium', height: 56, hw: 10, scale: 1, combat: true, duel: 2,
    atk: { type: 'slash', dmg: 30, cd: 0.8, range: 30, windup: 0.22, dur: 0.58 },
    ability: { id: 'lunge', name: 'Challenge', cd: 9, auto: true, desc: 'Leap at the strongest foe nearby and strike for triple damage.' },
    desc: 'Champions who stepped out to duel before the lines met. Double damage against commanders, Ghuls and elephants.',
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
    id: 'elephant', name: 'War Elephant', role: 'War beast', cost: 520, train: 14, pop: 4, aiOnly: true,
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
export const HERO_TYPES = ['khalid', 'qaqa', 'khawlah', 'dirar', 'muthanna'];
export const COMMANDER_TYPES = ['hormozd', 'bahman', 'rostam', 'theodore', 'vahan', 'jabalah'];

export const TRAINABLE = ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'];
export const COMBAT_TYPES = ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'];
export const ALL_TRAINABLE = [...TRAINABLE, 'elephant', 'cataphract', 'brute'];
// Units the Grand Muster lets the player field, whichever side they come from.
export const MUSTER_POOL = ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz', 'cataphract', 'elephant', 'brute'];
export const MUSTER_SLOTS = 7;

for (const def of Object.values(UNITS)) {
  const dps = def.atk.dmg / def.atk.cd * (def.atk.splash || def.atk.cleave ? 1.6 : 1) * (def.atk.chain ? 1.8 : 1);
  def.power = Math.sqrt(def.hp * dps) * (def.ranged ? 1.25 : 1);
}

export const RESEARCH = [
  { id: 'steel', name: 'Crucible Steel', cost: 300, time: 25, needs: 'blade', desc: 'Melee damage +20%.' },
  { id: 'armor', name: 'Mail Coats', cost: 380, time: 30, needs: 'blade', desc: 'Combat unit health +20%.' },
  { id: 'picks', name: 'Prospector Picks', cost: 220, time: 20, needs: 'miner', desc: 'Miners carry 50% more and dig faster.' },
  { id: 'bodkin', name: 'Bodkin Arrows', cost: 280, time: 22, needs: 'archer', desc: 'Archer and tower arrows deal 25% more damage.' },
  { id: 'fire', name: 'Naphtha Arrows', cost: 420, time: 30, needs: 'archer', after: 'bodkin', desc: 'Arrows set targets ablaze.' },
  { id: 'focus', name: 'Refined Naphtha', cost: 400, time: 30, needs: 'storm', desc: 'Glazed pots of distilled naphtha: fire leaps to two more targets and burns 20% hotter.' },
  { id: 'walls', name: 'Mud-Brick Ramparts', cost: 350, time: 30, needs: 'miner', desc: 'Fortress health +40% and repairs 30%.' },
  { id: 'barracks', name: 'War Camp', cost: 300, time: 25, needs: 'miner', desc: 'Army size limit +12.' },
];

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
);

export const DIFFICULTIES = [
  { id: 'recruit', name: 'Recruit', desc: 'A cautious foe that builds slowly.', incomeMult: 0.8, think: 2.2, maxMiners: 5, attackRatio: 1.6, minArmy: 5, research: 0.25, abilities: false, fortressHp: 3200 },
  { id: 'soldier', name: 'Soldier', desc: 'A fair fight with sensible counters.', incomeMult: 1.0, think: 1.5, maxMiners: 8, attackRatio: 1.3, minArmy: 5, research: 0.55, abilities: true, fortressHp: 3800 },
  { id: 'veteran', name: 'Veteran', desc: 'Strong economy, quick to punish mistakes.', incomeMult: 1.2, think: 1.0, maxMiners: 10, attackRatio: 1.12, minArmy: 4, research: 0.85, abilities: true, fortressHp: 4300 },
  { id: 'warlord', name: 'Conqueror', desc: 'Relentless. Out-mines and out-thinks you.', incomeMult: 1.45, think: 0.7, maxMiners: 12, attackRatio: 0.98, minArmy: 4, research: 1, abilities: true, fortressHp: 5000 },
];

export const PLAYER_FORTRESS_HP = 4000;

export const CAMPAIGN = [
  {
    id: 1, act: 'The Wells', name: 'The Caravan Road', map: 'sunscar', width: 2600, par: 420,
    honours: [{ kind: 'minersLost', n: 0, text: 'Lose no miners' }, { kind: 'time', n: 420, text: 'Win within 7:00' }],
    units: ['miner', 'blade'], unlock: 'blade',
    brief: 'Sa\'alik outlaws, raiders cast out by their own tribes, have seized the wells of the Red Wadi. Put miners to work, raise a few Swordsmen and burn their camp before it grows.',
    player: { gold: 300, miners: 2 },
    enemy: {
      faction: 'ember', difficulty: 'recruit', units: ['miner', 'blade'], fortressHp: 1300, gold: 100, miners: 2, maxMiners: 3, incomeMult: 0.65, attackRatio: 2.2, minArmy: 6,
      style: 'none', // no raids of its own: this battle sends one scripted raid, to teach sheltering
      script: [{ t: 100, spawn: ['blade', 'blade'], raid: true, raidFor: 35, msg: 'Raiders are going for your miners!' }],
    },
    tutorial: true,
  },
  {
    id: 2, act: 'The Wells', name: 'The Ridge Road', map: 'iron-ridge', width: 2800, par: 480,
    honours: [{ kind: 'soldiersLost', n: 10, text: 'Lose no more than 10 soldiers' }, { kind: 'time', n: 480, text: 'Win within 8:00' }],
    units: ['miner', 'blade', 'archer'], unlock: 'archer',
    brief: 'The outlaws who fled the wadi hold the high road. Archers hit hard from behind a wall of Swordsmen. Plant a Hold banner where you want to fight.',
    player: { gold: 350, miners: 3 },
    enemy: { faction: 'ember', difficulty: 'recruit', units: ['miner', 'blade', 'archer'], fortressHp: 1800, gold: 150, miners: 3, incomeMult: 0.8 },
    tips: ['archer', 'hold'],
  },
  {
    id: 3, act: 'The Persian Front', name: 'Among the Reeds', map: 'fogfen', width: 2800, par: 540,
    honours: [{ kind: 'braced', n: 30, text: 'Block 30 arrows with braced Spearmen' }, { kind: 'elephants', n: 1, text: 'Bring down the war elephant' }],
    units: ['miner', 'blade', 'archer', 'shield'], unlock: 'shield',
    brief: 'North to Iraq, where the tribes raid the frontier of the Persian empire. Persian spearmen and archers hold the reed beds. Spearmen brace against arrows: hold near your walls, then push.',
    player: { gold: 450, miners: 3 },
    enemy: {
      faction: 'persian', difficulty: 'recruit', units: ['miner', 'blade', 'archer', 'shield'], fortressHp: 2200, gold: 200, miners: 3, incomeMult: 0.85, attackRatio: 1.45,
      script: [
        { t: 70, spawn: ['blade', 'blade', 'blade', 'blade', 'archer', 'archer'], msg: 'A Persian war band wades out of the reeds!' },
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
    note: 'Hold above half health until help arrives for the third star.',
  },
  {
    id: 5, act: 'The Persian Front', name: 'The Bridge', map: 'euphrates', width: 3200, par: 660,
    honours: [{ kind: 'commanders', n: 1, text: 'Drive Bahman Jadhuyih from the field' }, { kind: 'fort', n: 0.5, text: 'Keep your citadel above half health' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer'],
    brief: 'The army has crossed the Euphrates on a bridge of boats, and Bahman Jadhuyih waits on the far bank with his war elephants. Horses shy from the beasts: lead with Spearmen and archers. Al-Muthanna ibn Haritha is close behind.',
    player: { gold: 650, miners: 4 },
    enemy: {
      faction: 'persian', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'elephant'], fortressHp: 3800, gold: 350, miners: 4, incomeMult: 1.05,
      script: [
        { t: 80, spawn: ['elephant', 'elephant'], msg: 'Elephants cross the plain!' },
        { t: 200, spawn: ['bahman', 'shield', 'shield', 'archer', 'archer'], msg: 'Bahman Jadhuyih rides into battle on his war elephant!', boss: true },
      ],
    },
    allies: [{
      t: 360, playerHp: 0.5, spawn: ['muthanna', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'muthanna', msg: 'al-Muthanna ibn Haritha!', sub: 'The Banu Shayban ride to hold the bridge',
    }],
    tips: ['elephant'],
  },
  {
    id: 6, act: 'The Persian Front', name: 'Day of the Elephants', map: 'fogfen', width: 3200, par: 720,
    honours: [{ kind: 'elephants', n: 4, text: 'Bring down 4 war elephants' }, { kind: 'fort', n: 0.5, text: 'Keep your citadel above half health' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer'],
    brief: 'Rostam Farrokhzad, the great general of Persia, has brought the whole army and its elephants. Brace your Spearmen, shoot the beasts and hold: al-Qa\'qa\' ibn Amr is on the road from Syria with reinforcements.',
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
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], unlock: 'catapult',
    brief: 'The road ends at the Persian capital on the Tigris. Its walls are thick and its tower never sleeps. Mangonels out-range the tower and crack brick: bring them up behind your Spearmen.',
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
    enemy: { faction: 'byzantine', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 5000, turret: 1.6, gold: 300, miners: 4, incomeMult: 1.05 },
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
    honours: [{ kind: 'chargeKills', n: 6, text: 'Camel Riders fell 6 enemies at the charge' }, { kind: 'soldiersLost', n: 14, text: 'Lose no more than 14 soldiers' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'Roman cataphracts have broken out of the orchards of Damascus and taken prisoners, Dirar among them. Their counter-attack will fall on your walls. Hold the citadel: his sister Khawlah bint al-Azwar has sworn to ride to the rescue.',
    player: { gold: 750, miners: 4 },
    enemy: {
      faction: 'byzantine', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 4200, gold: 350, miners: 4, incomeMult: 1.05,
      script: [
        { t: 100, spawn: ['lancer', 'lancer', 'lancer', 'shield', 'shield'], msg: 'Cataphracts thunder out of the orchards!' },
        { t: 280, spawn: ['lancer', 'lancer', 'lancer', 'lancer', 'shield', 'shield', 'archer', 'archer'], msg: 'The Roman counter-attack!' },
      ],
    },
    allies: [{
      t: 300, playerHp: 0.5, spawn: ['khawlah', 'rider', 'rider', 'rider', 'rider', 'rider', 'rider'],
      hero: 'khawlah', msg: 'Khawlah bint al-Azwar!', sub: 'Veiled in black, she cuts through the Roman lines',
    }],
  },
  {
    id: 11, act: 'The Byzantine Front', name: 'The Winter Pass', map: 'frostmere', width: 3200, par: 780, weather: 'blizzard',
    honours: [{ kind: 'soldiersLost', n: 25, text: 'Lose no more than 25 soldiers' }, { kind: 'time', n: 780, text: 'Win within 13:00' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'A raid deep into the Taurus mountains goes wrong as winter closes the passes. The Roman frontier fort stands between you and home, and no help is coming. Win this one on your own.',
    player: { gold: 800, miners: 5 },
    enemy: {
      faction: 'byzantine', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 4600, turret: 1.3, gold: 400, miners: 5, incomeMult: 1.15, research: 0.9,
      script: [{ t: 200, spawn: ['lancer', 'lancer', 'lancer', 'archer', 'archer', 'archer'], msg: 'Cataphracts come down out of the snow!' }],
    },
  },
  {
    id: 12, act: 'The Byzantine Front', name: 'The Yarmouk', map: 'sunscar', width: 3400, par: 840, weather: 'sandstorm', grade: { top: 'rgba(200, 120, 50, 0.2)', bottom: 'rgba(60, 24, 8, 0.4)' },
    honours: [{ kind: 'relief', by: 'assault', text: 'Bring Khalid in early by breaking their walls to 60%' }, { kind: 'commanders', n: 2, text: 'Drive both Vahan and Jabalah from the field' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'Vahan has brought the great Roman army south, with Jabalah\'s Ghassanid riders on its flank. A hot wind blows dust into their faces. Grind down their spearmen and break the fortress; when the walls weaken, Khalid will lead the Mobile Guard into the gap.',
    player: { gold: 800, miners: 5 },
    enemy: {
      faction: 'byzantine', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'catapult'], fortressHp: 5200, turret: 1.2, gold: 350, miners: 5, incomeMult: 1.05, research: 0.8,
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
    id: 13, act: 'The Ifrit', name: 'Out of the Ash', map: 'cinder', width: 3200, par: 720, weather: 'embers', grade: { top: 'rgba(90, 30, 20, 0.2)', bottom: 'rgba(30, 8, 6, 0.42)' },
    honours: [{ kind: 'ghuls', n: 2, text: 'Bring down two Ghuls' }, { kind: 'fort', n: 0.5, text: 'Keep your citadel above half health' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'Back home, the wells are burning. The Sa\'alik have returned from the black lava fields, and their kahins have called up Ghuls out of the old tales. Ghuls shrug off swords: cut them down with arrows, fire and your Mubarizun.',
    player: { gold: 700, miners: 4 },
    enemy: {
      faction: 'ember', difficulty: 'veteran', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm'], fortressHp: 3600, gold: 300, miners: 4, incomeMult: 1.0,
      script: [
        { t: 110, spawn: ['brute'], msg: 'A Ghul lurches out of the ash!' },
        { t: 260, spawn: ['brute', 'blade', 'blade'], msg: 'Another Ghul comes howling.' },
        { t: 420, spawn: ['brute', 'brute'], msg: 'Two Ghuls lead the outlaw assault!' },
      ],
    },
  },
  {
    id: 14, act: 'The Ifrit', name: 'Throne of the Ifrit', map: 'cinder', width: 3400, par: 900, weather: 'inferno', grade: { top: 'rgba(120, 20, 10, 0.16)', bottom: 'rgba(30, 4, 4, 0.45)' },
    honours: [{ kind: 'ifrit', n: 120, text: 'Defeat the Ifrit within 2 minutes of its arrival' }, { kind: 'time', n: 900, text: 'Win within 15:00' }],
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
    brief: 'Deep in the harrat, the outlaws\' greatest kahin has bound an Ifrit, a fire djinn of the old tales. Break the outlaws, survive their champion and end the fire for good.',
    player: { gold: 750, miners: 5 },
    enemy: {
      faction: 'ember', difficulty: 'soldier', units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'storm'], fortressHp: 4200, turret: 1.2, gold: 300, miners: 4, incomeMult: 0.95, maxMiners: 10, research: 0.8,
      script: [
        { t: 210, spawn: ['brute'], msg: 'A Ghul guards the approach.' },
        { hp: 0.6, spawn: ['warlord', 'blade', 'blade', 'blade'], msg: 'The Ifrit takes the field!', boss: true },
        { t: 480, spawn: ['brute', 'brute'], msg: 'The outlaws send their Ghuls.' },
      ],
    },
  },
];

export const TIPS = {
  intro: { title: 'Dig in', text: 'Press 1 (or click the Miner card) to train another Miner. Gold pays for everything.' },
  blade: { title: 'Raise Swordsmen', text: 'Press 2 to train Swordsmen. They gather in front of your citadel while you Defend.' },
  attack: { title: 'Take the fight to them', text: 'With five or more Swordsmen, press E to Attack. Press Q to fall back and Defend.' },
  control: { title: 'Lead from the front', text: 'Click one of your soldiers, or press C, to command it yourself. Commanded soldiers hit 40% harder, move 18% faster and take 30% less damage. Esc releases.' },
  archer: { title: 'Archers', text: 'Archers stay behind the front rank. Protect them. They die quickly up close.' },
  hold: { title: 'Plant a banner', text: 'Right-click the battlefield (or press W) to Hold a line exactly where you want to fight.' },
  shield: { title: 'Shield wall', text: 'Spearmen brace automatically when arrows fly. Commanded, press F to toggle the wall.' },
  lancer: { title: 'Camel riders', text: 'Camel Riders charge from a full gallop for huge damage. Send them past the front line to hit archers and mangonels.' },
  storm: { title: 'Naffatun', text: 'Fire pots burst and leap between packed enemies, setting them alight. Naffatun loose a Naphtha Barrage on big crowds by themselves.' },
  mubariz: { title: 'Mubarizun', text: 'Champions deal double damage to commanders, Ghuls and elephants, and leap at the strongest foe nearby by themselves. Send them after the enemy general.' },
  elephant: { title: 'War elephants', text: 'Elephants trample whole ranks and carry archers on their backs. Spears and arrows hurt them most; swords barely scratch them.' },
  catapult: { title: 'Siege', text: 'Mangonels out-range the enemy tower and shell the walls whenever nothing else is in range. Keep riders away from them.' },
  forge: { title: 'The Forge', text: 'Spare gold? Open the Forge (G). An upgrade costs as much as a few soldiers but lasts the whole battle: worth it once your line is safe, not while it is breaking.' },
  shelter: { title: 'Raiders at the veins!', text: 'Press R to shelter your miners. Inside the walls they are safe, add an arrow to the tower for every three, and keep earning from the inner vein. Press R again once the raiders are gone.' },
  vein: { title: 'Safe income', text: 'Sheltered miners still earn: see "vein" under your gold. Enemies who fall in your own third of the field leave spoils too, so holding the gate pays for your counter-attack.' },
  holdArchers: { title: 'Out of their reach', text: 'Their archers outrange your swordsmen. Right-click the field (or press W) to plant a Hold banner where your line gathers safely, then push through together, or let your own archers answer.' },
  brace: { title: 'Brace for the charge', text: 'Riders are coming. Spearmen in the front rank brace by themselves and impale a charging horse or camel. Keep them in front of your archers.' },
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
