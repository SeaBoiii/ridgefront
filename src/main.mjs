// Ridgefront: menus, HUD, input and the frame loop. The simulation lives in sim/,
// drawing in render/, and sound in audio.mjs; this file wires them together.
import { createAtlas, actPlace, isTale } from './atlas.mjs';
import { UNITS, SHORT_NAME, CORE_TRAINABLE, TRAINABLE, COMBAT_TYPES, RESEARCH, ALL_RESEARCH, MAPS, DIFFICULTIES, CAMPAIGN, ACTS, CORE_LEVELS, TIPS, FACTIONS, HERO_TYPES, MUSTER_POOL, MUSTER_SLOTS, DRILLS, DAMAGE, BRACE, unitName, levelNo, prevLevel, nextLevel } from './data.mjs';
import { campaignStars, honourProgress, reliefText } from './honours.mjs';
import { objectiveStatus, objectiveSummary, OBJECTIVE_NAME, trapRiders } from './sim/objectives.mjs';
import { PRESETS, presetOf, dailyChallenge, recentDays, utcDay, recordDaily, dailyRecord, VANGUARD_CAP } from './challenges.mjs';
import { PALETTES, EMBLEMS, BANNERS, CLOTHS, COATS, ACHIEVEMENTS, rewardOf, unlocked as isUnlocked, checkAchievements, researchAvailable, applyPalette, validCosmetics } from './meta.mjs';
import { HISTORY, BATTLES } from './history.mjs';
import { Game, SIEGE_HOUR, QUEUE_MAX, MEND } from './sim/game.mjs';
import { ReplayRecorder, ReplayPlayer, encodeReplay, decodeReplay, battleReceipt, sameRules } from './sim/replay.mjs';
import { LockstepSession } from './net/lockstep.mjs';
import { createHostPeer, createGuestPeer, rtcAvailable } from './net/rtc.mjs';
import { GamepadInput } from './input/gamepad.mjs';
import { COUNTERS } from './sim/ai.mjs';
import { Renderer, laneY, depth } from './render/renderer.mjs';
import { Governor, STEPS } from './render/quality.mjs';
import { frameOf, drawPortrait, drawRank, drawUnit, newVis, stepVis } from './render/rig.mjs';
import { drawStandard } from './render/banner.mjs';
import { SPEAKERS, speechesFor, speechWords, speechTiming, interludeFor } from './speeches.mjs';
import { createRoad } from './road.mjs';
import { TIMELINE, mapPoint, spreadPins } from './timeline.mjs';
import { TRIALS, trialOf } from './trials.mjs';
import { FIELD_SCHOOL, fieldItem, reachedBattle, learnedLevel, controlsFor, introducedAt } from './fieldschool.mjs';
import { DOCTRINES, GAMBITS, RESOLVE_ORDERS, VETERAN_TRAITS, CAMPAIGN_DIFFS, PLAYER_FACTIONS, LAST_STAND_FOES, veteranRank, updateVeteransAfterBattle } from './council.mjs';
import { VOICED } from './voice-manifest.mjs';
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
      store.failed = false;
      return true;
    } catch {
      // Private mode or a full disk: say so once, rather than losing progress silently.
      if (!store.failed) {
        store.failed = true;
        setTimeout(() => toast('Progress could not be saved on this device. Use Settings → Export a backup to keep it.', 'warn'), 0);
      }
      return false;
    }
  },
  failed: false,
};
// The save's layout version; backups carry it so an old file can be read by a newer game.
const SAVE_VERSION = 2;
const settings = { master: 80, music: 55, sfx: 85, amb: 70, voice: 90, mono: false, shake: 100, gore: true, bars: false, status: true, markers: true, postFx: true, quality: 'auto', edge: false, tips: true, speeches: true, follow: true, textScale: 100, fullscreen: true, spokenLine: true, allControls: false, calmFlash: false, reduceMotion: false, keys: {}, muted: false, weather: true, tags: true, speed: 1, cheats: false, cheatFlags: {}, ...store.get('settings', {}) };
if (store.get('settings', {}).reduceMotion === undefined && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) settings.reduceMotion = true;
// Saves already well into the campaign start with every control on screen.
// Only saves from before the Field School: a save that has met it is marked, so a new player
// crossing battle 10 never has every control switched on behind their back.
{
  const prog = store.get('progress', {});
  if (!prog.fieldSchool && store.get('settings', {}).allControls === undefined && reachedBattle(prog.stars ?? {}, CAMPAIGN) > 10) settings.allControls = true;
}
// On a phone the commander's own-language line makes the speech too tall: English only, unless asked.
if (store.get('settings', {}).spokenLine === undefined && window.matchMedia?.('(pointer: coarse)').matches) settings.spokenLine = false;
const progress = {
  stars: {}, skirmish: {}, survivalBest: 0, seen: {}, lastMap: 'sunscar', lastDiff: 'soldier', lastSurvivalMap: 'sunscar', lastFaction: 'ember', lastFeature: 'none',
  lastPlayerFaction: 'arab', lastSurvivalFoe: 'ember', campaignDiff: 'normal', doctrine: 'none', gambit: 'none', hardWins: {}, veterans: [], fallen: [],
  skirmishLineup: ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'],
  campaignCustomLineup: false,
  campaignLineup: ['blade', 'archer', 'shield', 'sapper', 'banner', 'horsearcher', 'ballista'],
  achievements: {}, counters: {}, fronts: {}, cosmetics: { palette: 'lapis', emblem: 'falcon', banner: 'pennant' },
  ...store.get('progress', {}),
};
progress.cosmetics = { palette: 'lapis', emblem: 'falcon', banner: 'pennant', cloth: 'colour', coat: 'ink', ...progress.cosmetics };
// Anything equipped that is no longer unlocked (the Armoury cheat switched off, a reset) goes
// back to the free default.
progress.cosmetics = validCosmetics(progress, !!(settings.cheats && settings.cheatFlags?.armoury));
if (!MAPS.some((m) => m.id === progress.lastMap)) progress.lastMap = 'sunscar';
// A damaged or hand-edited save should not break the game: anything of the wrong shape starts empty.
for (const k of ['stars', 'skirmish', 'seen', 'achievements', 'counters', 'fronts', 'honours', 'hardWins']) {
  if (progress[k] != null && (typeof progress[k] !== 'object' || Array.isArray(progress[k]))) progress[k] = {};
}
if (!Array.isArray(progress.veterans)) progress.veterans = [];
if (!Array.isArray(progress.fallen)) progress.fallen = [];
if (!Array.isArray(progress.skirmishLineup) || !progress.skirmishLineup.length) {
  progress.skirmishLineup = ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'];
}
progress.skirmishLineup = progress.skirmishLineup.filter((t) => COMBAT_TYPES.includes(t)).slice(0, MUSTER_SLOTS);
if (!progress.skirmishLineup.length) progress.skirmishLineup = ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'];
if (!Array.isArray(progress.campaignLineup) || !progress.campaignLineup.length) {
  progress.campaignLineup = ['blade', 'archer', 'shield', 'sapper', 'banner', 'horsearcher', 'ballista'];
}
progress.campaignLineup = progress.campaignLineup.filter((t) => COMBAT_TYPES.includes(t)).slice(0, MUSTER_SLOTS);
if (!progress.campaignLineup.length) progress.campaignLineup = ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'];
progress.campaignCustomLineup = !!progress.campaignCustomLineup;
// Each mode keeps its own doctrine, gambit and lineup. Saves from before carry the campaign's
// choices into each, so nothing changes until the player changes it.
progress.skirmishDoctrine ??= progress.doctrine ?? 'none';
progress.skirmishGambit ??= progress.gambit ?? 'none';
progress.survivalDoctrine ??= progress.doctrine ?? 'none';
if (!Array.isArray(progress.survivalLineup) || !progress.survivalLineup.length) progress.survivalLineup = [...progress.skirmishLineup];
progress.survivalLineup = progress.survivalLineup.filter((t) => COMBAT_TYPES.includes(t)).slice(0, MUSTER_SLOTS);
for (const [id, n] of Object.entries(progress.stars)) if (typeof n !== 'number' || n < 0 || n > 3) delete progress.stars[id];
if (typeof progress.survivalBest !== 'number') progress.survivalBest = 0;
// Saves from before mission honours have star counts only: carry them over as honours.
progress.honours ??= {};
for (const [id, n] of Object.entries(progress.stars)) {
  if (!progress.honours[id] && n > 1) progress.honours[id] = [n >= 2, n >= 3];
}
const saveSettings = () => store.set('settings', settings);
const saveProgress = () => store.set('progress', { ...progress, v: SAVE_VERSION });

// ------------------------------------------------------------------ key bindings
// Every battle key is an action with a default, remappable in Settings → Keys. On-screen hints
// (cards, order buttons, the command card, How to Play, tips) read the current binding.
const KEY_ACTIONS = [
  ['defend', 'Defend', 'KeyQ'], ['hold', 'Hold at the banner', 'KeyW'], ['attack', 'Attack', 'KeyE'],
  ['formation', 'Cycle formation (Tight / Loose)', 'KeyX'], ['raid', 'Send cavalry flank raid', 'KeyV'],
  ['horn', 'Sound the Rally (50 Resolve)', 'KeyH'], ['barrage', 'Arrow Storm (75 Resolve)', 'KeyJ'], ['vanguard', 'Doctrine Vanguard (100 Resolve)', 'KeyK'],
  ['miners', 'Shelter or send out the miners', 'KeyR'], ['forge', 'Open the Forge', 'KeyG'], ['command', 'Command a soldier', 'KeyC'],
  ['cycle', 'Command the next soldier', 'Tab'], ['ability', 'Ability, while commanding', 'KeyF'], ['dodge', 'Parry / quick-step dodge', 'ShiftLeft'],
  ['strike', 'Strike (hold charge), or jump to front', 'Space'], ['focus', 'Tactical slow-motion (0.25×)', 'AltLeft'],
  ['trap', 'Spring the trap (Walaja)', 'KeyT'], ['left', 'Move or look left', 'KeyA'], ['right', 'Move or look right', 'KeyD'], ['pause', 'Pause', 'KeyP'], ['mute', 'Mute', 'KeyM'],
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`train${n}`, `Train card ${n}`, `Digit${n}`]),
];
const KEY_DEFAULT = Object.fromEntries(KEY_ACTIONS.map(([a, , k]) => [a, k]));
const keyOf = (action) => settings.keys?.[action] ?? KEY_DEFAULT[action];
let keyMap = new Map();
function rebuildKeyMap() {
  keyMap = new Map(KEY_ACTIONS.map(([a]) => [keyOf(a), a]));
}
rebuildKeyMap();
const KEY_NAMES = { Space: 'Space', Tab: 'Tab', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', Enter: 'Enter', Backspace: 'Backspace' };
const keyLabel = (code) => KEY_NAMES[code] ?? code.replace(/^Key|^Digit|^Numpad/, '');
// "[attack]" in a hint becomes the key bound to that action.
const keyText = (str) => str.replace(/\[(\w+)\]/g, (m, a) => (KEY_DEFAULT[a] ? keyLabel(keyOf(a)) : m));
function applyKeyHints() {
  for (const k of document.querySelectorAll('[data-key]')) k.textContent = keyLabel(keyOf(k.dataset.key));
  for (const b of document.querySelectorAll('[data-title]')) b.title = keyText(b.dataset.title);
}

// ------------------------------------------------------------------ core objects
const app = $('app');
const canvas = $('stage');
const renderer = new Renderer(canvas);
const audio = new AudioEngine();
const gamepad = new GamepadInput();
let installPrompt = null;
checkAchievements(progress);
applyPalette(progress.cosmetics.palette, progress.cosmetics.cloth, progress.cosmetics.coat);
renderer.cosmetics = progress.cosmetics;
const minimap = $('minimap');
const mctx = minimap.getContext('2d');
const miniSize = { w: 300, h: 44 };
function syncMinimapSize() {
  const mw = minimap.clientWidth;
  const mh = minimap.clientHeight;
  if (mw && mh) {
    miniSize.w = mw;
    miniSize.h = mh;
  }
}
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncMinimapSize).observe(minimap);

const S = {
  menu: 'title',
  game: null,
  cfg: null,
  attract: null,
  attractEnd: 0,
  paused: false,
  briefing: false,
  relicOpen: false,
  recorder: null,
  replay: null,
  lastReplay: null,
  net: null,
  gpCard: 0,
  gpAimX: null,
  timeScale: 1,
  endReal: null,
  resultShown: false,
  input: { pan: 0, jump: null, peekX: null, placing: null },
  keys: new Set(),
  mouse: { x: 0, y: 0, inside: false, down: false, dragging: false, startX: 0, startCam: 0, attack: false, pointerType: 'mouse' },
  touch: { left: false, right: false, attack: false },
  focusToggle: false,
  atkHoldAt: 0,
  tapAttack: false,
  lastDirTap: { dir: 0, at: 0 },
  tips: null,
  incomeLog: [],
  intensityT: 0,
  hud: {},
  forgeOpen: false,
  forgeT: 0,
};

// Screen shake was an on/off switch; it is now an intensity.
if (typeof settings.shake === 'boolean') settings.shake = settings.shake ? 100 : 0;

function applySettings() {
  audio.setVolumes({ master: settings.master / 100, music: settings.music / 100, sfx: settings.sfx / 100, amb: settings.amb / 100, voice: (settings.voice ?? 90) / 100 });
  audio.setMono(!!settings.mono);
  audio.setMuted(settings.muted);
  // Reduce motion: no shake, no camera jumps (see 'follow'), fewer particles, calmer CSS.
  renderer.settings.shake = settings.reduceMotion ? 0 : settings.shake / 100;
  renderer.settings.calmFlash = !!settings.calmFlash;
  renderer.settings.reduceMotion = !!settings.reduceMotion;
  renderer.settings.postFx = settings.postFx !== false;
  document.documentElement.style.fontSize = `${settings.textScale ?? 100}%`;
  document.documentElement.classList.toggle('reduce-motion', !!settings.reduceMotion);
  renderer.settings.status = settings.status;
  renderer.settings.markers = settings.markers;
  renderer.settings.bars = settings.bars;
  renderer.settings.gore = settings.gore;
  renderer.settings.weather = settings.weather;
  renderer.settings.tags = settings.tags;
  document.documentElement.classList.toggle('no-spoken', !settings.spokenLine);
  if (S.game && S.controls && S.cfg) {
    S.controls = controlsFor({ reached: learnedLevel(progress.stars, CAMPAIGN), all: allControlsFor(S.cfg) });
    applyControls();
  }
  applyQuality();
  $('sound-btn').classList.toggle('muted', settings.muted);
  $('title-sound').classList.toggle('muted', settings.muted);
  rebuildKeyMap();
  applyKeyHints();
}

// Low and High hold their step; Auto moves up and down with the machine (render/quality.mjs) and
// starts next time where it ended.
const governor = new Governor({ step: store.get('step', 0), dpr: window.devicePixelRatio || 1 });
function applyQuality() {
  const q = settings.quality;
  renderer.setQuality(q === 'low' ? STEPS[3] : q === 'high' ? STEPS[0] : STEPS[governor.step], q === 'high');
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
  if (el._animRaf) cancelAnimationFrame(el._animRaf);
  el._animRaf = requestAnimationFrame(() => {
    el._animRaf = 0;
    el.classList.add(cls);
  });
}
function portrait(cvs, type, size, team = 'player') {
  const dpr = DPR();
  cvs.width = Math.round(size.w * dpr);
  cvs.height = Math.round(size.h * dpr);
  const ctx = cvs.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const side = size.team ?? team;
  drawPortrait(ctx, type, side, size.w, size.h, UNITS[type], side === 'enemy' ? { faction: size.faction ?? 'ember' } : size.game ?? null, size.near ?? true);
  if (size.silhouette) silhouette(ctx, size.w, size.h);
}

// A few of an army's soldiers standing together, sized to the canvas on the page.
function rank(cvs, types, team, faction = null, facing = team === 'enemy' ? -1 : 1) {
  const w = cvs.clientWidth;
  const h = cvs.clientHeight;
  if (!w || !h) return;
  const dpr = DPR();
  cvs.width = Math.round(w * dpr);
  cvs.height = Math.round(h * dpr);
  const ctx = cvs.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawRank(ctx, types, team, w, h, UNITS, team === 'enemy' ? { faction: faction ?? 'ember' } : null, facing);
}
// Whom to show for an army: its most telling soldiers first.
const SHOWN_FIRST = ['elephant', 'brute', 'storm', 'horsearcher', 'lancer', 'shield', 'blade', 'archer', 'banner', 'mubariz', 'sapper'];
const faceOf = (units) => SHOWN_FIRST.filter((t) => units.includes(t));
const CHIEF = { persian: 'hormozd', byzantine: 'theodore', nubian: 'qalidurut', carthage: 'gregory', khorasan: 'mahoe' };
// The country each enemy is met in, for the picture behind him.
const HOME_ART = { ember: 'harrat-of-embers.webp', persian: 'ctesiphon.webp', byzantine: 'damascus.webp', nubian: 'dongola.webp', carthage: 'carthage.webp', khorasan: 'khorasan.webp' };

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

// A repeated message (the army limit, "not enough gold") refreshes the toast already on screen
// and counts up (×3) instead of stacking copies; at most three show at once.
// A phone on its side: one short band of field, so one message at a time.
const SHORT = window.matchMedia('(max-height: 520px)');
const toastLine = [];
function toastNext() {
  const box = $('toasts');
  if (box.children.length || !toastLine.length) return;
  const [text, kind] = toastLine.shift();
  const t = el('div', `toast ${kind}`);
  t.dataset.text = text;
  t.append(document.createTextNode(text));
  box.append(t);
  // Others waiting: this one makes way sooner.
  const done = () => {
    if (!t.isConnected) return;
    if (!toastLine.length && performance.now() - t._at < 3000) return void setTimeout(done, 400);
    t.remove();
    toastNext();
  };
  t._at = performance.now();
  setTimeout(done, 1700);
}
function toast(text, kind = '') {
  const box = $('toasts');
  if (SHORT.matches) {
    if (box.firstChild?.dataset.text === text || toastLine.some(([t]) => t === text)) return;
    // Trouble goes first; of the rest, only the latest few are still worth reading.
    if (kind === 'warn') toastLine.unshift([text, kind]);
    else toastLine.push([text, kind]);
    if (toastLine.length > 3) toastLine.splice(toastLine.findIndex(([, k]) => k !== 'warn'), 1);
    toastNext();
    return;
  }
  let t = [...box.children].find((c) => c.dataset.text === text);
  if (t) {
    const n = (Number(t.dataset.count) || 1) + 1;
    t.dataset.count = n;
    t.querySelector('.count').textContent = `×${n}`;
    clearTimeout(t._timer);
    restartAnim(t, 'again');
  } else {
    t = el('div', `toast ${kind}`);
    t.dataset.text = text;
    t.append(document.createTextNode(text), el('b', 'count'));
  }
  box.prepend(t);
  while (box.children.length > 3) box.lastChild.remove();
  t._timer = setTimeout(() => t.remove(), 3700);
}
const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

let announceTimer = null;
function announce(title, sub = '', kind = '') {
  if (S.speech) {
    (S.announceLater ??= []).push([title, sub, kind]);
    return;
  }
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
const RESERVED_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Backquote']);
let activeKeyListener = null;

function showMenu(name) {
  if (MODE_LOCKS[name] && !modeOpen(name)) name = 'battles';
  if (name === 'council' && !councilOpen()) name = 'campaign';
  if (activeKeyListener && name !== 'settings') {
    window.removeEventListener('keydown', activeKeyListener, true);
    activeKeyListener = null;
  }
  S.menu = name;
  for (const sec of document.querySelectorAll('.screen')) sec.classList.toggle('active', sec.id === `screen-${name}`);
  if (name === 'title') renderTitle();
  if (name === 'battles' || name === 'collection') renderTitle();
  if (name === 'council') renderCouncil();
  if (name === 'campaign') {
    campView = 'list';
    renderCampaign();
  }
  if (name === 'skirmish') renderSkirmish();
  if (name === 'daily') renderDaily();
  if (name === 'survival') renderSurvival();
  if (name === 'howto') renderDrills();
  if (name === 'settings') renderSettings();
  if (name === 'armoury') renderArmoury();
  if (name === 'muster') renderMuster();
  if (name === 'history') renderHistory();
  if (name === 'multi') renderMulti();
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
    // Shake on the separate `translate` property: a CSS animation class here would replace
    // the button's entrance animation, so it would stop rising in with the rest of the menu.
    btn.animate?.([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '-5px' }, { translate: '5px' }, { translate: '0' }], { duration: 400, easing: 'ease-out' });
    toast(btn.dataset.lock || `Win the ${CORE_LEVELS.length} battles of the first four acts to open the Grand Muster`, 'warn');
    return;
  }
  audio.ui('click');
  const to = btn.dataset.go;
  // A new save's Start goes straight to the first battle's briefing (difficulty and "View
  // campaign" are on it): the campaign screen is for choosing, and there is nothing to choose yet.
  if (to === 'campaign' && btn.closest('#screen-title') && !Object.keys(progress.stars).length) {
    launchCampaign(CAMPAIGN[0].id, { fromTitle: true });
    return;
  }
  if (S.menu === 'history' && to === 'collection' && chronView === 'detail' && chronTab !== 'war' && PHONE.matches) {
    chronView = 'list';
    renderHistory();
    return;
  }
  if (S.menu === 'campaign' && to === 'title' && campView === 'detail' && PHONE.matches) {
    campView = 'list';
    renderCampaign();
    return;
  }
  if (to === 'back') goBack();
  else showMenu(to);
});
document.addEventListener('pointerover', (e) => {
  if (e.target.closest?.('.menu-btn, .level:not(:disabled), .map-card, .diff, .card, .order, .tool, .cta, .ghost')) {
    if (e.pointerType === 'mouse') audio.ui('hover');
  }
});

// Modes join as the campaign reaches them, so a new player meets one road at a time.
const battlesWon = () => CAMPAIGN.filter((l) => (progress.stars[l.id] ?? 0) > 0).length;
const MODE_LOCKS = {
  skirmish: { open: () => battlesWon() >= 1, why: 'Win a campaign battle to open Skirmish' },
  daily: { open: () => battlesWon() >= 10, why: 'Win ten campaign battles to open the Daily challenge' },
  survival: { open: () => ACTS[0].levels.every((id) => (progress.stars[id] ?? 0) > 0), why: `Win Act I, ${ACTS[0].name}, to open Last Stand` },
  muster: { open: () => campaignDone(), why: `Win the ${CORE_LEVELS.length} battles of the first four acts to open the Grand Muster` },
};
const modeOpen = (id) => !MODE_LOCKS[id] || MODE_LOCKS[id].open();
const MODE_NEWS = {
  skirmish: ['Skirmish', 'Any battlefield, any enemy, your own rules. Find it under Other battles.', 'ui/hud-attack'],
  daily: ['The Daily challenge', 'One battle a day, the same for everyone. Find it under Other battles.', 'ui/hud-tactics'],
  survival: ['Last Stand', 'Endless waves, each larger than the last. Find it under Other battles.', 'ui/hud-defend'],
  muster: ['The Grand Muster', 'Any unit from any side, in your own lineup. Find it under Other battles.', 'ui/hud-formation'],
};
function renderHubs() {
  for (const [id, lock] of Object.entries(MODE_LOCKS)) {
    const b = document.querySelector(`#screen-battles [data-go="${id}"]`);
    if (!b) continue;
    const open = lock.open();
    b.classList.toggle('locked', !open);
    b.dataset.lock = open ? '' : lock.why;
  }
  const shut = Object.keys(MODE_LOCKS).filter((id) => !modeOpen(id));
  $('battles-hint').textContent = shut.length ? 'More battles open as you win the campaign.' : '';
  $('battles-hint').hidden = !shut.length;
}

function renderTitle() {
  renderHubs();
  $('home-tip').hidden = !(IS_IOS && !STANDALONE() && !progress.seen.homeTip);
  const total = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  const done = Object.keys(progress.stars).length;
  const next = CAMPAIGN.find((l) => unlocked(l) && !progress.stars[l.id]);
  $('play-label').textContent = !done ? 'Start' : next ? 'Continue' : 'Campaign';
  $('campaign-progress').textContent = !done
    ? `Battle 1 · ${CAMPAIGN[0].name}`
    : next ? `Battle ${levelNo(next.id)} · ${next.name}` : `All ${CAMPAIGN.length} battles won · ${total}★`;
  const openModes = ['skirmish', 'daily', 'survival', 'muster'].filter(modeOpen).length;
  // Count what the hub really holds: the open modes and Multiplayer (replays live in the Collection).
  $('battles-note').textContent = openModes ? `${openModes + 1} ways to play` : 'Multiplayer, and more as you win';
  $('survival-best').textContent = progress.survivalBest ? `Best: wave ${progress.survivalBest}` : 'Endless waves, rising odds';
  const open = campaignDone();
  $('muster-btn').classList.toggle('locked', !open);
  $('muster-note').textContent = open ? 'Any unit from any side, your own lineup' : 'Win the first four acts to open';
  if (!modeOpen('skirmish')) document.querySelector('#screen-battles [data-go="skirmish"] small').textContent = 'Win a campaign battle to open';
  else document.querySelector('#screen-battles [data-go="skirmish"] small').textContent = 'Custom battle';
  if (!modeOpen('survival')) $('survival-best').textContent = 'Win Act I to open';
  const feats = Object.keys(progress.achievements ?? {}).length;
  $('armoury-note').textContent = `${feats} of ${ACHIEVEMENTS.length} earned`;
  const chron = CHRONICLE_TABS.flatMap((t) => chronicleEntries(t.id));
  $('chronicle-note').textContent = `${chron.filter((x) => x.known).length} of ${chron.length} found`;
  const today = dailyChallenge(utcDay());
  const todayRec = dailyRecord(progress, today);
  const found = chron.filter((x) => x.known).length;
  $('collection-note').textContent = feats || found > 3 ? `${found} Chronicle entries · ${feats} achievements` : 'Chronicle, Armoury and replays';
  $('daily-note').textContent = !modeOpen('daily') ? 'Win ten campaign battles to open' : todayRec?.won ? `Won today · ${'★'.repeat(todayRec.stars)}` : MAPS.find((m) => m.id === today.mapId)?.name ?? "Today's challenge";
}

// A battle opens once the one before it in the campaign is won (or it has been won itself:
// battles added later in the campaign never lock away ones already played).
// Completing Act I opens both the Persian (Act II) and Roman (Act III) fronts in parallel.
const actOneDone = () => ACTS[0].levels.every((id) => (progress.stars[id] ?? 0) > 0);
const unlocked = (lvl) => !prevLevel(lvl) || (progress.stars[prevLevel(lvl).id] ?? 0) > 0 || (progress.stars[lvl.id] ?? 0) > 0
  || (lvl.id === ACTS[2]?.levels[0] && actOneDone()) || !!(settings.cheats && settings.cheatFlags.levels);
let selectedLevel = null;
let selectedTrial = null;
let selectedAct = null;
// On a phone the campaign shows one thing at a time: the act's battles, or one battle's details.
let campView = 'list';
let atlas = null; // the painted map beside the battles
let atlasWide = false; // the whole map, an act at a time, instead of the chosen act
const PHONE = matchMedia('(max-width: 640px)');
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const actOf = (id) => ACTS.findIndex((a) => a.levels.includes(id));
const objKind = (lvl) => lvl.objective?.kind ?? 'destroy';
const starText = (n, of = 3) => `${'★'.repeat(n)}<span class="off">${'★'.repeat(Math.max(0, of - n))}</span>`;
function unlockedCampaignUnits() {
  const set = new Set();
  for (const l of CAMPAIGN) {
    if (!unlocked(l)) continue;
    for (const u of l.units) if (u !== 'miner' && COMBAT_TYPES.includes(u)) set.add(u);
  }
  return COMBAT_TYPES.filter((t) => set.has(t));
}
function activeCampaignLineup() {
  const pool = unlockedCampaignUnits();
  if (!progress.campaignCustomLineup || pool.length <= MUSTER_SLOTS) return null;
  const chosen = (progress.campaignLineup ?? []).filter((t) => pool.includes(t)).slice(0, MUSTER_SLOTS);
  return chosen.length ? chosen : null;
}
// Every control at once: for players who asked (Settings), in multiplayer and practice drills, and in
// the Daily, where everyone competes with the same tools.
const allControlsFor = (cfg) => !!settings.allControls || !!S.net || cfg?.mode === 'drill' || !!cfg?.daily;

// The War Council is New Game+: it opens once the campaign's last battle is won. A save that
// already shaped its campaign (a doctrine, a gambit, its own seven, a retinue) keeps it.
const FINAL_BATTLE = CAMPAIGN[CAMPAIGN.length - 1].id;
const councilOpen = () => (progress.stars[FINAL_BATTLE] ?? 0) > 0 || (progress.doctrine ?? 'none') !== 'none' || (progress.gambit ?? 'none') !== 'none'
  || !!progress.campaignCustomLineup || (progress.veterans ?? []).length > 0;
const launchCampaign = (levelId, more = {}) => {
  // The first battle of an act: the road there is told first, once (the act card replays it).
  const ai = actOf(levelId);
  if (ai > 0 && ACTS[ai].levels[0] === levelId && !more.roadTold && !progress.seen[`road-${ai}`] && interludeFor(ai)) {
    progress.seen[`road-${ai}`] = true;
    saveProgress();
    $('modal-result').hidden = true;
    road.interlude(ai, () => launchCampaign(levelId, { ...more, roadTold: true }));
    return;
  }
  const ng = councilOpen();
  const lineup = ng ? activeCampaignLineup() : null;
  startBattle({
    ...more,
    mode: 'campaign',
    level: levelId,
    ...(lineup ? { lineup } : {}),
    campaignDiff: progress.campaignDiff ?? 'normal',
    doctrine: ng ? progress.doctrine ?? 'none' : 'none',
    gambit: ng ? progress.gambit ?? 'none' : 'none',
    veterans: ng ? progress.veterans ?? [] : [],
  });
};

// The War Council's choices, in one line above the campaign; "Change" opens its own screen.
const COUNCIL_LINEUP = [
  { id: 'default', name: "Each battle's own army", desc: 'Every battle brings the units it was written for, and new units join as you earn them.' },
  { id: 'custom', name: 'Your own seven', desc: 'Choose any seven units you have unlocked, and bring them to every battle.' },
];
const nameOf = (list, id) => list.find((x) => x.id === id)?.name ?? list[0].name;
function councilSummary() {
  const custom = !!activeCampaignLineup();
  return [
    ['Difficulty', nameOf(CAMPAIGN_DIFFS, progress.campaignDiff ?? 'normal')],
    ['Doctrine', nameOf(DOCTRINES, progress.doctrine ?? 'none')],
    ['Gambit', nameOf(GAMBITS, progress.gambit ?? 'none')],
    ['Lineup', custom ? 'Your own seven' : "Each battle's own"],
    ['Retinue', `${(progress.veterans ?? []).length} of 3`],
  ];
}
function renderWarCouncil() {
  const bar = $('war-council');
  if (!bar) return;
  bar.classList.toggle('diff-only', !councilOpen());
  if (!councilOpen()) {
    const cur = progress.campaignDiff ?? 'normal';
    bar.innerHTML = '<span class="council-title">Difficulty</span><span class="diff-pills" role="radiogroup" aria-label="Difficulty"></span><span class="diff-note"></span>';
    const pills = bar.querySelector('.diff-pills');
    for (const d of CAMPAIGN_DIFFS) {
      const b = el('button', `diff-pill${d.id === cur ? ' on' : ''}`);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(d.id === cur));
      b.textContent = d.name;
      b.addEventListener('click', () => {
        audio.ui('click');
        progress.campaignDiff = d.id;
        saveProgress();
        renderWarCouncil();
      });
      pills.append(b);
    }
    bar.querySelector('.diff-note').textContent = CAMPAIGN_DIFFS.find((d) => d.id === cur)?.desc ?? '';
    return;
  }
  bar.innerHTML = '<span class="council-title">War Council<small>New Game+</small></span><span class="council-sum"></span><button type="button" class="council-edit" data-go="council">Change</button>';
  const sum = bar.querySelector('.council-sum');
  for (const [k, v] of councilSummary()) {
    const c = el('span', 'council-chip');
    c.innerHTML = '<small></small><b></b>';
    c.querySelector('small').textContent = k;
    c.querySelector('b').textContent = v;
    sum.append(c);
  }
}

let wcPane = 'difficulty';
wireTabs('[data-wc]', 'wc', (id) => {
  wcPane = id;
  renderCouncil();
});
function renderCouncil() {
  const save = () => {
    saveProgress();
    renderCouncil();
  };
  choiceCards($('wc-diffs'), CAMPAIGN_DIFFS, progress.campaignDiff ?? 'normal', (id) => {
    progress.campaignDiff = id;
    save();
  });
  choiceCards($('wc-doctrines'), DOCTRINES, progress.doctrine ?? 'none', (id) => {
    progress.doctrine = id;
    save();
  });
  choiceCards($('wc-gambits'), GAMBITS, progress.gambit ?? 'none', (id) => {
    progress.gambit = id;
    save();
  });
  // Lineup: each battle's own army, or seven of your choosing once you have more than seven.
  const pool = unlockedCampaignUnits();
  const canCustom = pool.length > MUSTER_SLOTS;
  const custom = canCustom && progress.campaignCustomLineup;
  choiceCards($('wc-lineup-mode'), COUNCIL_LINEUP.map((o) => (o.id === 'custom' && !canCustom ? { ...o, desc: `Unlock more than ${MUSTER_SLOTS} units in the campaign to choose your own.`, disabled: true } : o)), custom ? 'custom' : 'default', (id) => {
    progress.campaignCustomLineup = id === 'custom';
    if (id === 'custom') {
      const valid = (progress.campaignLineup ?? []).filter((t) => pool.includes(t)).slice(0, MUSTER_SLOTS);
      progress.campaignLineup = valid.length ? valid : pool.slice(0, MUSTER_SLOTS);
    }
    save();
  });
  const lineBox = $('wc-lineup');
  lineBox.hidden = !custom;
  if (custom) {
    const chosen = (progress.campaignLineup ?? []).filter((t) => pool.includes(t)).slice(0, MUSTER_SLOTS);
    lineupPicker(lineBox, {
      pool, chosen, onChange: (next) => {
        progress.campaignLineup = next;
        save();
      },
      note: "Miners always march, on key 1. A battle's new unit is still yours to keep, even if it is not in your seven.",
    });
  }
  // The retinue, and the roll of those who fell.
  const ret = $('wc-retinue');
  ret.innerHTML = '';
  const vets = progress.veterans ?? [];
  for (let i = 0; i < 3; i++) {
    const v = vets[i];
    const card = el('div', `vet-card${v ? '' : ' empty'}`);
    if (v) {
      const vr = veteranRank(v);
      const tr = v.trait ? VETERAN_TRAITS[v.trait] : null;
      card.innerHTML = '<canvas></canvas><div><span class="vet-rank"></span><strong></strong><small class="vet-unit"></small><span class="vet-stats"></span><span class="vet-trait"></span></div>';
      card.querySelector('.vet-rank').textContent = `${vr.stars} Rank ${vr.rank}`;
      card.querySelector('strong').textContent = v.name;
      card.querySelector('.vet-unit').textContent = UNITS[v.type]?.name ?? v.type;
      card.querySelector('.vet-stats').textContent = `${v.kills} slain in ${v.battles ?? 1} battle${(v.battles ?? 1) > 1 ? 's' : ''} · ${Math.round((vr.hpMult - 1) * 100)}% more health, ${Math.round((vr.dmgMult - 1) * 100)}% more damage`;
      card.querySelector('.vet-trait').textContent = tr ? `${tr.name}: ${tr.desc}` : '';
      portrait(card.querySelector('canvas'), v.type, { w: 64, h: 64 });
    } else card.innerHTML = '<div><strong>An empty place</strong><small class="vet-unit">Win a campaign battle with a soldier who has three kills or more.</small></div>';
    ret.append(card);
  }
  const fallen = progress.fallen ?? [];
  if (fallen.length) {
    ret.append(Object.assign(el('h4', 'label'), { textContent: `The fallen (${fallen.length})` }));
    const ol = el('ol', 'fallen-roll');
    for (const f of fallen.slice(0, 12)) ol.append(Object.assign(el('li'), { textContent: `${f.name}: ${f.kills} slain, fell at ${f.battle}` }));
    ret.append(ol);
  }
  setTabs('[data-wc]', 'wc', '[data-wcpane]', 'wcpane', wcPane, {
    difficulty: nameOf(CAMPAIGN_DIFFS, progress.campaignDiff ?? 'normal'),
    doctrine: nameOf(DOCTRINES, progress.doctrine ?? 'none'),
    gambit: nameOf(GAMBITS, progress.gambit ?? 'none'),
    lineup: custom ? 'Your own seven' : "Each battle's own",
    retinue: `${vets.length} of 3`,
  });
  $('wc-summary').textContent = 'These apply to every campaign battle, until you change them.';
}

