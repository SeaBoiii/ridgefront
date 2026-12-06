// Ridgefront: menus, HUD, input and the frame loop. The simulation lives in sim/,
// drawing in render/, and sound in audio.mjs; this file wires them together.
import { UNITS, TRAINABLE, RESEARCH, MAPS, DIFFICULTIES, CAMPAIGN, TIPS, FACTIONS, HERO_TYPES, COMMANDER_TYPES, MUSTER_POOL, MUSTER_SLOTS, DRILLS, DAMAGE, BRACE, unitName } from './data.mjs';
import { campaignStars, honourProgress, reliefText } from './honours.mjs';
import { PALETTES, EMBLEMS, BANNERS, CLOTHS, COATS, ACHIEVEMENTS, rewardOf, unlocked as isUnlocked, checkAchievements, researchAvailable, applyPalette } from './meta.mjs';
import { HISTORY, BATTLES } from './history.mjs';
import { Game } from './sim/game.mjs';
import { COUNTERS } from './sim/ai.mjs';
import { Renderer, laneY, depth } from './render/renderer.mjs';
import { drawPortrait, drawUnit, newVis, stepVis } from './render/rig.mjs';
import { AudioEngine } from './audio.mjs';

const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const DPR = () => Math.min(window.devicePixelRatio || 1, 2);

// ------------------------------------------------------------------ persistence
const store = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(`ridgefront.${key}`)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`ridgefront.${key}`, JSON.stringify(value));
    } catch {
      /* private mode: progress simply is not kept */
    }
  },
};
const settings = { master: 80, music: 55, sfx: 85, shake: true, gore: true, bars: false, edge: false, tips: true, muted: false, weather: true, tags: true, speed: 1, cheats: false, cheatFlags: {}, ...store.get('settings', {}) };
const progress = {
  stars: {}, skirmish: {}, survivalBest: 0, seen: {}, lastMap: 'sunscar', lastDiff: 'soldier', lastSurvivalMap: 'sunscar', lastFaction: 'ember',
  achievements: {}, counters: {}, fronts: {}, cosmetics: { palette: 'lapis', emblem: 'falcon', banner: 'pennant' },
  ...store.get('progress', {}),
};
progress.cosmetics = { palette: 'lapis', emblem: 'falcon', banner: 'pennant', cloth: 'colour', coat: 'ink', ...progress.cosmetics };
if (!MAPS.some((m) => m.id === progress.lastMap)) progress.lastMap = 'sunscar';
// Saves from before mission honours have star counts only: carry them over as honours.
progress.honours ??= {};
for (const [id, n] of Object.entries(progress.stars)) {
  if (!progress.honours[id] && n > 1) progress.honours[id] = [n >= 2, n >= 3];
}
const saveSettings = () => store.set('settings', settings);
const saveProgress = () => store.set('progress', progress);

// ------------------------------------------------------------------ core objects
const app = $('app');
const canvas = $('stage');
const renderer = new Renderer(canvas);
const audio = new AudioEngine();
checkAchievements(progress);
applyPalette(progress.cosmetics.palette, progress.cosmetics.cloth, progress.cosmetics.coat);
renderer.cosmetics = progress.cosmetics;
const minimap = $('minimap');
const mctx = minimap.getContext('2d');

const S = {
  menu: 'title',
  game: null,
  cfg: null,
  attract: null,
  attractEnd: 0,
  paused: false,
  briefing: false,
  timeScale: 1,
  endReal: null,
  resultShown: false,
  input: { pan: 0, jump: null },
  keys: new Set(),
  mouse: { x: 0, y: 0, inside: false, down: false, dragging: false, startX: 0, startCam: 0, attack: false, pointerType: 'mouse' },
  touch: { left: false, right: false, attack: false },
  tips: null,
  incomeLog: [],
  intensityT: 0,
  hud: {},
  forgeOpen: false,
  forgeT: 0,
};

function applySettings() {
  audio.setVolumes({ master: settings.master / 100, music: settings.music / 100, sfx: settings.sfx / 100 });
  audio.setMuted(settings.muted);
  renderer.settings.shake = settings.shake;
  renderer.settings.bars = settings.bars;
  renderer.settings.gore = settings.gore;
  renderer.settings.weather = settings.weather;
  renderer.settings.tags = settings.tags;
  $('sound-btn').classList.toggle('muted', settings.muted);
  $('title-sound').classList.toggle('muted', settings.muted);
}

// ------------------------------------------------------------------ small DOM helpers
function setText(el, value) {
  if (el._v !== value) {
    el._v = value;
    el.textContent = value;
  }
}
function setWidth(el, frac) {
  const v = `${(clamp(frac, 0, 1) * 100).toFixed(1)}%`;
  if (el._w !== v) {
    el._w = v;
    el.style.width = v;
  }
}
function toggle(el, cls, on) {
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
}
function restartAnim(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
function portrait(cvs, type, size, team = 'player') {
  const dpr = DPR();
  cvs.width = Math.round(size.w * dpr);
  cvs.height = Math.round(size.h * dpr);
  const ctx = cvs.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const side = size.team ?? team;
  drawPortrait(ctx, type, side, size.w, size.h, UNITS[type], side === 'enemy' ? { faction: size.faction ?? 'ember' } : null);
  if (size.silhouette) silhouette(ctx, size.w, size.h);
}

// Black out whatever is drawn on a canvas, for units and commanders not yet discovered.
function silhouette(ctx, w, h) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = '#0b0908';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

function toast(text, kind = '') {
  const box = $('toasts');
  const t = el('div', `toast ${kind}`);
  t.textContent = text;
  box.prepend(t);
  while (box.children.length > 4) box.lastChild.remove();
  setTimeout(() => t.remove(), 3700);
}

let announceTimer = null;
function announce(title, sub = '', kind = '') {
  const a = $('announce');
  a.className = `announce ${kind}`;
  a.innerHTML = '';
  a.append(document.createTextNode(title));
  if (sub) {
    const s = el('small');
    s.textContent = sub;
    a.append(s);
  }
  restartAnim(a, 'show');
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => a.classList.remove('show'), 3300);
}

// ------------------------------------------------------------------ menus
function showMenu(name) {
  S.menu = name;
  for (const sec of document.querySelectorAll('.screen')) sec.classList.toggle('active', sec.id === `screen-${name}`);
  if (name === 'title') renderTitle();
  if (name === 'campaign') renderCampaign();
  if (name === 'skirmish') renderSkirmish();
  if (name === 'survival') renderSurvival();
  if (name === 'howto') renderDrills();
  if (name === 'settings') renderSettings();
  if (name === 'armoury') renderArmoury();
  if (name === 'muster') renderMuster();
  if (name === 'history') renderHistory();
  const first = document.querySelector(`#screen-${name} .cta, #screen-${name} .menu-btn`);
  if (first && S.mouse.pointerType !== 'touch') first.focus({ preventScroll: true });
}

function hideMenus() {
  for (const sec of document.querySelectorAll('.screen')) sec.classList.remove('active');
  S.menu = null;
}

function goBack() {
  if (S.game) {
    hideMenus();
    $('modal-pause').hidden = false;
  } else showMenu('title');
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-go]');
  if (!btn) return;
  if (btn.classList.contains('locked')) {
    audio.ui('error');
    restartAnim(btn, 'denied');
    toast('Win every campaign battle to open the Grand Muster', 'warn');
    return;
  }
  audio.ui('click');
  const to = btn.dataset.go;
  if (to === 'back') goBack();
  else showMenu(to);
});
document.addEventListener('pointerover', (e) => {
  if (e.target.closest?.('.menu-btn, .level:not(:disabled), .map-card, .diff, .card, .order, .tool, .cta, .ghost')) {
    if (e.pointerType === 'mouse') audio.ui('hover');
  }
});

function renderTitle() {
  const total = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  const done = Object.keys(progress.stars).length;
  const next = CAMPAIGN.find((l) => (l.id === 1 || (progress.stars[l.id - 1] ?? 0) > 0) && !progress.stars[l.id]);
  $('campaign-progress').textContent = !done
    ? `${CAMPAIGN.length} battles across Arabia, Iraq and Syria`
    : next ? `Continue: ${next.name} · ${total}★` : `All ${CAMPAIGN.length} battles won · ${total}★`;
  $('survival-best').textContent = progress.survivalBest ? `Best: wave ${progress.survivalBest}` : 'Endless waves, rising odds';
  const open = campaignDone();
  $('muster-btn').classList.toggle('locked', !open);
  $('muster-note').textContent = open ? 'Any unit from any side, your own lineup' : `Win all ${CAMPAIGN.length} campaign battles to unlock`;
  const feats = Object.keys(progress.achievements ?? {}).length;
  $('armoury-note').textContent = `${feats} of ${ACHIEVEMENTS.length} earned`;
  const chron = CHRONICLE_TABS.flatMap((t) => chronicleEntries(t.id));
  $('chronicle-note').textContent = `${chron.filter((x) => x.known).length} of ${chron.length} found`;
}

const unlocked = (lvl) => lvl.id === 1 || (progress.stars[lvl.id - 1] ?? 0) > 0 || !!(settings.cheats && settings.cheatFlags.levels);
let selectedLevel = null;

function renderCampaign() {
  const list = $('levels');
  list.innerHTML = '';
  if (selectedLevel == null) {
    const next = CAMPAIGN.find((l) => unlocked(l) && !progress.stars[l.id]);
    selectedLevel = (next ?? CAMPAIGN[CAMPAIGN.length - 1]).id;
  }
  for (const lvl of CAMPAIGN) {
    const map = MAPS.find((m) => m.id === lvl.map);
    const li = el('li');
    const b = el('button', `level${lvl.id === selectedLevel ? ' selected' : ''}`);
    b.type = 'button';
    b.disabled = !unlocked(lvl);
    b.style.backgroundImage = `url(assets/art/${map.art})`;
    const stars = progress.stars[lvl.id] ?? 0;
    b.innerHTML = `<span class="num">BATTLE ${lvl.id}</span><span class="act">${lvl.act ?? ''}</span><span class="lstars">${'★'.repeat(stars)}<span class="off">${'★'.repeat(3 - stars)}</span></span><strong></strong>`;
    b.querySelector('strong').textContent = lvl.name;
    b.addEventListener('click', () => {
      audio.ui('click');
      selectedLevel = lvl.id;
      renderCampaign();
    });
    b.addEventListener('dblclick', () => unlocked(lvl) && startBattle({ mode: 'campaign', level: lvl.id }));
    li.append(b);
    list.append(li);
  }
  const total = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  $('stars-total').textContent = `${total} / ${CAMPAIGN.length * 3} ★`;

  const lvl = CAMPAIGN.find((l) => l.id === selectedLevel);
  const map = MAPS.find((m) => m.id === lvl.map);
  const d = $('level-detail');
  const stars = progress.stars[lvl.id] ?? 0;
  d.innerHTML = `
    <span class="chip">Battle ${lvl.id} of ${CAMPAIGN.length}</span>
    <h3></h3>
    <div class="meta"><span class="chip">${map.name}</span><span class="chip gold">${'★'.repeat(stars) || 'Not yet won'}</span></div>
    <p class="brief-text"></p>
    <div class="unit-strip"></div>
    <ul class="honours goals"></ul>${lvl.note ? `<p class="level-note">${lvl.note}</p>` : ''}
    <button type="button" class="cta">${stars ? 'Fight again' : 'March out'}</button>`;
  d.querySelector('h3').textContent = lvl.name;
  d.querySelector('.brief-text').textContent = lvl.brief;
  const goals = d.querySelector('.goals');
  const had = progress.honours?.[lvl.id] ?? [];
  goals.append(honourItem(`Destroy the ${FACTIONS[lvl.enemy.faction].fort}`, stars > 0));
  (lvl.honours ?? []).forEach((h, i) => goals.append(honourItem(h.text, !!had[i])));
  const reliefHero = lvl.allies?.[0] ? UNITS[lvl.allies[0].hero]?.name : null;
  if (reliefHero) goals.after(Object.assign(el('p', 'level-relief'), { textContent: reliefText(lvl, reliefHero) }));
  const strip = d.querySelector('.unit-strip');
  for (const t of lvl.units) {
    const c = el('canvas', t === lvl.unlock ? 'new' : '');
    c.title = UNITS[t].name + (t === lvl.unlock ? ' (new)' : '');
    strip.append(c);
    portrait(c, t, { w: 46, h: 46 });
  }
  const cta = d.querySelector('.cta');
  cta.disabled = !unlocked(lvl);
  cta.addEventListener('click', () => startBattle({ mode: 'campaign', level: lvl.id }));
}

