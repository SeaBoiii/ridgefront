// War Council (doctrines, campaign difficulty, veteran retinue), playable Skirmish factions,
// and Last Stand Caravan Supply relics. Pure data + deterministic helpers (Node-testable).

export const DOCTRINES = [
  {
    id: 'none', name: 'Balanced Banner', tag: 'No emphasis',
    desc: 'Fight by the standard order of battle.',
  },
  {
    id: 'mobile', name: 'Mobile Guard', tag: 'Cavalry and spoils',
    desc: 'Cavalry cost 15% less and ride 12% faster, and spoils pay 30% more.',
  },
  {
    id: 'oasis', name: 'Shield of the Oasis', tag: 'Defence and gold',
    desc: 'Spearmen have 15% more health, your tower shoots 15% faster, and the inner vein pays 25% more.',
  },
  {
    id: 'siege', name: 'Greek Fire & Siege', tag: 'Fire and engines',
    desc: 'Naffatun and Mangonels hit 15% harder, and their blasts spread 20% wider.',
  },
  {
    id: 'ridge', name: 'Skirmishers of the Ridge', tag: 'Archers and miners',
    desc: 'Archers shoot 10% farther and move 12% faster, and miners carry 15% more gold.',
  },
];

export const GAMBITS = [
  { id: 'none', name: 'No gambit', tag: 'No risk', desc: 'Start with the usual gold and camp.' },
  { id: 'forcedMarch', name: 'Forced March', tag: '2 riders, 140 less gold', desc: 'Two Camel Riders wait at your gate, but you start with 140 less gold.' },
  { id: 'nightSabotage', name: 'Night Sabotage', tag: 'Weaker walls, richer enemy', desc: 'Sappers weaken the enemy\'s walls to 82% of their strength, but the enemy\'s mines pay 12% more.' },
  { id: 'fullCoffers', name: 'War Chest', tag: '250 more gold, smaller camp', desc: 'Start with 250 more gold, but your army can be 4 smaller.' },
  { id: 'ironDiscipline', name: 'Iron Discipline', tag: 'Harder blows, dearer troops', desc: 'Every soldier strikes 12% harder, but costs 10% more to train.' },
];

export const RESOLVE_ORDERS = [
  { id: 'rally', cost: 50, name: 'Sound the Rally', short: 'Rally', key: 'horn', desc: 'Clears fear from your army; for 6 seconds it moves and strikes 15% faster.' },
  { id: 'barrage', cost: 75, name: 'Arrow Storm', short: 'Barrage', key: 'barrage', desc: 'Your tower and every archer loose one volley together: at the enemy front, or where you point when you use the key.' },
  { id: 'vanguard', cost: 100, name: 'Doctrine Vanguard', short: 'Vanguard', key: 'vanguard', desc: 'A fresh band suited to your Doctrine marches out of your gate.' },
];

export const VETERAN_TRAITS = {
  ironclad: { id: 'ironclad', name: 'Ironclad', desc: '15% more health, and takes 15% less damage.' },
  slayer: { id: 'slayer', name: 'Giant-Slayer', desc: '30% more damage against elephants, Ghuls and commanders.' },
  marksman: { id: 'marksman', name: 'Marksman', desc: 'Shoots 14% farther and 10% faster.' },
  guard: { id: 'guard', name: 'Banner-Guard', desc: 'Steadies the soldiers around him.' },
};

export function veteranRank(v) {
  const b = v?.battles ?? 1;
  if (b >= 4) return { rank: 3, stars: '★★★', hpMult: 1.34, dmgMult: 1.26 };
  if (b >= 2) return { rank: 2, stars: '★★', hpMult: 1.22, dmgMult: 1.18 };
  return { rank: 1, stars: '★', hpMult: 1.12, dmgMult: 1.10 };
}

export function traitForUnit(type) {
  if (type === 'banner') return 'guard';
  if (type === 'archer' || type === 'horsearcher' || type === 'storm' || type === 'catapult') return 'marksman';
  if (type === 'mubariz' || type === 'ballista' || type === 'lancer' || type === 'cataphract') return 'slayer';
  return 'ironclad';
}

