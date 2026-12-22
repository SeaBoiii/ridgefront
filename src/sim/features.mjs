// Battle features: the mechanics that set the later campaign battles apart, beside (not
// instead of) their objectives. A level carries `features: { ... }`:
//
//   night      the field is dark. Your soldiers carry lanterns, so the enemy always sees you;
//              but your soldiers only see what the light shows them: beacons, your walls,
//              lanterns, fire, and an enemy for a moment after he strikes.
//   nightfall  night comes down part way through: { at, over, dark, cosmetic }. A cosmetic
//              nightfall only darkens the picture.
//   chains     enemy foot soldiers march in blocks chained together (scripts with `chain`):
//              they keep together, cannot be knocked back and stand longer, but tire as they
//              chase you. Exhausted, they hit softly and fall easily; three dead and the chain
//              is cut, and the rest run. They will not follow you under your tower.
//   mud        flooded ground: { at, warn, zones, dryFrom, dry }. Everyone wades (horses,
//              camels and engines worst), no charges, and arrows find whoever is stuck.
//   thirst     a water meter: { drain, per, refill, radius }. Wells you hold refill it.
//   storms     sandstorms that sweep the desert: { first, every, last } (sight and sound only).
//   ridge      high-ground terraces along the lane: +20% ranged reach, +15% damage, 0.85x
//              incoming melee damage on the crest; 0.85x speed climbing uphill.
//   trench     destructible timber palisades & earthen ditches that block cavalry charges and
//              opposing infantry until breached (Sappers 2.5x, siege & fire bonus).
//   phases     multi-day battle phases (Dawn -> High Sun -> Dusk/Sandstorm) with brief lulls,
//              supply bursts, morale cleanse, and shifting atmosphere.
//   coast      offshore fire-ships telegraphing Greek Fire volleys onto shoreline bands until
//              coastal Signal Towers are captured.
//
// Positions are fractions of the field's width from your own side. Everything here is
// deterministic (the game's own Rng), like the rest of the simulation.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const LIGHT = { lantern: 100, hero: 140, walls: 330, beacon: 320, well: 160, fire: 110, strike: 2 };
export const CHAIN = {
  hp: 1.15, // armoured, and they cannot be pulled down singly
  pace: 48, // the block marches no faster than this
  drain: 0.1, // stamina for every unit of ground covered chasing you
  chase: 500, // ...when one of your fighters is this close
  rest: 4, // stamina a second back once they have stood unengaged for `still` seconds
  still: 5,
  tired: 30, // below this the block is exhausted
  rested: 60,
  tiredDmg: 0.65,
  tiredTaken: 1.5,
  tiredPace: 0.75,
  shock: 1.6, // fire and stones on packed, chained ranks
  breakAt: 3, // dead men that cut the chain
  gap: 15,
};
export const MUD = { foot: 0.7, horse: 0.4, engine: 0.5, arrows: 1.25 };
export const THIRST = { slow: 0.85, weak: 0.85 };
export const RALLY = { dmg: 1.1 };
export const RIDGE = { range: 1.2, dmg: 1.15, meleeTaken: 0.85, uphill: 0.85 };