function mapCards(container, selected, onPick) {
  container.innerHTML = '';
  for (const m of MAPS) {
    const b = el('button', `map-card${m.id === selected ? ' selected' : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', m.id === selected);
    b.style.backgroundImage = `url(assets/art/${m.art})`;
    b.innerHTML = '<strong></strong><span></span>';
    b.querySelector('strong').textContent = m.name;
    b.querySelector('span').textContent = m.blurb;
    b.addEventListener('click', () => {
      audio.ui('click');
      onPick(m.id);
    });
    container.append(b);
  }
}

function renderSkirmish() {
  mapCards($('maps'), progress.lastMap, (id) => {
    progress.lastMap = id;
    saveProgress();
    renderSkirmish();
  });
  const box = $('diffs');
  box.innerHTML = '';
  for (const d of DIFFICULTIES) {
    const b = el('button', `diff${d.id === progress.lastDiff ? ' selected' : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', d.id === progress.lastDiff);
    const wins = progress.skirmish[d.id] ?? 0;
    b.innerHTML = `<strong>${d.name}</strong><span>${d.desc}</span>${wins ? `<em>${wins} win${wins > 1 ? 's' : ''}</em>` : ''}`;
    b.addEventListener('click', () => {
      audio.ui('click');
      progress.lastDiff = d.id;
      saveProgress();
      renderSkirmish();
    });
    box.append(b);
  }
  const fbox = $('factions');
  fbox.innerHTML = '';
  for (const f of Object.values(FACTIONS)) {
    const b = el('button', `diff faction-${f.id}${f.id === progress.lastFaction ? ' selected' : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', f.id === progress.lastFaction);
    b.innerHTML = '<strong></strong><span></span>';
    b.querySelector('strong').textContent = f.name;
    b.querySelector('span').textContent = f.blurb;
    b.style.setProperty('--fc', f.colors.accent);
    b.addEventListener('click', () => {
      audio.ui('click');
      progress.lastFaction = f.id;
      saveProgress();
      renderSkirmish();
    });
    fbox.append(b);
  }
  const total = Object.values(progress.skirmish).reduce((a, b) => a + b, 0);
  $('skirmish-record').textContent = total ? `Skirmish victories: ${total}` : 'Tip: finish the first campaign battles to learn every unit.';
}
$('skirmish-start').addEventListener('click', () => startBattle({ mode: 'skirmish', mapId: progress.lastMap, difficulty: progress.lastDiff, faction: progress.lastFaction }));

function renderSurvival() {
  mapCards($('survival-maps'), progress.lastSurvivalMap, (id) => {
    progress.lastSurvivalMap = id;
    saveProgress();
    renderSurvival();
  });
  $('survival-record').textContent = progress.survivalBest ? `Best: survived to wave ${progress.survivalBest}` : 'No record yet.';
}
$('survival-start').addEventListener('click', () => startBattle({ mode: 'survival', mapId: progress.lastSurvivalMap }));

// ------------------------------------------------------------------ practice drills
function renderDrills() {
  const box = $('drills');
  const head = box.previousElementSibling?.previousElementSibling;
  // Not from the pause menu: a drill would end the battle in progress.
  for (const n of [box, box.previousElementSibling, head]) if (n) n.hidden = !!S.game;
  if (S.game) return;
  box.innerHTML = '';
  for (const d of DRILLS) {
    const map = MAPS.find((m) => m.id === d.map);
    const b = el('button', 'drill');
    b.type = 'button';
    b.style.backgroundImage = `linear-gradient(90deg, rgba(14,10,18,0.92) 35%, rgba(14,10,18,0.45)), url(assets/art/${map.art})`;
    b.innerHTML = '<span class="lesson"></span><strong></strong><small></small>';
    b.querySelector('.lesson').textContent = d.lesson;
    b.querySelector('strong').textContent = d.name;
    b.querySelector('small').textContent = d.surviveUntil ? `Hold out ${fmtTime(d.surviveUntil)}` : 'Break their camp';
    b.addEventListener('click', () => startBattle({ mode: 'drill', drill: d.id }));
    box.append(b);
  }
}

// ------------------------------------------------------------------ cheats
// Hidden until unlocked: click the logo five times quickly on the title screen, then type
// "ridge" within a few seconds. The unlock is remembered on this device.
const combo = { clicks: [], armedUntil: 0, typed: '' };
document.querySelector('.logo-wrap').addEventListener('click', () => {
  const now = performance.now();
  combo.clicks = combo.clicks.filter((t) => now - t < 4000);
  combo.clicks.push(now);
  if (combo.clicks.length >= 5) {
    combo.clicks = [];
    combo.armedUntil = now + 8000;
    combo.typed = '';
    restartAnim(document.querySelector('.logo-wrap'), 'logo-armed');
    audio.ui('hover');
  }
});
window.addEventListener('keydown', (e) => {
  if (performance.now() > combo.armedUntil || e.key.length !== 1) return;
  combo.typed = (combo.typed + e.key.toLowerCase()).slice(-5);
  if (combo.typed === 'ridge') {
    combo.armedUntil = 0;
    settings.cheats = true;
    saveSettings();
    syncCheatVisibility();
    audio.ui('chime');
    toast('Cheat menu unlocked: under the menu, in the pause menu, or press `. Battles where you use a cheat earn nothing.', 'gold');
  }
});

function syncCheatVisibility() {
  for (const b of document.querySelectorAll('.cheat-only')) b.hidden = !settings.cheats;
}

function openCheats() {
  if (!settings.cheats) return;
  const g = S.game;
  const inBattle = !!g && g.status === 'playing';
  if (inBattle && !S.paused) {
    S.paused = true;
    audio.duck(true);
  }
  $('modal-pause').hidden = true;
  const box = $('modal-cheats');
  for (const sec of box.querySelectorAll('.battle-cheats')) sec.classList.toggle('disabled', !inBattle);
  for (const b of box.querySelectorAll('[data-cheat]')) b.disabled = !inBattle;
  for (const t of box.querySelectorAll('[data-cheat-toggle]')) {
    t.disabled = !inBattle;
    t.checked = inBattle && !!g.cheats[t.dataset.cheatToggle];
  }
  const sp = box.querySelector('[data-cheat-speed]');
  sp.disabled = !inBattle;
  sp.checked = inBattle && S.cheatSpeed === 3;
  for (const t of box.querySelectorAll('[data-cheat-flag]')) t.checked = !!settings.cheatFlags[t.dataset.cheatFlag];
  renderCheatStatus();
  box.hidden = false;
}

// Says whether the battle in progress still counts.
function renderCheatStatus() {
  const g = S.game;
  const el = $('cheat-status');
  const inBattle = !!g && g.status === 'playing';
  const state = !inBattle ? 'idle' : g.cheated ? 'tainted' : 'clean';
  el.className = `cheat-status ${state}`;
  el.textContent = {
    idle: 'No battle running. Start one to use the battle cheats.',
    clean: 'This battle still counts. Nothing has been used yet.',
    tainted: 'Cheats used: this battle will not be recorded.',
  }[state];
}

function closeCheats() {
  $('modal-cheats').hidden = true;
  // Unpause even when "Win now" or "Lose now" has just ended the battle, so the ending plays.
  if (S.game && !S.resultShown) {
    S.paused = false;
    audio.duck(false);
    hideMenus();
  }
  if (!S.game) renderTitle();
}

$('modal-cheats').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cheat]');
  if (!b || !S.game) return;
  audio.ui('buy');
  S.game.cheat(b.dataset.cheat);
  toast(`Cheat: ${b.textContent}`, 'gold');
  renderCheatStatus();
  if (b.dataset.cheat === 'win' || b.dataset.cheat === 'lose') closeCheats();
});
$('modal-cheats').addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.cheatToggle && S.game) S.game.cheat(t.dataset.cheatToggle, t.checked);
  if (t.hasAttribute('data-cheat-speed') && S.game) {
    S.cheatSpeed = t.checked ? 3 : 1;
    S.game.cheated = true;
  }
  renderCheatStatus();
  if (t.dataset.cheatFlag) {
    settings.cheatFlags[t.dataset.cheatFlag] = t.checked;
    saveSettings();
    selectedLevel = null;
  }
  audio.ui('click');
});
$('cheats-lock').addEventListener('click', () => {
  settings.cheats = false;
  settings.cheatFlags = {};
  saveSettings();
  syncCheatVisibility();
  closeCheats();
  toast('Cheat menu hidden. The combo will bring it back.');
});
syncCheatVisibility();