export const CAMPAIGN_DIFFS = [
  { id: 'story', name: 'Story', enemyIncome: 0.78, enemyFort: 0.85, playerGold: 120, desc: 'The enemy earns less gold, and you start with 120 more.' },
  { id: 'normal', name: 'Normal', enemyIncome: 1.0, enemyFort: 1.0, playerGold: 0, desc: 'The conquests as they were balanced.' },
  { id: 'hard', name: 'Hard', enemyIncome: 1.55, enemyFort: 1.2, playerGold: 0, tactics: true, think: 0.75, medal: true, desc: 'His riders go round your line for your engines and archers, he sounds a war horn of his own, and he earns more. Winning earns an Iron Medal.' },
];

export const PLAYER_FACTIONS = [
  {
    id: 'arab', name: 'Free Tribes', fort: 'fort-player.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'mubariz', 'storm', 'catapult', 'sapper', 'banner', 'horsearcher', 'ballista'],
    blurb: 'Camel riders, champions (Mubarizun), Naffatun, Sappers, Standard-Bearers, Horse Archers and Ballistae.',
  },
  {
    id: 'persian', name: 'Sasanian Persia', fort: 'fort-persian.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'horsearcher', 'catapult', 'elephant'],
    blurb: 'War Elephants, wicker-shield spearmen, Savaran horsemen, horse archers and siege engines.',
  },
  {
    id: 'byzantine', name: 'Byzantine Rome', fort: 'fort-roman.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'cataphract', 'banner', 'catapult', 'ballista'],
    blurb: 'Heavy Cataphracts, Skoutatoi shield walls, Standard-Bearers, Ballistae and mangonels.',
  },
  {
    id: 'nubian', name: 'Makurian Nubia', fort: 'fort-nubian.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'sapper', 'banner'],
    blurb: 'The pupil-smiters: archers who shoot farther, hit harder and cost less, with Sappers and sturdy spearmen.',
  },
  {
    id: 'carthage', name: 'Exarchate of Carthage', fort: 'fort-carthage.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'sapper', 'banner', 'catapult'],
    blurb: 'Swift, cheaper Numidian horse, quick Amazigh skirmishers, African shield-men and onagers.',
  },
  {
    id: 'khorasan', name: 'Sogdian Coalition', fort: 'fort-khorasan.webp',
    units: ['miner', 'blade', 'archer', 'shield', 'lancer', 'horsearcher', 'banner', 'ballista'],
    blurb: 'Cheaper, deadlier steppe Horse Archers, armoured Sogdian lancers and quick Heavy Ballistae.',
  },
];

export const LAST_STAND_FOES = [
  { id: 'ember', name: "Sa'alik Outlaws", desc: 'Raiders, kahins, ghuls and the Ifrit.' },
  { id: 'persian', name: 'Sasanian Persia', desc: 'Savaran riders, spearmen and war elephants.' },
  { id: 'byzantine', name: 'Byzantine Rome', desc: 'Skoutatoi walls, cataphracts and mangonels.' },
  { id: 'nubian', name: 'Makurian Nubia', desc: 'Massed pupil-smiter archers and shield lines.' },
  { id: 'carthage', name: 'Exarchate of Carthage', desc: 'Numidian riders, Amazigh skirmishers and Africana shields.' },
  { id: 'khorasan', name: 'Sogdian Coalition', desc: 'Steppe horse archers, armoured lancers and heavy ballistae.' },
  { id: 'coalition', name: 'Imperial Coalition', desc: 'Rotating waves drawn from all six empires.' },
];

export const RELICS = [
  { id: 'boilingOil', name: 'Boiling Oil Gate', desc: 'Citadel tower shoots fire arrows 25% faster with +20% range.' },
  { id: 'cataphracts', name: 'Mercenary Cataphracts', desc: 'Two heavy Cataphracts ride out now and join your roster.' },
  { id: 'gildedPicks', name: 'Gilded Picks', desc: 'Miners dig 25% faster and carry +25% gold per haul.' },
  { id: 'masons', name: 'Master Masons', desc: 'Repair 35% of your citadel and reinforce its walls +20%.' },
  { id: 'damascus', name: 'Damascus Blades', desc: 'All melee soldiers deal +20% damage.' },
  { id: 'greekFire', name: 'Greek Fire Pots', desc: 'Mangonels throw burning fire pots and Naffatun gain +1 chain.' },
  { id: 'warCamp', name: 'War Camp Tents', desc: '+10 army limit and 15% faster unit training.' },
  { id: 'banner', name: 'Mobile Guard Banner', desc: 'All soldiers gain +15% health and rally immediately.' },
];