export function setupFeatures(game) {
  const f = game.level?.features ?? game.skirmishFeatures;
  if (!f) return null;
  const at = (x) => game.width * x;
  const st = { def: f, lights: [] };
  if (f.night) st.dark = f.night.dark ?? 0.9;
  else if (f.nightfall) st.dark = 0;
  st.cosmetic = !!f.nightfall?.cosmetic;
  if (f.chains) {
    st.blocks = [];
    // Outside the reach of your tower (and a little more, for Watchmen).
    const pf = game.teams.player.fortress;
    st.chainMin = pf ? game.frontX(pf) + 600 * 1.2 + 60 : at(0.35);
  }
  if (f.mud) st.mud = { zones: f.mud.zones.map(([a, b]) => [at(a), at(b)]), on: f.mud.at == null, warned: false };
  if (f.thirst) st.water = { level: 100, dry: false, ever: false };
  if (f.storms) st.storm = { on: false, next: f.storms.first, until: 0, n: 0 };
  if (f.ridge) {
    const raw = Array.isArray(f.ridge) ? f.ridge : (f.ridge.zones ?? [[0.42, 0.56]]);
    const h = typeof f.ridge === 'object' && !Array.isArray(f.ridge) ? (f.ridge.height ?? 22) : 22;
    const ramp = typeof f.ridge === 'object' && !Array.isArray(f.ridge) ? (f.ridge.ramp ?? 48) : 48;
    st.ridges = raw.map(([a, b]) => ({ a: at(a), b: at(b), h, ramp }));
  }
  if (f.trench) {
    const raw = Array.isArray(f.trench) ? f.trench : [typeof f.trench === 'object' ? f.trench : { x: 0.58, hp: 700, team: 'enemy' }];
    st.trenches = raw.map((t, i) => ({
      id: `trench-${i}`,
      idx: i,
      isTrench: true,
      x: at(t.x ?? 0.58),
      hw: t.hw ?? 26,
      hp: t.hp ?? 700,
      maxHp: t.hp ?? 700,
      team: t.team ?? 'enemy',
      intact: true,
      hitT: -9,
      label: t.label ?? 'Earthworks',
    }));
  }
  if (f.phases?.length) {
    const first = f.phases[0];
    st.phases = {
      list: f.phases,
      idx: 0,
      name: first.name ?? 'Day I',
      sub: first.sub ?? '',
      grade: first.grade ?? null,
      stormOn: !!first.storm,
      lullT: 0,
      transT: 0,
    };
    if (first.weather !== undefined) game.weather = first.weather;
    if (first.dark != null && !f.night && !f.nightfall) {
      st.dark = first.dark;
      st.cosmetic = true;
    }
  }
  if (f.coast) {
    const c = typeof f.coast === 'object' ? f.coast : {};
    const txs = c.towers ?? [0.44, 0.64];
    st.coast = {
      next: c.first ?? 26,
      every: c.every ?? 30,
      warn: c.warn ?? 5,
      dmg: c.dmg ?? 40,
      r: c.r ?? 82,
      take: c.take ?? 4,
      warning: null,
      silenced: false,
      ships: (c.ships ?? [0.38, 0.68]).map(at),
      towers: txs.map((x, i) => ({
        id: i,
        x: at(x),
        owner: 'enemy',
        t: 0,
        name: c.names?.[i] ?? `Signal Tower ${['I', 'II', 'III'][i] ?? (i + 1)}`,
      })),
    };
  }
  return st;
}

// ---------------------------------------------------------------- light and sight

// Where the light is, as [x, radius] pairs along the lane. The renderer draws the same lights.
export function computeLights(game) {
  const st = game.feat;
  const out = [];
  for (const team of Object.values(game.teams)) {
    if (team.fortress?.alive) out.push([game.door(team.id) + team.dir * 40, team.id === 'player' ? LIGHT.walls : 240]);
  }
  for (const u of game.units) {
    if (u.dead || u.sheltered) continue;
    if (u.team === 'player' && !u.bound) out.push([u.x, u.def.hero ? LIGHT.hero : LIGHT.lantern]);
    else if (u.burnT > 0) out.push([u.x, LIGHT.fire]);
  }
  const ob = game.objective;
  if (ob?.beacons) for (const b of ob.beacons) if (b.lit || b.flareT > 0) out.push([b.x, LIGHT.beacon]);
  if (ob?.wells) for (const w of ob.wells) if (w.owner === 'player') out.push([w.x, LIGHT.well]);
  if (game.hazards) for (const h of game.hazards) if (h.kind === 'fire') out.push([h.x, h.r + 75]);
  st.lights = out;
  return out;
}

const blind = (st) => !st || st.cosmetic || (st.dark ?? 0) < 0.45;

export function isLit(game, x) {
  const st = game.feat;
  if (blind(st)) return true;
  for (const [lx, r] of st.lights) if (Math.abs(x - lx) <= r) return true;
  return false;
}