// ------------------------------------------------------------------ grand muster: any units, your lineup
const campaignDone = () => CAMPAIGN.every((l) => (progress.stars[l.id] ?? 0) > 0) || !!(settings.cheats && settings.cheatFlags.muster);
progress.muster = { lineup: ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'], map: 'damascus', faction: 'byzantine', difficulty: 'veteran', ...(progress.muster ?? {}) };

function renderMuster() {
  const m = progress.muster;
  const save = () => {
    saveProgress();
    renderMuster();
  };
  mapCards($('muster-maps'), m.map, (id) => {
    m.map = id;
    save();
  });
  const fbox = $('muster-factions');
  fbox.innerHTML = '';
  for (const f of Object.values(FACTIONS)) {
    const b = el('button', `diff faction-${f.id}${f.id === m.faction ? ' selected' : ''}`);
    b.type = 'button';
    b.style.setProperty('--fc', f.colors.accent);
    b.innerHTML = '<strong></strong><span></span>';
    b.querySelector('strong').textContent = f.name;
    b.querySelector('span').textContent = f.blurb;
    b.addEventListener('click', () => {
      audio.ui('click');
      m.faction = f.id;
      save();
    });
    fbox.append(b);
  }
  const dbox = $('muster-diffs');
  dbox.innerHTML = '';
  for (const d of DIFFICULTIES) {
    const b = el('button', `diff${d.id === m.difficulty ? ' selected' : ''}`);
    b.type = 'button';
    b.innerHTML = `<strong>${d.name}</strong><span>${d.desc}</span>`;
    b.addEventListener('click', () => {
      audio.ui('click');
      m.difficulty = d.id;
      save();
    });
    dbox.append(b);
  }
  // The lineup: Miners always come first, then up to seven chosen units.
  const slots = $('muster-slots');
  slots.innerHTML = '';
  const shown = ['miner', ...m.lineup];
  shown.forEach((t, i) => {
    const b = el('button', `slot${t === 'miner' ? ' fixed' : ''}`);
    b.type = 'button';
    b.innerHTML = `<kbd>${i + 1}</kbd><canvas></canvas><span></span>`;
    b.querySelector('span').textContent = UNITS[t].name;
    b.title = t === 'miner' ? 'Miners are always in the lineup.' : 'Click to remove from the lineup.';
    if (t !== 'miner') {
      b.addEventListener('click', () => {
        audio.ui('click');
        m.lineup = m.lineup.filter((x) => x !== t);
        save();
      });
    }
    slots.append(b);
    portrait(b.querySelector('canvas'), t, { w: 64, h: 54 });
  });
  for (let i = shown.length; i <= MUSTER_SLOTS; i++) {
    const e = el('div', 'slot empty');
    e.innerHTML = `<kbd>${i + 1}</kbd>`;
    slots.append(e);
  }
  const pool = $('muster-pool');
  pool.innerHTML = '';
  for (const t of MUSTER_POOL) {
    const def = UNITS[t];
    const inLineup = m.lineup.includes(t);
    const full = m.lineup.length >= MUSTER_SLOTS;
    const b = el('button', `pool-unit${inLineup ? ' chosen' : ''}`);
    b.type = 'button';
    b.disabled = !inLineup && full;
    const origin = t === 'elephant' ? 'Persian' : t === 'cataphract' ? 'Roman' : t === 'brute' ? 'Outlaw legend' : 'Free Tribes';
    b.innerHTML = `<canvas></canvas><strong></strong><small>${origin} · ${def.cost}g · ${def.pop} army</small>`;
    b.querySelector('strong').textContent = def.name;
    b.title = def.desc;
    b.addEventListener('click', () => {
      audio.ui('click');
      m.lineup = inLineup ? m.lineup.filter((x) => x !== t) : [...m.lineup, t];
      save();
    });
    pool.append(b);
    portrait(b.querySelector('canvas'), t, { w: 70, h: 60 });
  }
  $('muster-count').textContent = `${m.lineup.length} of ${MUSTER_SLOTS} chosen`;
  $('muster-start').disabled = m.lineup.length === 0;
}
$('muster-start').addEventListener('click', () => {
  const m = progress.muster;
  startBattle({ mode: 'skirmish', muster: true, mapId: m.map, difficulty: m.difficulty, faction: m.faction, lineup: m.lineup });
});

// ------------------------------------------------------------------ armoury: cosmetics and achievements
const TEAM_COLORS_PLAYER = () => PALETTES.find((p) => p.id === progress.cosmetics.palette) ?? PALETTES[0];
const EMBLEM_ART = (id) => `assets/art/emblems/${id}.webp`;

function renderArmoury() {
  const c = progress.cosmetics;
  const pick = (kind, id) => {
    audio.ui('click');
    c[kind] = id;
    applyPalette(c.palette, c.cloth, c.coat);
    renderer.cosmetics = c;
    saveProgress();
    buildCards();
    renderArmoury();
  };
  const row = (box, list, kind, draw) => {
    box.innerHTML = '';
    for (const item of list) {
      const open = isUnlocked(progress, item) || !!(settings.cheats && settings.cheatFlags.armoury);
      const b = el('button', `swatch${c[kind] === item.id ? ' selected' : ''}${open ? '' : ' locked'}`);
      b.type = 'button';
      b.disabled = !open;
      b.title = open ? item.name : `Locked: ${ACHIEVEMENTS.find((a) => a.id === item.unlock)?.desc ?? ''}`;
      draw(b, item);
      const label = el('span', 'swatch-name');
      label.textContent = open ? item.name : 'Locked';
      b.append(label);
      if (open) b.addEventListener('click', () => pick(kind, item.id));
      box.append(b);
    }
  };
  row($('palettes'), PALETTES, 'palette', (b, p) => {
    const chip = el('i', 'chip-colour');
    chip.style.background = `linear-gradient(135deg, ${p.light}, ${p.accent} 55%, ${p.dark})`;
    b.append(chip);
  });
  row($('emblems'), EMBLEMS, 'emblem', (b, e) => {
    const img = el('img', 'emblem-img');
    img.src = EMBLEM_ART(e.id);
    img.alt = '';
    img.onerror = () => img.replaceWith(Object.assign(el('i', 'emblem-fallback'), { textContent: e.name[0] }));
    b.append(img);
  });
  row($('banners'), BANNERS, 'banner', (b, ban) => {
    const i = el('i', `banner-shape banner-${ban.id}`);
    b.append(i);
  });
  row($('cloths'), CLOTHS, 'cloth', (b, cl) => {
    const chip = el('i', 'chip-colour cloth');
    chip.style.background = cl.color ?? `linear-gradient(135deg, ${TEAM_COLORS_PLAYER().light}, ${TEAM_COLORS_PLAYER().accent})`;
    b.append(chip);
  });
  row($('coats'), COATS, 'coat', (b, co) => {
    const chip = el('i', 'chip-colour coat');
    chip.style.background = co.color ?? '#15120f';
    b.append(chip);
  });
  // Preview: a camel rider and a swordsman in the chosen colours.
  portrait($('armoury-preview'), 'lancer', { w: 120, h: 120 });
  portrait($('armoury-preview-2'), 'blade', { w: 70, h: 120 });
  const list = $('achievements');
  list.innerHTML = '';
  const done = Object.keys(progress.achievements ?? {}).length;
  $('achievement-count').textContent = `${done} of ${ACHIEVEMENTS.length}`;
  for (const a of ACHIEVEMENTS) {
    const got = !!progress.achievements?.[a.id];
    const li = el('li', `achievement${got ? ' got' : ''}`);
    const count = a.counter ? Math.min(a.goal, progress.counters?.[a.counter] ?? 0) : null;
    li.innerHTML = `<i class="badge"></i><div><strong></strong><p></p>${count != null && !got ? `<div class="meter small"><i style="width:${(count / a.goal) * 100}%"></i></div>` : ''}<em></em></div>`;
    li.querySelector('strong').textContent = a.name;
    li.querySelector('p').textContent = a.desc + (count != null && !got ? ` (${count}/${a.goal})` : '');
    li.querySelector('em').textContent = rewardOf(a.id) ? `Unlocks ${rewardOf(a.id)}` : '';
    list.append(li);
  }
}

// ------------------------------------------------------------------ chronicle: armies and commanders
// Your army, the enemy's troops and the commanders of the conquests. Anything you have not
// unlocked or met in battle yet stays a black silhouette, with a hint of where to find it.
// Only the commanders who take the field in the campaign are listed.
const LINKABLE = ['islamansiklopedisi.org.tr', 'books.google.com', 'doi.org', 'www.iranicaonline.org', 'pbe.kcl.ac.uk', 'press.princeton.edu', 'saraceni.uni-koeln.de', 'www.britannica.com'];
const SIDE_NAME = { muslim: 'The early Muslim armies', persian: 'Sasanian Persia', byzantine: 'The Roman (Byzantine) Empire' };
// Painted History portraits (generated with Codex; faces are never shown).
const PORTRAITS = new Set(['khalid', 'qaqa', 'khawlah', 'dirar', 'muthanna', 'asim', 'abu-ubayd', 'amr', 'shurahbil', 'numan', 'hormozd', 'bahman', 'rostam', 'mardanshah', 'vahan', 'theodore-trithyrios', 'theodore-brother', 'jabalah']);
// The unit that plays each History figure on the battlefield.
const FIGURE_UNIT = { khalid: 'khalid', qaqa: 'qaqa', khawlah: 'khawlah', dirar: 'dirar', muthanna: 'muthanna', hormozd: 'hormozd', bahman: 'bahman', rostam: 'rostam', 'theodore-brother': 'theodore', vahan: 'vahan', jabalah: 'jabalah' };
const CHRONICLE_TABS = [
  { id: 'army', name: 'Your army' },
  { id: 'enemy', name: 'Enemy forces' },
  { id: 'muslim', name: 'Muslim commanders' },
  { id: 'persian', name: 'Persian commanders' },
  { id: 'byzantine', name: 'Roman commanders' },
];
progress.met ??= {}; // heroes and commanders met in the campaign, by unit type
progress.foes ??= {}; // troops met in battle, as "faction:type" ("player:guard" for allies)
let chronTab = 'army';
let chronPick = null;
let stageRaf = 0;

const scriptHas = (l, t) => (l.enemy.script ?? []).some((sc) => sc.spawn.includes(t));
const allyHas = (l, t) => (l.allies ?? []).some((a) => a.hero === t || (a.spawn ?? []).includes(t));
const isFigure = (t) => HERO_TYPES.includes(t) || !!UNITS[t]?.commander;

// Battles won before the Chronicle existed still count as having met their armies.
function backfillChronicle() {
  for (const l of CAMPAIGN) {
    if (!(progress.stars[l.id] > 0)) continue;
    for (const a of l.allies ?? []) for (const t of [a.hero, ...(a.spawn ?? [])]) {
      if (!t) continue;
      if (isFigure(t)) progress.met[t] = true;
      else progress.foes[`player:${t}`] = true;
    }
    for (const t of [...(l.enemy.units ?? []), ...(l.enemy.script ?? []).flatMap((sc) => sc.spawn)]) {
      if (isFigure(t)) progress.met[t] = true;
      else progress.foes[`${l.enemy.faction}:${t}`] = true;
    }
  }
}
backfillChronicle();

// Called for every unit that takes the field: record who the player has now met.
function noteEncounter(g, e) {
  if (!g || g.mode === 'attract') return;
  let fresh = null;
  if (isFigure(e.utype)) {
    if (g.mode !== 'campaign' || progress.met[e.utype]) return;
    progress.met[e.utype] = true;
    const fig = Object.keys(FIGURE_UNIT).find((k) => FIGURE_UNIT[k] === e.utype);
    fresh = HISTORY.find((h) => h.id === fig)?.name ?? UNITS[e.utype].name;
  } else {
    const key = e.team === 'player' ? (e.utype === 'guard' || e.utype === 'rider' ? `player:${e.utype}` : null) : `${g.faction}:${e.utype}`;
    if (!key || progress.foes[key]) return;
    progress.foes[key] = true;
  }
  saveProgress();
  if (fresh) toast(`New in the Chronicle: ${fresh}`, 'gold');
}

function chronicleEntries(tab) {
  if (tab === 'army') {
    const list = TRAINABLE.map((t) => {
      const first = CAMPAIGN.find((l) => l.units.includes(t));
      const known = t === 'miner' || CAMPAIGN.some((l) => unlocked(l) && l.units.includes(t));
      return { key: t, unit: t, team: 'player', name: UNITS[t].name, sub: UNITS[t].role, known, hint: first ? `Joins your army in Battle ${first.id}: ${first.name}` : 'Joins your army in the campaign' };
    });
    for (const t of ['guard', 'rider']) {
      const first = CAMPAIGN.find((l) => allyHas(l, t));
      list.push({ key: `ally:${t}`, unit: t, team: 'player', ally: true, name: UNITS[t].name, sub: `${UNITS[t].role} · allies`, known: !!progress.foes[`player:${t}`], hint: first ? `Rides in during Battle ${first.id}: ${first.name}` : 'Rides in with a hero in the campaign' });
    }
    return list;
  }
  if (tab === 'enemy') {
    const list = [];
    for (const [f, fac] of Object.entries(FACTIONS)) {
      const types = [...fac.units.filter((t) => t !== 'miner'), ...(f === 'ember' ? ['brute', 'warlord'] : [])];
      for (const t of types) {
        const first = CAMPAIGN.find((l) => l.enemy.faction === f && ((l.enemy.units ?? []).includes(t) || scriptHas(l, t)));
        list.push({
          key: `${f}:${t}`, unit: t, team: 'enemy', faction: f, group: fac.name, name: fac.names?.[t] ?? UNITS[t].name, sub: UNITS[t].role,
          known: !!progress.foes[`${f}:${t}`], hint: first ? `Met in Battle ${first.id}: ${first.name}` : `Met in battle against the ${fac.name}`,
        });
      }
    }
    return list;
  }
  return HISTORY.filter((h) => h.side === tab && FIGURE_UNIT[h.id]).map((h) => {
    const unit = FIGURE_UNIT[h.id];
    const first = CAMPAIGN.find((l) => allyHas(l, unit) || scriptHas(l, unit));
    return {
      key: h.id, unit, figure: h, team: h.side === 'muslim' ? 'player' : 'enemy', faction: h.side === 'muslim' ? null : h.side,
      name: h.name, sub: h.title, known: !!progress.met[unit], hint: first ? `Appears in Battle ${first.id}: ${first.name}` : 'Appears in the campaign', battle: first,
    };
  });
}

function renderHistory() {
  const tabs = $('history-tabs');
  tabs.innerHTML = '';
  for (const t of CHRONICLE_TABS) {
    const all = chronicleEntries(t.id);
    const b = el('button', `tab${t.id === chronTab ? ' selected' : ''}`);
    b.type = 'button';
    b.innerHTML = '<span></span><small></small>';
    b.querySelector('span').textContent = t.name;
    b.querySelector('small').textContent = `${all.filter((x) => x.known).length}/${all.length}`;
    b.addEventListener('click', () => {
      audio.ui('click');
      chronTab = t.id;
      chronPick = null;
      renderHistory();
    });
    tabs.append(b);
  }
  const entries = chronicleEntries(chronTab);
  if (!entries.some((x) => x.key === chronPick)) chronPick = (entries.find((x) => x.known) ?? entries[0])?.key;
  const list = $('history-list');
  list.innerHTML = '';
  let group = null;
  for (const e of entries) {
    if (e.group && e.group !== group) {
      group = e.group;
      list.append(Object.assign(el('h4', 'label chron-group'), { textContent: group }));
    }
    const b = el('button', `history-card${e.key === chronPick ? ' selected' : ''}${e.known ? '' : ' locked'}`);
    b.type = 'button';
    b.innerHTML = '<div class="card-art"><canvas></canvas></div><div><strong></strong><span></span></div>';
    b.querySelector('strong').textContent = e.known ? e.name : 'Unknown';
    b.querySelector('span').textContent = e.known ? e.sub : e.hint;
    b.addEventListener('click', () => {
      audio.ui('click');
      chronPick = e.key;
      renderHistory();
    });
    list.append(b);
    const cvs = b.querySelector('canvas');
    portrait(cvs, e.unit, { w: 56, h: 56, team: e.team, faction: e.faction, silhouette: !e.known });
    if (e.figure && PORTRAITS.has(e.figure.id)) {
      // The painted portrait, with the commander's stick figure as a badge.
      const thumb = el('img', 'thumb');
      thumb.alt = '';
      thumb.src = `assets/art/portraits/${e.figure.id}.webp`;
      b.querySelector('.card-art').prepend(thumb);
      cvs.classList.add('badge-figure');
    }
  }
  renderChronicleDetail(entries.find((x) => x.key === chronPick));
}

function renderChronicleDetail(e) {
  const box = $('history-detail');
  cancelAnimationFrame(stageRaf);
  box.innerHTML = '';
  if (!e) return;
  box.classList.toggle('locked', !e.known);
  const hero = el('div', 'chron-hero');
  if (e.figure && PORTRAITS.has(e.figure.id)) {
    const art = el('img', 'history-portrait');
    art.alt = e.known ? `${e.name}, painted with the face unseen` : 'A commander not yet met';
    art.src = `assets/art/portraits/${e.figure.id}.webp`;
    hero.append(art);
  }
  const stage = el('canvas', 'chron-stage');
  hero.append(stage);
  box.append(hero);
  startStage(stage, e);
  const text = (tag, cls, value) => {
    const n = el(tag, cls);
    n.textContent = value;
    box.append(n);
    return n;
  };
  const kicker = e.figure ? SIDE_NAME[e.figure.side] : e.team === 'player' ? (e.ally ? 'Allies' : 'Your army') : e.group;
  text('p', 'kicker', kicker);
  if (!e.known) {
    text('h3', '', 'Unknown');
    text('p', 'locked-hint', e.hint);
    text('p', 'history-note', e.figure ? 'Meet this commander in the campaign to read their story.' : e.team === 'player' && !e.ally ? 'Unlock this unit in the campaign to learn more about it.' : 'Meet these troops in battle to learn more about them.');
    return;
  }
  text('h3', '', e.name);
  if (e.figure) {
    const h = e.figure;
    text('p', 'years', `${h.title} · ${h.years}`);
    text('p', 'summary', h.summary);
    text('h4', 'label', 'Remembered for');
    const deeds = text('ul', 'deeds', '');
    for (const d of h.deeds) deeds.append(Object.assign(el('li'), { textContent: d }));
    text('blockquote', '', h.anecdote);
    if (e.battle) text('p', 'met-in', `In the game: Battle ${e.battle.id}, ${e.battle.name}`);
    text('h4', 'label', 'Battles');
    const chips = text('div', 'battle-chips', '');
    for (const id of h.battles) {
      const bt = BATTLES.find((x) => x.id === id);
      if (!bt) continue;
      const chip = el('span', 'chip');
      chip.textContent = `${bt.name}, ${bt.year}`;
      chip.title = `${bt.sides}. ${bt.summary}`;
      chips.append(chip);
    }
    text('h4', 'label', 'Sources');
    const sources = text('ul', 'sources', '');
    for (const src of h.sources) {
      const li = el('li');
      let host = '';
      try { host = new URL(src.url).host; } catch { host = ''; }
      if (LINKABLE.includes(host)) {
        const a = el('a');
        a.href = src.url;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = src.title;
        li.append(a);
      } else li.textContent = src.title;
      sources.append(li);
    }
    text('p', 'history-note', 'Faceless ink figures stand in for the people of this period. Numbers and details in the early chronicles are often uncertain.');
    return;
  }
  // A unit: its role, its numbers and what it is good against.
  const def = UNITS[e.unit];
  text('p', 'years', def.role);
  const stats = text('dl', 'chron-stats', '');
  const stat = (k, v) => {
    if (v == null || v === '') return;
    const d = el('div');
    d.append(Object.assign(el('dt'), { textContent: k }), Object.assign(el('dd'), { textContent: v }));
    stats.append(d);
  };
  if (e.team === 'player' && !e.ally) {
    stat('Cost', `${def.cost} gold`);
    stat('Training', `${def.train} s`);
    stat('Army space', def.pop);
  }
  stat('Health', def.hp);
  if (def.atk) stat('Damage', `${def.atk.dmg}${def.atk.cd ? ` every ${def.atk.cd} s` : ''}`);
  if (def.atk) stat('Reach', def.ranged || def.atk.range > 120 ? `${def.atk.range} (ranged)` : 'melee');
  stat('Speed', def.speed);
  stat('Armour', def.armor ? def.armor[0].toUpperCase() + def.armor.slice(1) : null);
  text('p', 'summary', def.desc ?? '');
  if (def.ability) text('p', 'ability-line', `${def.ability.auto ? 'Trait' : 'Ability'}: ${def.ability.name}. ${def.ability.desc ?? ''}`);
  const beats = Object.entries(COUNTERS).filter(([foe, l]) => l.includes(e.unit) && UNITS[foe] && foe !== 'miner').map(([foe]) => UNITS[foe].name);
  if (beats.length) text('p', 'beats', `Strong against: ${beats.join(', ')}`);
  const fears = (COUNTERS[e.unit] ?? []).filter((t) => UNITS[t] && t !== 'miner').map((t) => UNITS[t].name);
  if (fears.length) text('p', 'fears', `Countered by: ${fears.join(', ')}`);
}

// The unit on a little stage: it breathes, glances about and swings every couple of seconds.
function startStage(cvs, e) {
  const W = 240;
  const H = 200;
  const dpr = DPR();
  cvs.width = Math.round(W * dpr);
  cvs.height = Math.round(H * dpr);
  const ctx = cvs.getContext('2d');
  const def = UNITS[e.unit];
  const fake = {
    id: 7, type: e.unit, team: e.team, def, x: 0, facing: 1, moving: 0, state: 'idle', atk: null, cd: 0, mineT: 0, carry: 0,
    braceT: 0, chargeT: 0, stun: 0, hp: 1, maxHp: 1, swingN: 0,
  };
  const vis = newVis(fake);
  const game = e.team === 'enemy' ? { faction: e.faction ?? 'ember' } : null;
  const mounted = e.unit === 'lancer' || !!def.mount;
  const big = e.unit === 'catapult' || e.unit === 'elephant';
  const tall = def.height * (def.scale ?? 1) + (mounted ? 6 : big ? 0 : 14);
  const wide = big ? 110 : mounted ? 96 : 48;
  const scale = Math.min((H * 0.8) / tall, (W * 0.86) / wide);
  const ox = W * (big ? 0.5 : mounted ? 0.46 : 0.5);
  let last = performance.now();
  let t = 0;
  let next = 1;
  const frame = (now) => {
    if (!cvs.isConnected || S.menu !== 'history') return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    if (!fake.atk && t > next) fake.atk = { t: 0, variant: fake.swingN++ % 2, dur: def.atk?.dur ?? 0.6 };
    if (fake.atk) {
      fake.atk.t += dt;
      if (fake.atk.t >= fake.atk.dur) {
        fake.atk = null;
        next = t + 1.5 + Math.random() * 1.2;
      }
    }
    stepVis(vis, fake, dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    try {
      drawUnit(ctx, fake, vis, ox, H * 0.9, scale, now / 1000, game);
    } catch {
      drawPortrait(ctx, e.unit, e.team, W, H, def, game);
    }
    if (!e.known) silhouette(ctx, W, H);
    stageRaf = requestAnimationFrame(frame);
  };
  stageRaf = requestAnimationFrame(frame);
}

function renderSettings() {
  const form = $('settings');
  for (const input of form.querySelectorAll('input')) {
    if (input.type === 'range') {
      input.value = settings[input.name];
      input.nextElementSibling.textContent = settings[input.name];
      input.style.setProperty('--fill', `${settings[input.name]}%`);
    } else if (input.type === 'radio') input.checked = Number(input.value) === Number(settings[input.name]);
    else input.checked = !!settings[input.name];
  }
  const won = CAMPAIGN.filter((l) => (progress.stars[l.id] ?? 0) > 0).length;
  const stars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  const feats = Object.keys(progress.achievements ?? {}).length;
  $('save-summary').textContent = `Campaign: ${won} of ${CAMPAIGN.length} battles won, ${stars} stars. Achievements: ${feats}. Best Last Stand: wave ${progress.survivalBest || 0}.`;
}
$('settings').addEventListener('input', (e) => {
  const input = e.target;
  if (input.type === 'range') {
    settings[input.name] = Number(input.value);
    input.nextElementSibling.textContent = input.value;
    input.style.setProperty('--fill', `${input.value}%`);
  } else if (input.type === 'radio') settings[input.name] = Number(input.value);
  else settings[input.name] = input.checked;
  applySettings();
  saveSettings();
});
$('reset-armoury').addEventListener('click', () => {
  if (!window.confirm('Reset all achievements, tallies and Armoury choices?')) return;
  progress.achievements = {};
  progress.counters = {};
  progress.fronts = {};
  progress.cosmetics = { palette: 'lapis', emblem: 'falcon', banner: 'pennant', cloth: 'white', coat: 'bay' };
  checkAchievements(progress);
  applyPalette('lapis');
  renderer.cosmetics = progress.cosmetics;
  saveProgress();
  renderSettings();
  toast('Achievements and Armoury reset');
});
$('reset-progress').addEventListener('click', () => {
  if (!window.confirm('Reset all campaign stars and records?')) return;
  progress.stars = {};
  progress.skirmish = {};
  progress.survivalBest = 0;
  progress.seen = {};
  selectedLevel = null;
  saveProgress();
  renderSettings();
  toast('Progress reset');
});

// ------------------------------------------------------------------ attract mode (menu background)
function startAttract() {
  // The title battle favours the desert maps.
  const pool = ['sunscar', 'sunscar', 'cinder', 'fogfen', 'iron-ridge', 'euphrates', 'damascus', 'ctesiphon'];
  const map = MAPS.find((m) => m.id === pool[Math.floor(Math.random() * pool.length)]) ?? MAPS[0];
  S.attract = new Game({ mode: 'attract', mapId: map.id, seed: (Math.random() * 1e9) | 0, width: 2600 });
  S.attractEnd = 0;
  renderer.setGame(S.attract, { attract: true });
  audio.faction = S.attract.faction;
  audio.setAmbience(S.attract.weather, map.id);
}

// ------------------------------------------------------------------ battle lifecycle
function startBattle(cfg) {
  audio.unlock();
  audio.ui('click');
  S.cfg = cfg;
  const seed = (Math.random() * 1e9) | 0;
  const levelDef = cfg.mode === 'drill' ? DRILLS.find((d) => d.id === cfg.drill) : undefined;
  const game = new Game({ mode: cfg.mode, level: cfg.level, levelDef, mapId: cfg.mapId, difficulty: cfg.difficulty, faction: cfg.faction, lineup: cfg.lineup, seed });
  S.cheatSpeed = 1;
  // The unit bar: the muster lineup, or the trainable units this battle allows, in order.
  S.lineup = game.lineup ?? TRAINABLE.filter((t) => game.teams.player.allowed.has(t));
  resetTrainTray();
  S.game = game;
  S.paused = false;
  S.timeScale = 1;
  S.endReal = null;
  S.resultShown = false;
  S.forgeOpen = false;
  S.incomeLog = [];
  S.hud = {};
  S.taught = new Set(); // one-off teaching prompts already shown this battle
  S.input = { pan: 0, jump: null };
  S.mouse.attack = false;
  $('forge').hidden = true;
  $('modal-result').hidden = true;
  $('modal-pause').hidden = true;
  $('command').hidden = true;
  $('tip').hidden = true;
  $('toasts').innerHTML = '';
  hideMenus();
  app.dataset.screen = 'battle';
  renderer.setGame(game);
  requestAnimationFrame(() => renderer.resize());
  buildCards();
  setupTips();
  audio.playMusic('battle');
  audio.setIntensity(0.05);
  audio.faction = game.faction;
  audio.setAmbience(game.weather, game.map.id);

  const level = game.level;
  const mapName = game.map.name;
  $('battle-name').textContent = level ? level.name : cfg.mode === 'survival' ? `Last Stand · ${mapName}` : `${mapName} · ${game.difficulty.name}`;
  $('fort-enemy').querySelector('.fort-name').textContent = cfg.mode === 'survival' ? 'Next wave' : FACTIONS[game.faction].fort;

  if (level) {
    S.paused = true;
    S.briefing = true;
    const drill = cfg.mode === 'drill';
    $('brief-kicker').textContent = drill ? `Practice drill · ${level.lesson}` : `Battle ${level.id} · ${mapName}`;
    $('brief-title').textContent = level.name;
    $('brief-text').textContent = level.brief;
    // Mission honours: the second and third stars, and what is already earned.
    const hon = $('brief-honours');
    hon.innerHTML = '';
    hon.hidden = drill || !level.honours;
    if (!drill) {
      const had = progress.honours?.[level.id] ?? [];
      hon.append(honourItem(`Win: destroy the ${FACTIONS[game.faction].fort}`, (progress.stars[level.id] ?? 0) > 0));
      (level.honours ?? []).forEach((h, i) => hon.append(honourItem(h.text, !!had[i])));
    }
    const hero = level.allies?.[0] ? UNITS[level.allies[0].hero]?.name : null;
    $('brief-relief').textContent = drill ? 'Practice drills record nothing. Try things out.' : hero ? reliefText(level, hero) : '';
    $('brief-relief').hidden = !$('brief-relief').textContent;
    const unlock = $('brief-unlock');
    unlock.innerHTML = '';
    if (level.unlock && level.unlock !== 'blade') {
      const def = UNITS[level.unlock];
      const c = el('canvas');
      unlock.append(c);
      const txt = el('div', '', '<strong></strong><span></span>');
      txt.querySelector('strong').textContent = `New unit: ${def.name}`;
      txt.querySelector('span').textContent = def.desc;
      unlock.append(txt);
      portrait(c, level.unlock, { w: 64, h: 64 });
    }
    $('modal-brief').hidden = false;
    $('modal-brief').querySelector('.cta').focus();
  } else {
    S.briefing = false;
    $('modal-brief').hidden = true;
    beginAnnounce();
  }
}

// One line of a mission's honours: earned (gold) or still to win.
function honourItem(text, earned, detail = '') {
  const li = el('li', earned ? 'earned' : '');
  li.innerHTML = '<i aria-hidden="true"></i><span></span><small></small>';
  li.querySelector('span').textContent = text;
  li.querySelector('small').textContent = detail;
  return li;
}

function beginAnnounce() {
  const g = S.game;
  if (!g) return;
  if (S.cfg.mode === 'drill') announce(g.level.name, g.level.surviveUntil ? `Hold out for ${fmtTime(g.level.surviveUntil)}` : `Break the ${FACTIONS[g.faction].fort}`, 'teal');
  else if (g.level) announce(g.level.name, `Break the ${FACTIONS[g.faction].fort}`, 'teal');
  else if (g.mode === 'survival') announce('Last Stand', 'The first wave is coming. Dig in.', 'teal');
  else announce(g.map.name, `Against a ${g.difficulty.name} commander`, 'teal');
}

function leaveBattle() {
  S.game = null;
  S.paused = false;
  $('modal-pause').hidden = true;
  $('modal-result').hidden = true;
  $('modal-brief').hidden = true;
  $('tip').hidden = true;
  $('command').hidden = true;
  app.dataset.screen = 'menu';
  requestAnimationFrame(() => renderer.resize());
  startAttract();
  audio.playMusic('menu');
  audio.duck(false);
  showMenu(S.cfg?.mode === 'campaign' ? 'campaign' : S.cfg?.mode === 'skirmish' ? 'skirmish' : S.cfg?.mode === 'survival' ? 'survival' : 'title');
}

function pause(on) {
  if (!S.game || S.resultShown || S.briefing) return;
  S.paused = on;
  $('modal-pause').hidden = !on;
  if (!on) hideMenus();
  audio.duck(on);
  if (on) {
    S.keys.clear();
    $('modal-pause').querySelector('.cta').focus();
  }
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  audio.ui('click');
  const act = btn.dataset.act;
  if (act === 'resume') pause(false);
  if (act === 'restart') startBattle(S.cfg);
  if (act === 'quit') leaveBattle();
  if (act === 'howto' || act === 'settings') {
    $('modal-pause').hidden = true;
    showMenu(act);
  }
  if (act === 'cheats') openCheats();
  if (act === 'close-cheats') closeCheats();
  if (act === 'begin') {
    S.briefing = false;
    S.paused = false;
    $('modal-brief').hidden = true;
    beginAnnounce();
  }
  if (act === 'next') {
    const cfg = S.cfg;
    if (cfg.mode === 'drill') {
      leaveBattle();
      showMenu('howto');
    } else if (cfg.mode === 'campaign') {
      const next = CAMPAIGN.find((l) => l.id === cfg.level + 1);
      if (next) startBattle({ mode: 'campaign', level: next.id });
      else leaveBattle();
    } else if (cfg.mode === 'skirmish') {
      leaveBattle();
    } else startBattle(cfg);
  }
});
$('pause-btn').addEventListener('click', () => pause(true));
for (const id of ['sound-btn', 'title-sound']) {
  $(id).addEventListener('click', (e) => {
    e.stopPropagation();
    audio.unlock();
    settings.muted = !settings.muted;
    applySettings();
    saveSettings();
  });
}

// ------------------------------------------------------------------ command dock
const cardEls = {};
function buildCards() {
  const box = $('cards');
  box.innerHTML = '';
  for (const k of Object.keys(cardEls)) delete cardEls[k];
  const newUnit = S.game.level?.unlock;
  S.lineup.forEach((type, idx) => {
    const def = UNITS[type];
    const key = idx + 1;
    const b = el('button', `card${type === newUnit && type !== 'miner' ? ' new' : ''}`);
    b.type = 'button';
    b.title = `${def.name} (${key}): ${def.role}\n${def.desc}\n${def.cost} gold · ${def.pop} army · ${def.hp} health\nRight-click to cancel one from the queue.`;
    b.innerHTML = `<canvas></canvas><kbd>${key}</kbd><span class="name">${def.name}</span><span class="cost">${def.cost}</span><span class="eta"></span><span class="queue" hidden></span><i class="progress"></i>`;
    b.title = '';
    b.addEventListener('mouseenter', () => showInspect(type, b));
    b.addEventListener('mouseleave', hideInspect);
    b.addEventListener('focus', () => showInspect(type, b));
    b.addEventListener('blur', hideInspect);
    b.addEventListener('click', () => trainUnit(type));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (S.game?.cancel('player', type)) audio.ui('click');
    });
    box.append(b);
    cardEls[type] = { b, queue: b.querySelector('.queue'), progress: b.querySelector('.progress'), eta: b.querySelector('.eta') };
    requestAnimationFrame(() => portrait(b.querySelector('canvas'), type, { w: b.querySelector('canvas').clientWidth || 80, h: b.querySelector('canvas').clientHeight || 58 }));
  });
}

