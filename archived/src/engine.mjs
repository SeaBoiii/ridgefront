export const MAPS = [
  {
    id: 'long-ridge', name: 'The Long Ridge', theme: 'ridge', outposts: [439, 761],
    description: 'Two evenly spaced outposts lead to an open central crossing.',
  },
  {
    id: 'fog-fen', name: 'Fogfen Crossing', theme: 'fen', outposts: [325, 600, 875],
    description: 'A chain of three outposts makes the middle of the fen worth holding.',
  },
  {
    id: 'cinder-pass', name: 'Cinder Pass', theme: 'ash', outposts: [522, 678],
    description: 'Two close outposts turn the narrow pass into one contested front.',
  },
];

export const DIFFICULTIES = [
  { id: 'scout', name: 'Scout', description: 'A steady opponent with time to build up.' },
  { id: 'veteran', name: 'Veteran', description: 'An opponent that contests supplies and adjusts its army.' },
  { id: 'warden', name: 'Warden', description: 'An aggressive opponent that exploits undefended positions.' },
];

export const UNIT_TYPES = [
  {
    id: 'runner', name: 'Runner', cost: 45, role: 'Scout', hotkey: '1',
    description: 'Fast capture unit. Pressure Slingers and undefended outposts.',
    hp: 76, speed: 54, range: 24, damage: 15, recovery: 0.78, training: 2.5, power: 1.7,
  },
  {
    id: 'guard', name: 'Guard', cost: 65, role: 'Front line', hotkey: '2',
    description: 'Shield unit that can hold the line and intercept Runners.',
    hp: 166, speed: 35, range: 32, damage: 18, recovery: 1.04, training: 3.8, power: 1.2,
  },
  {
    id: 'slinger', name: 'Slinger', cost: 85, role: 'Ranged', hotkey: '3',
    description: 'Ranged support that pressures Breakers from behind the line.',
    hp: 72, speed: 33, range: 158, damage: 31, recovery: 1.52, training: 4.6, power: 0.65,
  },
  {
    id: 'breaker', name: 'Breaker', cost: 115, role: 'Siege', hotkey: '4',
    description: 'Heavy attacker that breaks shields and deals full damage to stronghold walls.',
    hp: 198, speed: 28, range: 39, damage: 37, recovery: 1.42, training: 6.2, power: 1.2,
  },
];

export const ORDERS = [
  { id: 'advance', name: 'Advance', hotkey: 'Q' },
  { id: 'hold', name: 'Hold', hotkey: 'W' },
  { id: 'retreat', name: 'Retreat', hotkey: 'E' },
];

export const TUTORIAL_STEPS = [
  { title: 'Recruit a Runner', description: 'Press 1 or choose Runner to spend supply on a fast unit.', action: 'recruit' },
  { title: 'Give the Advance order', description: 'Press Q or choose Advance to send your army down the ridge.', action: 'advance' },
  { title: 'Capture an outpost', description: 'Keep your army moving to a neutral flag. Nearby troops capture it and earn extra supply.', action: 'capture' },
  { title: 'Send reinforcements forward', description: 'Select your captured outpost as the rally point, then recruit a unit to deploy it there.', action: 'rally' },
  { title: 'Break the enemy stronghold', description: 'Mix Guards and Slingers, then add Breakers to take down the stronghold.', action: 'finish' },
];