// Can soldier u pick out enemy e? At night only your side is blinded: the outlaws know the
// wadi, and your lanterns show them where you are. Chained men will not chase you under your
// own tower.
export function canSee(game, u, e) {
  const st = game.feat;
  if (!st) return true;
  if (u.chain && e.x < st.chainMin) return false;
  if (blind(st) || u.team !== 'player') return true;
  if (Math.abs(e.x - u.x) <= 90 || e.revealT > 0) return true;
  return isLit(game, e.x);
}

// An enemy who strikes out of the dark shows himself for a moment.
export function struck(game, target, src) {
  if (!blind(game.feat) && target.team === 'player' && src?.team === 'enemy' && !src.isFort) src.revealT = LIGHT.strike;
}

// ---------------------------------------------------------------- chained blocks

export function linkChain(game, group) {
  const st = game.feat;
  if (!st?.blocks || group.length < 2) return;
  const block = { id: st.blocks.length + 1, ids: group.map((u) => u.id), n0: group.length, stamina: 100, tired: false, broken: false, x: group[0].x, lastX: group[0].x, still: 0 };
  for (const u of group) {
    u.chain = block.id;
    u.maxHp *= CHAIN.hp;
    u.hp *= CHAIN.hp;
  }
  st.blocks.push(block);
  game.emit({ type: 'chainMarch', id: block.id, x: block.x, n: group.length });
}

export const blockOf = (game, u) => (u.chain ? game.feat?.blocks?.[u.chain - 1] ?? null : null);

function updateChains(game, dt) {
  const st = game.feat;
  const foes = game.units.filter((u) => u.team === 'player' && !u.dead && u.def.combat);
  const front = foes.length ? Math.max(...foes.map((u) => u.x)) : 0;
  for (const b of st.blocks) {
    if (b.broken) continue;
    const men = b.ids.map((id) => game.unitMap.get(id)).filter((u) => u && !u.dead);
    if (b.n0 - men.length >= Math.min(CHAIN.breakAt, Math.ceil(b.n0 / 2))) {
      // The chain is cut: the rest throw down their shields and run.
      b.broken = true;
      b.brokeTired = b.tired;
      for (const u of men) {
        u.chain = null;
        game.panic(u);
      }
      game.emit({ type: 'chainBroken', id: b.id, x: b.x, tired: b.tired, n: men.length });
      continue;
    }
    men.sort((a, c) => a.x - c.x);
    b.x = men.reduce((s, u) => s + u.x, 0) / men.length;
    const moved = Math.abs(b.x - b.lastX);
    b.lastX = b.x;
    const chasing = foes.some((u) => Math.abs(u.x - b.x) <= CHAIN.chase);
    const engaged = men.some((u) => u.atk);
    if (chasing && moved > 0) b.stamina -= CHAIN.drain * moved;
    b.still = moved < 4 * dt && !engaged ? b.still + dt : 0;
    if (b.still >= CHAIN.still) b.stamina += CHAIN.rest * dt;
    b.stamina = clamp(b.stamina, 0, 100);
    if (!b.tired && b.stamina < CHAIN.tired) {
      b.tired = true;
      game.emit({ type: 'chainTired', id: b.id, x: b.x });
    } else if (b.tired && b.stamina >= CHAIN.rested) {
      b.tired = false;
      game.emit({ type: 'chainRested', id: b.id, x: b.x });
    }
    // March on your army as one, but stop short of your tower.
    const goal = Math.max(st.chainMin, front + 30);
    const anchor = Math.max(st.chainMin, Math.min(goal, men.reduce((s, u) => s + u.slotX, 0) / men.length));
    men.forEach((u, i) => {
      u.slotX = anchor + (i - (men.length - 1) / 2) * CHAIN.gap;
    });
  }
}

// ---------------------------------------------------------------- the update