// The campaign: acts along the top, the chosen act's battles below, the battle's details on the
// right. It opens on the next battle to fight. Arrow keys move through battles and acts.
function renderCampaign(focus = false) {
  if (selectedLevel == null) {
    const next = CAMPAIGN.find((l) => unlocked(l) && !progress.stars[l.id]);
    selectedLevel = (next ?? CAMPAIGN[CAMPAIGN.length - 1]).id;
  }
  if (selectedAct == null || !ACTS[selectedAct]?.levels.includes(selectedLevel)) selectedAct = actOf(selectedLevel);
  const total = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  $('stars-total').textContent = `${total} / ${CAMPAIGN.length * 3} ★`;
  renderWarCouncil();
  document.querySelector('#screen-campaign .campaign').dataset.view = campView;

  const rail = $('acts');
  rail.innerHTML = '';
  // Acts not yet open are a numbered path after the open ones.
  const path = el('div', 'act-path');
  ACTS.forEach((act, i) => {
    const map = MAPS.find((m) => m.id === act.map);
    const won = act.levels.filter((id) => progress.stars[id] > 0).length;
    const stars = act.levels.reduce((a, id) => a + (progress.stars[id] ?? 0), 0);
    const open = unlocked(CAMPAIGN.find((l) => l.id === act.levels[0]));
    const b = el('button', `act-tab${i === selectedAct ? ' selected' : ''}${won === act.levels.length ? ' done' : ''}${open ? '' : ' locked'}`);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', i === selectedAct);
    b.style.backgroundImage = `url(assets/art/${map.art})`;
    b.innerHTML = `<span class="act-num">Act ${ROMAN[i]}</span><strong></strong><span class="act-stars">${stars}/${act.levels.length * 3} ★</span><span class="act-bar"><i style="width:${(won / act.levels.length) * 100}%"></i></span>`;
    b.querySelector('strong').textContent = act.name;
    if (!open) {
      b.querySelector('.act-num').textContent = ROMAN[i];
      b.setAttribute('aria-label', `Act ${ROMAN[i]}, ${act.name}: not yet open`);
    }
    b.title = open ? act.blurb : `${act.name}. ${act.blurb} Win the battle before it to open this act.`;
    b.addEventListener('click', () => {
      audio.ui('click');
      selectedAct = i;
      const pick = CAMPAIGN.find((l) => act.levels.includes(l.id) && unlocked(l) && !progress.stars[l.id]) ?? CAMPAIGN.find((l) => l.id === act.levels[0]);
      selectedLevel = pick.id;
      renderCampaign();
    });
    (open ? rail : path).append(b);
  });
  path.style.setProperty('--n', path.children.length);
  if (path.children.length) rail.append(path);

  const act = ACTS[selectedAct];
  // The act card fills the foot of the list: the act's art, its story line, and how far you are.
  {
    const card = $('act-card');
    const amap = MAPS.find((m) => m.id === act.map);
    const won = act.levels.filter((id) => progress.stars[id] > 0).length;
    const stars = act.levels.reduce((a, id) => a + (progress.stars[id] ?? 0), 0);
    const iron = act.levels.filter((id) => progress.hardWins?.[id]).length;
    const foes = [...new Set(act.levels.map((id) => CAMPAIGN.find((l) => l.id === id).enemy.faction))].map((f) => FACTIONS[f].name);
    const unlocks = act.levels.map((id) => CAMPAIGN.find((l) => l.id === id)?.unlock).filter(Boolean).map((u) => UNITS[u]?.name ?? u);
    const done = won === act.levels.length;
    card.style.backgroundImage = `url(assets/art/${amap.art})`;
    card.classList.toggle('done', done);
    card.innerHTML = `<span class="act-card-kicker">Act ${ROMAN[selectedAct]}${done ? ' · Complete' : ''}</span><strong></strong><p></p><div class="act-card-foot"><span class="chip"></span><span class="chip gold">${stars} / ${act.levels.length * 3} ★</span>${iron ? `<span class="iron-badge">${iron} Iron</span>` : ''}${unlocks.length ? '<span class="chip act-unlocks"></span>' : ''}</div><span class="act-bar"><i style="width:${(won / act.levels.length) * 100}%"></i></span>`;
    card.querySelector('strong').textContent = act.name;
    card.querySelector('p').textContent = /against/i.test(act.blurb) ? act.blurb : `${act.blurb} Against ${foes.map((f) => `the ${f}`).join(' and ')}.`;
    card.querySelector('.chip').textContent = `${won} of ${act.levels.length} battles won`;
    const uEl = card.querySelector('.act-unlocks');
    if (uEl) uEl.textContent = `Unlocks: ${unlocks.join(', ')}`;
    // Which numbers on the map are history's, and which are this game's.
    if (act.levels.some(isTale)) card.querySelector('.act-card-foot').append(Object.assign(el('span', 'atlas-key'), { textContent: act.levels.every(isTale) ? 'A tale of our own, set where it might have been' : 'Square: a tale of our own, set where it might have been' }));
    const again = [];
    if (progress.seen[`road-${selectedAct}`] && interludeFor(selectedAct)) again.push(['The road here', () => road.interlude(selectedAct, () => audio.playMusic('menu'))]);
    if (selectedAct === ACTS.length - 1 && progress.seen.epilogue) again.push(["The road's end", () => openEpilogue(false)]);
    if (again.length) {
      const row = el('div', 'act-card-road');
      for (const [label, fn] of again) {
        const b = el('button', 'link-btn');
        b.type = 'button';
        b.textContent = label;
        b.addEventListener('click', () => {
          audio.ui('click');
          fn();
        });
        row.append(b);
      }
      card.append(row);
    }
  }
  const list = $('levels');
  list.innerHTML = '';
  for (const id of act.levels) {
    const lvl = CAMPAIGN.find((l) => l.id === id);
    const map = MAPS.find((m) => m.id === lvl.map);
    const li = el('li');
    const b = el('button', `level${lvl.id === selectedLevel ? ' selected' : ''}`);
    b.type = 'button';
    b.disabled = !unlocked(lvl);
    b.dataset.id = lvl.id;
    const stars = progress.stars[lvl.id] ?? 0;
    const hardWon = !!progress.hardWins?.[lvl.id];
    const kind = objKind(lvl);
    b.innerHTML = `<span class="lthumb" style="background-image:url(assets/art/${map.art})"><b>${levelNo(lvl.id)}</b></span><span class="lbody"><strong></strong><span class="lmeta"><span class="obj-badge obj-${kind}">${OBJECTIVE_NAME[kind]}</span>${hardWon ? '<span class="iron-badge">Iron</span>' : ''}<span class="lmap"></span></span></span><span class="lstars">${starText(stars)}</span>`;
    b.querySelector('strong').textContent = lvl.name;
    b.querySelector('.lmap').append(map.name, Object.assign(el('span', 'lfoe'), { textContent: ` · ${FACTIONS[lvl.enemy.faction].name}` }));
    b.addEventListener('click', () => {
      audio.ui('click');
      selectedLevel = lvl.id;
      selectedTrial = null;
      campView = 'detail';
      renderCampaign();
    });
    b.addEventListener('dblclick', () => unlocked(lvl) && launchCampaign(lvl.id));
    li.append(b);
    list.append(li);
  }
  // The act's trials: a Heroic battle and a Challenge, once every battle of the act is won.
  const actDone = act.levels.every((id) => (progress.stars[id] ?? 0) > 0) || !!(settings.cheats && settings.cheatFlags.levels);
  const trials = TRIALS.filter((t) => t.act === selectedAct);
  if (!trials.some((t) => t.id === selectedTrial)) selectedTrial = null;
  if (trials.length) {
    list.append(Object.assign(el('li', 'trial-head'), { textContent: actDone ? 'Trials of the act' : 'Trials · win every battle of this act to open them' }));
    for (const t of trials) {
      const tl = CAMPAIGN.find((l) => l.id === t.level);
      const tm = MAPS.find((m) => m.id === tl.map);
      const rec = progress.trials?.[t.id];
      const li = el('li');
      const b = el('button', `level trial${t.id === selectedTrial ? ' selected' : ''}`);
      b.type = 'button';
      b.disabled = !actDone;
      b.innerHTML = `<span class="lthumb" style="background-image:url(assets/art/${tm.art})"><b>${t.kind === 'heroic' ? '★' : '✦'}</b></span><span class="lbody"><strong></strong><span class="lmeta"><span class="obj-badge trial-${t.kind}">${t.kind === 'heroic' ? 'Heroic' : 'Challenge'}</span><span class="lmap"></span></span></span><span class="lstars trial-time">${rec ? fmtTime(rec.time) : ''}</span>`;
      b.querySelector('strong').textContent = t.kind === 'heroic' ? `${tl.name}, Heroic` : t.name;
      b.querySelector('.lmap').textContent = t.kind === 'heroic' ? tm.name : tl.name;
      b.addEventListener('click', () => {
        audio.ui('click');
        selectedTrial = t.id;
        campView = 'detail';
        renderCampaign();
      });
      li.append(b);
      list.append(li);
    }
  }
  renderAtlas();
  if (focus) list.querySelector('.level.selected')?.focus({ preventScroll: true });
  list.querySelector('.level.selected')?.scrollIntoView({ block: 'nearest' });
  rail.querySelector('.act-tab.selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

  if (selectedTrial) {
    renderTrialDetail(trialOf(selectedTrial), actDone);
    return;
  }
  const lvl = CAMPAIGN.find((l) => l.id === selectedLevel);
  const map = MAPS.find((m) => m.id === lvl.map);
  const d = $('level-detail');
  const stars = progress.stars[lvl.id] ?? 0;
  const hardWon = !!progress.hardWins?.[lvl.id];
  const kind = objKind(lvl);
  d.innerHTML = `${DETAIL_BACK}
    <div class="detail-art" style="background-image:url(assets/art/${map.art})"><span class="chip">Act ${ROMAN[selectedAct]} · Battle ${levelNo(lvl.id)} of ${CAMPAIGN.length}</span><span class="detail-stars">${starText(stars)}</span></div>
    <h3></h3>
    <div class="meta"><span class="chip">${map.name}</span><span class="chip">${FACTIONS[lvl.enemy.faction].name}</span><span class="chip gold">${stars ? `Won · ${stars} ★` : 'Not yet won'}</span>${hardWon ? '<span class="iron-badge">Iron Medal</span>' : ''}</div>
    <p class="detail-objective"><span class="obj-badge obj-${kind}">${OBJECTIVE_NAME[kind]}</span> <span></span></p>
    <div class="unit-strip"></div>
    <details class="about-battle"${stars ? '' : ' open'}><summary>About this battle</summary><p class="brief-text"></p>
    <ul class="honours goals"></ul>${lvl.note ? `<p class="level-note">${lvl.note}</p>` : ''}</details>
    <div class="detail-foot"><button type="button" class="cta">${stars ? 'Fight again' : 'March out'}</button></div>`;
  d.querySelector('h3').textContent = lvl.name;
  d.querySelector('.detail-objective span:last-child').textContent = objectiveSummary(lvl) ?? `Break the ${FACTIONS[lvl.enemy.faction].fort}.`;
  d.querySelector('.brief-text').textContent = lvl.brief;
  const goals = d.querySelector('.goals');
  const had = progress.honours?.[lvl.id] ?? [];
  goals.append(honourItem(lvl.objective ? lvl.objective.label : `Destroy the ${FACTIONS[lvl.enemy.faction].fort}`, stars > 0));
  (lvl.honours ?? []).forEach((h, i) => goals.append(honourItem(h.text, !!had[i])));
  const reliefHero = lvl.allies?.[0] ? UNITS[lvl.allies[0].hero]?.name : null;
  if (reliefHero) goals.after(Object.assign(el('p', 'level-relief'), { textContent: reliefText(lvl, reliefHero) }));
  // What really happened, once the battle is won.
  const strip = d.querySelector('.unit-strip');
  const customLineup = activeCampaignLineup();
  const shownUnits = customLineup ? ['miner', ...customLineup] : lvl.units;
  for (const t of shownUnits) {
    const c = el('canvas', t === lvl.unlock ? 'new' : '');
    c.title = UNITS[t].name + (t === lvl.unlock ? ' (new)' : '');
    strip.append(c);
    portrait(c, t, { w: 46, h: 46 });
  }
  if (customLineup) {
    const tag = el('span', 'chip gold lineup-tag');
    tag.textContent = lvl.unlock && !customLineup.includes(lvl.unlock)
      ? `Your own seven · this battle unlocks the ${UNITS[lvl.unlock].name}`
      : 'Your own seven, from the War Council';
    strip.append(tag);
  }
  const cta = d.querySelector('.cta');
  // What really happened, once the battle is won.
  if (stars && lvl.epilogue) d.querySelector('.about-battle').append(Object.assign(el('p', 'level-epilogue'), { textContent: lvl.epilogue }));
  cta.disabled = !unlocked(lvl);
  cta.addEventListener('click', () => launchCampaign(lvl.id));
}

// The map shows the same battles as the list: every number on it is a battle to pick.
function renderAtlas() {
  atlas ??= createAtlas($('atlas'), {
    still: () => settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches,
    onPick: ({ act, level }) => {
      audio.ui('click');
      if (act != null) {
        atlasWide = false;
        selectedAct = act;
        const ids = ACTS[act].levels;
        const pick = CAMPAIGN.find((l) => ids.includes(l.id) && unlocked(l) && !progress.stars[l.id]) ?? CAMPAIGN.find((l) => l.id === ids[0]);
        selectedLevel = pick.id;
      } else {
        selectedLevel = level;
        campView = 'detail';
      }
      selectedTrial = null;
      renderCampaign();
    },
  });
  const won = (id) => (progress.stars[id] ?? 0) > 0;
  const route = CAMPAIGN.filter((l) => won(l.id)).map((l) => l.id);
  const next = CAMPAIGN.find((l) => unlocked(l) && !won(l.id))?.id ?? null;
  const here = ACTS[selectedAct].levels;
  document.querySelector('#screen-campaign .campaign').classList.toggle('whole', atlasWide);
  $('atlas-wide').textContent = atlasWide ? `Act ${ROMAN[selectedAct]}` : 'Whole map';
  atlas.show({
    wide: atlasWide,
    act: selectedAct,
    selected: selectedTrial ? null : selectedLevel,
    next,
    route,
    others: route.filter((id) => atlasWide || !here.includes(id)),
    pins: here.map((id) => {
      const lvl = CAMPAIGN.find((l) => l.id === id);
      return { id, no: levelNo(id), name: lvl.name, stars: progress.stars[id] ?? 0, open: unlocked(lvl) };
    }),
    acts: ACTS.map((a, i) => ({
      i, name: a.name, roman: ROMAN[i], at: actPlace(a.levels), done: a.levels.every(won),
      open: unlocked(CAMPAIGN.find((l) => l.id === a.levels[0])),
    })),
    // The act's card lies over the foot of the map on wide screens: keep the battles above it.
    foot: () => (getComputedStyle($('act-card')).gridArea === getComputedStyle($('atlas')).gridArea ? $('act-card').offsetHeight + 12 : 0),
  });
}
$('atlas-wide').addEventListener('click', () => {
  audio.ui('click');
  atlasWide = !atlasWide;
  renderAtlas();
});
// Where there is no room for both, the map and the list of battles take turns.
$('atlas-switch').addEventListener('click', () => {
  audio.ui('click');
  const camp = document.querySelector('#screen-campaign .campaign');
  const on = camp.dataset.map !== 'on';
  camp.dataset.map = on ? 'on' : 'off';
  $('atlas-switch').textContent = on ? 'Battles' : 'Map';
  $('atlas-switch').setAttribute('aria-pressed', on);
  if (on) campView = 'list';
  renderCampaign();
});

const DETAIL_BACK = '<button type="button" class="detail-back">‹ Act battles</button>';
document.getElementById('level-detail').addEventListener('click', (e) => {
  if (!e.target.closest('.detail-back')) return;
  audio.ui('click');
  campView = 'list';
  renderCampaign();
});

function renderTrialDetail(t, open) {
  const lvl = CAMPAIGN.find((l) => l.id === t.level);
  const map = MAPS.find((m) => m.id === lvl.map);
  const rec = progress.trials?.[t.id];
  const d = $('level-detail');
  const kind = t.kind === 'heroic' ? 'Heroic battle' : 'Challenge';
  d.innerHTML = `${DETAIL_BACK}
    <div class="detail-art" style="background-image:url(assets/art/${map.art})"><span class="chip">Act ${ROMAN[selectedAct]} · ${kind}</span><span class="detail-stars">${rec ? `Best ${fmtTime(rec.time)}` : ''}</span></div>
    <h3></h3>
    <div class="meta"><span class="chip">${map.name}</span><span class="chip">${FACTIONS[lvl.enemy.faction].name}</span><span class="chip gold">${rec ? `Won in ${fmtTime(rec.time)}` : 'Not yet won'}</span></div>
    <p class="detail-objective"><span class="obj-badge trial-${t.kind}">${t.kind === 'heroic' ? 'Heroic' : 'Challenge'}</span> <span></span></p>
    <p class="brief-text"></p>
    <div class="detail-foot"><button type="button" class="cta">${open ? 'To battle' : 'Win the act to open'}</button></div>`;
  d.querySelector('h3').textContent = t.kind === 'heroic' ? `${lvl.name}, Heroic` : `${t.name} · ${lvl.name}`;
  d.querySelector('.detail-objective span:last-child').textContent = t.rule;
  d.querySelector('.brief-text').textContent = `${lvl.brief} ${objectiveSummary(lvl) ?? ''}`.trim();
  const cta = d.querySelector('.cta');
  cta.disabled = !open;
  cta.addEventListener('click', () => startBattle({ mode: 'campaign', level: lvl.id, trial: t.id }));
}

// Up and down move through the act's battles and unlocked trials, left and right through acts, Enter marches.
function campaignKey(e) {
  if (S.game || S.menu !== 'campaign') return false;
  const act = ACTS[selectedAct];
  const actDone = act.levels.every((id) => (progress.stars[id] ?? 0) > 0) || !!(settings.cheats && settings.cheatFlags.levels);
  const trials = actDone ? TRIALS.filter((t) => t.act === selectedAct) : [];
  const items = [
    ...act.levels.filter((id) => unlocked(CAMPAIGN.find((l) => l.id === id))).map((id) => ({ kind: 'level', id })),
    ...trials.map((t) => ({ kind: 'trial', id: t.id })),
  ];
  const idx = selectedTrial ? items.findIndex((it) => it.kind === 'trial' && it.id === selectedTrial) : items.findIndex((it) => it.kind === 'level' && it.id === selectedLevel);
  const pickLevel = (id) => {
    const lvl = CAMPAIGN.find((l) => l.id === id);
    if (!lvl || !unlocked(lvl)) return;
    audio.ui('hover');
    selectedTrial = null;
    selectedLevel = id;
    selectedAct = actOf(id);
    renderCampaign(true);
  };
  const pickItem = (it) => {
    if (!it) return;
    audio.ui('hover');
    if (it.kind === 'trial') {
      selectedTrial = it.id;
      renderCampaign(true);
    } else pickLevel(it.id);
  };
  if (e.code === 'ArrowDown') {
    if (idx >= 0 && idx + 1 < items.length) pickItem(items[idx + 1]);
    else pickLevel(ACTS[selectedAct + 1]?.levels[0]);
  } else if (e.code === 'ArrowUp') {
    if (idx > 0) pickItem(items[idx - 1]);
    else pickLevel(ACTS[selectedAct - 1]?.levels.at(-1));
  } else if (e.code === 'ArrowRight') pickLevel(ACTS[selectedAct + 1]?.levels[0]);
  else if (e.code === 'ArrowLeft') pickLevel(ACTS[selectedAct - 1]?.levels[0]);
  else if (e.code === 'Enter' && e.target.closest?.('.level')) {
    if (selectedTrial && actDone) {
      const t = trialOf(selectedTrial);
      if (t) startBattle({ mode: 'campaign', level: t.level, trial: t.id });
    } else {
      const lvl = CAMPAIGN.find((l) => l.id === selectedLevel);
      if (unlocked(lvl)) launchCampaign(lvl.id);
    }
  } else return false;
  e.preventDefault();
  return true;
}

// Battlefields offered in Skirmish, Last Stand and the Grand Muster (not the night wadi).
const PICKABLE_MAPS = MAPS.filter((m) => !m.campaignOnly);
function mapCards(container, selected, onPick) {
  container.innerHTML = '';
  for (const m of PICKABLE_MAPS) {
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

// What a difficulty really changes, stated plainly: the enemy's income and walls.
const diffEdge = (d) => `Enemy income ×${d.incomeMult} · walls ${d.fortressHp}`;

// A row of choice cards (doctrines, gambits, difficulties): a name, a sentence, and a short tag.
function choiceCards(box, items, current, onPick) {
  box.innerHTML = '';
  for (const it of items) {
    const b = el('button', `diff${it.id === current ? ' selected' : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(it.id === current));
    b.disabled = !!it.disabled;
    b.innerHTML = '<strong></strong><span></span>';
    b.querySelector('strong').textContent = it.name;
    b.querySelector('span').textContent = it.desc;
    if (it.tag) b.append(Object.assign(el('small', 'diff-edge'), { textContent: it.tag }));
    b.addEventListener('click', () => {
      audio.ui('click');
      onPick(it.id);
    });
    box.append(b);
  }
}

// The lineup picker, shared by the Grand Muster, Skirmish, Last Stand and the War Council:
// Miners always on key 1, then up to seven units in the order of their keys, over the pool.
function lineupPicker(box, { pool, chosen, onChange, origin = null, note = '', minimum = 1 }) {
  box.innerHTML = '<h4 class="label">Your lineup <span class="lineup-count"></span></h4><div class="lineup-slots"></div><p class="lineup-note"></p><h4 class="label">Choose from</h4><div class="lineup-pool"></div>';
  box.querySelector('.lineup-count').textContent = `${chosen.length} of ${MUSTER_SLOTS}`;
  box.querySelector('.lineup-note').textContent = note || 'Miners always march, on key 1. Pick a unit to put it in the next free slot; pick a slot to take it out. The keys follow the slots.';
  const slots = box.querySelector('.lineup-slots');
  ['miner', ...chosen].forEach((t, i) => {
    const b = el('button', `slot${t === 'miner' ? ' fixed' : ''}`);
    b.type = 'button';
    b.innerHTML = '<kbd></kbd><canvas></canvas><span></span>';
    b.querySelector('kbd').textContent = keyLabel(keyOf(`train${i + 1}`));
    b.querySelector('span').textContent = UNITS[t].name;
    b.title = t === 'miner' ? 'Miners always march.' : `Take ${UNITS[t].name} out of the lineup`;
    if (t === 'miner') b.disabled = true;
    else {
      b.addEventListener('click', () => {
        if (chosen.length <= minimum) {
          audio.ui('error');
          toast(`Keep at least ${minimum} unit${minimum > 1 ? 's' : ''} beside the Miners`, 'warn');
          return;
        }
        audio.ui('click');
        onChange(chosen.filter((x) => x !== t));
      });
    }
    slots.append(b);
    portrait(b.querySelector('canvas'), t, { w: 72, h: 58 });
  });
  for (let i = chosen.length + 1; i <= MUSTER_SLOTS; i++) {
    const e = el('div', 'slot empty');
    e.innerHTML = '<kbd></kbd><span>Empty</span>';
    e.querySelector('kbd').textContent = keyLabel(keyOf(`train${i + 1}`));
    slots.append(e);
  }
  const poolBox = box.querySelector('.lineup-pool');
  for (const t of pool) {
    const def = UNITS[t];
    const inLineup = chosen.includes(t);
    const b = el('button', `pool-unit${inLineup ? ' chosen' : ''}`);
    b.type = 'button';
    b.disabled = !inLineup && chosen.length >= MUSTER_SLOTS;
    b.setAttribute('aria-pressed', String(inLineup));
    b.innerHTML = '<canvas></canvas><strong></strong><small></small>';
    b.querySelector('strong').textContent = def.name;
    b.querySelector('small').textContent = `${def.cost} gold · ${def.role}`;
    if (origin) b.append(Object.assign(el('small', 'pool-origin'), { textContent: origin(t) }));
    b.title = def.desc;
    b.addEventListener('click', () => {
      if (inLineup && chosen.length <= minimum) {
        audio.ui('error');
        toast(`Keep at least ${minimum} unit${minimum > 1 ? 's' : ''} beside the Miners`, 'warn');
        return;
      }
      audio.ui('click');
      onChange(inLineup ? chosen.filter((x) => x !== t) : [...chosen, t]);
    });
    poolBox.append(b);
    portrait(b.querySelector('canvas'), t, { w: 84, h: 68 });
  }
}

// Battlefield conditions for Skirmish.
const SK_FEATURES = [
  { id: 'none', name: 'Clear field', desc: 'A contested waystation stands at the centre.' },
  { id: 'ridge', name: 'High ground', desc: 'A ridge mid-field: whoever holds it shoots 20% farther, hits 15% harder and takes less in melee.' },
  { id: 'trench', name: 'Earthworks', desc: 'A palisade across the middle stops horsemen until Sappers or siege engines break it.' },
  { id: 'phases', name: 'Three days of battle', desc: 'Dawn, high sun, then a sandstorm. Each new day brings gold and steadies your soldiers.' },
  { id: 'coast', name: 'Fire-ships', desc: 'Galleys offshore rain Greek fire until you take both signal towers.' },
  { id: 'night', name: 'Night battle', desc: 'Darkness hides the enemy beyond lantern light.' },
  { id: 'mud', name: 'Flooded mud', desc: 'The waters rise at 0:40, and horses bog down.' },
  { id: 'storms', name: 'Sandstorms', desc: 'Gusts sweep the field and bend arrows in flight.' },
];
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
    b.innerHTML = `<strong>${d.name}</strong><span>${d.desc}</span><small class="diff-edge">${diffEdge(d)}</small>${wins ? `<em>${wins} win${wins > 1 ? 's' : ''}</em>` : ''}`;
    b.addEventListener('click', () => {
      audio.ui('click');
      progress.lastDiff = d.id;
      saveProgress();
      renderSkirmish();
    });
    box.append(b);
  }
  const pfBox = $('sk-player-factions');
  if (pfBox) {
    pfBox.innerHTML = '';
    const curPF = progress.lastPlayerFaction ?? 'arab';
    for (const pf of PLAYER_FACTIONS) {
      const b = el('button', `diff faction-${pf.id}${pf.id === curPF ? ' selected' : ''}`);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(pf.id === curPF));
      b.innerHTML = '<strong></strong><span></span>';
      b.querySelector('strong').textContent = pf.name;
      b.querySelector('span').textContent = pf.blurb;
      b.style.setProperty('--fc', pf.id === 'arab' ? TEAM_COLORS_PLAYER().accent : (FACTIONS[pf.id]?.colors.accent ?? TEAM_COLORS_PLAYER().accent));
      b.addEventListener('click', () => {
        audio.ui('click');
        progress.lastPlayerFaction = pf.id;
        saveProgress();
        renderSkirmish();
      });
      pfBox.append(b);
    }
  }
  // Lineup: the Free Tribes choose seven; every other army marches with its own.
  const pfId = progress.lastPlayerFaction ?? 'arab';
  const pf = PLAYER_FACTIONS.find((f) => f.id === pfId) ?? PLAYER_FACTIONS[0];
  const lineBox = $('sk-lineup');
  if (pfId === 'arab') {
    lineupPicker(lineBox, {
      pool: COMBAT_TYPES, chosen: progress.skirmishLineup, onChange: (next) => {
        progress.skirmishLineup = next;
        saveProgress();
        renderSkirmish();
      },
    });
  } else {
    lineBox.innerHTML = '<p class="lead lineup-fixed"></p><div class="unit-strip"></div>';
    lineBox.querySelector('p').textContent = `${pf.name} march with their own army. Choose the Free Tribes on the Armies tab to pick your own seven.`;
    for (const t of pf.units ?? []) {
      const c = el('canvas');
      c.title = UNITS[t]?.name ?? t;
      lineBox.querySelector('.unit-strip').append(c);
      portrait(c, t, { w: 46, h: 46 });
    }
  }
  choiceCards($('sk-doctrines'), DOCTRINES, progress.skirmishDoctrine, (id) => {
    progress.skirmishDoctrine = id;
    saveProgress();
    renderSkirmish();
  });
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
  const rbox = $('rules');
  rbox.innerHTML = '';
  progress.lastPreset ??= 'standard';
  for (const p of PRESETS) {
    const b = el('button', `diff rule${p.id === progress.lastPreset ? ' selected' : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', p.id === progress.lastPreset);
    b.innerHTML = `<strong></strong><span></span>${progress.ruleWins?.[p.id] ? '<em>Won</em>' : ''}`;
    b.querySelector('strong').textContent = p.name;
    b.querySelector('span').textContent = p.desc;
    b.addEventListener('click', () => {
      audio.ui('click');
      progress.lastPreset = p.id;
      saveProgress();
      renderSkirmish();
    });
    rbox.append(b);
  }
  choiceCards($('sk-features'), SK_FEATURES, progress.lastFeature ?? 'none', (id) => {
    progress.lastFeature = id;
    saveProgress();
    renderSkirmish();
  });
  choiceCards($('sk-gambits'), GAMBITS, progress.skirmishGambit, (id) => {
    progress.skirmishGambit = id;
    saveProgress();
    renderSkirmish();
  });
  const feat = progress.lastFeature ?? 'none';
  const picked = {
    field: `${MAPS.find((m) => m.id === progress.lastMap)?.name ?? ''}${feat !== 'none' ? ` · ${nameOf(SK_FEATURES, feat)}` : ''}`,
    armies: `${pf.name} vs ${FACTIONS[progress.lastFaction]?.name ?? ''}`,
    lineup: pfId === 'arab' ? `${progress.skirmishLineup.length} of ${MUSTER_SLOTS} chosen` : 'Their own army',
    commander: `${DIFFICULTIES.find((d) => d.id === progress.lastDiff)?.name ?? ''} · ${nameOf(DOCTRINES, progress.skirmishDoctrine)}`,
    rules: `${presetOf(progress.lastPreset).name}${progress.skirmishGambit !== 'none' ? ` · ${nameOf(GAMBITS, progress.skirmishGambit)}` : ''}`,
  };
  setTabs('[data-sk]', 'sk', '[data-skpane]', 'skpane', skPane, picked);
  quickTiles('skirmish', $('sk-quick'), [
    { label: 'Battlefield', value: MAPS.find((m) => m.id === progress.lastMap)?.name ?? '', art: MAPS.find((m) => m.id === progress.lastMap)?.art, tab: 'field' },
    { label: 'Enemy', value: FACTIONS[progress.lastFaction]?.name ?? '', tab: 'armies', faction: progress.lastFaction, rank: faceOf(FACTIONS[progress.lastFaction]?.units ?? []) },
    { label: 'Enemy commander', value: DIFFICULTIES.find((d) => d.id === progress.lastDiff)?.name ?? '', tab: 'commander', faction: progress.lastFaction, rank: [CHIEF[progress.lastFaction] ?? 'mubariz'], pips: [DIFFICULTIES.findIndex((d) => d.id === progress.lastDiff) + 1, DIFFICULTIES.length] },
  ]);
  applyQuick('skirmish', (progress.skirmishDoctrine ?? 'none') !== 'none' || (progress.skirmishGambit ?? 'none') !== 'none' || (progress.lastFeature ?? 'none') !== 'none' || (progress.lastPreset ?? 'standard') !== 'standard');
  const total = Object.values(progress.skirmish).reduce((a, b) => a + b, 0);
  $('skirmish-record').textContent = total ? `Skirmish victories: ${total}` : 'Tip: finish the first campaign battles to learn every unit.';
}

// Tabs: one pane shown at a time. Each tab can carry a second line saying what is chosen in it.
function setTabs(tabSel, tabKey, paneSel, paneKey, current, notes = null) {
  for (const t of document.querySelectorAll(tabSel)) {
    const on = t.dataset[tabKey] === current;
    t.classList.toggle('selected', on);
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    if (notes) {
      let small = t.querySelector('small');
      if (!small) {
        t.innerHTML = `<span>${t.textContent}</span><small></small>`;
        small = t.querySelector('small');
      }
      small.textContent = notes[t.dataset[tabKey]] ?? '';
    }
  }
  for (const p of document.querySelectorAll(paneSel)) p.hidden = p.dataset[paneKey] !== current;
}
// Wire a tab bar: click or tap to switch, arrow keys move along it.
function wireTabs(tabSel, tabKey, onPick) {
  const tabs = [...document.querySelectorAll(tabSel)];
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => {
      audio.ui('click');
      onPick(t.dataset[tabKey]);
      t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      t.closest('.panel')?.querySelector('.tab-body')?.scrollTo({ top: 0 });
    });
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      const n = tabs[(i + d + tabs.length) % tabs.length];
      n.click();
      n.focus();
    });
  });
}

let skPane = 'field';
wireTabs('[data-sk]', 'sk', (id) => {
  skPane = id;
  renderSkirmish();
});

// Skirmish and Last Stand open ready to play: the first page, with the rest under More options.
// They open fully for a player who has already changed something there.
const quickOpen = { skirmish: false, survival: false };
// The quick view: what is chosen, as three large tiles; each opens its page to change it.
function quickTiles(screen, box, tiles) {
  box.innerHTML = '';
  for (const t of tiles) {
    const art = t.art ?? HOME_ART[t.faction];
    const b = el('button', `quick-tile${art ? ' art' : ''}${t.rank ? ' army' : ''}`);
    b.type = 'button';
    if (art) b.style.backgroundImage = `url(assets/art/${art})`;
    b.innerHTML = `${t.rank ? '<canvas aria-hidden="true"></canvas>' : ''}<small></small><strong></strong><span>Change ›</span>`;
    // How hard he is, in pennons.
    if (t.pips) b.querySelector('strong').after(Object.assign(el('i', 'tile-pips'), { innerHTML: Array.from({ length: t.pips[1] }, (_, i) => `<b class="${i < t.pips[0] ? 'on' : ''}"></b>`).join('') }));
    b.querySelector('small').textContent = t.label;
    b.querySelector('strong').textContent = t.value;
    if (t.rank) requestAnimationFrame(() => rank(b.querySelector('canvas'), t.rank, t.mine ? 'player' : 'enemy', t.faction));
    b.addEventListener('click', () => {
      audio.ui('click');
      quickOpen[screen] = true;
      if (screen === 'skirmish') {
        skPane = t.tab;
        renderSkirmish();
      } else {
        lsPane = t.tab;
        renderSurvival();
      }
    });
    box.append(b);
  }
}
function applyQuick(screen, advanced) {
  const panel = document.querySelector(`#screen-${screen} .panel`);
  const more = quickOpen[screen] || advanced;
  panel.classList.toggle('quick', !more);
  const b = panel.querySelector('.more-options');
  b.textContent = more ? 'Fewer options' : 'More options';
  b.setAttribute('aria-expanded', String(more));
  b.hidden = advanced && !quickOpen[screen];
}
for (const screen of ['skirmish', 'survival']) {
  document.querySelector(`#screen-${screen} .more-options`).addEventListener('click', () => {
    audio.ui('click');
    quickOpen[screen] = !quickOpen[screen];
    if (screen === 'skirmish') {
      skPane = 'field';
      renderSkirmish();
    } else {
      lsPane = 'field';
      renderSurvival();
    }
  });
}

// ------------------------------------------------------------------ daily challenge (§3.3)
let dailyPick = null;
const fmtDay = (day, opts) => new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', ...opts });

