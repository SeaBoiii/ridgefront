// Mission objectives beyond breaking the enemy stronghold (design research §3.2): hold a
// position, escort groups or battering rams along the lane, free captives and bring them home,
// hold out until a time, protect wagons until they can leave, or lure the enemy out with a
// feigned retreat and then break them.
//
// A level carries `objective: { kind, ... }`. Positions are fractions of the field's width,
// measured from your own side. Losing your citadel always loses the battle, and breaking theirs
// always wins it; the objective is another way to win (and, for the escorts, to lose).

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const at = (game, f) => game.width * f;
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

export const OBJECTIVE_KINDS = ['destroy', 'hold', 'escort', 'rescue', 'survive', 'protect', 'lure'];
export const OBJECTIVE_NAME = { destroy: 'Destroy', hold: 'Hold', escort: 'Escort', rescue: 'Rescue', survive: 'Survive', protect: 'Protect', lure: 'Lure' };

export function setupObjective(game) {
  const o = game.level?.objective;
  if (!o || o.kind === 'destroy') return null;
  const st = { kind: o.kind, def: o, progress: 0, need: 0, done: false, failed: false, phase: 0, total: 0, spawned: 0, arrived: 0, lost: 0, crossed: new Set(), kills0: 0 };
  const ef = game.teams.enemy.fortress;
  switch (o.kind) {
    case 'hold':
      st.need = o.seconds;
      st.zone = [at(game, o.zone[0]), at(game, o.zone[1])];
      st.control = 'none';
      break;
    case 'escort':
      st.need = o.need;
      st.total = o.groups;
      st.next = o.start ?? 6;
      st.fromX = o.from === 'field' ? at(game, o.fromAt) : game.door('player') + 10;
      st.toX = o.to === 'enemy' && ef ? game.frontX(ef) - 8 : game.door('player');
      break;
    case 'rescue': {
      st.need = o.need;
      st.total = o.captives;
      const x = at(game, o.at);
      st.x = x;
      for (let i = 0; i < o.captives; i++) {
        const u = game.spawn('player', 'captive', x - 12 + i * 12);
        u.bound = true;
        u.goal = game.door('player');
      }
      for (const [i, t] of (o.guards ?? []).entries()) {
        const g = game.spawn('enemy', t, x + 24 + i * 14);
        g.order = { kind: 'guard', x: x + 30 + (i % 3) * 16 };
        g.scripted = true;
      }
      break;
    }
    case 'survive':
      st.need = o.until;
      break;
    case 'protect': {
      st.need = o.need;
      st.total = o.wagons;
      const x = at(game, o.at);
      for (let i = 0; i < o.wagons; i++) {
        const u = game.spawn('player', 'wagon', x + i * 64, { z: 0.2 + (i % 3) * 0.3 });
        u.parked = true;
        u.goal = game.door('player');
      }
      break;
    }
    case 'lure':
      st.need = o.lure;
      st.line = at(game, o.line);
      st.killNeed = o.kills;
      break;
    default:
      return null;
  }
  return st;
}

const fighters = (game, team, x0, x1) => game.units.filter((u) => u.team === team && !u.dead && u.def.combat && !u.withdrawing && u.x >= x0 && u.x <= x1).length;