export function updateFeatures(game, dt, playing) {
  const st = game.feat;
  const f = st.def;
  if (f.nightfall && playing) {
    const k = clamp((game.time - f.nightfall.at) / (f.nightfall.over ?? 20), 0, 1);
    const was = st.dark;
    st.dark = k * (f.nightfall.dark ?? 0.85);
    if (was < 0.3 && st.dark >= 0.3) game.emit({ type: 'nightfall' });
  }
  if (st.dark != null) computeLights(game);
  if (st.blocks) updateChains(game, dt);
  if (st.mud && playing) updateMud(game, st, f.mud, dt);
  if (st.water && playing) updateWater(game, st.water, f.thirst, dt);
  if (st.phases && playing) updatePhases(game, st, dt);
  if (st.coast && playing) updateCoast(game, st.coast, dt);
  if (st.storm && playing) {
    const s = st.storm;
    const d = f.storms;
    if (!s.on && game.time >= s.next) {
      s.on = true;
      s.n++;
      s.until = game.time + (d.last ?? 20);
      game.emit({ type: 'sandstorm', on: true, n: s.n, last: d.last ?? 20 });
    } else if (s.on && game.time >= s.until) {
      s.on = false;
      s.next = game.time + (d.every ?? 90);
      game.emit({ type: 'sandstorm', on: false, n: s.n });
    }
  }
}

function updateMud(game, st, d, dt) {
  const m = st.mud;
  if (!m.on && !m.warned && game.time >= d.at - (d.warn ?? 12)) {
    m.warned = true;
    game.emit({ type: 'floodWarn', zones: m.zones.map((z) => [...z]), in: d.warn ?? 12 });
  }
  if (!m.on && game.time >= d.at) {
    m.on = true;
    game.emit({ type: 'flood', zones: m.zones.map((z) => [...z]) });
  }
  if (m.on && d.dryFrom != null && game.time >= d.dryFrom && m.zones.length) {
    for (const z of m.zones) {
      z[0] += (d.dry ?? 2) * dt;
      z[1] -= (d.dry ?? 2) * dt;
    }
    m.zones = m.zones.filter((z) => z[1] > z[0]);
    if (!m.zones.length) game.emit({ type: 'dried' });
  }
  if (m.on) for (const u of game.units) if (!u.dead && u.chargeT && inMud(game, u.x)) u.chargeT = 0;
}

function updateWater(game, w, d, dt) {
  const army = game.units.filter((u) => u.team === 'player' && !u.dead && u.def.combat && !u.def.objective).length;
  w.drain = (d.drain ?? 0.6) + (d.per ?? 0.06) * army;
  let rate = -w.drain;
  w.refilling = false;
  const ob = game.objective;
  if (ob?.wells) {
    const r = d.radius ?? 90;
    for (const well of ob.wells) {
      if (well.owner !== 'player') continue;
      if (game.units.some((u) => u.team === 'player' && !u.dead && u.def.combat && Math.abs(u.x - well.x) <= r)) {
        rate += d.refill ?? 5;
        w.refilling = true;
        break;
      }
    }
  }
  const before = w.level;
  w.level = clamp(w.level + rate * dt, 0, 100);
  if (before > 25 && w.level <= 25) game.emit({ type: 'thirstWarn' });
  if (!w.dry && w.level <= 0) {
    w.dry = true;
    w.ever = true;
    game.emit({ type: 'thirst' });
  } else if (w.dry && w.level > 0) {
    w.dry = false;
    game.emit({ type: 'watered' });
  }
}

export function inMud(game, x) {
  const m = game.feat?.mud;
  if (!m?.on) return false;
  for (const [a, b] of m.zones) if (x >= a && x <= b) return true;
  return false;
}

// ---------------------------------------------------------------- ridges, trenches, phases, coast

const ZERO_RIDGE = { h: 0, slope: 0, on: false };