// ------------------------------------------------------------------ unit inspect panel
// Hovering a card shows what the unit is for: its numbers, what it beats and what beats it,
// and the exact damage rules, worked out from the damage table so they are always true.
const ARMOUR_NAME = { light: 'unarmoured', medium: 'medium armour', heavy: 'heavy armour', mounted: 'riders', siege: 'siege engines', beast: 'beasts', building: 'walls' };
const DTYPE_NAME = { slash: 'cuts', pierce: 'arrows', spear: 'spear thrusts', magic: 'naphtha fire', crush: 'heavy blows and stones', fire: 'burning' };
function unitNotes(type) {
  const def = UNITS[type];
  const notes = [];
  const t = def.atk?.type;
  if (t && DAMAGE[t]) {
    const up = Object.entries(DAMAGE[t]).filter(([a, m]) => m >= 1.15 && a !== 'building').map(([a, m]) => `+${Math.round((m - 1) * 100)}% against ${ARMOUR_NAME[a]}`);
    const down = Object.entries(DAMAGE[t]).filter(([a, m]) => m <= 0.75).map(([a, m]) => `${Math.round(m * 100)}% against ${ARMOUR_NAME[a]}`);
    if (up.length) notes.push(`Its ${DTYPE_NAME[t]} do ${up.join(', ')}.`);
    if (down.length) notes.push(`Only ${down.join(', ')}.`);
  }
  if (type === 'shield') notes.push(`Braced from the front it takes ${Math.round(BRACE.pierce * DAMAGE.pierce.medium * 100)}% of arrow damage and ${Math.round(BRACE.slash * 100)}% of cuts, and impales a charging rider.`);
  if (def.charge) notes.push(`A charge from a full gallop hits ${def.charge.mult}× as hard and knocks foes flying, but a braced Spearman impales it.`);
  if (def.duel) notes.push(`Deals ${def.duel}× damage to commanders, Ghuls and elephants.`);
  if (def.atk?.minRange) notes.push('Cannot hit anything too close: keep a line in front of it.');
  const worst = Object.entries(DAMAGE).map(([d, row]) => [d, row[def.armor] ?? 1]).sort((a, b) => b[1] - a[1])[0];
  if (worst && worst[1] >= 1.2) notes.push(`Weakest to ${DTYPE_NAME[worst[0]]} (${Math.round(worst[1] * 100)}%).`);
  return notes;
}
function showInspect(type, card) {
  const box = $('inspect');
  const def = UNITS[type];
  const beats = Object.entries(COUNTERS).filter(([foe, l]) => l.includes(type) && UNITS[foe] && foe !== 'miner').map(([foe]) => foe);
  const fears = (COUNTERS[type] ?? []).filter((t) => UNITS[t] && t !== 'miner');
  box.innerHTML = '<header><strong></strong><span></span></header><dl class="inspect-stats"></dl><p class="inspect-desc"></p><div class="inspect-row good"><b>Strong against</b><div class="mini"></div></div><div class="inspect-row bad"><b>Countered by</b><div class="mini"></div></div><ul class="inspect-notes"></ul>';
  box.querySelector('strong').textContent = def.name;
  box.querySelector('header span').textContent = def.role;
  const stats = [['Cost', `${def.cost}`], ['Army', def.pop], ['Health', def.hp], ['Reach', def.ranged || (def.atk?.range ?? 0) > 120 ? def.atk.range : 'melee'], ['Armour', ARMOUR_NAME[def.armor] ?? def.armor]];
  box.querySelector('.inspect-stats').innerHTML = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  box.querySelector('.inspect-desc').textContent = def.desc + (def.ability && !def.ability.auto ? ` Ability (F): ${def.ability.name}.` : '');
  const fill = (row, list) => {
    const m = row.querySelector('.mini');
    if (!list.length) row.hidden = true;
    for (const t of list) {
      const fig = el('figure');
      const c = el('canvas');
      fig.append(c, Object.assign(el('figcaption'), { textContent: UNITS[t].name }));
      m.append(fig);
      portrait(c, t, { w: 34, h: 34, team: 'enemy', faction: S.game?.faction ?? 'ember' });
    }
  };
  fill(box.querySelector('.good'), beats);
  fill(box.querySelector('.bad'), fears);
  for (const n of unitNotes(type)) box.querySelector('.inspect-notes').append(Object.assign(el('li'), { textContent: n }));
  box.hidden = false;
  const r = card.getBoundingClientRect();
  const host = box.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
  box.style.left = `${Math.max(8, Math.min(window.innerWidth - box.offsetWidth - 8, r.left + r.width / 2 - box.offsetWidth / 2)) - host.left}px`;
  box.style.top = `${r.top - box.offsetHeight - 10 - host.top}px`;
}
function hideInspect() {
  $('inspect').hidden = true;
}