const TYPES = Object.fromEntries(UNIT_TYPES.map((type) => [type.id, type]));
const HUMAN = 'player';
const RIVAL = 'enemy';
const SIDES = [HUMAN, RIVAL];
const DIRECTION = { [HUMAN]: 1, [RIVAL]: -1 };
const OPPOSITE = { [HUMAN]: RIVAL, [RIVAL]: HUMAN };
const FIXED_STEP = 1 / 30;
const CAPTURE_RADIUS = 53;
const WORLD_EDGE = 1200;
const ARMY_LIMIT = 25;
const QUEUE_LIMIT = 5;
const ENEMY_PLANS = [
  { id: 'raiders', name: 'Flag raiders', description: 'Fast Runners take the flags early. Guards can stop the rush.', runners: 3, slingers: 1, breakers: 1, opening: -4 },
  { id: 'screen', name: 'Sling screen', description: 'Guards protect a line of Slingers. Send Runners when the shield line breaks.', runners: 1, slingers: 3, breakers: 1, opening: 2 },
  { id: 'siege', name: 'Siege column', description: 'Breakers march behind an escort. Ranged support can wear them down.', runners: 1, slingers: 1, breakers: 2, opening: 5 },
];
const SETTINGS = {
  tutorial: { income: 1.95, opening: 44, baseHp: 1500, aggression: 4, forwardRally: false, enemySupply: 60 },
  scout: { income: 2.55, opening: 22, baseHp: 3720, aggression: 5, forwardRally: false, enemySupply: 72 },
  veteran: { income: 2.85, opening: 18, baseHp: 4270, aggression: 5, forwardRally: true, enemySupply: 87 },
  warden: { income: 3.22, opening: 15, baseHp: 4700, aggression: 4, forwardRally: true, enemySupply: 115 },
};
const COUNTERS = {
  runner: { slinger: 1.55, guard: 0.70 },
  guard: { runner: 1.35, breaker: 0.80 },
  slinger: { breaker: 1.42, guard: 0.74 },
  breaker: { guard: 1.42 },
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function side(team, supply, baseHp) {
  const player = team === HUMAN;
  const x = player ? 78 : 1122;
  return {
    supply,
    queue: [],
    order: 'hold',
    holdAt: x + 65 * DIRECTION[team],
    rally: null,
    base: { team, x, hp: baseHp, maxHp: baseHp, cooldown: 0 },
  };
}

export class Game {
  constructor({ mapId, difficulty = 'veteran', tutorial = false, seed } = {}) {
    const map = MAPS.find((entry) => entry.id === mapId) ?? MAPS[0];
    const difficultyId = Object.hasOwn(SETTINGS, difficulty) && difficulty !== 'tutorial' ? difficulty : 'veteran';
    this.settings = SETTINGS[tutorial ? 'tutorial' : difficultyId];
    const matchSeed = seed ?? (tutorial ? 0x81d5a : Math.floor(Math.random() * 0x100000000));
    this.entropy = (Number(matchSeed) >>> 0) || 1;
    this.sides = {
      [HUMAN]: side(HUMAN, 150, 4160),
      [RIVAL]: side(RIVAL, this.settings.enemySupply, this.settings.baseHp),
    };
    this.state = {
      map, difficulty: difficultyId, tutorial, tutorialStep: 0, time: 0, status: 'playing',
      resources: 150, income: 3.1, order: 'hold', rally: null,
      holdX: this.sides[HUMAN].holdAt,
      workers: { count: 0, limit: 3, cost: 65, bonus: 1.1 },
      horn: { remaining: 0, cooldown: 0, duration: 8, recharge: 45 },
      stats: { recruited: 0, captures: 0, defeated: 0, supplyEarned: 0 },
      enemyPlan: ENEMY_PLANS[tutorial ? 1 : this.entropy % ENEMY_PLANS.length],
      units: [], projectiles: [], events: [],
      outposts: map.outposts.map((x) => ({ x, team: null, progress: 0 })),
      bases: { [HUMAN]: this.sides[HUMAN].base, [RIVAL]: this.sides[RIVAL].base },
      queue: this.sides[HUMAN].queue, queueLimit: QUEUE_LIMIT, armyLimit: ARMY_LIMIT,
    };
    this.elapsedRemainder = 0;
    this.supplyEarned = 0;
    this.nextId = 1;
    this.enemyDecisionAt = 1.5;
    this.enemyRetreatUntil = 0;
    this.flags = { recruited: false, advanced: false, captured: false, reinforced: false };
    this.spawn(HUMAN, 'runner', 126);
    this.spawn(HUMAN, 'guard', 151);
    this.spawn(RIVAL, 'guard', 1049);
    if (!tutorial) this.spawn(RIVAL, 'slinger', 1082);
  }

  tick(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0 || this.state.status !== 'playing') return;
    this.elapsedRemainder += seconds;
    while (this.elapsedRemainder + 1e-9 >= FIXED_STEP && this.state.status === 'playing') {
      this.step(FIXED_STEP);
      this.elapsedRemainder -= FIXED_STEP;
    }
  }

  recruit(typeId) {
    if (!this.enqueue(HUMAN, typeId)) return false;
    if (typeId === 'runner') this.flags.recruited = true;
    this.state.resources = Math.floor(this.sides[HUMAN].supply);
    this.updateTutorial();
    return true;
  }

  setOrder(orderId) {
    if (this.state.status !== 'playing' || !ORDERS.some((order) => order.id === orderId)) return false;
    this.command(HUMAN, orderId);
    if (orderId === 'advance') this.flags.advanced = true;
    this.updateTutorial();
    return true;
  }

  hireWorker() {
    const { workers } = this.state;
    const home = this.sides[HUMAN];
    if (this.state.status !== 'playing' || workers.count >= workers.limit || home.supply < workers.cost) return false;
    home.supply -= workers.cost;
    workers.count++;
    workers.cost += 25;
    this.state.resources = Math.floor(home.supply);
    this.state.income = Math.round((this.state.income + workers.bonus) * 10) / 10;
    this.state.events.push({ type: 'worker', team: HUMAN, x: home.base.x });
    return true;
  }

  soundHorn() {
    const { horn } = this.state;
    if (this.state.status !== 'playing' || horn.cooldown > 0) return false;
    horn.remaining = horn.duration;
    horn.cooldown = horn.recharge;
    this.state.events.push({ type: 'horn', team: HUMAN });
    return true;
  }

  holdAt(x) {
    if (this.state.status !== 'playing' || !Number.isFinite(x)) return false;
    this.command(HUMAN, 'hold', clamp(x, 25, WORLD_EDGE - 25));
    return true;
  }

  setRally(index) {
    if (this.state.status !== 'playing') return false;
    if (index !== null && (!Number.isInteger(index) || this.state.outposts[index]?.team !== HUMAN)) return false;
    this.sides[HUMAN].rally = index;
    this.state.rally = index;
    return true;
  }

  nextTutorialStep() {
    if (!this.state.tutorial || this.state.tutorialStep >= TUTORIAL_STEPS.length - 1) return false;
    this.state.tutorialStep++;
    this.updateTutorial();
    return true;
  }

  drainEvents() {
    return this.state.events.splice(0);
  }

  random() {
    this.entropy = (Math.imul(this.entropy, 1664525) + 1013904223) >>> 0;
    return this.entropy / 4294967296;
  }

  spawn(team, type, x) {
    const id = this.nextId++;
    const hp = TYPES[type].hp;
    this.state.units.push({
      id, team, type, x, hp, maxHp: hp, facing: DIRECTION[team], lane: id % 3,
      moving: false, attack: 0, cooldown: this.random() * 0.23, hit: 0,
    });
  }

  enqueue(team, typeId) {
    if (this.state.status !== 'playing' || !Object.hasOwn(TYPES, typeId)) return false;
    const side = this.sides[team];
    const type = TYPES[typeId];
    const activeTroops = this.state.units.filter((unit) => unit.team === team).length;
    if (side.supply < type.cost || side.queue.length >= QUEUE_LIMIT || activeTroops + side.queue.length >= ARMY_LIMIT) {
      return false;
    }
    side.supply -= type.cost;
    side.queue.push({ type: typeId, elapsed: 0, duration: type.training });
    return true;
  }

  command(team, order, holdAt) {
    const side = this.sides[team];
    const previousAnchor = side.holdAt;
    if (holdAt !== undefined) {
      side.holdAt = holdAt;
    } else if (order === 'hold' && side.order !== 'hold') {
      const troops = this.state.units.filter((unit) => unit.team === team && unit.type !== 'slinger');
      const positions = troops.map((unit) => unit.x).sort((a, b) => a - b);
      side.holdAt = positions[Math.floor(positions.length / 2)] ?? side.base.x + 70 * DIRECTION[team];
    }
    if (side.order === order && side.holdAt === previousAnchor) return;
    side.order = order;
    if (team === HUMAN) {
      this.state.order = order;
      this.state.holdX = order === 'hold' ? side.holdAt : null;
      this.state.events.push({ type: 'order', team, order });
    }
  }

  updateTutorial() {
    if (!this.state.tutorial) return;
    const { recruited, advanced, captured, reinforced } = this.flags;
    const complete = [recruited, advanced, captured, reinforced];
    while (complete[this.state.tutorialStep]) this.state.tutorialStep++;
  }

  step(dt) {
    const state = this.state;
    state.time += dt;
    if (state.time >= this.enemyDecisionAt) this.updateEnemy();

    for (const team of SIDES) this.updateEconomy(team, dt);
    const troops = {
      [HUMAN]: state.units.filter((unit) => unit.team === HUMAN),
      [RIVAL]: state.units.filter((unit) => unit.team === RIVAL),
    };
    const playerActsFirst = Math.round(state.time / FIXED_STEP) % 2 === 0;
    for (const team of playerActsFirst ? SIDES : [RIVAL, HUMAN]) {
      const rivals = troops[OPPOSITE[team]];
      for (const unit of troops[team]) this.updateUnit(unit, rivals, dt);
      this.spaceRanks(troops[team], DIRECTION[team], dt);
      this.defendBase(team, rivals, dt);
    }

    this.updateProjectiles(dt);
    for (const key of ['remaining', 'cooldown']) {
      state.horn[key] = state.horn[key] <= dt + 1e-9 ? 0 : state.horn[key] - dt;
    }
    state.units = state.units.filter((unit) => unit.hp > 0);
    for (let index = 0; index < state.outposts.length; index++) this.updateOutpost(index, dt);
    if (state.bases[RIVAL].hp <= 0) this.finish('won');
    else if (state.bases[HUMAN].hp <= 0) this.finish('lost');
  }

  updateEconomy(team, dt) {
    const side = this.sides[team];
    const captured = this.state.outposts.filter((post) => post.team === team).length;
    const { workers } = this.state;
    const income = (team === HUMAN ? 3.1 + workers.count * workers.bonus : this.settings.income) + captured * 0.9;
    const earned = Math.min(1200 - side.supply, income * dt);
    side.supply += earned;
    if (team === HUMAN) {
      this.supplyEarned += earned;
      this.state.stats.supplyEarned = Math.floor(this.supplyEarned + 1e-8);
      this.state.resources = Math.floor(side.supply);
      this.state.income = Math.round(income * 10) / 10;
    }

    const first = side.queue[0];
    if (!first) return;
    first.elapsed += dt;
    if (first.elapsed < first.duration) return;
    const post = this.state.outposts[side.rally];
    const forward = post?.team === team;
    const x = (forward ? post.x : side.base.x) + DIRECTION[team] * (forward ? -16 : 39);
    this.spawn(team, first.type, x + (this.random() - 0.5) * 14);
    side.queue.shift();
    if (team === HUMAN) this.state.stats.recruited++;
    this.state.events.push({ type: 'recruit', team, x, unitType: first.type, forward });
    if (team === HUMAN && forward) {
      this.flags.reinforced = true;
      this.updateTutorial();
    }
  }

  updateEnemy() {
    const { outposts, units, time, bases, enemyPlan } = this.state;
    const enemy = this.sides[RIVAL];
    const opposition = units.filter((unit) => unit.team === HUMAN);
    const army = units.filter((unit) => unit.team === RIVAL);
    this.enemyDecisionAt = time + 2.25 + this.random() * 1.1;
    const remoteRaid = opposition.filter((unit) => unit.x >= 880).length;
    const nearbyArmy = army.filter((unit) => unit.x >= 836).length;
    const homeExposed = remoteRaid >= 2 && nearbyArmy < Math.min(5, remoteRaid);
    const secured = outposts.map((post, index) => ({ ...post, index })).filter((post) => post.team === RIVAL);
    const forward = secured[0];
    const frontExposed = forward && opposition.filter((unit) => Math.abs(unit.x - forward.x) < 130).length >= 2;
    const vulnerable = outposts.find((post) => post.team !== RIVAL &&
      opposition.filter((unit) => Math.abs(unit.x - post.x) < 95).length <= 1);
    const trained = army.reduce((counts, unit) => {
      counts[unit.type]++;
      return counts;
    }, { runner: 0, guard: 0, slinger: 0, breaker: 0 });

    if (enemy.queue.length < (this.state.difficulty === 'warden' ? 2 : 1)) {
      const guardThreat = opposition.filter((unit) => unit.type === 'guard').length;
      const heavyThreat = opposition.filter((unit) => unit.type === 'breaker').length;
      let preferred = 'guard';
      if (vulnerable && trained.runner < enemyPlan.runners && !homeExposed) preferred = 'runner';
      else if (trained.guard >= 2 && trained.slinger < Math.max(enemyPlan.slingers, heavyThreat)) preferred = 'slinger';
      else if (trained.guard >= 2 && trained.breaker < Math.max(enemyPlan.breakers, Math.ceil(guardThreat / 2))) preferred = 'breaker';
      else if (trained.guard >= 3 && this.random() < 0.45) preferred = 'slinger';

      const mustDefend = homeExposed || army.length < 2;
      if (!this.enqueue(RIVAL, mustDefend ? 'guard' : preferred) && mustDefend) this.enqueue(RIVAL, 'runner');
    }

    enemy.rally = this.settings.forwardRally && forward && !homeExposed ? forward.index : null;
    if (homeExposed && bases[RIVAL].hp < bases[RIVAL].maxHp * 0.83) {
      this.enemyRetreatUntil = time + 4;
      this.command(RIVAL, 'retreat');
      return;
    }
    if (time < this.enemyRetreatUntil) return;

    if (homeExposed) {
      this.command(RIVAL, 'hold', enemy.base.x - 74);
    } else if (time < this.settings.opening + enemyPlan.opening) {
      this.command(RIVAL, 'hold', 1030);
    } else if (frontExposed && army.length < opposition.length + 2 && !vulnerable && !this.state.tutorial) {
      this.command(RIVAL, 'hold', forward.x + 22);
    } else if (army.length >= this.settings.aggression || !forward || vulnerable || time > 190) {
      this.command(RIVAL, 'advance');
    } else {
      this.command(RIVAL, 'hold', forward.x + 18);
    }
  }

  updateUnit(unit, rivals, dt) {
    if (unit.hp <= 0) return;
    unit.moving = false;
    unit.attack = Math.max(0, unit.attack - dt);
    unit.hit = Math.max(0, unit.hit - dt);
    const inspired = unit.team === HUMAN && this.state.horn.remaining > 0;
    unit.cooldown = Math.max(0, unit.cooldown - dt * (inspired ? 1.35 : 1));
    const type = TYPES[unit.type];
    const speed = type.speed * (inspired ? 1.3 : 1);
    const side = this.sides[unit.team];
    const direction = DIRECTION[unit.team];
    const rivalBase = this.sides[OPPOSITE[unit.team]].base;
    if (side.order === 'retreat') {
      const home = side.base.x + direction * (60 + unit.lane * 10);
      if (Math.abs(unit.x - home) > 3) this.move(unit, home, speed * 1.24, dt);
      else this.tryAttack(unit, type, this.pickTarget(unit, rivals, type));
      return;
    }

    const inReach = this.pickTarget(unit, rivals, type);
    if (inReach) {
      this.tryAttack(unit, type, inReach);
      return;
    }
    if (Math.abs(unit.x - rivalBase.x) <= type.range + 23) {
      this.tryAttack(unit, type, rivalBase);
      return;
    }
    if (unit.attack > 0.12) return;

    if (side.order === 'hold') {
      const offset = unit.type === 'slinger' ? -44 : unit.type === 'runner' ? 14 : 0;
      this.move(unit, side.holdAt + direction * (offset - unit.lane * 9), speed, dt);
    } else {
      this.move(unit, rivalBase.x, speed, dt);
    }
  }

  pickTarget(unit, rivals, type) {
    let closest;
    let score = Infinity;
    for (const rival of rivals) {
      const distance = Math.abs(rival.x - unit.x);
      if (rival.hp <= 0 || distance > type.range + 7) continue;
      const multiplier = COUNTERS[unit.type]?.[rival.type] ?? 1;
      const preference = distance / multiplier + (rival.lane === unit.lane ? 0 : 4);
      if (preference >= score) continue;
      closest = rival;
      score = preference;
    }
    return closest;
  }

  move(unit, destination, speed, dt) {
    const delta = clamp(destination, 25, WORLD_EDGE - 25) - unit.x;
    if (Math.abs(delta) < 1) return;
    unit.x += Math.sign(delta) * Math.min(Math.abs(delta), speed * dt);
    unit.moving = true;
    unit.facing = Math.sign(delta);
  }

  spaceRanks(troops, direction, dt) {
    // Keep each rank readable and leave room for a second melee fighter to engage.
    troops.sort((a, b) => (b.x - a.x) * direction);
    const laneFront = [];
    for (const unit of troops) {
      if (unit.hp <= 0) continue;
      const ahead = laneFront[unit.lane];
      if (ahead !== undefined) {
        const gap = (ahead - unit.x) * direction;
        if (gap < 12) unit.x = clamp(unit.x - direction * Math.min(12 - gap, 62 * dt), 25, WORLD_EDGE - 25);
      }
      laneFront[unit.lane] = unit.x;
    }
  }

  tryAttack(unit, type, target) {
    if (!target || target.hp <= 0) return;
    unit.facing = Math.sign(target.x - unit.x) || DIRECTION[unit.team];
    if (unit.cooldown > 0) return;
    unit.cooldown = type.recovery;
    unit.attack = type.id === 'breaker' ? 0.52 : 0.39;
    const baseTarget = !target.type;
    const wallResistance = this.state.tutorial ? 0.84 : 0.53;
    const multiplier = baseTarget ? (type.id === 'breaker' ? 1.8 : wallResistance) : (COUNTERS[type.id]?.[target.type] ?? 1);
    const damage = type.damage * multiplier;
    this.state.events.push({ type: 'attack', team: unit.team, x: unit.x, unitType: unit.type });
    if (type.id === 'slinger') {
      this.launch(unit.team, unit.x, target, damage, 0.16 + Math.abs(target.x - unit.x) / 530);
    } else {
      this.damage(target, damage);
    }
  }

  defendBase(team, rivals, dt) {
    const base = this.sides[team].base;
    base.cooldown = Math.max(0, base.cooldown - dt);
    if (base.cooldown > 0 || base.hp <= 0) return;
    let target;
    let range = this.state.tutorial ? 102 : 145;
    for (const unit of rivals) {
      const distance = Math.abs(unit.x - base.x);
      if (unit.hp <= 0 || distance >= range) continue;
      target = unit;
      range = distance;
    }
    if (!target) return;
    base.cooldown = 1.8;
    this.launch(team, base.x, target, 24, 0.28);
  }

  launch(team, from, target, damage, duration) {
    this.state.projectiles.push({
      team, x: from, progress: 0, startX: from, targetX: target.x,
      target, damage, duration,
    });
  }

  updateProjectiles(dt) {
    const flying = [];
    for (const projectile of this.state.projectiles) {
      projectile.progress = Math.min(1, projectile.progress + dt / projectile.duration);
      const { startX, targetX, progress } = projectile;
      projectile.x = startX + (targetX - startX) * progress;
      if (progress < 1) flying.push(projectile);
      else if (Math.abs(projectile.target.x - targetX) < 39) this.damage(projectile.target, projectile.damage);
    }
    this.state.projectiles = flying;
  }

  damage(target, amount) {
    if (target.hp <= 0) return;
    target.hp = Math.max(0, target.hp - amount);
    if (!target.hp && target.type && target.team === RIVAL) this.state.stats.defeated++;
    target.hit = 0.18;
  }

  updateOutpost(index, dt) {
    const post = this.state.outposts[index];
    const influence = { [HUMAN]: 0, [RIVAL]: 0 };
    for (const unit of this.state.units) {
      if (Math.abs(unit.x - post.x) <= CAPTURE_RADIUS) influence[unit.team] += TYPES[unit.type].power;
    }
    const control = influence[HUMAN] - influence[RIVAL];
    if (Math.abs(control) < 0.2) return;
    const rate = Math.min(0.58, 0.15 + Math.abs(control) * 0.08);
    post.progress = clamp(post.progress + Math.sign(control) * rate * dt, -1, 1);

    if ((post.team === HUMAN && post.progress <= 0) || (post.team === RIVAL && post.progress >= 0)) {
      const oldTeam = post.team;
      if (this.sides[oldTeam].rally === index) this.sides[oldTeam].rally = null;
      if (oldTeam === HUMAN) this.state.rally = this.sides[HUMAN].rally;
      post.team = null;
    }

    const captured = post.progress === 1 ? HUMAN : post.progress === -1 ? RIVAL : null;
    if (!captured || post.team === captured) return;
    post.team = captured;
    this.state.events.push({ type: 'capture', team: captured, x: post.x, index });
    if (captured === HUMAN) {
      this.state.stats.captures++;
      this.flags.captured = true;
      this.updateTutorial();
    }
  }

  finish(status) {
    this.state.status = status;
    this.state.events.push({ type: 'finish', team: status === 'won' ? HUMAN : RIVAL });
  }
}