export function ridgeAt(game, x) {
  const ridges = game.feat?.ridges;
  if (!ridges?.length) return ZERO_RIDGE;
  let best = ZERO_RIDGE;
  for (const r of ridges) {
    if (x >= r.a && x <= r.b) {
      if (r.h >= best.h) best = { h: r.h, slope: 0, on: true };
    } else if (x >= r.a - r.ramp && x < r.a) {
      const t = (x - (r.a - r.ramp)) / r.ramp;
      const h = r.h * t * t * (3 - 2 * t);
      if (h > best.h) best = { h, slope: 1, on: t >= 0.72 };
    } else if (x > r.b && x <= r.b + r.ramp) {
      const t = (r.b + r.ramp - x) / r.ramp;
      const h = r.h * t * t * (3 - 2 * t);
      if (h > best.h) best = { h, slope: -1, on: t >= 0.72 };
    }
  }
  return best;
}

export function featureRange(game, u) {
  if (game.feat?.ridges && u.def?.ranged && ridgeAt(game, u.x).on) return RIDGE.range;
  return 1;
}

// First intact trench owned by a rival (or neutral) that stands between x0 and x1.
export function trenchAhead(game, teamId, x0, x1) {
  const trenches = game.feat?.trenches;
  if (!trenches?.length) return null;
  const lo = Math.min(x0, x1);
  const hi = Math.max(x0, x1);
  let best = null;
  let bd = Infinity;
  for (const t of trenches) {
    if (!t.intact || t.team === teamId) continue;
    if (t.x + t.hw < lo || t.x - t.hw > hi) continue;
    const d = Math.abs(t.x - x0);
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}

// Does an intact hostile trench physically stop unit u moving from prevX to nextX?
export function blockingTrench(game, u, prevX, nextX) {
  const trenches = game.feat?.trenches;
  if (!trenches?.length || u.sheltered || u.withdrawing) return null;
  const pad = (u.def?.hw ?? 10) * 0.45;
  for (const t of trenches) {
    if (!t.intact || t.team === u.team) continue;
    const left = t.x - t.hw - pad;
    const right = t.x + t.hw + pad;
    if (prevX <= left + 4 && nextX > left) return { trench: t, stopX: left };
    if (prevX >= right - 4 && nextX < right) return { trench: t, stopX: right };
  }
  return null;
}

export function damageTrench(game, trench, amount, dtype, src, opt = {}) {
  if (!trench || !trench.intact || amount <= 0) return 0;
  let mult = 1;
  if (src?.type === 'sapper') mult = src.def?.siegeWall ?? 2.5;
  else if (dtype === 'crush') mult = 1.7;
  else if (dtype === 'fire' || dtype === 'magic') mult = 1.6;
  else if (dtype === 'pierce') mult = opt.heavy ? 1.5 : 0.25;
  const dmg = amount * mult;
  trench.hp -= dmg;
  trench.hitT = game.time;
  if (src && game.teams[src.team]) {
    game.teams[src.team].stats.damage += dmg;
    if (src.type === 'catapult' || src.type === 'ballista' || src.type === 'sapper') game.teams[src.team].stats.siegeDmg += dmg;
  }
  game.emit({ type: 'trenchHit', id: trench.id, x: trench.x, dmg, dtype, by: src?.team ?? null });
  if (trench.hp <= 0) {
    trench.hp = 0;
    trench.intact = false;
    if (src?.team && game.teams[src.team]) game.addResolve(src.team, 8);
    game.emit({ type: 'trenchBreached', id: trench.id, x: trench.x, team: trench.team, by: src?.team ?? null, label: trench.label });
  }
  return dmg;
}

function updatePhases(game, st, dt) {
  const ph = st.phases;
  if (ph.lullT > 0) ph.lullT = Math.max(0, ph.lullT - dt);
  if (ph.transT > 0) ph.transT = Math.max(0, ph.transT - dt);
  const next = ph.list[ph.idx + 1];
  if (!next || game.time < next.at) return;
  ph.idx++;
  ph.name = next.name ?? `Day ${ph.idx + 1}`;
  ph.sub = next.sub ?? '';
  ph.grade = next.grade ?? null;
  ph.stormOn = !!next.storm;
  ph.lullT = next.lull ?? 5;
  ph.transT = 3.5;
  if (next.weather !== undefined) game.weather = next.weather;
  if (next.dark != null && !st.def.night && !st.def.nightfall) {
    st.dark = next.dark;
    st.cosmetic = true;
  }
  const gold = next.gold ?? 110;
  if (gold > 0) {
    game.teams.player.gold += gold;
    game.teams.enemy.gold += Math.round(gold * (game.mode === 'skirmish' ? 1 : 0.75));
  }
  game.addResolve('player', 12);
  for (const u of game.units) {
    if (u.dead || u.sheltered || !u.def.combat) continue;
    u.shakenT = 0;
    u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.1);
  }
  game.emit({
    type: 'battlePhase',
    idx: ph.idx,
    total: ph.list.length,
    name: ph.name,
    sub: ph.sub,
    gold,
    weather: game.weather,
    storm: ph.stormOn,
  });
}