function trainUnit(type) {
  const g = S.game;
  if (!g || S.paused) return;
  audio.unlock();
  const res = g.train('player', type);
  if (res.ok) {
    audio.ui('buy');
    S.tips?.flag(`train-${type}`);
    return;
  }
  audio.ui('error');
  if (res.reason === 'gold') {
    restartAnim($('gold').parentElement, 'short');
    toast(`Not enough gold for a ${UNITS[type].name} (${UNITS[type].cost})`, 'warn');
  } else if (res.reason === 'pop') {
    toast(g.teams.player.research.done.has('barracks') ? 'Army limit reached' : 'Army limit reached. Build Barracks at the Forge (G) for +12', 'warn');
  } else if (res.reason === 'queue') toast('That queue is full', 'warn');
}

function setStance(stance) {
  const g = S.game;
  if (!g || S.paused) return;
  if (g.setStance('player', stance)) {
    audio.ui('click');
    S.tips?.flag(`stance-${stance}`);
  }
}

function toggleMiners() {
  const g = S.game;
  if (!g || S.paused) return;
  const team = g.teams.player;
  g.setMinerMode('player', team.minerMode === 'work' ? 'shelter' : 'work');
  audio.ui('click');
  toast(team.minerMode === 'shelter' ? 'Miners take shelter: they man the tower and work the inner vein' : 'Miners back to the veins');
}

for (const btn of document.querySelectorAll('[data-stance]')) btn.addEventListener('click', () => setStance(btn.dataset.stance));
$('miners-btn').addEventListener('click', toggleMiners);
$('forge-btn').addEventListener('click', () => toggleForge());
$('control-btn').addEventListener('click', () => commandLead());

function toggleForge(force) {
  if (!S.game) return;
  S.forgeOpen = force ?? !S.forgeOpen;
  $('forge').hidden = !S.forgeOpen;
  if (S.forgeOpen) {
    renderForge();
    S.tips?.flag('forge');
  }
  audio.ui('click');
}

function renderForge() {
  const g = S.game;
  const team = g.teams.player;
  const list = $('forge-list');
  if (!list._built || list._game !== g) {
    list.innerHTML = '';
    list._built = true;
    list._game = g;
    for (const r of RESEARCH) {
      if (r.needs && !team.allowed.has(r.needs)) continue;
      const b = el('button', 'tech');
      b.type = 'button';
      b.dataset.id = r.id;
      b.innerHTML = '<strong></strong><span></span><em></em><i></i>';
      b.querySelector('strong').textContent = r.name;
      b.querySelector('span').textContent = r.desc;
      b.addEventListener('click', () => {
        const res = g.research('player', r.id);
        if (res.ok) {
          audio.ui('buy');
          toast(`The Forge begins ${r.name}`, 'gold');
        } else {
          audio.ui('error');
          if (res.reason === 'gold') toast(`${r.name} needs ${r.cost} gold`, 'warn');
          if (res.reason === 'busy') toast('The Forge is already working', 'warn');
          if (res.reason === 'requires') toast(`Research ${RESEARCH.find((x) => x.id === r.after).name} first`, 'warn');
        }
        renderForge();
      });
      list.append(b);
    }
  }
  for (const b of list.children) {
    const r = RESEARCH.find((x) => x.id === b.dataset.id);
    const done = team.research.done.has(r.id);
    const active = team.research.active?.id === r.id;
    const check = g.canResearch('player', r.id);
    b.disabled = done || active || !check.ok;
    toggle(b, 'done', done);
    toggle(b, 'active', active);
    const em = b.querySelector('em');
    if (done) setText(em, 'Complete');
    else if (active) setText(em, `Working… ${Math.ceil(team.research.active.time - team.research.active.t)}s`);
    else if (check.reason === 'requires') setText(em, `Needs ${RESEARCH.find((x) => x.id === r.after).name}`);
    else setText(em, `${r.cost} gold · ${r.time}s · as much as ${Math.round((r.cost / UNITS.blade.cost) * 2) / 2} Swordsmen`);
    setWidth(b.querySelector('i'), active ? team.research.active.t / team.research.active.time : 0);
  }
}

// ------------------------------------------------------------------ commanding a soldier
function commandUnit(u) {
  const g = S.game;
  if (!g || !u || S.paused) return false;
  if (!g.control('player', u.id)) return false;
  S.tips?.flag('control');
  const def = UNITS[u.type];
  $('command').hidden = false;
  $('command-name').textContent = def.name;
  $('command-ability').textContent = def.ability ? def.ability.name : 'Dig / strike';
  portrait($('command-portrait'), u.type, { w: 64, h: 64 });
  return true;
}

function releaseCommand() {
  const g = S.game;
  if (!g || g.teams.player.controlled == null) return false;
  g.control('player', null);
  g.setInput('player', { move: 0, attack: false });
  $('command').hidden = true;
  return true;
}

function commandLead() {
  const g = S.game;
  if (!g) return;
  if (g.teams.player.controlled != null) {
    releaseCommand();
    return;
  }
  if (renderer.hover && !renderer.hover.dead) {
    commandUnit(renderer.hover);
    return;
  }
  const army = g.units.filter((u) => u.team === 'player' && !u.dead && u.def.combat);
  const pool = army.length ? army : g.units.filter((u) => u.team === 'player' && !u.dead && !u.sheltered);
  if (!pool.length) {
    toast('No soldiers to command', 'warn');
    return;
  }
  pool.sort((a, b) => b.x - a.x);
  commandUnit(pool[0]);
}

function cycleCommand() {
  const g = S.game;
  if (!g) return;
  const army = g.units.filter((u) => u.team === 'player' && !u.dead && u.def.combat).sort((a, b) => b.x - a.x);
  if (!army.length) return;
  const cur = army.findIndex((u) => u.id === g.teams.player.controlled);
  commandUnit(army[(cur + 1) % army.length]);
}

