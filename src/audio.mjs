// Audio: the adaptive score (in maqam Hijaz and Bayati) is synthesised live with the Web
// Audio API. Battle sounds layer real recordings (steel, bows, hooves, camels, elephants,
// drums, a natural horn, collapsing stone and map ambiences, all CC0 or CC BY; see
// assets/audio/CREDITS.md) over synthesised bodies, and fall back to pure synthesis while
// the recordings load or if they cannot be fetched.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// Recorded one-shots, by name and number of takes (assets/audio/<name>_<n>.mp3).
const SAMPLES = {
  sword_clash: 3, sword_hit_flesh: 3, shield_block: 2, spear_thrust: 1, swing_whoosh: 2, bow_release: 3, arrow_flyby: 1,
  arrow_impact_wood: 2, arrow_impact_body: 2, body_fall: 2, death_grunt: 3, horse_neigh: 1, horse_gallop: 1, camel_grunt: 3,
  elephant_trumpet: 1, war_drum: 3, war_horn: 1, catapult_launch: 1, stone_impact: 3, fire_whoosh: 1, fire_crackle: 1,
  pickaxe_rock: 3, coins: 3, gate_impact: 1, wall_collapse: 1, crowd_cheer: 1, oud_pluck: 3,
};
// A recorded ambience bed for each battlefield, under the synthesised wind.
const AMBIENCE = {
  sunscar: 'desert_wind', fogfen: 'marsh', 'iron-ridge': 'mountain_wind', cinder: 'lava', frostmere: 'snow_wind',
  euphrates: 'river', ctesiphon: 'desert_wind', damascus: 'river',
  nile: 'river', dongola: 'river', nahavand: 'mountain_wind', nightwadi: 'desert_wind',
  walaja: 'desert_wind', samawa: 'desert_wind', jerusalem: 'mountain_wind',
  isfahan: 'mountain_wind', alexandria: 'river',
  carthage: 'desert_wind', khorasan: 'desert_wind',
};
export const BIOME_REVERB = {
  sunscar: 0.85, walaja: 0.9, samawa: 0.8, nightwadi: 1.05,
  fogfen: 1.05, euphrates: 1.05, nile: 1.1, dongola: 1.05,
  damascus: 1.0, jerusalem: 1.25, 'iron-ridge': 1.2, nahavand: 1.4,
  cinder: 1.45, ctesiphon: 1.35, frostmere: 1.18,
  isfahan: 1.28, alexandria: 1.15,
  carthage: 1.12, khorasan: 1.32,
};
const AUDIO_BASE = new URL('../assets/audio/', import.meta.url);
const rand = (a, b) => a + Math.random() * (b - a);
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const MIN = 0.0001;

// ------------------------------------------------------------------ score data
// The battle theme is in maqam Hijaz on D (D Eb F# G A Bb C), the menu theme in maqam
// Bayati on D, with its true quarter-flat second (E half-flat, MIDI 63.5). Steps are
// 16th notes; a bar has 16. Notes are [step, midi, length in 16ths].
const D2 = 38;
const DRONE = { D: [38, 45, 50], G: [43, 50, 55], C: [36, 43, 48], F: [41, 48, 53], A: [33, 45, 52] };
const DRONE_A = ['D', 'D', 'D', 'D', 'G', 'G', 'C', 'D'];
const DRONE_B = ['G', 'G', 'D', 'D', 'C', 'C', 'A', 'D'];
const HIJAZ = [62, 63, 66, 67, 69, 70, 72, 74, 75, 78, 79];
// Each front has its own colour of the battle score: the same phrases moved to another key and
// pace, and against Makuria the qanun ripples on a pentatonic line rather than Hijaz.
const PENTA = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86];
// Beyond the Oxus the qanun ripples in a Shur-like mode (the Persian dastgah heard across Khorasan),
// without its quarter tone: the Sogdian front shares Persia's phrases but not its sound.
const SHUR = [62, 63, 65, 67, 69, 70, 72, 74, 75, 77, 79];
// Carthage is Dorian: the old Roman Africa of the exarchs, with the Amazigh ghaita over it.
const DORIAN = [62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79];
export const VOICES = {
  ember: { id: 'ember', tr: 0, tempo: 112, scale: HIJAZ },
  persian: { id: 'persian', tr: -2, tempo: 104, scale: HIJAZ },
  byzantine: { id: 'byzantine', tr: 3, tempo: 118, scale: HIJAZ },
  nubian: { id: 'nubian', tr: 5, tempo: 110, scale: PENTA },
  carthage: { id: 'carthage', tr: 0, tempo: 120, scale: DORIAN },
  khorasan: { id: 'khorasan', tr: -1, tempo: 112, scale: SHUR },
};

const MELODY_A = [
  [[0, 69, 4], [4, 70, 2], [6, 69, 2], [8, 66, 4], [12, 67, 2], [14, 66, 2]],
  [[0, 63, 6], [6, 66, 2], [8, 62, 8]],
  [[0, 62, 2], [2, 63, 2], [4, 66, 2], [6, 67, 2], [8, 69, 6], [14, 70, 2]],
  [[0, 72, 4], [4, 70, 4], [8, 69, 8]],
  [[0, 74, 6], [6, 72, 2], [8, 70, 4], [12, 69, 4]],
  [[0, 70, 2], [2, 69, 2], [4, 67, 2], [6, 66, 2], [8, 67, 8]],
  [[0, 66, 4], [4, 67, 2], [6, 66, 2], [8, 63, 4], [12, 66, 4]],
  [[0, 62, 12], [12, 63, 2], [14, 66, 2]],
];
const MELODY_B = [
  [[0, 74, 4], [4, 75, 2], [6, 74, 2], [8, 72, 4], [12, 70, 4]],
  [[0, 69, 8], [8, 70, 2], [10, 69, 2], [12, 67, 4]],
  [[0, 66, 2], [2, 67, 2], [4, 69, 2], [6, 70, 2], [8, 72, 4], [12, 74, 4]],
  [[0, 75, 6], [6, 74, 2], [8, 72, 8]],
  [[0, 78, 4], [4, 75, 4], [8, 74, 4], [12, 72, 4]],
  [[0, 70, 4], [4, 72, 2], [6, 70, 2], [8, 69, 8]],
  [[0, 67, 2], [2, 69, 2], [4, 70, 2], [6, 69, 2], [8, 66, 4], [12, 63, 4]],
  [[0, 62, 16]],
];
// Oud ostinato: [step, semitones above the drone root].
const OUD_A = [[0, 0], [2, 0], [3, 1], [4, 4], [6, 5], [8, 4], [10, 1], [11, 4], [12, 0], [14, -2]];
const OUD_B = [[0, 0], [1, 0], [2, 7], [4, 5], [6, 4], [7, 5], [8, 7], [10, 8], [12, 7], [14, 4]];
// Pentatonic variants for Makuria (no Hijaz minor-second clash).
const MELODY_PENTA_A = [
  [[0, 69, 4], [4, 71, 2], [6, 69, 2], [8, 66, 4], [12, 64, 4]],
  [[0, 66, 6], [6, 64, 2], [8, 62, 8]],
  [[0, 62, 2], [2, 64, 2], [4, 66, 2], [6, 69, 2], [8, 71, 6], [14, 69, 2]],
  [[0, 74, 4], [4, 71, 4], [8, 69, 8]],
  [[0, 74, 6], [6, 71, 2], [8, 69, 4], [12, 66, 4]],
  [[0, 69, 2], [2, 66, 2], [4, 64, 2], [6, 66, 2], [8, 69, 8]],
  [[0, 66, 4], [4, 64, 2], [6, 62, 2], [8, 64, 4], [12, 66, 4]],
  [[0, 62, 12], [12, 64, 2], [14, 66, 2]],
];
const MELODY_PENTA_B = [
  [[0, 74, 4], [4, 76, 2], [6, 74, 2], [8, 71, 4], [12, 69, 4]],
  [[0, 69, 8], [8, 71, 2], [10, 69, 2], [12, 66, 4]],
  [[0, 66, 2], [2, 69, 2], [4, 71, 2], [6, 74, 2], [8, 76, 4], [12, 74, 4]],
  [[0, 78, 6], [6, 76, 2], [8, 74, 8]],
  [[0, 78, 4], [4, 76, 4], [8, 74, 4], [12, 71, 4]],
  [[0, 71, 4], [4, 74, 2], [6, 71, 2], [8, 69, 8]],
  [[0, 66, 2], [2, 69, 2], [4, 71, 2], [6, 69, 2], [8, 66, 4], [12, 64, 4]],
  [[0, 62, 16]],
];
const OUD_PENTA_A = [[0, 0], [2, 0], [3, 2], [4, 4], [6, 7], [8, 4], [10, 2], [11, 4], [12, 0], [14, -3]];
const OUD_PENTA_B = [[0, 0], [1, 0], [2, 7], [4, 4], [6, 7], [7, 9], [8, 7], [10, 4], [12, 7], [14, 4]];
// Sasanian Persian stately Phrygian/Shur brass & barbat motifs.
const MELODY_PERSIAN_A = [
  [[0, 62, 6], [6, 63, 2], [8, 67, 4], [12, 66, 4]],
  [[0, 69, 8], [8, 67, 4], [12, 63, 4]],
  [[0, 62, 4], [4, 66, 4], [8, 69, 4], [12, 70, 4]],
  [[0, 69, 12], [12, 67, 4]],
  [[0, 74, 6], [6, 70, 2], [8, 69, 4], [12, 67, 4]],
  [[0, 66, 6], [6, 63, 2], [8, 62, 8]],
  [[0, 63, 4], [4, 66, 4], [8, 67, 4], [12, 63, 4]],
  [[0, 62, 16]],
];
const MELODY_PERSIAN_B = [
  [[0, 74, 4], [4, 72, 4], [8, 70, 4], [12, 69, 4]],
  [[0, 67, 6], [6, 69, 2], [8, 70, 8]],
  [[0, 74, 6], [6, 75, 2], [8, 74, 4], [12, 70, 4]],
  [[0, 69, 16]],
  [[0, 70, 4], [4, 69, 4], [8, 67, 4], [12, 66, 4]],
  [[0, 63, 4], [4, 66, 4], [8, 69, 8]],
  [[0, 67, 4], [4, 66, 4], [8, 63, 4], [12, 62, 4]],
  [[0, 62, 16]],
];
// Byzantine Roman disciplined brass fifths & modal chant phrases.
const MELODY_BYZ_A = [
  [[0, 62, 4], [4, 69, 4], [8, 67, 4], [12, 69, 4]],
  [[0, 70, 6], [6, 69, 2], [8, 67, 8]],
  [[0, 62, 4], [4, 67, 4], [8, 69, 4], [12, 74, 4]],
  [[0, 72, 8], [8, 69, 8]],
  [[0, 74, 4], [4, 72, 4], [8, 70, 4], [12, 69, 4]],
  [[0, 67, 4], [4, 69, 4], [8, 62, 8]],
  [[0, 69, 4], [4, 67, 4], [8, 66, 4], [12, 67, 4]],
  [[0, 62, 16]],
];
const MELODY_BYZ_B = [
  [[0, 69, 4], [4, 74, 4], [8, 72, 4], [12, 74, 4]],
  [[0, 75, 6], [6, 74, 2], [8, 72, 8]],
  [[0, 74, 4], [4, 70, 4], [8, 69, 4], [12, 67, 4]],
  [[0, 69, 16]],
  [[0, 72, 4], [4, 70, 4], [8, 69, 4], [12, 67, 4]],
  [[0, 66, 4], [4, 67, 4], [8, 69, 8]],
  [[0, 67, 4], [4, 63, 4], [8, 62, 8]],
  [[0, 62, 16]],
];
// Carthage: a ghaita line that walks in threes (3+3+2) over a bendir, Dorian, with the Roman
// cornu answering every fourth bar.
const MELODY_CARTHAGE_A = [
  [[0, 69, 3], [3, 71, 3], [6, 72, 2], [8, 71, 3], [11, 69, 3], [14, 67, 2]],
  [[0, 65, 3], [3, 67, 3], [6, 69, 10]],
  [[0, 74, 3], [3, 72, 3], [6, 71, 2], [8, 72, 3], [11, 71, 3], [14, 69, 2]],
  [[0, 67, 6], [6, 65, 2], [8, 64, 8]],
  [[0, 62, 3], [3, 65, 3], [6, 67, 2], [8, 69, 4], [12, 72, 4]],
  [[0, 71, 3], [3, 69, 3], [6, 67, 2], [8, 69, 8]],
  [[0, 74, 3], [3, 72, 3], [6, 71, 2], [8, 69, 3], [11, 67, 3], [14, 65, 2]],
  [[0, 64, 4], [4, 65, 2], [6, 64, 2], [8, 62, 8]],
];
const MELODY_CARTHAGE_B = [
  [[0, 74, 6], [6, 76, 2], [8, 77, 4], [12, 76, 4]],
  [[0, 74, 3], [3, 72, 3], [6, 74, 10]],
  [[0, 79, 3], [3, 77, 3], [6, 76, 2], [8, 74, 4], [12, 72, 4]],
  [[0, 71, 8], [8, 72, 4], [12, 74, 4]],
  [[0, 76, 3], [3, 74, 3], [6, 72, 2], [8, 71, 3], [11, 69, 3], [14, 67, 2]],
  [[0, 69, 6], [6, 71, 2], [8, 72, 8]],
  [[0, 71, 3], [3, 69, 3], [6, 67, 2], [8, 65, 3], [11, 64, 3], [14, 65, 2]],
  [[0, 62, 16]],
];
const OUD_CARTHAGE_A = [[0, 0], [3, 0], [6, 7], [8, 3], [11, 5], [14, 7]];
const OUD_CARTHAGE_B = [[0, 0], [2, 3], [3, 5], [6, 7], [8, 10], [11, 7], [14, 5]];
// Khorasan: a surnay line of repeated, ornamented notes in Shur, a Silk Road song rather than
// Persia's stately march, over the doira.
const MELODY_KHORASAN_A = [
  [[0, 67, 2], [2, 67, 2], [4, 69, 2], [6, 70, 2], [8, 69, 4], [12, 67, 4]],
  [[0, 65, 2], [2, 67, 2], [4, 65, 2], [6, 63, 2], [8, 62, 8]],
  [[0, 62, 2], [2, 65, 2], [4, 67, 4], [8, 69, 2], [10, 70, 2], [12, 72, 4]],
  [[0, 70, 2], [2, 69, 2], [4, 70, 4], [8, 67, 8]],
  [[0, 74, 4], [4, 72, 2], [6, 70, 2], [8, 72, 2], [10, 70, 2], [12, 69, 4]],
  [[0, 67, 2], [2, 69, 2], [4, 67, 2], [6, 65, 2], [8, 67, 8]],
  [[0, 65, 4], [4, 63, 2], [6, 65, 2], [8, 67, 4], [12, 63, 4]],
  [[0, 62, 12], [12, 63, 2], [14, 65, 2]],
];
const MELODY_KHORASAN_B = [
  [[0, 74, 2], [2, 74, 2], [4, 75, 2], [6, 77, 2], [8, 75, 4], [12, 74, 4]],
  [[0, 72, 2], [2, 74, 2], [4, 72, 2], [6, 70, 2], [8, 69, 8]],
  [[0, 69, 2], [2, 72, 2], [4, 74, 4], [8, 75, 2], [10, 77, 2], [12, 79, 4]],
  [[0, 77, 2], [2, 75, 2], [4, 77, 4], [8, 74, 8]],
  [[0, 72, 4], [4, 70, 2], [6, 69, 2], [8, 70, 2], [10, 69, 2], [12, 67, 4]],
  [[0, 65, 2], [2, 67, 2], [4, 69, 2], [6, 70, 2], [8, 69, 8]],
  [[0, 67, 4], [4, 65, 2], [6, 63, 2], [8, 65, 4], [12, 63, 4]],
  [[0, 62, 16]],
];
const OUD_KHORASAN = [[0, 0], [1, 0], [2, 0], [4, 3], [6, 5], [7, 3], [8, 7], [10, 5], [12, 3], [14, 1]];
// Darbuka & faction percussion rhythms: D = doum (low), T = tek (rim), k = ka (soft rim).
const MAQSUM = { 0: 'D', 2: 'T', 6: 'T', 8: 'D', 12: 'T', 14: 'k' };
const SAIDI = { 0: 'D', 2: 'T', 6: 'D', 8: 'D', 12: 'T', 14: 'k', 15: 'k' };
const AYOUB = { 0: 'D', 3: 'k', 4: 'D', 6: 'T', 8: 'D', 11: 'k', 12: 'D', 14: 'T' };
const PERSIAN_MARCH = { 0: 'D', 4: 'T', 6: 'k', 8: 'D', 10: 'D', 12: 'T', 15: 'k' };
const ROMAN_MARCH = { 0: 'D', 2: 'k', 4: 'T', 6: 'k', 8: 'D', 10: 'k', 12: 'T', 14: 'T' };
const NUBIAN_PERC = { 0: 'D', 3: 'T', 6: 'D', 8: 'k', 10: 'T', 12: 'D', 14: 'k' };
const CARTHAGE_PERC = { 0: 'D', 3: 'T', 6: 'D', 8: 'k', 10: 'T', 11: 'k', 12: 'D', 14: 'T' };
const KHORASAN_PERC = { 0: 'D', 3: 'k', 4: 'T', 6: 'D', 8: 'D', 10: 'T', 11: 'k', 12: 'D', 14: 'T', 15: 'k' };