function renderDaily() {
  const today = utcDay();
  const days = recentDays(today, 7);
  if (!days.includes(dailyPick)) dailyPick = today;
  const ch = dailyChallenge(dailyPick);
  const map = MAPS.find((m) => m.id === ch.mapId);
  const rule = presetOf(ch.preset);
  const diff = DIFFICULTIES.find((d) => d.id === ch.difficulty);
  const rec = dailyRecord(progress, ch);
  const box = $('sk-daily');
  $('daily-start').textContent = dailyPick === today ? "Take today's challenge" : `Take ${fmtDay(dailyPick, { weekday: 'long' })}'s challenge`;
  box.innerHTML = `
    <article class="daily-card">
      <div class="daily-art" style="background-image:url(assets/art/${map.art})"><span class="chip">${dailyPick === today ? 'Today' : fmtDay(dailyPick, { weekday: 'long' })} · ${fmtDay(dailyPick, { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
      <div class="daily-body">
        <h3></h3>
        <div class="meta"><span class="chip faction-chip" style="--fc:${FACTIONS[ch.faction].colors.accent}">${FACTIONS[ch.faction].name}</span><span class="chip">${diff.name} commander</span></div>
        <p class="daily-rule"><span class="obj-badge obj-lure">${rule.name}</span> <span></span></p>
        <p class="daily-seed">Seed <code>${ch.code}</code></p>
        <p class="daily-rec ${rec?.won ? 'won' : ''}">${rec?.won ? `Your best: ${'★'.repeat(rec.stars)} in ${fmtTime(rec.time)} · ${rec.tries} ${rec.tries > 1 ? 'tries' : 'try'}` : rec ? `Not yet won · ${rec.tries} ${rec.tries > 1 ? 'tries' : 'try'}` : 'Not yet tried'}</p>
      </div>
    </article>
    <h4 class="label">The past week</h4>
    <div class="daily-days" role="radiogroup" aria-label="Day"></div>
    <p class="daily-note">Rewards are cosmetic only: win one daily challenge for the Carnelian colours, seven for a gold-thread head cloth.</p>`;
  box.querySelector('h3').textContent = map.name;
  box.querySelector('.daily-rule span:last-child').textContent = rule.desc;
  const row = box.querySelector('.daily-days');
  for (const day of days) {
    const r = dailyRecord(progress, dailyChallenge(day));
    const b = el('button', `daily-day${day === dailyPick ? ' selected' : ''}${r?.won ? ' won' : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', day === dailyPick);
    b.innerHTML = `<small>${day === today ? 'Today' : fmtDay(day, { weekday: 'short' })}</small><strong>${fmtDay(day, { day: 'numeric', month: 'short' })}</strong><span>${r?.won ? '★'.repeat(r.stars) : '·'}</span>`;
    b.addEventListener('click', () => {
      audio.ui('click');
      dailyPick = day;
      renderDaily();
    });
    row.append(b);
  }
}

$('skirmish-start').addEventListener('click', () => {
  const pf = progress.lastPlayerFaction ?? 'arab';
  startBattle({
    mode: 'skirmish', mapId: progress.lastMap, difficulty: progress.lastDiff, faction: progress.lastFaction,
    playerFaction: pf, lineup: pf === 'arab' ? progress.skirmishLineup : undefined,
    doctrine: progress.skirmishDoctrine, gambit: progress.skirmishGambit,
    preset: progress.lastPreset, feature: progress.lastFeature ?? 'none',
  });
});
$('daily-start').addEventListener('click', () => {
  const ch = dailyChallenge(dailyPick ?? utcDay());
  startBattle({ mode: 'skirmish', mapId: ch.mapId, difficulty: ch.difficulty, faction: ch.faction, preset: ch.preset, seed: ch.seed, daily: ch });
});

// What each Last Stand wave brings (from Game.waveGroup), adapting to the chosen besieging empire.
const outlaw = (type, fac = 'ember') => unitName(type, { faction: fac }, 'enemy');
const many = (name) => (/man$/.test(name) ? name.replace(/man$/, 'men') : `${name}s`);
function standWavesFor(foeId) {
  if (foeId === 'persian') {
    return [
      ['1', `${many(outlaw('blade', 'persian'))}, more every wave`],
      ['2', `${many(outlaw('archer', 'persian'))} join`],
      ['4', `${many(outlaw('shield', 'persian'))} join`],
      ['5', `War Elephants every fifth wave · ${many(outlaw('lancer', 'persian'))} join`, 'ghul'],
      ['8', 'Stone-throwers join the siege'],
      ['3+', 'Caravan Supply relic choice every 3 cleared waves'],
    ];
  }
  if (foeId === 'byzantine') {
    return [
      ['1', `${many(outlaw('blade', 'byzantine'))} & ${many(outlaw('archer', 'byzantine'))}`],
      ['4', `${many(outlaw('shield', 'byzantine'))} shield walls`],
      ['5', 'Armoured Cataphracts every fifth wave', 'ghul'],
      ['8', 'Imperial Mangonels join the line'],
      ['3+', 'Caravan Supply relic choice every 3 cleared waves'],
    ];
  }
  if (foeId === 'nubian') {
    return [
      ['1', 'Makurian blades and Pupil-Smiter archers'],
      ['4', 'Sturdy shield walls advance under volleys'],
      ['5', 'Massed elite archers & riders every fifth wave', 'ghul'],
      ['8', 'Siege engines join the bombardment'],
      ['3+', 'Caravan Supply relic choice every 3 cleared waves'],
    ];
  }
  if (foeId === 'carthage') {
    return [
      ['1', `${many(outlaw('blade', 'carthage'))} & ${many(outlaw('archer', 'carthage'))}`],
      ['4', `${many(outlaw('shield', 'carthage'))} shield walls`],
      ['5', 'Armoured Cataphracts every fifth wave', 'ghul'],
      ['8', 'Mangonels join the siege'],
      ['10', 'Exarch Gregory, every tenth wave', 'ifrit'],
      ['3+', 'Caravan Supply relic choice every 3 cleared waves'],
    ];
  }
  if (foeId === 'khorasan') {
    return [
      ['1', `${many(outlaw('blade', 'khorasan'))} & ${many(outlaw('archer', 'khorasan'))}`],
      ['5', 'Horse Archers ride in, and Ballistae every fifth wave', 'ghul'],
      ['8', 'Ballistae join the line'],
      ['10', 'Mahoe Suri, every tenth wave', 'ifrit'],
      ['3+', 'Caravan Supply relic choice every 3 cleared waves'],
    ];
  }
  if (foeId === 'coalition') {
    return [
      ['1+', 'Rotating waves: Outlaws → Persia → Rome → Makuria → Carthage → the Sogdians'],
      ['5', 'Ghuls, War Elephants & Cataphracts on milestone waves', 'ghul'],
      ['6+', 'Enemy Forge upgrades and wave mutators (Swift, Ironclad, Fiery)'],
      ['10', 'Boss waves every tenth wave', 'ifrit'],
      ['3+', 'Caravan Supply relic choice every 3 cleared waves'],
    ];
  }
  return [
    ['1', `${many(outlaw('blade'))}, more every wave`],
    ['2', `${many(outlaw('archer'))} join`],
    ['4', `${many(outlaw('shield'))} join`],
    ['5', `Ghuls, every fifth wave · ${many(outlaw('lancer'))} join`, 'ghul'],
    ['6', `${many(outlaw('storm'))} call down the storm`],
    ['8', 'Stone-throwers'],
    ['10', 'The Ifrit, every tenth wave', 'ifrit'],
    ['3+', 'Caravan Supply relic choice every 3 cleared waves'],
  ];
}
const STAND_STARS = [[3, 1], [8, 2], [15, 3]];

function renderSurvival() {
  const id = progress.lastSurvivalMap;
  const map = MAPS.find((m) => m.id === id) ?? MAPS[0];
  const foeId = progress.lastSurvivalFoe ?? 'ember';
  progress.survivalByMap ??= {};
  mapCards($('survival-maps'), map.id, (pick) => {
    progress.lastSurvivalMap = pick;
    saveProgress();
    renderSurvival();
  });
  // Each card carries its own best, so a new field to conquer is easy to spot.
  [...$('survival-maps').children].forEach((card, i) => {
    const best = progress.survivalByMap[PICKABLE_MAPS[i].id];
    if (best) card.append(Object.assign(el('b', 'map-best'), { textContent: `Wave ${best}` }));
  });
  const foeBox = $('survival-foes');
  if (foeBox) {
    foeBox.innerHTML = '';
    for (const f of LAST_STAND_FOES) {
      const b = el('button', `diff faction-${f.id}${f.id === foeId ? ' selected' : ''}`);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(f.id === foeId));
      b.style.setProperty('--fc', FACTIONS[f.id]?.colors.accent ?? '#f0c14b');
      b.innerHTML = '<strong></strong><span></span>';
      b.querySelector('strong').textContent = f.name;
      b.querySelector('span').textContent = f.desc;
      b.addEventListener('click', () => {
        audio.ui('click');
        progress.lastSurvivalFoe = f.id;
        saveProgress();
        renderSurvival();
      });
      foeBox.append(b);
    }
  }
  const box = $('stand-map');
  box.style.backgroundImage = `url(assets/art/${map.art})`;
  box.querySelector('strong').textContent = map.name;
  box.querySelector('span').textContent = map.blurb;
  const here = progress.survivalByMap[map.id];
  box.querySelector('em').textContent = here ? `Best here: ${here} waves held` : 'Not yet held here';
  const waves = $('stand-waves');
  waves.innerHTML = '';
  for (const [n, text, kind] of standWavesFor(foeId)) {
    const li = el('li', kind ? `wave-${kind}` : '');
    li.innerHTML = '<b></b><span></span>';
    li.querySelector('b').textContent = `Wave ${n}`;
    li.querySelector('span').textContent = text;
    waves.append(li);
  }
  const best = progress.survivalBest;
  $('stand-stars').innerHTML = STAND_STARS.map(([w, k]) => `<span class="${best >= w ? 'got' : ''}">${'★'.repeat(k)} ${w} waves</span>`).join('');
  $('survival-record').textContent = best ? `Best: ${best} waves held` : 'No record yet.';
  lineupPicker($('survival-lineup'), {
    pool: COMBAT_TYPES, chosen: progress.survivalLineup, onChange: (next) => {
      progress.survivalLineup = next;
      saveProgress();
      renderSurvival();
    },
  });
  choiceCards($('survival-doctrines'), DOCTRINES, progress.survivalDoctrine, (id) => {
    progress.survivalDoctrine = id;
    saveProgress();
    renderSurvival();
  });
  setTabs('[data-ls]', 'ls', '[data-lspane]', 'lspane', lsPane, {
    field: map.name,
    foe: LAST_STAND_FOES.find((f) => f.id === foeId)?.name ?? '',
    army: `${progress.survivalLineup.length} of ${MUSTER_SLOTS} · ${nameOf(DOCTRINES, progress.survivalDoctrine)}`,
  });
  quickTiles('survival', $('ls-quick'), [
    { label: 'Battlefield', value: map.name, art: map.art, tab: 'field' },
    { label: 'Besiegers', value: LAST_STAND_FOES.find((f) => f.id === foeId)?.name ?? '', tab: 'foe', faction: FACTIONS[foeId] ? foeId : 'ember', rank: faceOf(FACTIONS[foeId]?.units ?? FACTIONS.ember.units) },
    { label: 'Your army', value: `${progress.survivalLineup.length} units · ${nameOf(DOCTRINES, progress.survivalDoctrine)}`, tab: 'army', art: 'sunscar.webp', rank: faceOf(progress.survivalLineup), mine: true },
  ]);
  applyQuick('survival', false);
}
let lsPane = 'field';
wireTabs('[data-ls]', 'ls', (id) => {
  lsPane = id;
  renderSurvival();
});
$('survival-start').addEventListener('click', () => startBattle({
  mode: 'survival', mapId: progress.lastSurvivalMap, survivalFaction: progress.lastSurvivalFoe ?? 'ember',
  lineup: progress.survivalLineup, doctrine: progress.survivalDoctrine,
}));

// ------------------------------------------------------------------ practice drills
// How to play: one card for each thing to learn, in the order the campaign teaches it. Cards for
// what is still to come say when it arrives.
// Keys are read from your bindings each time the cards are drawn, so a remapped key is shown as
// it is. `boundKeys(...)` names the bound keys of some actions.
const boundKeys = (...acts) => acts.map((x) => keyLabel(keyOf(x))).join(' / ');
const HOWTO = [
  { icon: 'forge/picks', title: 'Mine gold', text: 'Miners dig the gold and carry it home. More miners, more army.' },
  { icon: 'ui/hud-command', title: 'Train an army', text: 'Tap a unit card at the bottom to train that soldier. It costs the gold on the card. Too soon? The card is marked Next, and trains as soon as you can pay.', keys: () => `Keys ${boundKeys('train1')} to ${boundKeys('train8')}` },
  { icon: 'ui/hud-defend', title: 'Defend, then Attack', text: 'Attack sends your army at the enemy stronghold: break it to win. Defend brings it home, where the hurt are bandaged beside the gate.', keys: () => boundKeys('defend', 'attack') },
  { id: 'hold', icon: 'ui/hud-hold', title: 'Hold a line', text: 'Plant a banner where your army should stand. Drag the banner to move the line.', keys: () => `${boundKeys('hold')}, or right-click the field` },
  { id: 'shelter', icon: 'ui/hud-shelter', title: 'Shelter your miners', text: 'When raiders come, send the miners inside your walls. They man the tower and keep earning.', keys: () => boundKeys('miners') },
  { id: 'forge', icon: 'ui/hud-forge', title: 'The Forge', text: 'Upgrades for this battle. The battle slows while it is open, and one upgrade is suggested.', keys: () => boundKeys('forge') },
  { id: 'formation', icon: 'ui/hud-formation', title: 'Formation', text: 'Close your ranks into a tight shield wall, or spread them loose against arrows and fire.', keys: () => boundKeys('formation') },
  { id: 'command', icon: 'ui/hud-attack', title: 'Fight as one soldier', text: 'Take one of your soldiers and fight in the front rank. Commanded soldiers hit harder. Hold strike to charge a heavy blow or a drawn shot.', keys: () => `${boundKeys('command')}, then ${boundKeys('left', 'right')} to move, ${boundKeys('strike')} to strike` },
  { id: 'command', icon: 'ui/hud-defend', title: 'Parry and dodge', text: 'Commanding a soldier: standing still, parry a blow and strike back harder; moving, dodge out of the way.', keys: () => boundKeys('dodge') },
  { id: 'flank', icon: 'ui/hud-flank', title: 'Flank', text: 'Send your riders round the side to hunt archers, engines and miners.', keys: () => boundKeys('raid') },
  { id: 'rally', icon: 'ui/order-rally', title: 'The war horn', text: "Your army's Resolve grows as it fights. Spend it on a Rally, a Barrage of arrows, or a fresh Vanguard.", keys: () => boundKeys('horn', 'barrage', 'vanguard') },
  { icon: 'ui/hud-tactics', title: 'Slow motion', text: 'Time to think: the pause menu runs the battle at quarter speed, and so does the Forge in a solo battle.', keys: () => `Hold ${boundKeys('focus')}` },
];
function renderHowtoCards() {
  const box = $('howto-cards');
  if (!box) return;
  box.innerHTML = '';
  const reached = learnedLevel(progress.stars, CAMPAIGN);
  for (const c of HOWTO) {
    const fs = c.id ? fieldItem(c.id) : null;
    const later = fs && !settings.allControls && fs.at > reached;
    const card = el('article', `howto-card${later ? ' later' : ''}`);
    card.innerHTML = '<img alt=""><div><h4></h4><p></p><small></small></div>';
    card.querySelector('img').src = `assets/art/${c.icon}.webp`;
    card.querySelector('h4').textContent = c.title;
    card.querySelector('p').textContent = c.text;
    const wins = fs ? fs.at - 1 : 0;
    card.querySelector('small').textContent = later ? `Joins after ${wins} campaign victor${wins === 1 ? 'y' : 'ies'}` : c.keys?.() ?? '';
    card.querySelector('small').hidden = !card.querySelector('small').textContent;
    box.append(card);
  }
}

function renderDrills() {
  renderHowtoCards();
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
    if (t.dataset.cheatFlag === 'armoury' && !t.checked) refreshCosmetics();
    selectedLevel = null;
  }
  audio.ui('click');
});
// Put back anything equipped that is not unlocked, and redress the army.
function refreshCosmetics() {
  progress.cosmetics = validCosmetics(progress, !!(settings.cheats && settings.cheatFlags?.armoury));
  const c = progress.cosmetics;
  applyPalette(c.palette, c.cloth, c.coat);
  renderer.cosmetics = c;
  saveProgress();
}

$('cheats-lock').addEventListener('click', () => {
  settings.cheats = false;
  settings.cheatFlags = {};
  saveSettings();
  refreshCosmetics();
  syncCheatVisibility();
  closeCheats();
  toast('Cheat menu hidden. The combo will bring it back.');
});
syncCheatVisibility();

// ------------------------------------------------------------------ grand muster: any units, your lineup
// The first four acts open it (battles added later never take it away again).
const campaignDone = () => !!progress.achievements?.campaign || CORE_LEVELS.every((id) => (progress.stars[id] ?? 0) > 0) || !!(settings.cheats && settings.cheatFlags.muster);
const EXPEDITION_STAGES = [
  { mapId: 'sunscar', faction: 'ember', difficulty: 'soldier', label: 'Stage 1 · Red Wadi' },
  { mapId: 'euphrates', faction: 'persian', difficulty: 'veteran', label: 'Stage 2 · Euphrates' },
  { mapId: 'damascus', faction: 'byzantine', difficulty: 'warlord', label: 'Stage 3 · Damascus' },
];
progress.muster = { lineup: ['blade', 'archer', 'shield', 'lancer', 'storm', 'catapult', 'mubariz'], map: 'damascus', faction: 'byzantine', difficulty: 'veteran', expedition: false, ...(progress.muster ?? {}) };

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
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(f.id === m.faction));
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
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(d.id === m.difficulty));
    b.innerHTML = `<strong>${d.name}</strong><span>${d.desc}</span><small class="diff-edge">${diffEdge(d)}</small>`;
    b.addEventListener('click', () => {
      audio.ui('click');
      m.difficulty = d.id;
      save();
    });
    dbox.append(b);
  }
  const mbox = $('muster-mode');
  if (mbox) {
    mbox.innerHTML = '';
    const modes = [
      { exp: false, name: 'Single battle', desc: 'Fight one custom battle with your chosen lineup.' },
      { exp: true, name: '3-Battle Expedition', desc: 'Escalating gauntlet (Outlaws → Persia → Rome), carrying your Doctrine & Veteran Retinue.' },
    ];
    for (const opt of modes) {
      const b = el('button', `diff${!!m.expedition === opt.exp ? ' selected' : ''}`);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(!!m.expedition === opt.exp));
      b.innerHTML = `<strong>${opt.name}</strong><span>${opt.desc}</span>`;
      b.addEventListener('click', () => {
        audio.ui('click');
        m.expedition = opt.exp;
        save();
      });
      mbox.append(b);
    }
  }
  const origin = (t) => (t === 'elephant' ? 'Persian' : t === 'cataphract' ? 'Roman' : t === 'brute' ? 'Outlaw legend' : 'Free Tribes');
  lineupPicker($('muster-lineup'), {
    pool: MUSTER_POOL, chosen: m.lineup, origin, minimum: 0, onChange: (next) => {
      m.lineup = next;
      save();
    },
  });
  m.doctrine ??= progress.doctrine ?? 'none';
  choiceCards($('muster-doctrines'), DOCTRINES, m.doctrine, (id) => {
    m.doctrine = id;
    save();
  });
  $('muster-start').textContent = m.expedition ? 'Begin expedition (1/3)' : 'March out';
  $('muster-start').disabled = m.lineup.length === 0;
}
$('muster-start').addEventListener('click', () => {
  const m = progress.muster;
  if (m.expedition) {
    const st = EXPEDITION_STAGES[0];
    startBattle({
      mode: 'skirmish', muster: true,
      expedition: { stage: 0, stages: EXPEDITION_STAGES },
      mapId: st.mapId, difficulty: st.difficulty, faction: st.faction,
      lineup: m.lineup, doctrine: m.doctrine ?? 'none', veterans: progress.veterans ?? [],
    });
  } else {
    startBattle({ mode: 'skirmish', muster: true, mapId: m.map, difficulty: m.difficulty, faction: m.faction, lineup: m.lineup, doctrine: m.doctrine ?? 'none' });
  }
});

// ------------------------------------------------------------------ armoury: cosmetics and achievements
const TEAM_COLORS_PLAYER = () => PALETTES.find((p) => p.id === progress.cosmetics.palette) ?? PALETTES[0];
const EMBLEM_ART = (id) => `assets/art/emblems/${id}.webp`;

// Line icons for the achievement medallions, drawn like the title-menu icons.
const FEAT_ICONS = {
  first: '<path d="M10 28V5"/><path d="M10 6h13l-3.5 4.5L23 15H10"/><path d="M6 28h9"/>',
  rider: '<circle cx="21" cy="10" r="4"/><path d="M21 3v1.5M21 15.5V17M14 10h1.5M26.5 10H28M16 5l1 1M25 14l1 1M26 5l-1 1"/><path d="M3 25c4-5 8-5 12-1s8 4 14-1"/><path d="M3 29h26"/>',
  walls: '<path d="M5 28V12h4v3h4v-3h6v3h4v-3h4v16z"/><path d="M13 28v-6a3 3 0 0 1 6 0v6"/><path d="M5 18h22"/>',
  hunter: '<path d="M6 8c2 12 8 17 19 18"/><path d="M6 8c3 0 5 1 6 4"/><path d="M26 4 14 16"/><path d="M26 4l-1 4 4-1z"/>',
  leader: '<path d="M6 16h14"/><path d="M16 10l6 6-6 6"/><path d="M24 9l5 7-5 7"/><circle cx="6" cy="16" r="2"/>',
  duel: '<path d="M6 26 24 8l1-4-4 1L3 23"/><path d="M26 26 8 8 7 4l4 1 18 18"/><path d="M4 21l7 7M28 21l-7 7"/>',
  forged: '<path d="M6 17h18c0 3-3 5-6 5h-6c-3 0-6-2-6-5z"/><path d="M12 22v4h8v-4M9 28h14"/><path d="M15 4l8 8M17 2l-4 4 5 5 4-4"/>',
  hoard: '<ellipse cx="16" cy="25" rx="9" ry="3"/><path d="M7 25v-4c0 1.7 4 3 9 3s9-1.3 9-3v4"/><ellipse cx="16" cy="17" rx="9" ry="3"/><path d="M7 17v4M25 17v4"/><ellipse cx="16" cy="9" rx="7" ry="2.5"/><path d="M9 9v4c0 1.4 3 2.5 7 2.5s7-1.1 7-2.5V9"/>',
  tenwaves: '<path d="M7 14h18v12H7z"/><path d="M5 14h22M9 14V6h14v8M16 6v4"/><path d="M14 10h4v4h-4z"/><path d="M7 20h18"/>',
  conqueror: '<path d="M7 20c0-7 4-13 9-13s9 6 9 13"/><path d="M5 20h22v3H5z"/><path d="M16 3v4M13 13v5M19 13v5M16 12v6"/><path d="M9 23l-2 5M23 23l2 5"/>',
  fronts: '<path d="M4 10l6 6-6 6"/><path d="M12 10l6 6-6 6"/><path d="M20 10l6 6-6 6"/>',
  flawless: '<path d="M16 3l11 4v8c0 7-5 12-11 14C10 27 5 22 5 15V7z"/><path d="M11 16l4 4 7-8"/>',
  muster: '<path d="M8 29V9M16 29V5M24 29V9"/><path d="M8 9l-2 3h4zM16 5l-2 3h4zM24 9l-2 3h4z"/><path d="M5 23h22"/>',
  daily: '<circle cx="16" cy="16" r="5"/><path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l3 3M21.5 21.5l3 3M24.5 7.5l-3 3M10.5 21.5l-3 3"/>',
  week: '<rect x="5" y="7" width="22" height="20" rx="2"/><path d="M5 12h22M10 4v5M22 4v5"/><circle cx="10" cy="17" r="1"/><circle cx="16" cy="17" r="1"/><circle cx="22" cy="17" r="1"/><circle cx="10" cy="22" r="1"/><circle cx="16" cy="22" r="1"/><circle cx="22" cy="22" r="1"/>',
  rules: '<path d="M9 5h15a3 3 0 0 1 0 6h-3v14a3 3 0 0 1-3 3H8a3 3 0 0 1 0-6h3V8a3 3 0 0 0-3-3z"/><path d="M15 13h5M15 17h5M15 21h3"/>',
  campaign: '<path d="M4 28c6-2 10-5 10-9s-5-4-5-8 5-6 9-7"/><path d="M28 28c-5-2-8-5-8-9s4-4 4-8-2-5-5-7"/><path d="M14 4h6"/>',
  farroads: '<path d="M3 20c3-2 5-2 8 0s5 2 8 0 5-2 10 0"/><path d="M3 25c3-2 5-2 8 0s5 2 8 0 5-2 10 0"/><path d="M8 14l8-9 8 9"/><path d="M16 5v11"/>',
  perfect: '<path d="M16 3l2.6 5.6 6 .7-4.5 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.5-4.1 6-.7z"/><path d="M7 22l1.3 2.7 3 .4-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.4zM25 22l1.3 2.7 3 .4-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.4z"/>',
  trials: '<path d="M16 3l10 5v8c0 6.5-4.3 11.2-10 13-5.7-1.8-10-6.5-10-13V8z"/><path d="M16 9l2.2 4.5 4.8.7-3.5 3.4.8 4.9-4.3-2.3-4.3 2.3.8-4.9-3.5-3.4 4.8-.7z"/>',
  iron: '<path d="M16 3l9 4v7c0 6-3.8 11-9 14-5.2-3-9-8-9-14V7z"/><path d="M12 10l8 8M20 10l-8 8"/><path d="M16 6v20"/>',
};

// The army's standard on a small canvas, in the chosen colours and emblem: the same drawing
// that flies over the battlefield when the army holds at the banner.
function standard(cvs, style, size) {
  const dpr = DPR();
  cvs.width = Math.round(size.w * dpr);
  cvs.height = Math.round(size.h * dpr);
  cvs.style.width = `${size.w}px`;
  cvs.style.height = `${size.h}px`;
  const ctx = cvs.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = size.scale;
  const emblem = renderer.emblem(progress.cosmetics.emblem ?? 'falcon');
  if (!emblem) {
    // The emblem pictures load on first use: draw again once this one has arrived.
    const img = renderer.emblems?.[progress.cosmetics.emblem];
    img?.addEventListener('load', () => standard(cvs, style, size), { once: true });
  }
  // Centre the whole standard, or (for the small swatches) just its cloth and the pole's top.
  const [cx, cy] = size.flag ? [21, -64] : [20, -44];
  ctx.translate(size.w / 2 - cx * k, size.h / 2 - cy * k);
  ctx.scale(k, k);
  drawStandard(ctx, { x: 0, y: 0, dir: 1, style, col: TEAM_COLORS_PLAYER(), emblem, t: 0.35, calm: true });
}

function renderArmoury() {
  const c = progress.cosmetics;
  const pick = (kind, id) => {
    audio.ui('click');
    c[kind] = id;
    applyPalette(c.palette, c.cloth, c.coat);
    renderer.cosmetics = c;
    saveProgress();
    // The unit bar only exists in a battle (picking from the title screen used to throw here,
    // so the Armoury never redrew and the choice looked as if it had not taken).
    if (S.game) buildCards();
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
      // A locked item still shows its real colour or emblem, dimmed under a small lock, so the
      // reward is something to want rather than a row of identical grey circles.
      const label = el('span', 'swatch-name');
      label.textContent = item.name;
      b.append(label);
      if (!open) b.append(Object.assign(el('i', 'swatch-lock'), { innerHTML: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none"/></svg>' }));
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
    const cvs = el('canvas', 'banner-chip');
    b.append(cvs);
    standard(cvs, ban.id, { w: 60, h: 44, scale: 0.78, flag: true });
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
  // Preview: a camel rider and a swordsman in the chosen colours, and the army's standard.
  portrait($('armoury-preview'), 'lancer', { w: 150, h: 150, near: false });
  standard($('armoury-standard'), c.banner, { w: 70, h: 150, scale: 1.35 });
  portrait($('armoury-preview-2'), 'blade', { w: 96, h: 150, near: false });
  const list = $('achievements');
  list.innerHTML = '';
  const done = Object.keys(progress.achievements ?? {}).length;
  $('achievement-count').textContent = `${done} of ${ACHIEVEMENTS.length}`;
  for (const a of ACHIEVEMENTS) {
    const got = !!progress.achievements?.[a.id];
    const li = el('li', `achievement${got ? ' got' : ''}`);
    const count = a.counter ? Math.min(a.goal, progress.counters?.[a.counter] ?? 0) : null;
    li.innerHTML = `<i class="badge"><svg viewBox="0 0 32 32" aria-hidden="true">${FEAT_ICONS[a.id] ?? FEAT_ICONS.first}</svg></i><div><strong></strong><p></p>${count != null && !got ? `<div class="meter small"><i style="width:${(count / a.goal) * 100}%"></i></div>` : ''}<em></em></div>`;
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
const LINKABLE = ['islamansiklopedisi.org.tr', 'books.google.com', 'doi.org', 'www.iranicaonline.org', 'pbe.kcl.ac.uk', 'press.princeton.edu', 'saraceni.uni-koeln.de', 'www.britannica.com', 'archive.org', 'en.wikisource.org', 'bmcr.brynmawr.edu', 'dhspriory.org'];
function sourceList(list) {
  const ul = el('ul', 'sources');
  for (const src of list) {
    const li = el('li');
    let host = '';
    try { host = new URL(src.url).host; } catch { host = ''; }
    if (LINKABLE.includes(host)) li.append(Object.assign(el('a'), { href: src.url, target: '_blank', rel: 'noopener', textContent: src.title }));
    else li.textContent = src.title;
    ul.append(li);
  }
  return ul;
}
const SIDE_NAME = { muslim: 'The early Muslim armies', persian: 'Sasanian Persia', byzantine: 'The Roman (Byzantine) Empire', nubian: 'The kingdom of Makuria' };
// Painted History portraits (generated with Codex; faces are never shown).
const PORTRAITS = new Set(['khalid', 'qaqa', 'khawlah', 'dirar', 'muthanna', 'asim', 'abu-ubayd', 'amr', 'shurahbil', 'numan', 'hormozd', 'bahman', 'rostam', 'mardanshah', 'vahan', 'theodore-trithyrios', 'theodore-brother', 'theodore-egypt', 'jabalah', 'abdallah-sad', 'george-babylon', 'hashim', 'hudhayfa', 'khurrazad', 'qalidurut', 'ahnaf', 'gregory', 'mahoe']);
// The unit that plays each History figure on the battlefield.
const FIGURE_UNIT = { khalid: 'khalid', qaqa: 'qaqa', khawlah: 'khawlah', dirar: 'dirar', muthanna: 'muthanna', hormozd: 'hormozd', bahman: 'bahman', rostam: 'rostam', 'theodore-brother': 'theodore', vahan: 'vahan', jabalah: 'jabalah',
  amr: 'amr', 'abdallah-sad': 'abdallah', hashim: 'hashim', numan: 'numan', hudhayfa: 'hudhayfa', 'george-babylon': 'george', qalidurut: 'qalidurut', khurrazad: 'khurrazad', mardanshah: 'mardanshah',
  ahnaf: 'ahnaf', gregory: 'gregory', mahoe: 'mahoe' };
const BATTLE_LEVEL = {
  chains: 21, walaja: 22, bridge: 5, qadisiyyah: 6, bosra: 8, ajnadayn: 9, fihl: 23, yarmouk: 12,
  jerusalem: 25, samawa: 24, jalula: 15, hulwan: 28, nahavand: 16, isfahan: 29, elburz: 30,
  pelusium: 17, heliopolis: 31, babylon: 18, alexandria: 32, dongola: 19,
  barqa: 33, tripoli: 34, sufetula: 35, atlas: 36, nishapur: 37, merv: 38, oxus: 39, balkh: 40,
};
const CHRONICLE_TABS = [
  { id: 'war', name: 'The war' },
  { id: 'army', name: 'Your army' },
  { id: 'enemy', name: 'Enemy forces' },
  { id: 'muslim', name: 'Muslim commanders' },
  { id: 'persian', name: 'Persian commanders' },
  { id: 'byzantine', name: 'Roman commanders' },
  { id: 'nubian', name: 'Makurian commanders' },
];
progress.met ??= {}; // heroes and commanders met in the campaign, by unit type
progress.foes ??= {}; // troops met in battle, as "faction:type" ("player:guard" for allies)
let chronTab = 'war';
let warPick = null;
let chronPick = null;
// On an upright phone the Chronicle shows the list or one entry, never both squeezed.
let chronView = 'list';
let stageRaf = 0;

// (A commander's figure lent to an unnamed man, as at Jerusalem, is not a meeting with him.)
const scriptHas = (l, t) => !l.enemy.names?.[t] && (l.enemy.script ?? []).some((sc) => sc.spawn.includes(t));
const allyHas = (l, t) => (l.allies ?? []).some((a) => a.hero === t || (a.spawn ?? []).includes(t)) || (l.meets ?? []).includes(t) || (l.objective?.ambush?.spawn ?? []).includes(t);
const isFigure = (t) => HERO_TYPES.includes(t) || !!UNITS[t]?.commander;

// Battles won before the Chronicle existed still count as having met their armies.
function backfillChronicle() {
  for (const l of CAMPAIGN) {
    if (!(progress.stars[l.id] > 0)) continue;
    for (const a of [...(l.allies ?? []), ...(l.objective?.ambush ? [l.objective.ambush] : []), { spawn: [...(l.meets ?? []), ...(l.player.start ?? [])] }]) for (const t of [a.hero, ...(a.spawn ?? [])]) {
      if (!t) continue;
      if (isFigure(t)) progress.met[t] = true;
      else progress.foes[`player:${t}`] = true;
    }
    for (const t of [...(l.enemy.units ?? []), ...(l.enemy.script ?? []).flatMap((sc) => sc.spawn)]) {
      if (l.enemy.names?.[t]) continue;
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
    if (g.mode !== 'campaign' || progress.met[e.utype] || g.level?.enemy?.names?.[e.utype]) return;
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
      const known = t === 'miner' || !first || CAMPAIGN.some((l) => unlocked(l) && l.units.includes(t));
      return { key: t, unit: t, team: 'player', name: UNITS[t].name, sub: UNITS[t].role, known, hint: first ? `Joins your army in Battle ${levelNo(first.id)}: ${first.name}` : 'Available in Skirmish & Battle Lineup' };
    });
    for (const t of ['guard', 'rider']) {
      const first = CAMPAIGN.find((l) => allyHas(l, t));
      list.push({ key: `ally:${t}`, unit: t, team: 'player', ally: true, name: UNITS[t].name, sub: `${UNITS[t].role} · allies`, known: !!progress.foes[`player:${t}`], hint: first ? `Rides in during Battle ${levelNo(first.id)}: ${first.name}` : 'Rides in with a hero in the campaign' });
    }
    return list;
  }
  if (tab === 'enemy') {
    const list = [];
    for (const [f, fac] of Object.entries(FACTIONS)) {
      const types = [...fac.units.filter((t) => t !== 'miner'), ...(f === 'ember' ? ['brute', 'warlord'] : (f === 'byzantine' || f === 'carthage') ? ['cataphract'] : f === 'khorasan' ? ['elephant'] : [])];
      for (const t of types) {
        const first = CAMPAIGN.find((l) => l.enemy.faction === f && ((l.enemy.units ?? []).includes(t) || scriptHas(l, t) || (l.objective?.relief?.spawn ?? []).includes(t)));
        list.push({
          key: `${f}:${t}`, unit: t, team: 'enemy', faction: f, group: fac.name, name: fac.names?.[t] ?? UNITS[t].name, sub: fac.about?.[t]?.role ?? UNITS[t].role,
          known: !!progress.foes[`${f}:${t}`], hint: first ? `Met in Battle ${levelNo(first.id)}: ${first.name}` : `Met in battle against the ${fac.name}`,
        });
      }
    }
    return list;
  }
  return HISTORY.filter((h) => h.side === tab).map((h) => {
    const unit = FIGURE_UNIT[h.id] ?? null;
    const linkedIds = (h.battles ?? []).map((b) => BATTLE_LEVEL[b]).filter(Boolean);
    const first = unit ? CAMPAIGN.find((l) => allyHas(l, unit) || scriptHas(l, unit)) : CAMPAIGN.find((l) => linkedIds.includes(l.id));
    const known = unit ? !!progress.met[unit] : linkedIds.some((id) => (progress.stars[id] ?? 0) > 0);
    return {
      key: h.id, unit, figure: h, team: h.side === 'muslim' ? 'player' : 'enemy', faction: h.side === 'muslim' ? null : h.side,
      name: h.name, sub: h.title, known,
      hint: first ? `${unit ? 'Appears in' : 'Win'} Battle ${levelNo(first.id)}: ${first.name}` : 'Appears in the campaign', battle: first,
    };
  });
}

function renderHistory() {
  const tabs = $('history-tabs');
  tabs.innerHTML = '';
  for (const t of CHRONICLE_TABS) {
    const b = el('button', `tab${t.id === chronTab ? ' selected' : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(t.id === chronTab));
    b.innerHTML = '<span></span><small></small>';
    b.querySelector('span').textContent = t.name;
    if (t.id === 'war') b.querySelector('small').textContent = `${TIMELINE.filter((e) => progress.stars[e.level] > 0).length}/${TIMELINE.length}`;
    else {
      const all = chronicleEntries(t.id);
      b.querySelector('small').textContent = `${all.filter((x) => x.known).length}/${all.length}`;
    }
    b.addEventListener('click', () => {
      audio.ui('click');
      chronTab = t.id;
      chronPick = null;
      chronView = 'list';
      renderHistory();
    });
    tabs.append(b);
  }
  const war = chronTab === 'war';
  $('war').hidden = !war;
  document.querySelector('#screen-history .history').hidden = war;
  if (war) {
    renderWar();
    return;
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
      chronView = 'detail';
      renderHistory();
      if (PHONE.matches) $('history-detail').scrollTop = 0;
    });
    list.append(b);
    const cvs = b.querySelector('canvas');
    if (e.unit) portrait(cvs, e.unit, { w: 56, h: 56, team: e.team, faction: e.faction, silhouette: !e.known });
    else cvs.remove();
    if (e.figure && PORTRAITS.has(e.figure.id)) {
      // The painted portrait, with the commander's stick figure as a badge when they take the field.
      const thumb = el('img', 'thumb');
      thumb.alt = '';
      thumb.src = `assets/art/portraits/${e.figure.id}.webp`;
      b.querySelector('.card-art').prepend(thumb);
      if (e.unit) cvs.classList.add('badge-figure');
    }
  }
  document.querySelector('#screen-history .history').dataset.view = chronView;
  renderChronicleDetail(entries.find((x) => x.key === chronPick));
  const back = el('button', 'detail-back chron-back');
  back.type = 'button';
  back.textContent = '‹ All entries';
  back.addEventListener('click', () => {
    audio.ui('click');
    chronView = 'list';
    renderHistory();
  });
  $('history-detail').prepend(back);
}

// The war: every battle on the painted map and in time, filling in as you win them. The route
// of your victories is drawn across the map in the order they happened.
// The regions of the war: the summary names those reached, and each is a chip that brings its
// battles forward on the map, zooming in on them. Seen whole, the map is dotted with small pins;
// in a region they are full size and numbered.
const WAR_REGIONS = [
  ['Iraq', [3, 4, 21, 22, 5, 6, 7, 15, 28]],
  ['Syria and Palestine', [8, 9, 10, 23, 12, 25]],
  ['Egypt', [17, 31, 18, 32]],
  ['Iran', [16, 29, 30]],
  ['Ifriqiya', [33, 34, 35, 36]],
  ['Khorasan', [37, 38, 39, 40]],
  ['Makuria', [19]],
];
let warRegion = null;
function zoomWar() {
  const zoom = $('war-zoom');
  const ids = WAR_REGIONS.find(([n]) => n === warRegion)?.[1];
  const ps = ids ? TIMELINE.filter((e) => ids.includes(e.level)).map((e) => mapPoint(e)).filter((p) => !p.off) : [];
  zoom.classList.toggle('whole', !ps.length);
  if (!ps.length) {
    zoom.style.transform = '';
    zoom.style.setProperty('--z', '1');
    return 1;
  }
  const pad = 0.035;
  const x0 = Math.min(...ps.map((p) => p.x)) - pad;
  const x1 = Math.max(...ps.map((p) => p.x)) + pad;
  const y0 = Math.min(...ps.map((p) => p.y)) - pad;
  const y1 = Math.max(...ps.map((p) => p.y)) + pad;
  const k = Math.min(4.5, 1 / Math.max(x1 - x0, y1 - y0, 0.2));
  const clamp01 = (v, lo) => Math.min(0, Math.max(lo, v));
  const tx = clamp01(0.5 - ((x0 + x1) / 2) * k, 1 - k);
  const ty = clamp01(0.5 - ((y0 + y1) / 2) * k, 1 - k);
  zoom.style.transform = `translate(${(tx * 100).toFixed(2)}%, ${(ty * 100).toFixed(2)}%) scale(${k.toFixed(3)})`;
  zoom.style.setProperty('--z', k.toFixed(3));
  return k;
}