// Advance the objective; returns 'victory', 'defeat' or null.
export function updateObjective(game, dt) {
  const st = game.objective;
  if (!st || st.done || st.failed) return null;
  const o = st.def;
  switch (st.kind) {
    case 'hold': {
      const mine = fighters(game, 'player', st.zone[0], st.zone[1]);
      const theirs = fighters(game, 'enemy', st.zone[0], st.zone[1]);
      st.control = mine > theirs ? 'player' : theirs > mine ? 'enemy' : mine ? 'contested' : 'none';
      if (st.control === 'player') st.progress += dt;
      if (st.progress >= st.need) st.done = true;
      break;
    }
    case 'escort': {
      if (st.spawned < st.total && game.time >= st.next) {
        const type = o.unit ?? 'column';
        const u = game.spawn('player', type, st.fromX, { z: 0.25 + (st.spawned % 3) * 0.25 });
        u.goal = st.toX;
        st.spawned++;
        st.next = game.time + (o.every ?? 18);
        game.emit({ type: 'escortSpawn', utype: type, x: u.x, n: st.spawned, of: st.total });
      }
      if (o.to === 'enemy' && st.arrived >= st.need && st.breachAt == null) st.breachAt = game.time + 3;
      if (st.breachAt != null && game.time >= st.breachAt) st.done = true;
      else if (o.to !== 'enemy' && st.arrived >= st.need && st.spawned >= st.total && !game.units.some((u) => !u.dead && u.goal != null && u.type === (o.unit ?? 'column'))) st.done = true;
      else if (o.to !== 'enemy' && st.arrived >= st.need && st.arrived + st.lost >= st.total) st.done = true;
      if (st.total - st.lost < st.need) st.failed = true;
      break;
    }
    case 'rescue': {
      if (st.phase === 0) {
        const captives = game.units.filter((u) => u.type === 'captive' && !u.dead);
        const guards = game.units.filter((u) => u.team === 'enemy' && !u.dead && u.order?.kind === 'guard' && Math.abs(u.x - st.x) < 160);
        const near = game.units.some((u) => u.team === 'player' && !u.dead && u.def.combat && Math.abs(u.x - st.x) < 90);
        // Free them only once the ground around the camp is clear, so they are not cut down at once.
        const foes = game.units.some((u) => u.team === 'enemy' && !u.dead && u.def.combat && !u.withdrawing && Math.abs(u.x - st.x) < 130);
        if (near && guards.length === 0 && !foes) {
          st.phase = 1;
          for (const c of captives) c.bound = false;
          // The guards' line is broken: the rest of the camp scatters back to their walls.
          for (const u of game.units) if (u.team === 'enemy' && u.order?.kind === 'guard') u.order = null;
          game.emit({ type: 'freed', x: st.x, n: captives.length });
        }
      }
      // Done once enough are home and every other captive is home or fallen, so the last group's
      // walk counts (the "bring them all home" honour used to be judged with one still outside).
      if (st.phase === 1 && st.arrived >= st.need && st.arrived + st.lost >= st.total) st.done = true;
      if (st.total - st.lost < st.need) st.failed = true;
      break;
    }
    case 'survive':
      st.progress = game.time;
      if (game.time >= st.need) st.done = true;
      break;
    case 'protect': {
      if (st.phase === 0 && game.time >= o.until) {
        st.phase = 1;
        for (const u of game.units) if (u.type === 'wagon' && !u.dead) u.parked = false;
        game.emit({ type: 'wagonsRoll', x: at(game, o.at) });
      }
      if (st.phase === 1 && st.arrived >= st.need && st.arrived + st.lost >= st.total) st.done = true;
      if (st.total - st.lost < st.need) st.failed = true;
      break;
    }
    case 'lure': {
      if (st.phase === 0 && !st.provoked) {
        // First show yourself before their works; then fall back and they come out after you.
        const ef = game.teams.enemy.fortress;
        const works = ef ? game.frontX(ef) - (o.provokeAt ?? 700) : game.width * 0.75;
        if (game.units.some((u) => u.team === 'player' && !u.dead && u.def.combat && !u.def.hero && u.x > works)) {
          st.provoked = true;
          game.emit({ type: 'provoked', x: works });
        }
      }
      if (st.phase === 0) {
        for (const u of game.units) {
          if (u.team === 'enemy' && !u.dead && u.def.combat && u.x < st.line) st.crossed.add(u.id);
        }
        st.progress = st.crossed.size;
        if (st.crossed.size >= st.need) {
          st.phase = 1;
          st.kills0 = game.teams.player.stats.kills;
          if (o.handover) {
            // The commander who began the battle leaves it (Nu'man fell at Nahavand); another
            // takes up the command with the ambush.
            for (const u of game.units) {
              if (u.team === 'player' && u.type === o.handover.from && !u.dead) {
                u.withdrawing = true;
                u.atk = null;
                u.target = null;
              }
            }
            game.emit({ type: 'handover', from: o.handover.from, msg: o.handover.msg, sub: o.handover.sub });
          }
          if (o.ambush) game.reinforce({ ...o.ambush, spawnAt: st.line - 260 });
          game.teams.enemy.fearT = Math.max(game.teams.enemy.fearT ?? 0, 6);
          game.emit({ type: 'ambush', x: st.line, msg: o.ambushMsg ?? 'The retreat was a trap! Turn and strike!' });
        }
      } else {
        st.progress = game.teams.player.stats.kills - st.kills0;
        if (st.progress >= st.killNeed) st.done = true;
      }
      break;
    }
    default:
      break;
  }
  if (st.done) return 'victory';
  if (st.failed) return 'defeat';
  return null;
}

