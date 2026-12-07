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

export const OBJECTIVE_KINDS = ['destroy', 'hold', 'escort', 'rescue', 'survive', 'protect', 'lure', 'beacons', 'chains', 'trap', 'wells', 'resolve'];
export const OBJECTIVE_NAME = {
  destroy: 'Destroy', hold: 'Hold', escort: 'Escort', rescue: 'Rescue', survive: 'Survive', protect: 'Protect', lure: 'Lure',
  beacons: 'Beacons', chains: 'Chains', trap: 'Ambush', wells: 'Wells', resolve: 'Siege',
};

// Fighters of one side within r of x, not counting those leaving the field.
const near = (game, team, x, r) => game.units.filter((u) => u.team === team && !u.dead && u.def.combat && !u.withdrawing && Math.abs(u.x - x) <= r).length;

// Send a scripted group to contest a point: the lit beacon or held well closest to their side.
function contest(points, isMine) {
  return (game, group) => {
    const mine = points.filter(isMine);
    const p = (mine.length ? mine : points).reduce((a, b) => (b.x > a.x ? b : a));
    for (const u of group) u.order = { kind: 'guard', x: p.x + 14 };
  };
}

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
    case 'beacons':
      // Night in the wadi: light every beacon along the road and the dark has nowhere to hide.
      st.need = o.at.length;
      st.beacons = o.at.map((f, n) => ({ x: at(game, f), lit: false, t: 0, d: 0, n, flareT: 0 }));
      st.doused = 0;
      st.douse = contest(st.beacons, (b) => b.lit);
      break;
    case 'chains':
      st.need = o.need;
      break;
    case 'trap':
      // Walaja: the columns circling round grow stronger the longer you wait to spring them.
      // The battle is won by breaking the enemy's field army (the soldiers it brought to the
      // field, not the ones it trains later).
      st.need = o.breakAt ?? 0.8;
      st.charge = 0;
      st.tagged = 0;
      for (const u of game.units) {
        if (u.team === 'enemy' && u.def.combat) {
          u.field = true;
          st.tagged++;
        }
      }
      st.spring = (g) => springTrap(g, st);
      break;
    case 'wells':
      // The Samawa: the wells are taken one after another along the road.
      st.need = o.hold;
      st.next = 0;
      st.extra = 0;
      st.reinforceAt = o.reinforce?.every ?? 40;
      st.wells = o.at.map((f, n) => ({ x: at(game, f), owner: 'enemy', t: 0, n }));
      st.douse = contest(st.wells, (w) => w.owner === 'player');
      for (const [n, guards] of (o.guards ?? []).entries()) guardPoint(game, st.wells[n].x, guards);
      break;
    case 'resolve':
      // A siege with no storming: hold the posts on the roads round the city until it yields.
      st.need = 100;
      st.resolve = o.start ?? 100;
      st.posts = o.posts.map((f, n) => ({ x: at(game, f), owner: 'none', t: 0, n, name: o.names?.[n] ?? `Post ${n + 1}` }));
      st.douse = contest(st.posts, (p) => p.owner === 'player');
      st.beaten = new Set();
      st.losses = [];
      st.relief = { phase: 0, at: 0, ids: [], taken: 0 };
      st.onDeath = (g, u) => {
        if (st.done) return;
        if (u.team === 'player' && u.def.combat && !u.def.objective) {
          // Each of your fallen gives the city hope, but only so much in a minute.
          st.losses = st.losses.filter((t) => g.time - t < 60);
          if (st.losses.length < (o.lossCap ?? 20)) {
            st.losses.push(g.time);
            st.resolve = Math.min(100, st.resolve + (o.loss ?? 0.5));
          }
        }
        if (u.team === 'enemy' && u.sally && !st.beaten.has(u.sally) && !g.units.some((x) => !x.dead && x.sally === u.sally && !x.withdrawing)) {
          st.beaten.add(u.sally);
          st.resolve -= o.sally ?? 8;
          g.emit({ type: 'sallyBeaten', x: u.x, resolve: Math.max(0, st.resolve) });
        }
      };
      break;
    default:
      return null;
  }
  return st;
}

function guardPoint(game, x, types) {
  return types.map((t, i) => {
    const g = game.spawn('enemy', t, x + 20 + i * 16);
    g.order = { kind: 'guard', x: x + 24 + (i % 3) * 14 };
    g.scripted = true;
    return g;
  });
}

// How many riders are in place, for the button and for springing.
export const trapRiders = (st) => Math.round((st.def.min ?? 4) + ((st.def.max ?? 12) - (st.def.min ?? 4)) * st.charge);