const BAYATI = [62, 63.5, 65, 67, 69, 70, 72, 74];
const MENU_DRONE = ['D', 'D', 'D', 'D', 'F', 'F', 'G', 'D'];
const MENU_MELODY = [
  [[0, 62, 4], [4, 63.5, 4], [8, 65, 8]],
  [[0, 67, 6], [6, 65, 2], [8, 63.5, 4], [12, 65, 4]],
  [[0, 69, 8], [8, 70, 4], [12, 69, 4]],
  [[0, 67, 4], [4, 65, 4], [8, 63.5, 8]],
  [[0, 65, 4], [4, 67, 4], [8, 69, 4], [12, 72, 4]],
  [[0, 70, 6], [6, 69, 2], [8, 67, 8]],
  [[0, 65, 4], [4, 63.5, 4], [8, 65, 4], [12, 63.5, 4]],
  [[0, 62, 16]],
];
// The road between the acts: the ney over a caravan's walking oud, in Bayati like the title. The
// epilogue at Balkh slows it and brings back the title theme.
const ROAD_MELODY = [
  [[0, 69, 6], [6, 70, 2], [8, 69, 4], [12, 67, 4]],
  [[0, 65, 4], [4, 67, 2], [6, 65, 2], [8, 63.5, 8]],
  [[0, 62, 4], [4, 65, 4], [8, 67, 4], [12, 69, 4]],
  [[0, 70, 8], [8, 72, 4], [12, 70, 4]],
  [[0, 69, 6], [6, 67, 2], [8, 65, 4], [12, 67, 4]],
  [[0, 69, 4], [4, 67, 4], [8, 65, 4], [12, 63.5, 4]],
  [[0, 65, 8], [8, 63.5, 4], [12, 62, 4]],
  [[0, 62, 16]],
];
const QUIET_MODES = new Set(['menu', 'road', 'epilogue']);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.8, music: 0.55, sfx: 0.85, amb: 0.7, voice: 0.9 };
    this.muted = false;
    this.mono = false;
    this.biomeWet = 1;
    this.listener = { x: 0, w: 1280 };
    this.last = new Map();
    this.voices = 0;
    this.music = { mode: 'off', step: 0, bar: 0, next: 0, intensity: 0, target: 0, section: 0, timer: null, tempo: 104, stealth: false, siegeStage: 0 };
    this.ambienceKind = null;
    this.buffers = {};
    this.ambBuffers = {};
    this.faction = null; // the enemy side, so riders get the right mount's voice
    this.playerFaction = 'arab'; // the side you play (a skirmish as Persia rides horses)
    this.duckState = { paused: false, speech: false };
    this.crowdGain = null;
  }

  // Browsers only allow audio after a user gesture.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.build();
      this.loadSamples();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  build() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    this.master.connect(comp).connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.ambBus = ctx.createGain();
    this.voiceBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    this.musicBus.connect(this.master);
    this.ambBus.connect(this.master);
    this.voiceBus.connect(this.master);
    // One shared convolver cuts continuous audio-thread convolution CPU in half while keeping
    // independent SFX & Music send gains scaled by their own sliders and biome acoustics.
    const impulse = this.impulse(2.4, 2.5);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse;
    this.reverb.connect(this.master);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 1.05;
    this.reverbSend.connect(this.reverb);
    this.musicSend = ctx.createGain();
    this.musicSend.gain.value = 1.1;
    this.musicSend.connect(this.reverb);
    // Music layers.
    this.layers = {};
    for (const name of ['pad', 'pulse', 'taiko', 'perc', 'lead', 'harp', 'sting']) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.musicBus);
      const send = ctx.createGain();
      send.gain.value = name === 'taiko' || name === 'perc' ? 0.12 : 0.35;
      g.connect(send).connect(this.musicSend);
      this.layers[name] = g;
    }
    this.layers.sting.gain.value = 1;
    this.noiseBuf = this.makeNoise(2, 'white');
    this.brownBuf = this.makeNoise(3, 'brown');
    this.shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curve[i] = Math.tanh(x * 2.6);
    }
    this.shaper.curve = curve;
    // Continuous battle-crowd din & distant steel-clatter bed scaled by active melee count.
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0;
    this.crowdGain.connect(this.sfxBus);
    const din = ctx.createBufferSource();
    din.buffer = this.brownBuf;
    din.loop = true;
    const dinBp = ctx.createBiquadFilter();
    dinBp.type = 'bandpass';
    dinBp.frequency.value = 520;
    dinBp.Q.value = 0.7;
    const dinG = ctx.createGain();
    dinG.gain.value = 0.32;
    din.connect(dinBp).connect(dinG).connect(this.crowdGain);
    din.start(0);
    const steel = ctx.createBufferSource();
    steel.buffer = this.noiseBuf;
    steel.loop = true;
    const stBp = ctx.createBiquadFilter();
    stBp.type = 'bandpass';
    stBp.frequency.value = 3400;
    stBp.Q.value = 2.2;
    const stG = ctx.createGain();
    stG.gain.value = 0.08;
    steel.connect(stBp).connect(stG).connect(this.crowdGain);
    steel.start(0);
    this.setMono(this.mono);
    this.applyVolumes();
  }

  makeNoise(seconds, kind) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  }

  impulse(seconds, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
    }
    return buf;
  }

  setVolumes(v) {
    Object.assign(this.vol, v);
    this.applyVolumes();
  }

  setMuted(m) {
    this.muted = m;
    this.applyVolumes();
  }

  setMono(on) {
    this.mono = !!on;
    if (!this.ctx || !this.master) return;
    this.master.channelCountMode = this.mono ? 'explicit' : 'max';
    this.master.channelCount = this.mono ? 1 : 2;
  }

  setBattleContext({ mapId = null, stealth = false, siegeStage = 0, clashCount = 0 } = {}) {
    if (mapId) {
      const wet = BIOME_REVERB[mapId] ?? 1;
      if (wet !== this.biomeWet) {
        this.biomeWet = wet;
        this.applyVolumes(0.3);
      }
    }
    this.music.stealth = !!stealth;
    this.music.siegeStage = siegeStage ?? 0;
    if (this.music.mode === 'battle' && this.music.voice) {
      const boost = siegeStage >= 2 ? 14 : siegeStage === 1 ? 8 : 0;
      this.music.tempo = this.music.voice.tempo + boost;
    }
    if (this.ctx && this.crowdGain) {
      const lvl = clamp((clashCount - 3) / 26, 0, 1) * 0.42;
      this.crowdGain.gain.setTargetAtTime(lvl, this.ctx.currentTime, 0.45);
    }
  }

  applyVolumes(tc = 0.05) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const mDuck = this.duckState.speech ? 0.18 : this.duckState.paused ? 0.35 : 0.8;
    const sDuck = this.duckState.speech ? 0.55 : 1;
    const aDuck = this.duckState.speech ? 0.35 : 0.85;
    const sfxLevel = this.vol.sfx * sDuck;
    const musLevel = this.vol.music * mDuck;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master, t, tc);
    this.sfxBus.gain.setTargetAtTime(sfxLevel, t, tc);
    this.ambBus.gain.setTargetAtTime((this.vol.amb ?? 0.7) * aDuck, t, tc);
    this.musicBus.gain.setTargetAtTime(musLevel, t, tc);
    if (this.voiceBus) this.voiceBus.gain.setTargetAtTime(Math.min(1.5, (this.vol.voice ?? 0.9) * 1.35), t, tc);
    const wet = this.biomeWet ?? 1;
    if (this.reverbSend) this.reverbSend.gain.setTargetAtTime(sfxLevel * 1.05 * wet, t, tc);
    if (this.musicSend) this.musicSend.gain.setTargetAtTime(musLevel * 2.0 * wet, t, tc);
  }

  setSuspended(on) {
    if (!this.ctx) return;
    if (on && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    else if (!on && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  // ------------------------------------------------------------------ voice helpers

  get now() {
    return this.ctx.currentTime;
  }

  out(pan = 0, gain = 1, dest = this.sfxBus, wet = 0) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = gain;
    let node = g;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      node = p;
    }
    node.connect(dest);
    if (wet > 0) {
      const s = ctx.createGain();
      s.gain.value = wet;
      node.connect(s).connect(dest === this.musicBus ? this.musicSend : this.reverbSend);
    }
    return g;
  }

  env(param, t, peak, attack, dur, curve = 'exp') {
    param.setValueAtTime(MIN, t);
    param.linearRampToValueAtTime(peak, t + attack);
    if (curve === 'exp') param.exponentialRampToValueAtTime(MIN, t + dur);
    else param.linearRampToValueAtTime(0, t + dur);
  }

  osc({ type = 'sine', f, f2, glide, t, dur, gain = 0.3, attack = 0.004, dest, detune = 0, filter, curve }) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + (glide ?? dur));
    o.detune.value = detune;
    const g = ctx.createGain();
    this.env(g.gain, t, gain, attack, dur, curve);
    let node = o;
    if (filter) node = node.connect(this.filter(filter, t, dur));
    node.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
    this.track(o);
    return o;
  }

  filter({ type = 'lowpass', f, f2, q = 0.8, glide }, t, dur) {
    const fl = this.ctx.createBiquadFilter();
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + (glide ?? dur));
    return fl;
  }

  noise({ t, dur, gain = 0.3, attack = 0.002, dest, filter, brown = false, curve, rate = 1 }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = brown ? this.brownBuf : this.noiseBuf;
    src.playbackRate.value = rate;
    src.loop = true;
    const g = ctx.createGain();
    this.env(g.gain, t, gain, attack, dur, curve);
    let node = src;
    if (filter) {
      for (const f of Array.isArray(filter) ? filter : [filter]) node = node.connect(this.filter(f, t, dur));
    }
    node.connect(g).connect(dest);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
    this.track(src);
    return src;
  }

  track(node) {
    this.voices++;
    node.onended = () => {
      this.voices--;
    };
  }

  // ------------------------------------------------------------------ recordings

  loadSamples() {
    for (const [name, takes] of Object.entries(SAMPLES)) {
      for (let i = 1; i <= takes; i++) {
        this.fetchBuffer(`${name}_${i}.mp3`).then((buf) => {
          if (buf) (this.buffers[name] ??= []).push(buf);
        });
      }
    }
  }

  async fetchBuffer(file) {
    try {
      const res = await fetch(new URL(file, AUDIO_BASE));
      if (!res.ok) return null;
      return await this.ctx.decodeAudioData(await res.arrayBuffer());
    } catch {
      return null;
    }
  }

  // Play a random take of a recording, slightly re-pitched so repeats never sound identical.
  // Returns false if it has not loaded, so the caller can fall back to a synthesised sound.
  sample(name, pan, vol, { rate = 1, jitter = 0.07, wet = 0.08, delay = 0, offset = 0, dur } = {}) {
    const list = this.buffers[name];
    if (!list?.length || vol <= 0.01) return false;
    const s = this.ctx.createBufferSource();
    s.buffer = list[Math.floor(Math.random() * list.length)];
    s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
    s.connect(this.out(pan, vol, this.sfxBus, wet));
    this.track(s);
    s.start(this.now + delay, offset, dur);
    return true;
  }

  // Riders: check the unit's actual mount (Mobile Guard & Cataphracts ride horses; raiders & player Lancers camels).
  mountVoice(team, pan, vol, utype = null) {
    // Camels for the Arab side's riders (and the outlaws'); horses for everyone else's, and
    // always for Cataphracts, the Mobile Guard and Horse Archers.
    const side = team === 'player' ? (this.playerFaction ?? 'arab') : this.faction;
    const horse = utype === 'cataphract' || utype === 'guard' || utype === 'horsearcher';
    const camel = !horse && (utype === 'rider' || side === 'arab' || side === 'ember');
    if (camel) return this.gate('camel', 3) && this.sample('camel_grunt', pan, vol * 0.5, { rate: 1.05 });
    return this.gate('neigh', 3.5) && this.sample('horse_neigh', pan, vol * 0.45);
  }

  // Throttle repeated sounds so big battles stay readable.
  gate(key, gap) {
    const t = this.ctx.currentTime;
    const last = this.last.get(key) ?? -9;
    if (t - last < gap) return false;
    this.last.set(key, t);
    return true;
  }

  spatial(x) {
    const { x: cx, w } = this.listener;
    const d = x - cx;
    const pan = this.mono ? 0 : clamp(d / (w * 0.75), -0.85, 0.85);
    const vol = clamp(1.15 - Math.abs(d) / (w * 1.1), 0.12, 1);
    return { pan, vol };
  }

  // ------------------------------------------------------------------ sound effects

  whoosh(pan, vol, heavy = false) {
    const t = this.now;
    const d = this.out(pan, vol);
    const dur = heavy ? 0.36 : rand(0.15, 0.2);
    this.noise({ t, dur, gain: heavy ? 0.5 : 0.32, attack: dur * 0.45, dest: d, filter: { type: 'bandpass', f: heavy ? 250 : rand(500, 700), f2: heavy ? 900 : rand(2200, 2800), q: 1.4 }, curve: 'lin' });
  }

  clang(pan, vol, pitch = 1, delay = 0) {
    const t = this.now + delay;
    const d = this.out(pan, vol, this.sfxBus, 0.25);
    const f = rand(560, 720) * pitch;
    const partials = [[1, 0.22, 0.5], [2.76, 0.14, 0.32], [5.4, 0.08, 0.2], [8.93, 0.05, 0.12]];
    for (const [m, g, dur] of partials) this.osc({ type: 'sine', f: f * m * rand(0.99, 1.01), t, dur: dur * rand(0.8, 1.2), gain: g, dest: d });
    this.noise({ t, dur: 0.04, gain: 0.35, dest: d, filter: { type: 'highpass', f: 3000 } });
  }

  thwack(pan, vol, heavy) {
    const t = this.now;
    const d = this.out(pan, vol);
    this.noise({ t, dur: heavy ? 0.14 : 0.09, gain: 0.45, dest: d, filter: { type: 'bandpass', f: rand(2200, 2800), f2: 700, q: 1.1 } });
    this.osc({ type: 'sine', f: heavy ? 150 : 190, f2: 55, t, dur: heavy ? 0.2 : 0.12, gain: heavy ? 0.6 : 0.42, dest: d });
  }

  thud(pan, vol, big = 1) {
    const t = this.now;
    const d = this.out(pan, vol);
    this.osc({ type: 'sine', f: 120 / big, f2: 38, t, dur: 0.28 * big, gain: 0.7, dest: d });
    this.noise({ t, dur: 0.2 * big, gain: 0.4, dest: d, filter: { type: 'lowpass', f: 600, f2: 150 }, brown: true });
  }

  thunk(pan, vol) {
    const t = this.now;
    const d = this.out(pan, vol);
    this.osc({ type: 'triangle', f: 320, f2: 120, t, dur: 0.07, gain: 0.3, dest: d });
    this.noise({ t, dur: 0.025, gain: 0.25, dest: d, filter: { type: 'highpass', f: 2500 } });
  }

  zap(pan, vol) {
    const t = this.now;
    const d = this.out(pan, vol);
    this.osc({ type: 'square', f: 1500, f2: 260, t, dur: 0.09, gain: 0.09, dest: d, filter: { type: 'bandpass', f: 1800, q: 2 } });
  }

  bow(pan, vol, turret) {
    const t = this.now;
    const d = this.out(pan, vol);
    const f = turret ? 150 : rand(200, 240);
    this.osc({ type: 'triangle', f, f2: f * 0.78, t, dur: 0.2, gain: 0.32, dest: d });
    this.osc({ type: 'sine', f: f * 2.02, t, dur: 0.1, gain: 0.08, dest: d });
    this.noise({ t: t + 0.01, dur: 0.11, gain: 0.18, attack: 0.03, dest: d, filter: { type: 'bandpass', f: 2200, f2: 4200, q: 1.5 }, curve: 'lin' });
    if (turret) this.noise({ t, dur: 0.03, gain: 0.3, dest: d, filter: { type: 'bandpass', f: 1200, q: 3 } });
  }

  crackle(pan, vol, big = false) {
    const t = this.now;
    const d = this.out(pan, vol, this.sfxBus, 0.2);
    const n = big ? 12 : 7;
    for (let i = 0; i < n; i++) {
      this.noise({ t: t + i * rand(0.008, 0.02), dur: rand(0.015, 0.04), gain: rand(0.2, 0.5), dest: d, filter: { type: 'highpass', f: rand(1800, 4000) } });
    }
    this.osc({ type: 'sawtooth', f: 2200, f2: 180, t, dur: 0.14, gain: 0.12, dest: d, filter: { type: 'lowpass', f: 3000 } });
    this.osc({ type: 'sine', f: 80, f2: 40, t, dur: 0.25, gain: big ? 0.5 : 0.25, dest: d });
  }

  thunder(pan, vol) {
    const t = this.now;
    const d = this.out(pan * 0.5, vol, this.sfxBus, 0.5);
    this.noise({ t, dur: 0.1, gain: 0.7, dest: d, filter: { type: 'highpass', f: 1500 } });
    this.noise({ t: t + 0.02, dur: 1.8, gain: 0.9, attack: 0.03, dest: d, filter: { type: 'lowpass', f: 1400, f2: 120, glide: 1.6 }, brown: true });
    this.osc({ type: 'sine', f: 75, f2: 28, t, dur: 0.9, gain: 0.8, dest: d });
  }

  rumble(pan, vol, dur = 2.4) {
    const t = this.now;
    const d = this.out(pan, vol, this.sfxBus, 0.3);
    this.noise({ t, dur, gain: 0.55, attack: dur * 0.3, dest: d, filter: { type: 'lowpass', f: 220 }, brown: true, curve: 'lin' });
  }

  boom(pan, vol, heavy) {
    const t = this.now;
    const d = this.out(pan, vol, this.sfxBus, 0.25);
    this.osc({ type: 'sine', f: heavy ? 85 : 100, f2: 30, t, dur: heavy ? 0.7 : 0.5, gain: 0.95, dest: d });
    this.noise({ t, dur: heavy ? 0.8 : 0.6, gain: 0.7, dest: d, filter: { type: 'lowpass', f: 900, f2: 90 }, brown: true });
    for (let i = 0; i < 5; i++) {
      this.noise({ t: t + 0.05 + i * rand(0.03, 0.08), dur: 0.03, gain: rand(0.08, 0.18), dest: d, filter: { type: 'bandpass', f: rand(1500, 3500), q: 2 } });
    }
  }

  stone(pan, vol, big) {
    const t = this.now;
    const d = this.out(pan, vol, this.sfxBus, 0.15);
    this.noise({ t, dur: big ? 0.3 : 0.13, gain: 0.5, dest: d, filter: { type: 'lowpass', f: 1100, f2: 300 } });
    this.osc({ type: 'sine', f: 150, f2: 65, t, dur: big ? 0.3 : 0.14, gain: 0.45, dest: d });
    for (let i = 0; i < (big ? 6 : 3); i++) {
      this.noise({ t: t + 0.04 + i * rand(0.03, 0.07), dur: 0.02, gain: rand(0.06, 0.14), dest: d, filter: { type: 'bandpass', f: rand(2000, 4000), q: 3 } });
    }
  }

  collapse(pan) {
    const t = this.now;
    const d = this.out(pan * 0.5, 1, this.sfxBus, 0.5);
    this.noise({ t, dur: 3.4, gain: 0.9, attack: 0.05, dest: d, filter: { type: 'lowpass', f: 700, f2: 90, glide: 3 }, brown: true });
    for (let i = 0; i < 6; i++) {
      const tt = t + i * rand(0.2, 0.45);
      this.osc({ type: 'sine', f: rand(70, 100), f2: 28, t: tt, dur: 0.6, gain: 0.6, dest: d });
      this.noise({ t: tt, dur: 0.4, gain: 0.4, dest: d, filter: { type: 'bandpass', f: rand(400, 900), q: 1 } });
    }
  }

  coins(pan, vol) {
    const t = this.now;
    const d = this.out(pan, vol * 0.8, this.sfxBus, 0.2);
    const base = rand(1700, 1900);
    [0, 0.06, 0.11].forEach((dt, i) => {
      const f = base * [1, 1.26, 1.5][i];
      this.osc({ type: 'sine', f, t: t + dt, dur: 0.22, gain: 0.12, dest: d });
      this.osc({ type: 'sine', f: f * 2.4, t: t + dt, dur: 0.08, gain: 0.04, dest: d });
    });
  }

  clink(pan, vol, rich) {
    const t = this.now;
    const d = this.out(pan, vol * 0.5);
    const f = rand(2300, 2900);
    this.osc({ type: 'sine', f, t, dur: 0.09, gain: 0.12, dest: d });
    this.osc({ type: 'sine', f: f * 1.48, t, dur: 0.05, gain: 0.06, dest: d });
    this.noise({ t, dur: 0.03, gain: 0.08, dest: d, filter: { type: 'bandpass', f: 1500, q: 1 } });
    if (rich) this.osc({ type: 'sine', f: f * 1.5, t: t + 0.04, dur: 0.2, gain: 0.04, dest: d });
  }

  hooves(pan, vol, n = 4, delay = 0) {
    if (this.sample('horse_gallop', pan, vol * 0.65, { delay, dur: Math.min(1.4, n * 0.22), wet: 0.1 })) return;
    const t = this.now + delay;
    const d = this.out(pan, vol);
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.085 + (i % 2) * 0.02;
      this.osc({ type: 'sine', f: rand(150, 190), f2: 60, t: tt, dur: 0.07, gain: 0.35, dest: d });
      this.noise({ t: tt, dur: 0.04, gain: 0.15, dest: d, filter: { type: 'lowpass', f: 1200 } });
    }
  }

  creak(pan, vol, delay = 0) {
    const t = this.now + delay;
    const d = this.out(pan, vol);
    this.osc({ type: 'sawtooth', f: 70, f2: 110, t, dur: 0.25, gain: 0.12, dest: d, filter: { type: 'bandpass', f: 500, q: 4 } });
    this.osc({ type: 'sine', f: 110, f2: 45, t: t + 0.2, dur: 0.2, gain: 0.5, dest: d });
    this.noise({ t: t + 0.2, dur: 0.3, gain: 0.25, attack: 0.08, dest: d, filter: { type: 'bandpass', f: 400, f2: 1400, q: 1 }, curve: 'lin' });
  }

  // War elephant trumpet: a rising brassy blare through a nasal formant.
  trumpet(pan, vol, scared = false) {
    const t = this.now;
    const d = this.out(pan, vol * 0.55, this.sfxBus, 0.35);
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(MIN, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.08);
    g.gain.setValueAtTime(0.45, t + (scared ? 0.5 : 0.75));
    g.gain.linearRampToValueAtTime(MIN, t + (scared ? 0.8 : 1.1));
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 1.2;
    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.frequency.value = 2300;
    bp2.Q.value = 2;
    const mix = ctx.createGain();
    bp.connect(mix);
    bp2.connect(mix);
    mix.connect(g).connect(d);
    const vib = ctx.createOscillator();
    vib.frequency.value = 9;
    const vg = ctx.createGain();
    vg.gain.value = 40;
    vib.connect(vg);
    for (const [type, det] of [['sawtooth', 0], ['square', 12]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(scared ? 520 : 360, t);
      o.frequency.exponentialRampToValueAtTime(scared ? 760 : 620, t + 0.25);
      o.frequency.exponentialRampToValueAtTime(scared ? 600 : 540, t + 1);
      o.detune.value = det;
      vg.connect(o.detune);
      o.connect(bp);
      o.connect(bp2);
      o.start(t);
      o.stop(t + 1.2);
    }
    vib.start(t);
    vib.stop(t + 1.2);
    this.noise({ t, dur: 0.9, gain: 0.08, attack: 0.05, dest: d, filter: { type: 'bandpass', f: 1600, q: 1 } });
  }

  // A clay pot smashing and naphtha catching with a roar of flame.
  firePot(pan, vol, big = false) {
    const t = this.now;
    const d = this.out(pan, vol * (big ? 0.9 : 0.6), this.sfxBus, 0.25);
    this.noise({ t, dur: 0.06, gain: 0.5, dest: d, filter: { type: 'bandpass', f: 2400, q: 1.4 } });
    this.osc({ type: 'triangle', f: 900, f2: 300, t, dur: 0.05, gain: 0.2, dest: d });
    this.noise({ t: t + 0.03, dur: big ? 1.1 : 0.6, gain: big ? 0.5 : 0.32, attack: 0.05, dest: d, filter: { type: 'lowpass', f: 900, f2: 2600 }, brown: true });
    this.noise({ t: t + 0.05, dur: big ? 0.9 : 0.5, gain: 0.12, attack: 0.1, dest: d, filter: { type: 'highpass', f: 3000 } });
    if (big) this.osc({ type: 'sine', f: 90, f2: 45, t, dur: 0.5, gain: 0.45, dest: d });
  }

  roar(pan, vol, delay = 0) {
    const ctx = this.ctx;
    const t = this.now + delay;
    const d = this.out(pan, vol, this.sfxBus, 0.35);
    const sh = ctx.createWaveShaper();
    sh.curve = this.shaper.curve;
    const lp = this.filter({ type: 'lowpass', f: 300, f2: 900, glide: 0.4 }, t, 1.2);
    sh.connect(lp).connect(d);
    for (const f of [62, 93, 124]) this.osc({ type: 'sawtooth', f, f2: f * 0.8, t, dur: 1.1, gain: 0.2, attack: 0.12, dest: sh });
    this.noise({ t, dur: 1, gain: 0.25, attack: 0.15, dest: d, filter: { type: 'bandpass', f: 600, q: 0.8 } });
  }

  // Church bells over the city, for Jerusalem's surrender.
  bells() {
    const d = this.out(0.3, 0.5, this.sfxBus, 0.7);
    [0, 0.9, 1.8, 2.4, 3.3].forEach((dt, i) => {
      const t = this.now + dt;
      const f = [392, 330, 294, 392, 262][i];
      for (const [k, g] of [[1, 0.3], [2.4, 0.12], [3.0, 0.08], [4.2, 0.05]]) this.osc({ type: 'sine', f: f * k, t, dur: 3.2, gain: g, attack: 0.005, dest: d });
    });
  }

  horn(notes, gain = 0.3, pan = 0, wet = 0.4, delay = 0) {
    const t = this.now + delay;
    const d = this.out(pan, gain, this.sfxBus, wet);
    let tt = t;
    for (const [n, dur] of notes) {
      this.brass(midi(n), tt, dur, 0.5, d);
      tt += dur;
    }
  }

  parryRing(pan, vol) {
    const t = this.now;
    const d = this.out(pan, vol * 0.9, this.sfxBus, 0.35);
    this.sample('sword_clash', pan, vol * 0.85, { rate: 1.25 });
    for (const [f, g, dur] of [[1480, 0.28, 0.42], [2760, 0.16, 0.28], [4120, 0.08, 0.18]]) {
      this.osc({ type: 'sine', f, f2: f * 0.985, t, dur, gain: g, dest: d });
    }
  }

  blip(up = true) {
    const t = this.now;
    const d = this.out(0, 0.5);
    this.osc({ type: 'triangle', f: up ? 600 : 900, f2: up ? 900 : 500, t, dur: 0.09, gain: 0.18, dest: d });
  }

  ui(kind) {
    if (!this.ctx) return;
    const t = this.now;
    const d = this.out(0, 0.6);
    if (kind === 'click') {
      if (this.sample('oud_pluck', 0, 0.22, { rate: 2, jitter: 0, dur: 0.6 })) return;
      this.osc({ type: 'triangle', f: 900, f2: 700, t, dur: 0.05, gain: 0.15, dest: d });
      this.noise({ t, dur: 0.02, gain: 0.08, dest: d, filter: { type: 'highpass', f: 3000 } });
    } else if (kind === 'hover') {
      this.osc({ type: 'sine', f: 1400, t, dur: 0.03, gain: 0.035, dest: d });
    } else if (kind === 'error') {
      this.osc({ type: 'square', f: 140, t, dur: 0.14, gain: 0.08, dest: d, filter: { type: 'lowpass', f: 900 } });
      this.osc({ type: 'square', f: 105, t: t + 0.07, dur: 0.14, gain: 0.08, dest: d, filter: { type: 'lowpass', f: 900 } });
    } else if (kind === 'buy') {
      if (this.sample('coins', 0, 0.28, { rate: 1.1, dur: 0.45 })) return;
      this.osc({ type: 'sine', f: 520, f2: 380, t, dur: 0.08, gain: 0.25, dest: d });
      this.noise({ t, dur: 0.03, gain: 0.12, dest: d, filter: { type: 'bandpass', f: 1800, q: 2 } });
    } else if (kind === 'ready') {
      if (this.sample('oud_pluck', 0, 0.3, { rate: 1.5, jitter: 0.02, dur: 0.9 })) return;
      this.osc({ type: 'sine', f: 330, f2: 300, t, dur: 0.12, gain: 0.18, dest: d });
      this.osc({ type: 'triangle', f: 660, t: t + 0.05, dur: 0.12, gain: 0.07, dest: d });
    } else if (kind === 'chime') {
      [74, 78, 81, 86].forEach((n, i) => this.harpNote(midi(n), t + i * 0.08, 0.5, this.out(0, 0.5, this.sfxBus, 0.4)));
    } else if (kind === 'star') {
      this.harpNote(midi(86), t, 0.4, this.out(0, 0.6, this.sfxBus, 0.5));
      this.harpNote(midi(93), t + 0.05, 0.3, this.out(0, 0.6, this.sfxBus, 0.5));
    }
  }

  // ------------------------------------------------------------------ game events

  handleEvents(events, listener, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.listener = listener;
    const quiet = opts.attract ? 0.45 : 1;
    // In very large battles drop the small stuff before the mix turns to mush.
    const busy = this.voices > 110;
    const minor = new Set(['swing', 'hit', 'shoot', 'arrowStick', 'arrowStickFort', 'dig', 'death', 'arrowHit']);
    for (const e of events) {
      const { pan, vol: v0 } = this.spatial(e.x ?? listener.x);
      // Busy: keep the small sounds near the camera (and the soldier you command) and drop the
      // distant ones, instead of dropping at random; alerts and big moments are never minor.
      if (busy && minor.has(e.type) && v0 < 0.75 && e.id !== opts.controlled) continue;
      const vol = v0 * quiet;
      switch (e.type) {
        case 'swing':
          if (e.kind === 'dig') break;
          if (e.utype === 'brute' || e.utype === 'warlord') {
            if (this.gate('swingH', 0.1)) this.sample('swing_whoosh', pan, vol * 0.55, { rate: 0.7 }) || this.whoosh(pan, vol, true);
          } else if (e.utype === 'shield') {
            if (this.gate('spear', 0.07)) this.sample('spear_thrust', pan, vol * 0.42, { rate: 1.05 }) || this.whoosh(pan, vol * 0.55);
          } else if (e.utype === 'blade' || e.utype === 'mubariz' || e.utype === 'lancer' || e.utype === 'cataphract') {
            if (this.gate('swing', 0.06)) this.sample('swing_whoosh', pan, vol * 0.32, { rate: 1.1 }) || this.whoosh(pan, vol * 0.55);
          }
          break;
        case 'hit':
          if (e.flank && !e.blocked && this.gate('flank', 0.08)) {
            this.osc({ type: 'triangle', f: 680, f2: 340, t: this.now, dur: 0.08, gain: 0.16, dest: this.out(pan, vol * 0.65) });
          }
          if (e.blocked) {
            if (this.gate('clang', 0.06)) {
              this.sample('shield_block', pan, vol * 0.75) || this.clang(pan, vol * 0.8, e.dtype === 'pierce' ? 1.5 : 1);
              if (Math.random() < 0.3) this.sample('sword_clash', pan, vol * 0.3, { rate: 1.1 });
            }
          } else if (e.dtype === 'crush') {
            if (this.gate('crush', 0.05)) {
              this.thud(pan, vol * 0.6);
              this.sample('body_fall', pan, vol * 0.35, { rate: 1.2, dur: 0.35 });
            }
          } else if (e.dtype === 'pierce') {
            if (this.gate('pierce', 0.05)) this.sample('arrow_impact_body', pan, vol * 0.5) || this.thunk(pan, vol * 0.7);
          } else if (e.dtype === 'magic') {
            this.gate('zap', 0.05) && this.zap(pan, vol);
          } else if (Math.random() < 0.35 && this.gate('clang', 0.1)) {
            this.sample('sword_clash', pan, vol * 0.5) || this.clang(pan, vol * 0.45);
          } else if (this.gate('hit', 0.045)) {
            this.sample('sword_hit_flesh', pan, vol * (e.heavy ? 0.7 : 0.5), { rate: e.heavy ? 0.85 : 1 }) || this.thwack(pan, vol * 0.7, e.heavy);
          }
          break;
        case 'death':
          if (e.utype === 'catapult' || e.utype === 'ballista') this.gate('wood', 0.1) && this.stone(pan, vol, true);
          else if (e.utype === 'brute' || e.utype === 'warlord') {
            this.thud(pan, vol, 1.8);
            this.sample('body_fall', pan, vol * 0.8, { rate: 0.75 });
          } else if (this.gate('death', 0.07)) {
            const rider = e.utype === 'lancer' || e.utype === 'cataphract' || e.utype === 'horsearcher' || e.utype === 'guard' || e.utype === 'rider';
            this.sample('body_fall', pan, vol * (rider ? 0.7 : 0.45), { rate: rider ? 0.85 : 1 }) || this.thud(pan, vol * (rider ? 0.8 : 0.45), rider ? 1.4 : 1);
            if (Math.random() < 0.4 && this.gate('grunt', 0.35)) this.sample('death_grunt', pan, vol * 0.32, { rate: 0.95 });
            if (rider && Math.random() < 0.5) this.mountVoice(e.team, pan, vol, e.utype);
          }
          break;
        case 'shoot':
          if (e.kind === 'bolt' || e.kind === 'skewerBolt') {
            if (this.gate('boltShot', 0.08)) {
              this.sample('catapult_launch', pan, vol * 0.6, { rate: e.kind === 'skewerBolt' ? 1.25 : 1.45 }) || this.bow(pan, vol * 0.9, true);
              this.osc({ type: 'triangle', f: 210, f2: 88, t: this.now, dur: 0.16, gain: 0.24, dest: this.out(pan, vol * 0.85) });
            }
          } else if (this.gate(`bow${e.kind}`, e.kind === 'turret' ? 0.08 : 0.05)) {
            const rate = e.kind === 'turret' ? 0.85 : e.kind === 'apArrow' ? 1.22 : 1;
            this.sample('bow_release', pan, vol * (e.kind === 'apArrow' ? 0.72 : 0.5), { rate }) || this.bow(pan, vol * 0.65, e.kind === 'turret');
            if (e.kind === 'apArrow') this.sample('arrow_flyby', pan * 0.5, vol * 0.45, { rate: 1.15 });
            else if (Math.random() < 0.18 && this.gate('flyby', 0.5)) this.sample('arrow_flyby', pan * 0.5, vol * 0.22, { delay: 0.15 });
          }
          break;
        case 'boltHit':
          if (this.gate('boltHit', 0.05)) {
            this.sample('arrow_impact_wood', pan, vol * 0.65, { rate: 0.75 }) || this.thunk(pan, vol * 0.85);
            this.clang(pan, vol * 0.4, 1.35);
          }
          break;
        case 'arrowHit':
          if (e.blocked && this.gate('ping', 0.05)) this.sample('shield_block', pan, vol * 0.3, { rate: 1.3 }) || this.clang(pan, vol * 0.35, 1.8);
          else if (!e.blocked && this.gate('arrowBody', 0.09)) this.sample('arrow_impact_body', pan, vol * 0.28, { rate: 1.15 });
          break;
        case 'arrowStick':
          if (this.gate('stick', 0.07)) this.sample('arrow_impact_wood', pan, vol * 0.22, { rate: 1.2 }) || this.thunk(pan, vol * 0.25);
          break;
        case 'arrowStickFort':
          if (this.gate('stickF', 0.08)) this.sample('arrow_impact_wood', pan, vol * 0.3) || this.thunk(pan, vol * 0.3);
          break;
        case 'lightning':
          if (e.fire) {
            if (this.gate('fire', 0.06)) {
              this.firePot(pan, vol * 0.6, e.pts.length > 3);
              if (this.gate('fireRec', 0.2)) this.sample('fire_whoosh', pan, vol * 0.45, { rate: 1.15, dur: 0.9 });
            }
          } else if (this.gate('bolt', 0.05)) this.crackle(pan, vol * 0.75, e.pts.length > 3);
          break;
        case 'strike':
          if (e.fire) {
            if (this.gate('firestrike', 0.1)) {
              this.firePot(pan, vol * 0.7, true);
              this.sample('fire_whoosh', pan, vol * 0.75);
            }
          } else if (this.gate('thunder', 0.12)) this.thunder(pan, vol);
          break;
        case 'tempest':
          if (!e.fire) this.rumble(pan, vol * 0.7, 2.6);
          else this.sample('fire_whoosh', pan, vol * 0.8, { rate: 0.8 }) || this.whoosh(pan, vol * 0.7, true);
          break;
        case 'launch':
          if (this.gate('launch', 0.1)) this.sample('catapult_launch', pan, vol * 0.7) || this.creak(pan, vol * 0.8);
          break;
        case 'boulderImpact':
          if (this.gate('boom', 0.06)) {
            this.boom(pan, vol * 0.6, e.heavy);
            this.sample('stone_impact', pan, vol * 0.8, { rate: e.heavy ? 0.75 : 0.9 });
          }
          break;
        case 'fortHit':
          if (e.dtype === 'crush') {
            if (this.gate(`fort${e.team}`, 0.05)) this.sample('stone_impact', pan, vol * 0.75, { rate: 0.8 }) || this.stone(pan, vol * 0.7, true);
          } else if (e.dtype !== 'pierce' && this.gate(`fortm${e.team}`, 0.3)) {
            this.sample('gate_impact', pan, vol * 0.4, { rate: 1.1, dur: 0.7 }) || this.stone(pan, vol * 0.7, false);
          }
          if ((e.stage ?? 0) >= 2 && this.gate(`burn${e.team}`, 5.5)) this.sample('fire_crackle', pan, vol * 0.3, { jitter: 0.02 });
          break;
        case 'fortStage':
          // Masonry breaking away: a crack, a heavy stone and a low rumble.
          this.sample('wall_collapse', pan, vol * (0.35 + e.stage * 0.08), { rate: 1.1, dur: 1.6 }) || this.stone(pan, vol, true);
          this.rumble(pan, vol * (0.4 + e.stage * 0.12), 1.4);
          break;
        case 'fortDestroyed':
          this.collapse(pan);
          this.sample('wall_collapse', pan, 1, { rate: 0.85, jitter: 0, wet: 0.25 });
          if (e.team === 'enemy' && !opts.attract) this.sample('crowd_cheer', 0, 0.45, { delay: 1.1, jitter: 0, wet: 0.3 });
          break;
        case 'deposit':
          if (e.team === 'player' && !opts.attract && this.gate('coin', 0.08)) this.sample('coins', pan, vol * 0.4, { dur: 0.6 }) || this.coins(pan, vol);
          break;
        case 'spoils':
          if (e.team === 'player' && !opts.attract && this.gate('spoils', 0.12)) this.sample('coins', pan, vol * 0.3, { rate: 1.15, dur: 0.5 }) || this.coins(pan, vol * 0.6);
          break;
        case 'dig':
          if (vol > 0.5 && this.gate('dig', 0.09)) this.sample('pickaxe_rock', pan, vol * 0.4, { rate: e.rich ? 1.1 : 1 }) || this.clink(pan, vol * 0.7, e.rich);
          break;
        case 'smash':
          this.boom(pan, vol * 0.8, e.utype === 'warlord');
          if ((e.utype === 'elephant' || e.utype === 'bahman') && this.gate('trumpet', 2.5)) this.sample('elephant_trumpet', pan, vol * 0.7) || this.trumpet(pan, vol);
          break;
        case 'spawn':
          if ((e.utype === 'elephant' || e.utype === 'bahman') && e.team === 'enemy' && this.gate('trumpet', 2.5)) this.sample('elephant_trumpet', pan, vol * 0.6) || this.trumpet(pan, vol * 0.8);
          break;
        case 'panic':
          if (this.gate('trumpet', 0.6)) this.sample('elephant_trumpet', pan, vol * 0.8, { rate: 1.2 }) || this.trumpet(pan, vol, true);
          break;
        case 'heroes':
          // Thematic entrance leitmotif + war horn, kettle drums and hooves.
          this.playLeitmotif(e.hero ?? 'khalid', -0.4);
          this.sample('war_horn', -0.4, 0.6, { jitter: 0, wet: 0.4 });
          for (let i = 0; i < 6; i++) this.naqqara(this.now + 0.12 + i * 0.16, 0.6 + i * 0.06, this.out(-0.3, 0.8, this.sfxBus, 0.2), i % 2 === 1);
          for (let i = 0; i < 3; i++) this.sample('war_drum', -0.3, 0.6, { delay: 0.1 + i * 0.32, wet: 0.2 });
          for (let i = 0; i < 3; i++) this.hooves(-0.5, 0.8, 6, i * 0.35);
          this.sample('horse_neigh', -0.5, 0.55, { delay: 0.7 });
          break;
        case 'withdraw':
          this.horn([[57, 0.4], [55, 0.4], [50, 1.2]], 0.4, pan, 0.6);
          break;
        case 'stance':
          // War drums far off: the enemy's army sets out.
          if (e.stance === 'attack' && e.army >= 4 && e.team !== (this.localTeam ?? 'player') && this.gate('march', 40)) {
            for (let i = 0; i < 4; i++) this.sample('war_drum', pan, 0.32, { delay: i * 0.42, wet: 0.5, rate: 0.85 });
          }
          break;
        case 'sortie':
          // The gate thrown open, and a short call to go.
          if (e.count >= 3 && this.gate('sortie', 4)) {
            this.sample('gate_impact', pan, vol * 0.5, { rate: 0.8 }) || this.stone(pan, vol * 0.5);
            this.horn([[62, 0.18], [67, 0.18], [69, 0.7]], 0.3, pan, 0.45, 0.1);
          }
          break;
        case 'ramArrive':
          this.sample('gate_impact', pan, vol * 0.8, { rate: 0.85 }) || this.stone(pan, vol, true);
          break;
        case 'freed':
        case 'wagonsRoll':
          this.horn([[62, 0.25], [66, 0.25], [69, 0.9]], 0.4, pan, 0.5);
          break;
        case 'arrive':
          if (this.gate('arrive', 0.5)) this.ui('ready');
          break;
        // The later campaign battles.
        case 'trapReady':
          this.horn([[62, 0.2], [69, 0.2], [74, 0.7]], 0.32, 0, 0.5);
          break;
        case 'trapSprung':
          // Horns answer each other from both flanks, then the hooves.
          this.sample('war_horn', -0.7, 0.7, { jitter: 0, wet: 0.5 }) || this.horn([[50, 0.3], [57, 1.2]], 0.5, -0.7, 0.6);
          this.sample('war_horn', 0.7, 0.7, { delay: 0.38, jitter: 0, wet: 0.5, rate: 1.06 }) || this.horn([[52, 0.3], [59, 1.2]], 0.5, 0.7, 0.6, 0.38);
          for (let i = 0; i < 6; i++) this.sample('war_drum', 0, 0.7, { delay: 0.6 + i * 0.22, wet: 0.25 });
          for (let i = 0; i < 4; i++) this.hooves(i % 2 ? 0.6 : -0.6, 0.9, 6, 0.5 + i * 0.32);
          break;
        case 'chainBroken':
          for (let i = 0; i < 3; i++) this.clang(pan, vol * 0.9, 1.6 + i * 0.25, i * 0.07);
          this.roar(pan, vol * 0.5);
          break;
        case 'chainTired':
          if (this.gate('chainTired', 2)) this.horn([[57, 0.2], [62, 0.5]], 0.25, pan, 0.4);
          break;
        case 'beaconLit':
          this.firePot(pan, vol, true);
          this.horn([[62, 0.18], [69, 0.6]], 0.25, pan, 0.5);
          break;
        case 'beaconThreat':
          if (this.gate('beaconThreat', 2)) {
            this.sample('war_drum', pan, 0.5, { wet: 0.2 });
            this.sample('war_drum', pan, 0.5, { delay: 0.16, wet: 0.2 });
          }
          break;
        case 'beaconDoused':
          this.noise({ t: this.now, dur: 0.9, gain: 0.2 * vol, attack: 0.02, dest: this.out(pan, 1), filter: { type: 'highpass', f: 2500 } });
          if (this.gate('doused', 1)) this.ui('error');
          break;
        case 'revealed':
          this.roar(pan, vol * 0.8);
          break;
        case 'floodWarn':
          this.creak(pan, vol);
          this.creak(pan, vol * 0.8, 0.5);
          break;
        case 'flood':
          this.rumble(0, 0.8, 3);
          this.noise({ t: this.now, dur: 2.6, gain: 0.35, attack: 0.3, dest: this.out(0, 1, this.sfxBus, 0.3), filter: { type: 'lowpass', f: 1400 }, brown: true });
          break;
        case 'wellTaken':
          this.ui('ready');
          this.horn([[64, 0.2], [69, 0.2], [73, 0.7]], 0.3, pan, 0.5);
          break;
        case 'thirstWarn':
        case 'thirst':
          this.noise({ t: this.now, dur: 1.4, gain: e.type === 'thirst' ? 0.22 : 0.14, attack: 0.3, dest: this.out(0, 1), filter: { type: 'bandpass', f: 750, q: 0.7 } });
          if (e.type === 'thirst') this.horn([[53, 0.3], [50, 0.7]], 0.25, 0, 0.5);
          break;
        case 'watered':
          this.ui('ready');
          break;
        case 'postTaken':
          this.ui('ready');
          this.horn([[62, 0.16], [69, 0.5]], 0.26, pan, 0.45);
          break;
        case 'postLost':
          this.horn([[55, 0.22], [50, 0.6]], 0.3, pan, 0.5);
          break;
        case 'handover':
          this.horn([[57, 0.4], [55, 0.35], [53, 0.9]], 0.35, pan, 0.6);
          break;
        case 'mineDepleted':
          this.clink(pan, vol * 0.45, false);
          break;
        case 'bossDown':
          this.horn([[62, 0.2], [66, 0.2], [74, 0.9]], 0.45, pan, 0.55);
          this.sample('war_drum', pan, 0.7, { wet: 0.25 });
          break;
        case 'parry':
          this.parryRing(pan, vol);
          break;
        case 'parryStance':
          this.sample('shield_block', pan, vol * 0.35, { rate: 1.4 }) || this.clang(pan, vol * 0.3, 1.5);
          break;
        case 'dodge':
          this.sample('swing_whoosh', pan, vol * 0.45, { rate: 1.45 }) || this.whoosh(pan, vol * 0.5);
          break;
        case 'heavyStrike':
          this.sample('sword_clash', pan, vol * 0.75, { rate: 0.8 }) || this.clang(pan, vol * 0.7, 0.75);
          this.thud(pan, vol * 0.65, 1.2);
          break;
        case 'elephantPanic':
          this.trumpet(pan, vol * 1.15, true);
          break;
        case 'trample':
          if (this.gate('trample', 0.12)) this.thud(pan, vol * 0.75, 1.4);
          break;
        case 'waystation':
          if (e.owner === 'player') this.ui('chime');
          else if (e.owner === 'enemy') this.horn([[50, 0.28], [45, 0.6]], 0.32, pan, 0.45);
          break;
        case 'cavalryRaid':
          this.horn([[57, 0.14], [62, 0.22], [69, 0.38]], 0.36, pan, 0.4);
          this.hooves(pan, vol * 0.75, 5, 0.08);
          break;
        case 'formation':
          this.sample('shield_block', pan, vol * 0.3, { rate: e.mode === 'tight' ? 0.9 : 1.15 }) || this.blip(e.mode === 'tight');
          break;
        case 'commanderPower':
          if (e.power === 'waves' || e.power === 'elephantDrive') this.horn([[62, 0.16], [69, 0.35]], 0.38, pan, 0.45);
          else if (e.power === 'testudo') this.sample('shield_block', pan, vol * 0.7, { rate: 0.85 }) || this.clang(pan, vol * 0.6, 0.8);
          else if (e.power === 'volleyOrder') this.sample('bow_release', pan, vol * 0.7, { rate: 1.05 });
          else if (e.power === 'breakthrough' || e.power === 'veiledDash') this.sample('swing_whoosh', pan, vol * 0.75, { rate: 0.9 }) || this.whoosh(pan, vol * 0.7, true);
          else this.horn([[57, 0.18], [62, 0.32]], 0.3, pan, 0.4);
          break;
        case 'moraleBreak':
          if (this.gate('morale', 2.5)) this.horn([[52, 0.3], [48, 0.5]], 0.25, pan, 0.45);
          break;
        case 'resolveOrder':
          if (e.id === 'rally') {
            this.sample('war_horn', pan, 0.68, { jitter: 0, wet: 0.45 }) || this.horn([[62, 0.18], [66, 0.18], [69, 0.65]], 0.45, pan, 0.55);
            for (let i = 0; i < 3; i++) this.sample('war_drum', pan, 0.6, { delay: i * 0.16, wet: 0.2 });
          } else if (e.id === 'barrage') {
            this.horn([[69, 0.16], [74, 0.45]], 0.4, pan, 0.5);
            this.sample('bow_release', pan, 0.7, { rate: 0.95 });
            this.sample('arrow_flyby', pan, 0.55, { delay: 0.12 });
          } else {
            this.armyRoar(true);
          }
          break;
        case 'bannerWave':
          this.horn([[62, 0.16], [69, 0.45]], 0.32, pan, 0.45);
          this.sample('war_drum', pan, vol * 0.55, { wet: 0.2 });
          break;
        case 'stakes':
          this.sample('arrow_impact_wood', pan, vol * 0.65, { rate: 0.72 }) || this.thud(pan, vol * 0.7, 0.9);
          break;
        case 'repair':
          if (this.gate('repair', 0.35)) this.sample('pickaxe_rock', pan, vol * 0.25, { rate: 1.3 }) || this.clink(pan, vol * 0.3, false);
          break;
        case 'parthian':
          this.hooves(pan, vol * 0.65, 3);
          this.sample('bow_release', pan, vol * 0.55, { rate: 1.15 });
          break;
        case 'trenchHit':
          if (this.gate('trenchHit', 0.12)) this.sample('gate_impact', pan, vol * 0.45, { rate: 1.05 }) || this.stone(pan, vol * 0.5, false);
          break;
        case 'trenchBreached':
          this.sample('wall_collapse', pan, vol * 0.7, { rate: 1.25, dur: 1.2 }) || this.boom(pan, vol * 0.75, true);
          this.horn([[62, 0.16], [69, 0.45]], 0.34, pan, 0.45);
          break;
        case 'battlePhase':
          this.sample('war_horn', 0, 0.62, { jitter: 0, wet: 0.45 }) || this.horn([[57, 0.25], [62, 0.25], [69, 0.85]], 0.42, 0, 0.55);
          for (let i = 0; i < 3; i++) this.sample('war_drum', 0, 0.55, { delay: 0.15 + i * 0.24, wet: 0.22 });
          break;
        case 'coastWarn':
          this.horn([[50, 0.35], [48, 0.85]], 0.34, pan, 0.6);
          break;
        case 'coastVolley':
          this.boom(pan, vol * 0.7, true);
          this.firePot(pan, vol * 0.8, true);
          this.sample('fire_whoosh', pan, vol * 0.75, { rate: 0.9 });
          break;
        case 'coastTower':
          this.ui('ready');
          this.horn([[62, 0.16], [69, 0.45]], 0.28, pan, 0.45);
          break;
        case 'coastSilenced':
          this.horn([[62, 0.2], [66, 0.2], [74, 0.75]], 0.4, pan, 0.55);
          break;
        case 'sandstorm':
          if (e.on) this.noise({ t: this.now, dur: 4, gain: 0.25, attack: 1.2, dest: this.out(0, 1, this.sfxBus, 0.2), filter: { type: 'bandpass', f: 900, q: 0.5 } });
          break;
        case 'reliefWarn':
          this.horn([[50, 0.5], [45, 1.4]], 0.35, -0.6, 0.7);
          break;
        case 'reliefArrives':
          this.sample('war_horn', -0.6, 0.7, { jitter: 0, wet: 0.4, rate: 0.9 }) || this.horn([[45, 0.4], [50, 1.2]], 0.5, -0.6, 0.6);
          break;
        case 'sallyBeaten':
        case 'reliefBeaten':
          this.horn([[62, 0.2], [66, 0.2], [69, 0.8]], 0.35, pan, 0.5);
          break;
        case 'surrender':
          this.bells();
          break;
        case 'ambush':
          this.sample('war_horn', pan, 0.7, { jitter: 0, wet: 0.4 }) || this.horn([[50, 0.3], [57, 1.2]], 0.55, pan, 0.6);
          for (let i = 0; i < 4; i++) this.sample('war_drum', pan, 0.6, { delay: 0.15 + i * 0.25, wet: 0.2 });
          break;
        case 'lunge':
          this.whoosh(pan, vol, true);
          this.clang(pan, vol * 0.9, 0.85);
          break;
        case 'charge':
          this.gate('hooves', 0.2) && this.hooves(pan, vol, 5);
          this.gate('charge', 0.15) && (this.sample('sword_hit_flesh', pan, vol * 0.8, { rate: 0.8 }) || this.thwack(pan, vol, true));
          if (Math.random() < 0.35) this.mountVoice(e.team, pan, vol, e.utype);
          break;
        case 'gallop':
          this.hooves(pan, vol, 6);
          this.mountVoice(e.team, pan, vol * 1.2, e.utype);
          break;
        case 'impale':
          this.sample('spear_thrust', pan, vol * 0.75, { rate: 0.85 });
          this.clang(pan, vol, 0.7);
          this.thud(pan, vol, 1.2);
          break;
        case 'warcry':
          this.roar(pan, vol);
          for (let i = 0; i < 2; i++) this.sample('war_drum', pan, vol * 0.6, { delay: i * 0.28, wet: 0.2 });
          break;
        case 'brace':
          if (this.gate('brace', 0.08)) {
            this.sample('shield_block', pan, vol * 0.5, { rate: 0.9 }) || this.thunk(pan, vol * 0.6);
            this.clang(pan, vol * 0.2, 0.6);
          }
          break;
        case 'trained':
          if (e.team === 'player' && !opts.attract && this.gate('trained', 0.15)) this.ui('ready');
          if (e.team === 'player' && !opts.attract && (e.utype === 'lancer' || e.utype === 'cataphract')) this.mountVoice(e.team, pan, vol * 0.8, e.utype);
          if (e.team === 'player' && !opts.attract && e.utype === 'elephant' && this.gate('trumpet', 2.5)) this.sample('elephant_trumpet', pan, vol * 0.6);
          break;
        case 'researchDone':
          if (e.team === 'player' && !opts.attract) this.ui('chime');
          break;
        case 'plan':
          // A raid gathering: two short horn notes from the enemy's side.
          if (!opts.attract && e.team === 'enemy' && e.kind === 'raidSoon') this.horn([[57, 0.18], [57, 0.4]], 0.3, 0.5, 0.5);
          break;
        case 'siegeSoon':
          // Distant war drums: the siege hour is coming.
          if (!opts.attract) for (let i = 0; i < 4; i++) this.sample('war_drum', 0, 0.35, { delay: i * 0.55, wet: 0.35 });
          break;
        case 'siegeHour':
          // A low horn call over pounding drums.
          if (!opts.attract) {
            this.horn([[50, 0.5], [50, 0.25], [57, 1.2]], 0.4, 0, 0.55);
            for (let i = 0; i < 6; i++) this.sample('war_drum', 0, 0.55, { delay: 0.2 + i * 0.3, wet: 0.25 });
          }
          break;
        case 'underAttack':
          if (e.team === 'player' && !opts.attract) {
            this.horn([[57, 0.35], [62, 0.9]], 0.28, pan);
            this.sample('war_drum', pan, 0.4, { wet: 0.2 });
          }
          break;
        case 'wave':
          this.sample('war_horn', 0.4, 0.55, { rate: 0.9, jitter: 0, wet: 0.45 }) || this.horn([[38, 0.5], [45, 1.4]], 0.55, 0.4, 0.6);
          this.taikoHit(this.now, 1, this.out(0.4, 0.8, this.sfxBus, 0.3));
          this.sample('war_drum', 0.4, 0.6, { delay: 0.2, wet: 0.25 });
          break;
        case 'script':
          this.sample('war_horn', 0.5, 0.5, { rate: 0.95, jitter: 0, wet: 0.45 }) || this.horn([[41, 0.4], [38, 1.3]], 0.5, 0.5, 0.6);
          break;
        case 'commanderArrives':
          this.sample('war_horn', 0.4, 0.5, { rate: 0.85, jitter: 0, wet: 0.45 });
          break;
        case 'boss':
          this.playLeitmotif(e.utype ?? 'warlord', 0.5);
          this.sample('war_horn', 0.5, 0.6, { rate: 0.8, jitter: 0, wet: 0.5 });
          this.rumble(0.4, 0.7, 2);
          for (let i = 0; i < 3; i++) this.sample('war_drum', 0.5, 0.65, { delay: 0.3 + i * 0.3, rate: 0.9, wet: 0.25 });
          break;
        case 'control':
          if (e.team === 'player') this.blip(true);
          break;
        case 'release':
        case 'controlLost':
          if (e.team === 'player') this.blip(false);
          break;
        case 'abilityNotReady':
          this.ui('error');
          break;
        default:
          break;
      }
    }
  }

  // ------------------------------------------------------------------ ambience

  setAmbience(kind, mapId = null) {
    const key = `${kind}|${mapId}`;
    if (!this.ctx || key === this.ambienceKind) return;
    this.ambienceKind = key;
    const t = this.now;
    if (this.amb) {
      const old = this.amb;
      old.gain.gain.setTargetAtTime(0, t, 0.6);
      setTimeout(() => old.srcs.forEach((s) => s.stop()), 3000);
      this.amb = null;
    }
    if (!kind) return;
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.ambBus);
    const srcs = [];
    const layer = (buf, filters, level, lfoRate = 0, lfoDepth = 0) => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      let node = s;
      for (const f of filters) {
        const fl = ctx.createBiquadFilter();
        fl.type = f.type;
        fl.frequency.value = f.f;
        fl.Q.value = f.q ?? 0.7;
        node = node.connect(fl);
        if (lfoRate) {
          const lfo = ctx.createOscillator();
          const lg = ctx.createGain();
          lfo.frequency.value = lfoRate;
          lg.gain.value = lfoDepth;
          lfo.connect(lg).connect(fl.frequency);
          lfo.start();
          srcs.push(lfo);
        }
      }
      const g = ctx.createGain();
      g.gain.value = level;
      node.connect(g).connect(gain);
      s.start(0, Math.random() * 2);
      srcs.push(s);
    };
    const wind = ({ snow: 0.35, blizzard: 0.8, dust: 0.4, sandstorm: 0.95, mist: 0.28, fireflies: 0.18, embers: 0.25, inferno: 0.3, rain: 0.15 }[kind] ?? 0.25) * (AMBIENCE[mapId] ? 0.55 : 1);
    const howl = kind === 'blizzard' || kind === 'sandstorm';
    layer(this.brownBuf, [{ type: 'bandpass', f: howl ? 620 : 380, q: 0.6 }], wind, 0.09, howl ? 320 : 160);
    // Sand grit hissing over the ground.
    if (kind === 'sandstorm') layer(this.noiseBuf, [{ type: 'highpass', f: 3200 }, { type: 'lowpass', f: 9000 }], 0.12, 0.13, 900);
    if (kind === 'rain') layer(this.noiseBuf, [{ type: 'highpass', f: 1800 }, { type: 'lowpass', f: 7000 }], 0.22);
    if (kind === 'embers' || kind === 'inferno') layer(this.brownBuf, [{ type: 'lowpass', f: 160 }], kind === 'inferno' ? 0.6 : 0.4);
    gain.gain.setTargetAtTime(1, t, 1.2);
    const amb = { gain, srcs };
    this.amb = amb;
    // The recorded bed for this battlefield fades in under the wind once it has loaded.
    const bed = AMBIENCE[mapId];
    if (bed) {
      const ready = this.ambBuffers[bed] ?? (this.ambBuffers[bed] = this.fetchBuffer(`amb-${bed}.mp3`));
      ready.then((buf) => {
        if (!buf || this.amb !== amb) return;
        const s = ctx.createBufferSource();
        s.buffer = buf;
        s.loop = true;
        s.loopStart = 0.06; // skip the MP3 encoder's padding so the loop is seamless
        s.loopEnd = buf.duration - 0.06;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, this.now);
        g.gain.setTargetAtTime(0.8, this.now, 1.5);
        s.connect(g).connect(gain);
        s.start(0, 0.06 + Math.random() * (buf.duration - 1));
        srcs.push(s);
      });
    }
  }

  // ------------------------------------------------------------------ music instruments

  // Bowed-string drone with a low tanbur sub: the bed the maqam sits on.
  drone(notes, t, dur, dest, bright = 900) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(MIN, t);
    g.gain.linearRampToValueAtTime(0.1, t + Math.min(0.9, dur * 0.35));
    g.gain.setValueAtTime(0.1, t + dur * 0.75);
    g.gain.linearRampToValueAtTime(MIN, t + dur + 0.6);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(bright * 0.6, t);
    lp.frequency.linearRampToValueAtTime(bright, t + dur * 0.5);
    lp.Q.value = 0.6;
    lp.connect(g).connect(dest);
    const vib = ctx.createOscillator();
    vib.frequency.value = 4.6;
    const vg = ctx.createGain();
    vg.gain.value = 6;
    vib.connect(vg);
    vib.start(t);
    vib.stop(t + dur + 0.7);
    notes.forEach((n, i) => {
      for (const det of i ? [-7, 6] : [0]) {
        const o = ctx.createOscillator();
        o.type = i ? 'sawtooth' : 'triangle';
        o.frequency.value = midi(n);
        o.detune.value = det;
        if (i) vg.connect(o.detune);
        const og = ctx.createGain();
        og.gain.value = i ? 0.55 : 1.6;
        o.connect(og).connect(lp);
        o.start(t);
        o.stop(t + dur + 0.7);
      }
    });
  }

  // Oud: a fretless lute pluck. Slight pitch fall, quick bright decay, wooden body resonance.
  oud(freq, t, dest, gain = 0.2, dur = 0.5) {
    const ctx = this.ctx;
    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 900;
    body.Q.value = 1.1;
    body.gain.value = 6;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2.2;
    lp.frequency.setValueAtTime(3400, t);
    lp.frequency.exponentialRampToValueAtTime(380, t + dur * 0.7);
    const g = ctx.createGain();
    this.env(g.gain, t, gain, 0.003, dur);
    lp.connect(body).connect(g).connect(dest);
    for (const [type, m, a] of [['sawtooth', 1, 0.7], ['triangle', 2, 0.35], ['sawtooth', 1.003, 0.4]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq * m * 1.012, t);
      o.frequency.exponentialRampToValueAtTime(freq * m, t + 0.035);
      const og = ctx.createGain();
      og.gain.value = a;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    this.noise({ t, dur: 0.02, gain: gain * 0.35, dest, filter: { type: 'bandpass', f: 2600, q: 1.5 } });
  }

  // Qanun: a plucked zither, bright and quick, ringing a little.
  qanun(freq, t, dest, gain = 0.4, dur = 1) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    this.env(g.gain, t, gain * 0.22, 0.002, dur);
    g.connect(dest);
    for (const [type, m, a] of [['triangle', 1, 1], ['sawtooth', 1, 0.18], ['sine', 2, 0.4], ['sine', 3, 0.15]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq * m;
      const og = ctx.createGain();
      og.gain.value = a;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  // Ney: breathy end-blown reed flute. Scoops up into the note, vibrato blooms late.
  ney(freq, t, dur, dest, gain = 0.5) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(MIN, t);
    g.gain.linearRampToValueAtTime(gain * 0.3, t + 0.12);
    g.gain.setValueAtTime(gain * 0.27, t + Math.max(0.13, dur - 0.1));
    g.gain.linearRampToValueAtTime(MIN, t + dur + 0.25);
    g.connect(dest);
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.4;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(dur > 0.5 ? 14 : 4, t + Math.min(0.8, dur));
    vib.connect(vg);
    vib.start(t);
    vib.stop(t + dur + 0.3);
    for (const [m, a] of [[1, 1], [2, 0.18], [3, 0.06]]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq * m * 0.976, t);
      o.frequency.exponentialRampToValueAtTime(freq * m, t + 0.09);
      vg.connect(o.detune);
      const og = ctx.createGain();
      og.gain.value = a;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + dur + 0.3);
    }
    this.noise({ t, dur: dur + 0.1, gain: gain * 0.07, attack: 0.08, dest, filter: { type: 'bandpass', f: freq * 2, q: 3 }, curve: 'lin' });
  }

  // Roman cornu / Sasanian brass horn: warm mid-low brass swell for faction stems and leitmotifs.
  cornu(freq, t, dur, dest, gain = 0.45) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(MIN, t);
    g.gain.linearRampToValueAtTime(gain * 0.24, t + Math.min(0.08, dur * 0.3));
    g.gain.setValueAtTime(gain * 0.21, t + Math.max(0.09, dur - 0.08));
    g.gain.linearRampToValueAtTime(MIN, t + dur + 0.14);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(freq * 2.2, t);
    lp.frequency.linearRampToValueAtTime(freq * 4.5, t + Math.min(0.16, dur * 0.5));
    lp.frequency.exponentialRampToValueAtTime(freq * 2.0, t + dur + 0.12);
    lp.Q.value = 1.6;
    lp.connect(g).connect(dest);
    for (const [type, det, a] of [['sawtooth', -5, 0.7], ['sawtooth', 6, 0.65], ['triangle', 0, 0.5]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = det;
      const og = ctx.createGain();
      og.gain.value = a;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + dur + 0.18);
    }
  }

  playLeitmotif(who, pan = 0) {
    if (!this.ctx) return;
    const themes = {
      khalid: [[62, 0.18], [66, 0.18], [69, 0.22], [74, 0.5], [73, 0.18], [74, 0.9]],
      khawlah: [[69, 0.15], [72, 0.15], [74, 0.2], [78, 0.45], [74, 0.7]],
      rostam: [[50, 0.35], [51, 0.22], [55, 0.35], [57, 0.9]],
      vahan: [[53, 0.25], [60, 0.25], [58, 0.25], [60, 0.9]],
      warlord: [[38, 0.55], [39, 0.32], [44, 0.35], [38, 1.4]],
    };
    const notes = themes[who] ?? [[62, 0.22], [66, 0.22], [69, 0.22], [74, 1.0]];
    this.horn(notes, 0.45, pan, 0.55);
  }

  // Zurna: a loud double reed, nasal and buzzing; the battle lead.
  zurna(freq, t, dur, dest, gain = 0.5) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(MIN, t);
    g.gain.linearRampToValueAtTime(gain * 0.2, t + 0.03);
    g.gain.setValueAtTime(gain * 0.18, t + Math.max(0.04, dur - 0.05));
    g.gain.linearRampToValueAtTime(MIN, t + dur + 0.1);
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 1150;
    f1.Q.value = 1.4;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = 2400;
    f2.Q.value = 2;
    const f2g = ctx.createGain();
    f2g.gain.value = 0.6;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    f1.connect(lp);
    f2.connect(f2g).connect(lp);
    lp.connect(g).connect(dest);
    const vib = ctx.createOscillator();
    vib.frequency.value = 6.2;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(dur > 0.35 ? 18 : 6, t + Math.min(0.4, dur));
    vib.connect(vg);
    vib.start(t);
    vib.stop(t + dur + 0.15);
    for (const [type, det] of [['sawtooth', -4], ['square', 5]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq * 0.985, t);
      o.frequency.exponentialRampToValueAtTime(freq, t + 0.04);
      o.detune.value = det;
      vg.connect(o.detune);
      o.connect(f1);
      o.connect(f2);
      o.start(t);
      o.stop(t + dur + 0.15);
    }
  }

  // Darbuka (goblet drum): doum in the centre, tek and ka on the rim.
  darbuka(kind, t, gain, dest) {
    if (kind === 'D') {
      this.osc({ type: 'sine', f: 120, f2: 68, glide: 0.16, t, dur: 0.38, gain: 0.8 * gain, dest });
      this.noise({ t, dur: 0.05, gain: 0.2 * gain, dest, filter: { type: 'lowpass', f: 700 } });
    } else {
      const soft = kind === 'k';
      this.noise({ t, dur: soft ? 0.04 : 0.06, gain: (soft ? 0.22 : 0.42) * gain, dest, filter: { type: 'bandpass', f: soft ? 2600 : 3600, q: 1.6 } });
      this.osc({ type: 'triangle', f: soft ? 820 : 1150, f2: soft ? 640 : 900, t, dur: 0.04, gain: (soft ? 0.08 : 0.16) * gain, dest });
    }
  }

  // Daf: a big frame drum with rings of jingles inside the rim.
  daf(t, gain, dest) {
    this.osc({ type: 'sine', f: 82, f2: 52, glide: 0.3, t, dur: 0.6, gain: 0.7 * gain, dest });
    this.noise({ t, dur: 0.07, gain: 0.25 * gain, dest, filter: { type: 'lowpass', f: 900 } });
    for (let i = 0; i < 3; i++) this.noise({ t: t + i * 0.022, dur: 0.18, gain: 0.07 * gain, dest, filter: { type: 'highpass', f: 6500 } });
  }

  // Riq jingles.
  riq(t, gain, dest) {
    this.noise({ t, dur: 0.07, gain: 0.07 * gain, attack: 0.003, dest, filter: [{ type: 'highpass', f: 5200 }, { type: 'peaking', f: 9000, q: 2 }] });
  }

  // Naqqara: paired kettle drums for the war band.
  naqqara(t, gain, dest, high = false) {
    this.osc({ type: 'sine', f: high ? 150 : 96, f2: high ? 110 : 58, glide: 0.2, t, dur: 0.5, gain: 0.75 * gain, dest });
    this.osc({ type: 'triangle', f: high ? 300 : 190, f2: high ? 180 : 110, glide: 0.06, t, dur: 0.1, gain: 0.18 * gain, dest });
    this.noise({ t, dur: 0.08, gain: 0.3 * gain, dest, filter: { type: 'lowpass', f: 1400 } });
  }

  // The old helpers stay for sound effects (horn calls and interface chimes).
  pluck(freq, t, dest, gain = 0.2, dur = 0.3) {
    this.oud(freq, t, dest, gain, dur);
  }

  harpNote(freq, t, gain, dest, dur = 1.6) {
    this.qanun(freq, t, dest, gain, dur);
  }

  brass(freq, t, dur, gain, dest) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(MIN, t);
    g.gain.linearRampToValueAtTime(gain * 0.28, t + 0.07);
    g.gain.setValueAtTime(gain * 0.24, t + Math.max(0.08, dur - 0.08));
    g.gain.linearRampToValueAtTime(MIN, t + dur + 0.18);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(350, t);
    lp.frequency.linearRampToValueAtTime(1900, t + 0.09);
    lp.frequency.linearRampToValueAtTime(1100, t + Math.max(0.2, dur));
    lp.connect(g).connect(dest);
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.2;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(dur > 0.4 ? 7 : 0, t + Math.min(0.5, dur));
    vib.connect(vg);
    vib.start(t);
    vib.stop(t + dur + 0.25);
    for (const [type, m, det, a] of [['sawtooth', 1, -5, 1], ['sawtooth', 1, 6, 0.9], ['square', 0.5, 0, 0.35]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq * m;
      o.detune.value = det;
      vg.connect(o.detune);
      const og = ctx.createGain();
      og.gain.value = a;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + dur + 0.25);
    }
  }

  taikoHit(t, gain, dest) {
    this.naqqara(t, gain, dest);
  }

  cymbal(t, dur, dest, swell = true) {
    this.noise({ t, dur, gain: 0.12, attack: swell ? dur * 0.95 : 0.005, dest, filter: [{ type: 'highpass', f: 5000 }, { type: 'peaking', f: 8000, q: 1 }], curve: swell ? 'lin' : 'exp' });
  }

  // ------------------------------------------------------------------ music control

  playMusic(mode) {
    if (!this.ctx) return;
    const m = this.music;
    if (m.mode === mode) {
      if (mode === 'battle') {
        const v = VOICES[this.faction] ?? VOICES.ember;
        if (m.voice !== v) {
          m.voice = v;
          m.tempo = v.tempo;
        }
      }
      return;
    }
    m.mode = mode;
    const t = this.now;
    if (QUIET_MODES.has(mode) || mode === 'battle') {
      m.voice = mode === 'battle' ? VOICES[this.faction] ?? VOICES.ember : null;
      m.tempo = mode === 'menu' ? 84 : mode === 'road' ? 76 : mode === 'epilogue' ? 64 : m.voice.tempo;
      m.step = 0;
      m.bar = 0;
      m.section = 0;
      m.next = t + 0.15;
      if (!m.timer) m.timer = setInterval(() => this.schedule(), 25);
    } else {
      this.stopLayers();
    }
    if (mode !== 'battle' && this.ctx && this.crowdGain) {
      this.crowdGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    }
    if (mode === 'victory') this.victorySting();
    if (mode === 'defeat') this.defeatSting();
  }

  stopLayers() {
    const t = this.now;
    for (const [name, g] of Object.entries(this.layers)) if (name !== 'sting') g.gain.setTargetAtTime(0, t, 0.4);
    if (this.music.timer) {
      clearInterval(this.music.timer);
      this.music.timer = null;
    }
  }

  setIntensity(v) {
    this.music.target = clamp(v, 0, 1);
  }

  duck(on) {
    this.duckState.paused = !!on;
    if (on && this.ctx && this.crowdGain) this.crowdGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    this.applyVolumes(0.2);
  }

  // Commander speeches. Recorded lines are decoded once and played on their own path, above
  // the music and the battle, which both step back while a commander speaks.
  async loadVoice(url) {
    if (!this.ctx) return null;
    this.voiceCache ??= new Map();
    if (this.voiceCache.has(url)) return this.voiceCache.get(url);
    const p = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) {
          this.voiceCache.delete(url);
          return null;
        }
        return await this.ctx.decodeAudioData(await res.arrayBuffer());
      } catch {
        this.voiceCache.delete(url);
        return null;
      }
    })();
    this.voiceCache.set(url, p);
    return p;
  }

  playVoice(buf) {
    if (!this.ctx || !buf) return null;
    const g = this.ctx.createGain();
    g.gain.value = 1;
    g.connect(this.voiceBus ?? this.master);
    const startAt = (offset) => {
      const s = this.ctx.createBufferSource();
      s.buffer = buf;
      s.connect(g);
      const t0 = this.ctx.currentTime + 0.03;
      s.start(t0, offset);
      return { s, t0 };
    };
    let cur = startAt(0);
    let elapsed = 0;
    let paused = false;
    return {
      dur: buf.duration,
      get t0() { return cur.t0 - elapsed; },
      time() { return paused ? elapsed : Math.max(0, this.ctxTime() - cur.t0 + elapsed); },
      ctxTime: () => this.ctx?.currentTime ?? 0,
      pause: () => {
        if (paused) return;
        paused = true;
        elapsed = Math.max(0, (this.ctx?.currentTime ?? 0) - cur.t0 + elapsed);
        try { cur.s?.stop(); } catch { /* already over */ }
      },
      resume: () => {
        if (!paused || !this.ctx) return;
        paused = false;
        // Paused after the last word, during the subtitle's tail: the sound is over, but the
        // clock must keep running so the caption can finish and the speech can end.
        if (elapsed >= buf.duration) cur = { s: null, t0: this.ctx.currentTime };
        else cur = startAt(elapsed);
      },
      stop: () => {
        paused = true;
        try { cur.s?.stop(); } catch { /* already over */ }
      },
    };
  }

  // The captain telling the road between the acts: the music steps back, with no drum stop.
  voiceDuck(on) {
    this.duckState.speech = !!on;
    this.applyVolumes(on ? 0.2 : 0.6);
  }

  speechDuck(on) {
    this.duckState.speech = !!on;
    this.applyVolumes(on ? 0.08 : 0.4);
    // A drum stop as the commander begins: the field holds its breath.
    if (on && this.ctx) for (let i = 0; i < 2; i++) this.sample('war_drum', 0, 0.7, { delay: i * 0.18, wet: 0.3 });
  }

  // The army answers: a roar, the drums, a horn.
  armyRoar(big = false) {
    if (!this.ctx) return;
    if (!this.sample('crowd_cheer', 0, big ? 0.6 : 0.45, { rate: 0.92, jitter: 0.04, wet: 0.35 })) {
      this.roar(-0.3, big ? 1 : 0.8);
      this.roar(0.3, big ? 0.9 : 0.7, 0.12);
    } else {
      this.roar(-0.25, big ? 0.55 : 0.4);
    }
    for (let i = 0; i < (big ? 5 : 3); i++) this.sample('war_drum', 0, 0.7, { delay: 0.1 + i * 0.2, wet: 0.25 });
    this.horn(big ? [[62, 0.25], [66, 0.25], [69, 0.9]] : [[62, 0.2], [69, 0.7]], 0.35, 0, 0.5);
  }

  // Layers: pad = drone, harp = qanun, pulse = oud, taiko = darbuka and daf,
  // perc = riq, naqqara and fills, lead = zurna (battle) or ney (menu).
  updateLayers() {
    const m = this.music;
    const t = this.now;
    const alpha = m.target > m.intensity ? 0.22 : 0.08;
    m.intensity += (m.target - m.intensity) * alpha;
    const i = m.intensity;
    const L = this.layers;
    this.levels = this.levels ?? {};
    const set = (g, v) => {
      g.gain.setTargetAtTime(v, t, 0.35);
      const name = Object.keys(L).find((k) => L[k] === g);
      this.levels[name] = Math.max(v, g.gain.value);
    };
    if (m.mode === 'road' || m.mode === 'epilogue') {
      set(L.pad, 0.7);
      set(L.harp, m.mode === 'road' ? 0.5 : 0.7);
      set(L.lead, 0.75);
      set(L.taiko, m.mode === 'road' ? 0.4 : 0.25);
      set(L.pulse, m.mode === 'road' ? 0.65 : 0.4);
      set(L.perc, 0);
    } else if (m.mode === 'menu') {
      set(L.pad, 0.75);
      set(L.harp, 0.8);
      set(L.lead, 0.7);
      set(L.taiko, 0.55);
      set(L.pulse, 0.6);
      set(L.perc, 0);
    } else {
      set(L.pad, 0.8 - i * 0.25);
      set(L.harp, clamp(0.75 - i * 1.5, 0, 0.75));
      set(L.taiko, clamp(0.25 + i * 1.4, 0, 0.85));
      set(L.pulse, clamp((i - 0.15) * 2.2, 0, 0.85));
      set(L.perc, clamp((i - 0.48) * 2.4, 0, 0.75));
      set(L.lead, clamp((i - 0.58) * 3, 0, 0.7));
    }
  }

  schedule() {
    const m = this.music;
    if (!this.ctx || this.ctx.state !== 'running' || (!QUIET_MODES.has(m.mode) && m.mode !== 'battle')) return;
    if (this.now - m.next > 0.25) m.next = this.now + 0.05;
    const ahead = this.now + 0.12;
    while (m.next < ahead) {
      if (m.step % 4 === 0) this.updateLayers();
      this.playStep(m.next, m.step, m.bar);
      m.next += 60 / m.tempo / 4;
      m.step++;
      if (m.step >= 16) {
        m.step = 0;
        m.bar++;
        if (m.bar % 8 === 0) m.section++;
      }
    }
  }

  playStep(t, step, bar) {
    const m = this.music;
    const L = this.layers;
    const on = (name) => (this.levels?.[name] ?? 1) > 0.01;
    const stepDur = 60 / m.tempo / 4;
    const phraseEnd = bar % 8 === 7;
    if (m.mode === 'road' || m.mode === 'epilogue') {
      const road = m.mode === 'road';
      const root = DRONE[MENU_DRONE[bar % 8]];
      if (step === 0) this.drone(root, t, stepDur * 16, L.pad, road ? 640 : 520);
      // The caravan walks: low oud steps on the beat, the fifth between.
      if (road && step % 4 === 0) this.oud(midi(root[0] + 12), t, L.pulse, step === 0 ? 0.24 : 0.15, 0.7);
      if (road && (step === 6 || step === 14)) this.oud(midi(root[1] + 12), t, L.pulse, 0.11, 0.5);
      if (!road && step === 0) this.oud(midi(root[0] + 12), t, L.pulse, 0.16, 1.2);
      // A qanun ripple at the end of each bar, and a bell for the camels on the road.
      if (step >= 12 && step % 2 === 0) this.qanun(midi(BAYATI[(bar * 2 + step / 2) % 8] + 12), t, L.harp, 0.2, 1.1);
      if (step === 0) this.daf(t, road ? 0.45 : 0.3, L.taiko);
      if (road && step === 8 && bar % 2 === 1) this.darbuka('k', t, 0.35, L.taiko);
      // The ney: the road's own song, and at the end the title theme again.
      const mel = road ? ROAD_MELODY : (m.section % 2 === 0 ? MENU_MELODY : ROAD_MELODY);
      for (const [s, n, len] of mel[bar % 8]) if (s === step) this.ney(midi(n), t, len * stepDur, L.lead, road ? 0.55 : 0.62);
      return;
    }
    if (m.mode === 'menu') {
      const root = DRONE[MENU_DRONE[bar % 8]];
      if (step === 0) this.drone(root, t, stepDur * 16, L.pad, 700);
      // Qanun: a slow rippling of the Bayati scale.
      if (step % 2 === 0) {
        const k = (step / 2 + bar * 3) % 14;
        const idx = k < 7 ? k : 14 - k;
        this.qanun(midi(BAYATI[idx] + 12), t, L.harp, 0.32, 0.9);
      }
      // Oud: sparse plucks on the drone.
      if (step === 0) this.oud(midi(root[0] + 12), t, L.pulse, 0.22, 0.9);
      if (step === 6) this.oud(midi(root[1] + 12), t, L.pulse, 0.14, 0.6);
      if (step === 10) this.oud(midi(root[0] + 24), t, L.pulse, 0.12, 0.6);
      // Daf on the downbeat, soft darbuka in a slow maqsum.
      if (step === 0) this.daf(t, 0.6, L.taiko);
      if (MAQSUM[step] && step) this.darbuka(MAQSUM[step], t, 0.45, L.taiko);
      // Ney melody on alternate phrases.
      if (m.section % 2 === 1) for (const [s, n, len] of MENU_MELODY[bar % 8]) if (s === step) this.ney(midi(n), t, len * stepDur, L.lead, 0.6);
      return;
    }
    // Battle. Layers that are currently silent schedule nothing.
    const sectionB = m.section % 3 === 2;
    const tr = m.voice?.tr ?? 0;
    const scale = m.voice?.scale ?? HIJAZ;
    const fac = m.voice?.id ?? 'ember';
    const root = DRONE[(sectionB ? DRONE_B : DRONE_A)[bar % 8]].map((n) => n + tr);
    // Night stealth mode: strip down to eerie drone, sparse oud harmonics and heartbeat daf until battle erupts!
    const stealth = m.stealth && m.intensity < 0.35;
    if (stealth) {
      if (step === 0) this.drone([root[0], root[1]], t, stepDur * 16, L.pad, 520);
      if (step === 0 || step === 10) this.daf(t, step === 0 ? 0.5 : 0.32, L.taiko);
      if (step === 4 || step === 12) this.oud(midi(root[0] + 24 + (step === 12 ? 7 : 0)), t, L.pulse, 0.14, 0.7);
      if (step === 8 && bar % 2 === 1) this.qanun(midi(scale[(bar * 2) % 7] + 12 + tr), t, L.harp, 0.22, 1.1);
      return;
    }
    if (step === 0) {
      const droneNotes = fac === 'byzantine' || fac === 'carthage' || fac === 'khorasan' ? [root[0], root[0] + 7, root[0] + 12] : root;
      this.drone(droneNotes, t, stepDur * 16, L.pad, 900 + m.intensity * 700);
      if (phraseEnd) this.cymbal(t + stepDur * 8, stepDur * 8, L.perc);
    }
    if (on('harp') && step % 2 === 0) {
      const k = (step / 2 + bar * (fac === 'nubian' || fac === 'khorasan' ? 3 : 2)) % 12;
      const idx = k < 6 ? k : 12 - k;
      this.qanun(midi(scale[idx] + 12 + tr), t, L.harp, (fac === 'nubian' || fac === 'khorasan') ? 0.36 : 0.3, 0.7);
    }
    const penta = scale === PENTA;
    if (on('pulse')) {
      const oudPat = penta ? (sectionB ? OUD_PENTA_B : OUD_PENTA_A)
        : fac === 'carthage' ? (sectionB ? OUD_CARTHAGE_B : OUD_CARTHAGE_A)
          : fac === 'khorasan' ? OUD_KHORASAN : (sectionB ? OUD_B : OUD_A);
      for (const [s, off] of oudPat) if (s === step) this.oud(midi(root[0] + 12 + off), t, L.pulse, s % 4 === 0 ? 0.24 : 0.16, 0.32);
    }
    if (on('taiko')) {
      const rhythm = fac === 'byzantine' ? ROMAN_MARCH : fac === 'carthage' ? CARTHAGE_PERC : fac === 'persian' ? PERSIAN_MARCH
        : fac === 'khorasan' ? KHORASAN_PERC : fac === 'nubian' ? NUBIAN_PERC : (m.intensity > 0.55 ? SAIDI : MAQSUM);
      if (rhythm[step]) this.darbuka(rhythm[step], t, step === 0 ? 1 : 0.8, L.taiko);
      if (step === 0 && (bar % 2 === 0 || m.siegeStage > 0)) this.daf(t, 0.82, L.taiko);
      if (m.siegeStage >= 1 && (step === 8 || (m.siegeStage >= 2 && step % 4 === 0))) this.naqqara(t, 0.65, L.taiko, step % 8 === 4);
    }
    if (on('perc')) {
      if (AYOUB[step] === 'D' || (fac === 'persian' && step === 10)) this.naqqara(t, step === 0 ? 1 : 0.7, L.perc, step % 8 === 4);
      if (step % 2 === 1) this.riq(t, step % 4 === 3 ? 1 : 0.6, L.perc);
      if (phraseEnd && step >= 8) this.darbuka(step % 2 ? 'k' : 'T', t, 0.5 + (step - 8) * 0.07, L.perc);
    }
    if (on('lead')) {
      const mel = penta ? (sectionB ? MELODY_PENTA_B : MELODY_PENTA_A)
        : fac === 'khorasan' ? (sectionB ? MELODY_KHORASAN_B : MELODY_KHORASAN_A)
          : fac === 'carthage' ? (sectionB ? MELODY_CARTHAGE_B : MELODY_CARTHAGE_A)
            : fac === 'persian' ? (sectionB ? MELODY_PERSIAN_B : MELODY_PERSIAN_A)
              : fac === 'byzantine' ? (sectionB ? MELODY_BYZ_B : MELODY_BYZ_A)
                : (sectionB ? MELODY_B : MELODY_A);
      for (const [s, n, len] of mel[bar % 8]) {
        if (s !== step) continue;
        if (fac === 'byzantine' || (fac === 'carthage' && bar % 4 === 3) || (fac === 'persian' && bar % 2 === 0)) this.cornu(midi(n + tr - 12), t, len * stepDur, L.lead, 0.58);
        else this.zurna(midi(n + tr), t, len * stepDur, L.lead, 0.55);
      }
    }
  }

  // Victory: a rising Hijaz flourish on zurna and qanun, a darbuka roll, then the drums land.
  victorySting() {
    const t = this.now + 0.05;
    const d = this.layers.sting;
    const b = 0.16;
    [62, 63, 66, 67, 69, 70, 72, 74].forEach((n, i) => this.qanun(midi(n + 12), t + i * 0.045, d, 0.45, 0.8));
    const notes = [[62, 0, 1], [66, 1, 1], [69, 2, 1], [74, 3, 2], [72, 5, 1], [74, 6, 6]];
    for (const [n, at, len] of notes) this.zurna(midi(n), t + 0.4 + at * b * 2, len * b * 2, d, 0.75);
    for (let i = 0; i < 12; i++) this.darbuka(i % 2 ? 'T' : 'k', t + 0.4 + i * 0.07, 0.3 + i * 0.05, d);
    const land = t + 0.4 + 6 * b * 2;
    this.naqqara(land, 1.2, d);
    this.daf(land, 1, d);
    this.naqqara(land + 0.32, 0.9, d, true);
    this.cymbal(land, 2.2, d, false);
    this.drone([38, 50, 57, 62, 66], land, 2.8, d, 1700);
  }

  // Defeat: a falling Bayati lament on the ney over a low drone.
  defeatSting() {
    const t = this.now + 0.05;
    const d = this.layers.sting;
    const notes = [[69, 0, 1.1], [67, 1.1, 0.6], [65, 1.7, 0.6], [63.5, 2.3, 1], [62, 3.3, 3]];
    for (const [n, at, len] of notes) this.ney(midi(n), t + at * 0.5, len * 0.5, d, 0.8);
    this.daf(t, 0.7, d);
    this.daf(t + 1.6, 0.5, d);
    this.naqqara(t + 3.2, 0.9, d);
    this.drone([D2, 45, 50], t + 0.8, 3.4, d, 600);
  }
}