export function pickRelics(rng, owned = new Set(), count = 3) {
  const pool = RELICS.filter((r) => !owned.has(r.id) || r.id === 'masons' || r.id === 'cataphracts');
  const copy = [...pool];
  const out = [];
  while (out.length < count && copy.length) {
    const idx = Math.floor(rng.next() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

const VETERAN_NAMES = [
  'Tariq', 'Salim', 'Zayd', 'Harith', 'Malik', 'Sa\'id', 'Bilal', 'Hisham',
  'Hamza', 'Qays', 'Amir', 'Rashid', 'Faris', 'Nadir', 'Kamil', 'Hakim',
];

export function nextVeteranName(usedSet, seed = 0) {
  for (let i = 0; i < VETERAN_NAMES.length; i++) {
    const name = VETERAN_NAMES[(i + seed) % VETERAN_NAMES.length];
    if (!usedSet.has(name)) return name;
  }
  return `Veteran ${usedSet.size + 1}`;
}

// Promote up to 3 surviving player combat soldiers with >= 3 kills into the persistent Veteran Retinue,
// carrying over veteran totals and recording any fallen veterans into progress.fallen.
export function updateVeteransAfterBattle(game, progress, victory) {
  progress.veterans ??= [];
  progress.fallen ??= [];
  const fallenNow = game.fallenVeterans ?? [];
  if (fallenNow.length) {
    const levelName = game.level?.name ?? game.map?.name ?? 'Battle';
    for (const f of fallenNow) {
      progress.fallen.unshift({ name: f.name, type: f.type, kills: f.kills, battle: levelName });
    }
    if (progress.fallen.length > 30) progress.fallen.length = 30;
    const deadNames = new Set(fallenNow.map((f) => f.name));
    progress.veterans = progress.veterans.filter((v) => !deadNames.has(v.name));
  }
  if (!victory) return { promoted: [], fallen: fallenNow };
  const survivors = game.units
    .filter((u) => u.team === 'player' && !u.dead && u.def.combat && !u.def.hero && !u.def.objective && (u.veteran || (u.kills ?? 0) >= 3))
    .sort((a, b) => ((b.veteran?.kills ?? 0) + (b.kills ?? 0)) - ((a.veteran?.kills ?? 0) + (a.kills ?? 0)));
  const usedNames = new Set([...progress.veterans.map((v) => v.name), ...progress.fallen.map((f) => f.name)]);
  const promoted = [];
  const updated = [];
  for (const u of survivors) {
    if (updated.length >= 3) break;
    if (u.veteran) {
      const battles = (u.veteran.battles ?? 1) + 1;
      const entry = {
        name: u.veteran.name,
        type: u.type,
        kills: (u.veteran.kills ?? 0) + (u.kills ?? 0),
        battles,
        trait: u.veteran.trait ?? (battles >= 2 ? traitForUnit(u.type) : null),
      };
      updated.push(entry);
    } else {
      const name = nextVeteranName(usedNames, u.id + (game.level?.id ?? 0));
      usedNames.add(name);
      const entry = { name, type: u.type, kills: u.kills ?? 0, battles: 1, trait: traitForUnit(u.type) };
      updated.push(entry);
      promoted.push(entry);
    }
  }
  // Keep veterans whose unit type was locked out of this battle so they aren't lost on restricted missions.
  const spawnedNames = new Set(game.spawnedVeterans ?? []);
  for (const old of progress.veterans) {
    if (updated.length >= 3) break;
    if (!spawnedNames.has(old.name) && !updated.some((v) => v.name === old.name)) updated.push(old);
  }
  progress.veterans = updated.slice(0, 3);
  return { promoted, fallen: fallenNow };
}