// ------------------------------------------------------------------ tutorial / field tips
function setupTips() {
  const g = S.game;
  const level = g.level;
  const flags = new Set();
  const queue = [];
  if (level?.tutorial) {
    queue.push(
      { id: 'intro', when: () => g.time > 1.5, doneOn: 'train-miner' },
      { id: 'blade', when: (t) => flags.has('train-miner') || t.since > 10, doneOn: 'train-blade' },
      { id: 'attack', when: () => g.count('player', 'blade') >= 4, doneOn: 'stance-attack' },
      { id: 'control', when: (t) => flags.has('stance-attack') || t.since > 70, doneOn: 'control' },
    );
  } else if (level?.tips) {
    level.tips.forEach((id, i) => queue.push({ id, when: (t) => (i === 0 ? g.time > 3 : t.since > 26) }));
  }
  if (!level?.tutorial) {
    if (!progress.seen.control) queue.push({ id: 'control', when: (t) => g.time > 50 && t.since > 20, once: true, doneOn: 'control', skip: () => flags.has('control') });
  }
  queue.push({ id: 'forge', when: () => g.teams.player.gold >= 520 && g.time > 30, once: true, doneOn: 'forge', skip: () => progress.seen.forge || flags.has('forge') });
  for (const item of queue) {
    if (item.id === 'hold') item.doneOn = 'stance-hold';
    if (item.id === 'control') item.doneOn = 'control';
  }
  S.tips = {
    queue,
    current: null,
    shownAt: 0,
    lastClose: 0,
    history: [], // tips shown this battle, for the replay button
    cursor: -1,
    flag(f) {
      flags.add(f);
      // Doing what the tip asks dismisses it.
      if (this.current?.doneOn === f) setTimeout(closeTip, 900);
    },
  };
}

function updateTips() {
  const T = S.tips;
  const g = S.game;
  if (!T || !settings.tips || !g || g.status !== 'playing') return;
  const now = performance.now() / 1000;
  // A tip stays until it is dismissed or done: no racing to read it mid-battle.
  if (T.current) return;
  const next = T.queue[0];
  if (!next) return;
  if (next.skip?.()) {
    T.queue.shift();
    return;
  }
  if (now - T.lastClose < 2.5) return;
  if (!next.when({ since: now - T.lastClose })) return;
  T.queue.shift();
  const tip = TIPS[next.id];
  if (!tip) return;
  if (next.once) {
    progress.seen[next.id] = true;
    saveProgress();
  }
  T.current = next;
  T.shownAt = now;
  if (!T.history.includes(next.id)) T.history.push(next.id);
  T.cursor = T.history.length - 1;
  openTip(next.id);
  audio.ui('star');
}

function openTip(id) {
  const tip = TIPS[id];
  if (!tip) return;
  $('tip-title').textContent = tip.title;
  $('tip-text').textContent = tip.text;
  $('tip').hidden = false;
  $('tip-replay').hidden = false;
  const T = S.tips;
  $('tip-prev').hidden = !T || T.history.length < 2;
}

// Show a tip now, ahead of the queue: the moment something happens is the moment to learn it.
// once: only ever once per player (it is remembered); otherwise once per battle.
function teach(id, { once = false } = {}) {
  const T = S.tips;
  if (!T || !settings.tips || !TIPS[id] || S.taught?.has(id)) return;
  if (once && progress.seen[id]) return;
  S.taught?.add(id);
  if (once) {
    progress.seen[id] = true;
    saveProgress();
  }
  T.queue.unshift({ id, when: () => true, doneOn: { shelter: 'shelter', holdArchers: 'stance-hold' }[id] });
  if (T.current && T.current.id !== id) closeTip();
  T.lastClose = 0;
}

// Reopen tips already shown this battle, newest first.
function replayTip(step = -1) {
  const T = S.tips;
  if (!T?.history.length) return;
  T.cursor = (T.cursor + step + T.history.length) % T.history.length;
  T.current = { id: T.history[T.cursor], replay: true };
  openTip(T.history[T.cursor]);
}

function closeTip() {
  if (!S.tips?.current) return;
  S.tips.current = null;
  S.tips.lastClose = performance.now() / 1000;
  $('tip').hidden = true;
}
$('tip-close').addEventListener('click', () => {
  audio.ui('click');
  closeTip();
});
$('tip-replay').addEventListener('click', () => {
  audio.ui('click');
  if (S.tips?.current) closeTip();
  else replayTip(0);
});
$('tip-prev').addEventListener('click', () => {
  audio.ui('click');
  replayTip(-1);
});

// ------------------------------------------------------------------ game events → UI
function handleUiEvents(events) {
  const g = S.game;
  for (const e of events) {
    switch (e.type) {
      case 'spawn':
        noteEncounter(g, e);
        // Riders appear and you have Spearmen: show how to stop a charge.
        if (e.team === 'enemy' && (e.utype === 'lancer' || e.utype === 'cataphract') && g.teams.player.allowed.has('shield')) teach('brace', { once: S.cfg.mode !== 'drill' && !g.level?.tips?.includes('brace') });
        break;
      case 'plan':
        // The enemy commits to its plan: the scouts give you a moment's warning.
        if (e.team === 'enemy') {
          announce('Scouts report', e.msg, 'warn');
          audio.ui('error');
        }
        break;
      case 'miners':
        if (e.team === 'player' && e.mode === 'shelter') {
          S.tips?.flag('shelter');
          setTimeout(() => S.game === g && teach('vein', { once: S.cfg.mode !== 'drill' }), 4000);
        }
        break;
      case 'shoot':
        // Enemy archers loose on your line for the first time: plant a banner out of their reach.
        if (e.team === 'enemy' && e.kind === 'arrow' && g.teams.player.allowed.has('archer')) teach('holdArchers', { once: S.cfg.mode !== 'drill' });
        break;
      case 'impale':
        if (e.team === 'player' && !S.taught?.has('impaled')) {
          S.taught?.add('impaled');
          toast('Impaled! A braced Spearman stops a charge cold', 'gold');
        }
        break;
      case 'script':
        if (e.msg) announce(e.msg, '', 'warn');
        if (e.raid) teach('shelter');
        break;
      case 'boss':
        if (e.utype === 'warlord') announce('The Ifrit', 'The fire djinn itself has taken the field', 'warn');
        break;
      case 'bossDown':
        if (UNITS[e.utype]?.commander) announce(`${UNITS[e.utype].name} withdraws`, 'The enemy commander is beaten and leaves the field', 'gold');
        else announce('The champion falls!', '', 'gold');
        break;
      case 'withdraw':
        if (e.team === 'enemy' && e.by === 'mubariz') toast(`A champion's duel: ${UNITS[e.utype].name} is beaten and withdraws`, 'gold');
        else if (g.bossId !== e.id) toast(`${UNITS[e.utype].name} is beaten and withdraws`, 'gold');
        if (e.team === 'enemy') bumpCounter('commanders');
        break;
      case 'death':
        if (e.team === 'enemy' && UNITS[e.utype]?.beast) bumpCounter('elephants');
        break;
      case 'heroes':
        announce(e.msg, e.sub ?? '', 'gold');
        S.input.jump = 420;
        if (e.rout) setTimeout(() => S.game === g && toast('The enemy army is breaking!', 'gold'), 1800);
        break;
      case 'wave':
        announce(`Wave ${e.n}`, e.n % 10 === 0 ? 'The Ifrit leads this one' : e.n % 5 === 0 ? 'Ghuls lead the charge' : `${e.size} warriors approach`, 'warn');
        break;
      case 'underAttack':
        if (e.team === 'player') {
          toast(e.miners ? 'Your miners are under attack!' : 'The fortress is under attack!', 'warn');
          if (!e.miners) restartAnim($('fort-player'), 'flash');
        }
        break;
      case 'fortStage':
        if (e.team === 'player') {
          const msg = ['', 'The walls are cracking', 'Fire on the walls!', 'The walls are breached!', 'The citadel is about to fall!'][e.stage];
          toast(e.stage >= 3 && S.game?.teams.player.minerMode === 'work' ? `${msg} Shelter the miners to work the inner vein.` : msg, 'warn');
          restartAnim($('fort-player'), 'flash');
        } else if (e.stage >= 3) {
          toast(e.stage === 3 ? 'The enemy walls are breached!' : 'The enemy stronghold is about to fall!', 'gold');
        }
        break;
      case 'researchDone':
        if (e.team === 'player') toast(`${RESEARCH.find((r) => r.id === e.id).name} complete`, 'gold');
        break;
      case 'controlLost':
        if (e.team === 'player') {
          $('command').hidden = true;
          toast('Your commanded soldier has fallen', 'warn');
          S.mouse.attack = false;
        }
        break;
      case 'release':
        if (e.team === 'player') $('command').hidden = true;
        break;
      case 'mineDepleted':
        if (Math.abs(e.x - (g.teams.player.fortress?.x ?? 0)) < g.width / 2) toast('A gold vein near your fortress has run dry. Push for the centre mine!', 'gold');
        break;
      case 'trained':
        if (e.team === 'player' && cardEls[e.utype]) restartAnim(cardEls[e.utype].b, 'trained');
        break;
      case 'end':
        onBattleEnd(e.status);
        break;
      default:
        break;
    }
  }
}

// Lifetime tallies for achievements, checked as they change.
function bumpCounter(key, n = 1) {
  if (S.game?.cheated) return;
  progress.counters[key] = (progress.counters[key] ?? 0) + n;
  announceAchievements(checkAchievements(progress));
  saveProgress();
}

function announceAchievements(ids) {
  ids.forEach((id, i) => {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a) return;
    setTimeout(() => {
      audio.ui('chime');
      const reward = rewardOf(id);
      toast(`Achievement: ${a.name}${reward ? ` · unlocked ${reward}` : ''}`, 'gold');
    }, i * 900);
  });
  return ids;
}

function onBattleEnd(status) {
  const g = S.game;
  S.endReal = performance.now();
  S.timeScale = 0.3;
  releaseCommand();
  closeTip();
  toggleForge(false);
  const loser = status === 'victory' ? g.teams.enemy.fortress : g.teams.player.fortress;
  if (loser) S.input.jump = loser.x;
  setTimeout(() => {
    if (S.game === g) audio.playMusic(status === 'victory' ? 'victory' : 'defeat');
  }, 700);
}

function showResult() {
  const g = S.game;
  S.resultShown = true;
  const victory = g.status === 'victory';
  const score = g.snapshotScore();
  const card = $('modal-result').querySelector('.result');
  card.classList.toggle('victory', victory);
  card.classList.toggle('defeat', !victory);
  const cfg = S.cfg;
  const level = g.level;
  let stars = 0;
  let note = '';
  const next = $('result-next');
  next.hidden = false;
  if (g.cheated) {
    $('result-kicker').textContent = 'Cheats were used: nothing from this battle is recorded';
    stars = 0;
    if (cfg.mode === 'campaign') {
      next.hidden = !victory;
      next.textContent = CAMPAIGN.some((l) => l.id === level.id + 1) ? 'Next battle' : 'Finish';
    } else next.textContent = cfg.mode === 'skirmish' ? 'New skirmish' : 'Try again';
  } else if (cfg.mode === 'drill') {
    $('result-kicker').textContent = `Practice drill · ${level.lesson}`;
    next.textContent = 'Back to drills';
    note = victory ? 'Drill complete. Drills record nothing, so run them as often as you like.' : 'Try again: the drill restarts in a moment with Retry.';
  } else if (cfg.mode === 'campaign') {
    $('result-kicker').textContent = `Battle ${level.id} · ${level.name}`;
    if (victory) {
      const prev = progress.stars[level.id] ?? 0;
      progress.honours ??= {};
      const won = campaignStars(level, g, progress.honours[level.id]);
      progress.honours[level.id] = won.merged;
      stars = 1 + won.now.filter(Boolean).length;
      progress.stars[level.id] = Math.max(prev, won.stars);
      saveProgress();
      const nextLvl = CAMPAIGN.find((l) => l.id === level.id + 1);
      next.textContent = nextLvl ? 'Next battle' : 'Finish';
      if (nextLvl?.unlock && nextLvl.unlock !== level.unlock && !prev) note = `Unlocked: ${nextLvl.name}, with the ${UNITS[nextLvl.unlock].name}.`;
      else if (!nextLvl) note = 'The Ifrit is sealed and the wells run clear. Ridgefront stands.';
      if (won.stars > stars) note += `${note ? ' ' : ''}Honours from earlier attempts still count: ${won.stars} stars in all.`;
    } else {
      next.hidden = true;
      note = defeatHint(g);
    }
  } else if (cfg.mode === 'skirmish') {
    $('result-kicker').textContent = `Skirmish · ${g.map.name} · ${g.difficulty.name}`;
    if (victory) {
      progress.skirmish[g.difficulty.id] = (progress.skirmish[g.difficulty.id] ?? 0) + 1;
      saveProgress();
      stars = 1 + (score.fortress >= 0.5 ? 1 : 0) + (score.time <= 720 ? 1 : 0);
    } else note = defeatHint(g);
    next.textContent = 'New skirmish';
  } else {
    const waves = Math.max(0, score.wave - 1);
    $('result-kicker').textContent = `Last Stand · ${g.map.name}`;
    const best = progress.survivalBest;
    if (waves > best) {
      progress.survivalBest = waves;
      saveProgress();
      note = best ? `New record! Previous best: wave ${best}.` : 'A new record.';
    } else note = `Your best: wave ${best}.`;
    stars = waves >= 15 ? 3 : waves >= 8 ? 2 : waves >= 3 ? 1 : 0;
    next.textContent = 'Try again';
  }
  const team = g.teams.player;
  const recorded = !g.cheated && cfg.mode !== 'drill';
  if (recorded && team.stats.blows) progress.counters.blows = (progress.counters.blows ?? 0) + team.stats.blows;
  const earned = !recorded ? [] : announceAchievements(checkAchievements(progress, {
    mode: cfg.mode, levelId: level?.id, victory, fortFrac: score.fortress, mined: score.mined,
    researched: team.research.done.size, available: researchAvailable(team.allowed),
    faction: g.faction, difficulty: g.difficulty.id, wave: score.wave, lost: team.stats.lost, muster: !!cfg.muster,
  }));
  saveProgress();
  if (earned.length) note += `${note ? ' ' : ''}Achievement${earned.length > 1 ? 's' : ''}: ${earned.map((id) => ACHIEVEMENTS.find((a) => a.id === id).name).join(', ')}. See the Armoury.`;
  $('result-title').textContent = cfg.mode === 'survival' ? `${Math.max(0, score.wave - 1)} waves held` : victory ? 'Victory' : 'Defeat';
  const starBox = $('result-stars');
  starBox.innerHTML = '';
  const showStars = victory || cfg.mode === 'survival';
  starBox.hidden = !showStars;
  for (let i = 0; i < 3; i++) {
    const s = el('span', `star${i < stars ? ' on' : ''}`);
    s.style.animationDelay = `${0.35 + i * 0.28}s`;
    starBox.append(s);
    if (i < stars) setTimeout(() => audio.ui('star'), 350 + i * 280);
  }
  // The honours of a campaign battle, ticked or not, with how close you came.
  const honBox = $('result-honours');
  honBox.innerHTML = '';
  honBox.hidden = !(cfg.mode === 'campaign' && level?.honours && !g.cheated);
  if (!honBox.hidden) {
    honBox.append(honourItem('Victory', victory));
    for (const h of level.honours) {
      const pr = honourProgress(h, g);
      const met = victory && pr.met;
      const detail = h.kind === 'relief' ? (g.relief ? `relief came ${{ time: 'on time', crisis: 'early, as your walls failed', assault: 'early, as their walls broke' }[g.relief.by]}` : 'no relief came')
        : pr.have != null ? `${pr.have}${pr.unit ?? ''} of ${pr.at === 'most' ? 'at most ' : ''}${pr.need}${pr.unit ?? ''}` : '';
      honBox.append(honourItem(h.text, met, detail));
    }
  }
  const extra = [team.stats.vein >= 1 ? `vein ${Math.round(team.stats.vein)}` : '', team.stats.spoils ? `spoils ${team.stats.spoils}` : ''].filter(Boolean).join(' · ');
  const stats = [
    ['Time', fmtTime(score.time)],
    ['Enemies slain', score.kills],
    ['Gold earned', `${score.mined + Math.round(team.stats.vein) + team.stats.spoils}${extra ? `<small>mined ${score.mined} · ${extra}</small>` : ''}`],
    ['Soldiers raised', score.trained],
    ['Soldiers lost', score.lost],
    cfg.mode === 'survival' ? ['Wave reached', score.wave] : ['Fortress', `${Math.round(score.fortress * 100)}%`],
  ];
  $('result-stats').innerHTML = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('result-note').textContent = note;
  $('modal-result').hidden = false;
  (next.hidden ? $('modal-result').querySelector('[data-act="restart"]') : next).focus();
}

