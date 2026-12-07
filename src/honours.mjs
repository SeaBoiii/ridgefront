// Mission honours: every campaign battle's second and third stars. Each is a task that fits
// its battle (hold until the relief arrives, bring down the elephants, let a champion win the
// duel) rather than the same "keep your walls up and be quick" everywhere. Plain data plus
// pure checks, so the rules can be tested in Node.

const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// How far along an honour is, for the battle report: { met, have, need }.
export function honourProgress(h, game) {
  const p = game.teams.player;
  const st = p.stats;
  const fort = p.fortress;
  const fortFrac = fort ? Math.max(0, fort.hp / fort.maxHp) : 0;
  const t = game.endTime || game.time;
  const enemyFort = game.teams.enemy.fortress;
  switch (h.kind) {
    case 'fort': return { met: fortFrac >= h.n, have: Math.round(fortFrac * 100), need: Math.round(h.n * 100), unit: '%' };
    case 'time': return { met: t <= h.n, have: time(t), need: time(h.n) };
    case 'minersLost': return { met: st.minersLost <= h.n, have: st.minersLost, need: h.n, at: 'most' };
    case 'soldiersLost': {
      const n = st.lost - st.minersLost - (st.escortsLost ?? 0);
      return { met: n <= h.n, have: n, need: h.n, at: 'most' };
    }
    case 'escortsLost': return { met: (st.escortsLost ?? 0) <= h.n, have: st.escortsLost ?? 0, need: h.n, at: 'most' };
    case 'objectiveTime': {
      const o = game.objective;
      return { met: !!o?.done && t <= h.n, have: time(t), need: time(h.n) };
    }
    case 'braced': return { met: st.braced >= h.n, have: st.braced, need: h.n };
    case 'elephants': return { met: st.elephants >= h.n, have: st.elephants, need: h.n };
    case 'ghuls': return { met: st.ghuls >= h.n, have: st.ghuls, need: h.n };
    case 'commanders': return { met: st.commanders >= h.n, have: st.commanders, need: h.n };
    case 'duels': return { met: st.duels >= h.n, have: st.duels, need: h.n };
    case 'chargeKills': return { met: st.chargeKills >= h.n, have: st.chargeKills, need: h.n };
    case 'fireKills': return { met: st.fireKills >= h.n, have: st.fireKills, need: h.n };
    case 'siege': {
      const share = enemyFort ? st.siegeDmg / enemyFort.maxHp : 0;
      return { met: share >= h.n, have: Math.round(share * 100), need: Math.round(h.n * 100), unit: '%' };
    }
    case 'relief': return { met: game.relief?.by === h.by, have: game.relief?.by ?? 'none', need: h.by };
    case 'ifrit': {
      const took = game.ifritAt != null && game.ifritDown != null ? game.ifritDown - game.ifritAt : Infinity;
      return { met: took <= h.n, have: Number.isFinite(took) ? time(took) : '—', need: time(h.n) };
    }
    // The later campaign battles (sim/features.mjs and the newer objectives).
    case 'noDouse': {
      const n = game.objective?.doused ?? 0;
      return { met: n <= (h.n ?? 0), have: n, need: h.n ?? 0, at: 'most' };
    }
    case 'lightKills': return { met: (game.feat?.lightKills ?? 0) >= h.n, have: game.feat?.lightKills ?? 0, need: h.n };
    case 'tiredBreaks': return { met: (game.objective?.tiredBreaks ?? 0) >= h.n, have: game.objective?.tiredBreaks ?? 0, need: h.n };
    case 'trapFull': {
      const s = game.objective?.strength;
      return { met: s != null && s >= 0.98, have: s == null ? '—' : `${Math.round(s * 100)}%`, need: '100%' };
    }
    case 'trapSwift': {
      const s = game.objective?.swift ?? 0;
      return { met: s >= h.n, have: Math.round(s * 100), need: Math.round(h.n * 100), unit: '%' };
    }
    case 'mudKills': return { met: (game.feat?.mudKills ?? 0) >= h.n, have: game.feat?.mudKills ?? 0, need: h.n };
    case 'mudLost': {
      const n = game.feat?.mudLost ?? 0;
      return { met: n <= h.n, have: n, need: h.n, at: 'most' };
    }
    case 'neverDry': return { met: !game.feat?.water?.ever, have: game.feat?.water?.ever ? 'ran dry' : 'never dry', need: 'never dry' };
    case 'combatTrained': {
      const n = st.combatTrained ?? 0;
      return { met: n <= h.n, have: n, need: h.n, at: 'most' };
    }
    case 'reliefPosts': {
      const n = game.objective?.relief?.taken ?? 0;
      return { met: (game.objective?.relief?.phase ?? 0) >= 2 && n < h.n, have: n, need: h.n - 1, at: 'most' };
    }
    default: return { met: false };
  }
}

export const honourMet = (h, game) => game.status === 'victory' && honourProgress(h, game).met;

// Stars for a won campaign battle: one for the victory and one for each honour, combined with
// the honours earned on earlier attempts (they need not all come in the same battle).
export function campaignStars(level, game, before = []) {
  const now = (level.honours ?? []).map((h) => honourMet(h, game));
  const merged = now.map((m, i) => m || !!before[i]);
  return { now, merged, stars: game.status === 'victory' ? 1 + merged.filter(Boolean).length : 0 };
}

// What the campaign briefing says about the relief, if a hero rides to the rescue.
export function reliefText(level, heroName) {
  const a = level.allies?.[0];
  if (!a) return '';
  const parts = [];
  if (a.t != null) parts.push(`${heroName} is expected by ${time(a.t)}`);
  if (a.playerHp != null) parts.push(`sooner if your walls fall below ${Math.round(a.playerHp * 100)}%`);
  if (a.enemyHp != null) parts.push(`or as soon as you break their walls to ${Math.round(a.enemyHp * 100)}%`);
  return `${parts.join(', ')}.`;
}