function springTrap(game, st) {
  const o = st.def;
  const strength = st.charge;
  const n = trapRiders(st);
  const foes = game.units.filter((u) => u.team === 'enemy' && !u.dead && u.def.combat && !u.withdrawing);
  const ef = game.teams.enemy.fortress;
  // Behind their army, but out of reach of their tower.
  const wall = ef?.alive ? game.frontX(ef) - 640 : game.width - 320;
  const field = foes.filter((u) => u.x < wall);
  const rear = field.length ? Math.max(...field.map((u) => u.x)) : game.width * 0.55;
  const x = Math.max(game.width * 0.4, Math.min(rear + 180, wall));
  const types = [...(strength >= 0.98 && o.hero ? [o.hero] : []), ...Array.from({ length: n }, (_, i) => o.columns[i % o.columns.length])];
  let heroId = null;
  types.forEach((type, i) => {
    // Two columns, one round each flank, meeting behind their line.
    const u = game.spawn('player', type, x + (i >> 1) * 22, { z: i % 2 ? 0.92 - (i % 6) * 0.03 : 0.08 + (i % 6) * 0.03 });
    u.ally = true;
    u.chargeT = 0.8;
    u.facing = -1;
    u.order = { kind: 'sweep' };
    if (type === o.hero) heroId = u.id;
  });
  // Caught between two armies: the enemy line wavers for a moment.
  for (const u of foes) {
    if (u.x < x) u.encircledT = 4;
  }
  st.phase = 1;
  st.strength = strength;
  st.springAt = game.time;
  st.aliveAtSpring = foes.filter((u) => u.field).length;
  st.fallenAtSpring = st.tagged - st.aliveAtSpring;
  game.emit({ type: 'trapSprung', x, strength, n: types.length, hero: heroId ? o.hero : null, id: heroId });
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
    case 'beacons': {
      const r = o.radius ?? 65;
      for (const b of st.beacons) {
        if (b.flareT > 0) b.flareT -= dt;
        const mine = near(game, 'player', b.x, r);
        const close = near(game, 'player', b.x, 130);
        const theirs = near(game, 'enemy', b.x, 130);
        // The first of your soldiers to come near beacon 2 or 4 sees what waits beyond it.
        const hidden = o.reveal?.[b.n];
        if (hidden && !b.revealed && near(game, 'player', b.x, 260)) {
          b.revealed = true;
          b.flareT = 4;
          hidden.forEach((t, i) => {
            const u = game.spawn('enemy', t, b.x + 210 + i * 18);
            u.scripted = true;
            u.revealT = 6;
          });
          game.emit({ type: 'revealed', x: b.x + 210, n: hidden.length, beacon: b.n });
        }
        if (!b.lit) {
          b.t = mine && !theirs ? b.t + dt : Math.max(0, b.t - dt * 0.5);
          if (b.t >= (o.light ?? 3)) {
            b.lit = true;
            b.t = 0;
            b.d = 0;
            game.emit({ type: 'beaconLit', x: b.x, n: b.n, lit: st.beacons.filter((x) => x.lit).length, of: st.need });
          }
        } else {
          // A raider at an unguarded beacon puts it out, unless he is struck while he does.
          const dousers = game.units.filter((u) => u.team === 'enemy' && !u.dead && u.def.combat && Math.abs(u.x - b.x) <= r);
          const hurt = dousers.some((u) => game.time - u.lastHit < 0.6);
          b.d = dousers.length && !close && !hurt ? b.d + dt : 0;
          if (b.d > 0 && !b.warned) {
            b.warned = true;
            game.emit({ type: 'beaconThreat', x: b.x, n: b.n });
          }
          if (b.d === 0) b.warned = false;
          if (b.d >= (o.douse ?? 6)) {
            b.lit = false;
            b.d = 0;
            st.doused++;
            game.emit({ type: 'beaconDoused', x: b.x, n: b.n });
          }
        }
      }
      st.progress = st.beacons.filter((b) => b.lit).length;
      if (st.progress >= st.need) st.done = true;
      break;
    }
    case 'chains': {
      const blocks = game.feat?.blocks ?? [];
      st.progress = blocks.filter((b) => b.broken).length;
      st.tiredBreaks = blocks.filter((b) => b.broken && b.brokeTired).length;
      if (st.progress >= st.need) st.done = true;
      break;
    }
    case 'trap': {
      // Soldiers the enemy brings to the field by script are its field army too.
      for (const u of game.units) {
        if (u.field && !u.fieldCounted) {
          u.fieldCounted = true;
          if (u.born > 0) st.tagged++;
        }
      }
      const alive = game.units.filter((u) => u.field && !u.dead && !u.withdrawing && !(u.panicT > 0)).length;
      st.broken = st.tagged ? (st.tagged - alive) / st.tagged : 0;
      if (st.phase === 0) {
        const was = st.charge;
        const from = o.minAt ?? 30;
        st.charge = clamp((game.time - from) / (o.ready - from), 0, 1);
        if (was <= 0 && game.time >= from) game.emit({ type: 'trapArmed' });
        if (was < 1 && st.charge >= 1) game.emit({ type: 'trapReady' });
      } else {
        // Every wave the enemy has planned must have come, and most of its field army be gone.
        const waves = game.level?.enemy.script ?? [];
        const allIn = waves.every((s, i) => !s.field || game.scriptDone.has(i));
        st.progress = st.broken;
        const doneNow = allIn && st.broken >= st.need;
        if (st.swift == null && (game.time - st.springAt >= (o.swiftIn ?? 25) || doneNow)) {
          st.swift = st.aliveAtSpring ? (st.tagged - alive - st.fallenAtSpring) / st.aliveAtSpring : 0;
        }
        if (doneNow) st.done = true;
      }
      break;
    }
    case 'wells': {
      const r = o.radius ?? 90;
      const w = st.wells[st.next];
      if (w) {
        const mine = near(game, 'player', w.x, r);
        const theirs = near(game, 'enemy', w.x, r);
        w.contested = mine > 0 && theirs > 0;
        w.t = mine && !theirs ? w.t + dt : Math.max(0, w.t - dt);
        if (w.t >= (o.take ?? 4)) {
          w.owner = 'player';
          w.t = 0;
          st.next++;
          st.reinforceAt = game.time + (o.reinforce?.every ?? 40);
          game.emit({ type: 'wellTaken', x: w.x, n: w.n, held: st.next, of: st.wells.length });
          // The last well taken: the outlaws come back for it.
          if (st.next === st.wells.length && o.counter) {
            const group = guardPoint(game, w.x + 320, o.counter.spawn);
            for (const u of group) u.order = { kind: 'guard', x: w.x + 10 };
            game.emit({ type: 'script', msg: o.counter.msg });
          }
        }
        // The outlaws send men to the next well while you dawdle.
        if (o.reinforce && game.time >= st.reinforceAt && st.extra < (o.reinforce.cap ?? 6)) {
          st.reinforceAt = game.time + (o.reinforce.every ?? 40);
          st.extra += o.reinforce.spawn.length;
          guardPoint(game, w.x + 60, o.reinforce.spawn);
          game.emit({ type: 'wellReinforced', x: w.x, n: w.n });
        }
      } else {
        // Every well is yours: hold the last against their counter-attack.
        const last = st.wells[st.wells.length - 1];
        const mine = near(game, 'player', last.x, r + 40);
        const theirs = near(game, 'enemy', last.x, r + 40);
        last.contested = theirs > 0;
        st.progress = mine && !theirs ? st.progress + dt : mine ? st.progress : Math.max(0, st.progress - dt * 0.5);
        if (st.progress >= st.need) st.done = true;
      }
      break;
    }
    case 'resolve': {
      const r = o.radius ?? 90;
      let held = 0;
      for (const p of st.posts) {
        const mine = near(game, 'player', p.x, r);
        const theirs = near(game, 'enemy', p.x, r);
        p.contested = mine > 0 && theirs > 0;
        if (p.owner !== 'player') {
          p.t = mine && !theirs ? p.t + dt : Math.max(0, p.t - dt);
          if (p.t >= (o.take ?? 4)) {
            p.owner = 'player';
            p.t = 0;
            game.emit({ type: 'postTaken', x: p.x, n: p.n, name: p.name });
          }
        } else {
          p.t = theirs && !mine ? p.t + dt : Math.max(0, p.t - dt);
          if (p.t >= (o.lose ?? 6)) {
            p.owner = 'enemy';
            p.t = 0;
            if (st.relief.phase === 1) st.relief.taken++;
            game.emit({ type: 'postLost', x: p.x, n: p.n, name: p.name });
          }
        }
        if (p.owner === 'player') held++;
      }
      st.held = held;
      const drain = (o.drain ?? [0, 0.12, 0.3, 0.55])[held] ?? 0;
      st.rate = drain;
      st.resolve -= drain * dt;
      // A Roman column marches to relieve the city when its resolve is half gone.
      const rl = st.relief;
      if (o.relief) {
        if (rl.phase === 0 && st.resolve <= (o.relief.when ?? 50)) {
          rl.phase = 0.5;
          rl.at = game.time + (o.relief.in ?? 30);
          game.emit({ type: 'reliefWarn', x: at(game, o.relief.x), in: o.relief.in ?? 30 });
        }
        if (rl.phase === 0.5 && game.time >= rl.at) {
          rl.phase = 1;
          const x = at(game, o.relief.x);
          const posts = st.posts.filter((p) => p.owner === 'player');
          const goal = (posts[0] ?? st.posts[0]).x;
          rl.ids = o.relief.spawn.map((t, i) => {
            const u = game.spawn('enemy', t, x - (i % 6) * 20 - Math.floor(i / 6) * 12);
            u.scripted = true;
            u.order = { kind: 'guard', x: goal };
            return u.id;
          });
          game.emit({ type: 'reliefArrives', x, n: rl.ids.length });
        }
        if (rl.phase === 1 && !rl.ids.some((id) => { const u = game.unitMap.get(id); return u && !u.dead && !u.withdrawing; })) {
          rl.phase = 2;
          st.resolve -= o.relief.beaten ?? 20;
          game.emit({ type: 'reliefBeaten', resolve: Math.max(0, st.resolve) });
        }
        // The city will not yield while help is on the road.
        if (rl.phase > 0 && rl.phase < 2) st.resolve = Math.max(st.resolve, o.relief.floor ?? 20);
      }
      st.resolve = Math.min(100, st.resolve);
      st.progress = clamp(100 - st.resolve, 0, 100);
      if (st.resolve <= 0) {
        st.done = true;
        game.emit({ type: 'surrender', x: game.teams.enemy.fortress?.x ?? game.width });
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
    case 'beacons': {
      const lit = st.beacons.filter((b) => b.lit).length;
      const danger = st.beacons.some((b) => b.lit && b.d > 0);
      return { text: `${label}: ${lit} of ${st.need} burning${danger ? ' · one is being put out!' : st.doused ? ` · ${st.doused} put out` : ''}`, frac: lit / st.need, state: danger ? 'danger' : lit ? 'player' : 'none' };
    }
    case 'chains': {
      const blocks = game.feat?.blocks ?? [];
      const tired = blocks.filter((b) => !b.broken && b.tired).length;
      return { text: `${label}: ${st.progress ?? 0} of ${st.need} blocks broken${tired ? ` · ${tired} exhausted: strike now!` : ''}`, frac: (st.progress ?? 0) / st.need, state: tired ? 'player' : 'none' };
    }
    case 'trap':
      if (st.phase === 0) {
        const armed = game.time >= (o.minAt ?? 30);
        return { text: armed ? `${label}: ${trapRiders(st)} of ${o.max ?? 12} riders in place · spring it when you choose` : `${label}: the columns are riding round · ready at ${time(o.minAt ?? 30)}`, frac: st.charge, state: st.charge >= 1 ? 'player' : armed ? 'contested' : 'none' };
      }
      return { text: `Break their army: ${Math.round((st.broken ?? 0) * 100)}% of ${Math.round(st.need * 100)}% needed`, frac: clamp((st.broken ?? 0) / st.need, 0, 1), state: 'player' };
    case 'wells': {
      if (st.next < st.wells.length) return { text: `${label}: ${st.next} of ${st.wells.length} wells taken · take the next one`, frac: st.next / st.wells.length * 0.7, state: st.wells[st.next].t > 0 ? 'player' : 'none' };
      return { text: `Hold the last well: ${Math.ceil(st.need - st.progress)} s`, frac: 0.7 + 0.3 * st.progress / st.need, state: st.wells[st.wells.length - 1].contested ? 'danger' : 'player' };
    }
    case 'resolve': {
      const relief = st.relief.phase === 0.5 ? ` · relief in ${Math.ceil(st.relief.at - game.time)} s!` : st.relief.phase === 1 ? ' · turn back the relief!' : '';
      return { text: `${label}: resolve ${Math.max(0, Math.ceil(st.resolve))} · ${st.held ?? 0} of ${st.posts.length} posts held (−${(st.rate ?? 0).toFixed(2)}/s)${relief}`, frac: clamp(st.progress / 100, 0, 1), state: st.relief.phase === 1 || st.relief.phase === 0.5 ? 'danger' : (st.held ?? 0) > 0 ? 'player' : 'none' };
    }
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
