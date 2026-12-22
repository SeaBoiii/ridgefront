// The road between the acts, and its end at Balkh. The painted war map moves from where the last
// act ended to where the next begins, a red line follows the march, and your captain tells what
// was won and where the road goes now, in Arabic with the English under it. It plays once as each
// act opens (the act card can play it again), and any key or the button moves on.
//
// The epilogue is the same scene at the end: the whole road drawn across the map, what it cost
// and what it won, the captain's last word, and where to go next.
import { ACTS, CAMPAIGN, levelNo } from './data.mjs';
import { TIMELINE, mapPoint, spreadPins } from './timeline.mjs';
import { SPEAKERS, interludeFor, EPILOGUE, speechWords, speechTiming } from './speeches.mjs';
import { VOICED } from './voice-manifest.mjs';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const $ = (id) => document.getElementById(id);
// The closing painting: the captain above Balkh, his column coming up the road behind him.
const EPILOGUE_ART = 'assets/art/ui/epilogue.webp';
const place = (id) => TIMELINE.find((e) => e.level === id);

// The view that shows a set of map points: a scale that fits them (never smaller than the scale
// that covers the screen), centred on them, kept inside the map.
function viewFor(points, box, map, fill = 0.62) {
  const cover = Math.max(box.w / map.w, box.h / map.h);
  if (!points.length) return { k: cover, x: (box.w - map.w * cover) / 2, y: (box.h - map.h * cover) / 2 };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const span = Math.max(((x1 - x0) * map.w) / (box.w * fill), ((y1 - y0) * map.h) / (box.h * fill), 1e-3);
  const k = Math.min(cover * 4, Math.max(cover, 1 / span));
  const cx = ((x0 + x1) / 2) * map.w * k;
  const cy = ((y0 + y1) / 2) * map.h * k;
  // Centre a little above the middle: the captain's words sit at the foot of the screen.
  const x = Math.min(0, Math.max(box.w - map.w * k, box.w / 2 - cx));
  const y = Math.min(0, Math.max(box.h - map.h * k, box.h * 0.44 - cy));
  return { k, x, y };
}