function defeatHint(g) {
  const p = g.teams.player;
  if (p.stats.mined < g.time * 4) return 'Tip: more miners early on means a bigger army later. Aim for 6–8.';
  if (p.stats.trained < 12) return 'Tip: keep every training queue busy. Gold in the bank does not fight.';
  return 'Tip: hold near your walls until your army is bigger than theirs, then press E to attack together. Mangonels crack walls from beyond the reach of the tower.';
}

// ------------------------------------------------------------------ HUD refresh
const H = {
  gold: $('gold'),
  pop: $('pop'),
  popBox: document.querySelector('.pop'),
  income: $('income'),
  miners: $('miner-count'),
  clock: $('clock'),
  cheatBadge: $('cheat-badge'),
  relief: $('relief-chip'),
  veinRate: $('vein-rate'),
  spoilsRate: $('spoils-rate'),
  fortP: document.querySelector('#fort-player .meter i'),
  fortPLag: document.querySelector('#fort-player .meter b'),
  fortE: document.querySelector('#fort-enemy .meter i'),
  fortELag: document.querySelector('#fort-enemy .meter b'),
  fortEName: document.querySelector('#fort-enemy .fort-name'),
  minersBtn: $('miners-btn'),
  minersLabel: $('miners-label'),
  forgeBtn: $('forge-btn'),
  forgeProg: $('forge-progress'),
  cmdHp: $('command-hp'),
  cmdCd: $('command-cd'),
  cmdAbility: document.querySelector('.command-ability'),
  stances: [...document.querySelectorAll('[data-stance]')],
  controlBtn: $('control-btn'),
};

// The training tray: one chip per unit type in training, in the order you queued them,
// with a portrait, how many are waiting, and a ring that fills as the next one is raised.
const trayChips = new Map();
let trayOrder = 0;
function updateTrainTray(team) {
  const tray = $('train-tray');
  for (const type of S.lineup ?? []) {
    const q = team.queues[type];
    const def = UNITS[type];
    let chip = trayChips.get(type);
    if (q.count > 0 && (!chip || chip.leaving)) {
      if (chip) chip.el.remove();
      const elc = el('div', 'train-chip');
      elc.title = `${def.name} in training. Right-click to cancel one.`;
      elc.innerHTML = '<span class="ring"><canvas></canvas></span><b class="count"></b><small class="eta"></small>';
      elc.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (S.game?.cancel('player', type)) audio.ui('click');
      });
      chip = { el: elc, ring: elc.querySelector('.ring'), count: elc.querySelector('.count'), eta: elc.querySelector('.eta'), order: trayOrder++, leaving: false };
      trayChips.set(type, chip);
      tray.append(elc);
      portrait(elc.querySelector('canvas'), type, { w: 34, h: 34 });
      restartAnim(elc, 'arrive');
    }
    if (!chip) continue;
    if (q.count === 0) {
      if (!chip.leaving) {
        chip.leaving = true;
        chip.el.classList.add('leave');
        const gone = chip;
        setTimeout(() => {
          if (trayChips.get(type) === gone) {
            gone.el.remove();
            trayChips.delete(type);
          }
        }, 380);
      }
      continue;
    }
    const frac = Math.min(1, q.t / def.train);
    chip.ring.style.setProperty('--p', `${(frac * 360).toFixed(1)}deg`);
    setText(chip.count, q.count > 1 ? `×${q.count}` : '');
    setText(chip.eta, `${Math.max(0, Math.ceil(def.train - q.t))}s`);
  }
  // Keep the chips in the order they were first queued.
  const live = [...trayChips.values()].filter((c) => !c.leaving).sort((a, b) => a.order - b.order);
  live.forEach((c, i) => {
    if (c.el.style.order !== String(i)) c.el.style.order = String(i);
  });
}

function resetTrainTray() {
  for (const c of trayChips.values()) c.el.remove();
  trayChips.clear();
}

function updateHud(dt) {
  const g = S.game;
  const team = g.teams.player;
  const gold = Math.floor(team.gold);
  if (H.gold._v != null && gold > Number(H.gold._v) + 5) restartAnim(H.gold.parentElement, 'pulse');
  setText(H.gold, String(gold));
  const pop = g.popUsed('player');
  setText(H.pop, `${pop}/${team.popCap}`);
  toggle(H.popBox, 'full', pop >= team.popCap);
  // Income: gold mined, dug from the inner vein and taken as spoils over the last 30 s,
  // extrapolated per minute, plus the stipend.
  const st = team.stats;
  S.incomeLog.push([g.time, st.mined, st.vein, st.spoils]);
  while (S.incomeLog.length > 2 && g.time - S.incomeLog[0][0] > 30) S.incomeLog.shift();
  const [t0, m0, v0, s0] = S.incomeLog[0];
  const span = Math.max(30, g.time - t0);
  const rate = { mined: ((st.mined - m0) / span) * 60, vein: ((st.vein - v0) / span) * 60, spoils: ((st.spoils - s0) / span) * 60, stipend: team.passive * team.incomeMult * 60 };
  const perMin = Math.round(rate.mined + rate.vein + rate.spoils + rate.stipend);
  S.rate = rate;
  setText(H.income, `+${perMin}/min`);
  // Where the gold comes from: shown beside the miners when the siege economy is at work.
  const showVein = team.minerMode === 'shelter' || rate.vein >= 1;
  if (H.veinRate.hidden === showVein) H.veinRate.hidden = !showVein;
  if (showVein) setText(H.veinRate, `vein +${Math.round(rate.vein)}`);
  const showSpoils = rate.spoils >= 1;
  if (H.spoilsRate.hidden === showSpoils) H.spoilsRate.hidden = !showSpoils;
  if (showSpoils) setText(H.spoilsRate, `spoils +${Math.round(rate.spoils)}`);
  S.hud.ledgerT = (S.hud.ledgerT ?? 0) - dt;
  if (S.hud.ledgerT <= 0) {
    S.hud.ledgerT = 0.5;
    H.income.title = `Gold per minute, over the last 30 seconds:\n  Deposits (working miners): +${Math.round(rate.mined)}\n  Inner vein (sheltered miners, 0.8 a second each): +${Math.round(rate.vein)}\n  Spoils (enemies fallen in your third of the field, a fifth of their cost): +${Math.round(rate.spoils)}\n  Stipend: +${Math.round(rate.stipend)}`;
    const sheltered = team.fortress?.sheltered ?? 0;
    H.minersBtn.title = team.minerMode === 'shelter'
      ? `Miners (R) are sheltered: ${sheltered} work the inner vein (+${Math.round(sheltered * 0.8 * team.mods.carry * team.incomeMult * 60)} gold a minute) and add ${Math.floor(sheltered / 3)} tower arrow${Math.floor(sheltered / 3) === 1 ? '' : 's'}. Press R to send them back to the deposits.`
      : 'Miners (R): shelter them in the citadel when raiders come. Inside they are safe, man the tower (an arrow for every three) and keep earning from the inner vein, at about a third of the pay.';
  }
  // Relief on its way: count down to the hero's arrival.
  const ally = g.level?.allies?.[0];
  const reliefOn = !!ally && S.cfg.mode === 'campaign' && !g.relief && g.status === 'playing' && ally.t != null;
  if (H.relief.hidden === reliefOn) H.relief.hidden = !reliefOn;
  if (reliefOn) {
    setText(H.relief, `${UNITS[ally.hero].name.split(' ')[0]} in ${fmtTime(Math.max(0, ally.t - g.time))}`);
    H.relief.title = reliefText(g.level, UNITS[ally.hero].name);
  }
  const working = g.units.filter((u) => u.team === 'player' && u.type === 'miner' && !u.sheltered).length;
  const total = g.count('player', 'miner');
  setText(H.miners, team.minerMode === 'shelter' ? `${total} sheltered` : `${working}`);
  setText(H.clock, fmtTime(g.status === 'playing' ? g.time : g.endTime));
  if (H.cheatBadge.hidden === !!g.cheated) H.cheatBadge.hidden = !g.cheated;

  const pf = team.fortress;
  if (pf) {
    setWidth(H.fortP, pf.hp / pf.maxHp);
    setWidth(H.fortPLag, pf.hp / pf.maxHp);
  }
  const ef = g.teams.enemy.fortress;
  if (ef) {
    setWidth(H.fortE, ef.hp / ef.maxHp);
    setWidth(H.fortELag, ef.hp / ef.maxHp);
  } else if (g.wave) {
    const left = Math.max(0, g.wave.next - g.time);
    setText(H.fortEName, g.wave.n ? `Wave ${g.wave.n} · next in ${Math.ceil(left)}s` : `First wave in ${Math.ceil(left)}s`);
    setWidth(H.fortE, 1 - left / 60);
    setWidth(H.fortELag, 1 - left / 60);
  }

  updateTrainTray(team);
  for (const [type, c] of Object.entries(cardEls)) {
    const def = UNITS[type];
    const q = team.queues[type];
    c.queue.hidden = q.count === 0;
    setText(c.queue, String(q.count));
    setWidth(c.progress, q.count ? q.t / def.train : 0);
    toggle(c.b, 'poor', team.gold < def.cost);
    toggle(c.b, 'capped', team.gold >= def.cost && pop + def.pop > team.popCap);
    // Short of gold: when it will be affordable, from steady income (spoils are not counted on).
    const steady = ((S.rate?.mined ?? 0) + (S.rate?.vein ?? 0) + (S.rate?.stipend ?? 0)) / 60;
    const wait = team.gold < def.cost && steady > 0.05 ? Math.ceil((def.cost - team.gold) / steady) : 0;
    setText(c.eta, wait && wait < 600 ? `${wait}s` : '');
  }
  for (const b of H.stances) {
    const on = b.dataset.stance === team.stance;
    toggle(b, 'active', on);
    if (b.getAttribute('aria-checked') !== String(on)) b.setAttribute('aria-checked', on);
  }
  setText(H.minersLabel, team.minerMode === 'work' ? 'Mining' : 'Sheltered');
  toggle(H.minersBtn, 'on', team.minerMode === 'shelter');
  const active = team.research.active;
  setWidth(H.forgeProg, active ? active.t / active.time : 0);
  const affordable = !active && RESEARCH.some((r) => g.canResearch('player', r.id).ok);
  toggle(H.forgeBtn, 'ready', affordable);
  toggle(H.forgeBtn, 'on', S.forgeOpen);
  toggle(H.controlBtn, 'on', team.controlled != null);

  if (S.forgeOpen) {
    S.forgeT -= dt;
    if (S.forgeT <= 0) {
      S.forgeT = 0.25;
      renderForge();
    }
  }

  const cu = team.controlled != null ? g.unitMap.get(team.controlled) : null;
  if (cu) {
    setWidth(H.cmdHp, cu.hp / cu.maxHp);
    const ab = cu.def.ability;
    if (ab && ab.cd > 0) {
      const frac = 1 - Math.max(0, cu.abilityCd) / ab.cd;
      setWidth(H.cmdCd, frac);
      toggle(H.cmdAbility, 'ready', frac >= 1);
    } else {
      setWidth(H.cmdCd, ab ? (cu.braced ? 1 : 0) : 0);
      toggle(H.cmdAbility, 'ready', !!cu.braced);
    }
  }
}