function updateCoast(game, c, dt) {
  if (c.silenced) return;
  let allPlayer = true;
  // A commander playing his full hand (Hard) wins back a tower left unguarded.
  const contested = !!game.ai.enemy?.cfg.tactics;
  for (const tw of c.towers) {
    if (tw.owner === 'player') {
      if (!contested) continue;
      const at = (team) => game.units.some((u) => u.team === team && !u.dead && !u.sheltered && !u.bound && u.def.combat && Math.abs(u.x - tw.x) <= 100);
      if (!at('enemy') || at('player')) tw.lost = Math.max(0, (tw.lost ?? 0) - dt);
      else if ((tw.lost = (tw.lost ?? 0) + dt) >= c.take * 1.5) {
        Object.assign(tw, { owner: 'enemy', t: 0, lost: 0 });
        game.emit({ type: 'coastTowerLost', id: tw.id, x: tw.x, name: tw.name });
        allPlayer = false;
      }
      continue;
    }
    allPlayer = false;
    let p = 0;
    let e = 0;
    for (const u of game.units) {
      if (u.dead || u.sheltered || u.bound || !u.def.combat) continue;
      const d = Math.abs(u.x - tw.x);
      if (u.team === 'player' && d <= 95) p++;
      else if (u.team === 'enemy' && d <= 110) e++;
    }
    if (p > 0 && e === 0) {
      tw.t = Math.min(c.take, tw.t + dt);
      if (tw.t >= c.take) {
        tw.owner = 'player';
        game.addResolve('player', 10);
        game.emit({ type: 'coastTower', id: tw.id, x: tw.x, name: tw.name });
      }
    } else if (e > 0 && tw.t > 0) {
      tw.t = Math.max(0, tw.t - dt * 0.6);
    }
  }
  if (!allPlayer && c.towers.every((tw) => tw.owner === 'player')) {
    c.silenced = true;
    c.warning = null;
    game.emit({ type: 'coastSilenced', x: c.towers[c.towers.length - 1]?.x ?? game.width * 0.5 });
    return;
  }
  if (!c.warning && game.time >= c.next) {
    const lo = game.width * 0.24;
    const hi = game.width * 0.80;
    const candidates = game.units.filter((u) => u.team === 'player' && !u.dead && !u.sheltered && u.def.combat && u.x >= lo && u.x <= hi);
    let tx = clamp(game.frontlineX('player'), lo + 60, hi - 60);
    if (candidates.length) {
      let best = candidates[0];
      let bestN = -1;
      for (const u of candidates) {
        let n = 0;
        for (const o of candidates) if (Math.abs(o.x - u.x) <= c.r) n++;
        if (n > bestN) { bestN = n; best = u; }
      }
      tx = clamp(best.x, lo, hi);
    }
    c.warning = { x: tx, at: game.time + c.warn, started: game.time, dur: c.warn, r: c.r };
    game.emit({ type: 'coastWarn', x: tx, r: c.r, in: c.warn });
  } else if (c.warning && game.time >= c.warning.at) {
    const w = c.warning;
    const spots = [w.x - 42, w.x, w.x + 42];
    for (const sx of spots) {
      game.addFirePatch(sx, 'enemy', 40, 4.4);
    }
    for (const u of game.units) {
      if (u.dead || u.sheltered || u.bound) continue;
      const d = Math.abs(u.x - w.x);
      if (d > w.r + u.def.hw * 0.5) continue;
      const fall = 1 - 0.35 * Math.min(1, d / w.r);
      const mult = u.team === 'player' ? 1 : 0.35;
      game.damage(u, c.dmg * fall * mult, 'fire', { x: w.x, team: 'enemy' }, { burn: 2.5, heavy: true, noFlank: true });
    }
    game.emit({ type: 'coastVolley', x: w.x, r: w.r });
    c.warning = null;
    c.next = game.time + c.every;
  }
}