export function createRoad({ audio, settings, progress, onEnd }) {
  const R = {
    el: $('road'), map: $('road-map'), zoom: $('road-zoom'), route: $('road-route'), pins: $('road-pins'),
    kicker: $('road-kicker'), title: $('road-title'), blurb: $('road-blurb'), tally: $('road-tally'),
    native: $('road-native'), line: $('road-line'), portrait: $('road-portrait'), who: $('road-who'),
    actions: $('road-actions'), art: $('road-art'),
  };
  let cur = null;

  const mapSize = () => {
    const box = { w: R.map.clientWidth || innerWidth, h: R.map.clientHeight || innerHeight };
    // The map is 16:10; it is laid out to cover the screen and moved by transform.
    const w = Math.max(box.w, box.h * 1.6);
    return { box, map: { w, h: w / 1.6 } };
  };
  const setView = (points, fill, animate) => {
    const { box, map } = mapSize();
    R.zoom.style.width = `${map.w}px`;
    R.zoom.style.height = `${map.h}px`;
    const v = viewFor(points, box, map, fill);
    R.zoom.classList.toggle('moving', !!animate && !settings.reduceMotion);
    R.zoom.style.transform = `translate(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px) scale(${v.k.toFixed(4)})`;
    // Pins keep their size on screen (--k), and the route its width (--s, per map unit).
    R.zoom.style.setProperty('--k', v.k.toFixed(4));
    R.zoom.style.setProperty('--s', ((v.k * map.w) / 1000).toFixed(4));
  };

  const pin = (e, cls) => {
    const p = mapPoint(e);
    const b = document.createElement('span');
    b.className = `road-pin ${cls}${e.tale ? ' tale' : ''}`;
    b.style.left = `${p.x * 100}%`;
    b.style.top = `${p.y * 100}%`;
    if (!/\bpast\b/.test(cls)) b.textContent = levelNo(e.level);
    R.pins.append(b);
    return { ...p, el: b, level: e.level };
  };
  const path = (pts, cls, curve) => {
    const NS = 'http://www.w3.org/2000/svg';
    const el = document.createElementNS(NS, 'path');
    const P = (p) => `${(p.x * 1000).toFixed(1)} ${(p.y * 625).toFixed(1)}`;
    let d = `M${P(pts[0])}`;
    for (let i = 1; i < pts.length; i++) {
      if (curve) {
        // A gentle arc, as a march bends with the road.
        const a = pts[i - 1];
        const b = pts[i];
        const mx = (a.x + b.x) / 2 - (b.y - a.y) * 0.18;
        const my = (a.y + b.y) / 2 + (b.x - a.x) * 0.18 * 0.625;
        d += ` Q${P({ x: mx, y: my })} ${P(b)}`;
      } else d += ` L${P(pts[i])}`;
    }
    el.setAttribute('d', d);
    el.setAttribute('class', cls);
    R.route.append(el);
    return el;
  };
  const draw = (el, delay, dur) => {
    if (settings.reduceMotion) return;
    const len = el.getTotalLength?.() ?? 1000;
    el.style.strokeDasharray = `${len}`;
    el.style.strokeDashoffset = `${len}`;
    el.animate?.([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: dur, delay, easing: 'ease-in-out', fill: 'forwards' })
      .finished.then(() => {
        el.style.strokeDasharray = '';
        el.style.strokeDashoffset = '';
      }).catch(() => {});
  };

  // The captain's words, in time with his voice (or at a reading pace without one).
  const tell = (sp) => {
    const who = SPEAKERS[sp.who];
    R.who.textContent = who.name;
    R.portrait.style.backgroundImage = `url(assets/art/portraits/${who.portrait}.webp)`;
    R.native.textContent = sp.native;
    R.native.lang = who.lang;
    R.native.dir = 'rtl';
    const words = speechWords(sp.text);
    R.line.innerHTML = '';
    const spans = words.map((w) => {
      const s = document.createElement('span');
      if (w.stress) s.className = 'stress';
      s.textContent = w.w;
      R.line.append(s);
      return s;
    });
    const rec = VOICED[sp.id];
    const said = { spans, shown: 0, timing: rec ? { starts: rec.starts, dur: rec.dur } : speechTiming(words), t0: performance.now() / 1000 + 0.6, voice: null };
    if (rec && settings.speeches !== false) {
      audio.loadVoice(`assets/voice/${sp.id}.mp3`).then((buf) => {
        if (!cur || cur.said !== said) return;
        setTimeout(() => {
          if (!cur || cur.said !== said) return;
          said.voice = audio.playVoice(buf);
          if (said.voice) said.timing = { starts: rec.starts, dur: said.voice.dur + 0.3 };
          said.t0 = performance.now() / 1000;
        }, 500);
      });
    }
    return said;
  };
  const tick = () => {
    if (!cur) return;
    const s = cur.said;
    const t = s.voice ? s.voice.time() : performance.now() / 1000 - s.t0;
    while (s.shown < s.spans.length && t >= s.timing.starts[s.shown]) s.spans[s.shown++].classList.add('in');
    if (!cur.told && t >= s.timing.dur + 0.4) {
      cur.told = true;
      R.el.classList.add('told');
      R.actions.querySelector('.cta')?.focus({ preventScroll: true });
    }
    if (cur.art && !cur.artShown && t >= s.timing.dur * 0.35) {
      cur.artShown = true;
      R.el.classList.add('art-on');
    }
    cur.raf = requestAnimationFrame(tick);
  };

  const begin = (kind) => {
    R.route.innerHTML = '';
    R.pins.innerHTML = '';
    R.el.classList.remove('told', 'art-on', 'interlude', 'epilogue');
    R.el.classList.add(kind);
    R.el.hidden = false;
    audio.voiceDuck?.(true);
    audio.playMusic(kind === 'epilogue' ? 'epilogue' : 'road');
  };
  const button = (label, cls, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', () => {
      audio.ui?.('click');
      close(fn);
    });
    R.actions.append(b);
    return b;
  };
  function close(then) {
    if (!cur) return;
    const c = cur;
    cur = null;
    cancelAnimationFrame(c.raf);
    c.said.voice?.stop();
    removeEventListener('resize', c.onResize);
    audio.voiceDuck?.(false);
    R.el.hidden = true;
    onEnd?.();
    then?.();
  }

  // As an act opens: from the last battle of the act before to the first of this one.
  function interlude(act, then) {
    const sp = interludeFor(act);
    const a = ACTS[act];
    if (!sp || !a) return then?.();
    begin('interlude');
    R.kicker.textContent = `Act ${ROMAN[act]} of ${ROMAN[ACTS.length - 1]}`;
    R.title.textContent = a.name;
    R.blurb.textContent = a.blurb;
    R.tally.hidden = true;
    R.actions.innerHTML = '';
    button('March on', 'cta', then);
    const before = ACTS[act - 1]?.levels ?? [];
    // Every battle won so far, faintly; the act just ended in gold; the new act's battles ahead.
    for (const e of TIMELINE) if (progress.stars[e.level] > 0 && !before.includes(e.level) && !a.levels.includes(e.level)) pin(e, 'past');
    const fromPts = before.map(place).filter(Boolean).map((e) => pin(e, progress.stars[e.level] > 0 ? 'won' : 'past'));
    const toPts = a.levels.map(place).filter(Boolean).map((e, i) => pin(e, i === 0 ? 'next' : progress.stars[e.level] > 0 ? 'won' : 'ahead'));
    cur = { said: tell(sp), told: false, raf: 0 };
    // The view the road ends in: the new act's ground, and the place you set out from.
    const from = fromPts.find((p) => p.level === before.at(-1));
    const ahead = [...toPts, from].filter(Boolean);
    const { box, map } = mapSize();
    const eased = spreadPins([...fromPts, ...toPts], 27 / (map.w * viewFor(ahead, box, map, 0.62).k));
    [...fromPts, ...toPts].forEach((p, i) => {
      Object.assign(p, eased[i]);
      p.el.style.left = `${p.x * 100}%`;
      p.el.style.top = `${p.y * 100}%`;
    });
    setView(fromPts, 0.5, false);
    if (from && toPts[0]) draw(path([from, toPts[0]], 'march', true), 1300, 2600);
    // Then travel: the old act's ground slides away and the new one comes up.
    requestAnimationFrame(() => setTimeout(() => cur && setView(ahead, 0.62, true), 700));
    cur.onResize = () => setView(ahead, 0.62, false);
    addEventListener('resize', cur.onResize);
    cur.raf = requestAnimationFrame(tick);
  }

  // At the end of the campaign: the whole road, the tally, and the captain's last word.
  // `choices` is a list of [label, fn, primary].
  function epilogue({ ace, choices }) {
    begin('epilogue');
    R.kicker.textContent = "The road's end";
    R.title.textContent = 'Balkh, 652';
    R.blurb.textContent = 'From the wells of the Red Wadi to the edge of the world.';
    const won = CAMPAIGN.filter((l) => (progress.stars[l.id] ?? 0) > 0).length;
    const stars = CAMPAIGN.reduce((a, l) => a + (progress.stars[l.id] ?? 0), 0);
    const honours = Object.values(progress.honours ?? {}).reduce((a, h) => a + (h ?? []).filter(Boolean).length, 0);
    const beaten = progress.counters?.commanders ?? 0;
    const years = TIMELINE.filter((e) => e.year && progress.stars[e.level] > 0).map((e) => e.year);
    const rows = [
      ['Battles won', `${won} of ${CAMPAIGN.length}`],
      ['Stars', `${stars} of ${CAMPAIGN.length * 3}`],
      ['Honours', `${honours}`],
      ['Commanders beaten', `${beaten}`],
      ...(years.length ? [['Years on the road', `${Math.min(...years)} to ${Math.max(...years)}`]] : []),
    ];
    R.tally.innerHTML = '<dl></dl><p></p>';
    R.tally.querySelector('dl').innerHTML = rows.map(([k]) => `<div><dt>${k}</dt><dd></dd></div>`).join('');
    R.tally.querySelectorAll('dd').forEach((dd, i) => { dd.textContent = rows[i][1]; });
    R.tally.querySelector('p').textContent = ace ?? '';
    R.tally.hidden = false;
    R.actions.innerHTML = '';
    for (const [label, fn, primary] of choices) button(label, primary ? 'cta' : 'ghost', fn);
    // Every battle won, a dot on the road; Balkh, where it ends, marked.
    const done = TIMELINE.filter((e) => progress.stars[e.level] > 0);
    const last = CAMPAIGN.at(-1).id;
    const all = done.map((e) => pin(e, e.level === last ? 'next' : 'past'));
    // The road as you marched it: battle after battle in campaign order, act into act.
    const pts = CAMPAIGN.map((l) => place(l.id)).filter((e) => e && progress.stars[e.level] > 0).map(mapPoint).filter((p) => !p.off);
    cur = { said: tell(EPILOGUE), told: false, raf: 0, art: false };
    const whole = () => setView(all.filter((p) => !p.off), 0.86, false);
    whole();
    if (pts.length > 1) draw(path(pts, 'march whole', false), 600, 7000);
    // The closing painting, when it is there, comes up over the map as the captain speaks.
    if (EPILOGUE_ART) {
      const img = new Image();
      img.onload = () => {
        if (!cur) return;
        R.art.style.backgroundImage = `url(${EPILOGUE_ART})`;
        cur.art = true;
      };
      img.src = EPILOGUE_ART;
    }
    cur.onResize = whole;
    addEventListener('resize', cur.onResize);
    cur.raf = requestAnimationFrame(tick);
  }

  function onKey(e) {
    if (!cur) return false;
    if (e.code === 'Escape' || ((e.code === 'Enter' || e.code === 'Space') && !e.target.closest?.('#road button'))) {
      e.preventDefault();
      R.actions.querySelector('.cta')?.click();
    }
    return true;
  }

  return { interlude, epilogue, onKey, isOpen: () => !!cur };
}