function renderWar(animate = true) {
  const won = (e) => (progress.stars[e.level] ?? 0) > 0;
  const lvlOf = (e) => CAMPAIGN.find((l) => l.id === e.level);
  const done = TIMELINE.filter(won);
  if (!TIMELINE.some((e) => e.level === warPick)) warPick = (done.at(-1) ?? TIMELINE[0]).level;
  // Summary: how far the conquest has reached.
  const regions = WAR_REGIONS;
  const chips = $('war-regions');
  chips.innerHTML = '';
  for (const [name, ids] of [['The whole war', null], ...regions]) {
    const on = (name === 'The whole war' && !warRegion) || name === warRegion;
    const c = el('button', `war-region${on ? ' selected' : ''}`);
    c.type = 'button';
    c.setAttribute('aria-pressed', String(on));
    c.innerHTML = '<span></span><small></small>';
    c.querySelector('span').textContent = name;
    c.querySelector('small').textContent = ids ? `${ids.filter((id) => progress.stars[id] > 0).length}/${ids.length}` : `${done.length}/${TIMELINE.length}`;
    c.addEventListener('click', () => {
      audio.ui('click');
      warRegion = ids ? name : null;
      if (ids) {
        const first = TIMELINE.find((e) => ids.includes(e.level));
        if (first) warPick = first.level;
      }
      renderWar(false);
      document.querySelector(`.war-entry[data-level="${warPick}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    chips.append(c);
  }
  const inRegion = warRegion ? new Set(regions.find(([n]) => n === warRegion)?.[1] ?? []) : null;
  const scale = zoomWar();
  // Syria's six battles were fought within two degrees of each other: ease such pins apart.
  const across = ($('war-map').clientWidth || 640) * scale;
  const spread = spreadPins(TIMELINE.map((e) => mapPoint(e)), (inRegion ? 25 : 13) / across);
  const at = new Map(TIMELINE.map((e, i) => [e.level, spread[i]]));
  const reached = regions.filter(([, ids]) => ids.some((id) => progress.stars[id] > 0)).map(([n]) => n);
  const years = done.map((e) => e.year).filter(Boolean);
  $('war-summary').innerHTML = `<strong></strong><span></span><div class="meter small"><i style="width:${(done.length / TIMELINE.length) * 100}%"></i></div>`;
  $('war-summary').querySelector('strong').textContent = `${done.length} of ${TIMELINE.length} battles won`;
  $('war-summary').querySelector('span').textContent = years.length
    ? `Your war has reached ${reached.join(', ') || 'beyond Arabia'}, from ${Math.min(...years)} to ${Math.max(...years)}.`
    : 'Win battles to add them to the map and the chronicle of the war.';
  // The route of victories, in the order they happened.
  const pts = done.filter((e) => !e.tale).map((e) => at.get(e.level));
  const svg = $('war-route');
  svg.innerHTML = '';
  if (pts.length > 1) {
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${(p.x * 1000).toFixed(1)} ${(p.y * 625).toFixed(1)}`).join(' ');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
    if (animate && !settings.reduceMotion) {
      const len = path.getTotalLength?.() ?? 2000;
      path.style.setProperty('--len', len);
      path.style.strokeDasharray = `${len}`;
      path.style.strokeDashoffset = `${len}`;
      path.classList.add('draw');
      path.addEventListener('animationend', () => {
        path.style.strokeDasharray = '';
        path.style.strokeDashoffset = '';
        path.classList.remove('draw');
      }, { once: true });
    }
  }
  // Pins.
  const pins = $('war-pins');
  pins.innerHTML = '';
  for (const e of TIMELINE) {
    const p = at.get(e.level);
    const lvl = lvlOf(e);
    const b = el('button', `war-pin${won(e) ? ' won' : unlocked(lvl) ? '' : ' locked'}${e.tale ? ' tale' : ''}${e.level === warPick ? ' selected' : ''}${inRegion && !inRegion.has(e.level) ? ' dim' : ''}`);
    b.type = 'button';
    b.style.left = `${p.x * 100}%`;
    b.style.top = `${p.y * 100}%`;
    // On the whole map only the chosen battle carries its number.
    if ((inRegion && inRegion.has(e.level)) || e.level === warPick) b.textContent = levelNo(e.level);
    b.title = `${lvl.name} · ${e.place}`;
    b.setAttribute('aria-label', `Battle ${levelNo(e.level)}, ${lvl.name}, ${e.place}`);
    b.addEventListener('click', () => {
      audio.ui('click');
      warPick = e.level;
      renderWar(false);
      document.querySelector(`.war-entry[data-level="${e.level}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    pins.append(b);
  }
  const sel = TIMELINE.find((e) => e.level === warPick);
  const tag = $('war-tag');
  if (sel) {
    const p = at.get(sel.level);
    tag.hidden = false;
    tag.style.left = `${Math.min(88, Math.max(12, p.x * 100))}%`;
    tag.style.top = `${p.y * 100}%`;
    tag.innerHTML = '<span></span><small></small>';
    tag.querySelector('span').textContent = lvlOf(sel).name;
    tag.querySelector('small').textContent = `${sel.when} · ${sel.place}`;
  } else tag.hidden = true;
  // The timeline, year by year.
  const list = $('war-time');
  const keep = list.scrollTop;
  list.innerHTML = '';
  let year;
  for (const e of TIMELINE) {
    const lvl = lvlOf(e);
    const heading = e.year ?? (e.tale && (e.level === 27 || (e.level >= 13 && e.level <= 14)) ? 'The tale’s ending' : 'Before the conquests');
    if (heading !== year) {
      year = heading;
      list.append(Object.assign(el('li', 'war-year'), { textContent: String(heading) }));
    }
    const open = unlocked(lvl);
    const li = el('li', `war-entry${won(e) ? ' won' : open ? '' : ' locked'}${e.level === warPick ? ' selected' : ''}`);
    li.dataset.level = e.level;
    const map = MAPS.find((m) => m.id === lvl.map);
    const stars = progress.stars[e.level] ?? 0;
    li.innerHTML = `<button type="button"><span class="wthumb" style="background-image:url(assets/art/${map.art})"></span><span><strong></strong><small></small></span><span class="wstars">${starText(stars)}</span></button>`;
    li.querySelector('strong').textContent = `${levelNo(e.level)}. ${lvl.name}`;
    li.querySelector('small').textContent = `${e.when} · ${e.place}`;
    li.querySelector('button').addEventListener('click', () => {
      audio.ui('click');
      warPick = e.level;
      renderWar(false);
    });
    list.append(li);
  }
  list.scrollTop = keep;
  // The chosen battle's story, under the map.
  const d = $('war-detail');
  if (sel) {
    const lvl = lvlOf(sel);
    const open = unlocked(lvl);
    const map = MAPS.find((m) => m.id === lvl.map);
    d.innerHTML = `<span class="dart" style="background-image:url(assets/art/${map.art})"></span><div><h3></h3><p class="dwhen"></p><p class="dline"></p></div>`;
    d.querySelector('h3').textContent = `${levelNo(sel.level)}. ${lvl.name}`;
    d.querySelector('.dwhen').textContent = `${sel.when} · ${sel.place}`;
    const line = d.querySelector('.dline');
    if (sel.tale) line.append(Object.assign(el('span', 'tale'), { textContent: 'The game’s tale' }));
    line.append(document.createTextNode(won(sel) ? sel.line : open ? 'Win this battle to add its story to the chronicle.' : 'Not yet reached in your campaign.'));
    if (open) {
      const go = el('button', 'cta small');
      go.type = 'button';
      go.textContent = won(sel) ? 'Fight it again' : 'To battle';
      go.addEventListener('click', () => launchCampaign(sel.level));
      d.querySelector('div').append(go);
    }
  }
}

function renderChronicleDetail(e) {
  const box = $('history-detail');
  cancelAnimationFrame(stageRaf);
  box.innerHTML = '';
  if (!e) return;
  box.classList.toggle('locked', !e.known);
  const hero = el('div', `chron-hero${e.figure ? '' : ' unit'}`);
  // A unit stands on a wide stage painted with its home ground.
  // (An absolute URL: a relative url() inside a custom property resolves against the stylesheet.)
  if (!e.figure) hero.style.setProperty('--stage-art', `url("${new URL(`assets/art/${e.team === 'enemy' ? STAGE_ART[e.faction] ?? 'sunscar.webp' : 'sunscar.webp'}`, document.baseURI).href}")`);
  if (e.figure && PORTRAITS.has(e.figure.id)) {
    const art = el('img', 'history-portrait');
    art.alt = e.known ? `${e.name}, painted with the face unseen` : 'A commander not yet met';
    art.src = `assets/art/portraits/${e.figure.id}.webp`;
    hero.append(art);
  }
  if (e.unit) {
    const stage = el('canvas', 'chron-stage');
    hero.append(stage);
    box.append(hero);
    startStage(stage, e);
  } else {
    box.append(hero);
  }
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
    if (e.battle) text('p', 'met-in', `In the game: Battle ${levelNo(e.battle.id)}, ${e.battle.name}`);
    text('h4', 'label', 'Battles');
    // Each battle opens into its own page: where it was fought, by whom, what is known, and from whom.
    for (const id of h.battles) {
      const bt = BATTLES.find((x) => x.id === id);
      if (!bt) continue;
      const card = text('details', 'battle-card', '');
      const head = el('summary');
      head.append(Object.assign(el('b'), { textContent: bt.name }), Object.assign(el('span'), { textContent: bt.year }));
      card.append(
        head,
        Object.assign(el('p', 'where'), { textContent: `${bt.place}. ${bt.sides}.` }),
        Object.assign(el('p'), { textContent: bt.summary }),
        sourceList(bt.sources ?? []),
      );
    }
    text('h4', 'label', 'Sources');
    box.append(sourceList(h.sources));
    text('p', 'history-note', 'Faceless ink figures stand in for the people of this period. Numbers and details in the early chronicles are often uncertain.');
    return;
  }
  // A unit: its role, its numbers and what it is good against.
  const def = UNITS[e.unit];
  const about = (e.team === 'enemy' && FACTIONS[e.faction]?.about?.[e.unit]) || {};
  text('p', 'years', about.role ?? def.role);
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
  text('p', 'summary', about.desc ?? def.desc ?? '');
  if (def.ability && about.ability !== false) text('p', 'ability-line', `${def.ability.auto ? 'Trait' : 'Ability'}: ${def.ability.name}. ${def.ability.desc ?? ''}`);
  // Match-ups as little figures rather than a line of names.
  const foeTeam = e.team === 'enemy' ? 'player' : 'enemy';
  const row = (cls, label, types) => {
    if (!types.length) return;
    const r = el('div', `counter-row ${cls}`);
    r.append(Object.assign(el('b'), { textContent: label }));
    const figs = el('div', 'counter-figs');
    for (const t of types) {
      const f = el('figure');
      const c = el('canvas');
      portrait(c, t, { w: 46, h: 46, team: foeTeam, faction: e.faction ?? 'ember' });
      f.append(c, Object.assign(el('figcaption'), { textContent: UNITS[t].name }));
      figs.append(f);
    }
    r.append(figs);
    box.append(r);
  };
  row('beats', 'Strong against', Object.entries(COUNTERS).filter(([foe, l]) => l.includes(e.unit) && UNITS[foe] && foe !== 'miner').map(([foe]) => foe));
  row('fears', 'Countered by', (COUNTERS[e.unit] ?? []).filter((t) => UNITS[t] && t !== 'miner'));
}
const STAGE_ART = { ember: 'harrat-of-embers.webp', persian: 'ctesiphon.webp', byzantine: 'damascus.webp', nubian: 'dongola.webp' };

// The unit on a little stage: it breathes, glances about and swings every couple of seconds.
function startStage(cvs, e) {
  const W = e.figure ? 240 : Math.max(240, Math.round(cvs.clientWidth || 240));
  const H = e.figure ? 200 : 210;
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
  const { tall, wide, ahead } = frameOf(e.unit, def, e.team === 'enemy' ? e.faction ?? 'ember' : null); // room for a tower, a standard or a giant's horns
  const scale = Math.min((H * 0.8) / tall, (W * 0.86) / wide);
  const ox = W * (def.mount || e.unit === 'lancer' ? 0.46 : 0.5) - ahead * scale;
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
    if (!settings.reduceMotion) stageRaf = requestAnimationFrame(frame);
  };
  stageRaf = requestAnimationFrame(frame);
}

let setPane = 'sound';
wireTabs('[data-set]', 'set', (id) => {
  setPane = id;
  setTabs('[data-set]', 'set', '[data-setpane]', 'setpane', setPane);
});
function renderSettings() {
  const form = $('settings');
  setTabs('[data-set]', 'set', '[data-setpane]', 'setpane', setPane);
  for (const input of form.querySelectorAll('input')) {
    if (!input.name || input.type === 'file') continue;
    if (input.type === 'range') {
      input.value = settings[input.name];
      input.nextElementSibling.textContent = input.name === 'textScale' ? `${settings[input.name]}%` : settings[input.name];
      input.style.setProperty('--fill', `${rangeFill(input)}%`);
    } else if (input.type === 'radio') input.checked = input.name === 'quality' ? input.value === String(settings.quality ?? 'auto') : Number(input.value) === Number(settings[input.name]);
    else input.checked = !!settings[input.name];
  }
  const won = CAMPAIGN.filter((l) => (progress.stars[l.id] ?? 0) > 0).length;
  const stars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  const feats = Object.keys(progress.achievements ?? {}).length;
  $('save-summary').textContent = `Campaign: ${won} of ${CAMPAIGN.length} battles won, ${stars} stars. Achievements: ${feats}. Best Last Stand: wave ${progress.survivalBest || 0}.`;
  renderKeymap();
}
const rangeFill = (input) => ((Number(input.value) - Number(input.min || 0)) / ((Number(input.max || 100) - Number(input.min || 0)) || 1)) * 100;

// Settings → Keys: click an action, press a key. A key already bound swaps over.
function renderKeymap() {
  const box = $('keymap');
  box.innerHTML = '';
  for (const [action, label] of KEY_ACTIONS) {
    const b = el('button', 'keyrow');
    b.type = 'button';
    b.dataset.action = action;
    b.innerHTML = '<span></span><kbd></kbd>';
    b.querySelector('span').textContent = label;
    b.querySelector('kbd').textContent = keyLabel(keyOf(action));
    if (settings.keys?.[action]) b.classList.add('changed');
    b.addEventListener('click', () => listenForKey(b, action));
    box.append(b);
  }
}
function listenForKey(row, action) {
  if (activeKeyListener) {
    window.removeEventListener('keydown', activeKeyListener, true);
    activeKeyListener = null;
  }
  for (const r of document.querySelectorAll('.keyrow.listening')) {
    r.classList.remove('listening');
    r.querySelector('kbd').textContent = keyLabel(keyOf(r.dataset.action));
  }
  row.classList.add('listening');
  row.querySelector('kbd').textContent = 'Press a key';
  const onKey = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    window.removeEventListener('keydown', onKey, true);
    activeKeyListener = null;
    row.classList.remove('listening');
    if (e.code !== 'Escape') {
      if (RESERVED_KEYS.has(e.code)) {
        audio.ui('error');
        toast('That key is reserved for navigation or menus', 'warn');
        renderKeymap();
        return;
      }
      const other = KEY_ACTIONS.find(([a]) => a !== action && keyOf(a) === e.code)?.[0];
      settings.keys ??= {};
      if (other) settings.keys[other] = keyOf(action);
      settings.keys[action] = e.code;
      for (const [a] of KEY_ACTIONS) if (settings.keys[a] === KEY_DEFAULT[a]) delete settings.keys[a];
      saveSettings();
      applySettings();
      audio.ui('click');
    }
    renderKeymap();
  };
  activeKeyListener = onKey;
  window.addEventListener('keydown', onKey, true);
}
$('reset-keys').addEventListener('click', () => {
  settings.keys = {};
  saveSettings();
  applySettings();
  renderKeymap();
  toast('Keys reset');
});

// Backups: the whole save as a file, and back again (checked before anything is replaced).
$('export-save').addEventListener('click', () => {
  const data = { game: 'ridgefront', v: SAVE_VERSION, saved: new Date().toISOString(), progress, settings };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `ridgefront-backup-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast('Backup saved as a file', 'gold');
});
$('import-save').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    toast('That file is not a Ridgefront backup', 'warn');
    return;
  }
  const bad = validateBackup(data);
  if (bad) {
    toast(`That backup cannot be used: ${bad}`, 'warn');
    return;
  }
  if (!window.confirm('Replace your campaign, records, achievements, Armoury and settings with this backup?')) return;
  // Both writes must land. If either fails (a full disk, private mode), the old save is put
  // back exactly as it was, so a failed restore never loses anything.
  const before = { progress: localStorage.getItem('ridgefront.progress'), settings: localStorage.getItem('ridgefront.settings') };
  const ok = store.set('progress', { ...data.progress, v: SAVE_VERSION }) && (!data.settings || store.set('settings', data.settings));
  if (!ok) {
    try {
      for (const [k, v] of Object.entries(before)) {
        if (v == null) localStorage.removeItem(`ridgefront.${k}`);
        else localStorage.setItem(`ridgefront.${k}`, v);
      }
    } catch { /* nothing more can be done: the game still holds the old save in memory */ }
    toast('The backup could not be saved on this device. Your current save is unchanged.', 'warn');
    return;
  }
  toast('Backup restored: reloading', 'gold');
  setTimeout(() => location.reload(), 600);
});
// A backup must be ours and hold sensible shapes before it replaces anything.
function validateBackup(d) {
  if (!d || d.game !== 'ridgefront' || typeof d.progress !== 'object') return 'it is not a Ridgefront backup';
  if (d.v > SAVE_VERSION) return 'it comes from a newer version of the game';
  const p = d.progress;
  const isMap = (o) => o == null || (typeof o === 'object' && !Array.isArray(o));
  if (!isMap(p.stars) || Object.values(p.stars ?? {}).some((n) => typeof n !== 'number' || n < 0 || n > 3)) return 'its campaign stars look damaged';
  if (!isMap(p.achievements) || !isMap(p.honours) || !isMap(p.counters) || !isMap(p.skirmish)) return 'its records look damaged';
  if (d.settings != null && !isMap(d.settings)) return 'its settings look damaged';
  for (const k of ['seen', 'fronts', 'hardWins', 'trials', 'dailies', 'cosmetics']) if (!isMap(p[k])) return 'its records look damaged';
  for (const k of ['veterans', 'fallen', 'skirmishLineup', 'campaignLineup']) if (p[k] != null && !Array.isArray(p[k])) return 'its army records look damaged';
  if ((p.veterans ?? []).some((v) => !v || typeof v.name !== 'string' || typeof v.type !== 'string')) return 'its veterans look damaged';
  return null;
}
$('settings').addEventListener('input', (e) => {
  const input = e.target;
  if (!input.name || input.type === 'file') return;
  if (input.type === 'range') {
    settings[input.name] = Number(input.value);
    input.nextElementSibling.textContent = input.name === 'textScale' ? `${input.value}%` : input.value;
    input.style.setProperty('--fill', `${rangeFill(input)}%`);
  } else if (input.type === 'radio') settings[input.name] = input.name === 'quality' ? input.value : Number(input.value);
  else settings[input.name] = input.checked;
  applySettings();
  saveSettings();
});
$('reset-armoury').addEventListener('click', () => {
  if (!window.confirm('Reset your Armoury choices, tallies and achievements? Achievements your campaign record still earns (winning an act, for example) come straight back.')) return;
  progress.achievements = {};
  progress.counters = {};
  progress.fronts = {};
  progress.cosmetics = { palette: 'lapis', emblem: 'falcon', banner: 'pennant', cloth: 'colour', coat: 'ink' };
  checkAchievements(progress);
  applyPalette('lapis');
  renderer.cosmetics = progress.cosmetics;
  saveProgress();
  renderSettings();
  toast('Achievements and Armoury reset');
});
$('reset-progress').addEventListener('click', () => {
  if (!window.confirm('Reset campaign stars and honours, trials, Daily records, skirmish records, your Last Stand best, your veterans, the War Council and the tips you have seen? Achievements and the Armoury are kept. Export a backup first if you might want this save back.')) return;
  progress.stars = {};
  // Honours go too, or a reset battle would hand its stars straight back on the next win.
  progress.honours = {};
  progress.skirmish = {};
  progress.trials = {};
  progress.dailies = {};
  progress.ruleWins = {};
  progress.met = {};
  progress.foes = {};
  progress.survivalBest = 0;
  progress.survivalByMap = {};
  progress.hardWins = {};
  progress.veterans = [];
  progress.fallen = [];
  progress.campaignCustomLineup = false;
  progress.doctrine = 'none';
  progress.gambit = 'none';
  progress.seen = {};
  selectedLevel = null;
  selectedTrial = null;
  saveProgress();
  renderSettings();
  toast('Progress reset');
});

// ------------------------------------------------------------------ attract mode (menu background)
// The title battle favours the desert maps; the first one (while loading) is the Red Wadi.
const ATTRACT_MAPS = ['sunscar', 'sunscar', 'cinder', 'fogfen', 'iron-ridge', 'euphrates', 'damascus', 'ctesiphon', 'isfahan', 'alexandria', 'carthage', 'khorasan'];
function startAttract(mapId) {
  const ids = ATTRACT_MAPS.filter((id) => renderer.ready(id));
  const pick = mapId ?? (ids.length ? ids[Math.floor(Math.random() * ids.length)] : 'sunscar');
  const map = MAPS.find((m) => m.id === pick) ?? MAPS[0];
  const faction = 'persian'; // for their elephants; the forts stand far off either side
  S.attract = new Game({ mode: 'attract', mapId: map.id, seed: (Math.random() * 1e9) | 0, width: 2600, faction });
  // Both armies are on the march when the curtain rises, with the menu between them.
  const n = { player: 0, enemy: 0 };
  for (const u of S.attract.units) {
    if (u.def.combat) u.x = S.attract.width / 2 - S.attract.teams[u.team].dir * (250 + n[u.team]++ * 34);
  }
  S.attractEnd = 0;
  renderer.setGame(S.attract, { attract: true });
  audio.faction = S.attract.faction;
  audio.setAmbience(S.attract.weather, map.id);
}

// ------------------------------------------------------------------ battle lifecycle
// A briefing reads in a breath: whole sentences, up to about forty words.
function shortBrief(text) {
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [text];
  let out = '';
  for (const s of sentences) {
    const next = out + s;
    if (out && next.trim().split(/\s+/).length > 40) break;
    out = next;
  }
  return out.trim() || text;
}

function startBattle(cfg) {
  goFullscreen();
  audio.unlock();
  audio.ui('click');
  S.cfg = cfg;
  const seed = cfg.seed ?? ((Math.random() * 1e9) | 0);
  const levelDef = cfg.mode === 'drill' ? DRILLS.find((d) => d.id === cfg.drill) : undefined;
  const game = cfg._net?.game ?? cfg._replay?.game ?? new Game({
    mode: cfg.mode, level: cfg.level, levelDef, trial: cfg.trial, mapId: cfg.mapId,
    difficulty: cfg.difficulty, faction: cfg.faction, playerFaction: cfg.playerFaction,
    survivalFaction: cfg.survivalFaction, campaignDiff: cfg.campaignDiff, doctrine: cfg.doctrine,
    gambit: cfg.gambit, veterans: cfg.veterans, lineup: cfg.lineup, preset: cfg.preset, feature: cfg.feature, seed,
  });
  S.cheatSpeed = 1;
  S.focusToggle = false;
  S.atkHoldAt = 0;
  // The unit bar: the muster/custom lineup, or the trainable units this battle allows (capped to 8 cards).
  const pfUnits = PLAYER_FACTIONS.find((f) => f.id === game.playerFaction)?.units;
  const fallbackUnits = game.level?.units ?? (pfUnits && game.playerFaction !== 'arab' ? pfUnits : CORE_TRAINABLE);
  S.lineup = game.lineup ?? fallbackUnits.filter((t) => game.teams.player.allowed.has(t)).slice(0, 8);
  resetTrainTray();
  S.game = game;
  S.paused = false;
  S.relicOpen = false;
  S.replay = null;
  S.net = cfg._net ?? null;
  renderer.localTeam = audio.localTeam = localTeam();
  S.recorder = (!cfg._replay && !cfg._net && cfg.mode !== 'drill') ? new ReplayRecorder({
    mode: cfg.mode, level: cfg.level, trial: cfg.trial, mapId: game.map.id,
    difficulty: cfg.difficulty, faction: game.faction, playerFaction: game.playerFaction,
    survivalFaction: cfg.survivalFaction, campaignDiff: cfg.campaignDiff, doctrine: cfg.doctrine,
    gambit: cfg.gambit, veterans: cfg.veterans, lineup: cfg.lineup, preset: cfg.preset, feature: cfg.feature, seed,
  }) : null;
  S.lastReplay = null;
  S.gpCard = 0;
  S.gpAimX = null;
  app.classList.remove('replaying');
  $('replay-bar').hidden = true;
  $('net-chip').hidden = !S.net;
  S.timeScale = 1;
  S.endReal = null;
  S.resultShown = false;
  S.forgeOpen = false;
  S.nextUp = null;
  S.cardSuggestAt = 0;
  S.cardSuggest = null;
  S.incomeLog = [];
  S.hud = {};
  S.taught = new Set(); // one-off teaching prompts already shown this battle
  S.announceLater = [];
  S.contact = null;
  const battleNo = cfg.mode === 'campaign' ? CAMPAIGN.findIndex((l) => l.id === cfg.level) + 1 : 0;
  S.battleNo = battleNo;
  // What this player has learned (victories, in any order), not which battle this is: after Act I
  // either front teaches the same way. A control not yet shown is guided once, at most two a battle.
  const learned = learnedLevel(progress.stars, CAMPAIGN);
  S.controls = controlsFor({ reached: learned, all: allControlsFor(cfg) });
  S.coachQueue = battleNo && !cfg.trial && !cfg._replay
    ? FIELD_SCHOOL.filter((f) => f.at <= learned && S.controls.has(f.id) && !progress.seen[`fs-${f.id}`]).slice(0, 2)
    : [];
  S.coach = null;
  $('coach').hidden = true;
  applyControls();
  // The battle report's timeline: army strength every few seconds, and the moments that mattered.
  S.timeline = [];
  S.moments = [];
  speechReset();
  S.nextSample = 0;
  S.input = { pan: 0, jump: null, peekX: null, placing: null };
  S.placing = null;
  canvas.classList.remove('placing');
  S.mouse.attack = false;
  $('forge').hidden = true;
  $('modal-result').hidden = true;
  $('modal-pause').hidden = true;
  $('modal-relic').hidden = true;
  $('command').hidden = true;
  $('tip').hidden = true;
  $('lesson').hidden = true;
  unmarkLesson();
  $('toasts').innerHTML = '';
  toastLine.length = 0;
  hideMenus();
  app.dataset.screen = 'battle';
  // Its art may still be on the way: hold the clock behind a veil until it has arrived.
  if (!renderer.ready(game.map.id, game.faction, game.playerFaction)) {
    S.assetWait = true;
    $('battle-veil').hidden = false;
    const done = () => {
      if (S.game !== game) return;
      S.assetWait = false;
      $('battle-veil').hidden = true;
    };
    Promise.race([renderer.ensure(game.map.id, game.faction, game.playerFaction), new Promise((r) => setTimeout(r, 8000))]).then(done);
  }
  const local = S.net?.localTeam ?? 'player';
  if (local === 'enemy') {
    const enemyUnits = FACTIONS[game.faction]?.units ?? TRAINABLE;
    S.lineup = enemyUnits.filter((t) => game.teams.enemy.allowed.has(t));
  }
  renderer.setGame(game);
  if (local === 'enemy' && game.teams.enemy.fortress) {
    renderer.cam.x = Math.max(0, game.teams.enemy.fortress.x - renderer.view.w + 140);
    renderer.cam.target = renderer.cam.x;
  }
  requestAnimationFrame(() => {
    renderer.resize();
    syncMinimapSize();
  });
  buildCards();
  setupTips();
  audio.faction = game.faction;
  audio.playerFaction = game.playerFaction ?? 'arab';
  audio.playMusic('battle');
  audio.setIntensity(0.05);
  audio.setAmbience(game.weather, game.map.id);

  const level = game.level;
  const mapName = game.map.name;
  // Commanders who are with you from the start (Nu'man at Nahavand) join the Chronicle at once.
  if (cfg.mode === 'campaign') for (const t of [...(level.meets ?? []), ...(level.player.start ?? [])]) noteEncounter(game, { utype: t, team: 'player' });
  const diffTag = cfg.mode === 'campaign' && !cfg.trial && cfg.campaignDiff && cfg.campaignDiff !== 'normal'
    ? ` · ${CAMPAIGN_DIFFS.find((d) => d.id === cfg.campaignDiff)?.name ?? ''}` : '';
  const expTag = cfg.expedition ? `Expedition (${cfg.expedition.stage + 1}/${cfg.expedition.stages.length}) · ${mapName}` : null;
  const foeTag = cfg.mode === 'survival' && cfg.survivalFaction && cfg.survivalFaction !== 'ember'
    ? ` · ${LAST_STAND_FOES.find((f) => f.id === cfg.survivalFaction)?.name ?? ''}` : '';
  $('battle-name').textContent = expTag ?? (level ? `${level.name}${diffTag}` : cfg.mode === 'survival' ? `Last Stand · ${mapName}${foeTag}`
    : cfg.daily ? `Daily · ${cfg.daily.day} · ${presetOf(cfg.preset).name}` : `${mapName} · ${game.difficulty.name}${game.preset ? ` · ${presetOf(game.preset).name}` : ''}`);
  $('fort-enemy').querySelector('.fort-name').textContent = cfg.mode === 'survival' ? 'Next wave' : FACTIONS[game.faction].fort;
  app.classList.toggle('survival', cfg.mode === 'survival');

  if (level) {
    S.paused = true;
    S.briefing = true;
    const drill = cfg.mode === 'drill';
    const trial = game.trial;
    $('brief-kicker').textContent = drill ? `Practice drill · ${level.lesson}` : trial ? `${trial.kind === 'heroic' ? 'Heroic battle' : 'Challenge'} · ${trial.rule}` : `Battle ${levelNo(level.id)} · ${mapName}`;
    $('brief-title').textContent = level.name;
    const short = shortBrief(level.brief);
    $('brief-text').textContent = short;
    $('brief-honours').classList.remove('all');
    const bonus = level.honours?.length ?? 0;
    $('brief-more').hidden = short === level.brief && !bonus;
    // The button sits under what it opens: the rest of the words, or the rest of the goals.
    $(short === level.brief ? 'brief-honours' : 'brief-text').after($('brief-more'));
    $('brief-more').textContent = short === level.brief ? `Show ${bonus} bonus goal${bonus === 1 ? '' : 's'}` : 'Read more';
    const fromTitle = !!cfg.fromTitle && cfg.mode === 'campaign';
    $('brief-campaign').hidden = !fromTitle;
    $('brief-diff').hidden = !fromTitle;
    if (fromTitle) {
      const pills = $('brief-diff').querySelector('.diff-pills');
      pills.innerHTML = '';
      const cur = progress.campaignDiff ?? 'normal';
      for (const d of CAMPAIGN_DIFFS) {
        const b = el('button', `diff-pill${d.id === cur ? ' on' : ''}`);
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(d.id === cur));
        b.textContent = d.name;
        b.title = d.desc;
        b.addEventListener('click', () => {
          if (d.id === (progress.campaignDiff ?? 'normal')) return;
          audio.ui('click');
          progress.campaignDiff = d.id;
          saveProgress();
          launchCampaign(cfg.level, { fromTitle: true });
        });
        pills.append(b);
      }
    }
    $('brief-more').onclick = () => {
      audio.ui('click');
      $('brief-text').textContent = level.brief;
      $('brief-honours').classList.add('all');
      $('brief-more').hidden = true;
    };
    // Mission honours: the second and third stars, and what is already earned.
    const hon = $('brief-honours');
    hon.innerHTML = '';
    hon.hidden = drill || !level.honours;
    if (!drill) {
      const had = progress.honours?.[level.id] ?? [];
      hon.append(honourItem(level.objective?.label ?? `Win: destroy the ${FACTIONS[game.faction].fort}`, (progress.stars[level.id] ?? 0) > 0));
      (level.honours ?? []).forEach((h, i) => hon.append(honourItem(h.text, !!had[i])));
    }
    const goal = objectiveSummary(level);
    $('brief-objective').hidden = !goal;
    if (goal) $('brief-objective').innerHTML = `<span class="obj-badge">${OBJECTIVE_NAME[level.objective.kind]}</span> <span></span>`;
    if (goal) $('brief-objective').lastElementChild.textContent = goal;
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
    // Over the briefing: the ground you will fight on, and who is waiting there.
    $('brief-scene').style.backgroundImage = `url(assets/art/${game.map.art})`;
    const foes = [...(level.enemy.start ?? []), ...(level.enemy.script ?? []).flatMap((x) => x.spawn ?? [])];
    const chief = foes.find((t) => UNITS[t]?.commander || t === 'warlord');
    rank($('brief-foes'), [...(chief ? [chief] : []), ...faceOf([...new Set([...level.enemy.units, ...foes])])], 'enemy', game.faction);
    $('modal-brief').querySelector('.modal-card').scrollTop = 0;
    $('modal-brief').querySelector('.modal-card').classList.add('pinned-actions');
    $('modal-brief').querySelector('.cta').focus({ preventScroll: true });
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
  // A commander about to speak has the field: the briefing has just named the battle.
  if (settings.speeches !== false && S.cfg.mode === 'campaign' && S.startHeard !== speechKey() && speechesFor(S.cfg.level).some((sp) => sp.on === 'start')) return;
  if (S.cfg.mode === 'drill') announce(g.level.name, g.level.surviveUntil ? `Hold out for ${fmtTime(g.level.surviveUntil)}` : `Break the ${FACTIONS[g.faction].fort}`, 'teal');
  else if (g.level) announce(g.level.name, g.level.objective?.label ?? `Break the ${FACTIONS[g.faction].fort}`, 'teal');
  else if (g.mode === 'survival') announce('Last Stand', 'The first wave is coming. Dig in.', 'teal');
  else announce(g.map.name, `Against ${article(g.difficulty.name)} ${g.difficulty.name} commander`, 'teal');
}

function leaveBattle() {
  cancelPlacing();
  endCoach();
  endSpeech(true, false);
  if (S.net) {
    S.net.close();
    S.net = null;
  }
  S.replay = null;
  S.recorder = null;
  S.game = null;
  S.paused = false;
  S.relicOpen = false;
  app.classList.remove('replaying');
  $('replay-bar').hidden = true;
  $('net-chip').hidden = true;
  $('modal-pause').hidden = true;
  $('modal-result').hidden = true;
  $('modal-brief').hidden = true;
  $('modal-relic').hidden = true;
  $('tip').hidden = true;
  $('lesson').hidden = true;
  unmarkLesson();
  $('command').hidden = true;
  app.dataset.screen = 'menu';
  requestAnimationFrame(() => renderer.resize());
  startAttract();
  audio.playMusic('menu');
  audio.duck(false);
  showMenu(S.cfg?.muster ? 'muster' : S.cfg?.mode === 'campaign' ? 'campaign' : S.cfg?.daily ? 'daily' : S.cfg?.mode === 'skirmish' ? 'skirmish' : S.cfg?.mode === 'survival' ? 'survival' : 'title');
}

// A phone turned upright mid-battle pauses (the rotate hint covers the field until it turns back).
const portraitPhone = window.matchMedia?.('(orientation: portrait) and (max-width: 720px)');
portraitPhone?.addEventListener?.('change', (e) => {
  if (e.matches && inBattle() && !S.paused) pause(true);
});
function pause(on) {
  if (!S.game || S.resultShown || S.briefing || S.relicOpen) return;
  if (S.paused === on) return;
  S.paused = on;
  $('modal-pause').hidden = !on;
  if (!on) hideMenus();
  audio.duck(on);
  if (S.speech) {
    if (on) {
      S.speech.pausedAt = performance.now() / 1000;
      S.speech.voice?.pause?.();
    } else {
      if (S.speech.pausedAt != null) {
        S.speech.t0 += performance.now() / 1000 - S.speech.pausedAt;
        S.speech.pausedAt = null;
      }
      S.speech.voice?.resume?.();
    }
  }
  if (on) {
    S.keys.clear();
    endCoach();
    $('pause-slowmo').textContent = `Slow motion: ${S.focusToggle ? 'on' : 'off'}`;
    $('pause-slowmo').hidden = !!S.net;
    $('modal-pause').querySelector('.cta').focus();
  }
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  audio.ui('click');
  const act = btn.dataset.act;
  if (act === 'resume') pause(false);
  if (act === 'slowmo') {
    toggleFocus();
    pause(false);
  }
  if (act === 'restart') {
    if (S.cfg?._replay) startReplay(S.cfg._replay.data);
    else startBattle(S.cfg);
  }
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
    } else if (cfg.trial) {
      leaveBattle();
    } else if (cfg.expedition && S.game?.status === 'victory' && cfg.expedition.stage + 1 < cfg.expedition.stages.length) {
      const nextStage = cfg.expedition.stage + 1;
      const st = cfg.expedition.stages[nextStage];
      startBattle({
        mode: 'skirmish', muster: true,
        expedition: { stage: nextStage, stages: cfg.expedition.stages },
        mapId: st.mapId, difficulty: st.difficulty, faction: st.faction,
        lineup: cfg.lineup, doctrine: cfg.doctrine ?? 'none', veterans: progress.veterans ?? [],
      });
    } else if (cfg.mode === 'campaign') {
      const next = nextLevel(CAMPAIGN.find((l) => l.id === cfg.level));
      if (next) launchCampaign(next.id);
      else if (S.epilogueDue) openEpilogue(true);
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
const localTeam = () => S.net?.localTeam ?? 'player';
function recordCmd(cmd) {
  if (S.recorder && !S.replay && !S.game?.cheated) S.recorder.record(S.game.tickCount, localTeam(), cmd);
}
function sendOrRun(cmd, runLocal) {
  if (S.replay) return false;
  if (S.net) {
    S.net.queueCommand(cmd);
    return true;
  }
  const ok = runLocal();
  if (ok !== false) recordCmd(cmd);
  return ok;
}

function markCardOverflow() {
  const box = $('cards');
  toggle(box, 'more', box.scrollWidth > box.clientWidth + 2 && box.scrollLeft + box.clientWidth < box.scrollWidth - 2);
}
$('cards').addEventListener('scroll', markCardOverflow, { passive: true });
window.addEventListener('resize', () => requestAnimationFrame(markCardOverflow));
function buildCards() {
  if (!S.game || !S.lineup) return;
  const tid = localTeam();
  const box = $('cards');
  box.innerHTML = '';
  for (const k of Object.keys(cardEls)) delete cardEls[k];
  const newUnit = S.game.level?.unlock;
  S.lineup.forEach((type, idx) => {
    const def = UNITS[type];
    const key = idx + 1;
    const b = el('button', `card${type === newUnit && type !== 'miner' && type !== 'blade' && !progress.seen[`trained-${type}`] ? ' new' : ''}`);
    b.type = 'button';
    const cost = S.game.costOf(tid, type);
    const uname = unitName(type, S.game, tid);
    b.title = `${uname} (${key}): ${def.role}\n${def.desc}\n${cost} gold · ${def.pop} army · ${def.hp} health\nRight-click to cancel one from the queue.`;
    b.innerHTML = `<canvas></canvas><kbd data-key="train${key}">${keyLabel(keyOf(`train${key}`))}</kbd><span class="forge-pips"></span><span class="card-anvil" role="button" aria-label="An upgrade is ready at the Forge" hidden><img alt="" src="./assets/art/ui/hud-forge.webp"></span><span class="name">${uname}</span><span class="short" aria-hidden="true">${SHORT_NAME[type] ?? uname}</span><span class="cost-row"><span class="cost">${cost}</span><span class="eta"></span></span><span class="next-tag" hidden>Next</span><span class="queue" hidden></span><i class="progress"></i>`;
    // Its accessible name is the whole sentence: the short name and the numbers are for the eye.
    b.setAttribute('aria-label', `Train ${uname}, ${cost} gold`);
    b.title = '';
    // The full details follow the mouse (and keyboard focus). A tap is a tap: it trains, and shows
    // nothing that would cover the field.
    b.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') showInspect(type, b);
    });
    b.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') hideInspect();
    });
    b.addEventListener('focus', () => {
      if (b.matches(':focus-visible')) showInspect(type, b);
    });
    b.addEventListener('blur', hideInspect);
    b.addEventListener('click', (e) => {
      // A long press showed the details; it does not also train one.
      if (b._held) {
        b._held = false;
        return;
      }
      // The queue number cancels one from the queue (the touch way to right-click).
      if (e.target.closest('.queue, .next-tag')) {
        cancelUnit(type);
        return;
      }
      trainUnit(type);
    });
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      cancelUnit(type);
    });
    // Touch: press and hold a card to read about the unit.
    b.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      clearTimeout(b._press);
      b._held = false;
      b._press = setTimeout(() => {
        b._held = true;
        showPeek(type, b);
      }, 420);
    });
    const endPress = () => {
      clearTimeout(b._press);
      if (b._held) setTimeout(hidePeek, 1800);
    };
    b.addEventListener('pointerup', endPress);
    b.addEventListener('pointercancel', endPress);
    box.append(b);
    cardEls[type] = { b, queue: b.querySelector('.queue'), progress: b.querySelector('.progress'), eta: b.querySelector('.eta'), next: b.querySelector('.next-tag'), pips: b.querySelector('.forge-pips'), anvil: b.querySelector('.card-anvil') };
    cardEls[type].anvil.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = cardEls[type].anvil.dataset.id;
      if (id) toggleForge(true, id);
    });
    cardEls[type].anvil.addEventListener('pointerdown', (e) => e.stopPropagation());
    requestAnimationFrame(() => portrait(b.querySelector('canvas'), type, { w: b.querySelector('canvas').clientWidth || 80, h: b.querySelector('canvas').clientHeight || 58, team: tid, faction: S.game?.faction, game: S.game }));
  });
  renderCardForge.key = null;
  renderCardForge();
  requestAnimationFrame(markCardOverflow);
}