// ---------------------------------------------------------------- effects on soldiers

const mounted = (u) => u.def.charge || u.def.mount || u.def.beast;
const engine = (u) => u.type === 'catapult' || u.type === 'ballista' || u.type === 'ram' || u.type === 'wagon';

export function featureSpeed(game, u, moveDir = null) {
  const st = game.feat;
  if (!st) return 1;
  let s = 1;
  if (u.chain) {
    const b = blockOf(game, u);
    s *= Math.min(1, CHAIN.pace / u.def.speed) * (b?.tired ? CHAIN.tiredPace : 1);
  }
  if (st.mud && inMud(game, u.x)) s *= mounted(u) ? MUD.horse : engine(u) ? MUD.engine : MUD.foot;
  if (st.water?.dry && u.team === 'player' && u.def.combat && !u.def.hero) s *= THIRST.slow;
  if (st.ridges) {
    const r = ridgeAt(game, u.x);
    const dir = moveDir ?? u.facing ?? 0;
    if (r.slope !== 0 && dir !== 0 && r.slope * dir > 0) s *= RIDGE.uphill;
  }
  if (st.trenches) {
    for (const t of st.trenches) {
      if (t.intact && t.team === u.team && Math.abs(u.x - t.x) < t.hw) {
        s *= 0.88;
        break;
      }
    }
  }
  return s;
}

export function featureDealt(game, u) {
  const st = game.feat;
  let m = u.rallyT > 0 ? RALLY.dmg : 1;
  if (u.encircledT > 0) m *= 0.8;
  if (!st) return m;
  if (u.chain && blockOf(game, u)?.tired) m *= CHAIN.tiredDmg;
  if (st.water?.dry && u.team === 'player' && u.def.combat && !u.def.hero) m *= THIRST.weak;
  if (st.ridges && u.def?.combat && ridgeAt(game, u.x).on) m *= RIDGE.dmg;
  return m;
}

export function featureTaken(game, target, dtype, src = null) {
  const st = game.feat;
  let m = 1;
  if (target.chain) {
    if (dtype === 'crush' || dtype === 'fire') m *= CHAIN.shock;
    if (blockOf(game, target)?.tired) m *= CHAIN.tiredTaken;
  }
  if (dtype === 'pierce' && st.mud && inMud(game, target.x)) m *= MUD.arrows;
  if (st.ridges && !src?.def?.ranged && (dtype === 'slash' || dtype === 'spear' || dtype === 'crush') && ridgeAt(game, target.x).on) {
    m *= RIDGE.meleeTaken;
  }
  return m;
}

// A soldier falls: the tallies some honours need.
export function noteDeath(game, u, src, killerTeam) {
  const st = game.feat;
  if (st.mud && inMud(game, u.x)) {
    if (killerTeam === 'player') st.mudKills = (st.mudKills ?? 0) + 1;
    if (u.team === 'player' && u.def.combat) st.mudLost = (st.mudLost ?? 0) + 1;
  }
  // Archers who shoot what the beacons show them.
  if (src?.type === 'archer' && src.team === 'player' && game.objective?.beacons?.some((b) => b.lit && Math.abs(u.x - b.x) <= LIGHT.beacon)) {
    st.lightKills = (st.lightKills ?? 0) + 1;
  }
}