// An escort or captive moving along the lane, a parked wagon, or a ram battering the gate.
export function stepObjectiveUnit(game, u, dt) {
  u.atk = null;
  if (u.bound || u.parked || u.goal == null) {
    u.moving = 0;
    u.state = u.bound ? 'bound' : 'idle';
    return;
  }
  const st = game.objective;
  const toEnemy = u.type === 'ram';
  if (u.batterT != null) {
    // At the wall: swing the ram.
    u.moving = 0;
    u.state = 'batter';
    u.batterT += dt;
    const fort = game.teams.enemy.fortress;
    if (fort?.alive && u.batterT % 1.6 < dt) game.damage(fort, u.def.batter ?? 60, 'crush', u, { y: 40 });
    return;
  }
  u.state = 'walk';
  u.facing = Math.sign(u.goal - u.x) || u.facing;
  const done = game.moveToward(u, u.goal, dt) || Math.abs(u.x - u.goal) < 6;
  if (!done) return;
  if (toEnemy) {
    u.batterT = 0;
    if (st) st.arrived++;
    game.emit({ type: 'ramArrive', x: u.x, n: st?.arrived ?? 1 });
    return;
  }
  // Home: they pass through the gate and leave the field.
  if (st) st.arrived++;
  u.dead = true;
  u.arrived = true;
  game.emit({ type: 'arrive', id: u.id, utype: u.type, x: u.x, n: st?.arrived ?? 1 });
}

// For the HUD: one line of text and how far along it is.
export function objectiveStatus(game) {
  const st = game.objective;
  if (!st) return null;
  const o = st.def;
  const label = o.label;
  switch (st.kind) {
    case 'hold':
      return { text: `${label}: ${Math.floor(st.progress)} of ${st.need} s held in all`, frac: st.progress / st.need, state: st.control };
    case 'escort':
      return { text: `${label}: ${st.arrived} of ${st.need}${o.to === 'enemy' ? ' at the walls' : ' safe'} · ${st.lost} lost${st.spawned < st.total ? ` · ${st.total - st.spawned} to come` : ''}`, frac: st.arrived / st.need, state: st.total - st.lost - st.need <= 0 ? 'danger' : 'player' };
    case 'rescue':
      return st.phase === 0
        ? { text: `${label}: clear the camp and reach the captives`, frac: 0, state: 'none' }
        : { text: `Bring them home: ${st.arrived} of ${st.need} safe · ${st.lost} lost`, frac: st.arrived / st.need, state: 'player' };
    case 'survive':
      return { text: `${label}: ${time(st.need - game.time)} to hold`, frac: clamp(game.time / st.need, 0, 1), state: 'player' };
    case 'protect': {
      const alive = game.units.filter((u) => u.type === 'wagon' && !u.dead).length + st.arrived;
      return st.phase === 0
        ? { text: `${label}: ${alive} of ${st.total} wagons safe · they leave in ${time(o.until - game.time)}`, frac: clamp(game.time / o.until, 0, 1), state: alive - 1 < st.need ? 'danger' : 'player' }
        : { text: `Wagons home: ${st.arrived} of ${st.need}`, frac: st.arrived / st.need, state: 'player' };
    }
    case 'lure':
      if (st.phase === 0 && !st.provoked) return { text: `${label}: advance on their works to provoke them`, frac: 0, state: 'none' };
      return st.phase === 0
        ? { text: `Fall back! ${st.crossed.size} of ${st.need} drawn past the line`, frac: st.crossed.size / st.need, state: 'danger' }
        : { text: `Break their army: ${st.progress} of ${st.killNeed}`, frac: clamp(st.progress / st.killNeed, 0, 1), state: 'player' };
    default:
      return null;
  }
}

// One line for briefings and the campaign screen.
export function objectiveSummary(level) {
  const o = level.objective;
  if (!o || o.kind === 'destroy') return null;
  return o.summary ?? o.label;
}