// ------------------------------------------------------------------ unit inspect panel
// Hovering a card shows what the unit is for: its numbers, what it beats and what beats it,
// and the exact damage rules, worked out from the damage table so they are always true.
const ARMOUR_NAME = { light: 'unarmoured', medium: 'medium armour', heavy: 'heavy armour', mounted: 'riders', siege: 'rams and wagons', engine: 'siege engines', beast: 'beasts', building: 'walls' };
const DTYPE_NAME = { slash: 'cuts', pierce: 'arrows', spear: 'spear thrusts', magic: 'naphtha fire', crush: 'heavy blows and stones', fire: 'burning' };
function unitNotes(type, def = UNITS[type]) {
  const notes = [];
  const t = def.atk?.type;
  if (t && DAMAGE[t]) {
    const up = Object.entries(DAMAGE[t]).filter(([a, m]) => m >= 1.15 && a !== 'building').map(([a, m]) => `+${Math.round((m - 1) * 100)}% against ${ARMOUR_NAME[a]}`);
    const down = Object.entries(DAMAGE[t]).filter(([a, m]) => m <= 0.75).map(([a, m]) => `${Math.round(m * 100)}% against ${ARMOUR_NAME[a]}`);
    if (up.length) notes.push(`Its ${DTYPE_NAME[t]} do ${up.join(', ')}.`);
    if (down.length) notes.push(`Only ${down.join(', ')}.`);
  }
  // Worked out with its own armour (heavy), so the numbers match what a battle does.
  if (type === 'shield') notes.push(`Braced from the front it takes ${Math.round(BRACE.pierce * DAMAGE.pierce[def.armor] * 100)}% of arrow damage and ${Math.round(BRACE.slash * DAMAGE.slash[def.armor] * 100)}% of cuts, and impales a charging rider.`);
  if (def.charge) notes.push(`A charge from a full gallop hits ${Math.round(def.charge.mult * 10) / 10}× as hard and knocks foes flying, but a braced Spearman impales it.`);
  if (def.duel) notes.push(`Deals ${Math.round(def.duel * 10) / 10}× damage to commanders, Ghuls and elephants.`);
  if (type === 'sapper') notes.push('Woven mantlet cuts frontal arrow damage in half; plants anti-cavalry Spiked Stakes, repairs friendly siege & walls out of combat, and hits fortifications for 2.5× damage.');
  if (type === 'banner') notes.push('Projects a 195-pace Rally Aura (+12% attack rate, morale-shock immunity, slow field bandaging). If he falls, nearby allies waver.');
  if (type === 'horsearcher') notes.push('Kites backward from closing melee while loosing Parthian shots over the saddle.');
  if (type === 'ballista') notes.push('Bolts pass through up to 3 foes in a line, and hit War Elephants and Ghuls 2.2× as hard, heavy armour, Cataphracts and engines 1.5×.');
  if (type === 'catapult') notes.push(`Throws ${Math.round(def.atk.range)} paces; the enemy tower reaches ${Math.round(600 * (S.game?.teams.enemy.mods.turretRange ?? 1))}, so it can shell the walls from just outside the tower's reach.`);
  if (def.vsTroops) notes.push(`Only ${Math.round(def.vsTroops * 100)}% as hard against ordinary soldiers: it is made for walls${type === 'ballista' ? ', beasts and iron' : ' and other engines'}.`);
  if (def.atk?.minRange) notes.push('Cannot hit anything too close: keep a line in front of it, and riders away from it.');
  const worst = Object.entries(DAMAGE).map(([d, row]) => [d, row[def.armor] ?? 1]).sort((a, b) => b[1] - a[1])[0];
  if (worst && worst[1] >= 1.2) notes.push(`Weakest to ${DTYPE_NAME[worst[0]]} (${Math.round(worst[1] * 100)}%).`);
  return notes;
}
function showInspect(type, card) {
  const box = $('inspect');
  // This battle's version of the soldier: Forge upgrades included, and challenge prices.
  const def = S.game ? S.game.defOf('player', type) : UNITS[type];
  const cost = S.game ? S.game.costOf('player', type) : def.cost;
  const beats = Object.entries(COUNTERS).filter(([foe, l]) => l.includes(type) && UNITS[foe] && foe !== 'miner').map(([foe]) => foe);
  const fears = (COUNTERS[type] ?? []).filter((t) => UNITS[t] && t !== 'miner');
  box.innerHTML = '<header><strong></strong><span></span></header><dl class="inspect-stats"></dl><p class="inspect-desc"></p><div class="inspect-row good"><b>Strong against</b><div class="mini"></div></div><div class="inspect-row bad"><b>Countered by</b><div class="mini"></div></div><ul class="inspect-notes"></ul>';
  box.querySelector('strong').textContent = def.name;
  box.querySelector('header span').textContent = def.role;
  const hp = Math.round(def.hp * (def.combat && S.game ? S.game.teams[localTeam()].mods.hp : 1));
  const reach = def.ranged || (def.atk?.range ?? 0) > 120 ? Math.round(def.atk.range) : def.atk && def.atk.range > UNITS[type].atk.range + 1 ? `long (${Math.round(def.atk.range)})` : 'melee';
  const stats = [['Cost', `${cost}`], ['Army', def.pop], ['Health', hp], ['Reach', reach], ['Armour', ARMOUR_NAME[def.armor] ?? def.armor]];
  box.querySelector('.inspect-stats').innerHTML = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  box.querySelector('.inspect-desc').textContent = def.desc + (def.ability && !def.ability.auto ? ` Ability (${keyLabel(keyOf('ability'))}): ${def.ability.name}.` : '');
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
  for (const n of unitNotes(type, def)) box.querySelector('.inspect-notes').append(Object.assign(el('li'), { textContent: n }));
  // What the Forge can do for this soldier in this battle, and what is already done.
  const g = S.game;
  const projects = g ? forgeProjects(g.teams[localTeam()]).filter((r) => (r.for ?? []).includes(type)) : [];
  if (projects.length) {
    const R = g.teams[localTeam()].research;
    const row = el('div', 'inspect-forge');
    row.append(Object.assign(el('b'), { textContent: 'Forge' }));
    const chips = el('div', 'fchips');
    for (const r of projects) {
      const st = R.done.has(r.id) ? 'done' : R.active?.id === r.id || R.queued?.id === r.id ? 'working' : '';
      const chip = el('span', `fchip ${st}`);
      chip.innerHTML = `<img alt="" src="${FORGE_ICON(r.id)}">`;
      chip.append(document.createTextNode(st === 'done' ? `${r.name} ✓` : st ? `${r.name} · forging` : `${r.name} · ${r.cost}`));
      chips.append(chip);
    }
    row.append(chips);
    box.append(row);
  }
  box.hidden = false;
  const r = card.getBoundingClientRect();
  const host = box.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
  box.style.left = `${Math.max(8, Math.min(window.innerWidth - box.offsetWidth - 8, r.left + r.width / 2 - box.offsetWidth / 2)) - host.left}px`;
  box.style.top = `${Math.max(8, r.top - box.offsetHeight - 10) - host.top}px`;
}
function hideInspect() {
  $('inspect').hidden = true;
}

// ------------------------------------------------------------------ dialogs own the keyboard
// While a dialog is open, the battlefield, the dock and the menus behind it are inert (no Tab, no
// clicks, no screen-reader focus), and focus returns to where it was when the dialog closes.
const dialogState = { open: false, before: null };
function syncDialogs() {
  const open = [...document.querySelectorAll('.modal')].some((m) => !m.hidden);
  for (const el of [$('stage-wrap'), $('dock'), ...document.querySelectorAll('.screen')]) el.inert = open;
  if (open && !dialogState.open) dialogState.before = document.activeElement;
  if (!open && dialogState.open && dialogState.before?.isConnected) dialogState.before.focus({ preventScroll: true });
  dialogState.open = open;
}
{
  const watch = new MutationObserver(syncDialogs);
  for (const m of document.querySelectorAll('.modal')) watch.observe(m, { attributes: true, attributeFilter: ['hidden'] });
}

// ------------------------------------------------------------------ Field School
const ctlOn = (id) => !S.controls || S.controls.has(id);
// The tips that are about one control, and the control each needs on screen.
const TIP_CONTROL = { control: 'command', hold: 'hold', holdArchers: 'hold', forge: 'forge', shelter: 'shelter', vein: 'shelter', resolve: 'rally' };
const tipReady = (id) => !TIP_CONTROL[id] || ctlOn(TIP_CONTROL[id]);
const CONTROL_EL = {
  hold: '[data-stance="hold"]', shelter: '#miners-btn', forge: '#forge-btn', formation: '#formation-btn',
  command: '#control-btn', flank: '#raid-btn', rally: '[data-order="rally"]', barrage: '[data-order="barrage"]', vanguard: '[data-order="vanguard"]',
};
// Controls not yet reached are not on screen at all, so a first battle is short to read.
function applyControls() {
  for (const [id, sel] of Object.entries(CONTROL_EL)) document.querySelector(sel)?.classList.toggle('fs-off', !ctlOn(id));
  const tools = ['formation', 'flank', 'shelter', 'command'].some(ctlOn);
  $('tactics-btn').classList.toggle('fs-off', !tools);
  $('tools').classList.toggle('fs-off', !tools);
  $('horn-wrap').classList.toggle('fs-off', !['rally', 'barrage', 'vanguard'].some(ctlOn));
  closeTrays();
}
function closeTrays() {
  $('tools').classList.remove('open');
  $('resolve-strip').classList.remove('open');
  $('tactics-btn').setAttribute('aria-expanded', 'false');
  $('horn-btn').setAttribute('aria-expanded', 'false');
}
$('tactics-btn').addEventListener('click', () => {
  audio.ui('click');
  const open = !$('tools').classList.contains('open');
  closeTrays();
  $('tools').classList.toggle('open', open);
  $('tactics-btn').setAttribute('aria-expanded', String(open));
});
$('horn-btn').addEventListener('click', () => {
  audio.ui('click');
  const open = !$('resolve-strip').classList.contains('open');
  closeTrays();
  $('resolve-strip').classList.toggle('open', open);
  $('horn-btn').setAttribute('aria-expanded', String(open));
});
// A tray closes once one of its orders is given.
for (const b of document.querySelectorAll('#tools button, #resolve-strip button')) b.addEventListener('click', () => setTimeout(closeTrays, 0));

// The first battle with a new control pauses once to show it: the control is ringed, one line
// says what it does, and using it (or "Got it") carries on.
function coachNext() {
  const g = S.game;
  if (!g || S.coach || !S.coachQueue?.length || g.status !== 'playing' || S.briefing || S.speech || S.paused || S.forgeOpen || S.placing) return;
  const item = S.coachQueue[0];
  // The war horn is shown when it can first be used, and the Forge's mastery when it opens.
  // Forge mastery is introduced inside the Forge, when it is first opened with mastery in it.
  if (item.id === 'capstones') {
    S.coachQueue.shift();
    return;
  }
  const order = ['rally', 'barrage', 'vanguard'].includes(item.id) ? RESOLVE_ORDERS.find((o) => o.id === item.id) : null;
  if (order && (g.teams[localTeam()].resolve ?? 0) < order.cost) return;
  if (!order && g.time < 4) return;
  const target = item.id === 'capstones' ? $('forge-btn') : document.querySelector(CONTROL_EL[item.id]);
  if (!target || target.classList.contains('fs-off')) {
    S.coachQueue.shift();
    return;
  }
  S.coachQueue.shift();
  showCoach(item, target);
}
function showCoach(item, target) {
  // On a phone the tools and the war horn live in trays: open the one holding the target.
  if (target.closest('#tools') && getComputedStyle($('tactics-btn')).display !== 'none') $('tools').classList.add('open');
  if (target.closest('#resolve-strip') && getComputedStyle($('horn-btn')).display !== 'none') $('resolve-strip').classList.add('open');
  S.coach = { item, target };
  $('tip').classList.add('held');
  const same = { hold: ['hold'], forge: ['forge'], command: ['control'], rally: ['resolve'] }[item.id] ?? [];
  same.forEach((id) => S.taught?.add(id));
  if (S.tips) S.tips.queue = S.tips.queue.filter((q) => !same.includes(q.id));
  progress.seen[`fs-${item.id}`] = true;
  saveProgress();
  $('coach-ico').src = `assets/art/${item.icon}.webp`;
  $('coach-title').textContent = item.name;
  $('coach-line').textContent = item.line;
  $('coach').hidden = false;
  requestAnimationFrame(placeCoach);
  audio.ui('hover');
}
function placeCoach() {
  const c = S.coach;
  if (!c) return;
  const r = c.target.getBoundingClientRect();
  const ring = $('coach-ring');
  ring.style.left = `${r.left - 6}px`;
  ring.style.top = `${r.top - 6}px`;
  ring.style.width = `${r.width + 12}px`;
  ring.style.height = `${r.height + 12}px`;
  const card = $('coach-card');
  const w = card.offsetWidth;
  const h = card.offsetHeight;
  card.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
  card.style.top = `${Math.max(8, r.top - h - 18)}px`;
}
function endCoach() {
  if (!S.coach) return;
  S.coach = null;
  $('coach').hidden = true;
  if (!S.speech) $('tip').classList.remove('held');
}
$('coach-ok').addEventListener('click', () => {
  audio.ui('click');
  endCoach();
});
// Using the ringed control carries on too (its own handler does what it does), and a control
// used before its guide came needs no guide.
document.addEventListener('click', (e) => {
  if (S.coach && S.coach.target.contains(e.target)) endCoach();
  if (!S.coachQueue?.length) return;
  S.coachQueue = S.coachQueue.filter((f) => {
    const used = !!CONTROL_EL[f.id] && !!document.querySelector(CONTROL_EL[f.id])?.contains(e.target);
    if (used) progress.seen[`fs-${f.id}`] = true;
    return !used;
  });
}, true);
window.addEventListener('resize', () => requestAnimationFrame(placeCoach));