// ------------------------------------------------------------------ music intensity
function updateIntensity(dt) {
  S.intensityT -= dt;
  if (S.intensityT > 0) return;
  S.intensityT = 0.5;
  const g = S.game;
  let fighting = 0;
  for (const u of g.units) if (u.def.combat && u.atk && !u.dead) fighting++;
  let I = Math.min(1, fighting / 12);
  if (g.time - g.teams.player.underAttackT < 8) I = Math.max(I, 0.75);
  if (g.bossId && g.unitMap.has(g.bossId)) I = Math.max(I, 0.9);
  if (g.teams.player.stance === 'attack') I = Math.max(I, 0.4);
  if (g.time < 25) I = Math.min(I, 0.2);
  audio.setIntensity(I);
}

// ------------------------------------------------------------------ input
function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
}

function inBattle() {
  return !!S.game && !S.paused && !S.menu && S.game.status === 'playing';
}

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  const p = canvasPoint(e);
  S.mouse.pointerType = e.pointerType;
  S.mouse.x = p.x;
  S.mouse.y = p.y;
  if (!inBattle()) return;
  if (e.button === 1) e.preventDefault();
  if (e.button === 2) return;
  canvas.setPointerCapture(e.pointerId);
  S.mouse.down = true;
  S.mouse.dragging = false;
  S.mouse.startX = p.x;
  S.mouse.startCam = renderer.cam.target;
  const g = S.game;
  if (g.teams.player.controlled != null && e.button === 0 && e.pointerType === 'mouse') S.mouse.attack = true;
});

canvas.addEventListener('pointermove', (e) => {
  const p = canvasPoint(e);
  S.mouse.x = p.x;
  S.mouse.y = p.y;
  S.mouse.inside = true;
  S.mouse.pointerType = e.pointerType;
  if (!S.game) return;
  const commanding = S.game.teams.player.controlled != null;
  if (S.mouse.down && !commanding) {
    const dx = p.x - S.mouse.startX;
    if (Math.abs(dx) > 6) S.mouse.dragging = true;
    if (S.mouse.dragging) {
      renderer.cam.target = S.mouse.startCam - dx / renderer.view.scale;
      canvas.classList.add('dragging');
    }
  }
});

canvas.addEventListener('pointerup', (e) => {
  const g = S.game;
  const wasDrag = S.mouse.dragging;
  S.mouse.down = false;
  S.mouse.dragging = false;
  S.mouse.attack = false;
  canvas.classList.remove('dragging');
  if (!g || !inBattle() || e.button !== 0) return;
  const p = canvasPoint(e);
  if (wasDrag) return;
  if (g.teams.player.controlled == null) {
    const u = renderer.pick(p.x, p.y);
    if (u) commandUnit(u);
  } else if (e.pointerType !== 'mouse') {
    // A tap while commanding strikes once.
    g.setInput('player', { attack: true });
    setTimeout(() => S.game === g && g.setInput('player', { attack: false }), 120);
  }
});

canvas.addEventListener('dblclick', (e) => {
  const g = S.game;
  if (!inBattle() || g.teams.player.controlled == null) return;
  const p = canvasPoint(e);
  const u = renderer.pick(p.x, p.y);
  if (u && u.id !== g.teams.player.controlled) commandUnit(u);
});

canvas.addEventListener('pointerleave', () => {
  S.mouse.inside = false;
  renderer.hover = null;
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!inBattle()) return;
  const p = canvasPoint(e);
  const x = renderer.screenToWorld(p.x, p.y).x;
  S.game.setHoldX('player', x);
  audio.ui('click');
  S.tips?.flag('stance-hold');
});

canvas.addEventListener('wheel', (e) => {
  if (!S.game || S.menu) return;
  e.preventDefault();
  if (S.game.teams.player.controlled != null) return;
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  renderer.cam.target += d * 1.1;
}, { passive: false });

minimap.addEventListener('pointerdown', (e) => {
  if (!S.game) return;
  const r = minimap.getBoundingClientRect();
  const jump = (ev) => {
    S.input.jump = clamp((ev.clientX - r.left) / r.width, 0, 1) * S.game.width;
  };
  jump(e);
  const move = (ev) => jump(ev);
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
});

for (const b of document.querySelectorAll('[data-touch]')) {
  const k = b.dataset.touch;
  const set = (on) => {
    if (k === 'left' || k === 'right' || k === 'attack') S.touch[k] = on;
  };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    set(true);
    if (k === 'ability') S.game?.setInput('player', { ability: true });
    if (k === 'release') releaseCommand();
  });
  b.addEventListener('pointerup', () => set(false));
  b.addEventListener('pointerleave', () => set(false));
  b.addEventListener('pointercancel', () => set(false));
}

window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.target.closest?.('input, select, textarea')) return;
  const code = e.code;
  const g = S.game;

  if (!g) {
    if (code === 'Escape' && S.menu && S.menu !== 'title') showMenu('title');
    return;
  }
  if (S.briefing) {
    if (code === 'Enter' || code === 'Space' || code === 'Escape') {
      e.preventDefault();
      $('modal-brief').querySelector('.cta').click();
    }
    return;
  }
  if (S.resultShown) return;
  if (!$('modal-cheats').hidden) {
    if (code === 'Escape' || code === 'Backquote') closeCheats();
    return;
  }
  if (code === 'Backquote' && settings.cheats) {
    e.preventDefault();
    openCheats();
    return;
  }
  if (S.menu) {
    if (code === 'Escape') goBack();
    return;
  }
  if (code === 'Escape') {
    e.preventDefault();
    if (S.paused) pause(false);
    else if (S.forgeOpen) toggleForge(false);
    else if (!releaseCommand()) pause(true);
    return;
  }
  if (code === 'KeyP') {
    pause(!S.paused);
    return;
  }
  if (code === 'KeyM') {
    $('sound-btn').click();
    return;
  }
  if (S.paused || g.status !== 'playing') return;

  const commanding = g.teams.player.controlled != null;
  if (/^Digit[1-8]$/.test(code) || /^Numpad[1-8]$/.test(code)) {
    const type = S.lineup?.[Number(code.slice(-1)) - 1];
    if (type && g.teams.player.allowed.has(type)) {
      if (e.shiftKey) g.cancel('player', type) && audio.ui('click');
      else trainUnit(type);
    }
    return;
  }
  switch (code) {
    case 'KeyQ':
      setStance('defend');
      return;
    case 'KeyW':
      if (!commanding || !e.repeat) setStance('hold');
      return;
    case 'KeyE':
      setStance('attack');
      return;
    case 'KeyR':
      if (!e.repeat) toggleMiners();
      return;
    case 'KeyG':
      if (!e.repeat) toggleForge();
      return;
    case 'KeyC':
      if (!e.repeat) commandLead();
      return;
    case 'Tab':
      e.preventDefault();
      cycleCommand();
      return;
    case 'KeyF':
      if (commanding && !e.repeat) g.setInput('player', { ability: true });
      return;
    case 'Space':
      e.preventDefault();
      if (!commanding && !e.repeat) {
        const army = g.units.filter((u) => u.team === 'player' && u.def.combat);
        const front = army.length ? Math.max(...army.map((u) => u.x)) : g.defendLine(g.teams.player);
        S.input.jump = front;
      }
      break;
    default:
      break;
  }
  S.keys.add(code);
});
window.addEventListener('keyup', (e) => S.keys.delete(e.code));
window.addEventListener('blur', () => {
  S.keys.clear();
  S.mouse.attack = false;
  if (S.game && S.game.status === 'playing' && !S.paused && !S.briefing) pause(true);
});
window.addEventListener('resize', () => renderer.resize());
document.addEventListener('pointerdown', () => {
  audio.unlock();
  if (!S.game && audio.music.mode !== 'menu') audio.playMusic('menu');
}, { capture: true });

function readControls(dt) {
  const g = S.game;
  const team = g.teams.player;
  const k = S.keys;
  const left = k.has('KeyA') || k.has('ArrowLeft') || S.touch.left;
  const right = k.has('KeyD') || k.has('ArrowRight') || S.touch.right;
  if (team.controlled != null) {
    S.input.pan = 0;
    const aimX = S.mouse.inside && S.mouse.pointerType === 'mouse' ? renderer.screenToWorld(S.mouse.x, S.mouse.y).x : null;
    g.setInput('player', {
      move: (right ? 1 : 0) - (left ? 1 : 0),
      attack: k.has('Space') || S.mouse.attack || S.touch.attack,
      aimX,
    });
  } else {
    let pan = (right ? 1 : 0) - (left ? 1 : 0);
    if (settings.edge && S.mouse.inside && !S.mouse.down && S.mouse.pointerType === 'mouse') {
      const w = canvas.clientWidth;
      if (S.mouse.x < 26) pan = -1;
      else if (S.mouse.x > w - 26) pan = 1;
    }
    S.input.pan = pan;
  }
  // Hover highlight and tag.
  const tag = $('hover-tag');
  if (team.controlled == null && S.mouse.inside && !S.mouse.dragging && S.mouse.pointerType === 'mouse') {
    const u = renderer.pick(S.mouse.x, S.mouse.y);
    renderer.hover = u;
    toggle(canvas, 'can-command', !!u);
    if (u) {
      const s = depth(u.z);
      const pt = renderer.worldToScreen(u.x, laneY(u.z) - u.def.height * s - 16);
      tag.hidden = false;
      tag.style.left = `${pt.x}px`;
      tag.style.top = `${pt.y}px`;
      setText(tag, `${unitName(u.type, g, u.team)} · click to command`);
    } else tag.hidden = true;
  } else {
    renderer.hover = null;
    tag.hidden = true;
    toggle(canvas, 'can-command', false);
  }
  toggle(canvas, 'commanding', team.controlled != null);
  void dt;
}

// ------------------------------------------------------------------ frame loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    if (S.game) battleFrame(dt);
    else if (S.attract) attractFrame(dt);
  } catch (err) {
    console.error(err);
  }
  requestAnimationFrame(frame);
}

function listener() {
  return { x: renderer.cam.x + renderer.view.w / 2, w: renderer.view.w };
}

function battleFrame(dt) {
  const g = S.game;
  const running = !S.paused && !S.menu;
  if (running) {
    readControls(dt);
    if (S.endReal != null) {
      const since = (performance.now() - S.endReal) / 1000;
      S.timeScale = since < 1.4 ? 0.3 : Math.min(1, 0.3 + (since - 1.4) * 0.6);
      if (since > 3.8 && !S.resultShown) showResult();
    }
    g.tick(dt * S.timeScale * (S.game ? settings.speed * (S.cheatSpeed ?? 1) : 1));
  } else {
    S.input.pan = 0;
  }
  const events = g.drainEvents();
  if (events.length) {
    renderer.handleEvents(events);
    audio.handleEvents(events, listener());
    handleUiEvents(events);
  }
  renderer.render(g, running ? dt * (S.endReal != null ? Math.max(0.4, S.timeScale) : 1) : 0, S.input);
  const dpr = DPR();
  const mw = minimap.clientWidth;
  const mh = minimap.clientHeight;
  if (mw && (minimap.width !== Math.round(mw * dpr) || minimap.height !== Math.round(mh * dpr))) {
    minimap.width = Math.round(mw * dpr);
    minimap.height = Math.round(mh * dpr);
  }
  if (mw) {
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderer.drawMinimap(mctx, g, mw, mh);
  }
  updateHud(dt);
  if (running) {
    updateTips();
    updateIntensity(dt);
  }
}

function attractFrame(dt) {
  const g = S.attract;
  g.tick(dt);
  const events = g.drainEvents();
  if (events.length) {
    renderer.handleEvents(events);
    audio.handleEvents(events, listener(), { attract: true });
  }
  renderer.render(g, dt, null);
  if (g.status !== 'playing' || g.time > 300) {
    S.attractEnd += dt;
    if (S.attractEnd > 6) startAttract();
  }
}

// ------------------------------------------------------------------ boot
async function boot() {
  applySettings();
  renderer.resize();
  await renderer.load();
  app.dataset.screen = 'menu';
  startAttract();
  renderer.resize();
  showMenu('title');
  $('loading').classList.add('done');
  setTimeout(() => $('loading').remove(), 700);
  requestAnimationFrame(frame);
}

// Handy for poking at a battle from the dev console.
window.ridgefront = { S, renderer, audio };

boot();