// Touch: press and hold a card for a compact peek above it: name, what it costs and does, what it
// beats and what beats it. It never covers more than a strip of the field, and goes on release.
function showPeek(type, card) {
  const box = $('card-peek');
  const def = S.game ? S.game.defOf('player', type) : UNITS[type];
  const cost = S.game ? S.game.costOf('player', type) : def.cost;
  const names = (list) => list.map((t) => UNITS[t].name).join(', ');
  const beats = Object.entries(COUNTERS).filter(([foe, l]) => l.includes(type) && UNITS[foe] && foe !== 'miner').map(([foe]) => foe).slice(0, 3);
  const fears = (COUNTERS[type] ?? []).filter((t) => UNITS[t] && t !== 'miner').slice(0, 3);
  const reach = def.ranged || (def.atk?.range ?? 0) > 120 ? `reach ${Math.round(def.atk.range)}` : 'melee';
  box.innerHTML = '<header><strong></strong><span></span></header><p class="peek-stats"></p><p class="peek-desc"></p><p class="peek-vs"></p>';
  box.querySelector('strong').textContent = unitName(type, S.game, localTeam());
  box.querySelector('header span').textContent = def.role;
  box.querySelector('.peek-stats').textContent = `${cost} gold · ${def.pop} army · ${Math.round(def.hp)} health · ${reach}`;
  box.querySelector('.peek-desc').textContent = def.desc;
  const vs = [beats.length ? `Beats ${names(beats)}` : '', fears.length ? `Fears ${names(fears)}` : ''].filter(Boolean).join(' · ');
  box.querySelector('.peek-vs').textContent = vs;
  box.querySelector('.peek-vs').hidden = !vs;
  box.hidden = false;
  const r = card.getBoundingClientRect();
  const w = box.offsetWidth;
  box.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2))}px`;
  box.style.bottom = `${innerHeight - r.top + 8}px`;
}
function hidePeek() {
  $('card-peek').hidden = true;
}

// Phones and tablets: battles go full screen, so the browser's address bar does not eat the field
// (and, where the browser allows, the screen stays on its side). Pages cannot do this on an
// iPhone; there the title screen suggests adding the game to the Home Screen instead.
const STANDALONE = () => !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches);
const TOUCH_DEVICE = matchMedia('(pointer: coarse)');
function goFullscreen() {
  if (!settings.fullscreen || !TOUCH_DEVICE.matches || navigator.standalone || matchMedia('(display-mode: fullscreen)').matches || document.fullscreenElement) return;
  const root = document.documentElement;
  if (!root.requestFullscreen) return;
  root.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
}
// Installed before the game asked for the whole screen, it still opens under the phone's status
// bar: the first tap takes that strip back.
if (STANDALONE()) document.addEventListener('click', goFullscreen, true);
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
$('home-tip-close').addEventListener('click', () => {
  progress.seen.homeTip = true;
  saveProgress();
  $('home-tip').hidden = true;
});

function cancelPlacing() {
  if (!S.placing) return;
  S.placing = null;
  canvas.classList.remove('placing');
  document.querySelector('[data-order="barrage"]')?.classList.remove('aiming');
}

function trainUnit(type) {
  const g = S.game;
  if (!g || g.status !== 'playing' || S.briefing || S.replay) return;
  const tid = localTeam();
  audio.unlock();
  // Not yet: he is next in line, and trains by himself as soon as there is gold and room.
  const short = g.teams[tid].allowed.has(type) && g.teams[tid].queues[type].count < QUEUE_MAX && whyWait(type);
  if (short) {
    standNext(type, short);
    return;
  }
  if (S.nextUp === type) S.nextUp = null;
  if (S.net) {
    S.net.queueCommand({ c: 'train', u: type });
    audio.ui('buy');
    return;
  }
  const res = g.train(tid, type);
  if (res.ok) {
    recordCmd({ c: 'train', u: type });
    audio.ui('buy');
    S.tips?.flag(`train-${type}`);
    if (cardEls[type]?.b.classList.contains('new')) {
      cardEls[type].b.classList.remove('new');
      progress.seen[`trained-${type}`] = true;
      saveProgress();
    }
    return;
  }
  audio.ui('error');
  if (res.reason === 'queue') toast('That queue is full', 'warn');
}

// Next in line. A card you cannot pay for yet (or have no room for) is not refused: it waits,
// one at a time, and trains the moment it can. Pressing it again changes nothing, so tapping away
// at a key is safe; another card takes its place, and whatever cancels a unit (right-click, Shift
// and its key, the tag on the card) calls it off.
function whyWait(type) {
  const g = S.game;
  const tid = localTeam();
  if (g.teams[tid].gold < g.costOf(tid, type)) return 'gold';
  return g.popRoom(tid, type) ? null : 'pop';
}
function standNext(type, why) {
  const g = S.game;
  const tid = localTeam();
  const name = UNITS[type].name;
  if (S.nextUp !== type) {
    S.nextUp = type;
    audio.ui('click');
  }
  if (why === 'gold') {
    restartAnim($('gold').parentElement, 'short');
    if (!S.nextSaid) toast(`${name} next: trained as soon as there is ${g.costOf(tid, type)} gold`, 'gold');
    S.nextSaid = true;
  } else if (g.teams[tid].soldierCap != null && type !== 'miner') toast(`Small vanguard: soldiers may fill only ${VANGUARD_CAP} army places. ${name} next, when there is room`, 'warn');
  else toast(g.teams[tid].research.done.has('barracks') ? `Army limit reached: ${name} next, when there is room` : `Army limit reached: ${name} next, when there is room. A War Camp, from the Forge, makes room for 12 more`, 'warn');
}
function trainNext() {
  const type = S.nextUp;
  if (!type || S.game.status !== 'playing' || S.game.teams[localTeam()].queues[type].count >= QUEUE_MAX || whyWait(type)) return;
  trainUnit(type);
}
function cancelUnit(type) {
  if (S.nextUp === type) {
    S.nextUp = null;
    audio.ui('click');
    return;
  }
  if (sendOrRun({ c: 'cancel', u: type }, () => S.game?.cancel(localTeam(), type))) audio.ui('click');
}

function setStance(stance) {
  const g = S.game;
  if (!g || g.status !== 'playing' || S.briefing || S.replay) return;
  if (stance !== 'hold') cancelPlacing();
  if (sendOrRun({ c: 'stance', s: stance }, () => g.setStance(localTeam(), stance))) {
    audio.ui('click');
    S.tips?.flag(`stance-${stance}`);
  }
}

const FORMATIONS = ['normal', 'tight', 'loose'];
const FORMATION_LABEL = { normal: 'Normal', tight: 'Tight', loose: 'Loose' };
function cycleFormation() {
  const g = S.game;
  if (!g || g.status !== 'playing' || S.briefing || S.replay) return;
  const tid = localTeam();
  const cur = g.teams[tid].formationMode ?? 'normal';
  const next = FORMATIONS[(FORMATIONS.indexOf(cur) + 1) % FORMATIONS.length];
  if (sendOrRun({ c: 'formation', f: next }, () => g.setFormation(tid, next))) {
    audio.ui('click');
    toast(next === 'tight' ? 'Tight Phalanx: +15% frontal shield resist, softer to splash'
      : next === 'loose' ? 'Loose Skirmish: breaks fire chains & splash, wider gaps vs cavalry'
      : 'Standard formation');
  }
}

function sendCavalryRaid() {
  const g = S.game;
  if (!g || g.status !== 'playing' || S.briefing || S.replay) return;
  if (S.net) {
    S.net.queueCommand({ c: 'raid' });
    audio.ui('click');
    return;
  }
  const n = g.raidCavalry(localTeam());
  if (n > 0) {
    recordCmd({ c: 'raid' });
    toast(`${n} rider${n === 1 ? '' : 's'} ride out to flank the enemy rear`, 'gold');
  } else {
    audio.ui('error');
    toast('No fit cavalry ready to flank', 'warn');
  }
}

function toggleFocus() {
  if (!S.game || S.game.status !== 'playing' || S.net) return;
  S.focusToggle = !S.focusToggle;
  audio.ui('click');
}

function springTrap() {
  const g = S.game;
  if (!g || S.replay) return;
  if (!sendOrRun({ c: 'trap' }, () => g.springTrap(localTeam()))) return;
  audio.ui('click');
}
$('trap-btn').addEventListener('click', springTrap);

function issueResolveOrder(orderId, { aim = false, x = null } = {}) {
  const g = S.game;
  if (!g || g.status !== 'playing' || S.briefing || S.replay) return;
  const tid = localTeam();
  const ord = RESOLVE_ORDERS.find((o) => o.id === orderId);
  if (!ord) return;
  if ((g.teams[tid].resolve ?? 0) < ord.cost) {
    audio.ui('error');
    toast(`Need ${ord.cost} Resolve for ${ord.name}`, 'warn');
    return;
  }
  const aimX = x ?? (aim && orderId === 'barrage' && S.mouse.inside ? renderer.screenToWorld(S.mouse.x, S.mouse.y).x : null);
  const cmd = aimX != null ? { c: 'order', id: orderId, x: Math.round(aimX) } : { c: 'order', id: orderId };
  if (sendOrRun(cmd, () => g.useResolveOrder(tid, orderId, aimX).ok)) {
    audio.ui('click');
  }
}
for (const btn of document.querySelectorAll('[data-order]')) {
  btn.addEventListener('pointerdown', (e) => {
    btn._touch = e.pointerType !== 'mouse';
  });
  btn.addEventListener('click', () => {
    const id = btn.dataset.order;
    // On a touchscreen the Arrow Storm can be aimed: tap it, then tap the field. Tapping it again
    // looses the volley at the enemy front.
    if (id === 'barrage' && btn._touch && S.game) {
      const ord = RESOLVE_ORDERS.find((o) => o.id === id);
      if ((S.game.teams[localTeam()].resolve ?? 0) >= ord.cost && S.placing !== 'barrage') {
        S.placing = 'barrage';
        canvas.classList.add('placing');
        btn.classList.add('aiming');
        toast('Tap the field to aim the Arrow Storm, or tap Barrage again to loose it at the front', 'gold');
        return;
      }
      if (S.placing === 'barrage') cancelPlacing();
    }
    issueResolveOrder(id);
  });
}

function toggleMiners() {
  const g = S.game;
  if (!g || g.status !== 'playing' || S.briefing || S.replay) return;
  const tid = localTeam();
  const team = g.teams[tid];
  const next = team.minerMode === 'work' ? 'shelter' : 'work';
  sendOrRun({ c: 'miners', m: next }, () => g.setMinerMode(tid, next));
  audio.ui('click');
  toast(next === 'shelter' ? 'Miners take shelter: they man the tower and work the inner vein' : 'Miners back to the veins');
}

for (const btn of document.querySelectorAll('[data-stance]')) {
  btn.addEventListener('pointerdown', (e) => {
    btn._touch = e.pointerType !== 'mouse';
  });
  btn.addEventListener('click', () => {
    setStance(btn.dataset.stance);
    // On a touchscreen there is no right-click: Hold arms banner placement, and the next tap on
    // the field plants it there.
    if (btn.dataset.stance === 'hold' && btn._touch && S.game) {
      S.placing = 'hold';
      canvas.classList.add('placing');
      toast('Tap the field to plant the banner. Drag the banner to move it later.', 'gold');
    }
  });
}
$('miners-btn').addEventListener('click', toggleMiners);
$('formation-btn').addEventListener('click', cycleFormation);
$('raid-btn').addEventListener('click', sendCavalryRaid);
$('focus-btn').addEventListener('click', toggleFocus);
$('forge-btn').addEventListener('click', () => toggleForge());
$('control-btn').addEventListener('click', () => commandLead());

function toggleForge(force, focusId = null) {
  if (!S.game) return;
  cancelPlacing();
  if (S.game.teams[localTeam()].noForge && force !== false) {
    audio.ui('error');
    toast('The Forge is closed in this trial', 'warn');
    return;
  }
  S.forgeOpen = force ?? !S.forgeOpen;
  $('forge').hidden = !S.forgeOpen;
  if (S.forgeOpen) {
    S.forgeOpenedAt = performance.now();
    setText($('forge-sub'), S.net ? 'For this battle' : 'For this battle · slowed while open');
    renderForge();
    S.tips?.flag('forge');
    // The first time mastery is in it: open that group and say what it is.
    const mastery = $('forge-list').querySelector('.forge-group.mastery');
    if (mastery && !progress.seen['fs-capstones']) {
      progress.seen['fs-capstones'] = true;
      saveProgress();
      mastery.open = true;
      const note = el('p', 'mastery-note');
      note.textContent = 'New: mastery upgrades. Pick one of each pair; the other closes for this battle.';
      mastery.querySelector('summary').after(note);
    }
    if (focusId) {
      const tile = $('forge-list').querySelector(`.tech[data-id="${focusId}"]`);
      if (tile) {
        tile.focus({ preventScroll: true });
        restartAnim(tile, 'spot');
      }
    }
    // Swipe to what matters: the project asked for, else the one the smith suggests.
    if (SHORT.matches) {
      const list = $('forge-list');
      const tile = list.querySelector(focusId ? `.tech[data-id="${focusId}"]` : '.tech.suggested') ?? list.querySelector('.tech.ready');
      list.scrollLeft = tile ? tile.offsetLeft - list.offsetLeft - 8 : 0;
    }
  }
  audio.ui('click');
}
$('forge-close').addEventListener('click', () => toggleForge(false));
$('brief-campaign').addEventListener('click', () => {
  audio.ui('click');
  S.briefing = false;
  $('modal-brief').hidden = true;
  leaveBattle();
  showMenu('campaign');
});

// ------------------------------------------------------------------ the Forge
// A short list of projects, each tied to the soldiers it improves (their portraits sit on the
// tile, and a badge on their unit cards once it is done). One works at a time and one more can
// wait behind it; × (or a right-click) calls a project off for every coin back.
const FORGE_ICON = (id) => `assets/art/forge/${id}.webp`;
const forgeRes = (id) => ALL_RESEARCH.find((r) => r.id === id);
const forgeProjects = (team) => ALL_RESEARCH.filter((r) => !r.needs || r.needs.some((t) => team.allowed.has(t)));

function forgeScope(r, team) {
  if (r.id === 'barracks') return `Army ${team.popCap} → ${team.popCap + r.pop}`;
  if (r.id === 'walls') return team.fortress ? `${Math.round(team.fortress.maxHp)} → ${Math.round(team.fortress.maxHp * r.fort.hp)}` : 'Citadel';
  if (r.id === 'watch') return 'Tower';
  return null;
}

function forgeState(g, r) {
  const tid = localTeam();
  const team = g.teams[tid];
  const R = team.research;
  if (R.done.has(r.id)) return { cls: 'done', text: 'Done' };
  if (R.active?.id === r.id) return { cls: 'working', text: `Forging · ${Math.ceil(R.active.time - R.active.t)}s` };
  if (R.queued?.id === r.id) return { cls: 'queued', text: 'Next in line' };
  const check = g.canResearch(tid, r.id);
  if (check.reason === 'unavailable') return { cls: 'locked', text: 'Closed' };
  if (check.reason === 'lockedPair') return { cls: 'locked', text: `${r.pairName} pair chosen` };
  if (check.reason === 'requires') return { cls: 'locked', text: `After ${forgeRes(r.after).name}` };
  if (check.reason === 'busy') return { cls: 'busy', text: `${r.cost} · ${r.time}s` };
  if (check.reason === 'gold') return { cls: 'poor', text: `${r.cost} · ${Math.ceil(r.cost - team.gold)} short` };
  return { cls: check.queue ? 'ready queue' : 'ready', text: check.queue ? `Line up · ${r.cost}` : `${r.cost} · ${r.time}s` };
}

function forgeAct(r) {
  const g = S.game;
  if (!g || S.replay) return;
  const tid = localTeam();
  const R = g.teams[tid].research;
  if (R.done.has(r.id) || R.active?.id === r.id || R.queued?.id === r.id) return;
  if (S.net) {
    S.net.queueCommand({ c: 'research', id: r.id });
    audio.ui('buy');
    renderForge();
    return;
  }
  const res = g.research(tid, r.id);
  if (res.ok) {
    recordCmd({ c: 'research', id: r.id });
    audio.ui('buy');
    if (!S.forgeOpen) toast(res.queued ? `${r.name} will start after ${forgeRes(R.active.id).name}` : `The Forge begins ${r.name}`, 'gold');
  } else {
    audio.ui('error');
    const tile = $('forge-list').querySelector(`.tech[data-id="${r.id}"]`);
    if (tile) restartAnim(tile, 'deny');
    if (res.reason === 'gold') toast(`${r.name} needs ${Math.ceil(r.cost - g.teams[tid].gold)} more gold`, 'warn');
    if (res.reason === 'busy') toast('A project is already waiting. Call it off (×) to choose another', 'warn');
    if (res.reason === 'requires') toast(`Forge ${forgeRes(r.after).name} first`, 'warn');
    if (res.reason === 'lockedPair') toast(`Only one ${r.pairName} capstone may be forged per battle`, 'warn');
  }
  renderForge();
}

function forgeCancel(id) {
  const g = S.game;
  if (!g || S.replay) return;
  const r = forgeRes(id);
  if (sendOrRun({ c: 'cancelResearch', id }, () => g.cancelResearch(localTeam(), id))) {
    audio.ui('click');
    toast(`${r.name} called off: ${r.cost} gold returned`, 'gold');
    renderForge();
  }
}

// What each upgrade improves, in words a new player already has: the subjects, in the order a
// campaign meets them. Only subjects with an upgrade for this battle's units appear.
const FORGE_SUBJECTS = [
  ['camp', 'Miners and camp', ['picks', 'barracks']],
  ['soldiers', 'Soldiers', ['steel', 'armor', 'spears', 'oath']],
  ['archers', 'Archers and fire', ['bodkin', 'fire', 'focus']],
  ['riders', 'Riders', ['barding']],
  ['engines', 'Engines', ['firepots']],
  ['walls', 'Walls and tower', ['watch', 'walls']],
];
const forgeSubject = (r) => FORGE_SUBJECTS.find((s) => s[2].includes(r.id))?.[0] ?? 'soldiers';
const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// One suggestion a first-timer can just take: the upgrade that helps the most of the army in the
// field (or the camp, when the camp is what is short).
function forgeSuggest(g) {
  const tid = localTeam();
  const team = g.teams[tid];
  const army = g.units.filter((u) => u.team === tid && u.def.combat);
  let best = null;
  for (const r of forgeProjects(team)) {
    if (r.group === 'capstone') continue;
    const st = forgeState(g, r).cls;
    if (!/ready|poor/.test(st)) continue;
    let score = 0;
    let why = '';
    if (r.id === 'picks') {
      const miners = g.count(tid, 'miner');
      score = miners * 0.7;
      why = `More gold from your ${miners} miner${miners === 1 ? '' : 's'}`;
    } else if (r.id === 'barracks') {
      score = g.popUsed(tid) >= team.popCap - 2 ? 9 : 0;
      why = 'Your camp is nearly full';
    } else if (r.id === 'walls') {
      score = team.fortress && team.fortress.hp < team.fortress.maxHp * 0.6 ? 7 : 0;
      why = 'Your walls are badly damaged';
    } else if (r.for?.length) {
      const helped = army.filter((u) => r.for.includes(u.type)).length;
      score = helped;
      why = `Helps ${helped} of your ${army.length} soldiers`;
    }
    score /= r.cost / 300;
    if (score > 0 && (!best || score > best.score)) best = { id: r.id, why, score };
  }
  return best;
}

function buildForge(g) {
  const team = g.teams[localTeam()];
  const body = $('forge-list');
  body.innerHTML = '';
  body._game = g;
  const projects = forgeProjects(team);
  const groups = FORGE_SUBJECTS.map(([id, label]) => [id, label, projects.filter((r) => r.group !== 'capstone' && forgeSubject(r) === id)]);
  // Mastery joins later in the campaign, folded away until it is opened.
  if (ctlOn('capstones')) groups.push(['mastery', 'Mastery: one of each pair', projects.filter((r) => r.group === 'capstone')]);
  for (const [group, label, list] of groups) {
    if (!list.length) continue;
    const sec = el(group === 'mastery' ? 'details' : 'section', `forge-group ${group}`);
    // On a phone the projects are one row to swipe along: nothing in it folds away.
    if (group === 'mastery' && SHORT.matches) sec.open = true;
    sec.append(Object.assign(el(group === 'mastery' ? 'summary' : 'h4', 'label'), { textContent: label }));
    const grid = el('div', 'forge-grid');
    for (const r of list) {
      const b = el('button', 'tech');
      b.type = 'button';
      b.dataset.id = r.id;
      b.innerHTML = `<span class="tech-icon"><img alt=""></span><span class="tech-body"><strong></strong><span class="tech-why" hidden></span><span class="tech-brief"></span><span class="tech-more"></span></span><em class="tech-state"></em><span class="tech-x" role="button" aria-label="Call off: every coin back" hidden><svg class="x-mark" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg></span><i class="tech-bar"></i>`;
      const img = b.querySelector('img');
      img.src = FORGE_ICON(r.id);
      img.onerror = () => img.replaceWith(Object.assign(el('i', 'tech-fallback'), { innerHTML: '<svg viewBox="0 0 24 24"><path d="M3 8h13c0 2.5 2 4 5 4v1c-3 0-5 1-6 3H9c-1-2-3-3-5-3z"/><path d="M8 16l-1 4h10l-1-4"/></svg>' }));
      b.querySelector('strong').textContent = r.name;
      b.querySelector('.tech-brief').textContent = capFirst(r.brief);
      // Details: the exact numbers, the forge time and who it is for.
      const units = (r.for ?? []).filter((t) => team.allowed.has(t)).map((t) => UNITS[t].name);
      const scope = forgeScope(r, team);
      b.querySelector('.tech-more').textContent = [r.desc, `${r.time} s to forge.`, r.pairName ? `${r.pairName} pair: the other is closed once one is chosen.` : '', units.length && units.length <= 4 ? `For ${units.join(', ')}.` : '', scope ? `(${scope})` : ''].filter(Boolean).join(' ');
      b.addEventListener('click', (e) => {
        if (e.target.closest('.tech-x')) forgeCancel(r.id);
        else forgeAct(r);
      });
      b.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        forgeCancel(r.id);
      });
      // Keyboard: Delete or Backspace on a working or waiting project calls it off.
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          forgeCancel(r.id);
        }
      });
      grid.append(b);
    }
    sec.append(grid);
    body.append(sec);
  }
}

// The price says what to do: the gold it costs, how much is still needed, or that it is owned.
function forgePrice(g, r, st) {
  const team = g.teams[localTeam()];
  const R = team.research;
  if (st.cls === 'done') return 'Owned';
  if (st.cls === 'working') return `Forging ${Math.ceil(R.active.time - R.active.t)}s`;
  if (st.cls === 'queued') return 'Next';
  if (st.cls === 'poor') return `${r.cost} · need ${Math.ceil(r.cost - team.gold)}`;
  if (st.cls === 'ready queue') return `${r.cost} · next`;
  if (st.cls === 'locked') return st.text;
  return String(r.cost);
}

function renderForge() {
  const g = S.game;
  if (!g) return;
  const team = g.teams[localTeam()];
  const body = $('forge-list');
  if (body._game !== g) buildForge(g);
  const R = team.research;
  setText($('forge-gold'), String(Math.floor(team.gold)));
  // The suggestion holds still while the Forge is open, and moves on once it is taken.
  const sKey = `${[...R.done].join(',')}|${R.active?.id ?? ''}|${R.queued?.id ?? ''}|${S.forgeOpenedAt ?? 0}`;
  if (S.forgeSuggestKey !== sKey) {
    S.forgeSuggestKey = sKey;
    S.forgeSuggest = forgeSuggest(g);
  }
  for (const b of body.querySelectorAll('.tech')) {
    const r = forgeRes(b.dataset.id);
    const st = forgeState(g, r);
    const suggested = S.forgeSuggest?.id === r.id;
    const cls = `tech ${st.cls}${suggested ? ' suggested' : ''}`;
    if (b.className !== cls) {
      b.className = cls;
      b.querySelector('.tech-x').hidden = st.cls !== 'working' && st.cls !== 'queued';
      b.setAttribute('aria-disabled', st.cls === 'done' || st.cls === 'locked' || st.cls === 'busy' ? 'true' : 'false');
      const why = b.querySelector('.tech-why');
      why.hidden = !suggested;
      why.textContent = suggested ? `Suggested: ${S.forgeSuggest.why}` : '';
    }
    setText(b.querySelector('.tech-state'), forgePrice(g, r, st));
    setWidth(b.querySelector('.tech-bar'), R.active?.id === r.id ? R.active.t / R.active.time : st.cls === 'done' ? 1 : 0);
  }
}
$('forge-details').addEventListener('click', () => {
  audio.ui('click');
  const on = !$('forge').classList.contains('details');
  $('forge').classList.toggle('details', on);
  $('forge-details').setAttribute('aria-pressed', String(on));
});

// Badges on the unit cards: the finished upgrades each kind of soldier carries, and the one being
// forged for it. A badge opens the Forge on that project.
function renderCardForge() {
  const g = S.game;
  if (!g) return;
  const R = g.teams[localTeam()].research;
  // The anvil: on the cards of the soldiers the Forge's suggestion helps, while it can be bought.
  const forgeOn = ctlOn('forge') && !g.teams[localTeam()].noForge && !S.replay && !S.forgeOpen;
  const now = performance.now();
  if (now - (S.cardSuggestAt ?? 0) > 1000) {
    S.cardSuggestAt = now;
    S.cardSuggest = forgeOn ? forgeSuggest(g) : null;
  }
  const sr = forgeOn && S.cardSuggest ? forgeRes(S.cardSuggest.id) : null;
  // An upgrade for the whole army marks no single card: the Forge button's glow says it.
  const offer = sr && forgeState(g, sr).cls === 'ready' && (sr.for ?? []).filter((t) => cardEls[t]).length <= 2 ? sr : null;
  for (const [type, c] of Object.entries(cardEls)) {
    const r = offer && (offer.for ?? []).includes(type) ? offer : null;
    if (c.anvil.dataset.id !== (r?.id ?? '')) {
      c.anvil.dataset.id = r?.id ?? '';
      c.anvil.hidden = !r;
      c.anvil.title = r ? `${r.name}: ${r.brief}. Tap to see it at the Forge.` : '';
    }
  }
  const key = `${[...R.done].join(',')}|${R.active?.id ?? ''}|${R.queued?.id ?? ''}`;
  if (renderCardForge.key === key && renderCardForge.game === g) return;
  const fresh = renderCardForge.game === g ? new Set([...R.done].filter((id) => !renderCardForge.done?.has(id))) : new Set();
  renderCardForge.key = key;
  renderCardForge.game = g;
  renderCardForge.done = new Set(R.done);
  for (const [type, c] of Object.entries(cardEls)) {
    const box = c.pips;
    box.innerHTML = '';
    for (const r of forgeProjects(g.teams[localTeam()])) {
      if (!(r.for ?? []).includes(type)) continue;
      const state = R.done.has(r.id) ? 'done' : R.active?.id === r.id ? 'working' : R.queued?.id === r.id ? 'queued' : null;
      if (!state) continue;
      const pip = el('span', `pip ${state}`);
      pip.innerHTML = `<img alt="" src="${FORGE_ICON(r.id)}">`;
      pip.title = `${r.name}: ${state === 'done' ? r.brief : state === 'working' ? 'being forged' : 'next at the Forge'}`;
      pip.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleForge(true, r.id);
      });
      box.append(pip);
    }
    // The card's soldier wears what was just forged.
    if ([...fresh].some((id) => (forgeRes(id).for ?? []).includes(type))) {
      const cvs = c.b.querySelector('canvas');
      portrait(cvs, type, { w: cvs.clientWidth || 80, h: cvs.clientHeight || 58, game: g });
      restartAnim(c.b, 'forged');
    }
  }
}

// ------------------------------------------------------------------ commanding a soldier
function commandUnit(u) {
  const g = S.game;
  const tid = localTeam();
  if (!g || !u || S.paused || S.replay || u.team !== tid || !ctlOn('command')) return false;
  if (S.net) {
    S.net.queueCommand({ c: 'control', id: u.id });
  } else {
    if (!g.control(tid, u.id)) return false;
    recordCmd({ c: 'control', id: u.id });
  }
  S.tips?.flag('control');
  const def = UNITS[u.type];
  $('command').hidden = false;
  $('command-name').textContent = unitName(u.type, g, tid);
  $('command-ability').textContent = def.ability ? def.ability.name : 'Dig / strike';
  portrait($('command-portrait'), u.type, { w: 64, h: 64, team: tid, faction: g.faction, game: g });
  return true;
}

function releaseCommand() {
  const g = S.game;
  const tid = localTeam();
  if (!g || g.teams[tid].controlled == null) return false;
  if (S.net) {
    S.net.queueCommand({ c: 'control', id: null });
    S.net.queueCommand({ c: 'input', i: { move: 0, attack: false, dodge: false, charging: false, releaseCharge: false } });
  } else {
    g.control(tid, null);
    g.setInput(tid, { move: 0, attack: false, dodge: false, charging: false, releaseCharge: false });
    recordCmd({ c: 'control', id: null });
    recordCmd({ c: 'input', i: { move: 0, attack: false, dodge: false, charging: false, releaseCharge: false } });
  }
  S.atkHoldAt = 0;
  S.input.peekX = null;
  $('command').hidden = true;
  return true;
}

function commandLead() {
  const g = S.game;
  if (!g || S.replay) return;
  const tid = localTeam();
  if (g.teams[tid].controlled != null) {
    releaseCommand();
    return;
  }
  if (renderer.hover && !renderer.hover.dead && renderer.hover.team === tid) {
    commandUnit(renderer.hover);
    return;
  }
  const army = g.units.filter((u) => u.team === tid && !u.dead && !u.sheltered && u.def.combat);
  const pool = army.length ? army : g.units.filter((u) => u.team === tid && !u.dead && !u.sheltered);
  if (!pool.length) {
    toast('No soldiers to command', 'warn');
    return;
  }
  pool.sort((a, b) => (tid === 'enemy' ? a.x - b.x : b.x - a.x));
  commandUnit(pool[0]);
}

function cycleCommand() {
  const g = S.game;
  if (!g || S.replay) return;
  const tid = localTeam();
  const army = g.units.filter((u) => u.team === tid && !u.dead && !u.sheltered && u.def.combat).sort((a, b) => (tid === 'enemy' ? a.x - b.x : b.x - a.x));
  if (!army.length) return;
  const cur = army.findIndex((u) => u.id === g.teams[tid].controlled);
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
      { id: 'blade', when: (t) => flags.has('train-miner') || t.since > 10, tally: () => [Math.min(5, g.count('player', 'blade') + (g.teams.player.queues.blade?.count ?? 0)), 5] },
      { id: 'attack', when: () => g.count('player', 'blade') >= 5, doneOn: 'stance-attack' },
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
    // A lesson about one kind of soldier is learnt by training him.
    if (LESSON_CARD[item.id]) item.doneOn ??= `train-${LESSON_CARD[item.id]}`;
  }
  // Mangonels exist for walls that will not fall: suggest them once a battle drags on untouched.
  if (g.teams.player.allowed.has('catapult') && g.teams.enemy.fortress && !progress.seen.siegeNudge) {
    queue.push({ id: 'siegeNudge', when: () => g.time > 240 && g.teams.enemy.fortress.hp >= g.teams.enemy.fortress.maxHp * 0.95 && !g.count('player', 'catapult'), once: true, skip: () => progress.seen.siegeNudge || g.count('player', 'catapult') > 0 });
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
    done: (f) => flags.has(f),
  };
}

function updateTips() {
  const T = S.tips;
  const g = S.game;
  if (!T || !settings.tips || !g || g.status !== 'playing') return;
  const now = performance.now() / 1000;
  // A tip stays until it is dismissed or done: no racing to read it mid-battle.
  if (T.current) {
    placeLesson();
    return;
  }
  if (S.coach) return;
  const next = T.queue[0];
  if (!next) return;
  // One thing at a time: no card to read while a commander speaks. A lesson that points at its
  // control sits by the dock, out of his way, and need not wait.
  if (S.speech && !lessonTarget(next.id)) return;
  // A lesson already done (a Miner bought during the opening speech) is skipped, not shown late.
  if (next.skip?.() || !tipReady(next.id) || (next.doneOn && T.done?.(next.doneOn))) {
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

// Touchscreens get tips in their own words (tap the card) instead of keys and right-clicks.
const touchFirst = () => (S.mouse.seen ? S.mouse.pointerType === 'touch' : !!window.matchMedia?.('(pointer: coarse)').matches);
// Where each lesson points: at the control it is about. People learn a control by using it, not by
// reading of it in a corner (research/whole-game-review.md), so the lesson stands beside it, says
// its piece in a line, and goes when the thing is done.
const LESSON_CARD = {
  intro: 'miner', blade: 'blade', archer: 'archer', shield: 'shield', brace: 'shield', elephant: 'shield', lancer: 'lancer', storm: 'storm',
  mubariz: 'mubariz', catapult: 'catapult', siegeNudge: 'catapult', sapper: 'sapper', banner: 'banner', horsearcher: 'horsearcher', ballista: 'ballista',
};
const LESSON_AT = {
  attack: '[data-stance="attack"]', chains: '[data-stance="defend"]', raidDefend: '[data-stance="defend"]', mend: '[data-stance="defend"]', gather: '[data-stance="attack"]', hold: '[data-stance="hold"]', holdArchers: '[data-stance="hold"]',
  control: '#control-btn', shelter: '#miners-btn', vein: '#miners-btn', forge: '#forge-btn', resolve: '#resolve-strip', trap: '#trap-btn',
};
function lessonTarget(id) {
  // On screen, that is: a phone hides the orders while you command a soldier.
  const shown = (e) => (e && e.offsetWidth && e.offsetHeight && getComputedStyle(e).visibility !== 'hidden' ? e : null);
  if (LESSON_CARD[id]) return shown(cardEls[LESSON_CARD[id]]?.b);
  const target = LESSON_AT[id] && document.querySelector(LESSON_AT[id]);
  if (!target) return null;
  // On a phone the tools and the horn are in trays: point at the button that opens the tray.
  return shown(target) ?? (target.closest('#tools') ? shown($('tactics-btn')) : target.closest('#horn-wrap') ? shown($('horn-btn')) : null);
}
const lessonLine = (tip) => tip.brief ?? tip.text;
function openTip(id, { full = false } = {}) {
  const tip = TIPS[id];
  if (!tip) return;
  const T = S.tips;
  const points = !full && !!lessonTarget(id);
  const long = (touchFirst() && tip.touch) || keyText(tip.text);
  $('lesson-title').textContent = tip.title;
  $('lesson-line').textContent = lessonLine(tip);
  $('tip-title').textContent = tip.title;
  $('tip-text').textContent = full ? long : lessonLine(tip);
  $('tip-more').hidden = full || !tip.brief;
  $('lesson').hidden = !points;
  $('tip').hidden = points;
  $('tip-replay').hidden = points;
  $('tip-prev').hidden = !full || !T || T.history.length < 2;
  if (points) placeLesson(true);
  else unmarkLesson();
}
function unmarkLesson() {
  document.querySelector('.taught')?.classList.remove('taught');
}
// Keep the lesson over its control (cards scroll, trays open, the window turns), and its count true.
function placeLesson(now = false) {
  const T = S.tips;
  if (!T?.current || $('lesson').hidden) return;
  const t = performance.now();
  if (!now && t - (placeLesson.at ?? 0) < 200) return;
  placeLesson.at = t;
  const tally = T.current.tally?.();
  $('lesson-n').hidden = !tally;
  if (tally) {
    $('lesson-n').textContent = `${tally[0]} of ${tally[1]}`;
    if (tally[0] >= tally[1]) {
      closeTip();
      return;
    }
  }
  const target = lessonTarget(T.current.id);
  if (!target) {
    openTip(T.current.id);
    return;
  }
  if (!target.classList.contains('taught')) {
    unmarkLesson();
    target.classList.add('taught');
    target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
  const box = $('lesson');
  const r = target.getBoundingClientRect();
  const w = box.offsetWidth;
  const x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  box.style.left = `${Math.round(x)}px`;
  // Over its control, or under one that is itself at the top of the screen.
  const under = r.top < innerHeight * 0.4;
  box.classList.toggle('under', under);
  box.style.top = under ? `${Math.round(r.bottom + 14)}px` : 'auto';
  box.style.bottom = under ? 'auto' : `${Math.round(innerHeight - r.top + 14)}px`;
  box.style.setProperty('--at', `${Math.round(Math.max(18, Math.min(w - 18, r.left + r.width / 2 - x)))}px`);
}

// Show a tip now, ahead of the queue: the moment something happens is the moment to learn it.
// once: only ever once per player (it is remembered); otherwise once per battle.
function teach(id, { once = false } = {}) {
  const T = S.tips;
  if (!T || !settings.tips || !TIPS[id] || S.taught?.has(id) || !tipReady(id)) return;
  if (once && progress.seen[id]) return;
  S.taught?.add(id);
  if (once) {
    progress.seen[id] = true;
    saveProgress();
  }
  T.queue.unshift({ id, when: () => true, doneOn: { shelter: 'shelter', holdArchers: 'stance-hold', raidDefend: 'stance-defend', chains: 'stance-defend', mend: 'stance-defend', gather: 'stance-attack' }[id] ?? (LESSON_CARD[id] && `train-${LESSON_CARD[id]}`) });
  if (T.current && T.current.id !== id) closeTip();
  T.lastClose = 0;
}

// Reopen tips already shown this battle, newest first.
function replayTip(step = -1) {
  const T = S.tips;
  if (!T?.history.length) return;
  T.cursor = (T.cursor + step + T.history.length) % T.history.length;
  T.current = { id: T.history[T.cursor], replay: true };
  openTip(T.history[T.cursor], { full: true });
}

function closeTip() {
  if (!S.tips?.current) return;
  S.tips.current = null;
  S.tips.lastClose = performance.now() / 1000;
  $('tip').hidden = true;
  $('lesson').hidden = true;
  $('tip-replay').hidden = false;
  unmarkLesson();
}
$('lesson-close').addEventListener('click', () => {
  audio.ui('click');
  closeTip();
});
for (const id of ['tip-more', 'lesson-more']) {
  $(id).addEventListener('click', () => {
    audio.ui('click');
    if (S.tips?.current) openTip(S.tips.current.id, { full: true });
  });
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

// When the fighting is off screen (the camera left at home, the army marched on), a small button at
// that edge says so: one tap (or Space) frames the front. The camera never moves on its own here.
function frontCue(g) {
  const now = performance.now();
  if (now - (frontCue.at ?? 0) < 250) return;
  frontCue.at = now;
  const b = $('front-cue');
  const c = S.contact;
  let side = null;
  if (c && g.status === 'playing' && !S.replay && g.time - c.t < 2.5 && g.teams[localTeam()].controlled == null && !S.placing) {
    const canvasW = renderer.view.cssW ?? canvas.clientWidth;
    const left = renderer.screenToWorld(0, 0).x;
    const right = renderer.screenToWorld(canvasW, 0).x;
    if (c.x < left + 30) side = 'left';
    else if (c.x > right - 30) side = 'right';
  }
  if (!side) {
    if (!b.hidden) b.hidden = true;
    return;
  }
  b.dataset.side = side;
  if (b.hidden) {
    b.hidden = false;
    restartAnim(b, 'cue-in');
  }
}
$('front-cue').addEventListener('click', () => {
  audio.ui('click');
  if (S.contact) S.input.jump = S.contact.x;
  $('front-cue').hidden = true;
});

// The status column under the minimap (chips, objective, water, trap) grows and shrinks with the
// battle. Speeches, tips and announcements are placed below it, so it is never covered.
function layoutStack() {
  const now = performance.now();
  if (now - (layoutStack.at ?? 0) < 200) return;
  layoutStack.at = now;
  const stack = document.querySelector('.hud-stack');
  const wrap = $('stage-wrap');
  if (!stack || !wrap) return;
  const bottom = Math.round(stack.getBoundingClientRect().bottom - wrap.getBoundingClientRect().top);
  if (bottom !== layoutStack.last) {
    layoutStack.last = bottom;
    wrap.style.setProperty('--stack-bottom', `${bottom}px`);
  }
}

// ------------------------------------------------------------------ game events → UI
function handleUiEvents(events) {
  const g = S.game;
  for (const e of events) {
    if (S.speechSaid) speechEvent(e);
    // Where the fighting is, for "See the front".
    if (e.type === 'hit' && e.x != null && (e.team === 'player' || e.team === 'enemy')) S.contact = { x: e.x, t: g.time };
    switch (e.type) {
      case 'spawn':
        noteEncounter(g, e);
        // Riders appear and you have Spearmen: show how to stop a charge.
        if (e.team === 'enemy' && (e.utype === 'lancer' || e.utype === 'cataphract') && g.teams.player.allowed.has('shield')) teach('brace', { once: S.cfg.mode !== 'drill' && !g.level?.tips?.includes('brace') });
        // A champion's job, the moment it exists: an enemy commander, Ghul or elephant takes the field.
        if (e.team === 'enemy' && g.teams.player.allowed.has('mubariz') && (UNITS[e.utype]?.commander || UNITS[e.utype]?.beast || e.utype === 'brute')) teach('mubariz', { once: S.cfg.mode !== 'drill' });
        break;
      case 'waystation':
        if (e.owner === 'player') toast('Waystation secured: forward gold drop-off & caravan toll active', 'gold');
        else if (e.owner === 'enemy') toast('The enemy seized the Waystation', 'warn');
        break;
      case 'elephantPanic':
        toast('War elephant panicked! It stampedes back through its own ranks!', 'gold');
        break;
      case 'escortSpawn':
        if (e.utype === 'ram') toast(`A ram rolls out (${e.n} of ${e.of})`, 'gold');
        else toast(`${e.utype === 'wagon' ? 'A wagon' : 'A column'} sets out for home (${e.n} of ${e.of})`, 'gold');
        break;
      case 'arrive':
        toast(`${UNITS[e.utype]?.name ?? 'They'} made it home (${e.n})`, 'gold');
        break;
      case 'ramArrive':
        announce('A ram is at the walls!', `${e.n} of ${g.objective?.need ?? e.n} needed to break the gate`, 'gold');
        break;
      case 'freed':
        announce('The captives are free!', 'Cover them all the way home', 'gold');
        break;
      case 'wagonsRoll':
        announce('The road is open', 'Bring the wagons home', 'gold');
        break;
      case 'ambush':
        announce(e.msg, 'Break their army', 'gold');
        break;
      case 'provoked':
        announce('They have seen you', keyText('Now fall back ([defend]) and draw them out after you'), 'gold');
        break;
      case 'handover':
        toast(`${e.msg}. ${e.sub}.`, 'warn');
        break;
      case 'plan':
        // The enemy commits to its plan: the scouts give you a moment's warning.
        if (e.team === 'enemy') {
          announce(e.kind === 'sally' ? 'The gates open!' : 'Scouts report', e.msg, 'warn');
          audio.ui('error');
        }
        break;
      case 'gather':
        // Under siege: your recruits wait inside the gate for one another.
        if (e.team === localTeam()) teach('gather', { once: S.cfg.mode !== 'drill' });
        break;
      case 'sortie':
        if (e.team === localTeam()) {
          toast(`${e.count} recruits sally out together`, 'gold');
        } else if (e.count >= 3) toast(`Their gate opens: ${e.count} sally out together`, 'warn');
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
      // The later campaign battles.
      case 'beaconLit':
        S.moments?.push({ t: g.time, label: `Beacon ${e.lit} lit`, ally: true });
        if (e.lit === e.of) announce('The wadi is lit!', 'Nowhere left to hide', 'gold');
        else toast(`Beacon ${e.n + 1} is burning (${e.lit} of ${e.of})`, 'gold');
        break;
      case 'beaconThreat':
        toast(`Raiders are putting out beacon ${e.n + 1}: strike them!`, 'warn');
        break;
      case 'beaconDoused':
        announce(`Beacon ${e.n + 1} is out`, 'Light it again', 'warn');
        break;
      case 'revealed':
        announce('Ambush!', 'Outlaws waiting in the dark beyond the fire', 'warn');
        break;
      case 'chainTired':
        if (!S.taught?.has('chainTired')) {
          S.taught?.add('chainTired');
          announce('The chain turns amber', keyText('They are exhausted: turn and strike ([attack])'), 'gold');
        } else toast('A chained block is exhausted: strike now!', 'gold');
        break;
      case 'chainBroken':
        S.moments?.push({ t: g.time, label: 'Chain broken', ally: true });
        toast(`Chain broken: ${g.objective?.progress ?? ''} of ${g.objective?.need ?? ''}${e.tired ? ' (exhausted)' : ''}`, 'gold');
        break;
      case 'trapArmed':
        toast(keyText('The columns are in place: sound the horn ([trap]) when you choose'), 'gold');
        break;
      case 'trapReady':
        announce('Every rider is in place', 'Sound the horn!', 'gold');
        break;
      case 'trapSprung':
        S.moments?.push({ t: g.time, label: 'The trap sprung', ally: true });
        announce('The trap is sprung!', `${e.n} riders fall on their rear${e.hero ? `, with ${UNITS[e.hero].name}` : ''}`, 'gold');
        break;
      case 'floodWarn':
        announce('The dikes are breaking!', 'Get off the low ground', 'warn');
        break;
      case 'flood':
        S.moments?.push({ t: g.time, label: 'The fields flood' });
        announce('The fields are flooded', 'Horses and engines can barely move in the mud', 'warn');
        break;
      case 'dried':
        toast('The fields have dried: the ground is firm again', 'gold');
        break;
      case 'nightfall':
        toast('Night falls over the valley', 'warn');
        break;
      case 'wellTaken':
        S.moments?.push({ t: g.time, label: `Well ${e.n + 1} taken`, ally: true });
        announce(e.held === e.of ? 'The last well is yours' : `Well ${e.n + 1} is yours`, e.held === e.of ? 'Hold it!' : 'Drink, then march on', 'gold');
        break;
      case 'wellReinforced':
        toast('More outlaws come to guard the next well', 'warn');
        break;
      case 'thirstWarn':
        toast('The water skins are running low', 'warn');
        break;
      case 'thirst':
        announce('Out of water', 'Your soldiers falter: reach a well', 'warn');
        break;
      case 'sandstorm':
        if (e.on) toast('A sandstorm sweeps across the Samawa', 'warn');
        break;
      case 'trenchBreached':
        S.moments?.push({ t: g.time, label: 'Earthworks breached', ally: e.by === 'player' });
        announce(`${e.label ?? 'Earthworks'} breached!`, 'The road ahead is open', 'gold');
        break;
      case 'battlePhase':
        S.moments?.push({ t: g.time, label: e.name, ally: true });
        announce(e.name, `${e.sub ? `${e.sub} · ` : ''}${e.gold} gold, and your soldiers steady`, e.storm ? 'warn' : 'gold');
        break;
      case 'coastWarn':
        toast('The fire-ships take aim: move out of the marked ground!', 'warn');
        break;
      case 'coastTower':
        S.moments?.push({ t: g.time, label: `${e.name} seized`, ally: true });
        toast(`${e.name} taken! Hold every signal tower to drive the fleet off.`, 'gold');
        break;
      case 'coastTowerLost':
        toast(`${e.name} is lost again: leave a guard on it.`, 'warn');
        break;
      case 'coastSilenced':
        S.moments?.push({ t: g.time, label: 'Fire-ships driven off', ally: true });
        announce('The fire-ships withdraw!', 'Every signal tower is yours', 'gold');
        break;
      case 'postTaken':
        toast(`${e.name} is yours: the city's hope fades faster`, 'gold');
        break;
      case 'postLost':
        toast(`${e.name} is lost`, 'warn');
        break;
      case 'sallyBeaten':
        toast(`The sally is beaten back: the city's resolve falls to ${Math.ceil(e.resolve)}`, 'gold');
        break;
      case 'reliefWarn':
        announce('A Roman relief is coming', `Up the coast road behind you, in ${e.in} s`, 'warn');
        break;
      case 'reliefArrives':
        S.moments?.push({ t: g.time, label: 'Roman relief' });
        announce('The relief is here!', 'Turn and break it', 'warn');
        break;
      case 'reliefBeaten':
        announce('The relief is broken', 'The city has no hope left', 'gold');
        break;
      case 'surrender':
        S.moments?.push({ t: g.time, label: 'The city yields', ally: true });
        break;
      case 'script':
        if (e.msg) announce(e.msg, e.sub ?? '', 'warn');
        // A raid teaches Shelter once it has joined; before that (battle 1), Defend.
        if (e.raid) teach(ctlOn('shelter') ? 'shelter' : 'raidDefend');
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
        S.moments?.push({ t: g.time, label: `${UNITS[e.hero]?.name.split(' ')[0] ?? 'Relief'} arrives`, ally: true });
        announce(e.msg, e.sub ?? '', 'gold');
        if (settings.follow !== false && !settings.reduceMotion) S.input.jump = 420;
        if (e.rout) setTimeout(() => S.game === g && toast('The enemy army is breaking!', 'gold'), 1800);
        break;
      case 'siegeSoon':
        toast('War drums in the hills: the siege hour comes at 8:00', 'warn');
        break;
      case 'siegeHour':
        S.moments?.push({ t: g.time, label: e.stage === 1 ? 'Siege hour' : 'Walls crumble' });
        announce(e.stage === 1 ? 'The siege hour' : 'The walls crumble', e.stage === 1 ? 'Towers falter and walls give: break them, or be broken' : 'Every blow on the walls now counts double', 'warn');
        break;
      case 'wave': {
        const facName = e.faction && e.faction !== 'ember' ? `${FACTIONS[e.faction]?.name ?? ''} · ` : '';
        const mut = e.mutator ? ` (${e.mutator[0].toUpperCase()}${e.mutator.slice(1)})` : '';
        const sub = e.n % 10 === 0 && (!e.faction || e.faction === 'ember') ? 'The Ifrit leads this one'
          : e.n % 5 === 0 ? `${facName}Heavy vanguard leads the charge${mut}`
          : `${facName}${e.size} warriors approach${mut}`;
        announce(`Wave ${e.n}`, sub, 'warn');
        break;
      }
      case 'relicChoice':
        showRelicModal(e.wave, e.choices);
        break;
      case 'veteranFallen':
        toast(`Veteran ${e.name} has fallen (${e.kills} slain)`, 'warn');
        break;
      case 'underAttack':
        if (e.team === 'player') {
          toast(e.miners ? 'Your miners are under attack!' : 'The fortress is under attack!', 'warn');
          if (!e.miners) restartAnim($('fort-player'), 'flash');
        }
        break;
      case 'fortStage':
        if (e.stage === 3) S.moments?.push({ t: g.time, label: e.team === 'player' ? 'Your walls breached' : 'Their walls breached', bad: e.team === 'player' });
        if (e.team === 'player') {
          const msg = ['', 'The walls are cracking', 'Fire on the walls!', 'The walls are breached!', 'The citadel is about to fall!'][e.stage];
          toast(e.stage >= 3 && S.game?.teams[localTeam()].minerMode === 'work' ? `${msg} Shelter the miners to work the inner vein.` : msg, 'warn');
          restartAnim($('fort-player'), 'flash');
        } else if (e.stage >= 3) {
          toast(e.stage === 3 ? 'The enemy walls are breached!' : 'The enemy stronghold is about to fall!', 'gold');
        }
        break;
      case 'researchDone':
        if (e.team === 'player') {
          const r = forgeRes(e.id);
          if (r) {
            S.moments?.push({ t: g.time, label: r.name, forge: true });
            toast(`${r.name} forged: ${r.brief}`, 'gold');
          }
          if (S.forgeOpen) renderForge();
        }
        break;
      case 'resolveOrder':
        if (e.team === localTeam()) {
          const ord = RESOLVE_ORDERS.find((o) => o.id === e.id);
          if (ord) {
            S.moments?.push({ t: g.time, label: ord.name, ally: true });
            toast(`${ord.name}!`, 'gold');
          }
        }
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
      case 'trialFailed':
        announce('Challenge failed', e.msg, 'warn');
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
  endSpeech(true, false);
  S.endReal = performance.now();
  S.timeScale = settings.reduceMotion ? 1 : 0.3;
  releaseCommand();
  closeTip();
  toggleForge(false);
  // Look at the citadel only if it actually fell; a battle won by its objective stays put.
  const loser = status === 'victory' ? g.teams.enemy.fortress : g.teams.player.fortress;
  if (loser && !loser.alive && settings.follow !== false && !settings.reduceMotion) S.input.jump = loser.x;
  setTimeout(() => {
    if (S.game === g) audio.playMusic(status === 'victory' ? 'victory' : 'defeat');
  }, 700);
}

// The battle report: how the two armies' strength moved, the moments that turned it, the best
// soldier of the battle, and after a defeat the practice drill that teaches the likely fix.
function renderReport(g, victory) {
  const fig = $('result-chart');
  const tl = S.timeline ?? [];
  fig.hidden = tl.length < 4;
  if (!fig.hidden) {
    const cvs = fig.querySelector('canvas');
    const W = 460;
    const H = 96;
    const dpr = DPR();
    cvs.width = W * dpr;
    cvs.height = H * dpr;
    const ctx = cvs.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const end = Math.max(tl[tl.length - 1].t, g.endTime || g.time);
    const max = Math.max(1, ...tl.map((p) => Math.max(p.p, p.e)));
    const X = (t) => 6 + (t / end) * (W - 12);
    const Y = (v) => H - 14 - (v / max) * (H - 26);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let m = 60; m < end; m += 60) {
      ctx.beginPath();
      ctx.moveTo(X(m), 4);
      ctx.lineTo(X(m), H - 12);
      ctx.stroke();
    }
    // The moments, as gold (yours), teal (relief) or red (trouble) ticks.
    for (const m of S.moments ?? []) {
      ctx.strokeStyle = m.bad ? 'rgba(255,110,80,0.8)' : m.ally ? 'rgba(90,220,210,0.8)' : 'rgba(240,193,75,0.7)';
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(X(m.t), 4);
      ctx.lineTo(X(m.t), H - 12);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const line = (key, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      tl.forEach((p, i) => (i ? ctx.lineTo(X(p.t), Y(p[key])) : ctx.moveTo(X(p.t), Y(p[key]))));
      ctx.stroke();
    };
    line('e', '#ff6b47');
    line('p', TEAM_COLORS_PLAYER().accent);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '600 9px system-ui, sans-serif';
    for (let m = 60; m < end; m += 120) ctx.fillText(fmtTime(m), X(m) + 2, H - 2);
    const moments = (S.moments ?? []).slice(0, 6).map((m) => `${fmtTime(m.t)} ${m.label}`);
    fig.querySelector('figcaption').innerHTML = `<b class="you">Your army</b> · <b class="foe">theirs</b>${moments.length ? ` · ${moments.join(' · ')}` : ''}`;
  }
  const ace = g.teams[localTeam()].stats.ace;
  const aceEl = $('result-ace');
  aceEl.hidden = !ace || ace.kills < 3;
  if (ace && ace.kills >= 3) {
    const standing = g.unitMap.has(ace.id);
    aceEl.textContent = `Soldier of the battle: a ${UNITS[ace.type]?.name ?? 'soldier'} who brought down ${ace.kills} foes${standing ? ' and is still standing' : ' before falling'}.`;
  }
  // After a defeat, point at the drill that practises the likely fix.
  const drillEl = $('result-drill');
  drillEl.hidden = true;
  if (!victory && S.cfg.mode !== 'drill') {
    const st = g.teams[localTeam()].stats;
    const foe = g.teams.enemy.stats;
    const pick = st.minersLost >= 6 ? 'shelter' : foe.chargeKills >= 4 && g.teams[localTeam()].allowed.has('shield') ? 'brace' : 'hold';
    // Only a drill for something this player has been taught: no Hold drill before Hold has joined.
    const taught = { shelter: 'shelter', hold: 'hold' }[pick];
    const d = !taught || ctlOn(taught) ? DRILLS.find((x) => x.id === pick) : null;
    if (d) {
      drillEl.hidden = false;
      drillEl.innerHTML = `${pick === 'shelter' ? `You lost ${st.minersLost} miners.` : pick === 'brace' ? 'Charging riders broke your line.' : 'Your line broke before theirs.'} <button type="button" class="link-btn">Practise: ${d.name}</button>`;
      drillEl.querySelector('button').addEventListener('click', () => startBattle({ mode: 'drill', drill: d.id }));
    }
  }
}

function showRelicModal(wave, choices) {
  if (!S.game || S.resultShown || !choices?.length) return;
  S.paused = true;
  S.relicOpen = true;
  audio.duck(true);
  audio.ui('chime');
  $('relic-kicker').textContent = `Caravan supply · Wave ${wave} cleared`;
  const box = $('relic-choices');
  box.innerHTML = '';
  for (const r of choices) {
    const b = el('button', 'relic-choice');
    b.type = 'button';
    b.innerHTML = '<strong></strong><span></span><em>Claim supply</em>';
    b.querySelector('strong').textContent = r.name;
    b.querySelector('span').textContent = r.desc;
    b.addEventListener('click', () => {
      if (!S.game) return;
      audio.ui('buy');
      sendOrRun({ c: 'relic', id: r.id }, () => S.game.applyRelic(r.id));
      if (r.id === 'cataphracts' && S.lineup && !S.lineup.includes('cataphract')) {
        S.lineup = [...S.lineup, 'cataphract'];
        buildCards();
      }
      S.relicOpen = false;
      S.paused = false;
      $('modal-relic').hidden = true;
      audio.duck(false);
      toast(`Caravan supply: ${r.name}`, 'gold');
    });
    box.append(b);
  }
  $('modal-relic').hidden = false;
  box.querySelector('button')?.focus();
}

function showResult() {
  const g = S.game;
  S.resultShown = true;
  const tid = localTeam();
  const victory = tid === 'enemy' ? g.status === 'defeat' : g.status === 'victory';
  const score = g.snapshotScore(tid);
  const card = $('modal-result').querySelector('.result');
  card.classList.toggle('victory', victory);
  card.classList.toggle('defeat', !victory);
  const cfg = S.cfg;
  const level = g.level;
  let stars = 0;
  let note = '';
  let newSoldier = null; // who this victory brings to the next battle
  const next = $('result-next');
  next.hidden = false;
  S.epilogueDue = false;
  $('modal-result').querySelector('[data-act="restart"]').textContent = S.replay ? 'Watch again' : 'Retry';
  if (S.replay) {
    $('result-kicker').textContent = 'Replay complete';
    next.hidden = true;
    const rec = S.replay.data?.endHash;
    const got = g.decidedHash ?? g.checksum();
    note = !rec ? 'This replay has no recorded result to compare.'
      : got === rec ? 'The replay matches the recorded battle.'
        : `This replay did not match the recorded battle.${sameRules(S.replay.data) ? '' : ' It was fought under older rules.'}`;
  } else if (S.net) {
    $('result-kicker').textContent = S.net.mode === '1v1' ? `1v1 Skirmish · ${g.map.name}` : `Co-op Last Stand · ${g.map.name}`;
    next.hidden = true;
    note = S.net.desynced ? 'The two devices lost step with each other, so this result may differ on your friend\'s screen.' : `Both devices agree on the result (${g.checksum().toString(16).padStart(8, '0')}).`;
  } else if (g.cheated) {
    $('result-kicker').textContent = 'Cheats were used: nothing from this battle is recorded';
    stars = 0;
    if (cfg.mode === 'campaign') {
      next.hidden = !victory;
      next.textContent = nextLevel(level) ? 'Next battle' : 'Finish';
    } else next.textContent = cfg.mode === 'skirmish' ? 'New skirmish' : 'Try again';
  } else if (cfg.mode === 'drill') {
    $('result-kicker').textContent = `Practice drill · ${level.lesson}`;
    next.textContent = 'Back to drills';
    note = victory ? 'Drill complete. Drills record nothing, so run them as often as you like.' : 'Try again: the drill restarts in a moment with Retry.';
  } else if (cfg.trial) {
    // A Heroic battle or Challenge: no stars, but the best time it was won in.
    const t = trialOf(cfg.trial);
    $('result-kicker').textContent = `${t.kind === 'heroic' ? 'Heroic battle' : 'Challenge'} · ${t.kind === 'heroic' ? level.name : t.name}`;
    next.textContent = 'Back to the campaign';
    progress.trials ??= {};
    const rec = progress.trials[t.id];
    if (victory) {
      stars = 3;
      if (!rec || score.time < rec.time) progress.trials[t.id] = { time: score.time, at: Date.now() };
      saveProgress();
      note = !rec ? `${t.kind === 'heroic' ? 'Heroic battle' : 'Challenge'} won in ${fmtTime(score.time)}.` : score.time < rec.time ? `A new best: ${fmtTime(score.time)} (was ${fmtTime(rec.time)}).` : `Your best stands: ${fmtTime(rec.time)}.`;
    } else note = g.trialFailed ? `${t.rule}` : objectiveLost(g) ?? defeatHint(g);
  } else if (cfg.mode === 'campaign') {
    $('result-kicker').textContent = `Battle ${levelNo(level.id)} · ${level.name}`;
    if (victory) {
      const prev = progress.stars[level.id] ?? 0;
      progress.honours ??= {};
      const won = campaignStars(level, g, progress.honours[level.id]);
      progress.honours[level.id] = won.merged;
      stars = 1 + won.now.filter(Boolean).length;
      progress.stars[level.id] = Math.max(prev, won.stars);
      if (cfg.campaignDiff === 'hard') {
        progress.hardWins ??= {};
        progress.hardWins[level.id] = true;
      }
      saveProgress();
      const nextLvl = nextLevel(level);
      // The campaign's last battle, won for the first time: the road's end comes before the menu.
      S.epilogueDue = !nextLvl && !cfg.trial && !progress.seen.epilogue;
      next.textContent = nextLvl ? 'Next battle' : S.epilogueDue ? "The road's end" : 'Finish';
      if (cfg.campaignDiff === 'hard') note = 'Iron Medal earned on Hard difficulty.';
      if (nextLvl?.unlock && nextLvl.unlock !== level.unlock && !prev) newSoldier = nextLvl.unlock;
      if (level.epilogue) note = `${level.epilogue}${note ? ` ${note}` : ''}`;
      if (won.stars > stars) note += `${note ? ' ' : ''}Honours from earlier attempts still count: ${won.stars} stars in all.`;
    } else {
      next.hidden = true;
      note = objectiveLost(g) ?? defeatHint(g);
    }
  } else if (cfg.mode === 'skirmish') {
    $('result-kicker').textContent = cfg.expedition
      ? `Grand Muster Expedition · Battle ${cfg.expedition.stage + 1} of ${cfg.expedition.stages.length} · ${g.map.name}`
      : cfg.daily ? `Daily challenge · ${cfg.daily.day} · ${presetOf(cfg.preset).name}`
      : `Skirmish · ${g.map.name} · ${g.difficulty.name}${g.preset ? ` · ${presetOf(g.preset).name}` : ''}`;
    if (victory) {
      progress.skirmish[g.difficulty.id] = (progress.skirmish[g.difficulty.id] ?? 0) + 1;
      stars = 1 + (score.fortress >= 0.5 ? 1 : 0) + (score.time <= 720 ? 1 : 0);
    } else note = defeatHint(g);
    if (cfg.daily) {
      const rec = recordDaily(progress, cfg.daily, { victory, stars, time: score.time });
      if (victory) note = rec.best ? `A new best for ${cfg.daily.day}: ${stars} ★ in ${fmtTime(score.time)}.` : `Your best for ${cfg.daily.day} stands: ${rec.record.stars} ★ in ${fmtTime(rec.record.time)}.`;
    }
    saveProgress();
    if (cfg.expedition) {
      const hasMore = victory && cfg.expedition.stage + 1 < cfg.expedition.stages.length;
      if (victory && !hasMore) note = `Expedition triumphant! All ${cfg.expedition.stages.length} battles won.`;
      next.textContent = hasMore ? `Next stage (${cfg.expedition.stage + 2}/${cfg.expedition.stages.length})` : 'Return to Muster';
    } else next.textContent = cfg.daily ? 'Back to challenges' : 'New skirmish';
  } else {
    const waves = score.cleared ?? Math.max(0, score.wave - 1);
    $('result-kicker').textContent = `Last Stand · ${g.map.name}`;
    const best = progress.survivalBest;
    progress.survivalByMap ??= {};
    if (!g.cheated && waves > (progress.survivalByMap[g.map.id] ?? 0)) progress.survivalByMap[g.map.id] = waves;
    if (waves > best) {
      progress.survivalBest = waves;
      note = best ? `New record! Previous best: wave ${best}.` : 'A new record.';
    } else note = `Your best: wave ${best}.`;
    saveProgress();
    stars = waves >= 15 ? 3 : waves >= 8 ? 2 : waves >= 3 ? 1 : 0;
    next.textContent = 'Try again';
  }
  const team = g.teams[tid];
  const recorded = !g.cheated && cfg.mode !== 'drill' && !S.replay && !S.net;
  if (S.recorder && !S.replay && !g.cheated) {
    S.lastReplay = S.recorder.finish(g);
    saveReplayEntry(S.lastReplay, $('battle-name').textContent);
  }
  $('result-replay').hidden = !S.lastReplay;
  $('result-receipt').hidden = !S.lastReplay;
  if (recorded && ((cfg.mode === 'campaign' && !cfg.trial && councilOpen()) || cfg.expedition)) {
    const vetRes = updateVeteransAfterBattle(g, progress, victory);
    if (vetRes.promoted.length) note += `${note ? ' ' : ''}Joined Veteran Retinue: ${vetRes.promoted.map((v) => v.name).join(', ')}.`;
    if (vetRes.fallen.length) note += `${note ? ' ' : ''}Fallen veterans: ${vetRes.fallen.map((f) => f.name).join(', ')}.`;
  }
  if (recorded && team.stats.blows) progress.counters.blows = (progress.counters.blows ?? 0) + team.stats.blows;
  const earned = !recorded ? [] : announceAchievements(checkAchievements(progress, {
    mode: cfg.mode, levelId: level?.id, victory, fortFrac: score.fortress, mined: score.mined,
    researched: [...team.research.done].filter((id) => RESEARCH.some((r) => r.id === id)).length, available: researchAvailable(team.allowed),
    faction: g.faction, difficulty: g.difficulty.id, wave: score.cleared ?? Math.max(0, score.wave - 1), lost: team.stats.lost, muster: !!cfg.muster,
    preset: g.preset, daily: cfg.daily?.day ?? null, trial: cfg.trial ?? null, campaignDiff: cfg.campaignDiff ?? 'normal',
  }));
  saveProgress();
  if (earned.length) note += `${note ? ' ' : ''}Achievement${earned.length > 1 ? 's' : ''}: ${earned.map((id) => ACHIEVEMENTS.find((a) => a.id === id).name).join(', ')}. See the Armoury.`;
  $('result-title').textContent = cfg.mode === 'survival' ? `${score.cleared ?? Math.max(0, score.wave - 1)} waves held` : victory ? 'Victory' : 'Defeat';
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
    honBox.append(honourItem(g.objective ? `${OBJECTIVE_NAME[g.objective.kind]}: ${g.objective.def.label}` : `Win: break the ${FACTIONS[g.faction]?.fort ?? 'stronghold'}`, victory));
    for (const h of level.honours) {
      const pr = honourProgress(h, g);
      const met = victory && pr.met;
      const detail = h.kind === 'relief' ? (g.relief ? `relief came ${{ time: 'on time', crisis: 'early, as your walls failed', assault: 'early, as their walls broke' }[g.relief.by]}` : 'no relief came')
        : pr.have != null ? honourDetail(pr) : '';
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
  const obj = objectiveStatus(g);
  if (obj && cfg.mode === 'campaign') stats.push(['Objective', obj.text, 'obj']);
  $('result-stats').innerHTML = stats.map(([k, v, c]) => `<div${c ? ` class="${c}"` : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('result-note').textContent = note;
  // What this victory opens: New Game+, a mode, and the control the next battle brings.
  const unlockBox = $('result-unlock');
  const news = [];
  if (cfg.mode === 'campaign' && victory && !cfg.trial && !S.replay && !S.net && !g.cheated) {
    if (cfg.level === FINAL_BATTLE && !progress.seen.councilOpen) {
      progress.seen.councilOpen = true;
      news.push(['ui/hud-tactics', 'New Game+', 'The War Council', 'Shape every campaign battle: a doctrine, a gambit, your own seven units, and a retinue of veterans who remember. Find it over the campaign.']);
    }
    for (const id of Object.keys(MODE_LOCKS)) {
      if (!modeOpen(id) || progress.seen[`mode-${id}`]) continue;
      progress.seen[`mode-${id}`] = true;
      const [name, line, icon] = MODE_NEWS[id];
      news.push([icon, 'Now open', name, line]);
    }
    if (!settings.allControls) {
      const f = introducedAt(learnedLevel(progress.stars, CAMPAIGN)).find((x) => !progress.seen[`fs-${x.id}`]);
      if (f) news.push([f.icon, 'Next battle brings', f.name, f.line]);
    }
    if (news.length) saveProgress();
  }
  const newsBox = $('result-news');
  unlockBox.innerHTML = '';
  newsBox.innerHTML = '';
  // A new soldier is the prize of the battle: he steps up first, and is named for what he does.
  if (newSoldier) {
    const def = UNITS[newSoldier];
    const row = el('div', 'unlock-row recruit');
    row.innerHTML = '<canvas aria-hidden="true"></canvas><div><small>A new soldier joins you</small><strong></strong><span></span></div>';
    row.querySelector('strong').textContent = def.name;
    row.querySelector('span').textContent = def.desc;
    unlockBox.append(row);
    portrait(row.querySelector('canvas'), newSoldier, { w: 104, h: 104, team: tid, game: g });
  }
  for (const [icon, kicker, name, line] of news) {
    const row = el('div', 'unlock-row');
    row.innerHTML = '<img alt=""><div><small></small><strong></strong><span></span></div>';
    row.querySelector('img').src = `assets/art/${icon}.webp`;
    row.querySelector('small').textContent = kicker;
    row.querySelector('strong').textContent = name;
    row.querySelector('span').textContent = line;
    newsBox.append(row);
  }
  newsBox.hidden = !news.length;
  unlockBox.hidden = !unlockBox.children.length;
  $('result-note').hidden = !note;
  $('modal-result').hidden = false;
  // The field, and whoever holds it now, either side of the word.
  $('result-scene').style.backgroundImage = `url(assets/art/${g.map.art})`;
  const holder = victory ? tid : tid === 'enemy' ? 'player' : 'enemy';
  const [left, right] = $('result-scene').querySelectorAll('canvas');
  rank(left, ['shield', 'blade'], holder, g.faction, 1);
  rank(right, [holder === 'player' ? 'banner' : 'archer', 'blade'], holder, g.faction, -1);
  const resultCard = $('modal-result').querySelector('.modal-card');
  resultCard.classList.add('pinned-actions');
  resultCard.scrollTop = 0;
  (next.hidden ? $('modal-result').querySelector('[data-act="restart"]') : next).focus({ preventScroll: true });
  renderReport(g, victory);
}

// How close an honour came, in words: "3 lost · goal: none", "5:12 · goal: under 7:00", "12 of 15".
function honourDetail(pr) {
  const u = pr.unit ?? '';
  if (pr.at === 'most') return `${pr.have}${u} · goal: ${pr.need === 0 ? 'none' : `at most ${pr.need}${u}`}`;
  return `${pr.have}${u} of ${pr.need}${u}`;
}

// Why an objective battle was lost, when it was the objective (not the citadel) that failed.
function objectiveLost(g) {
  const st = g.objective;
  if (!st?.failed) return null;
  const what = { escort: st.def.unit === 'ram' ? 'rams' : 'columns', rescue: 'captives', protect: 'wagons' }[st.kind] ?? 'of them';
  return `Too many ${what} fell: you needed ${st.need} of ${st.total}. Keep your soldiers between them and the enemy, and bring Spearmen to stop the riders.`;
}

function defeatHint(g) {
  const p = g.teams.player;
  if (p.stats.mined < g.time * 4) return 'Tip: more miners early on means a bigger army later. Aim for 6–8.';
  if (p.stats.trained < 12) return 'Tip: keep every training queue busy. Gold in the bank does not fight.';
  const siege = p.allowed?.has('catapult') ? ' Mangonels crack walls from beyond the reach of the tower.' : p.allowed?.has('ballista') ? ' Heavy Ballistae outrange the tower.' : '';
  return keyText(`Tip: hold near your walls until your army is bigger than theirs, then press [attack] to attack together.${siege}`);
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
  phase: $('phase-chip'),
  siege: $('siege-chip'),
  losses: $('losses-chip'),
  objective: $('objective'),
  objectiveText: $('objective-text'),
  objectiveBar: $('objective-bar'),
  objectiveKind: $('objective-kind'),
  trap: $('trap-btn'),
  trapSub: $('trap-sub'),
  water: $('water'),
  waterBar: $('water-bar'),
  waterText: $('water-text'),
  veinRate: $('vein-rate'),
  spoilsRate: $('spoils-rate'),
  fortP: document.querySelector('#fort-player .meter i'),
  fortPLag: document.querySelector('#fort-player .meter b'),
  fortE: document.querySelector('#fort-enemy .meter i'),
  fortELag: document.querySelector('#fort-enemy .meter b'),
  fortEName: document.querySelector('#fort-enemy .fort-name'),
  minersBtn: $('miners-btn'),
  minersLabel: $('miners-label'),
  formBtn: $('formation-btn'),
  formLabel: $('formation-label'),
  raidBtn: $('raid-btn'),
  focusBtn: $('focus-btn'),
  forgeBtn: $('forge-btn'),
  forgeProg: $('forge-progress'),
  forgeEta: $('forge-eta'),
  cmdHp: $('command-hp'),
  cmdCd: $('command-cd'),
  cmdAbility: document.querySelector('.command-ability'),
  stances: [...document.querySelectorAll('[data-stance]')],
  controlBtn: $('control-btn'),
  resolveStrip: $('resolve-strip'),
  hornBtn: $('horn-btn'),
  hornVal: $('horn-val'),
  resolveBar: $('resolve-bar'),
  resolveVal: $('resolve-val'),
  resolveBtns: [...document.querySelectorAll('[data-order]')],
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
        cancelUnit(type);
      });
      chip = { el: elc, ring: elc.querySelector('.ring'), count: elc.querySelector('.count'), eta: elc.querySelector('.eta'), order: trayOrder++, leaving: false };
      trayChips.set(type, chip);
      tray.append(elc);
      portrait(elc.querySelector('canvas'), type, { w: 34, h: 34, game: S.game });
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
    const pDeg = `${(frac * 360).toFixed(1)}deg`;
    if (chip._p !== pDeg) {
      chip._p = pDeg;
      chip.ring.style.setProperty('--p', pDeg);
    }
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

function updateHud(dt, running = true) {
  const g = S.game;
  layoutStack();
  frontCue(g);
  const tid = localTeam();
  const team = g.teams[tid];
  const gold = Math.floor(team.gold);
  if (H.gold._v != null && gold > Number(H.gold._v) + 5) restartAnim(H.gold.parentElement, 'pulse');
  setText(H.gold, String(gold));
  const pop = g.popUsed(tid);
  setText(H.pop, `${pop}/${team.popCap}`);
  toggle(H.popBox, 'full', pop >= team.popCap);
  // Income: gold mined, dug from the inner vein and taken as spoils over the last 30 s,
  // extrapolated per minute, plus the stipend. Only record when the battle clock advances.
  const st = team.stats;
  if (running && g.time > (S.incomeLog.at(-1)?.[0] ?? -1)) {
    S.incomeLog.push([g.time, st.mined, st.vein, st.spoils]);
    while (S.incomeLog.length > 2 && g.time - S.incomeLog[0][0] > 30) S.incomeLog.shift();
  }
  const [t0, m0, v0, s0] = S.incomeLog[0] ?? [0, 0, 0, 0];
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
    // Many hurt, few left, far from home: the moment to learn that they mend by the gate.
    if (running && g.time > 45 && team.stance !== 'defend' && !g.objective && !progress.seen.mend) {
      const army = g.army(tid).filter((u) => u.def.armor !== 'engine');
      const hurt = army.filter((u) => u.hp < u.maxHp * 0.55 && Math.abs(u.x - g.door(tid)) > MEND.reach);
      if (hurt.length >= 3 && hurt.length >= army.length * 0.5) teach('mend', { once: S.cfg.mode !== 'drill' });
    }
    H.income.title = `Gold per minute, over the last 30 seconds:\n  Deposits (working miners): +${Math.round(rate.mined)}\n  Inner vein (sheltered miners, 0.8 a second each): +${Math.round(rate.vein)}\n  Spoils (enemies fallen in your third of the field, a fifth of their cost): +${Math.round(rate.spoils)}\n  Stipend: +${Math.round(rate.stipend)}`;
    const sheltered = team.fortress?.sheltered ?? 0;
    const mk = keyLabel(keyOf('miners'));
    H.minersBtn.title = team.minerMode === 'shelter'
      ? `Miners (${mk}) are sheltered: ${sheltered} work the inner vein (+${Math.round(sheltered * 0.8 * team.mods.carry * team.incomeMult * 60)} gold a minute) and add ${Math.floor(sheltered / 3)} tower arrow${Math.floor(sheltered / 3) === 1 ? '' : 's'}. Press ${mk} to send them back to the deposits.`
      : keyText('Miners ([miners]): shelter them in the citadel when raiders come. Inside they are safe, man the tower (an arrow for every three) and keep earning from the inner vein, at about a third of the pay.');
  }
  // The mission objective's progress strip.
  const os = objectiveStatus(g);
  if (H.objective.hidden === !!os) H.objective.hidden = !os;
  if (os) {
    setText(H.objectiveText, os.text);
    setWidth(H.objectiveBar, Math.max(0, Math.min(1, os.frac)));
    if (H.objective.dataset.state !== os.state) H.objective.dataset.state = os.state;
    setText(H.objectiveKind, OBJECTIVE_NAME[g.objective.kind]);
  }
  // Walaja's horn: how many riders are in place behind the Persians.
  const trapOn = g.objective?.kind === 'trap' && g.objective.phase === 0 && g.status === 'playing';
  if (H.trap.hidden === trapOn) H.trap.hidden = !trapOn;
  if (trapOn) {
    const st = g.objective;
    const armed = g.time >= (st.def.minAt ?? 30);
    if (H.trap.disabled === armed) H.trap.disabled = !armed;
    H.trap.classList.toggle('full', st.charge >= 1);
    setText(H.trapSub, armed ? `${trapRiders(st)} of ${st.def.max ?? 12} riders in place${st.charge >= 1 ? ' · full strength' : ''}` : `Riders circling round · ready in ${Math.ceil((st.def.minAt ?? 30) - g.time)} s`);
    setText($('trap-key'), keyLabel(keyOf('trap')));
  }
  // The Samawa: water left, and how long it lasts at this army's size.
  const water = g.feat?.water;
  if (H.water.hidden === !!water) H.water.hidden = !water;
  if (water) {
    setWidth(H.waterBar, water.level / 100);
    const secs = water.drain > 0 ? Math.round(water.level / water.drain) : 0;
    setText(H.waterText, water.dry ? 'Out of water: your soldiers falter' : water.refilling ? `Refilling at the well · ${Math.round(water.level)}%` : `Water ${Math.round(water.level)}% · about ${secs} s left`);
    const state = water.dry ? 'dry' : water.refilling ? 'refill' : water.level < 25 ? 'low' : 'ok';
    if (H.water.dataset.state !== state) H.water.dataset.state = state;
  }
  // A battle over several days: which day it is, glowing as a new one dawns.
  const ph = g.feat?.phases;
  const phaseOn = !!ph && g.status === 'playing';
  if (H.phase.hidden === phaseOn) H.phase.hidden = !phaseOn;
  if (phaseOn) {
    setText(H.phase, `${ph.name} · ${ph.idx + 1} of ${ph.list.length}`);
    toggle(H.phase, 'dawn', ph.transT > 0);
  }
  // Relief on its way: count down to the hero's arrival.
  const ally = g.level?.allies?.[0];
  const reliefOn = !!ally && S.cfg.mode === 'campaign' && !g.relief && g.status === 'playing' && ally.t != null;
  if (H.relief.hidden === reliefOn) H.relief.hidden = !reliefOn;
  if (reliefOn) {
    setText(H.relief, `${UNITS[ally.hero].name.split(' ')[0]} in ${fmtTime(Math.max(0, ally.t - g.time))}`);
    const rt = reliefText(g.level, UNITS[ally.hero].name);
    if (H.relief._t !== rt) {
      H.relief._t = rt;
      H.relief.title = rt;
    }
  }
  // Challenge loss cap (e.g. Mercy: lose no more than 8 soldiers).
  const maxLost = g.trial?.mods.maxLost;
  const lossOn = maxLost != null && g.status === 'playing';
  if (H.losses.hidden === lossOn) H.losses.hidden = !lossOn;
  if (lossOn) {
    const lost = st.lost - st.minersLost - (st.escortsLost ?? 0);
    setText(H.losses, `Soldiers lost: ${lost}/${maxLost}`);
    toggle(H.losses, 'warn', lost >= Math.max(1, maxLost - 2));
  }
  // The siege hour: a countdown in its last minute, then a standing reminder.
  const sg = g.siege;
  const siegeOn = !!sg && g.status === 'playing' && (sg.stage > 0 || g.time >= SIEGE_HOUR.at - 60);
  if (H.siege.hidden === siegeOn) H.siege.hidden = !siegeOn;
  if (siegeOn) {
    setText(H.siege, sg.stage === 0 ? `Siege hour in ${fmtTime(Math.max(0, SIEGE_HOUR.at - g.time))}` : sg.stage === 1 ? 'Siege hour · walls weaken' : 'Siege hour · walls crumble');
    toggle(H.siege, 'on', sg.stage > 0);
  }
  const working = g.units.filter((u) => u.team === tid && u.type === 'miner' && !u.sheltered).length;
  const total = g.count(tid, 'miner');
  setText(H.miners, team.minerMode === 'shelter' ? `${total} ${SHORT.matches ? 'safe' : 'sheltered'}` : `${working}`);
  setText(H.clock, fmtTime(g.status === 'playing' ? g.time : g.endTime));
  if (H.cheatBadge.hidden === !!g.cheated) H.cheatBadge.hidden = !g.cheated;
  const nc = $('net-chip');
  if (S.net && nc) {
    nc.hidden = false;
    toggle(nc, 'desync', S.net.desynced);
    toggle(nc, 'wait', !S.net.desynced && S.net.waiting);
    setText(nc, S.net.desynced ? 'Desync!' : S.net.waiting ? 'Waiting for your friend…' : `Friend · ${S.net.rttMs} ms`);
  }

  const pf = g.teams.player.fortress;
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
    const alive = g.wave.n ? g.units.filter((u) => !u.dead && u.team === 'enemy' && u.wave === g.wave.n).length : 0;
    setText(H.fortEName, !g.wave.n ? `First wave in ${Math.ceil(left)}s`
      : alive ? `Wave ${g.wave.n} · ${alive} left · next in ${Math.ceil(left)}s` : `Wave ${g.wave.n} held · next in ${Math.ceil(left)}s`);
    setWidth(H.fortE, 1 - left / 60);
    setWidth(H.fortELag, 1 - left / 60);
  }

  if (running) trainNext();
  updateTrainTray(team);
  for (const [type, c] of Object.entries(cardEls)) {
    const def = g.defOf(tid, type);
    const q = team.queues[type];
    const hideQ = q.count === 0;
    if (c.queue.hidden !== hideQ) c.queue.hidden = hideQ;
    setText(c.queue, String(q.count));
    setWidth(c.progress, q.count ? q.t / def.train : 0);
    const cost = g.costOf(tid, type);
    const next = S.nextUp === type;
    toggle(c.b, 'next', next);
    if (c.next.hidden === next) {
      c.next.hidden = !next;
      c.b.setAttribute('aria-label', `Train ${unitName(type, g, tid)}, ${cost} gold${next ? ': next in line' : ''}`);
    }
    toggle(c.b, 'poor', team.gold < cost);
    toggle(c.b, 'capped', team.gold >= cost && !g.popRoom(tid, type));
    // Short of gold: when it will be affordable, from steady income (spoils are not counted on).
    const steady = ((S.rate?.mined ?? 0) + (S.rate?.vein ?? 0) + (S.rate?.stipend ?? 0)) / 60;
    const wait = team.gold < cost && steady > 0.05 ? Math.ceil((cost - team.gold) / steady) : 0;
    setText(c.eta, wait && wait < 600 ? `in ${wait}s` : '');
  }
  for (const b of H.stances) {
    const on = b.dataset.stance === team.stance;
    toggle(b, 'active', on);
    if (b.getAttribute('aria-checked') !== String(on)) b.setAttribute('aria-checked', on);
  }
  setText(H.minersLabel, team.minerMode === 'work' ? 'Mining' : 'Sheltered');
  toggle(H.minersBtn, 'on', team.minerMode === 'shelter');
  const fMode = team.formationMode ?? 'normal';
  setText(H.formLabel, FORMATION_LABEL[fMode]);
  toggle(H.formBtn, 'on', fMode !== 'normal');
  const fitCav = g.units.some((u) => u.team === 'player' && !u.dead && !u.sheltered && !u.def.hero && !u.chain
    && team.controlled !== u.id && (u.def.charge || u.def.mount) && u.hp > u.maxHp * 0.35 && u.order?.kind !== 'raid');
  if (H.raidBtn.disabled === fitCav) H.raidBtn.disabled = !fitCav;
  toggle(H.focusBtn, 'on', !!(S.focusToggle || S.keys.has(keyOf('focus'))));
  const active = team.research.active;
  setWidth(H.forgeProg, active ? active.t / active.time : 0);
  setText(H.forgeEta, active ? `${Math.ceil(active.time - active.t)}s` : '');
  renderCardForge();
  const noForge = !!team.noForge;
  if (H.forgeBtn.disabled !== noForge) {
    H.forgeBtn.disabled = noForge;
    toggle(H.forgeBtn, 'closed', noForge);
    H.forgeBtn.title = noForge ? 'The Forge is closed in this trial' : keyText(H.forgeBtn.dataset.title);
  }
  const affordable = !noForge && !active && ALL_RESEARCH.some((r) => g.canResearch(tid, r.id).ok);
  toggle(H.forgeBtn, 'ready', affordable);
  toggle(H.forgeBtn, 'on', S.forgeOpen && !noForge);
  toggle(H.controlBtn, 'on', team.controlled != null);
  toggle(app, 'commanding', team.controlled != null);

  if (H.resolveStrip) {
    const res = team.resolve ?? 0;
    const showRes = g.status === 'playing' && !S.replay;
    if (H.resolveStrip.hidden === showRes) H.resolveStrip.hidden = !showRes;
    const ring = Math.min(1, res / 100).toFixed(2);
    if (H.hornBtn._r !== ring) {
      H.hornBtn._r = ring;
      H.hornBtn.style.setProperty('--fill', ring);
    }
    setText(H.hornVal, String(Math.floor(res)));
    toggle(H.hornBtn, 'ready', H.resolveBtns.some((b) => b.classList.contains('ready') && !b.classList.contains('fs-off')));
    setWidth(H.resolveBar, res / 100);
    setText(H.resolveVal, String(Math.floor(res)));
    for (const b of H.resolveBtns) {
      const ord = RESOLVE_ORDERS.find((o) => o.id === b.dataset.order);
      const ready = !!ord && res >= ord.cost && g.status === 'playing';
      toggle(b, 'ready', ready);
      if (ready && ord.id === 'rally' && !g.resolveTaught) {
        g.resolveTaught = true;
        teach('resolve', { once: true });
      }
      // Each order fills toward its own cost, so you can see which one is nearly there.
      const fill = ord ? Math.min(1, res / ord.cost).toFixed(2) : '0';
      if (b._fill !== fill) {
        b._fill = fill;
        b.style.setProperty('--fill', fill);
      }
    }
  }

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
  if (g.time - g.teams[localTeam()].underAttackT < 8) I = Math.max(I, 0.75);
  if (g.bossId && g.unitMap.has(g.bossId)) I = Math.max(I, 0.9);
  if (g.teams[localTeam()].stance === 'attack') I = Math.max(I, 0.4);
  if (g.time < 25) I = Math.min(I, 0.2);
  audio.setIntensity(I);
  audio.setBattleContext({
    mapId: g.map.id,
    stealth: (g.feat?.dark ?? 0) > 0.45,
    siegeStage: g.siege?.stage ?? 0,
    clashCount: g.status === 'playing' ? fighting : 0,
  });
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
  S.mouse.seen = true;
  const p = canvasPoint(e);
  S.mouse.pointerType = e.pointerType;
  S.mouse.x = p.x;
  S.mouse.y = p.y;
  if (!inBattle()) return;
  if (e.button === 1) e.preventDefault();
  if (e.button === 2) return;
  // A tap on the field while the Forge is open closes it (and does nothing else).
  if (S.forgeOpen) {
    toggleForge(false);
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  S.mouse.down = true;
  S.mouse.dragging = false;
  S.mouse.startX = p.x;
  S.mouse.startCam = renderer.cam.target;
  const g = S.game;
  // Grab the Hold banner by its pole to move the line it marks.
  const team = g.teams[localTeam()];
  if (!S.replay && team.stance === 'hold' && team.holdX != null && team.controlled == null) {
    const b = renderer.worldToScreen(team.holdX, laneY(0.05));
    const reach = e.pointerType === 'mouse' ? 18 : 34;
    if (Math.abs(p.x - b.x) < reach && p.y > b.y - 100 * renderer.view.scale - 12 && p.y < b.y + 24) {
      S.bannerDrag = { x: team.holdX };
      renderer.bannerPreview = team.holdX;
      canvas.classList.add('dragging-banner');
    }
  }
  if (!S.replay && g.teams[localTeam()].controlled != null && e.button === 0 && e.pointerType === 'mouse') {
    S.mouse.attack = true;
    S.atkHoldAt = performance.now();
  }
});

canvas.addEventListener('pointermove', (e) => {
  const p = canvasPoint(e);
  S.mouse.x = p.x;
  S.mouse.y = p.y;
  S.mouse.inside = true;
  S.mouse.pointerType = e.pointerType;
  if (!S.game) return;
  const commanding = !S.replay && S.game.teams[localTeam()].controlled != null;
  if (S.bannerDrag) {
    S.bannerDrag.x = Math.max(60, Math.min(S.game.width - 60, renderer.screenToWorld(p.x, p.y).x));
    renderer.bannerPreview = S.bannerDrag.x;
    return;
  }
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
  if (S.bannerDrag) {
    const wx = S.bannerDrag.x;
    S.bannerDrag = null;
    renderer.bannerPreview = null;
    canvas.classList.remove('dragging-banner');
    S.mouse.down = false;
    S.mouse.dragging = false;
    if (S.game) {
      sendOrRun({ c: 'holdX', x: wx }, () => S.game.setHoldX(localTeam(), wx));
      audio.ui('click');
      S.tips?.flag('stance-hold');
    }
    return;
  }
  const wasDrag = S.mouse.dragging;
  const wasMouseAtk = S.mouse.attack;
  S.mouse.down = false;
  S.mouse.dragging = false;
  S.mouse.attack = false;
  canvas.classList.remove('dragging');
  if (wasMouseAtk && g?.teams[localTeam()].controlled != null) {
    const held = performance.now() - (S.atkHoldAt || 0);
    S.atkHoldAt = 0;
    if (held >= 140) sendOrRun({ c: 'input', i: { charging: false, releaseCharge: true } }, () => g.setInput(localTeam(), { charging: false, releaseCharge: true }));
    else S.tapAttack = true;
  }
  if (!g || !inBattle() || e.button !== 0) return;
  const p = canvasPoint(e);
  if (wasDrag) return;
  const alertX = renderer.pickAlert(p.x, p.y);
  if (alertX != null) {
    S.input.jump = alertX;
    audio.ui('click');
    return;
  }
  if (S.placing === 'barrage') {
    cancelPlacing();
    issueResolveOrder('barrage', { x: renderer.screenToWorld(p.x, p.y).x });
    return;
  }
  if (S.placing === 'hold') {
    S.placing = null;
    canvas.classList.remove('placing');
    const wx = renderer.screenToWorld(p.x, p.y).x;
    sendOrRun({ c: 'holdX', x: wx }, () => g.setHoldX(localTeam(), wx));
    audio.ui('click');
    S.tips?.flag('stance-hold');
    return;
  }
  if (g.teams[localTeam()].controlled == null) {
    const u = renderer.pick(p.x, p.y);
    if (u) commandUnit(u);
  } else if (e.pointerType !== 'mouse') {
    // A tap while commanding strikes once (latched, so the next frame's controls keep it).
    S.tapAttackUntil = performance.now() + 160;
  }
});

canvas.addEventListener('dblclick', (e) => {
  const g = S.game;
  if (!inBattle() || g.teams[localTeam()].controlled == null) return;
  const p = canvasPoint(e);
  const u = renderer.pick(p.x, p.y);
  if (u && u.id !== g.teams[localTeam()].controlled) commandUnit(u);
});

canvas.addEventListener('pointerleave', () => {
  S.mouse.inside = false;
  renderer.hover = null;
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!inBattle() || S.replay || !ctlOn('hold')) return;
  const p = canvasPoint(e);
  const x = renderer.screenToWorld(p.x, p.y).x;
  sendOrRun({ c: 'holdX', x }, () => S.game.setHoldX(localTeam(), x));
  audio.ui('click');
  S.tips?.flag('stance-hold');
});

canvas.addEventListener('wheel', (e) => {
  if (!S.game || S.menu) return;
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) {
    renderer.nudgeZoom(e.deltaY < 0 ? 0.06 : -0.06);
    return;
  }
  if (S.game.teams[localTeam()].controlled != null) return;
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  renderer.cam.target += d * 1.1;
}, { passive: false });

minimap.addEventListener('pointerdown', (e) => {
  if (!S.game || e.button === 2) return;
  const r = minimap.getBoundingClientRect();
  const commanding = S.game.teams[localTeam()].controlled != null;
  const jump = (ev) => {
    const wx = clamp((ev.clientX - r.left) / r.width, 0, 1) * S.game.width;
    if (commanding) S.input.peekX = wx;
    else S.input.jump = wx;
  };
  jump(e);
  const move = (ev) => jump(ev);
  const up = () => {
    S.input.peekX = null;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
});
minimap.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!inBattle() || S.replay || !ctlOn('hold')) return;
  const r = minimap.getBoundingClientRect();
  const wx = clamp((e.clientX - r.left) / r.width, 0, 1) * S.game.width;
  sendOrRun({ c: 'holdX', x: wx }, () => S.game.setHoldX(localTeam(), wx));
  audio.ui('click');
  S.tips?.flag('stance-hold');
});

for (const b of document.querySelectorAll('[data-touch]')) {
  const k = b.dataset.touch;
  const set = (on) => {
    if (k === 'left' || k === 'right' || k === 'attack') S.touch[k] = on;
    // The strike button works like the mouse: a tap strikes, holding it charges (a heavy blow,
    // or a drawn, armour-piercing shot), and letting go releases.
    if (k === 'attack' && on) S.atkHoldAt = performance.now();
    if (k === 'attack' && !on && S.atkHoldAt) {
      const held = performance.now() - S.atkHoldAt;
      S.atkHoldAt = 0;
      const g = S.game;
      if (g && held >= 140) sendOrRun({ c: 'input', i: { charging: false, releaseCharge: true } }, () => g.setInput(localTeam(), { charging: false, releaseCharge: true }));
      else S.tapAttack = true;
    }
  };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.setPointerCapture?.(e.pointerId);
    set(true);
    if (k === 'ability') sendOrRun({ c: 'input', i: { ability: true } }, () => S.game?.setInput(localTeam(), { ability: true }));
    if (k === 'dodge') sendOrRun({ c: 'input', i: { dodge: true } }, () => S.game?.setInput(localTeam(), { dodge: true }));
    if (k === 'release') releaseCommand();
  });
  b.addEventListener('pointerup', () => set(false));
  b.addEventListener('pointerleave', () => set(false));
  b.addEventListener('pointercancel', () => set(false));
}

window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.target.closest?.('input, select, textarea')) return;
  if (road.onKey(e)) return;
  const code = e.code;
  const g = S.game;

  if (!g) {
    if (code === 'Escape' && !$('modal-replays').hidden) {
      $('modal-replays').hidden = true;
      return;
    }
    if (code === 'Escape' && S.menu && S.menu !== 'title') {
      const back = document.querySelector('.screen.active .panel-head .back');
      if (back) back.click();
      else showMenu('title');
    }
    else campaignKey(e);
    return;
  }
  if (S.briefing) {
    // A focused button (Read more, Begin) answers Enter and Space itself; with nothing focused,
    // Enter begins. Escape never starts the battle.
    const onButton = e.target.closest?.('#modal-brief button');
    if ((code === 'Enter' || code === 'Space') && !onButton) {
      e.preventDefault();
      $('modal-brief').querySelector('.cta').click();
    }
    return;
  }
  if (S.resultShown) return;
  if (S.coach) {
    if (code === 'Enter' || code === 'Space' || code === 'Escape') {
      e.preventDefault();
      endCoach();
    }
    return;
  }
  // Enter skips a commander's speech (the rest of the controls stay live while one plays).
  if (S.speech && code === 'Enter') {
    e.preventDefault();
    endSpeech(true);
    return;
  }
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
  // Inside the Forge panel the keyboard works the panel (Tab, Enter, Space, Delete); only Esc
  // and G (close) still reach the battle.
  if (e.target.closest?.('#forge') && code !== 'Escape' && code !== keyOf('forge')) return;
  if (code === 'Escape') {
    e.preventDefault();
    if (S.relicOpen) return;
    if (S.placing) cancelPlacing();
    else if (S.paused) pause(false);
    else if (S.forgeOpen) toggleForge(false);
    else if (!releaseCommand()) pause(true);
    return;
  }
  const act = keyMap.get(code) ?? (/^Numpad[1-8]$/.test(code) ? `train${code.slice(-1)}` : null);
  if (act === 'pause') {
    pause(!S.paused);
    return;
  }
  if (act === 'mute') {
    $('sound-btn').click();
    return;
  }
  if (code === 'Equal' || code === 'NumpadAdd') {
    renderer.nudgeZoom(0.08);
    return;
  }
  if (code === 'Minus' || code === 'NumpadSubtract') {
    renderer.nudgeZoom(-0.08);
    return;
  }
  if (code === 'Digit0' || code === 'Numpad0') {
    renderer.setZoom(1);
    return;
  }
  if (g.status !== 'playing' || S.replay) return;
  // Nothing behind the pause menu or a relic choice can be ordered, trained or spent.
  if (S.paused || S.relicOpen) return;
  const tid = localTeam();
  const commanding = g.teams[tid].controlled != null;
  if (act?.startsWith('train')) {
    const type = S.lineup?.[Number(act.slice(5)) - 1];
    if (type && g.teams[tid].allowed.has(type)) {
      if (e.shiftKey) cancelUnit(type);
      else trainUnit(type);
    }
    return;
  }
  const ctlFor = { hold: 'hold', formation: 'formation', raid: 'flank', horn: 'rally', barrage: 'barrage', vanguard: 'vanguard', miners: 'shelter', forge: 'forge', command: 'command' }[act];
  if (ctlFor && !ctlOn(ctlFor)) return;
  switch (act) {
    case 'defend':
      setStance('defend');
      return;
    case 'hold':
      if (!commanding || !e.repeat) setStance('hold');
      return;
    case 'attack':
      setStance('attack');
      return;
    case 'formation':
      if (!e.repeat) cycleFormation();
      return;
    case 'raid':
      if (!e.repeat) sendCavalryRaid();
      return;
    case 'horn':
      if (!e.repeat) issueResolveOrder('rally');
      return;
    case 'barrage':
      if (!e.repeat) issueResolveOrder('barrage', { aim: true });
      return;
    case 'vanguard':
      if (!e.repeat) issueResolveOrder('vanguard');
      return;
    case 'miners':
      if (!e.repeat) toggleMiners();
      return;
    case 'forge':
      if (!e.repeat) toggleForge();
      return;
    default:
      break;
  }
  if (S.paused) return;

  switch (act) {
    case 'trap':
      if (!e.repeat) springTrap();
      return;
    case 'command':
      if (!e.repeat) commandLead();
      return;
    case 'cycle':
      e.preventDefault();
      cycleCommand();
      return;
    case 'ability':
      if (commanding && !e.repeat) sendOrRun({ c: 'input', i: { ability: true } }, () => g.setInput(tid, { ability: true }));
      return;
    case 'dodge':
      if (commanding && !e.repeat) sendOrRun({ c: 'input', i: { dodge: true } }, () => g.setInput(tid, { dodge: true }));
      return;
    case 'focus':
      e.preventDefault();
      break;
    case 'strike':
      e.preventDefault();
      if (!commanding && !e.repeat) {
        const army = g.units.filter((u) => u.team === tid && u.def.combat);
        const front = army.length ? (tid === 'enemy' ? Math.min(...army.map((u) => u.x)) : Math.max(...army.map((u) => u.x))) : g.defendLine(g.teams[tid]);
        S.input.jump = front;
      } else if (commanding && !e.repeat) {
        S.atkHoldAt = performance.now();
      }
      break;
    default:
      break;
  }
  if (commanding && !e.repeat && (code === keyOf('left') || code === 'ArrowLeft' || code === keyOf('right') || code === 'ArrowRight')) {
    const dir = (code === keyOf('right') || code === 'ArrowRight') ? 1 : -1;
    const nowMs = performance.now();
    if (S.lastDirTap.dir === dir && nowMs - S.lastDirTap.at < 240) {
      sendOrRun({ c: 'input', i: { move: dir, dodge: true } }, () => g.setInput(tid, { move: dir, dodge: true }));
      S.lastDirTap = { dir: 0, at: 0 };
    } else {
      S.lastDirTap = { dir, at: nowMs };
    }
  }
  S.keys.add(code);
});
window.addEventListener('keyup', (e) => {
  const wasStrike = e.code === keyOf('strike');
  S.keys.delete(e.code);
  const tid = localTeam();
  if (wasStrike && S.game?.teams[tid].controlled != null && S.atkHoldAt) {
    const held = performance.now() - S.atkHoldAt;
    S.atkHoldAt = 0;
    if (held >= 140) sendOrRun({ c: 'input', i: { charging: false, releaseCharge: true } }, () => S.game.setInput(tid, { charging: false, releaseCharge: true }));
    else S.tapAttack = true;
  }
});
window.addEventListener('blur', () => {
  S.keys.clear();
  S.mouse.attack = false;
  S.atkHoldAt = 0;
  S.tapAttack = false;
  S.input.peekX = null;
  if (S.game && S.game.status === 'playing' && !S.paused && !S.briefing && !S.net) pause(true);
});
window.addEventListener('resize', () => {
  renderer.resize();
  syncMinimapSize();
});
document.addEventListener('visibilitychange', () => {
  audio.setSuspended(document.hidden);
  if (document.hidden && S.game && S.game.status === 'playing' && !S.paused && !S.briefing) pause(true);
});
document.addEventListener('pointerdown', (e) => {
  S.mouse.seen = true;
  S.mouse.pointerType = e.pointerType || S.mouse.pointerType;
  audio.unlock();
  if (!S.game && !road.isOpen() && audio.music.mode !== 'menu') audio.playMusic('menu');
}, { capture: true });

function readControls(dt) {
  const g = S.game;
  const tid = localTeam();
  const team = g.teams[tid];
  const k = S.keys;
  const commanding = !S.replay && team.controlled != null;
  const gp = S.replay ? { connected: false, move: 0, pan: 0, aimDelta: 0, focus: false, attackHeld: false, attackPressed: false, attackReleased: false, actions: [] } : gamepad.poll({ commanding });
  S.gpFocus = gp.focus;
  if (gp.justConnected) toast('Gamepad connected', 'gold');

  // Dispatch edge-triggered gamepad actions.
  if (gp.connected && !S.replay) {
    for (const a of gp.actions) {
      if (a === 'defend' || a === 'hold' || a === 'attack') setStance(a);
      else if (a === 'miners') toggleMiners();
      else if (a === 'formation') cycleFormation();
      else if (a === 'raid') sendCavalryRaid();
      else if (a === 'forge') toggleForge();
      else if (a === 'pause') pause(!S.paused);
      else if (a === 'toggleCommand') commandLead();
      else if (a === 'cycle') cycleCommand();
      else if (a === 'zoomReset') renderer.setZoom(1);
      else if (a === 'prevCard' && S.lineup?.length) { S.gpCard = (S.gpCard - 1 + S.lineup.length) % S.lineup.length; audio.ui('hover'); }
      else if (a === 'nextCard' && S.lineup?.length) { S.gpCard = (S.gpCard + 1) % S.lineup.length; audio.ui('hover'); }
      else if (a === 'trainSelected' && S.lineup?.[S.gpCard]) trainUnit(S.lineup[S.gpCard]);
      else if (a === 'cancelSelected' && S.lineup?.[S.gpCard]) cancelUnit(S.lineup[S.gpCard]);
      else if (a === 'dodge' && commanding) sendOrRun({ c: 'input', i: { dodge: true } }, () => g.setInput(tid, { dodge: true }));
      else if (a === 'ability' && commanding) sendOrRun({ c: 'input', i: { ability: true } }, () => g.setInput(tid, { ability: true }));
    }
    if (S.lineup) {
      S.lineup.forEach((t, idx) => {
        if (cardEls[t]) toggle(cardEls[t].b, 'gp-focus', !commanding && idx === S.gpCard);
      });
    }
  } else if (S.lineup) {
    for (const t of S.lineup) if (cardEls[t]) toggle(cardEls[t].b, 'gp-focus', false);
  }

  const left = k.has(keyOf('left')) || k.has('ArrowLeft') || S.touch.left || gp.move < 0;
  const right = k.has(keyOf('right')) || k.has('ArrowRight') || S.touch.right || gp.move > 0;
  if (commanding) {
    S.input.pan = 0;
    const cu = g.unitMap.get(team.controlled);
    if (gp.connected && Math.abs(gp.aimDelta) > 0.05 && cu) {
      S.gpAimX = clamp((S.gpAimX ?? (cu.x + cu.facing * 220)) + gp.aimDelta * 460 * dt, 0, g.width);
    }
    const aimX = S.mouse.inside && S.mouse.pointerType === 'mouse'
      ? renderer.screenToWorld(S.mouse.x, S.mouse.y).x
      : (gp.connected ? S.gpAimX : null);
    if (gp.attackPressed) S.atkHoldAt = performance.now();
    let releaseCharge = false;
    if (gp.attackReleased && S.atkHoldAt) {
      const held = performance.now() - S.atkHoldAt;
      S.atkHoldAt = 0;
      if (held >= 140) releaseCharge = true;
      else S.tapAttack = true;
    }
    const holdingAtk = k.has(keyOf('strike')) || S.mouse.attack || gp.attackHeld || S.touch.attack;
    const chargeable = cu && (cu.type === 'archer' || cu.type === 'horsearcher' || (!cu.def.ranged && cu.type !== 'miner' && cu.type !== 'catapult' && cu.type !== 'ballista'));
    const charging = !!(holdingAtk && chargeable && S.atkHoldAt && performance.now() - S.atkHoldAt >= 140);
    const tap = S.tapAttack || performance.now() < (S.tapAttackUntil ?? 0);
    S.tapAttack = false;
    const inp = {
      move: (right ? 1 : 0) - (left ? 1 : 0),
      attack: (!chargeable && holdingAtk) || tap,
      charging,
      releaseCharge,
      aimX,
    };
    sendOrRun({ c: 'input', i: inp }, () => g.setInput(tid, inp));
  } else {
    let pan = (right ? 1 : 0) - (left ? 1 : 0);
    if (gp.connected && Math.abs(gp.pan) > 0.05) pan = gp.pan;
    if (settings.edge && S.mouse.inside && !S.mouse.down && S.mouse.pointerType === 'mouse') {
      const w = renderer.view.cssW;
      if (S.mouse.x < 26) pan = -1;
      else if (S.mouse.x > w - 26) pan = 1;
    }
    S.input.pan = pan;
  }
  // Hover highlight and tag.
  const tag = $('hover-tag');
  if (!S.replay && team.controlled == null && S.mouse.inside && !S.mouse.dragging && S.mouse.pointerType === 'mouse') {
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
  toggle(canvas, 'commanding', commanding);
}

// ------------------------------------------------------------------ frame loop
let last = performance.now();
function watchFrameTime(ms) {
  if (document.hidden || settings.quality !== 'auto' || !governor.frame(ms)) return;
  store.set('step', governor.step);
  applyQuality();
}
function frame(now) {
  watchFrameTime(now - last);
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

// ------------------------------------------------------------------ commander speeches
// Two in each campaign battle (src/speeches.mjs): the field slows, the commander's portrait comes
// up, the words land with the voice (or at a speaking pace, before a voice is recorded), and
// the army answers with a roar and a few seconds of extra heart.
const SP = { el: $('speech'), portrait: $('speech-portrait'), name: $('speech-name'), title: $('speech-title'), line: $('speech-line'), native: $('speech-native') };
function speechReset() {
  endSpeech(true, false);
  S.speechSaid = new Set();
  S.speechCount = {};
  S.speechQueue = [];
  // A retry of the same battle skips the opening speech it has just heard.
  if (S.cfg?.level && S.startHeard === speechKey()) for (const sp of speechesFor(S.cfg.level)) if (sp.on === 'start') S.speechSaid.add(sp.id);
}
const speechKey = () => `${S.cfg?.mode}|${S.cfg?.level}|${S.cfg?.trial ?? ''}`;
function speechAllowed() {
  return settings.speeches !== false && S.cfg?.mode === 'campaign' && S.game?.status === 'playing';
}
// A battle event: does a speech of this battle answer it?
function speechEvent(e) {
  if (!speechAllowed()) return;
  const n = (S.speechCount[e.type] = (S.speechCount[e.type] ?? 0) + 1);
  const count = e.type === 'beaconLit' ? e.lit : e.type === 'wellTaken' ? e.held : n;
  for (const sp of speechesFor(S.cfg.level)) {
    if (sp.on !== e.type || S.speechSaid.has(sp.id)) continue;
    if (sp.n != null && count !== sp.n) continue;
    if (sp.utype && e.utype !== sp.utype) continue;
    queueSpeech(sp);
  }
}
function speechTick(g) {
  if (S.speech) updateSpeech();
  if (!speechAllowed() || S.paused || S.briefing) return;
  const level = S.cfg.level;
  const fire = (on) => {
    for (const sp of speechesFor(level)) if (sp.on === on && !S.speechSaid.has(sp.id)) queueSpeech(sp);
  };
  if (g.time >= 1.2) fire('start');
  const pf = g.teams.player.fortress;
  const ef = g.teams.enemy.fortress;
  if (pf && pf.hp / pf.maxHp <= 0.5) fire('fortHalf');
  if (ef && ef.hp / ef.maxHp <= 0.5) fire('enemyHalf');
  const os = objectiveStatus(g);
  if (os && os.frac >= 0.5) fire('objectiveHalf');
  if (!S.speech && S.speechQueue.length) speak(S.speechQueue.shift());
}
function queueSpeech(sp) {
  S.speechSaid.add(sp.id);
  if (sp.on === 'start') S.startHeard = speechKey();
  if (S.speech) {
    if (S.speechQueue.length < 1) S.speechQueue.push(sp);
  } else speak(sp);
}
function speak(sp) {
  const who = SPEAKERS[sp.who] ?? SPEAKERS.captain;
  const words = speechWords(sp.text);
  const rec = VOICED[sp.id];
  const timing = rec ? { starts: rec.starts, dur: rec.dur } : speechTiming(words);
  SP.name.textContent = who.name;
  SP.title.textContent = who.title;
  // What is spoken, in the speaker's own language, above the English.
  SP.native.textContent = sp.native ?? '';
  SP.native.lang = who.lang ?? '';
  SP.native.dir = who.lang === 'ar' || who.lang === 'fa' ? 'rtl' : 'ltr';
  SP.el.classList.toggle('foe', !!who.foe);
  SP.portrait.className = `speech-portrait${who.portrait ? '' : ' emblem'}`;
  SP.portrait.style.backgroundImage = who.portrait
    ? `url(assets/art/portraits/${who.portrait}.webp)`
    : `url(assets/art/emblems/${progress.cosmetics.emblem ?? 'falcon'}.webp)`;
  SP.line.innerHTML = '';
  const spans = words.map((w) => {
    const span = el('span', w.stress ? 'stress' : '');
    span.textContent = w.w;
    SP.line.append(span);
    return span;
  });
  SP.el.hidden = false;
  $('tip').classList.add('held');
  requestAnimationFrame(() => SP.el.classList.add('on'));
  const moment = sp.on !== 'start' && !who.foe;
  S.speech = { sp, who, spans, timing, t0: performance.now() / 1000, voice: null, shown: 0, slowUntil: moment && !settings.reduceMotion ? performance.now() + 2000 : 0 };
  audio.speechDuck(true);
  if (rec) {
    const sh = S.speech;
    audio.loadVoice(`assets/voice/${sp.id}.mp3`).then((buf) => {
      if (S.speech !== sh) return;
      const v = audio.playVoice(buf);
      if (v) {
        sh.voice = v;
        sh.timing = { starts: rec.starts, dur: v.dur + 0.3 };
      }
      sh.t0 = performance.now() / 1000;
    });
  }
}
function updateSpeech() {
  const sh = S.speech;
  if (!sh || S.paused) return;
  // Time from the audio clock when the voice is playing, else from the wall clock.
  const t = sh.voice ? sh.voice.time() : performance.now() / 1000 - sh.t0;
  while (sh.shown < sh.spans.length && t >= sh.timing.starts[sh.shown]) sh.spans[sh.shown++].classList.add('in');
  if (t >= sh.timing.dur + 0.6) endSpeech(false);
}
function endSpeech(skipped, rally = true) {
  const sh = S.speech;
  if (!sh) return;
  S.speech = null;
  $('tip').classList.remove('held');
  const later = S.announceLater ?? [];
  S.announceLater = [];
  // Held announcements belong to this battle: a retry or a new battle never hears them.
  const g0 = S.game;
  later.forEach((a, i) => setTimeout(() => S.game === g0 && g0?.status === 'playing' && announce(...a), 300 + i * 3500));
  sh.voice?.stop();
  SP.el.classList.remove('on');
  setTimeout(() => {
    if (!S.speech) SP.el.hidden = true;
  }, 400);
  audio.speechDuck(false);
  const g = S.game;
  if (sh.who?.foe) {
    // The enemy commander has spoken: his drums answer, not your army.
    if (rally && g?.status === 'playing') for (let i = 0; i < 3; i++) audio.sample('war_drum', 0.5, 0.6, { delay: i * 0.3, rate: 0.85, wet: 0.3 });
  } else if (rally && g?.status === 'playing') {
    // The army answers: a recorded roar if there is one, else the synthesised one.
    if (VOICED.roars) {
      audio.loadVoice(`assets/voice/roar-${1 + Math.floor(Math.random() * VOICED.roars)}.mp3`).then((buf) => audio.playVoice(buf));
      for (let i = 0; i < 3; i++) audio.sample('war_drum', 0, 0.7, { delay: 0.1 + i * 0.2, wet: 0.25 });
    } else audio.armyRoar(sh.sp.on !== 'start');
    const dur = sh.sp.on === 'start' ? 4 : 7;
    sendOrRun({ c: 'rally', dur }, () => g.rally('player', dur));
    if (!skipped && g.units.some((u) => u.team === 'player' && !u.dead && u.def.combat)) toast('Rallied: your soldiers fight harder for a few seconds', 'gold');
  }
}
$('speech-skip').addEventListener('click', () => endSpeech(true));

// The road between the acts (src/road.mjs), and its end at Balkh.
const road = createRoad({ audio, settings, progress });
function openEpilogue(fromBattle) {
  S.epilogueDue = false;
  progress.seen.epilogue = true;
  saveProgress();
  const g = fromBattle ? S.game : null;
  const ace = g?.teams[localTeam()].stats.ace;
  const line = ace && ace.kills >= 3
    ? `At Balkh, a ${UNITS[ace.type]?.name ?? 'soldier'} brought down ${ace.kills} foes${g.unitMap.has(ace.id) ? ' and lived to see the walls fall' : ' and did not come home'}.`
    : '';
  $('modal-result').hidden = true;
  const go = (to) => () => {
    if (S.game) leaveBattle();
    if (to === 'history') chronTab = 'war';
    showMenu(to);
    if (audio.music.mode !== 'menu') audio.playMusic('menu');
  };
  road.epilogue({ ace: line, choices: [['See the Chronicle', go('history')], ['Open the War Council', go('council')], ['Finish', go('title'), true]] });
}

function battleFrame(dt) {
  const g = S.game;
  // The clock also holds while a phone is upright (the rotate hint covers the field).
  const running = !S.paused && !S.menu && !S.assetWait && !portraitPhone?.matches && !S.coach;
  if (!S.coach) coachNext();
  if (running) {
    readControls(dt);
    if (S.endReal != null) {
      const since = (performance.now() - S.endReal) / 1000;
      S.timeScale = settings.reduceMotion ? 1 : since < 1.4 ? 0.3 : Math.min(1, 0.3 + (since - 1.4) * 0.6);
      if (since > (settings.reduceMotion ? 1.8 : 3.8) && !S.resultShown) showResult();
    }
    // A commander's speech slows the field for a breath; Tactical Focus runs at 0.25× speed.
    const breath = S.speech?.slowUntil > performance.now() ? 0.5 : 1;
    const focus = !S.net && (S.focusToggle || S.gpFocus || S.forgeOpen || S.keys.has(keyOf('focus'))) && g.status === 'playing' ? 0.25 : 1;
    const simScale = S.timeScale * breath * focus;
    if (S.replay) {
      S.replay.advance(dt);
      setWidth($('replay-prog'), S.replay.progress());
      setText($('replay-meta'), fmtTime(g.time));
      if (S.replay.done && !S.resultShown) showResult();
    } else if (S.net) {
      S.net.tick(dt);
      S.hud.pingT = (S.hud.pingT ?? 0) - dt;
      if (S.hud.pingT <= 0) {
        S.hud.pingT = 2;
        S.net.ping();
      }
    } else {
      g.tick(dt * simScale * (S.game ? settings.speed * (S.cheatSpeed ?? 1) : 1));
    }
    if (!S.replay && !S.net) speechTick(g);
    if (g.status === 'playing' && g.time >= S.nextSample) {
      S.nextSample = g.time + 4;
      const power = (team) => g.units.reduce((a, u) => a + (u.team === team && !u.dead && u.def.combat && !u.def.objective ? (u.def.power ?? 0) * (u.hp / u.maxHp) : 0), 0);
      S.timeline.push({ t: g.time, p: power('player'), e: power('enemy') });
    }
  } else {
    S.input.pan = 0;
  }
  const events = g.drainEvents();
  if (events.length) {
    renderer.handleEvents(events);
    audio.handleEvents(events, listener(), { controlled: S.game?.teams[localTeam()].controlled });
    handleUiEvents(events);
  }
  S.input.placing = S.placing;
  const visScale = S.endReal != null ? Math.max(0.4, S.timeScale) : ((S.focusToggle || S.keys.has(keyOf('focus'))) && g.status === 'playing' ? 0.35 : S.speech?.slowUntil > performance.now() ? 0.55 : 1);
  renderer.render(g, running ? dt * visScale : 0, S.input);
  const dpr = DPR();
  const mw = miniSize.w;
  const mh = miniSize.h;
  if (mw && (minimap.width !== Math.round(mw * dpr) || minimap.height !== Math.round(mh * dpr))) {
    minimap.width = Math.round(mw * dpr);
    minimap.height = Math.round(mh * dpr);
  }
  if (mw) {
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderer.drawMinimap(mctx, g, mw, mh);
  }
  updateHud(dt, running);
  if (running) {
    updateTips();
    updateIntensity(dt);
  }
}

let attractDt = 0;
let attractOdd = false;
function attractFrame(dt) {
  const g = S.attract;
  // Behind a menu the battle is only a blurred picture: half the frames are plenty.
  attractDt += dt;
  attractOdd = !attractOdd;
  if (attractOdd && S.menu !== 'title') return;
  dt = attractDt;
  attractDt = 0;
  // They have come to fight: no one marches home before the lines have met.
  if (g.time < 40) for (const t of ['player', 'enemy']) if (g.teams[t].stance !== 'attack') g.setStance(t, 'attack');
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

// ------------------------------------------------------------------ replays & receipts
const REPLAY_SPEEDS = [0.5, 1, 2, 4];
function loadSavedReplays() {
  const list = store.get('replays', []);
  return Array.isArray(list) ? list : [];
}
function saveReplayEntry(data, label) {
  try {
    const code = encodeReplay(data);
    if (code.length > 48000) return; // keep localStorage lean
    const list = loadSavedReplays();
    list.unshift({ label, at: Date.now(), status: data.outcome?.status ?? 'done', time: data.outcome?.time ?? 0, code });
    if (list.length > 5) list.length = 5;
    store.set('replays', list);
  } catch { /* ignore storage quota errors */ }
}
function extractReplayCode(raw) {
  const m = String(raw ?? '').match(/RF1:[A-Za-z0-9_-]+/);
  return m ? m[0] : String(raw ?? '').trim();
}
function startReplay(input) {
  try {
    const data = typeof input === 'string' ? decodeReplay(extractReplayCode(input)) : input;
    const player = new ReplayPlayer(data);
    $('modal-replays').hidden = true;
    startBattle({ ...data.meta, _replay: player });
    S.replay = player;
    S.paused = false;
    S.briefing = false;
    $('modal-brief').hidden = true;
    app.classList.add('replaying');
    $('replay-bar').hidden = false;
    $('replay-toggle').textContent = '⏸';
    $('replay-speed').textContent = '1×';
    $('battle-name').textContent = `Replay · ${player.game.map.name}`;
    announce('Battle Replay', sameRules(data) ? 'Drag, scroll or arrow keys to roam the field' : 'The rules have changed since this battle: it may end differently', 'teal');
  } catch (err) {
    audio.ui('error');
    toast(`Could not load replay: ${err.message}`, 'warn');
  }
}
function openReplaysModal() {
  const box = $('replay-list');
  box.innerHTML = '';
  const list = loadSavedReplays();
  if (!list.length) {
    box.append(Object.assign(el('p', 'howto-note'), { textContent: 'No saved replays yet. Finish a battle to record one automatically, or paste a friend’s RF1 code below.' }));
  } else {
    for (const item of list) {
      const row = el('div', 'replay-row');
      row.innerHTML = '<div><strong></strong><small></small></div><button type="button" class="ghost small">Copy</button><button type="button" class="cta small">Watch</button>';
      row.querySelector('strong').textContent = item.label || 'Battle';
      let old = false;
      try { old = !sameRules(decodeReplay(item.code)); } catch { /* the Watch button will say what is wrong */ }
      row.querySelector('small').textContent = `${item.status === 'victory' ? 'Victory' : 'Defeat'} · ${fmtTime(item.time ?? 0)}${old ? ' · older rules' : ''}`;
      row.querySelectorAll('button')[0].addEventListener('click', () => {
        navigator.clipboard?.writeText?.(item.code).then(() => toast('Replay code copied', 'gold')).catch(() => toast('Copy failed — paste manually', 'warn'));
      });
      row.querySelectorAll('button')[1].addEventListener('click', () => startReplay(item.code));
      box.append(row);
    }
  }
  $('replay-code-in').value = '';
  $('modal-replays').hidden = false;
}
$('open-replays').addEventListener('click', () => { audio.ui('click'); openReplaysModal(); });
$('replay-modal-close').addEventListener('click', () => { audio.ui('click'); $('modal-replays').hidden = true; });
$('replay-code-play').addEventListener('click', () => startReplay($('replay-code-in').value));
$('replay-toggle').addEventListener('click', () => {
  if (!S.replay) return;
  S.replay.paused = !S.replay.paused;
  $('replay-toggle').textContent = S.replay.paused ? '▶' : '⏸';
  audio.ui('click');
});
$('replay-speed').addEventListener('click', () => {
  if (!S.replay) return;
  const idx = (REPLAY_SPEEDS.indexOf(S.replay.speed) + 1) % REPLAY_SPEEDS.length;
  S.replay.speed = REPLAY_SPEEDS[idx];
  $('replay-speed').textContent = `${S.replay.speed}×`;
  audio.ui('click');
});
$('replay-exit').addEventListener('click', () => leaveBattle());
$('result-replay').addEventListener('click', () => { if (S.lastReplay) startReplay(S.lastReplay); });
$('result-receipt').addEventListener('click', () => {
  if (!S.lastReplay) return;
  const text = battleReceipt(S.lastReplay, $('battle-name').textContent);
  navigator.clipboard?.writeText?.(text)
    .then(() => toast('Battle receipt & replay code copied!', 'gold'))
    .catch(() => toast('Clipboard unavailable on this browser', 'warn'));
});

// ------------------------------------------------------------------ multiplayer (zero-server WebRTC lockstep)
const multiState = { mode: '1v1', mapId: 'sunscar', hostFac: 'arab', guestFac: 'persian', hostPeer: null, guestPeer: null };
function setMultiStatus(text) {
  const elSt = $('multi-status');
  if (elSt) elSt.textContent = text;
}
function launchLockstepMatch(role, cfg, transport) {
  const session = new LockstepSession({
    role,
    mode: cfg.mode,
    gameOpts: {
      mapId: cfg.mapId,
      playerFaction: cfg.hostFac,
      faction: cfg.guestFac,
      survivalFaction: cfg.guestFac,
      seed: cfg.seed,
    },
    transport,
    onDesync: () => toast('The two devices have lost step with each other', 'warn'),
  });
  transport.onState?.((st) => {
    if ((st === 'closed' || st === 'disconnected' || st === 'failed') && S.net === session) {
      toast('Peer disconnected', 'warn');
    }
  });
  startBattle({
    mode: cfg.mode === '1v1' ? 'skirmish' : 'survival',
    mapId: cfg.mapId,
    playerFaction: cfg.hostFac,
    faction: cfg.guestFac,
    survivalFaction: cfg.guestFac,
    seed: cfg.seed,
    _net: session,
  });
  $('battle-name').textContent = cfg.mode === '1v1' ? `1v1 · ${session.game.map.name}` : `Co-op · ${session.game.map.name}`;
  announce(cfg.mode === '1v1' ? 'Friend against friend' : 'Side by side', role === 'host' ? 'You hold the citadel on the left' : (cfg.mode === '1v1' ? 'You hold the citadel on the right' : 'You command beside your friend'), 'gold');
}
function renderMulti() {
  const modes = $('multi-modes');
  modes.innerHTML = '';
  for (const m of [
    { id: '1v1', name: '1v1 Skirmish', desc: 'Host commands the left citadel; Guest commands the right.' },
    { id: 'coop', name: '2P Co-op Last Stand', desc: 'Both players share command of the citadel against endless waves.' },
  ]) {
    const b = el('button', `diff${multiState.mode === m.id ? ' selected' : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(multiState.mode === m.id));
    b.innerHTML = `<strong>${m.name}</strong><span>${m.desc}</span>`;
    b.addEventListener('click', () => {
      audio.ui('click');
      multiState.mode = m.id;
      renderMulti();
    });
    modes.append(b);
  }
  mapCards($('multi-maps'), multiState.mapId, (id) => {
    multiState.mapId = id;
    renderMulti();
  });
  const hf = $('multi-host-fac');
  const gf = $('multi-guest-fac');
  if (!hf.options.length) {
    for (const pf of PLAYER_FACTIONS) hf.append(new Option(pf.name, pf.id));
    for (const f of Object.values(FACTIONS)) gf.append(new Option(f.name, f.id));
  }
  hf.value = multiState.hostFac;
  gf.value = multiState.guestFac;
  if (!rtcAvailable()) setMultiStatus('This browser cannot connect two devices directly. Try a current Chrome, Edge, Firefox or Safari.');
}
$('multi-host-fac').addEventListener('change', (e) => { multiState.hostFac = e.target.value; });
$('multi-guest-fac').addEventListener('change', (e) => { multiState.guestFac = e.target.value; });
$('multi-host-create').addEventListener('click', async () => {
  try {
    multiState.hostPeer?.peer.close();
    setMultiStatus('Finding a way for your friend to reach you…');
    const cfg = { mode: multiState.mode, mapId: multiState.mapId, hostFac: multiState.hostFac, guestFac: multiState.guestFac, seed: (Math.random() * 1e9) | 0 };
    const peer = await createHostPeer(cfg);
    multiState.hostPeer = { peer, cfg };
    $('multi-offer-out').value = peer.offerCode;
    $('multi-offer-out').hidden = false;
    $('multi-copy-offer').hidden = false;
    $('multi-host-answer-wrap').hidden = false;
    setMultiStatus('Invite ready! Send the RFO code to your friend, then paste their RFA answer below.');
  } catch (err) {
    setMultiStatus(`Host error: ${err.message}`);
  }
});
$('multi-copy-offer').addEventListener('click', () => {
  navigator.clipboard?.writeText?.($('multi-offer-out').value).then(() => toast('Invite code copied!', 'gold'));
});
$('multi-host-connect').addEventListener('click', async () => {
  const hp = multiState.hostPeer;
  if (!hp) return;
  try {
    setMultiStatus('Connecting to your friend…');
    await hp.peer.acceptAnswer($('multi-answer-in').value);
    multiState.hostPeer = null;
    launchLockstepMatch('host', hp.cfg, hp.peer.transport);
  } catch (err) {
    setMultiStatus(`Connection error: ${err.message}`);
  }
});
$('multi-guest-join').addEventListener('click', async () => {
  try {
    multiState.guestPeer?.close();
    setMultiStatus('Reading the invite and finding a way back to your friend…');
    const peer = await createGuestPeer($('multi-offer-in').value);
    multiState.guestPeer = peer;
    $('multi-answer-out').value = peer.answerCode;
    $('multi-answer-out').hidden = false;
    $('multi-copy-answer').hidden = false;
    setMultiStatus('Answer ready! Send the RFA code back to the host. Battle starts automatically once they connect.');
    peer.ready.then(() => {
      if (multiState.guestPeer !== peer) return;
      multiState.guestPeer = null;
      launchLockstepMatch('guest', peer.matchConfig, peer.transport);
    });
  } catch (err) {
    setMultiStatus(`Join error: ${err.message}`);
  }
});
$('multi-copy-answer').addEventListener('click', () => {
  navigator.clipboard?.writeText?.($('multi-answer-out').value).then(() => toast('Answer code copied!', 'gold'));
});

// ------------------------------------------------------------------ PWA offline install
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $('install-pwa').hidden = false;
});
$('install-pwa').addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $('install-pwa').hidden = true;
});

// ------------------------------------------------------------------ boot
async function boot() {
  applySettings();
  // Mark the save as one that knows the Field School, and keep whatever the old-save migration
  // decided, so it never runs again.
  if (!progress.fieldSchool) {
    progress.fieldSchool = 1;
    saveProgress();
    saveSettings();
  }
  for (const id of Object.keys(MODE_LOCKS)) if (modeOpen(id)) progress.seen[`mode-${id}`] = true;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  renderer.resize();
  await renderer.ensure('sunscar', 'ember');
  app.dataset.screen = 'menu';
  startAttract('sunscar');
  renderer.resize();
  showMenu('title');
  $('loading').classList.add('done');
  setTimeout(() => $('loading').remove(), 700);
  requestAnimationFrame(frame);
  setTimeout(() => renderer.warmUp(), 2500);
}

// Handy for poking at a battle from the dev console.
window.ridgefront = { S, renderer, audio, laneY };

boot();
