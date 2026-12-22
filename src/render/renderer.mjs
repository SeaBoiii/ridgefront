// Battlefield renderer: parallax painting, textured ground, fortresses, mines,
// inked soldiers, projectiles, effects, weather and colour grading.
import { TEXT_MIN, tpx } from './text.mjs';
import { VIEW_H, GROUND_Y, LANE_DEPTH, TEAM_COLORS, MAPS, FACTIONS, HERO_TYPES, RESEARCH, ALL_RESEARCH, teamColors } from '../data.mjs';
import { FORT, STEP, GRAVITY } from '../sim/game.mjs';
import { drawUnit, newVis, stepVis, INK, biomeLight } from './rig.mjs';
import { buildBackProps, drawBackProps, drawProp, loadSprites, propKindsFor } from './props.mjs';
import { Effects, Ragdoll, Corpse } from './effects.mjs';
import { FortDamage, drawFire, stageOf } from './fortdamage.mjs';
import { drawObjectiveUnit, drawObjectiveField } from './objectives.mjs';
import { drawStandard, citadelBannerPath } from './banner.mjs';
import { drawMissionField, drawMud, drawChains, drawDarkness, drawNightLights, hiddenInDark, mudSplash, drawSurrender, drawRidges, drawTrenches, drawCoastHorizon } from './features.mjs';
import { ridgeAt } from '../sim/features.mjs';
import { art, preloadArt, DEPOSIT_STAGES, depositPath, FOREGROUND, foregroundPath } from './art.mjs';
import { PostFX } from './postfx.mjs';
import { PLAYER_FACTIONS, VETERAN_TRAITS } from '../council.mjs';

const TAU = Math.PI * 2;
const HORIZON_Y = 452;
const GROUND_TOP = 440;
const FORT_H = 336;
const FORT_BASE = 490;
const FG_PARALLAX = 0.25;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rand = (a, b) => a + Math.random() * (b - a);
const rate = (p, dt) => dt > 0 && Math.random() < 1 - Math.pow(1 - p, dt * 60);

function glowCanvas(inner, outer, sz = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = sz;
  const g = c.getContext('2d');
  const h = sz / 2;
  const gr = g.createRadialGradient(h, h, sz * 0.03, h, h, h);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, sz, sz);
  return c;
}
function rrect(ctx, x, y, w, h, r) {
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export const laneY = (z) => GROUND_Y - LANE_DEPTH / 2 + z * LANE_DEPTH;
export const depth = (z) => 0.9 + z * 0.16;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function line2(ctx, pts, w, color) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineWidth = w;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// How high a soldier really stands, for the bars and names over him: a giant's horns and an
// elephant's tower rise well above the body the battle is fought with.
const topOf = (u) => u.def.height + (u.type === 'warlord' ? 58 : u.type === 'brute' ? 24 : u.def.beast ? 156 * (u.def.scale ?? 1) - u.def.height : 0);

const WEAPON_DROP = {
  blade: { len: 24, color: '#d9e1ea' },
  shield: { len: 40, color: '#6e4b2c' },
  miner: { len: 17, color: '#6e4b2c' },
  archer: { len: 22, color: '#8a5a2e' },
  horsearcher: { len: 20, color: '#9a6634' },
  sapper: { len: 20, color: '#7a522c' },
  banner: { len: 48, color: '#5a3a1e' },
  storm: { len: 40, color: '#3d2817' },
  brute: { len: 26, color: '#e8dcbc' },
  warlord: { len: 46, color: '#5c5350' },
  lancer: { len: 58, color: '#8c6a43' },
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.images = {};
    this.fx = new Effects();
    this.vis = new Map();
    this.cam = { x: 0, target: 0, manual: 0, zoom: 1, userZoom: 1, kickX: 0, kickY: 0, kickRot: 0 };
    this.view = { w: 1280, h: 600, scale: 1, baseScale: 1, baseW: 1280, baseH: 600, dpr: 1, cssW: 1280, cssH: 600 };
    this.weather = [];
    this.now = 0;
    this.settings = { shake: 1, bars: false, gore: true, status: true, markers: true, postFx: true };
    this.hover = null;
    this.fortFx = {};
    this.stuck = { player: [], enemy: [] };
    this.game = null;
    this.vignette = null;
    this.attract = false;
    this.dprCap = 2;
    this.top = 100; // world units cropped off the top of the sky to make soldiers larger
    this.effTop = 100;
    this._glows = {};
    this._tagW = new Map();
    this._tagsPlaced = [];
    this.casualties = 0;
    this.alerts = [];
    this.alertBoxes = [];
    this.cinematicZoomUntil = 0;
    this.postfx = new PostFX(canvas);
  }

  kick(dx, dy, rot = 0) {
    if (this.attract || this.settings.reduceMotion) return;
    this.cam.kickX = clamp(this.cam.kickX + dx, -18, 18);
    this.cam.kickY = clamp(this.cam.kickY + dy, -12, 12);
    this.cam.kickRot = clamp(this.cam.kickRot + rot, -0.008, 0.008);
  }

  setZoom(z) {
    this.cam.userZoom = clamp(z, 0.82, 1.22);
  }

  nudgeZoom(delta) {
    this.setZoom((this.cam.userZoom ?? 1) + delta);
  }

  applyZoomView() {
    const z = this.cam.zoom ?? 1;
    const baseScale = this.view.baseScale ?? this.view.scale;
    const prevW = this.view.w;
    const scale = baseScale * z;
    const w = this.view.cssW / scale;
    const h = this.view.cssH / scale;
    this.view.scale = scale;
    this.view.w = w;
    this.view.h = h;
    this.effTop = VIEW_H - h;
    if (prevW && Math.abs(w - prevW) > 0.01) {
      const shift = (prevW - w) * 0.5;
      this.cam.x += shift;
      this.cam.target += shift;
    }
  }

  glow(name, inner, outer) {
    return (this._glows[name] ??= glowCanvas(inner, outer));
  }

  setDprCap(cap) {
    if (this.dprCap === cap) return;
    this.dprCap = cap;
    this.resize();
  }

  // Art is loaded per battle: its map, the enemy fortress and the scenery its set uses. The
  // title needs only one map, so the menu appears quickly; the rest warms up in the background.
  image(name) {
    this.imageLoads ??= {};
    return (this.imageLoads[name] ??= new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.images[name] = img;
        resolve();
      };
      img.onerror = () => resolve();
      img.src = new URL(`../../assets/art/${name}`, import.meta.url).href;
    }));
  }

  ensure(mapId, faction = 'ember', playerFaction = 'arab') {
    const map = MAPS.find((m) => m.id === mapId) ?? MAPS[0];
    const fort = FACTIONS[faction]?.art ?? FACTIONS.ember.art;
    const pFort = PLAYER_FACTIONS.find((f) => f.id === playerFaction)?.fort ?? 'fort-player.webp';
    return Promise.all([
      this.image(pFort),
      this.image(fort),
      this.image(map.art),
      loadSprites(new URL('../../assets/art/props/', import.meta.url), propKindsFor(map.props ?? 'desert')),
    ]);
  }

  ready(mapId, faction = 'ember', playerFaction = 'arab') {
    const map = MAPS.find((m) => m.id === mapId) ?? MAPS[0];
    const pFort = PLAYER_FACTIONS.find((f) => f.id === playerFaction)?.fort ?? 'fort-player.webp';
    return !!(this.images[map.art] && this.images[FACTIONS[faction]?.art ?? FACTIONS.ember.art] && this.images[pFort]);
  }

  // After the title is up: everything else, one file at a time, so later battles start at once.
  async warmUp() {
    if (typeof navigator !== 'undefined' && navigator.connection?.saveData) return;
    for (const m of MAPS) await this.ensure(m.id, 'ember');
    for (const f of Object.values(FACTIONS)) await this.image(f.art);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);
    const cssW = Math.max(320, rect.width);
    const cssH = Math.max(200, rect.height);
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    // Crop more sky on wide, short windows; keep it on tall ones.
    this.top = clamp(Math.round(130 - (cssW / cssH - 1.4) * 40), 60, 130);
    const baseScale = cssH / (VIEW_H - this.top);
    const z = this.cam.zoom ?? 1;
    const scale = baseScale * z;
    const w = cssW / scale;
    const h = cssH / scale;
    this.effTop = VIEW_H - h;
    this.view = { w, h, scale, baseScale, baseW: cssW / baseScale, baseH: VIEW_H - this.top, dpr, cssW, cssH };
    this.vignette = null;
  }

  setGame(game, { attract = false } = {}) {
    this.game = game;
    this.attract = attract;
    this.vis.clear();
    this.fx.clear();
    this.stuck = { player: [], enemy: [] };
    this.fortFx = { player: this.makeFortFx(1), enemy: this.makeFortFx(2) };
    this.groundTile = this.buildGround(game.map);
    this.props = this.buildProps(game);
    this.mineShapes = game.mines.map((m, i) => this.buildMine(m, i));
    preloadArt(this.mineShapes.flatMap((sh) => DEPOSIT_STAGES.map((st) => depositPath(sh.style, st))));
    if (game.objective) preloadArt(['siege/ram-shed.webp', 'siege/cart-bed.webp']);
    this.weather = [];
    const fortX = game.teams.player.fortress.x;
    this.attractFocus = null;
    this.floodAt = null;
    this.weatherOverride = null;
    this.surrendered = false;
    this.attractHold = 0;
    this.casualties = 0;
    this.alerts = [];
    this.alertBoxes = [];
    this.cinematicZoomUntil = 0;
    this.cam.v = 0;
    this.cam.zoom = 1;
    this.cam.userZoom = 1;
    this.cam.kickX = 0;
    this.cam.kickY = 0;
    this.cam.kickRot = 0;
    this.applyZoomView();
    this.cam.x = attract ? game.width / 2 - this.view.w / 2 : fortX - 120;
    this.cam.target = this.cam.x;
  }

  makeFortFx(seed) {
    const r = seeded(seed * 977);
    const cracks = [];
    for (let i = 0; i < 9; i++) {
      const pts = [];
      let x = r() * 0.7 + 0.15;
      let y = r() * 0.55 + 0.35;
      for (let k = 0; k < 5; k++) {
        pts.push([x, y]);
        x += (r() - 0.5) * 0.08;
        y += r() * 0.07 - 0.02;
      }
      cracks.push({ pts, at: 0.9 - i * 0.09 });
    }
    const emitters = [];
    for (let i = 0; i < 5; i++) emitters.push({ x: r() * 0.7 + 0.15, y: r() * 0.4 + 0.15, at: 0.7 - i * 0.13, t: 0 });
    return { cracks, emitters, hitAt: -9, destroyedAt: null, seed, dmg: null, dmgKey: '' };
  }

  // The staged-damage model for a fortress, built once its sprite has loaded.
  // A point on the painted fortress for a hit the simulation placed in its generic box: carried
  // on along (dx, dy) in steps until it meets solid paint, or null if it never does. Where the
  // painting cannot be read, the point stands as it is.
  wallPoint(teamId, x, y, dx, dy) {
    const box = this.fortBox(this.game, teamId);
    const dmg = box.img ? this.fortDamage(teamId, box.img, box.w, box.h) : null;
    if (!dmg) return { x, y };
    const k = dmg.cw / box.w;
    for (let i = 0; i <= 70 && y <= FORT_BASE; i++) {
      if (dmg.solid((x - box.x) * k, (y - box.y) * k)) return { x, y };
      x += dx * 4;
      y += dy * 4;
    }
    return null;
  }

  fortDamage(teamId, img, w, h) {
    const ff = this.fortFx[teamId];
    if (!img || !ff) return null;
    const key = `${img.src}|${Math.round(w)}`;
    if (ff.dmgKey !== key) {
      try {
        ff.dmg = new FortDamage(img, w, h, ff.seed, teamId === 'player' ? 1 : -1);
      } catch {
        ff.dmg = null; // e.g. a tainted canvas: fall back to the simple cracks
      }
      ff.dmgKey = key;
    }
    return ff.dmg;
  }

  fortBox(game, teamId) {
    const fort = game.teams[teamId].fortress;
    const pArt = game.playerFaction && game.playerFaction !== 'arab'
      ? (PLAYER_FACTIONS.find((f) => f.id === game.playerFaction)?.fort ?? 'fort-player.webp')
      : 'fort-player.webp';
    let img = this.images[teamId === 'player' ? pArt : FACTIONS[game.faction]?.art ?? 'fort-enemy.webp'];
    // Every other side's citadel is painted facing left, toward the player. Played as your own
    // (a skirmish as Persia or Rome), it stands on the left, so it is mirrored to face the field.
    const own = teamId === 'player' && pArt === 'fort-player.webp';
    if (teamId === 'player' && !own) img = this.mirrored(img);
    const aspect = img ? img.width / img.height : 340 / FORT_H;
    const w = Math.min(FORT_H * aspect, 430);
    const h = w / aspect;
    return { img, w, h, x: fort.x - w / 2, y: FORT_BASE - h, own };
  }

  mirrored(img) {
    if (!img) return img;
    this._mirror ??= new Map();
    let c = this._mirror.get(img);
    if (!c) {
      c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d');
      g.translate(c.width, 0);
      g.scale(-1, 1);
      g.drawImage(img, 0, 0);
      c.src = `${img.src}#mirrored`;
      this._mirror.set(img, c);
    }
    return c;
  }

  // ---------------------------------------------------------------- static layers

  buildGround(map) {
    const W = 1024;
    const H = VIEW_H - GROUND_TOP;
    const k = 2;
    const c = document.createElement('canvas');
    c.width = W * k;
    c.height = H * k;
    const g = c.getContext('2d');
    g.scale(k, k);
    const G = map.ground;
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `${G.top}00`);
    grad.addColorStop(0.09, `${G.top}cc`);
    grad.addColorStop(0.2, G.top);
    grad.addColorStop(0.55, G.mid);
    grad.addColorStop(1, G.low);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    const r = seeded(map.id.length * 131 + 7);
    const wrap = (fn) => {
      fn(0);
      fn(-W);
      fn(W);
    };
    // Lane path.
    const laneTop = laneY(0) - GROUND_TOP - 6;
    const laneBot = laneY(1) - GROUND_TOP + 8;
    const [pr, pg, pb] = hexToRgb(G.path);
    for (let i = 0; i < 260; i++) {
      const x = r() * W;
      const y = laneTop + r() * (laneBot - laneTop);
      const w = 20 + r() * 70;
      wrap((o) => {
        g.fillStyle = `rgba(${pr},${pg},${pb},${0.05 + r() * 0.06})`;
        g.beginPath();
        g.ellipse(x + o, y, w, 2 + r() * 4, 0, 0, TAU);
        g.fill();
      });
    }
    // Flecks and pebbles.
    const [fr, fg, fb] = hexToRgb(G.fleck);
    for (let i = 0; i < 900; i++) {
      const x = r() * W;
      const y = 12 + r() * (H - 12);
      const depthK = y / H;
      wrap((o) => {
        g.fillStyle = r() < 0.5 ? `rgba(${fr},${fg},${fb},${0.05 + r() * 0.12})` : `rgba(0,0,0,${0.06 + r() * 0.1})`;
        g.fillRect(x + o, y, 1 + r() * 3 * depthK, 0.8 + r() * 1.2);
      });
    }
    for (let i = 0; i < 70; i++) {
      const x = r() * W;
      const y = laneBot + 6 + r() * (H - laneBot - 6);
      const s = 1.5 + r() * 4 * (y / H);
      wrap((o) => {
        g.fillStyle = `rgba(0,0,0,0.25)`;
        g.beginPath();
        g.ellipse(x + o + 1, y + 1, s * 1.3, s * 0.7, 0, 0, TAU);
        g.fill();
        g.fillStyle = `rgba(${fr},${fg},${fb},${0.25 + r() * 0.2})`;
        g.beginPath();
        g.ellipse(x + o, y, s * 1.2, s * 0.65, 0, 0, TAU);
        g.fill();
      });
    }
    // Grass fringe at the horizon edge.
    const [gr, gg, gb] = hexToRgb(G.grass);
    for (let i = 0; i < 420; i++) {
      const x = r() * W;
      const y = 10 + r() * 16;
      const h = 3 + r() * 7;
      const lean = (r() - 0.5) * 4;
      wrap((o) => {
        g.strokeStyle = `rgba(${gr},${gg},${gb},${0.35 + r() * 0.4})`;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x + o, y);
        g.lineTo(x + o + lean, y - h);
        g.stroke();
      });
    }
    return { canvas: c, w: W, h: H };
  }

  buildProps(game) {
    const r = seeded(game.width + game.map.id.length * 17);
    const set = game.map.props ?? 'desert';
    const tufts = { desert: 0.55, marsh: 0.85, highland: 0.72, lava: 0.35, snow: 0.45 }[set] ?? 0.7;
    const front = [];
    for (let x = -40; x < game.width + 80; x += 30 + r() * 70) {
      const tuft = r() < tufts;
      front.push({ x, y: VIEW_H - 4 - r() * 26, s: 0.7 + r() * 1.1, kind: tuft ? (set === 'marsh' ? 'reed' : 'grass') : 'rock', lean: r() - 0.5 });
    }
    // Painted clumps right in front of the camera. They sit on a nearer plane, so they slide
    // past a little faster than the battlefield (positions are in that plane's coordinates).
    const near = [];
    const pool = FOREGROUND[set] ?? FOREGROUND.desert;
    for (let x = -120; x < game.width * (1 + FG_PARALLAX) + 400; x += 210 + r() * 300) {
      near.push({ x, kind: pool[Math.floor(r() * pool.length)], s: 0.8 + r() * 0.45, flip: r() < 0.5 ? -1 : 1, dy: r() * 8 });
    }
    preloadArt(pool.map(foregroundPath));
    return { front, near, back: buildBackProps(game, r, GROUND_TOP) };
  }

  // Gold deposits are drawn in ink, in one of three styles (sandstone boulders, a layered
  // seam, white quartz) or a big rich lode. Every vein, nugget and crack has a threshold,
  // so the deposit visibly runs dry: veins dull, nuggets vanish, rubble piles up.
  buildMine(mine, i) {
    const r = seeded(i * 97 + 13);
    const style = mine.rich ? 'rich' : ['boulders', 'seam', 'quartz'][(i + Math.floor(r() * 3)) % 3];
    const width = mine.rich ? 100 : 78;
    const poly = (cx, cy, rx, ry, n = 7) => {
      const pts = [];
      for (let k = 0; k < n; k++) {
        const a = Math.PI + (k / (n - 1)) * Math.PI;
        const rr = 0.72 + r() * 0.35;
        pts.push([cx + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr]);
      }
      return pts;
    };
    const rocks = [];
    const veins = [];
    const nuggets = [];
    const crystals = [];
    const cracks = [];
    if (style === 'seam') {
      // A low shelf of layered rock with a gold seam running through it.
      const top = [[-width / 2, 0]];
      for (let k = 0; k <= 6; k++) top.push([-width / 2 + 4 + (k / 6) * (width - 8), -(16 + r() * 14) * Math.sin(0.35 + (k / 6) * 2.4)]);
      top.push([width / 2, 0]);
      rocks.push({ pts: top, tone: 0 });
      for (let k = 0; k < 3; k++) {
        const y = -6 - k * 6.5;
        veins.push({ pts: [[-width / 2 + 6, y + r() * 2], [-6, y - 2 + r() * 3], [10, y + r() * 2], [width / 2 - 6, y + 1]], at: 0.15 + k * 0.3, w: k === 1 ? 2.6 : 1.4 });
      }
    } else {
      const n = style === 'rich' ? 5 : 4;
      for (let k = 0; k < n; k++) {
        const cx = (k - (n - 1) / 2) * (width / n) + (r() - 0.5) * 6;
        const h = (style === 'rich' ? 34 : 24) + r() * 16 - Math.abs(k - (n - 1) / 2) * 5;
        const rw = width / n * (0.75 + r() * 0.35);
        rocks.push({ pts: poly(cx, 0, rw, h), tone: k % 2, quartz: style === 'quartz' && k % 2 === 0 });
        // A vein across each boulder.
        veins.push({ pts: [[cx - rw * 0.6, -h * (0.25 + r() * 0.3)], [cx - rw * 0.1, -h * (0.45 + r() * 0.2)], [cx + rw * 0.55, -h * (0.3 + r() * 0.3)]], at: r() * 0.85 + 0.05, w: 1.4 + r() * 1.2 });
      }
    }
    if (style === 'quartz' || style === 'rich') {
      const c = style === 'rich' ? 6 : 8;
      for (let k = 0; k < c; k++) crystals.push({ x: (r() - 0.5) * width * 0.8, y: -4 - r() * 10, h: 7 + r() * 9, w: 2.5 + r() * 2.5, a: (r() - 0.5) * 0.8, at: r() * 0.9 + 0.05 });
    }
    const nn = style === 'rich' ? 12 : 7;
    for (let k = 0; k < nn; k++) nuggets.push({ x: (r() - 0.5) * width * 0.9, y: -r() * 6 + 2, s: 1.6 + r() * (style === 'rich' ? 3 : 2), at: r() * 0.95 + 0.03, on: r() < 0.4 });
    for (let k = 0; k < 5; k++) {
      const x = (r() - 0.5) * width * 0.7;
      const y = -6 - r() * 14;
      cracks.push({ pts: [[x, y], [x + (r() - 0.5) * 8, y + 4 + r() * 3], [x + (r() - 0.5) * 10, y + 8 + r() * 4]], at: 0.75 - k * 0.15 });
    }
    const rubble = [];
    for (let k = 0; k < 9; k++) rubble.push({ x: (r() - 0.5) * width * 1.2, y: 2 + r() * 4, s: 1.5 + r() * 3, at: 0.9 - k * 0.1 });
    return { style, width, rocks, veins, nuggets, crystals, cracks, rubble };
  }

  // ---------------------------------------------------------------- coordinate helpers

  screenToWorld(sx, sy) {
    return { x: sx / this.view.scale + this.cam.x, y: sy / this.view.scale + this.effTop };
  }

  worldToScreen(x, y) {
    return { x: (x - this.cam.x) * this.view.scale, y: (y - this.effTop) * this.view.scale };
  }

  pick(sx, sy, team = 'player') {
    const game = this.game;
    if (!game) return null;
    const p = this.screenToWorld(sx, sy);
    let best = null;
    let bd = Infinity;
    for (const u of game.units) {
      if (u.team !== team || u.dead || u.sheltered || u.def.hero || u.withdrawing) continue;
      const s = depth(u.z);
      const fy = laneY(u.z) - ridgeAt(game, u.x).h;
      const top = fy - u.def.height * s - 6;
      const hw = Math.max(u.def.hw, 11) * s;
      if (p.y < top || p.y > fy + 8) continue;
      const dx = Math.abs(p.x - u.x);
      if (dx > hw + 6) continue;
      const d = dx + Math.abs(p.y - (top + fy) / 2) * 0.3 - u.z * 6;
      if (d < bd) {
        bd = d;
        best = u;
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- events → effects

  handleEvents(events) {
    // Events only come from a simulation step, so time has moved: let their effects through.
    if (events.length) this.fx.frozen = false;
    const game = this.game;
    const fx = this.fx;
    const now = this.now;
    const center = this.cam.x + this.view.w / 2;
    const near = (x) => clamp(1.15 - Math.abs(x - center) / (this.view.w * 0.9), 0, 1);
    for (const e of events) {
      switch (e.type) {
        case 'hit': {
          const vis = this.vis.get(e.id);
          if (vis) vis.hitT = now;
          const fy = laneY(e.z ?? 0.5);
          const y = fy - e.y * depth(e.z ?? 0.5);
          // The soldier you command lands a big blow (a charge, a heavy stone, a champion's
          // strike): a local impact, a flash ring and a short kick of the camera. Only for yours,
          // and never a freeze of the battle (the reviews agreed feedback is otherwise plentiful).
          if (e.by != null && e.by === game.teams.player.controlled && !e.blocked && (e.heavy || e.amount >= 40)) {
            fx.ring(e.x, y, 18, 'rgba(255,245,220,0.9)', 0.18, 2.2);
            fx.emit('spark', e.x, y, 10, { additive: true, color: '#fff2c8', speed: [140, 360], life: [0.08, 0.2], size: [1.2, 2.4] });
            fx.shake(0.16);
            if (vis) vis.hitstop = Math.max(vis.hitstop ?? 0, 0.045);
            const avis = this.vis.get(e.by);
            if (avis) avis.hitstop = Math.max(avis.hitstop ?? 0, 0.04);
          }
          if (e.flank && !e.blocked) {
            fx.emit('spark', e.x, y, 7, { additive: true, color: '#ffcf6e', speed: [100, 260], life: [0.1, 0.24], size: [1.3, 2.4] });
            if (e.heavy || e.amount >= 36) fx.text(e.x, y - 22, 'Flank!', '#ffd67a', 12);
          }
          if (e.blocked) {
            fx.emit('spark', e.x - e.dir * 6, y, 9, { additive: true, color: '#ffe7a8', speed: [120, 320], life: [0.12, 0.3], size: [1.5, 2.5], angle: e.dir > 0 ? Math.PI : 0, spread: 1.1 });
            fx.emit('glow', e.x - e.dir * 6, y, 1, { additive: true, color: 'rgba(255,220,150,0.6)', speed: [0, 0], life: [0.12, 0.12], size: [6, 6] });
          } else if (e.dtype === 'magic' || e.dtype === 'fire') {
            fx.emit('spark', e.x, y, 5, { additive: true, color: e.dtype === 'fire' ? '#ffae5a' : '#bdf6ff', speed: [60, 180], life: [0.15, 0.35] });
          } else if (this.settings.gore) {
            const n = e.heavy || e.dtype === 'crush' ? 12 : 6;
            fx.emit('ink', e.x, y, n, {
              color: '#5c0b12', speed: [60, e.heavy ? 260 : 170], life: [0.5, 0.9], size: [1.2, 2.6], g: 600, drag: 0.6,
              ground: fy + rand(-2, 3), stain: true, angle: e.dir > 0 ? -0.5 : Math.PI + 0.5, spread: 0.9,
            });
          }
          if (e.dtype === 'slash' && !e.blocked) {
            fx.emit('spark', e.x, y, 3, { additive: true, color: '#ffffff', speed: [80, 200], life: [0.06, 0.14], size: [1, 2] });
          }
          if (e.heavy) fx.shake(0.12 * near(e.x));
          break;
        }
        case 'death':
          this.spawnBody(e);
          break;
        case 'arrowStick':
          // The simulation's angle has y pointing up; the screen's points down.
          fx.decal({ kind: 'arrow', x: e.x, y: laneY(e.z ?? 0.5) - 1, ang: -e.ang, color: '#e9e2d0', life: 14 });
          fx.emit('dust', e.x, laneY(e.z ?? 0.5), 2, { color: game.map.haze, speed: [5, 20], life: [0.3, 0.6], size: [2, 4], grow: 8 });
          if (e.fire) fx.emit('flame', e.x, laneY(e.z ?? 0.5) - 3, 3, { additive: true, color: 'rgba(255,140,40,0.7)', speed: [5, 30], vy: -30, life: [0.3, 0.7], size: [1.5, 3] });
          break;
        // The later campaign battles.
        case 'flood':
          this.floodAt = now;
          fx.shake(0.35);
          for (const [a, b] of e.zones) fx.emit('dust', (a + b) / 2, laneY(0.5), 14, { color: 'rgba(110,130,150,0.7)', speed: [60, 220], vy: -80, life: [0.6, 1.2], size: [4, 9], grow: 10, spread: 1.6 });
          break;
        case 'sandstorm':
          this.weatherOverride = e.on ? 'sandstorm' : null;
          break;
        case 'beaconLit':
          fx.ring(e.x, laneY(0) - 50, 60, 'rgba(255,190,90,0.9)', 0.7, 4);
          fx.emit('flame', e.x, laneY(0) - 52, 18, { additive: true, color: 'rgba(255,170,60,0.9)', speed: [40, 160], vy: -120, life: [0.4, 0.9], size: [1.5, 3.5] });
          fx.text(e.x, laneY(0) - 110, `Beacon ${e.lit} of ${e.of}`, '#ffd48a', 15);
          break;
        case 'beaconDoused':
          fx.emit('dust', e.x, laneY(0) - 50, 10, { color: '#5f5f66', speed: [10, 40], vy: -40, life: [1, 1.8], size: [8, 14], grow: 16 });
          fx.text(e.x, laneY(0) - 110, 'Put out!', '#ff8a6a', 15);
          break;
        case 'revealed':
          fx.text(e.x, laneY(0) - 90, 'Ambush in the dark!', '#ff8a6a', 15);
          fx.shake(0.15);
          break;
        case 'chainTired':
          fx.text(e.x, laneY(0) - 100, 'Exhausted: strike now!', '#ffc060', 15);
          break;
        case 'chainBroken':
          fx.emit('spark', e.x, laneY(0.5) - 30, 22, { additive: true, color: 'rgba(255,220,150,0.95)', speed: [80, 260], life: [0.3, 0.7], size: [1, 2.2] });
          fx.ring(e.x, laneY(0.5) - 30, 70, 'rgba(255,220,150,0.8)', 0.5, 3);
          fx.text(e.x, laneY(0) - 100, e.tired ? 'The chain snaps!' : 'Chain broken!', '#ffe0a0', 17);
          fx.shake(0.25);
          break;
        case 'trapSprung':
          for (let i = 0; i < 5; i++) fx.emit('dust', e.x + i * 40, laneY(i % 2 ? 0.95 : 0.05), 10, { color: game.map.haze, speed: [40, 140], vy: -120, life: [1.2, 2.2], size: [10, 22], grow: 24, spread: 1.2 });
          fx.flash = Math.max(fx.flash, 0.25);
          fx.flashColor = '255,210,140';
          fx.shake(0.5);
          break;
        case 'wellTaken':
          fx.emit('glow', e.x, laneY(0) - 20, 20, { additive: true, color: 'rgba(120,200,255,0.9)', speed: [30, 120], vy: -100, life: [0.5, 1], size: [1.5, 3] });
          fx.text(e.x, laneY(0) - 100, 'Water!', '#9fd8ff', 17);
          break;
        case 'postTaken':
          fx.text(e.x, laneY(0) - 120, `${e.name} is yours`, '#cfe6ff', 14);
          break;
        case 'postLost':
          fx.text(e.x, laneY(0) - 120, `${e.name} lost`, '#ff8a6a', 14);
          break;
        case 'surrender':
          this.surrendered = true;
          break;
        case 'arrowStickFort': {
          // The hit box is the same for every fortress, but the paintings are not (the outlaw
          // stronghold is a low palisade): carry the arrow on along its flight until it meets
          // painted wood or stone, and if there is none, let it fall at the foot of the wall.
          const ang = -e.ang;
          const hit = this.wallPoint(e.team, e.x, FORT_BASE - e.y, Math.cos(ang), Math.sin(ang));
          if (!hit) {
            const drop = e.x + Math.cos(ang) * 120;
            fx.decal({ kind: 'arrow', x: drop, y: laneY(0.1 + Math.random() * 0.3) - 1, ang: Math.atan2(Math.max(0.5, Math.abs(Math.sin(ang))), Math.cos(ang)), color: '#e9e2d0', life: 14 });
            break;
          }
          const list = this.stuck[e.team];
          list.push({ x: hit.x, y: hit.y, ang });
          if (list.length > 40) list.shift();
          break;
        }
        case 'lightning': {
          const pts = e.pts.map(([x, y]) => [x, GROUND_Y - y]);
          if (e.fire) {
            this.fireArc(pts, near(pts[0][0]));
            break;
          }
          const col = teamColors(this.game, e.team).bolt;
          fx.bolt(pts, col, e.fizzle ? 0.6 : 1);
          for (const [x, y] of pts.slice(1)) {
            fx.emit('spark', x, y, 7, { additive: true, color: col, speed: [60, 220], life: [0.15, 0.4] });
            fx.emit('glow', x, y, 1, { additive: true, color: teamColors(this.game, e.team).glow, speed: [0, 0], life: [0.25, 0.25], size: [14, 14] });
          }
          fx.flash = Math.max(fx.flash, 0.12 * near(pts[0][0]));
          fx.flashColor = e.team === 'player' ? '200,250,255' : '255,220,190';
          break;
        }
        case 'tempest':
          if (e.fire) break;
          for (let i = 0; i < 14; i++) fx.emit('smoke', e.x + rand(-90, 90), 150 + rand(-30, 30), 1, { color: '#1b1d25', speed: [5, 20], life: [1.6, 2.2], size: [22, 38], grow: 10 });
          break;
        case 'strike': {
          if (e.fire) {
            // A naphtha pot drops out of the sky and bursts.
            this.fireArc([[e.x - 120, GROUND_Y - 260], [e.x, GROUND_Y]], near(e.x), true);
            break;
          }
          const col = teamColors(this.game, e.team).bolt;
          fx.bolt([[e.x + rand(-40, 40), -20], [e.x + rand(-20, 20), 250], [e.x, GROUND_Y]], col, 1.8);
          fx.emit('spark', e.x, GROUND_Y, 18, { additive: true, color: col, speed: [80, 320], life: [0.2, 0.5], angle: -Math.PI / 2, spread: 1.4 });
          fx.emit('dust', e.x, GROUND_Y, 8, { color: game.map.haze, speed: [30, 120], life: [0.6, 1.1], size: [6, 12], grow: 20, angle: -Math.PI / 2, spread: 1.4 });
          fx.ring(e.x, GROUND_Y + 4, 90, col, 0.5, 4);
          fx.decal({ kind: 'scorch', x: e.x, y: GROUND_Y + 6, r: 50, life: 20 });
          fx.flash = Math.max(fx.flash, 0.35 * near(e.x));
          fx.flashColor = e.team === 'player' ? '210,250,255' : '255,225,200';
          fx.shake(0.28 * near(e.x));
          break;
        }
        case 'launch':
          fx.emit('dust', e.x, laneY(0.5), 5, { color: game.map.haze, speed: [20, 60], life: [0.5, 0.9], size: [4, 8], grow: 12 });
          break;
        case 'boulderImpact': {
          const y = e.y > 4 ? FORT_BASE - e.y : laneY(e.z ?? 0.5);
          fx.emit('dust', e.x, y, e.heavy ? 18 : 12, { color: game.map.haze, speed: [40, 170], life: [0.7, 1.4], size: [6, 14], grow: 22, angle: -Math.PI / 2, spread: 1.5 });
          fx.emit('debris', e.x, y - 4, 10, { color: '#6e675d', speed: [100, 280], life: [0.8, 1.4], size: [1.5, 3.5], g: 700, ground: laneY(Math.random()), angle: -Math.PI / 2, spread: 1.2 });
          fx.ring(e.x, laneY(0.5), e.heavy ? 130 : 95, 'rgba(255,240,210,0.7)', 0.5, 3);
          if (e.y <= 4) fx.decal({ kind: 'crater', x: e.x, y: laneY(e.z ?? 0.5) + 2, r: e.heavy ? 34 : 26, life: 30 });
          const nk = near(e.x);
          fx.shake((e.heavy ? 0.5 : 0.34) * nk);
          this.kick(0, (e.heavy ? 7 : 4.5) * nk, (e.team === 'player' ? 1 : -1) * 0.003 * nk);
          break;
        }
        case 'fortHit': {
          const ff = this.fortFx[e.team];
          if (ff) ff.hitAt = now;
          // Chips fly from the painted wall, not from the simulation's generic box: an arrow is
          // followed along its flight (one that clears a low wall throws up nothing), any other
          // blow is moved in toward the building, then down onto it.
          const y0 = FORT_BASE - (e.y ?? 80);
          const fort = game.teams[e.team]?.fortress;
          const hit = e.ang != null
            ? this.wallPoint(e.team, e.x, y0, Math.cos(-e.ang), Math.sin(-e.ang))
            : this.wallPoint(e.team, e.x, y0, Math.sign((fort?.x ?? e.x) - e.x), 0) ?? this.wallPoint(e.team, e.x, y0, 0, 1) ?? { x: e.x, y: y0 };
          if (!hit) break;
          const big = e.dtype === 'crush';
          const stone = this.fortFx[e.team]?.dmg?.stone;
          fx.emit('debris', hit.x, hit.y, big ? 9 : 3, { color: stone ? `rgb(${stone.join(',')})` : e.team === 'player' ? '#8f9699' : '#3a3434', speed: [60, 220], life: [0.6, 1.2], size: [1.2, 3.2], g: 700, ground: laneY(Math.random() * 0.4), angle: e.team === 'player' ? -0.6 : Math.PI + 0.6, spread: 0.9 });
          fx.emit('dust', hit.x, hit.y, big ? 6 : 2, { color: '#a59a8c', speed: [20, 70], life: [0.6, 1.1], size: [5, 10], grow: 14 });
          if (big) fx.shake(0.18 * near(e.x));
          break;
        }
        case 'fortStage': {
          // A battlement breaks away: a chunk of masonry tumbles down in a cloud of dust.
          const box = this.fortBox(this.game, e.team);
          const dmg = this.fortDamage(e.team, box.img, box.w, box.h);
          const n = dmg?.notchFor(e.stage);
          const k = box.w / (dmg?.cw ?? 1);
          const px = n ? box.x + n.x * k : e.x;
          const py = n ? box.y + n.y * k : FORT_BASE - 200;
          const stone = dmg ? `rgb(${dmg.stone.join(',')})` : '#8f8a80';
          fx.emit('debris', px, py, 14 + e.stage * 4, { color: stone, speed: [60, 240], life: [0.9, 1.6], size: [2, 5.5], g: 760, ground: laneY(Math.random() * 0.3), angle: -Math.PI / 2, spread: 1.5 });
          fx.emit('dust', px, py, 6, { color: '#a89c8c', speed: [20, 90], life: [1.2, 2.2], size: [10, 20], grow: 20 });
          fx.emit('dust', px, FORT_BASE - 6, 5, { color: '#a89c8c', speed: [30, 110], life: [1.2, 2], size: [10, 22], grow: 24, angle: -Math.PI / 2, spread: 1.4 });
          fx.shake(0.3 + e.stage * 0.08);
          break;
        }
        case 'fortDestroyed': {
          const ff = this.fortFx[e.team];
          if (ff) ff.destroyedAt = now;
          for (let i = 0; i < 6; i++) {
            fx.emit('dust', e.x + rand(-150, 150), FORT_BASE - rand(0, 200), 8, { color: '#9a8f80', speed: [30, 140], life: [1.5, 2.8], size: [14, 30], grow: 26 });
          }
          fx.emit('debris', e.x, FORT_BASE - 150, 60, { color: e.team === 'player' ? '#8f9699' : '#3a3434', speed: [120, 420], life: [1, 2], size: [2, 6], g: 760, ground: laneY(Math.random()), angle: -Math.PI / 2, spread: 1.6 });
          fx.flash = 0.5;
          fx.flashColor = '255,235,210';
          this.cinematicZoomUntil = now + 2.8;
          this.kick(0, 10, (e.team === 'enemy' ? 1 : -1) * 0.005);
          fx.shake(1);
          break;
        }
        case 'arrowHit': {
          // A braced Spearman turns an arrow: a bright glint on the shield, and stuck shafts
          // attach to braced shields, War Elephants and battering rams.
          const u = this.game.unitMap.get(e.id);
          if (u && (e.blocked || u.def.beast || u.type === 'ram')) {
            const vis = this.getVis(u);
            vis.stuckArrows ??= [];
            if (vis.stuckArrows.length >= 6) vis.stuckArrows.shift();
            const f = u.facing || 1;
            const lx = u.def.beast ? rand(-18, 22) : u.type === 'ram' ? rand(-24, 24) : 11 + rand(-2, 3);
            const ly = u.def.beast ? -rand(32, 74) : u.type === 'ram' ? -rand(16, 44) : -rand(16, 36);
            vis.stuckArrows.push({ lx, ly, ang: (e.ang ?? 0) * f, fire: !!e.fire });
          }
          if (e.blocked) {
            const y = laneY(u?.z ?? 0.5) - (e.y ?? 30) * depth(u?.z ?? 0.5);
            fx.emit('spark', e.x, y, 5, { additive: true, color: '#fff2c0', speed: [60, 180], angle: e.ang + Math.PI, spread: 0.9, life: [0.12, 0.3], size: [0.8, 1.8] });
            fx.ring(e.x, y, 9, 'rgba(255,240,200,0.8)', 0.22, 1.6);
          }
          break;
        }
        case 'spoils':
          // Ghanima: a little burst of coin where the enemy fell.
          if (e.team === 'player' && !this.attract) {
            fx.gain(e.x, laneY(0.3) - 74, e.amount, '#ffe9a0', 12, 'spoils');
            fx.emit('spark', e.x, laneY(0.45) - 14, 7, { additive: true, color: '#ffd76a', speed: [40, 140], angle: -Math.PI / 2, spread: 1.1, life: [0.35, 0.7], size: [1, 2.2], g: 260 });
          }
          break;
        case 'deposit':
          if (e.team === 'player' && !this.attract) {
            fx.gain(e.x, laneY(0.3) - 62, e.amount, e.vein ? '#ffe6a6' : '#ffd76a', 13, e.vein ? 'vein' : 'deposit');
            fx.emit('spark', e.x, laneY(0.4) - 30, 5, { additive: true, color: '#ffd76a', speed: [20, 80], life: [0.3, 0.6], size: [1, 2] });
          }
          break;
        case 'dig':
          fx.emit('debris', e.x + rand(-10, 10), laneY(0.08) - 8, 2, { color: '#7d756a', speed: [40, 120], life: [0.4, 0.7], size: [1, 2], g: 600, ground: laneY(0.1), angle: -Math.PI / 2, spread: 1.2 });
          fx.emit('spark', e.x + rand(-8, 8), laneY(0.08) - 12, e.rich ? 4 : 2, { additive: true, color: '#ffd76a', speed: [30, 90], life: [0.2, 0.5], size: [1, 2] });
          break;
        case 'smash': {
          const y = laneY(e.z ?? 0.5);
          fx.ring(e.x, y + 2, e.utype === 'warlord' ? 120 : 95, 'rgba(255,230,200,0.7)', 0.45, 4);
          fx.emit('dust', e.x, y, 10, { color: game.map.haze, speed: [40, 150], life: [0.6, 1.1], size: [6, 12], grow: 18, angle: -Math.PI / 2, spread: 1.5 });
          fx.decal({ kind: 'crater', x: e.x, y: y + 2, r: 22, life: 18 });
          fx.shake(0.3 * near(e.x));
          break;
        }
        case 'charge':
          fx.emit('dust', e.x, laneY(0.5), 8, { color: game.map.haze, speed: [60, 160], life: [0.5, 0.9], size: [5, 10], grow: 14 });
          fx.shake(0.14 * near(e.x));
          break;
        case 'impale':
          fx.emit('spark', e.x, laneY(e.z ?? 0.5) - 30, 16, { additive: true, color: '#ffe7a8', speed: [120, 360], life: [0.15, 0.35] });
          fx.shake(0.2 * near(e.x));
          break;
        case 'warcry':
          fx.ring(e.x, laneY(0.5), 260, 'rgba(255,90,50,0.8)', 0.8, 5);
          fx.ring(e.x, laneY(0.5), 180, 'rgba(255,150,80,0.6)', 0.6, 3);
          break;
        case 'gallop':
          fx.emit('dust', e.x, laneY(0.5), 6, { color: game.map.haze, speed: [30, 90], life: [0.5, 0.8], size: [5, 9], grow: 12 });
          break;
        case 'trained':
          fx.emit('dust', e.x, laneY(0.5), 4, { color: game.map.haze, speed: [10, 40], life: [0.4, 0.8], size: [4, 8], grow: 10 });
          break;
        case 'boss':
          fx.shake(0.4);
          break;
        case 'heroes':
          // Dust thrown up by the riders coming round the citadel.
          for (let i = 0; i < 4; i++) fx.emit('dust', 40 + i * 70, laneY(rand(0.2, 0.8)), 6, { color: game.map.haze, speed: [30, 120], life: [0.9, 1.6], size: [8, 16], grow: 20 });
          fx.shake(0.35);
          this.cinematicZoomUntil = now + 2.2;
          break;
        case 'lunge': {
          const y = laneY(e.z ?? 0.5) - 26;
          for (let k = 0; k <= 8; k++) fx.emit('dust', e.from + (e.x - e.from) * (k / 8), y + 24, 1, { color: game.map.haze, speed: [5, 30], life: [0.3, 0.6], size: [3, 6], grow: 8 });
          fx.emit('spark', e.x, y, 10, { additive: true, color: 'rgba(255,230,160,0.9)', speed: [80, 240], life: [0.15, 0.35] });
          fx.shake(0.15 * near(e.x));
          break;
        }
        case 'withdraw':
          fx.emit('dust', e.x, laneY(0.5), 10, { color: game.map.haze, speed: [20, 90], life: [0.6, 1.2], size: [6, 12], grow: 14 });
          break;
        case 'panic':
          fx.emit('dust', e.x, laneY(0.5), 8, { color: game.map.haze, speed: [30, 110], life: [0.6, 1], size: [6, 12], grow: 14 });
          fx.shake(0.12 * near(e.x));
          break;
        case 'researchDone': {
          // A glint runs over every soldier the upgrade touches.
          const kinds = ALL_RESEARCH.find((r) => r.id === e.id)?.for ?? [];
          const touches = kinds.length ? (u) => kinds.includes(u.type) : null;
          if (touches) {
            for (const u of game.units) {
              if (u.team !== e.team || u.dead || u.sheltered || !touches(u)) continue;
              const s = depth(u.z);
              fx.emit('glow', u.x, laneY(u.z) - u.def.height * 0.5 * s, 4, { additive: true, color: 'rgba(255,215,120,0.85)', speed: [10, 50], vy: -30, life: [0.5, 1], size: [2, 4] });
            }
          }
          if (e.id === 'walls' || e.id === 'barracks') {
            const f = game.teams[e.team].fortress;
            if (f) fx.emit('dust', f.x, FORT_BASE - 10, 16, { color: game.map.haze, speed: [20, 90], life: [0.8, 1.4], size: [8, 14], grow: 16 });
          }
          break;
        }
        case 'parry': {
          const y = laneY(e.z ?? 0.5) - 34;
          fx.ring(e.x, y, 36, 'rgba(255,226,120,0.95)', 0.25, 3);
          fx.emit('spark', e.x, y, 18, { additive: true, color: '#ffe89c', speed: [120, 360], life: [0.14, 0.34], size: [1.4, 2.8] });
          fx.text(e.x, y - 26, 'Parry!', '#ffe89c', 15);
          fx.shake(0.18);
          this.kick(e.team === 'player' ? -5 : 5, -2, (e.team === 'player' ? -1 : 1) * 0.0025);
          const v1 = this.vis.get(e.id);
          if (v1) v1.hitstop = 0.05;
          if (e.by != null) {
            const v2 = this.vis.get(e.by);
            if (v2) v2.hitstop = 0.055;
          }
          break;
        }
        case 'dodge': {
          const fy = laneY(e.z ?? 0.5);
          fx.emit('dust', e.x, fy, 7, { color: game.map.haze, speed: [30, 120], life: [0.25, 0.55], size: [4, 9], grow: 10 });
          break;
        }
        case 'heavyStrike': {
          const fy = laneY(e.z ?? 0.5) - 28;
          fx.ring(e.x, fy, 42, 'rgba(255,196,105,0.92)', 0.26, 3.2);
          fx.emit('spark', e.x, fy, 16, { additive: true, color: '#ffd98a', speed: [120, 340], life: [0.12, 0.3], size: [1.4, 2.6] });
          fx.text(e.x, fy - 28, 'Guard break!', '#ffd27a', 14);
          fx.shake(0.22 * near(e.x));
          const av = this.vis.get(e.id);
          if (av) av.hitstop = 0.045;
          break;
        }
        case 'domino': {
          const fy = laneY(e.z ?? 0.5);
          fx.emit('dust', e.x, fy, 4, { color: game.map.haze, speed: [20, 80], life: [0.3, 0.6], size: [4, 8], grow: 8 });
          break;
        }
        case 'elephantPanic': {
          const fy = laneY(0.5);
          fx.emit('dust', e.x, fy, 16, { color: game.map.haze, speed: [40, 160], life: [0.6, 1.2], size: [8, 16], grow: 20 });
          fx.text(e.x, fy - 120, 'Stampede!', '#ff8a54', 18);
          fx.shake(0.32 * near(e.x));
          break;
        }
        case 'trample': {
          const fy = laneY(e.z ?? 0.5);
          fx.emit('dust', e.x, fy, 8, { color: game.map.haze, speed: [30, 110], life: [0.4, 0.9], size: [5, 11], grow: 14 });
          fx.shake(0.14 * near(e.x));
          break;
        }
        case 'waystation': {
          const fy = laneY(0.1);
          const mine = e.owner === 'player';
          const col = mine ? teamColors(game, 'player').light : e.owner === 'enemy' ? '#ff8a6a' : '#e6d8b4';
          fx.ring(e.x, fy - 30, 68, col, 0.55, 3.2);
          fx.emit('glow', e.x, fy - 42, 16, { additive: true, color: col, speed: [25, 110], vy: -70, life: [0.4, 0.9], size: [2, 4] });
          if (e.owner) fx.text(e.x, fy - 104, mine ? 'Waystation ours!' : 'Waystation lost!', col, 16);
          break;
        }
        case 'commanderPower': {
          const fy = laneY(e.z ?? 0.5) - 34;
          const col = e.team === 'player' ? teamColors(game, 'player').light : '#ffb37a';
          if (e.from != null) {
            for (let k = 0; k <= 7; k++) fx.emit('dust', e.from + (e.x - e.from) * (k / 7), fy + 28, 1, { color: game.map.haze, speed: [15, 65], life: [0.3, 0.65], size: [5, 10], grow: 10 });
          }
          fx.ring(e.x, fy, 54, col, 0.45, 3);
          fx.emit('spark', e.x, fy, 14, { additive: true, color: col, speed: [70, 220], life: [0.2, 0.45], size: [1.3, 2.5] });
          if (e.label) fx.text(e.x, fy - 48, e.label, col, 14);
          fx.shake(0.14 * near(e.x));
          break;
        }
        case 'veteranFallen': {
          const fy = laneY(e.z ?? 0.5) - 52;
          fx.ring(e.x, fy, 42, 'rgba(255,140,95,0.9)', 0.55, 2.5);
          fx.text(e.x, fy - 24, `${e.name} has fallen!`, '#ff9c7a', 15);
          break;
        }
        case 'relicApplied': {
          fx.ring(e.x, laneY(0.5) - 40, 90, 'rgba(242,193,78,0.9)', 0.65, 3.5);
          fx.emit('glow', e.x, laneY(0.5) - 50, 22, { additive: true, color: 'rgba(255,222,125,0.9)', speed: [30, 140], vy: -70, life: [0.5, 1.1], size: [2, 4.5] });
          break;
        }
        case 'moraleBreak': {
          const fy = laneY(0.5);
          fx.emit('dust', e.x, fy - 30, 6, { color: 'rgba(210,190,150,0.55)', speed: [15, 65], vy: -35, life: [0.5, 1], size: [5, 10], grow: 10 });
          break;
        }
        case 'resolveOrder': {
          const fy = laneY(0.5) - 30;
          const col = e.id === 'rally' ? '#ffe082' : e.id === 'barrage' ? '#ffae66' : '#a8e4ff';
          const theirs = e.team !== (this.localTeam ?? 'player');
          const label = theirs ? (e.id === 'rally' ? 'The enemy rallies!' : e.id === 'barrage' ? 'Enemy arrow storm!' : 'Enemy reserves!')
            : e.id === 'rally' ? 'Sound the Rally!' : e.id === 'barrage' ? 'Arrow Storm!' : 'Vanguard Arrives!';
          if (theirs && e.id !== 'rally') this.pushAlert(e.x, label, 'danger');
          fx.ring(e.x, fy, e.id === 'rally' ? 140 : 100, col, 0.7, 4);
          fx.emit('glow', e.x, fy - 12, 24, { additive: true, color: col, speed: [40, 180], vy: -70, life: [0.45, 1.0], size: [2, 5] });
          fx.text(e.x, fy - 58, label, col, 17);
          fx.shake(0.24 * near(e.x));
          break;
        }
        case 'bannerWave': {
          const fy = laneY(e.z ?? 0.5) - 34;
          const col = teamColors(game, e.team).light;
          fx.ring(e.x, fy, 115, col, 0.55, 3.2);
          fx.emit('glow', e.x, fy, 14, { additive: true, color: '#ffe69c', speed: [30, 130], vy: -45, life: [0.4, 0.85], size: [2, 4] });
          if (e.team === 'player') fx.text(e.x, fy - 42, 'Raise the Standard!', '#ffe89c', 13);
          break;
        }
        case 'stakes': {
          const fy = laneY(0.5);
          fx.emit('dust', e.x, fy, 9, { color: game.map.haze, speed: [25, 95], vy: -30, life: [0.4, 0.8], size: [4, 8], grow: 10 });
          if (e.team === 'player') fx.text(e.x, fy - 38, 'Spiked Stakes', '#e6c88a', 12);
          break;
        }
        case 'repair': {
          const fy = laneY(0.45) - 24;
          fx.emit('spark', e.x, fy, 5, { additive: true, color: '#a8f0c6', speed: [25, 90], vy: -45, life: [0.25, 0.55], size: [1.3, 2.5] });
          break;
        }
        case 'parthian': {
          const fy = laneY(e.z ?? 0.5);
          if (e.from != null) {
            for (let k = 0; k <= 5; k++) fx.emit('dust', e.from + (e.x - e.from) * (k / 5), fy, 2, { color: game.map.haze, speed: [20, 75], vy: -18, life: [0.3, 0.6], size: [4, 8], grow: 9 });
          }
          fx.emit('spark', e.x, fy - 36, 7, { additive: true, color: '#ffe5a0', speed: [60, 180], life: [0.15, 0.3], size: [1.2, 2.2] });
          break;
        }
        case 'boltHit': {
          const u = game.unitMap.get(e.id);
          const y = laneY(u?.z ?? 0.5) - (e.y ?? 28) * depth(u?.z ?? 0.5);
          fx.emit('spark', e.x, y, e.skewer ? 14 : 9, { additive: true, color: '#ffe8a8', speed: [100, 320], life: [0.12, 0.3], size: [1.3, 2.6] });
          fx.ring(e.x, y, e.skewer ? 22 : 14, 'rgba(255,235,175,0.85)', 0.18, 2);
          if (e.skewer) fx.shake(0.16 * near(e.x));
          break;
        }
        case 'underAttack': {
          if (e.team === 'player') {
            const x = e.miners ? (game.mines[0]?.x ?? 420) : (game.teams.player.fortress?.x ?? 200);
            this.pushAlert(x, e.miners ? 'Miners under attack!' : 'Citadel under attack!', 'danger');
          }
          break;
        }
        case 'beaconThreat': {
          const bx = game.objective?.beacons?.[e.n]?.x;
          if (bx != null) this.pushAlert(bx, `Beacon ${e.n + 1} threatened!`, 'danger');
          break;
        }
        case 'boss': {
          const bu = game.unitMap.get(e.id);
          if (bu) this.pushAlert(bu.x, 'Enemy champion arrives!', 'gold');
          break;
        }
        case 'cavalryRaid':
          if (e.team !== (this.localTeam ?? 'player')) this.pushAlert(e.x, 'Enemy riders!', 'danger');
          break;
        case 'arrive': {
          const au = game.unitMap.get(e.id);
          if (au) this.pushAlert(au.x, 'Enemy commander arrives!', 'warn');
          break;
        }
        case 'reliefArrives': {
          this.pushAlert(game.width * 0.25, 'Enemy relief arriving!', 'danger');
          break;
        }
        case 'trenchHit': {
          const ty = laneY(0.5) - ridgeAt(game, e.x).h - 14;
          fx.emit('debris', e.x, ty, e.dtype === 'crush' || e.dtype === 'fire' ? 8 : 4, { color: '#7a5230', speed: [55, 190], life: [0.45, 0.9], size: [1.5, 3.6], g: 680, ground: laneY(0.6) - ridgeAt(game, e.x).h, angle: -Math.PI / 2, spread: 1.4 });
          if (e.dtype === 'crush' || e.dtype === 'fire') fx.emit('dust', e.x, ty + 8, 5, { color: game.map.haze, speed: [20, 80], life: [0.5, 0.9], size: [5, 10], grow: 12 });
          break;
        }
        case 'trenchBreached': {
          const ty = laneY(0.5) - ridgeAt(game, e.x).h - 10;
          fx.emit('debris', e.x, ty, 26, { color: '#7a5230', speed: [90, 290], life: [0.65, 1.3], size: [2, 5], g: 720, ground: laneY(0.7) - ridgeAt(game, e.x).h, angle: -Math.PI / 2, spread: 1.6 });
          fx.emit('dust', e.x, ty, 14, { color: game.map.haze, speed: [40, 150], life: [0.8, 1.5], size: [8, 16], grow: 20 });
          fx.ring(e.x, ty, 95, 'rgba(246, 214, 140, 0.85)', 0.55, 3.5);
          fx.text(e.x, ty - 56, 'Earthworks breached!', '#ffe29c', 17);
          fx.shake(0.36 * near(e.x));
          break;
        }
        case 'battlePhase': {
          fx.flash = Math.max(fx.flash, 0.16);
          fx.flashColor = e.storm ? '235,175,95' : '255,226,162';
          fx.shake(0.14);
          break;
        }
        case 'coastWarn': {
          this.pushAlert(e.x, 'Greek Fire incoming!', 'danger');
          break;
        }
        case 'coastVolley': {
          const rh = ridgeAt(game, e.x).h;
          const cy = laneY(0.5) - rh;
          for (const ox of [-42, 0, 42]) {
            fx.emit('flame', e.x + ox, cy - 6, 16, { additive: true, color: 'rgba(255,140,38,0.88)', speed: [40, 180], vy: -95, life: [0.35, 0.85], size: [2.5, 6.5] });
            fx.emit('smoke', e.x + ox, cy - 12, 6, { color: '#241e1a', speed: [12, 48], vy: -45, life: [1.0, 1.8], size: [8, 16], grow: 14 });
            fx.decal({ kind: 'scorch', x: e.x + ox, y: cy + 4, r: 34, life: 22 });
          }
          fx.ring(e.x, cy, e.r ?? 82, 'rgba(255, 130, 44, 0.9)', 0.5, 4);
          fx.shake(0.38 * near(e.x));
          break;
        }
        case 'coastTower': {
          const ty = laneY(0) - ridgeAt(game, e.x).h - 60;
          fx.ring(e.x, ty, 58, 'rgba(130, 232, 195, 0.85)', 0.55, 3);
          fx.text(e.x, ty - 28, `${e.name} seized!`, '#bdf4da', 15);
          break;
        }
        case 'coastSilenced': {
          const ty = laneY(0) - ridgeAt(game, e.x).h - 80;
          fx.ring(e.x, ty, 95, 'rgba(246, 214, 120, 0.9)', 0.65, 3.5);
          fx.text(e.x, ty - 26, 'Fire-ships driven off!', '#ffe49e', 17);
          fx.shake(0.2);
          break;
        }
        default:
          break;
      }
    }
  }

  pushAlert(x, label, kind = 'danger') {
    this.alerts ??= [];
    const existing = this.alerts.find((a) => a.label === label);
    if (existing) {
      existing.x = x;
      existing.until = this.now + 4.2;
      return;
    }
    this.alerts.push({ x, label, kind, until: this.now + 4.2 });
    if (this.alerts.length > 4) this.alerts.shift();
  }

  pickAlert(cssX, cssY) {
    for (const box of this.alertBoxes ?? []) {
      if (cssX >= box.x && cssX <= box.x + box.w && cssY >= box.y && cssY <= box.y + box.h) return box.worldX;
    }
    return null;
  }

  drawOffscreenAlerts(ctx, game) {
    this.alertBoxes = [];
    const alerts = (this.alerts ?? []).filter((a) => a.until > this.now);
    this.alerts = alerts;
    // Also auto-alert if an objective ward (ram/wagon/column) was just hit off-camera.
    const camL = this.cam.x;
    const camR = this.cam.x + this.view.w;
    for (const u of game.units) {
      if (u.team === 'player' && u.def.objective && game.time - u.lastHit < 1.5 && (u.x < camL || u.x > camR)) {
        this.pushAlert(u.x, `${u.def.name} under fire!`, 'danger');
      }
    }
    let leftY = 82;
    let rightY = 82;
    const v = this.view;
    ctx.save();
    // The labels keep a readable size on a phone, whose field is drawn small.
    const z = tpx(12) / 12;
    ctx.font = `700 ${12 * z}px "Reem Kufi", "Segoe UI", sans-serif`;
    for (const a of this.alerts) {
      if (a.x >= camL + 30 && a.x <= camR - 30) continue;
      const isLeft = a.x < camL + 30;
      const text = isLeft ? `◀  ${a.label}` : `${a.label}  ▶`;
      const tw = ctx.measureText(text).width + 20 * z;
      const bh = 22 * z;
      const bx = isLeft ? 14 : v.w - tw - 14;
      const by = isLeft ? leftY : rightY;
      if (isLeft) leftY += bh + 6; else rightY += bh + 6;
      const pulse = 0.78 + 0.22 * Math.sin(this.now * 7);
      ctx.globalAlpha = pulse * clamp((a.until - this.now) * 1.4, 0, 1);
      ctx.fillStyle = a.kind === 'gold' ? 'rgba(42, 28, 10, 0.88)' : 'rgba(54, 14, 12, 0.9)';
      ctx.strokeStyle = a.kind === 'gold' ? '#f2c14e' : '#ff6b4a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, tw, bh, 99);
      else ctx.rect(bx, by, tw, bh);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = a.kind === 'gold' ? '#fbe6ad' : '#ffd5c8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + tw / 2, by + bh / 2);
      // Record clickable hit box in CSS coordinates.
      const k = v.scale;
      this.alertBoxes.push({ x: bx * k, y: by * k, w: tw * k, h: bh * k, worldX: a.x });
    }
    ctx.restore();
  }

  // Naffat fire: the pot's flight leaves a streak of flame, then fire leaps from target to target.
  fireArc(pts, nearK, big = false) {
    const fx = this.fx;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const lift = i === 0 && !big ? 50 + Math.abs(x2 - x1) * 0.18 : 22;
      const n = 16;
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        const x = x1 + (x2 - x1) * t;
        const y = y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * lift;
        fx.emit('flame', x, y, 1, { additive: true, color: k % 3 ? 'rgba(255,140,40,0.75)' : 'rgba(255,225,130,0.85)', speed: [4, 20], vy: -18, life: [0.16 + t * 0.14, 0.28 + t * 0.18], size: [1.6, 3.6] });
      }
      if (i === 0) fx.emit('debris', x2, y2, big ? 10 : 5, { color: '#b5653a', speed: [60, 200], life: [0.4, 0.8], size: [1.4, 3], g: 700, ground: GROUND_Y + 6, angle: -Math.PI / 2, spread: 1.6 });
    }
    for (const [x, y] of pts.slice(1)) {
      fx.emit('flame', x, y, big ? 28 : 9, { additive: true, color: 'rgba(255,130,40,0.8)', speed: [30, big ? 170 : 90], vy: -60, life: [0.3, 0.75], size: [2, big ? 7 : 4] });
      fx.emit('glow', x, y, 1, { additive: true, color: 'rgba(255,150,60,0.55)', speed: [0, 0], life: [0.3, 0.3], size: [big ? 42 : 18, big ? 42 : 18] });
      fx.emit('smoke', x, y - 8, big ? 7 : 2, { color: '#2a2220', speed: [5, 25], vy: -30, life: [1.2, 2.1], size: [8, 16], grow: 12 });
    }
    if (big) {
      const [x] = pts[pts.length - 1];
      fx.decal({ kind: 'scorch', x, y: GROUND_Y + 6, r: 46, life: 20 });
      fx.ring(x, GROUND_Y + 4, 80, 'rgba(255,140,50,0.9)', 0.4, 4);
      fx.shake(0.22 * nearK);
    }
    fx.flash = Math.max(fx.flash, (big ? 0.22 : 0.08) * nearK);
    fx.flashColor = '255,190,120';
  }

  spawnBody(e) {
    const vis = this.vis.get(e.id);
    const fx = this.fx;
    const col = teamColors(this.game, e.team);
    const ground = laneY(e.z ?? 0.5);
    this.casualties = (this.casualties ?? 0) + 1;
    if (this.settings.gore && e.utype !== 'catapult' && e.utype !== 'ballista') {
      fx.emit('ink', e.x, ground - 26, 10, { color: '#5c0b12', speed: [60, 200], life: [0.5, 0.9], size: [1.4, 3], g: 600, drag: 0.6, ground: ground + rand(-2, 3), stain: true });
    }
    // Tumbling detached helmet, shield or blade on soldier death.
    if (e.utype !== 'catapult' && e.utype !== 'ballista' && e.utype !== 'elephant' && e.utype !== 'wagon' && e.utype !== 'ram') {
      const gear = e.utype === 'shield' || e.utype === 'sapper' ? 'shield' : (e.utype === 'lancer' || e.utype === 'cataphract' || e.utype === 'guard' || e.utype === 'horsearcher') ? 'helm' : e.utype === 'blade' || e.utype === 'mubariz' || e.utype === 'banner' ? (Math.random() < 0.5 ? 'shield' : 'blade') : null;
      if (gear) {
        fx.emit('gear', e.x, ground - 34, 1, {
          gear, accent: col.accent, speed: [85, 190], vy: -140, life: [1.2, 2.0], size: [5, 7], g: 760, drag: 0.5, ground: ground + 1,
          angle: -Math.PI / 2, spread: 1.1,
        });
      }
    }
    if (e.utype === 'catapult' || e.utype === 'ballista' || e.utype === 'wagon' || e.utype === 'ram') {
      fx.body(new Corpse(e.x, ground, e.facing, e.utype === 'ballista' ? 'ballista' : 'catapult', col.accent, e.z));
      fx.emit('debris', e.x, ground - 20, 18, { color: '#6e4b2c', speed: [80, 260], life: [0.8, 1.5], size: [2, 5], g: 700, ground, angle: -Math.PI / 2, spread: 1.4 });
      fx.emit('dust', e.x, ground, 8, { color: this.game.map.haze, speed: [20, 90], life: [0.7, 1.2], size: [6, 12], grow: 16 });
    }
    const mountKind = e.utype === 'lancer' ? (col.faction === 'persian' || col.faction === 'byzantine' || col.faction === 'nubian' || col.faction === 'carthage' || col.faction === 'khorasan' ? 'horse' : 'camel') : (e.utype === 'guard' || e.utype === 'horsearcher' || e.utype === 'cataphract') ? 'horse' : e.utype === 'rider' ? 'camel' : null;
    if (mountKind) fx.body(new Corpse(e.x, ground, e.facing, mountKind, col.accent, e.z, 1, vis?.coat));
    if (e.utype === 'elephant') {
      fx.body(new Corpse(e.x, ground, e.facing, 'elephant', col.accent, e.z));
      fx.emit('dust', e.x, ground, 16, { color: this.game.map.haze, speed: [30, 140], life: [0.8, 1.5], size: [8, 16], grow: 22 });
      fx.shake(0.4);
    }
    const J = vis?.joints;
    if (J && e.utype !== 'catapult' && e.utype !== 'ballista') {
      const big = e.utype === 'brute' || e.utype === 'warlord';
      fx.body(new Ragdoll(J, {
        vx: e.kx * (big ? 0.4 : 1), vy: e.ky * (big ? 0.4 : 1), ground: ground + rand(-1, 2), z: e.z,
        accent: col.accent, thick: big ? 1.3 : 1, weapon: WEAPON_DROP[e.utype] ? { ...WEAPON_DROP[e.utype] } : null,
        life: big ? 12 : 7,
        look: vis.jinn ? { jinn: vis.jinn, facing: e.facing }
          : vis.kit ? { kit: vis.kit, facing: e.facing, cap: mountKind || ['shield', 'mubariz', 'banner'].includes(e.utype) ? null : e.utype === 'miner' || e.utype === 'sapper' ? '#d9ccb0' : e.utype === 'storm' && col.faction === 'ember' ? '#43305a' : col.accent } : null,
      }));
      if (big) {
        fx.emit('dust', e.x, ground, 14, { color: this.game.map.haze, speed: [30, 140], life: [0.8, 1.5], size: [8, 16], grow: 22 });
        fx.shake(0.45);
      }
    }
    this.vis.delete(e.id);
  }

  getVis(u) {
    let vis = this.vis.get(u.id);
    if (!vis) {
      vis = newVis(u);
      // Units already on the field when the battle starts should not fade in.
      vis.born = this.game && u.born > 0.05 ? this.now : -9;
      this.vis.set(u.id, vis);
    }
    return vis;
  }

  // ---------------------------------------------------------------- camera

  updateCamera(dt, game, input) {
    const v = this.view;
    const controlled = game.teams.player.controlled != null ? game.unitMap.get(game.teams.player.controlled) : null;
    if (this.attract) {
      // Title-screen director: watch the fighting, else the army on the move. Who is swinging
      // changes every frame, so the shot is chosen only every few seconds, and only moves when
      // the action has drifted well away from the middle of the screen.
      this.attractHold = (this.attractHold ?? 0) - dt;
      if (this.attractHold <= 0) {
        this.attractHold = 2.5;
        const fighting = game.units.filter((u) => u.def.combat && !u.dead && u.atk);
        let focus = null;
        if (fighting.length >= 2) focus = fighting.reduce((s, u) => s + u.x, 0) / fighting.length;
        else {
          const movers = game.units.filter((u) => u.def.combat && !u.dead && u.moving > 10);
          if (movers.length) focus = movers.reduce((s, u) => s + u.x, 0) / movers.length;
        }
        const centre = this.cam.x + v.w / 2;
        if (focus != null && (this.attractFocus == null || Math.abs(focus - centre) > v.w * 0.16)) this.attractFocus = focus;
      }
      const f = this.attractFocus ?? game.width / 2;
      this.cam.target = f - v.w / 2 + Math.sin(this.now * 0.13) * 40;
    } else if (controlled) {
      if (input?.peekX != null) {
        this.cam.target = input.peekX - v.w / 2;
      } else {
        const wantAhead = controlled.facing * v.w * 0.12;
        this.cam.lookAhead = (this.cam.lookAhead ?? wantAhead) + (wantAhead - (this.cam.lookAhead ?? wantAhead)) * (1 - Math.exp(-dt * 2.8));
        this.cam.target = controlled.x - v.w * 0.5 + this.cam.lookAhead;
      }
    } else if (input?.pan) {
      this.cam.target += input.pan * dt * 900;
    }
    if (input?.jump != null) {
      this.cam.target = input.jump - v.w / 2;
      input.jump = null;
    }
    // Smooth camera zoom: user zoom (0.82x..1.22x) with gentle cinematic close-up during direct command & collapses.
    let targetZoom = this.attract || this.settings.reduceMotion ? 1 : (this.cam.userZoom ?? 1);
    if (!this.attract && !this.settings.reduceMotion) {
      if (controlled && input?.peekX == null) targetZoom = Math.max(targetZoom, 1.07);
      if (this.cinematicZoomUntil > this.now) targetZoom = Math.max(targetZoom, 1.13);
    }
    targetZoom = clamp(targetZoom, 0.82, 1.22);
    if (Math.abs((this.cam.zoom ?? 1) - targetZoom) > 0.0005) {
      this.cam.zoom = (this.cam.zoom ?? 1) + (targetZoom - (this.cam.zoom ?? 1)) * (1 - Math.exp(-Math.max(dt, 1 / 120) * 4.5));
      this.applyZoomView();
    }
    // Exponentially decay directional camera impact kicks.
    if (dt > 0) {
      const dk = Math.exp(-dt * 12);
      this.cam.kickX *= dk;
      this.cam.kickY *= dk;
      this.cam.kickRot *= dk;
    }

    const lo = -60;
    const hi = game.width - v.w + 60;
    this.cam.target = hi < lo ? (game.width - v.w) / 2 : clamp(this.cam.target, lo, hi);
    if (this.attract) {
      // A slow dolly: the camera's speed changes only gently (capped acceleration and speed),
      // so it eases into and out of every move instead of lurching when the shot changes.
      const gap = this.cam.target - this.cam.x;
      const want = clamp(gap * 0.9, -260, 260);
      const v0 = this.cam.v ?? 0;
      const v1 = v0 + clamp(want - v0, -170 * dt, 170 * dt);
      this.cam.v = v1;
      this.cam.x += v1 * dt;
      if (hi >= lo && (this.cam.x < lo || this.cam.x > hi)) {
        this.cam.x = clamp(this.cam.x, lo, hi);
        this.cam.v = 0;
      }
      return;
    }
    const k = 1 - Math.exp(-dt * (controlled ? 6 : 10));
    this.cam.x += (this.cam.target - this.cam.x) * k;
  }

  // ---------------------------------------------------------------- draw

  render(game, dt, input) {
    TEXT_MIN.px = 12 / (this.view.scale || 1);
    this.now += dt;
    this.fx.frozen = !(dt > 0);
    this.fx.budget = this.settings.reduceMotion ? 0.5 : this.settings.lowFx ? 0.6 : 1;
    // Forget the drawing state of soldiers who left the field without dying (withdrawn
    // commanders, sheltered relief, scripted exits); deaths already clear theirs.
    this.visSweep = (this.visSweep ?? 0) - dt;
    if (this.visSweep <= 0) {
      this.visSweep = 3;
      for (const id of this.vis.keys()) if (!game.unitMap.has(id)) this.vis.delete(id);
    }
    const ctx = this.ctx;
    const v = this.view;
    this.updateCamera(dt, game, input);
    this.fx.update(dt);
    this.updateWeather(dt, game);
    this.updateFortSmoke(dt, game);

    // Smooth multi-frequency layered noise + directional kick + subtle rotational jolt.
    const shakePref = this.attract || this.settings.reduceMotion ? 0 : Math.max(0, Math.min(1, Number(this.settings.shake) || 0));
    const shake = shakePref * this.fx.trauma * this.fx.trauma;
    const st = this.now * 26;
    const nx = Math.sin(st) * 0.55 + Math.sin(st * 2.13 + 1.7) * 0.3 + Math.sin(st * 3.71 + 4.1) * 0.15;
    const ny = Math.cos(st * 1.17 + 0.9) * 0.55 + Math.sin(st * 2.41 + 3.2) * 0.3 + Math.cos(st * 3.93) * 0.15;
    const nr = Math.sin(st * 1.47 + 2.1) * 0.65 + Math.cos(st * 2.83) * 0.35;
    const sx = shake * nx * 13 + (this.cam.kickX ?? 0) * shakePref;
    const sy = shake * ny * 8 + (this.cam.kickY ?? 0) * shakePref;
    const rot = shake * nr * 0.006 + (this.cam.kickRot ?? 0) * shakePref;
    const k = v.scale * v.dpr;
    const camX = this.cam.x;
    const alpha = clamp(game.acc / STEP, 0, 1);

    const top = this.effTop;
    const setWorldTransform = (tx, ty) => {
      if (Math.abs(rot) > 1e-4) {
        const cx = this.canvas.width * 0.5;
        const cy = this.canvas.height * 0.5;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        ctx.setTransform(c * k, s * k, -s * k, c * k, cx + (tx * k - cx) * c - (ty * k - cy) * s, cy + (tx * k - cx) * s + (ty * k - cy) * c);
      } else {
        ctx.setTransform(k, 0, 0, k, tx * k, ty * k);
      }
    };
    ctx.setTransform(k, 0, 0, k, 0, -top * k);
    ctx.imageSmoothingEnabled = true;
    this.drawSky(ctx, game, camX);
    this.drawSkyExtras(ctx, game, camX);

    setWorldTransform(-camX + sx, sy - top);
    this.drawGround(ctx, camX);
    drawCoastHorizon(ctx, game, this.now, HORIZON_Y, camX, v.w);
    drawRidges(ctx, game, this.now, laneY, camX, camX + v.w);
    drawBackProps(ctx, this.props.back, camX, v.w, this.now, game.map);
    this.drawWarCamps(ctx, game);
    this.fx.wear.draw(ctx, camX, camX + v.w);
    this.fx.drawDecals(ctx, camX, camX + v.w);
    drawMud(ctx, game, this.now, laneY, this.floodAt);
    this.drawHazards(ctx, game, camX, camX + v.w, dt);
    this.drawWaystation(ctx, game, camX, camX + v.w);
    this.drawMines(ctx, game, camX, camX + v.w, dt);
    for (const team of ['player', 'enemy']) this.drawFort(ctx, game, team, camX, camX + v.w);
    this.drawBanners(ctx, game);
    drawObjectiveField(ctx, game, this.now, laneY, teamColors);
    drawMissionField(ctx, game, this.now, laneY, teamColors, this.fx, dt, camX, camX + v.w);
    drawTrenches(ctx, game, this.now, laneY, teamColors, camX, camX + v.w);

    // Gather depth-sorted drawables.
    const items = [];
    for (const u of game.units) {
      if (u.sheltered) continue;
      const x = u.px + (u.x - u.px) * alpha;
      if (x < camX - 140 || x > camX + v.w + 140) {
        stepVis(this.getVis(u), u, dt);
        continue;
      }
      // Heroes are always drawn over everyone else.
      items.push({ z: u.z + (HERO_TYPES.includes(u.type) ? 5 : 0), u, x });
    }
    for (const b of this.fx.bodies) {
      const bx = b.pts ? b.pts.hip.x : b.x;
      if (bx < camX - 120 || bx > camX + v.w + 120) continue;
      items.push({ z: (b.z ?? 0.5) - 0.001, body: b });
    }
    items.sort((a, b) => a.z - b.z);

    // Shadows first (batched into one fill).
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    for (const it of items) {
      if (!it.u) continue;
      const s = depth(it.u.z);
      const rx = Math.max(9, it.u.def.hw) * s * 1.2;
      const sy0 = laneY(it.u.z) - ridgeAt(game, it.x).h + 1;
      ctx.moveTo(it.x + rx, sy0);
      ctx.ellipse(it.x, sy0, rx, 3 * s, 0, 0, TAU);
    }
    ctx.fill();
    // Team markers: solid arc for player, dashed for enemy, batched into 2 strokes.
    if (this.settings.markers !== false) {
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.55;
      const pCol = teamColors(game, 'player').accent;
      const eCol = teamColors(game, 'enemy').accent;
      ctx.strokeStyle = pCol;
      ctx.beginPath();
      for (const it of items) {
        const u = it.u;
        if (!u || u.team !== 'player' || !u.def.combat || u.def.objective) continue;
        const s = depth(u.z);
        const rx = Math.max(9, u.def.hw) * s * 1.15;
        const ry = 3.2 * s;
        const sy0 = laneY(u.z) - ridgeAt(game, it.x).h + 1;
        ctx.moveTo(it.x + rx * Math.cos(0.15 * Math.PI), sy0 + ry * Math.sin(0.15 * Math.PI));
        ctx.ellipse(it.x, sy0, rx, ry, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      }
      ctx.stroke();
      ctx.strokeStyle = eCol;
      ctx.setLineDash([3, 2.4]);
      ctx.beginPath();
      for (const it of items) {
        const u = it.u;
        if (!u || u.team !== 'enemy' || !u.def.combat || u.def.objective) continue;
        if (hiddenInDark(game, u)) continue;
        const s = depth(u.z);
        const rx = Math.max(9, u.def.hw) * s * 1.15;
        const ry = 3.2 * s;
        const sy0 = laneY(u.z) - ridgeAt(game, it.x).h + 1;
        ctx.moveTo(it.x + rx * Math.cos(0.15 * Math.PI), sy0 + ry * Math.sin(0.15 * Math.PI));
        ctx.ellipse(it.x, sy0, rx, ry, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    const ctrlId = game.teams.player.controlled;
    // How near the soldiers are: on a phone's small field, folds and stitches are left out. In a
    // crowd each one is repainted every other frame (every third in a great battle) and his
    // picture carried between; nobody can see the difference, and a phone can keep up.
    const px = ctx.getTransform().a;
    this.fine = px >= 0.95;
    this.frame = (this.frame ?? 0) + 1;
    this.sheetPx = px;
    const soldiers = items.length;
    const crowd = soldiers > 64 ? 3 : soldiers > 16 ? 2 : 0;
    for (const it of items) {
      if (it.body) {
        it.body.draw(ctx);
        continue;
      }
      const u = it.u;
      const vis = this.getVis(u);
      const frozen = (vis.hitstop ?? 0) > 0;
      if (frozen) vis.hitstop = Math.max(0, vis.hitstop - dt);
      stepVis(vis, u, frozen ? 0 : dt);
      const rh = ridgeAt(game, it.x).h;
      const fy = laneY(u.z) - rh;
      const s = depth(u.z);
      if (u.id === ctrlId || (this.hover && this.hover.id === u.id)) this.drawRing(ctx, u, it.x, fy, s, u.id === ctrlId);
      else if (HERO_TYPES.includes(u.type)) this.drawHeroRing(ctx, u, it.x, fy, s);
      if ((u.def.bannerAura || u.veteran?.trait === 'guard') && !hiddenInDark(game, u)) {
        const r = u.def.bannerAura ?? 130;
        const bCol = teamColors(game, u.team);
        ctx.save();
        ctx.strokeStyle = u.team === 'player' ? 'rgba(242,193,78,0.42)' : bCol.accent;
        ctx.globalAlpha = (u.team === 'player' ? 0.52 : 0.28) + Math.sin(this.now * 3.5 + u.id) * 0.1;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.ellipse(it.x, laneY(0.5), r, 15, 0, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      if (u.def.objective) {
        // Mission units: wagons, columns, captives and rams have drawings of their own.
        drawObjectiveUnit(ctx, u, it.x, fy, s, this.now, vis, teamColors(game, u.team));
        if (vis.stuckArrows?.length) {
          ctx.save();
          ctx.translate(it.x, fy);
          ctx.scale((u.facing || 1) * s, s);
          ctx.lineWidth = 1.4;
          for (const sa of vis.stuckArrows) {
            ctx.strokeStyle = '#241d17';
            ctx.beginPath();
            ctx.moveTo(sa.lx, sa.ly);
            ctx.lineTo(sa.lx - Math.cos(sa.ang) * 12, sa.ly - Math.sin(sa.ang) * 12);
            ctx.stroke();
          }
          ctx.restore();
        }
        continue;
      }
      const fac = teamColors(game, u.team).faction;
      const cloth = fac !== 'persian' && fac !== 'byzantine' && fac !== 'carthage' && fac !== 'khorasan';
      if (vis.joints && ((cloth && (u.type === 'blade' || u.type === 'lancer')) || u.type === 'rider' || u.type === 'guard' || u.def.hero || u.def.commander)) {
        this.drawScarf(ctx, u, vis, frozen ? 0 : dt, it.x, !!(u.def.hero || u.def.commander));
      }
      const born = this.now - vis.born;
      const dodge = (u.dodgeT ?? 0) > 0;
      if (dodge) {
        drawUnit(ctx, u, vis, it.x - (u.dodgeDir || -u.facing) * 14, fy, s, this.now, game, { alpha: 0.28, noRim: true });
      }
      const plain = born >= 0.3 && !dodge && u.id !== ctrlId && this.hover?.id !== u.id;
      const J = plain && crowd ? this.drawFromSheet(ctx, u, vis, it.x, fy, s, game, crowd)
        : drawUnit(ctx, u, vis, it.x, fy, s, this.now, game, { fine: this.fine, alpha: born < 0.3 ? born / 0.3 : dodge ? 0.78 : undefined });
      if (J) vis.joints = J;
      // Draw arrows stuck in braced shields or War Elephants so they move with the fighter.
      if (vis.stuckArrows?.length) {
        ctx.save();
        ctx.translate(it.x, fy);
        ctx.scale((u.facing || 1) * s, s);
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.4;
        for (const sa of vis.stuckArrows) {
          const ex = sa.lx - Math.cos(sa.ang) * 12;
          const ey = sa.ly - Math.sin(sa.ang) * 12;
          ctx.strokeStyle = '#241d17';
          ctx.beginPath();
          ctx.moveTo(sa.lx, sa.ly);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.fillStyle = '#e7ddc4';
          ctx.fillRect(ex - 1.3, ey - 1.3, 2.6, 2.6);
        }
        ctx.restore();
      }
      // Footfall & hoof dust synced to stride crossings.
      if (dt > 0 && vis.spd > 15 && !frozen) {
        const strideIdx = Math.floor(vis.walk / Math.PI);
        if (vis.lastStride != null && strideIdx !== vis.lastStride) {
          if (u.def.beast || u.type === 'brute' || u.type === 'warlord') {
            this.fx.emit('dust', it.x, fy + 1, 3, { color: game.map.haze, speed: [15, 55], vy: -14, life: [0.45, 0.85], size: [5, 11], grow: 12 });
            if (u.def.beast) this.fx.shake(0.03 * clamp(1 - Math.abs(it.x - (camX + v.w / 2)) / v.w, 0, 1));
          } else if ((u.def.charge || u.def.mount) && vis.spd > 85) {
            this.fx.emit('dust', it.x - (u.facing || 1) * 10, fy + 1, 2, { color: game.map.haze, speed: [22, 75], vy: -18, angle: (u.facing || 1) > 0 ? Math.PI : 0, spread: 0.55, life: [0.35, 0.7], size: [4, 9], grow: 11 });
            if ((u.chargeT ?? 0) >= (u.def.charge?.ready ?? 9) * 0.7) this.fx.wear.stamp({ kind: 'hoof', x: it.x, y: fy + 1, r: 5 });
          } else if (!this.settings.lowFx && vis.spd > 45 && Math.random() < 0.35) {
            this.fx.emit('dust', it.x, fy + 1, 1, { color: game.map.haze, speed: [8, 28], vy: -10, life: [0.28, 0.5], size: [2.5, 5], grow: 6 });
          }
        }
        vis.lastStride = strideIdx;
      }
      if ((u.parryT ?? 0) > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,228,130,0.92)';
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        const a0 = u.facing > 0 ? -0.9 : Math.PI - 0.9;
        ctx.arc(it.x + u.facing * 8 * s, fy - u.def.height * 0.52 * s, 20 * s, a0, a0 + 1.8);
        ctx.stroke();
        ctx.restore();
      }
      if ((u.drawT ?? 0) > 0.12) {
        const frac = clamp((u.drawT - 0.12) / 0.43, 0, 1);
        const gx = J?.hN?.x ?? (it.x + u.facing * 10 * s);
        const gy = J?.hN?.y ?? (fy - u.def.height * 0.55 * s);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = frac >= 1 ? 'rgba(255,225,110,0.95)' : 'rgba(240,193,75,0.65)';
        ctx.lineWidth = frac >= 1 ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.arc(gx, gy, (6 + (1 - frac) * 10) * s, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      if (u.type === 'blade' || u.type === 'mubariz' || u.def.hero || u.def.commander) this.trackTrail(ctx, u, vis, J);
      if (game.feat?.mud) mudSplash(game, u, it.x, fy, this.fx, dt);
      if (u.burnT > 0 && rate(0.85, dt)) this.fx.emit('flame', it.x + rand(-6, 6), fy - rand(10, 40) * s, 1, { additive: true, color: 'rgba(255,130,40,0.7)', speed: [5, 20], vy: -40, life: [0.25, 0.5], size: [1.5, 3] });
      if (u.buffT > 0 && rate(0.3, dt)) this.fx.emit('glow', it.x + rand(-6, 6), fy - rand(5, 40) * s, 1, { additive: true, color: 'rgba(255,80,40,0.5)', speed: [5, 15], vy: -30, life: [0.4, 0.7], size: [2, 3] });
      if ((u.riposteT ?? 0) > 0 && rate(0.45, dt)) this.fx.emit('spark', it.x + rand(-8, 8), fy - rand(18, 42) * s, 1, { additive: true, color: '#ffe89c', speed: [10, 40], vy: -35, life: [0.16, 0.3], size: [1.2, 2.2] });
    }

    drawChains(ctx, game, this.now, laneY, depth, alpha, camX, camX + v.w);
    this.drawProjectiles(ctx, game, alpha, camX, camX + v.w, dt);
    this.fx.drawParticles(ctx, camX, camX + v.w);
    this.fx.drawAdditive(ctx, camX, camX + v.w);
    this.drawDynamicLight(ctx, game, camX, camX + v.w);
    this.drawForeground(ctx, game, camX, v.w);
    drawDarkness(ctx, game, camX, v, top, this.now, laneY, this, FORT_BASE);
    drawNightLights(ctx, game, this.now, laneY, depth, alpha, camX, camX + v.w);

    // Screen space.
    ctx.setTransform(k, 0, 0, k, 0, 0);
    this.drawAtmosphere(ctx, game, camX);
    this.drawWeather(ctx, game, dt);
    this.drawGrade(ctx, game);

    // Overlays in world space, above the grade.
    setWorldTransform(-camX + sx, sy - top);
    this.drawCommandOverlays(ctx, game, ctrlId, input);
    this.drawBars(ctx, game, items, ctrlId);
    this.fx.drawTexts(ctx);

    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (this.fx.flash > 0 && !this.settings.calmFlash && !this.attract) {
      ctx.fillStyle = `rgba(${this.fx.flashColor},${this.fx.flash * 0.6})`;
      ctx.fillRect(0, 0, v.w, v.h);
    }
    const ff = this.fortFx.player;
    if (!this.attract && !this.settings.calmFlash && ff && this.now - ff.hitAt < 1.2 && game.status === 'playing') {
      const a = (1 - (this.now - ff.hitAt) / 1.2) * 0.35;
      if (!this._hitVig) {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 128;
        const g = c.getContext('2d');
        const gr = g.createRadialGradient(128, 64, 58, 128, 64, 179);
        gr.addColorStop(0, 'rgba(200,20,10,0)');
        gr.addColorStop(1, 'rgba(200,20,10,1)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 128);
        this._hitVig = c;
      }
      ctx.globalAlpha = a;
      ctx.drawImage(this._hitVig, 0, 0, v.w, v.h);
      ctx.globalAlpha = 1;
    }
    if (!this.attract && game.status === 'playing') this.drawOffscreenAlerts(ctx, game);

    // Optional thin WebGL2 post-process pass (filmic bloom, heat shimmer, paper grain, impact punch).
    const usePost = !!(this.settings.postFx !== false && !this.settings.lowFx && !this.settings.reduceMotion && this.postfx?.supported);
    if (this.postfx.enabled !== usePost) this.postfx.setEnabled(usePost);
    if (usePost) {
      const heats = [];
      for (const h of game.hazards ?? []) {
        if (heats.length >= 8) break;
        if (h.kind === 'stakes') continue;
        const su = (h.x - camX) / v.w;
        if (su < -0.15 || su > 1.15) continue;
        heats.push([su, (laneY(0.5) - top) / v.h, h.r / v.w, clamp(h.t, 0, 1)]);
      }
      for (const tid of ['player', 'enemy']) {
        if (heats.length >= 8) break;
        const f = game.teams[tid].fortress;
        if (!f || f.stage < 2) continue;
        const su = (f.x - camX) / v.w;
        if (su < -0.25 || su > 1.25) continue;
        heats.push([su, (FORT_BASE - 90 - top) / v.h, 110 / v.w, 0.35 + f.stage * 0.14]);
      }
      for (const p of this.props.back ?? []) {
        if (heats.length >= 8) break;
        if (p.kind !== 'vent') continue;
        const su = (p.x - camX) / v.w;
        if (su < -0.1 || su > 1.1) continue;
        heats.push([su, (p.y - top) / v.h, (55 * p.s) / v.w, 0.75]);
      }
      this.postfx.render({
        time: this.now,
        trauma: this.settings.calmFlash ? 0 : shakePref * this.fx.trauma,
        bloom: 0.42,
        grain: 0.02,
        heats,
      });
    }
  }

  drawSky(ctx, game, camX) {
    const v = this.view;
    const img = this.images[game.map.art];
    if (!img) {
      ctx.fillStyle = '#1a2026';
      ctx.fillRect(0, 0, v.w, VIEW_H);
      return;
    }
    const aspect = img.width / img.height;
    let H = HORIZON_Y / game.map.horizon;
    let W = H * aspect;
    const range = Math.max(1, game.width + 120 - v.w);
    let f = clamp((W - v.w) / range, 0, 0.3);
    if (W < v.w + range * 0.06) {
      W = v.w + range * 0.06;
      H = W / aspect;
      f = 0.06;
    }
    const y0 = HORIZON_Y - game.map.horizon * H;
    const x0 = -(camX + 60) * f;
    // Cap the offscreen sky cache to the source image's resolution so Retina displays never
    // allocate huge (>4096px) textures while still baking the horizon haze once.
    const k = v.scale * v.dpr;
    const cw = Math.min(img.width, Math.ceil(W * k));
    const ch = Math.min(img.height, Math.ceil(H * k));
    const key = `${game.map.art}|${cw}|${ch}|${game.map.haze}`;
    if (this.skyCache?.key !== key) {
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, cw, ch);
      const sy = ch / H;
      const hy0 = (HORIZON_Y - 80 - y0) * sy;
      const grad = g.createLinearGradient(0, hy0, 0, hy0 + 90 * sy);
      const [r, gg, b] = hexToRgb(game.map.haze);
      grad.addColorStop(0, `rgba(${r},${gg},${b},0)`);
      grad.addColorStop(1, `rgba(${r},${gg},${b},0.35)`);
      g.fillStyle = grad;
      g.fillRect(0, hy0, cw, 90 * sy);
      this.skyCache = { key, c };
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.skyCache.c, Math.round(x0 * k), Math.round((y0 - this.top) * k), Math.ceil(W * k), Math.ceil(H * k));
    ctx.restore();
  }

  // Multi-plane living sky: drifting high clouds, circling hawks over battlegrounds,
  // and animated river/marsh horizon specular shimmer.
  drawSkyExtras(ctx, game, camX) {
    if (this.settings.lowFx) return;
    const v = this.view;
    const dark = game.feat?.dark ?? 0;
    const bl = biomeLight(game.map, dark);
    // 1. Slow drifting high clouds (0.18x parallax).
    if (!bl.night && !this.settings.reduceMotion) {
      const cs = this.glow('cloudwisp', 'rgba(255,244,225,0.75)', 'rgba(255,244,225,0)');
      const span = v.w + 760;
      ctx.save();
      ctx.globalAlpha = game.map.props === 'snow' ? 0.14 : 0.1;
      for (let i = 0; i < 4; i++) {
        const cx = ((((i * 410 + this.now * (5 + i * 1.8) - camX * 0.18) % span) + span) % span) - 360;
        const cy = 62 + (i % 3) * 44;
        ctx.drawImage(cs, cx - 180, cy - 34, 360, 68);
      }
      ctx.restore();
    }
    // 2. Circling hawks / vultures (0.45x parallax), gathering as casualties mount.
    if (!bl.night && game.weather !== 'blizzard' && game.weather !== 'rain') {
      const birds = Math.min(5, 2 + Math.floor((this.casualties ?? 0) / 14));
      const baseSpan = v.w + 300;
      ctx.save();
      ctx.strokeStyle = 'rgba(28,22,18,0.62)';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      for (let i = 0; i < birds; i++) {
        const a = this.now * (0.28 + i * 0.06) + i * 1.7;
        const anchor = ((((game.width * 0.5 + (i - 2) * 260) - camX * 0.45) % baseSpan) + baseSpan) % baseSpan - 120;
        const bx = anchor + Math.cos(a) * (75 + i * 18);
        const by = 110 + (i % 3) * 32 + Math.sin(a) * 14;
        const flap = Math.sin(this.now * (4.2 + i * 0.4) + i * 2) * 3;
        const w = 5.5 + (i % 2) * 2;
        ctx.beginPath();
        ctx.moveTo(bx - w, by + flap);
        ctx.quadraticCurveTo(bx - w * 0.45, by - 2.5, bx, by);
        ctx.quadraticCurveTo(bx + w * 0.45, by - 2.5, bx + w, by + flap);
        ctx.stroke();
      }
      ctx.restore();
    }
    // 3. Horizon water specular shimmer on river & marsh maps.
    if (bl.water && !bl.night) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,240,195,0.34)';
      ctx.lineWidth = 1.2;
      const wy = HORIZON_Y - 12;
      for (let i = 0; i < 16; i++) {
        const sx = ((((i * 118 + Math.sin(this.now * 0.9 + i * 2.1) * 14 - camX * 0.22) % (v.w + 120)) + (v.w + 120)) % (v.w + 120)) - 60;
        const sy = wy + (i % 4) * 4.5;
        const len = 10 + Math.sin(this.now * 3.1 + i * 1.7) * 6;
        ctx.globalAlpha = 0.14 + Math.max(0, Math.sin(this.now * 2.4 + i * 1.9)) * 0.26;
        ctx.beginPath();
        ctx.moveTo(sx - len, sy);
        ctx.lineTo(sx + len, sy);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawGround(ctx, camX) {
    const t = this.groundTile;
    const start = Math.floor(camX / t.w) * t.w;
    for (let x = start; x < camX + this.view.w + t.w; x += t.w) {
      ctx.drawImage(t.canvas, x, GROUND_TOP, t.w + 0.5, t.h);
    }
  }

  drawMines(ctx, game, x0 = -Infinity, x1 = Infinity, dt = 1 / 60) {
    const host = ['#8d7f6f', '#6e6258'];
    game.mines.forEach((m, i) => {
      if (m.x < x0 - 140 || m.x > x1 + 140) return;
      const shape = this.mineShapes[i];
      const y = laneY(0.02) + 4 - ridgeAt(game, m.x).h;
      const frac = clamp(m.gold / m.max, 0, 1);
      if (this.drawMineSprite(ctx, m, i, shape, frac, y, dt)) return;
      ctx.save();
      ctx.translate(m.x, y);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (m.rich && frac > 0) {
        ctx.globalAlpha = 0.2 * frac;
        ctx.drawImage(this.glow('gold', 'rgba(255,210,110,1)', 'rgba(255,210,110,0)'), -70, -84, 140, 140);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 1, shape.width * 0.62, 6, 0, 0, TAU);
      ctx.fill();
      // Rubble from the digging grows as the gold goes.
      for (const p of shape.rubble) {
        if (frac > p.at) continue;
        ctx.fillStyle = '#6d655c';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.s * 1.3, p.s * 0.7, 0, 0, TAU);
        ctx.fill();
      }
      // Host rock.
      for (const rk of shape.rocks) {
        ctx.beginPath();
        rk.pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
        ctx.fillStyle = rk.quartz ? '#e2ddd2' : host[rk.tone] ?? host[0];
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        // Lit top facet.
        const [a, b, c] = rk.pts;
        if (c) {
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.lineTo(c[0], c[1]);
          ctx.lineTo((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 3);
          ctx.closePath();
          ctx.fillStyle = 'rgba(255,240,215,0.2)';
          ctx.fill();
        }
      }
      // Strata lines for the seam.
      if (shape.style === 'seam') {
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1;
        for (let k = 1; k <= 3; k++) {
          ctx.beginPath();
          ctx.moveTo(-shape.width / 2 + 3, -k * 6.5 + 2);
          ctx.lineTo(shape.width / 2 - 3, -k * 6.5 + 3);
          ctx.stroke();
        }
      }
      // Veins: gold while they last, then a dull spent scar.
      for (const v of shape.veins) {
        const live = frac > v.at;
        ctx.beginPath();
        v.pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.lineWidth = v.w + 1.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.lineWidth = v.w;
        ctx.strokeStyle = live ? '#f2c14e' : '#7d6d55';
        ctx.stroke();
        if (live) {
          ctx.lineWidth = Math.max(0.6, v.w * 0.35);
          ctx.strokeStyle = '#fff1b0';
          ctx.stroke();
        }
      }
      // Gold-bearing crystals.
      for (const c of shape.crystals) {
        const live = frac > c.at;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.a);
        ctx.beginPath();
        ctx.moveTo(0, -c.h);
        ctx.lineTo(c.w, -c.h * 0.35);
        ctx.lineTo(c.w * 0.6, 0);
        ctx.lineTo(-c.w * 0.6, 0);
        ctx.lineTo(-c.w, -c.h * 0.35);
        ctx.closePath();
        if (live) {
          const g = ctx.createLinearGradient(-c.w, -c.h, c.w, 0);
          g.addColorStop(0, '#fff2b0');
          g.addColorStop(0.45, '#f2c14e');
          g.addColorStop(1, '#a8731d');
          ctx.fillStyle = g;
        } else ctx.fillStyle = '#8f877a';
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.restore();
      }
      // Cracks open as the deposit is worked.
      ctx.strokeStyle = 'rgba(12,10,8,0.8)';
      ctx.lineWidth = 1.1;
      for (const k of shape.cracks) {
        if (frac > k.at) continue;
        ctx.beginPath();
        k.pts.forEach(([px, py], n) => (n ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.stroke();
      }
      // Loose nuggets.
      for (const n of shape.nuggets) {
        if (frac <= n.at) continue;
        ctx.beginPath();
        ctx.moveTo(n.x - n.s, n.y);
        ctx.lineTo(n.x - n.s * 0.4, n.y - n.s * 1.1);
        ctx.lineTo(n.x + n.s * 0.8, n.y - n.s * 0.7);
        ctx.lineTo(n.x + n.s, n.y + n.s * 0.2);
        ctx.closePath();
        ctx.fillStyle = '#f2c14e';
        ctx.fill();
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      // Worked out: an abandoned pick left in the rock.
      if (frac <= 0) {
        line2(ctx, [[shape.width * 0.18, -16], [shape.width * 0.3, -32]], 2, '#5a3d20');
        line2(ctx, [[shape.width * 0.3 - 6, -30], [shape.width * 0.3 + 7, -34]], 2.4, '#8f969e');
      }
      ctx.restore();
      if (frac > 0 && rate((m.rich ? 0.06 : 0.025) * (0.4 + frac), dt)) {
        this.fx.emit('glow', m.x + rand(-shape.width * 0.35, shape.width * 0.35), y - rand(4, 22), 1, { additive: true, color: 'rgba(255,220,120,0.7)', speed: [0, 8], vy: -8, life: [0.4, 0.8], size: [1, 2] });
      }
    });
  }

  // The painted deposit: full of gold, half worked (chisel scars, chips at the foot), then spent
  // (cracked, rubble, an abandoned pick). Neighbouring stages cross-fade as the gold runs out.
  drawMineSprite(ctx, m, i, shape, frac, y, dt = 1 / 60) {
    const [full, worked, spent] = DEPOSIT_STAGES.map((st) => art(depositPath(shape.style, st)));
    if (!full || !worked || !spent) return false;
    const W = shape.width * (m.rich ? 1.45 : 1.32);
    ctx.save();
    ctx.translate(m.x, y);
    if (m.rich && frac > 0) {
      ctx.globalAlpha = 0.22 * frac;
      ctx.drawImage(this.glow('gold', 'rgba(255,210,110,1)', 'rgba(255,210,110,0)'), -80, -98, 160, 160);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 1, W * 0.5, 6, 0, 0, TAU);
    ctx.fill();
    if (i % 2) ctx.scale(-1, 1);
    const draw = (img, a) => {
      if (a <= 0) return;
      const h = (W * img.height) / img.width;
      ctx.globalAlpha = a;
      ctx.drawImage(img, -W / 2, -h + 3, W, h);
    };
    if (frac > 0.62) draw(full, 1);
    else if (frac > 0.46) {
      draw(worked, 1);
      draw(full, (frac - 0.46) / 0.16);
    } else if (frac > 0.1) draw(worked, 1);
    else if (frac > 0) {
      draw(spent, 1);
      draw(worked, frac / 0.1);
    } else draw(spent, 1);
    ctx.restore();
    if (frac > 0 && rate((m.rich ? 0.07 : 0.03) * (0.4 + frac), dt)) {
      this.fx.emit('glow', m.x + rand(-W * 0.32, W * 0.32), y - rand(6, W * 0.32), 1, { additive: true, color: 'rgba(255,220,120,0.75)', speed: [0, 8], vy: -8, life: [0.4, 0.8], size: [1, 2.2] });
    }
    return true;
  }

  drawFort(ctx, game, teamId, x0 = -Infinity, x1 = Infinity) {
    const fort = game.teams[teamId].fortress;
    if (!fort) return;
    const box = this.fortBox(game, teamId);
    const { img, w, h } = box;
    let { x, y } = box;
    if (x + w < x0 - 80 || x > x1 + 80) return;
    const ff = this.fortFx[teamId];
    const dmg = this.fortDamage(teamId, img, w, h);
    const frac = fort.hp / fort.maxHp;
    const stage = stageOf(frac);
    if (this.now - ff.hitAt < 0.12) x += rand(-1.5, 1.5) * (1 + stage * 0.4);
    if (dmg) {
      if (!fort.alive && ff.destroyedAt != null) {
        const t = this.now - ff.destroyedAt;
        dmg.drawCollapse(ctx, x, y, t, FORT_BASE);
        this.drawRubble(ctx, fort.x, w, teamId, clamp(t / 1.8, 0, 1), dmg.stone);
        for (const f of dmg.firesAt(4, true)) drawFire(ctx, x + f.u * w, y + f.v * h, this.now, f.size * clamp(1.4 - t / 30, 0.4, 1), f.seed);
        return;
      }
      const flash = this.now - ff.hitAt < 0.09 ? 0.22 : 0;
      dmg.draw(ctx, x, y, stage, flash);
      if (teamId === 'player' && box.own) this.drawCitadelBanners(ctx, x, y, w, h, stage);
      if (game.teams[teamId].research.done.has('walls')) this.drawRamparts(ctx, x, w, teamId, game);
      if (teamId === 'enemy' && this.surrendered) drawSurrender(ctx, { x, y, w, h }, this.now);
      for (const f of dmg.firesAt(stage, false)) drawFire(ctx, x + f.u * w, y + f.v * h, this.now, f.size * (0.7 + (stage - f.stage) * 0.25), f.seed);
      this.drawStuckArrows(ctx, teamId);
      return;
    }
    // Fallback while the sprite loads (or if it cannot be read): plain drawing and a sink.
    let tilt = 0;
    if (!fort.alive && ff.destroyedAt != null) {
      const e = clamp((this.now - ff.destroyedAt) / 2.6, 0, 1) ** 2;
      y += e * h * 0.62;
      tilt = e * 0.05 * (teamId === 'player' ? -1 : 1);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 60, -200, w + 120, FORT_BASE + 200 + 4);
    ctx.clip();
    ctx.translate(x + w / 2, FORT_BASE);
    ctx.rotate(tilt);
    ctx.translate(-(x + w / 2), -FORT_BASE);
    if (img) ctx.drawImage(img, x, y, w, h);
    else this.drawFallbackFort(ctx, x, y, w, h, teamId);
    ctx.restore();
    if (fort.alive) this.drawStuckArrows(ctx, teamId);
    else this.drawRubble(ctx, fort.x, w, teamId);
  }

  drawStuckArrows(ctx, teamId) {
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#2b241d';
    for (const s of this.stuck[teamId]) {
      const len = 11;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - Math.cos(s.ang) * len, s.y - Math.sin(s.ang) * len);
      ctx.stroke();
    }
  }

  // The War Camp upgrade pitches tents, spear racks and standards behind the line.
  drawWarCamps(ctx, game) {
    for (const team of Object.values(game.teams)) {
      if (!team.fortress || !team.research.done.has('barracks')) continue;
      const d = team.dir;
      const base = team.fortress.x + d * 560;
      const color = teamColors(game, team.id).accent;
      const y = GROUND_TOP + 24;
      for (const p of [
        { kind: 'tent', x: base, y, s: 0.85, flip: d, seed: 0.2 },
        { kind: 'rack', x: base + d * 70, y: y + 2, s: 0.9, flip: d, seed: 0.4 },
        { kind: 'standard', x: base + d * 100, y: y + 3, s: 0.9, flip: d, seed: 0.7, color },
        { kind: 'tent', x: base + d * 150, y: y - 3, s: 0.75, flip: -d, seed: 0.9 },
      ]) drawProp(ctx, p, this.now, game.map);
    }
  }

  // Mud-brick ramparts: a sloped stone apron and a studded beam at the foot of the walls.
  drawRamparts(ctx, x, w, teamId, game) {
    const persian = teamId === 'player' || game.faction === 'persian' || game.faction === 'khorasan' || game.faction === 'carthage';
    const stone = game.faction === 'carthage' && teamId !== 'player' ? ['#d2ba88', '#a68b5a'] : persian ? ['#c9a46a', '#9c784a'] : game.faction === 'byzantine' ? ['#90959b', '#6b7076'] : ['#3d3636', '#2a2525'];
    const bx = x + w * 0.05;
    const bw = w * 0.9;
    const top = FORT_BASE - 32;
    // A gap where the soldiers come and go.
    const door = game.door(teamId);
    const gap = door > bx + 30 && door < bx + bw - 30 ? [door - 24, door + 24] : null;
    ctx.beginPath();
    if (gap) {
      ctx.moveTo(bx, FORT_BASE + 2);
      ctx.lineTo(bx + 16, top);
      ctx.lineTo(gap[0] - 8, top);
      ctx.lineTo(gap[0], FORT_BASE + 2);
      ctx.closePath();
      ctx.moveTo(gap[1], FORT_BASE + 2);
      ctx.lineTo(gap[1] + 8, top);
      ctx.lineTo(bx + bw - 16, top);
      ctx.lineTo(bx + bw, FORT_BASE + 2);
      ctx.closePath();
    } else {
      ctx.moveTo(bx, FORT_BASE + 2);
      ctx.lineTo(bx + 16, top);
      ctx.lineTo(bx + bw - 16, top);
      ctx.lineTo(bx + bw, FORT_BASE + 2);
      ctx.closePath();
    }
    ctx.fillStyle = stone[0];
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = stone[1];
    ctx.lineWidth = 1.2;
    for (let r = 0; r < 4; r++) {
      const y = top + 8 * r + 8;
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.lineTo(bx + bw, y);
      ctx.stroke();
      for (let k = (r % 2) * 14; k < bw; k += 28) {
        ctx.beginPath();
        ctx.moveTo(bx + k, y - 8);
        ctx.lineTo(bx + k, y);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.fillStyle = '#5b3c22';
    const runs = gap ? [[bx + 14, gap[0] - 10], [gap[1] + 10, bx + bw - 14]] : [[bx + 14, bx + bw - 14]];
    for (const [a, b] of runs) ctx.fillRect(a, top - 5, Math.max(0, b - a), 6);
    ctx.fillStyle = '#c9973f';
    for (let k = bx + 22; k < bx + bw - 18; k += 18) {
      if (gap && k > gap[0] - 12 && k < gap[1] + 12) continue;
      ctx.beginPath();
      ctx.arc(k, top - 2, 1.6, 0, TAU);
      ctx.fill();
    }
  }

  drawFallbackFort(ctx, x, y, w, h, teamId) {
    ctx.fillStyle = teamId === 'player' ? '#c9a46a' : '#3a3434';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    const tower = teamId === 'player' ? x + 20 : x + w - 140;
    ctx.fillRect(tower, y + 30, 120, h - 30);
    ctx.strokeRect(tower, y + 30, 120, h - 30);
    ctx.fillRect(x + 20, y + h * 0.5, w - 40, h * 0.5);
    ctx.strokeRect(x + 20, y + h * 0.5, w - 40, h * 0.5);
  }

  drawRubble(ctx, fx, w, teamId, grow = 1, stone = null) {
    const r = seeded(teamId === 'player' ? 5 : 9);
    const base = stone ? `rgb(${stone.map((c) => Math.round(c * 0.72)).join(',')})` : null;
    ctx.fillStyle = base ?? (teamId === 'player' ? '#b38a58' : { persian: '#b08656', khorasan: '#b8925a', carthage: '#c4aa78', byzantine: '#77797c' }[this.game?.faction] ?? '#2f2a2a');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    const count = Math.round(34 * grow);
    for (let i = 0; i < count; i++) {
      const x = fx + (r() - 0.5) * w * 0.95;
      const y = FORT_BASE + 2 - r() * 46 * grow * (1 - Math.abs(x - fx) / w);
      const s = 6 + r() * 15;
      ctx.beginPath();
      ctx.moveTo(x - s, y);
      ctx.lineTo(x - s * 0.5, y - s * 0.7);
      ctx.lineTo(x + s * 0.6, y - s * 0.6);
      ctx.lineTo(x + s, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  updateFortSmoke(dt, game) {
    for (const teamId of ['player', 'enemy']) {
      const fort = game.teams[teamId].fortress;
      if (!fort) continue;
      const ff = this.fortFx[teamId];
      const frac = fort.hp / fort.maxHp;
      const box = this.fortBox(game, teamId);
      const dmg = this.fortDamage(teamId, box.img, box.w, box.h);
      if (dmg) {
        const ruined = !fort.alive && ff.destroyedAt != null;
        if (ruined) {
          // Dust and stone as each falling piece hits the ground.
          for (const u of dmg.landings(this.now - ff.destroyedAt)) {
            const px = box.x + u * box.w;
            this.fx.emit('dust', px, FORT_BASE - 10, 10, { color: '#a3978a', speed: [40, 160], life: [1.4, 2.6], size: [14, 30], grow: 30, angle: -Math.PI / 2, spread: 1.5 });
            this.fx.emit('debris', px, FORT_BASE - 30, 16, { color: `rgb(${dmg.stone.join(',')})`, speed: [80, 300], life: [0.8, 1.5], size: [2, 6], g: 760, ground: laneY(Math.random() * 0.5), angle: -Math.PI / 2, spread: 1.4 });
            this.fx.shake(0.35);
          }
        }
        ff.smokeT = (ff.smokeT ?? 0) - dt;
        const fires = dmg.firesAt(ruined ? 4 : stageOf(frac), ruined);
        if (ff.smokeT <= 0 && fires.length) {
          ff.smokeT = ruined ? rand(0.12, 0.25) : rand(0.08, 0.18);
          const f = fires[Math.floor(Math.random() * fires.length)];
          const px = box.x + f.u * box.w;
          const py = box.y + f.v * box.h - 14;
          this.fx.emit('smoke', px + rand(-4, 4), py, 1, { color: '#1b1817', speed: [5, 18], vy: -30, vx: 10, life: [2.2, 3.6], size: [7, 13], grow: 11, drag: 0.4 });
          if (Math.random() < 0.5) this.fx.emit('spark', px, py + 6, 1, { additive: true, color: '#ffb050', speed: [10, 50], vy: -60, life: [0.6, 1.2], size: [0.8, 1.6] });
        }
        if (!ruined && fort.alive && frac < 0.5 && Math.random() < dt * (1.2 - frac) * 1.5) {
          // Loose stones trickle down the damaged walls.
          const [px, py] = [box.x + (0.2 + Math.random() * 0.6) * box.w, box.y + box.h * (0.25 + Math.random() * 0.3)];
          this.fx.emit('debris', px, py, 2, { color: `rgb(${dmg.stone.join(',')})`, speed: [10, 60], life: [0.8, 1.2], size: [1.2, 2.6], g: 700, ground: laneY(Math.random() * 0.3), angle: Math.PI / 2, spread: 0.6 });
        }
        continue;
      }
      const h = FORT_H;
      const w = 360;
      for (const e of ff.emitters) {
        if (frac > e.at && fort.alive) continue;
        e.t -= dt;
        if (e.t > 0) continue;
        e.t = fort.alive ? rand(0.08, 0.2) : rand(0.15, 0.35);
        const x = fort.x - w / 2 + e.x * w;
        const y = FORT_BASE - h + e.y * h + (fort.alive ? 0 : h * 0.4);
        this.fx.emit('smoke', x, y, 1, { color: '#1e1c1c', speed: [5, 18], vy: -26, vx: 8, life: [2, 3.2], size: [6, 12], grow: 9, drag: 0.4 });
        if (frac < e.at - 0.25 || !fort.alive) {
          this.fx.emit('flame', x + rand(-6, 6), y + 4, 2, { additive: true, color: 'rgba(255,120,30,0.6)', speed: [5, 25], vy: -45, life: [0.3, 0.7], size: [2, 5] });
        }
      }
    }
  }

  drawBanners(ctx, game) {
    for (const teamId of ['player', 'enemy']) {
      const team = game.teams[teamId];
      if (team.stance !== 'hold' || team.holdX == null) continue;
      if (this.attract && teamId === 'enemy') continue;
      const dragging = teamId === 'player' && this.bannerPreview != null;
      const x = dragging ? this.bannerPreview : team.holdX;
      const y = laneY(0.05);
      const col = teamColors(this.game, teamId);
      const mine = teamId === 'player';
      drawStandard(ctx, {
        x, y, dir: team.dir, col, t: this.now,
        style: mine ? this.cosmetics?.banner ?? 'pennant' : 'pennant',
        emblem: mine ? this.emblem(this.cosmetics?.emblem ?? 'falcon') : null,
      });
      // A faint line across the lane where the army holds.
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = col.accent;
      ctx.fillRect(x - 1, laneY(0) - 4, 2, LANE_DEPTH + 8);
      ctx.globalAlpha = 1;
      // Your banner has a handle at its foot: it can be dragged to move the line.
      if (teamId === 'player' && !this.attract) {
        const hy = y + 10;
        ctx.save();
        ctx.globalAlpha = dragging ? 0.95 : 0.7;
        ctx.fillStyle = 'rgba(14, 10, 18, 0.75)';
        ctx.strokeStyle = col.light;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(x, hy, 15, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col.light;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(x + s * 11, hy);
          ctx.lineTo(x + s * 5, hy - 4);
          ctx.lineTo(x + s * 5, hy + 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  // Banner emblems are loaded on first use.
  emblem(id) {
    this.emblems ??= {};
    let img = this.emblems[id];
    if (!img) {
      img = new Image();
      img.src = new URL(`../../assets/art/emblems/${id}.webp`, import.meta.url).href;
      this.emblems[id] = img;
    }
    return img.complete && img.naturalWidth ? img : null;
  }

  // Repaint the citadel's two hanging banners in the player's colour and emblem.
  // The painting already shows lapis swallowtails with the falcon; anything else is painted over.
  drawCitadelBanners(ctx, x, y, w, h, stage = 0) {
    const c = this.cosmetics;
    if (!c) return;
    const style = c.banner ?? 'pennant';
    if (c.palette === 'lapis' && c.emblem === 'falcon' && style === 'swallowtail') return;
    const k = h / 720;
    const col = TEAM_COLORS.player;
    const emb = this.emblem(c.emblem);
    const soot = stage >= 2 ? 0.14 * (stage - 1) : 0;
    for (const [x0, x1] of [[63, 116], [153, 206]]) {
      const bx = x + x0 * k;
      const bw = (x1 - x0) * k;
      const top = y + 368 * k;
      const foot = citadelBannerPath(ctx, style, bx, bw, top, k);
      const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      g.addColorStop(0, col.dark);
      g.addColorStop(0.5, col.accent);
      g.addColorStop(1, col.dark);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2.2 * k * 2;
      ctx.strokeStyle = '#d9a83c';
      ctx.stroke();
      if (emb) ctx.drawImage(emb, bx + bw * 0.12, top + 50 * k, bw * 0.76, bw * 0.76);
      if (soot > 0) {
        citadelBannerPath(ctx, style, bx, bw, top, k);
        ctx.fillStyle = `rgba(18,12,10,${soot})`;
        ctx.fill();
      }
      if (style === 'royal') {
        // A fringe of gold tassels under the royal standard.
        ctx.strokeStyle = '#f2c14e';
        ctx.lineWidth = 2.4 * k;
        ctx.beginPath();
        for (let i = 1; i < 8; i++) {
          ctx.moveTo(bx + (bw * i) / 8, foot);
          ctx.lineTo(bx + (bw * i) / 8, foot + 12 * k);
        }
        ctx.stroke();
      }
    }
  }

  drawHeroRing(ctx, u, x, fy, s) {
    const r = Math.max(14, u.def.hw * 1.3) * s;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(255,200,90,${0.45 + Math.sin(this.now * 4 + u.id) * 0.15})`;
    ctx.beginPath();
    ctx.ellipse(x, fy + 1, r, r * 0.28, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // One soldier from his own small canvas, repainted every `every` frames, or at once when he turns,
  // starts a blow or changes size.
  drawFromSheet(ctx, u, vis, x, y, s, game, every) {
    const K = this.sheetPx * s;
    let sh = vis.sheet;
    const due = !sh || (this.frame + u.id) % every === 0 || sh.facing !== u.facing || sh.atk !== u.atk || Math.abs(sh.K - K) > K * 0.02;
    if (due) {
      const [l, r, up] = u.def.beast ? [78, 96, 168] : u.type === 'catapult' || u.type === 'ballista' ? [84, 84, 128] : u.def.charge || u.def.mount ? [80, 112, 152]
        : u.type === 'brute' || u.type === 'warlord' ? [84, 84, 120] : u.type === 'banner' ? [46, 50, 124] : u.type === 'storm' ? [44, 78, 104] : [44, 74, 92];
      const k = K * (u.def.scale ?? 1);
      const w = Math.ceil((Math.max(l, r) * 2) * k);
      const h = Math.ceil((up + 14) * k);
      sh ??= vis.sheet = { c: document.createElement('canvas') };
      if (!sh.g || sh.c.width < w || sh.c.height < h || sh.c.width > w * 1.5) {
        sh.c.width = w;
        sh.c.height = h;
        sh.g = sh.c.getContext('2d');
      } else sh.g.clearRect(0, 0, sh.c.width, sh.c.height);
      sh.ox = Math.round(w / 2);
      sh.oy = Math.round(up * k);
      const J = drawUnit(sh.g, u, vis, sh.ox, sh.oy, K, this.now, game, { fine: this.fine });
      // His joints, in field units from where he stands (scarves, trails and wounds hang on them).
      sh.J = J && Object.entries(J).filter(([, v]) => v && typeof v === 'object').map(([n, v]) => [n, (v.x - sh.ox) / this.sheetPx, (v.y - sh.oy) / this.sheetPx]);
      sh.scale = J ? J.scale / this.sheetPx : 1;
      Object.assign(sh, { K, facing: u.facing, atk: u.atk, w, h });
    }
    ctx.save();
    const m = ctx.getTransform();
    ctx.setTransform(1, 0, 0, 1, Math.round(m.a * x + m.c * y + m.e), Math.round(m.b * x + m.d * y + m.f));
    ctx.drawImage(sh.c, 0, 0, sh.w, sh.h, -sh.ox, -sh.oy, sh.w, sh.h);
    ctx.restore();
    if (!sh.J) return null;
    const out = { scale: sh.scale };
    for (const [n, jx, jy] of sh.J) out[n] = { x: x + jx, y: y + jy };
    return out;
  }

  drawRing(ctx, u, x, fy, s, controlled) {
    const col = teamColors(this.game, u.team);
    const r = Math.max(14, u.def.hw * 1.3) * s;
    ctx.save();
    ctx.lineWidth = controlled ? 2.6 : 1.6;
    ctx.strokeStyle = controlled ? col.light : 'rgba(255,255,255,0.7)';
    ctx.globalAlpha = controlled ? 0.65 + Math.sin(this.now * 6) * 0.25 : 0.8;
    ctx.beginPath();
    ctx.ellipse(x, fy + 1, r, r * 0.28, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  drawScarf(ctx, u, vis, dt, x, cape = false) {
    const J = vis.joints;
    const anchorPt = cape ? J.neck : J.head;
    const anchor = { x: anchorPt.x - u.facing * (cape ? 2.5 : 4) * J.scale, y: anchorPt.y + (cape ? 1.5 : -1.5) * J.scale };
    const segCount = cape ? 8 : 6;
    if (!vis.scarf || vis.scarf.length !== segCount || Math.abs(vis.scarf[0].x - anchor.x) > 60) {
      vis.scarf = Array.from({ length: segCount }, (_, i) => ({ x: anchor.x - u.facing * i * 4, y: anchor.y + i * (cape ? 2.6 : 0.5), ox: anchor.x - u.facing * i * 4, oy: anchor.y + i * (cape ? 2.6 : 0.5) }));
      vis.scarfAcc = 0;
    }
    const pts = vis.scarf;
    pts[0].x = anchor.x;
    pts[0].y = anchor.y;
    const H = 1 / 60;
    const seg = (cape ? 4.8 : 4.2) * J.scale;
    if (dt > 0) {
      vis.scarfAcc = Math.min((vis.scarfAcc ?? 0) + dt, 0.05);
      const wind = Math.sin(this.now * 2.3 + vis.seed * 7) * (cape ? 24 : 18) + (this.game?.windAt?.() ?? 0) * 0.25;
      while (vis.scarfAcc >= H) {
        vis.scarfAcc -= H;
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i];
          const vx = (p.x - p.ox) * (cape ? 0.89 : 0.86);
          const vy = (p.y - p.oy) * (cape ? 0.89 : 0.86);
          p.ox = p.x;
          p.oy = p.y;
          p.x += vx + (wind - u.facing * (cape ? 15 : 10)) * H * H * 30;
          p.y += vy + (cape ? 220 : 140) * H * H;
        }
        for (let it = 0; it < 3; it++) {
          for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1];
            const b = pts[i];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 0.001;
            const diff = (d - seg) / d;
            b.x -= dx * diff;
            b.y -= dy * diff;
          }
        }
      }
    }
    const col = teamColors(this.game, u.team);
    ctx.lineCap = 'round';
    if (cape) {
      ctx.strokeStyle = col.dark;
      for (let i = 1; i < pts.length; i++) {
        ctx.lineWidth = (5.4 - i * 0.35) * J.scale;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      ctx.strokeStyle = col.accent;
      for (let i = 1; i < pts.length; i++) {
        ctx.lineWidth = (3.6 - i * 0.28) * J.scale;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      const tail = pts[pts.length - 1];
      const prev = pts[pts.length - 2];
      ctx.strokeStyle = '#e5be62';
      ctx.lineWidth = 1.4 * J.scale;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(tail.x, tail.y);
      ctx.stroke();
      return;
    }
    ctx.strokeStyle = col.accent;
    for (let i = 1; i < pts.length; i++) {
      ctx.lineWidth = (3 - i * 0.38) * J.scale;
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
  }

  trackTrail(ctx, u, vis, J) {
    const tr = vis.trail;
    const swinging = u.atk && J?.tip;
    if (swinging) {
      const prev = tr[tr.length - 1];
      if (!prev || this.now - prev.t >= 1 / 90) tr.push({ x: J.tip.x, y: J.tip.y, hx: J.hN.x, hy: J.hN.y, t: this.now });
    }
    const cut = this.now - 0.11;
    while (tr.length && tr[0].t < cut) tr.shift();
    if (tr.length < 3) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    ctx.moveTo(tr[0].x, tr[0].y);
    for (const p of tr) ctx.lineTo(p.x, p.y);
    for (let i = tr.length - 1; i >= 0; i--) {
      const p = tr[i];
      ctx.lineTo(p.x + (p.hx - p.x) * 0.45, p.y + (p.hy - p.y) * 0.45);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(235,245,255,0.28)';
    ctx.fill();
    ctx.restore();
  }

  drawProjectiles(ctx, game, alpha, x0 = -Infinity, x1 = Infinity, dt = 1 / 60) {
    for (const p of game.projectiles) {
      const x = p.px + (p.x - p.px) * alpha;
      if (x < x0 - 60 || x > x1 + 60) continue;
      const h = p.py + (p.y - p.py) * alpha;
      const y = laneY(p.z ?? 0.5) - h;
      if (p.kind === 'arrow') {
        const ang = Math.atan2(-p.vy, p.vx);
        const len = p.turret ? 16 : 14;
        const ex = x - Math.cos(ang) * len;
        const ey = y - Math.sin(ang) * len;
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#1e1912';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = teamColors(this.game, p.team).light;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex + Math.cos(ang) * 3.5, ey + Math.sin(ang) * 3.5);
        ctx.stroke();
        if (p.fire) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255,140,40,0.8)';
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, TAU);
          ctx.fill();
          ctx.restore();
          if (rate(0.5, dt)) this.fx.emit('flame', x, y, 1, { additive: true, color: 'rgba(255,120,30,0.5)', speed: [2, 10], life: [0.15, 0.3], size: [1.5, 2.5] });
        }
      } else if (p.kind === 'bolt') {
        const ang = Math.atan2(-p.vy, p.vx);
        const len = p.skewer ? 30 : 24;
        const ex = x - Math.cos(ang) * len;
        const ey = y - Math.sin(ang) * len;
        const col = teamColors(this.game, p.team);
        // High-velocity wind streak behind the siege bolt.
        ctx.save();
        ctx.strokeStyle = p.skewer ? 'rgba(255,226,130,0.55)' : 'rgba(225,235,245,0.32)';
        ctx.lineWidth = p.skewer ? 3.2 : 2;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - Math.cos(ang) * 26, ey - Math.sin(ang) * 26);
        ctx.stroke();
        // Heavy timber & iron bolt shaft.
        ctx.lineCap = 'round';
        ctx.lineWidth = 3.6;
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#9aa4ae';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        // Broad gleaming steel head & team vanes.
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = p.skewer ? '#ffe48c' : '#eef4fa';
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(ang) * 4, y + Math.sin(ang) * 4);
        ctx.lineTo(x - Math.cos(ang) * 4, y - Math.sin(ang) * 4);
        ctx.stroke();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = col.accent;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex + Math.cos(ang) * 5, ey + Math.sin(ang) * 5);
        ctx.stroke();
        ctx.restore();
        if (p.skewer && rate(0.6, dt)) {
          this.fx.emit('spark', x, y, 1, { additive: true, color: '#ffe596', speed: [10, 40], life: [0.12, 0.24], size: [1.2, 2.4] });
        }
      } else if (p.kind === 'boulder') {
        const r = p.heavy ? 10 : 7;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.age * p.spin);
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU;
          const rr = r * (0.82 + ((i * 37) % 5) * 0.05);
          i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fillStyle = p.fire ? '#5a3e2a' : '#7d7468';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, -r * 0.2);
        ctx.lineTo(r * 0.3, r * 0.1);
        ctx.stroke();
        ctx.restore();
        if (p.fire) {
          // Fire Pots: the stone flies wrapped in burning rags, trailing flame and smoke.
          if (rate(0.95, dt)) this.fx.emit('flame', x + rand(-3, 3), y + rand(-3, 3), 2, { additive: true, color: 'rgba(255,130,40,0.85)', speed: [5, 30], life: [0.2, 0.45], size: [2.5, 5] });
          if (rate(0.5, dt)) this.fx.emit('smoke', x, y, 1, { color: '#2a2420', speed: [0, 8], life: [0.5, 0.9], size: [3, 5], grow: 8 });
        } else if (rate(0.5, dt)) this.fx.emit('dust', x, y, 1, { color: 'rgba(200,190,170,0.6)', speed: [0, 6], life: [0.3, 0.5], size: [2, 4], grow: 6 });
      }
    }
  }

  // A painted clump darkened, softened and tinted toward the map's low ground colour, the way
  // things right in front of the lens fall out of the light. Cached per kind and map.
  foregroundImage(kind, map) {
    const key = `${kind}:${map.id}`;
    this.fgCache ??= new Map();
    let c = this.fgCache.get(key);
    if (c) return c;
    const img = art(foregroundPath(kind));
    if (!img) return null;
    const w = 420;
    const h = Math.round((w * img.height) / img.width);
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.filter = 'brightness(0.8) saturate(0.92) blur(0.5px)';
    g.drawImage(img, 0, 0, w, h);
    g.filter = 'none';
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = `${map.ground.low}30`;
    g.fillRect(0, 0, w, h);
    this.fgCache.set(key, c);
    return c;
  }

  drawForeground(ctx, game, camX, vw) {
    const G = game.map.ground;
    const [r, g, b] = hexToRgb(G.low);
    let painted = false;
    for (const p of this.props.near ?? []) {
      const img = this.foregroundImage(p.kind, game.map);
      if (!img) continue;
      painted = true;
      const x = p.x - camX * FG_PARALLAX;
      const h = 70 * p.s;
      const w = (h * img.width) / img.height;
      if (x + w / 2 < camX - 20 || x - w / 2 > camX + vw + 20) continue;
      ctx.save();
      ctx.translate(x, VIEW_H + 3 + p.dy);
      if (p.flip < 0) ctx.scale(-1, 1);
      ctx.drawImage(img, -w / 2, -h, w, h);
      ctx.restore();
    }
    for (const p of this.props.front) {
      if (p.x < camX - 60 || p.x > camX + vw + 60) continue;
      // The flat ink humps were stand-ins for rocks; the painted clumps replace them.
      if (painted && p.kind === 'rock') continue;
      if (p.kind === 'reed') {
        ctx.strokeStyle = 'rgba(40,46,24,0.95)';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const sway = Math.sin(this.now * 1.3 + p.x * 0.05 + i) * 3;
          const h = (26 + (i % 3) * 9) * p.s;
          ctx.beginPath();
          ctx.moveTo(p.x + i * 3, p.y + 4);
          ctx.quadraticCurveTo(p.x + i * 3 + p.lean * 4, p.y - h * 0.5, p.x + i * 3 + p.lean * 8 + sway, p.y - h);
          ctx.stroke();
          if (i % 2 === 0) {
            ctx.fillStyle = 'rgba(70,46,24,0.95)';
            ctx.beginPath();
            ctx.ellipse(p.x + i * 3 + p.lean * 8 + sway, p.y - h - 3, 1.8, 4.5, 0, 0, TAU);
            ctx.fill();
          }
        }
      } else if (p.kind === 'grass') {
        ctx.strokeStyle = `rgba(${Math.round(r * 0.6)},${Math.round(g * 0.6)},${Math.round(b * 0.6)},0.95)`;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const sway = Math.sin(this.now * 1.7 + p.x * 0.05 + i) * 2;
          ctx.beginPath();
          ctx.moveTo(p.x + i * 2.4, p.y);
          ctx.quadraticCurveTo(p.x + i * 2.4 + p.lean * 6, p.y - 8 * p.s, p.x + i * 2.4 + p.lean * 10 + sway, p.y - (12 + (i % 3) * 5) * p.s);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = `rgba(${Math.round(r * 0.55)},${Math.round(g * 0.55)},${Math.round(b * 0.55)},1)`;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 4, 14 * p.s, 8 * p.s, 0, Math.PI, TAU);
        ctx.fill();
      }
    }
  }

  drawHazards(ctx, game, x0, x1, dt) {
    if (!game.hazards?.length) return;
    const glow = this.glow('firepatch', 'rgba(255,125,35,0.8)', 'rgba(255,60,10,0)');
    for (const h of game.hazards) {
      if (h.x + h.r < x0 - 40 || h.x - h.r > x1 + 40) continue;
      const a = clamp(h.t / Math.min(1.2, h.maxT), 0, 1);
      const y = laneY(0.5) - ridgeAt(game, h.x).h;
      if (h.kind === 'stakes') {
        const dir = h.facing || (h.team === 'player' ? 1 : -1);
        const count = Math.max(2, Math.ceil((h.uses ?? 3) * 2));
        ctx.save();
        ctx.globalAlpha = a;
        // Freshly dug dirt berm along the stakes.
        ctx.fillStyle = 'rgba(38,24,14,0.65)';
        ctx.beginPath();
        ctx.ellipse(h.x, y + 3, h.r * 0.95, 6.5, 0, 0, TAU);
        ctx.fill();
        // Sharpened wooden anti-cavalry stakes leaning toward the enemy.
        const col = teamColors(game, h.team);
        for (let i = 0; i < count; i++) {
          const frac = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
          const sx = h.x + frac * (h.r * 0.72);
          const sy = y + (i % 2 ? 4 : -2);
          const tipX = sx + dir * (13 + (i % 2) * 3);
          const tipY = sy - (21 + (i % 3) * 3);
          ctx.lineCap = 'round';
          ctx.lineWidth = 4.6;
          ctx.strokeStyle = INK;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = '#7e552c';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tipX - dir * 3, tipY + 4);
          ctx.stroke();
          // Pale shaved wooden point.
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = '#dfd0b0';
          ctx.beginPath();
          ctx.moveTo(tipX - dir * 4, tipY + 5);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
        }
        // Lashed cross-beam with team pennant tie.
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.moveTo(h.x - h.r * 0.75, y - 5);
        ctx.lineTo(h.x + h.r * 0.75, y - 5);
        ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = col.accent;
        ctx.beginPath();
        ctx.moveTo(h.x - 6, y - 5);
        ctx.lineTo(h.x + 6, y - 5);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.globalAlpha = 0.55 * a;
      ctx.fillStyle = '#1b110d';
      ctx.beginPath();
      ctx.ellipse(h.x, y + 2, h.r, 8, 0, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.42 * a * (0.85 + Math.sin(this.now * 11 + h.id) * 0.15);
      ctx.drawImage(glow, h.x - h.r * 1.15, y - 24, h.r * 2.3, 42);
      const tongues = Math.max(4, Math.round(h.r / 11));
      for (let i = 0; i < tongues; i++) {
        const t = (i / (tongues - 1 || 1)) * 2 - 1;
        const fx = h.x + t * h.r * 0.82;
        const fh = (10 + Math.sin(this.now * 10 + i * 2.3 + h.id) * 5) * a * (1 - Math.abs(t) * 0.35);
        ctx.fillStyle = i % 2 ? 'rgba(255,196,82,0.78)' : 'rgba(255,108,28,0.72)';
        ctx.beginPath();
        ctx.moveTo(fx - 4, y + 1);
        ctx.quadraticCurveTo(fx - 2, y - fh * 0.6, fx + Math.sin(this.now * 8 + i) * 2.5, y - fh);
        ctx.quadraticCurveTo(fx + 3, y - fh * 0.5, fx + 4, y + 1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      if (rate(0.35 * a, dt)) {
        this.fx.emit('flame', h.x + rand(-h.r * 0.75, h.r * 0.75), y - 2, 1, { additive: true, color: 'rgba(255,150,45,0.75)', speed: [6, 22], vy: -38, life: [0.25, 0.55], size: [1.5, 3] });
      }
    }
  }

  drawWaystation(ctx, game, x0, x1) {
    const w = game.waystation;
    if (this.attract) return; // behind the menu a landmark's name is only noise
    if (!w || w.x < x0 - 180 || w.x > x1 + 180) return;
    const rh = ridgeAt(game, w.x).h;
    const y = laneY(0.06) - rh;
    const pCol = teamColors(game, 'player');
    const eCol = teamColors(game, 'enemy');
    const col = w.owner === 'player' ? pCol.accent : w.owner === 'enemy' ? eCol.accent : '#c9b38c';
    ctx.save();
    // Contested capture ring on the ground.
    ctx.strokeStyle = w.owner === 'player' ? pCol.light : w.owner === 'enemy' ? '#ff7c5e' : 'rgba(240,193,75,0.55)';
    ctx.globalAlpha = Math.abs(w.cap) > 0.02 && Math.abs(w.cap) < 0.99 ? 0.5 + Math.sin(this.now * 5) * 0.2 : 0.25;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.ellipse(w.x, laneY(0.5) - rh, w.r, 14, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // Stone plinth & caravan awning post behind the rich center mine.
    ctx.fillStyle = '#4e4134';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w.x - 24, y + 2);
    ctx.lineTo(w.x - 18, y - 10);
    ctx.lineTo(w.x + 18, y - 10);
    ctx.lineTo(w.x + 24, y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pole & rising banner.
    ctx.strokeStyle = '#332418';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w.x, y - 10);
    ctx.lineTo(w.x, y - 82);
    ctx.stroke();
    ctx.fillStyle = '#e0b455';
    ctx.beginPath();
    ctx.arc(w.x, y - 84, 3.2, 0, TAU);
    ctx.fill();
    const raise = clamp(Math.abs(w.cap), 0.12, 1);
    const by = y - 24 - raise * 54;
    const wave = Math.sin(this.now * 3.8) * 3;
    ctx.fillStyle = w.cap > 0.05 ? pCol.accent : w.cap < -0.05 ? eCol.accent : '#8d806e';
    ctx.beginPath();
    ctx.moveTo(w.x + 1, by);
    ctx.quadraticCurveTo(w.x + 16, by + wave, w.x + 30, by + 4 + wave);
    ctx.lineTo(w.x + 23, by + 11 + wave * 0.7);
    ctx.lineTo(w.x + 30, by + 18 + wave);
    ctx.quadraticCurveTo(w.x + 16, by + 16 + wave * 0.5, w.x + 1, by + 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke();
    // Subtle gold emblem & capture bar when contested.
    if (Math.abs(w.cap) > 0.01 && Math.abs(w.cap) < 0.999) {
      const bw = 46;
      ctx.fillStyle = 'rgba(10,10,12,0.75)';
      ctx.fillRect(w.x - bw / 2 - 1, y - 96, bw + 2, 5);
      ctx.fillStyle = w.cap > 0 ? pCol.light : '#ff6b4a';
      ctx.fillRect(w.x - bw / 2, y - 95, bw * Math.abs(w.cap), 3);
    }
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.85;
    ctx.font = `600 ${tpx(10)}px "Reem Kufi", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(w.owner === 'player' ? 'Waystation' : w.owner === 'enemy' ? 'Enemy Waystation' : 'Waystation', w.x, y - 101);
    // The holder's drop-off, a short carry back toward its own side: a cart of water jars and gold.
    const dx = game.wayDrop?.(game.teams[w.owner] ?? {});
    if (dx != null) {
      const cy = laneY(0.5) + 4;
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#6e4b2c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.rect(dx - 16, cy - 16, 32, 10);
      ctx.fill();
      ctx.stroke();
      for (const wx of [-10, 10]) {
        ctx.beginPath();
        ctx.arc(dx + wx, cy - 4, 5, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = '#e0b455';
      for (const jx of [-9, 0, 9]) {
        ctx.beginPath();
        ctx.ellipse(dx + jx, cy - 21, 4, 5.5, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.85;
      ctx.fillText('Drop-off', dx, cy - 32);
    }
    ctx.restore();
  }

  drawCommandOverlays(ctx, game, ctrlId, input) {
    const team = game.teams.player;
    const u = ctrlId != null ? game.unitMap.get(ctrlId) : null;
    const foeFort = game.teams.enemy.fortress;
    // Show enemy fortress tower range line when commanding ranged/siege or placing Hold.
    if (foeFort?.alive && (input?.placing === 'hold' || (u && (u.def.ranged || u.type === 'catapult' || u.type === 'ballista')))) {
      const reach = 600 * game.teams.enemy.mods.turretRange;
      const tx = game.frontX(foeFort) - reach;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,115,82,0.5)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(tx, GROUND_TOP + 12);
      ctx.lineTo(tx, laneY(1) + 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,150,120,0.82)';
      ctx.font = `600 ${tpx(10)}px "Reem Kufi", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Enemy tower range', tx, GROUND_TOP + 8);
      ctx.restore();
    }
    if (!u || u.dead || u.sheltered) return;
    const aimX = team.input.aimX;
    if (!u.def.ranged || aimX == null) return;
    const fy = laneY(u.z);
    ctx.save();
    if (u.type === 'catapult') {
      // Min-range dead-zone ring on the ground.
      const minR = u.def.atk.minRange ?? 260;
      ctx.strokeStyle = 'rgba(255,110,80,0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(u.x, fy, minR, 14, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      const maxR = u.def.atk.range * 1.2;
      const dx = clamp(aimX - u.x, -maxR, maxR);
      if (Math.abs(dx) >= minR) {
        const sx = u.x - u.facing * 10;
        const sy = 92;
        const tx = u.x + dx;
        const T = clamp(1.05 + Math.abs(tx - sx) / 900, 1.1, 2.0);
        const vx = (tx - sx) / T;
        const vy = (-sy + 0.5 * GRAVITY * T * T) / T;
        ctx.strokeStyle = 'rgba(245,210,130,0.55)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        for (let i = 0; i <= 18; i++) {
          const t = (i / 18) * T;
          const px = sx + vx * t;
          const py = fy - (sy + vy * t - 0.5 * GRAVITY * t * t);
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255,190,90,0.75)';
        ctx.beginPath();
        ctx.ellipse(tx, fy, u.def.atk.splash, 11, 0, 0, TAU);
        ctx.stroke();
      }
    } else if (u.type === 'archer' || u.type === 'horsearcher') {
      const maxR = u.def.atk.range * 1.3;
      const sx = u.x + u.facing * 12;
      const sy = 42;
      const tx = u.x + clamp(aimX - u.x, -maxR, maxR);
      const ap = (u.drawT ?? 0) >= 0.55;
      const T = clamp(Math.abs(tx - sx) / (ap ? 800 : 560) + (ap ? 0.2 : 0.32), ap ? 0.22 : 0.35, ap ? 0.92 : 1.3);
      const vx = (tx - sx) / T;
      const vy = (-sy + 0.5 * GRAVITY * T * T) / T;
      const wind = game.windAt?.() ?? 0;
      ctx.strokeStyle = ap ? 'rgba(255,226,115,0.88)' : (u.drawT ?? 0) > 0.1 ? 'rgba(240,210,145,0.68)' : 'rgba(220,235,245,0.34)';
      ctx.lineWidth = ap ? 2.1 : 1.4;
      ctx.setLineDash(ap ? [8, 4] : [4, 6]);
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const t = (i / 14) * T;
        const px = sx + vx * t + 0.5 * wind * 0.38 * t * t;
        const py = fy - (sy + vy * t - 0.5 * GRAVITY * t * t);
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (u.type === 'ballista') {
      const minR = u.def.atk.minRange ?? 110;
      const maxR = u.def.atk.range * 1.15;
      const dx = clamp(aimX - u.x, -maxR, maxR);
      if (Math.abs(dx) >= minR) {
        const sx = u.x + Math.sign(dx || u.facing) * 26;
        const tx = u.x + dx;
        ctx.strokeStyle = 'rgba(255,226,140,0.68)';
        ctx.lineWidth = 2;
        ctx.setLineDash([9, 5]);
        ctx.beginPath();
        ctx.moveTo(sx, fy - 34);
        ctx.lineTo(tx, fy - 28);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (u.type === 'storm') {
      const maxR = u.def.atk.range * 1.4;
      const tx = u.x + clamp(aimX - u.x, -maxR, maxR);
      ctx.strokeStyle = 'rgba(255,155,75,0.6)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.ellipse(tx, fy, 55, 10, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // Name tags claim their space as they are drawn; a tag that would cover one already drawn
  // steps up above it, so a crowd of named soldiers reads as a short stack.
  placeTag(x, y, w, h = 15) {
    const placed = this._tagsPlaced;
    for (let tries = 0; tries < 4; tries++) {
      const hit = placed.some((r) => Math.abs(r.x - x) < (r.w + w) / 2 && Math.abs(r.y - y) < (r.h + h) / 2);
      if (!hit) break;
      y -= h + 2;
    }
    placed.push({ x, y, w, h });
    return y;
  }

  drawBars(ctx, game, items, ctrlId) {
    this._tagsPlaced = [];
    for (const it of items) {
      const u = it.u;
      if (!u) continue;
      if (hiddenInDark(game, u)) continue;
      if (this.settings.status !== false) this.drawStatus(ctx, u, it.x);
      if (HERO_TYPES.includes(u.type) || u.def.commander) {
        if (this.settings.tags !== false) this.drawNameTag(ctx, u, it.x);
        if (u.def.hero) continue;
      } else if (u.veteran && this.settings.tags !== false) {
        const s = depth(u.z);
        const y = laneY(u.z) - ridgeAt(game, it.x).h - (topOf(u) + 22) * s;
        const stars = u.veteran.stars ?? '★';
        const tr = u.veteran.trait ? VETERAN_TRAITS[u.veteran.trait]?.name : null;
        const label = tr ? `${stars} ${u.veteran.name} · ${tr}` : `${stars} ${u.veteran.name}`;
        ctx.save();
        const fpx = Math.round(tpx(10));
        ctx.font = `700 ${fpx}px "Reem Kufi", "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        let tw = this._tagW.get(`${fpx}|${label}`);
        if (tw == null) {
          tw = ctx.measureText(label).width;
          this._tagW.set(`${fpx}|${label}`, tw);
        }
        const ty = this.placeTag(it.x, y, tw + 8, fpx + 3);
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(14,10,18,0.75)';
        ctx.strokeText(label, it.x, ty);
        ctx.fillStyle = '#f4cf6a';
        ctx.fillText(label, it.x, ty);
        ctx.restore();
      }
      // What you must protect (wagons, rams, columns, captives) always shows its health, larger and
      // framed in gold, so it reads first in a crowd.
      const ward = u.def.objective && u.team === 'player';
      const beastPanic = u.def.beast && ((u.panicMeter ?? 0) > 2 || u.panicT > 0);
      const recent = game.time - u.lastHit < 2.5 || u.def.commander || beastPanic;
      if (!(ward || recent || u.id === ctrlId || this.settings.bars || (this.hover && this.hover.id === u.id))) continue;
      if (!ward && !beastPanic && u.hp >= u.maxHp && u.id !== ctrlId && !this.settings.bars) continue;
      const s = depth(u.z);
      const top = laneY(u.z) - ridgeAt(game, it.x).h - (topOf(u) + 12) * s;
      const w = Math.max(ward ? 38 : 22, u.def.hw * 2) * Math.min(1.6, s);
      const frac = clamp(u.hp / u.maxHp, 0, 1);
      const bh = ward ? 5 : 3;
      ctx.fillStyle = 'rgba(8,10,12,0.75)';
      ctx.fillRect(it.x - w / 2 - 1, top - 1, w + 2, bh + 2);
      if (ward) {
        ctx.strokeStyle = 'rgba(240,193,75,0.9)';
        ctx.lineWidth = 1;
        ctx.strokeRect(it.x - w / 2 - 1.5, top - 1.5, w + 3, bh + 3);
      }
      ctx.fillStyle = u.team === 'player' ? (frac > 0.35 ? '#46d9a8' : '#f3c34f') : '#ff5a3c';
      if (ward && frac <= 0.35) ctx.fillStyle = Math.sin(this.now * 8) > 0 ? '#ff5a3c' : '#f3c34f';
      ctx.fillRect(it.x - w / 2, top, w * frac, bh);
      if (beastPanic) {
        const pf = u.panicT > 0 ? 1 : clamp((u.panicMeter ?? 0) / 100, 0, 1);
        ctx.fillStyle = 'rgba(8,10,12,0.75)';
        ctx.fillRect(it.x - w / 2 - 1, top + bh + 2, w + 2, 4);
        ctx.fillStyle = u.panicT > 0 ? (Math.sin(this.now * 14) > 0 ? '#ff5030' : '#ffd25a') : '#ff9a38';
        ctx.fillRect(it.x - w / 2, top + bh + 3, w * pf, 2);
      }
      if (u.id === ctrlId) {
        const bob = Math.sin(this.now * 5) * 2;
        ctx.fillStyle = TEAM_COLORS.player.light;
        ctx.beginPath();
        ctx.moveTo(it.x - 6, top - 12 + bob);
        ctx.lineTo(it.x + 6, top - 12 + bob);
        ctx.lineTo(it.x, top - 4 + bob);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Small symbols over a unit's head: braced (a shield), ready to charge (chevrons), burning (a
  // flame), panicking (an exclamation). Only for your own soldiers, except fire and panic.
  drawStatus(ctx, u, x) {
    if (u.dead || u.withdrawing) return;
    const mine = u.team === 'player';
    const icons = [];
    if (u.panicT > 0) icons.push('panic');
    if (u.burnT > 0) icons.push('fire');
    if ((u.shakenT ?? 0) > 0) icons.push('shaken');
    if ((u.riposteT ?? 0) > 0) icons.push('riposte');
    if (mine && u.braced && u.braceT > 0.7) icons.push('brace');
    if ((u.testudoT ?? 0) > 0) icons.push('brace');
    if (mine && u.def.charge && u.chargeT >= u.def.charge.ready && (u.moving > 0 || (u.chargeGrace ?? 0) > 0)) icons.push('charge');
    if (!icons.length) return;
    const s = depth(u.z);
    const y = laneY(u.z) - ridgeAt(this.game, x).h - (topOf(u) + (HERO_TYPES.includes(u.type) || u.def.commander ? 36 : 22)) * s;
    let ix = x - ((icons.length - 1) * 15) / 2;
    ctx.save();
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    for (const k of icons) {
      ctx.fillStyle = 'rgba(10,8,6,0.72)';
      ctx.beginPath();
      ctx.arc(ix, y, 6.5, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      if (k === 'brace') {
        ctx.fillStyle = '#9fd0ff';
        ctx.moveTo(ix - 3.5, y - 4);
        ctx.lineTo(ix + 3.5, y - 4);
        ctx.lineTo(ix + 3.5, y);
        ctx.quadraticCurveTo(ix + 3, y + 3.5, ix, y + 4.5);
        ctx.quadraticCurveTo(ix - 3, y + 3.5, ix - 3.5, y);
        ctx.closePath();
        ctx.fill();
      } else if (k === 'charge') {
        ctx.strokeStyle = '#f0c14b';
        const d = u.facing || 1;
        for (const o of [-2.5, 1.5]) {
          ctx.moveTo(ix + (o - 1.5) * d, y - 3.5);
          ctx.lineTo(ix + (o + 1.5) * d, y);
          ctx.lineTo(ix + (o - 1.5) * d, y + 3.5);
        }
        ctx.stroke();
      } else if (k === 'fire') {
        ctx.fillStyle = '#ff9a3c';
        ctx.moveTo(ix, y - 5);
        ctx.quadraticCurveTo(ix + 4.5, y, ix + 2.5, y + 3.5);
        ctx.quadraticCurveTo(ix, y + 5, ix - 2.5, y + 3.5);
        ctx.quadraticCurveTo(ix - 4.5, y, ix, y - 5);
        ctx.fill();
      } else if (k === 'panic') {
        ctx.fillStyle = '#ff5a3c';
        ctx.fillRect(ix - 1.1, y - 4.5, 2.2, 5.5);
        ctx.fillRect(ix - 1.1, y + 2.2, 2.2, 2.2);
      } else if (k === 'shaken') {
        ctx.fillStyle = '#d8b778';
        ctx.fillRect(ix - 1, y - 4, 2, 4.5);
        ctx.fillRect(ix - 1, y + 2, 2, 1.8);
      } else if (k === 'riposte') {
        ctx.strokeStyle = '#ffe88a';
        ctx.moveTo(ix - 3.5, y + 3.5);
        ctx.lineTo(ix + 3.5, y - 3.5);
        ctx.moveTo(ix + 0.5, y - 3.5);
        ctx.lineTo(ix + 3.5, y - 3.5);
        ctx.lineTo(ix + 3.5, y - 0.5);
        ctx.stroke();
      }
      ix += 15;
    }
    ctx.restore();
  }

  // Heroes and enemy commanders carry their names over their heads.
  drawNameTag(ctx, u, x) {
    const s = depth(u.z);
    let top = laneY(u.z) - ridgeAt(this.game, x).h - (topOf(u) + 22) * s;
    const ally = u.team === 'player';
    const label = u.withdrawing ? `${u.def.name} (withdrawing)` : u.def.name;
    ctx.save();
    const fpx = Math.round(tpx(11));
    const th = fpx + 5;
    ctx.font = `600 ${fpx}px "Reem Kufi", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let tw = this._tagW.get(`${fpx}|${label}`);
    if (tw == null) {
      tw = ctx.measureText(label).width;
      this._tagW.set(`${fpx}|${label}`, tw);
    }
    const w = tw + 16;
    top = this.placeTag(x, top, w, th);
    ctx.fillStyle = 'rgba(14,10,18,0.78)';
    ctx.beginPath();
    rrect(ctx, x - w / 2, top - th / 2, w, th, th / 2);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = ally ? 'rgba(240,193,75,0.85)' : u.withdrawing ? 'rgba(160,160,160,0.6)' : 'rgba(255,120,90,0.8)';
    ctx.stroke();
    ctx.fillStyle = ally ? '#f6d27a' : u.withdrawing ? '#bdb3a0' : '#ffd0c0';
    ctx.fillText(label, x, top + 0.5);
    ctx.restore();
  }

  // ---------------------------------------------------------------- weather & grade

  updateWeather(dt, game) {
    const kind = this.settings.weather === false ? null : this.weatherOverride ?? game.weather;
    const v = this.view;
    const target = Math.round(({ snow: 130, blizzard: 340, rain: 240, embers: 55, inferno: 120, dust: 60, sandstorm: 300, fireflies: 34, mist: 0 }[kind] ?? 0) * (this.settings.lowFx ? 0.5 : 1));
    while (this.weather.length < target) {
      this.weather.push({ x: Math.random() * v.w, y: Math.random() * v.h, s: Math.random(), ph: Math.random() * TAU });
    }
    if (this.weather.length > target) this.weather.length = target;
    const camDx = this.cam.x - (this.lastCam ?? this.cam.x);
    this.lastCam = this.cam.x;
    for (const p of this.weather) {
      const depthK = 0.4 + p.s * 0.8;
      p.x -= camDx * depthK * 0.6;
      if (kind === 'snow') {
        p.y += (18 + p.s * 30) * dt;
        p.x += Math.sin(this.now * 0.8 + p.ph) * 12 * dt - 6 * dt;
      } else if (kind === 'blizzard') {
        p.y += (60 + p.s * 90) * dt;
        p.x -= (160 + p.s * 220) * dt;
      } else if (kind === 'rain') {
        p.y += (520 + p.s * 300) * dt;
        p.x -= 90 * dt;
      } else if (kind === 'embers' || kind === 'inferno') {
        p.y -= (14 + p.s * 26) * dt;
        p.x += Math.sin(this.now + p.ph) * 14 * dt + 8 * dt;
      } else if (kind === 'dust') {
        p.x += (40 + p.s * 70) * dt;
        p.y += Math.sin(this.now * 0.7 + p.ph) * 6 * dt;
      } else if (kind === 'sandstorm') {
        const gust = 1 + Math.max(0, Math.sin(this.now * 0.35)) * 0.8;
        p.x += (260 + p.s * 380) * gust * dt;
        p.y += Math.sin(this.now * 1.3 + p.ph) * 26 * dt + 8 * dt;
      } else if (kind === 'fireflies') {
        p.x += Math.sin(this.now * 0.6 + p.ph) * 14 * dt;
        p.y += Math.cos(this.now * 0.5 + p.ph * 1.7) * 10 * dt;
      }
      if (p.y > v.h + 10) {
        p.y = -10;
        p.x = Math.random() * v.w;
      }
      if (p.y < -12) {
        p.y = v.h + 8;
        p.x = Math.random() * v.w;
      }
      if (p.x < -20) p.x += v.w + 40;
      if (p.x > v.w + 20) p.x -= v.w + 40;
    }
  }

  // Universal dynamic lightmap: fires, burning walls, lava vents, fire arrows and lightning
  // cast warm flickering light across surrounding ground and silhouettes in a single lighter pass.
  drawDynamicLight(ctx, game, x0, x1) {
    if (this.settings.lowFx) return;
    const warm = this.glow('dynwarm', 'rgba(255,155,60,1)', 'rgba(255,70,15,0)');
    const cool = this.glow('dyncool', 'rgba(165,235,255,1)', 'rgba(80,170,255,0)');
    const dark = game.feat?.dark ?? 0;
    const boost = 1 + dark * 0.7;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Burning fortresses (stage >= 2) bathe walls and besiegers in flickering firelight.
    for (const teamId of ['player', 'enemy']) {
      const f = game.teams[teamId].fortress;
      if (!f || f.stage < 2) continue;
      if (f.x < x0 - 300 || f.x > x1 + 300) continue;
      const flick = 0.85 + Math.sin(this.now * 9.5 + f.x) * 0.15;
      const r = 180 + f.stage * 45;
      ctx.globalAlpha = Math.min(0.45, (0.09 + f.stage * 0.04) * flick * boost);
      ctx.drawImage(warm, f.x - r, FORT_BASE - r * 1.15, r * 2, r * 1.85);
    }
    // Ground oil fires.
    for (const h of game.hazards ?? []) {
      if (h.kind === 'stakes') continue;
      if (h.x + h.r < x0 - 120 || h.x - h.r > x1 + 120) continue;
      const flick = 0.85 + Math.sin(this.now * 12 + h.id) * 0.15;
      const r = h.r * 2.1;
      ctx.globalAlpha = Math.min(0.45, 0.22 * clamp(h.t, 0, 1) * flick * boost);
      ctx.drawImage(warm, h.x - r, laneY(0.5) - r * 0.75, r * 2, r * 1.25);
    }
    // Harrat lava vents.
    for (const p of this.props.back ?? []) {
      if (p.kind !== 'vent' || p.x < x0 - 160 || p.x > x1 + 160) continue;
      const pulse = 0.75 + Math.sin(this.now * 2.8 + p.seed * 6) * 0.25;
      const r = 95 * p.s;
      ctx.globalAlpha = 0.2 * pulse * boost;
      ctx.drawImage(warm, p.x - r, p.y - r * 0.85, r * 2, r * 1.25);
    }
    // Active lightning bolts illuminate nearby warriors.
    for (const b of this.fx.bolts ?? []) {
      const pt = b.path?.[b.path.length - 1];
      if (!pt || pt[0] < x0 - 200 || pt[0] > x1 + 200) continue;
      const a = clamp((b.life - b.age) / b.life, 0, 1);
      ctx.globalAlpha = 0.34 * a;
      ctx.drawImage(cool, pt[0] - 130, pt[1] - 130, 260, 260);
    }
    // Burning soldiers & fire arrows (capped to keep pass lean).
    let n = 0;
    for (const u of game.units) {
      if (n >= 16 || u.dead || u.sheltered || u.burnT <= 0) continue;
      if (u.x < x0 - 80 || u.x > x1 + 80) continue;
      ctx.globalAlpha = 0.14 * boost;
      ctx.drawImage(warm, u.x - 46, laneY(u.z) - 56, 92, 74);
      n++;
    }
    ctx.restore();
  }

  // Dynamic time-of-day shift, volumetric diagonal sunbeams and rolling cloud shadow bands.
  drawAtmosphere(ctx, game, camX) {
    const v = this.view;
    const dark = game.feat?.dark ?? 0;
    const bl = biomeLight(game.map, dark);
    const kind = this.settings.weather === false ? null : this.weatherOverride ?? game.weather;
    // Battle drama progression: sunlit opening → golden clash → dusky siege haze as walls burn.
    const maxStage = Math.max(game.teams.player.fortress?.stage ?? 0, game.teams.enemy.fortress?.stage ?? 0);
    const drama = clamp(game.time / 540, 0, 0.5) + maxStage * 0.1 + (game.siege?.stage ?? 0) * 0.14;
    if (drama > 0.08 && !bl.night) {
      ctx.save();
      const a = Math.min(0.22, drama * 0.18);
      ctx.fillStyle = game.map.props === 'snow' ? `rgba(75,92,140,${a * 0.7})` : `rgba(175,86,32,${a})`;
      ctx.fillRect(0, 0, v.w, v.h * 0.72);
      ctx.restore();
    }
    if (this.settings.lowFx || bl.night || kind === 'rain' || kind === 'blizzard') return;
    // Volumetric diagonal sunbeams slanting across the valley.
    if (bl.beam) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = bl.beam;
      const skew = bl.dir * 190;
      const span = v.w + 520;
      for (let i = 0; i < 3; i++) {
        const bw = 110 + i * 48;
        const bx = ((((i * 420 + this.now * (6 + i * 2) - camX * 0.12) % span) + span) % span) - 260;
        const pulse = 0.65 + Math.sin(this.now * 0.45 + i * 2.1) * 0.35;
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + bw, 0);
        ctx.lineTo(bx + bw + skew, v.h);
        ctx.lineTo(bx + skew, v.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    // Soft drifting cloud shadow bands along the ground plane.
    if (!this.settings.reduceMotion) {
      ctx.save();
      const groundTopScreen = GROUND_TOP - this.top;
      const span = v.w + 900;
      ctx.fillStyle = 'rgba(12,10,16,0.085)';
      for (let i = 0; i < 2; i++) {
        const cw = 320 + i * 160;
        const cx = ((((i * 680 + this.now * (14 + i * 5) - camX * 0.32) % span) + span) % span) - 420;
        ctx.beginPath();
        ctx.ellipse(cx, groundTopScreen + 85 + i * 24, cw * 0.5, 44, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawWeather(ctx, game, dt = 1 / 60) {
    const kind = this.settings.weather === false ? null : this.weatherOverride ?? game.weather;
    const v = this.view;
    if (kind === 'mist' || kind === 'fireflies' || kind === 'blizzard') {
      const ms = this.glow('mist', 'rgba(220,230,235,1)', 'rgba(220,230,235,0)');
      ctx.globalAlpha = kind === 'blizzard' ? 0.16 : 0.1;
      for (let i = 0; i < 3; i++) {
        const x = ((this.now * (8 + i * 5) - this.cam.x * (0.2 + i * 0.1)) % (v.w * 1.6)) - v.w * 0.3;
        const y = HORIZON_Y - this.top - 40 + i * 26;
        ctx.drawImage(ms, x - 360, y - 120, 720, 240);
      }
      ctx.globalAlpha = 1;
    }
    if (kind === 'snow' || kind === 'blizzard') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const p of this.weather) {
        const s = 1 + p.s * 2.2;
        if (kind === 'blizzard') {
          ctx.globalAlpha = 0.5 + p.s * 0.4;
          ctx.fillRect(p.x, p.y, s * 2.5, s * 0.8);
        } else {
          ctx.globalAlpha = 0.5 + p.s * 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, s * 0.8, 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    } else if (kind === 'rain') {
      ctx.strokeStyle = 'rgba(190,210,235,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const p of this.weather) {
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 4, p.y + 14 + p.s * 8);
      }
      ctx.stroke();
      if (rate(0.002, dt)) this.fx.flash = Math.max(this.fx.flash, 0.25);
    } else if (kind === 'embers' || kind === 'inferno' || kind === 'fireflies') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of this.weather) {
        const flick = 0.5 + Math.sin(this.now * 5 + p.ph * 3) * 0.5;
        ctx.globalAlpha = (kind === 'fireflies' ? 0.6 : 0.8) * flick;
        ctx.fillStyle = kind === 'fireflies' ? '#d8ff9a' : p.s > 0.6 ? '#ffcf7a' : '#ff7a2e';
        ctx.beginPath();
        ctx.arc(p.x, kind === 'fireflies' ? v.h * 0.55 + (p.y % (v.h * 0.4)) : p.y, 1 + p.s * 1.6, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    } else if (kind === 'dust') {
      ctx.fillStyle = 'rgba(240,200,150,0.35)';
      for (const p of this.weather) ctx.fillRect(p.x, p.y, 1 + p.s * 2, 1 + p.s);
    } else if (kind === 'sandstorm') {
      // Ochre veil, rolling dust banks and streaking grit.
      const gust = Math.max(0, Math.sin(this.now * 0.35));
      ctx.fillStyle = `rgba(196,132,66,${0.1 + gust * 0.08})`;
      ctx.fillRect(0, 0, v.w, v.h);
      const sb = this.glow('sand', 'rgba(214,160,96,1)', 'rgba(214,160,96,0)');
      ctx.globalAlpha = 0.2 + gust * 0.1;
      for (let i = 0; i < 4; i++) {
        const span = v.w * 1.8;
        const x = (((this.now * (90 + i * 45) - this.cam.x * (0.3 + i * 0.15)) % span) + span) % span - v.w * 0.4;
        const y = v.h * (0.3 + i * 0.17);
        ctx.drawImage(sb, x - 420, y - 160, 840, 320);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(236,196,140,0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const p of this.weather) {
        const len = 8 + p.s * 20;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - len, p.y - len * 0.06);
      }
      ctx.stroke();
    }
  }

  // The colour grade and the vignette, baked together into one small image (they are smooth, so
  // a quarter-size copy stretched over the screen looks the same) and drawn in a single pass.
  drawGrade(ctx, game) {
    const v = this.view;
    const grade = game.feat?.phases?.grade ?? game.grade;
    const key = `${grade.top}|${grade.bottom}|${Math.round(v.w)}x${Math.round(v.h)}`;
    if (this.gradeCache?.key !== key) {
      const w = Math.max(64, Math.round(v.w / 4));
      const h = Math.max(48, Math.round(v.h / 4));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      const lg = g.createLinearGradient(0, 0, 0, h);
      lg.addColorStop(0, grade.top);
      lg.addColorStop(0.6, 'rgba(0,0,0,0)');
      lg.addColorStop(1, grade.bottom);
      g.fillStyle = lg;
      g.fillRect(0, 0, w, h);
      g.save();
      g.scale(w / 512, h / 256);
      const vg = g.createRadialGradient(256, 128, 60, 256, 128, 300);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.fillStyle = vg;
      g.fillRect(0, 0, 512, 256);
      g.restore();
      this.gradeCache = { key, c };
    }
    ctx.drawImage(this.gradeCache.c, 0, 0, v.w, v.h);
  }

  drawMinimap(mctx, game, w, h) {
    mctx.clearRect(0, 0, w, h);
    const sx = w / game.width;
    mctx.fillStyle = 'rgba(10,14,16,0.75)';
    mctx.fillRect(0, 0, w, h);
    mctx.fillStyle = 'rgba(255,255,255,0.08)';
    mctx.fillRect(0, h * 0.62, w, h * 0.38);
    // Mud zones (Fihl / Skirmish Flooded Mud mutator).
    if (game.feat?.mud?.on || game.feat?.mud?.active) {
      mctx.fillStyle = 'rgba(130,92,48,0.45)';
      for (const [z0, z1] of game.feat.mud.zones ?? []) {
        mctx.fillRect(z0 * sx, h * 0.6, (z1 - z0) * sx, h * 0.4);
      }
    }
    // High-Ground Ridges.
    if (game.feat?.ridges?.length) {
      mctx.fillStyle = 'rgba(218,184,126,0.45)';
      for (const r of game.feat.ridges) {
        mctx.fillRect(r.a * sx, h * 0.56, (r.b - r.a) * sx, h * 0.14);
      }
    }
    // Destructible Earthwork Trenches.
    if (game.feat?.trenches?.length) {
      for (const tr of game.feat.trenches) {
        if (!tr.intact) continue;
        mctx.fillStyle = '#d49a4e';
        mctx.fillRect(tr.x * sx - 1.5, h * 0.25, 3, h * 0.55);
      }
    }
    // Coastal Signal Towers & active Greek Fire warning band.
    if (game.feat?.coast) {
      const c = game.feat.coast;
      for (const tw of c.towers) {
        mctx.fillStyle = tw.owner === 'player' ? '#70e0b4' : '#ff8c42';
        mctx.fillRect(tw.x * sx - 2, h * 0.14, 4, 5);
      }
      if (c.warning) {
        mctx.fillStyle = 'rgba(255, 110, 42, 0.55)';
        mctx.fillRect((c.warning.x - c.warning.r) * sx, h * 0.3, c.warning.r * 2 * sx, h * 0.48);
      }
    }
    for (const m of game.mines) {
      mctx.fillStyle = m.gold > 0 ? '#f2c14e' : '#555';
      mctx.fillRect(m.x * sx - 2, h * 0.55, 4, 4);
    }
    for (const teamId of ['player', 'enemy']) {
      const f = game.teams[teamId].fortress;
      if (!f) continue;
      mctx.fillStyle = f.alive ? teamColors(this.game, teamId).accent : '#444';
      mctx.fillRect(f.x * sx - 5, h * 0.18, 10, h * 0.62);
    }
    const pCol = teamColors(this.game, 'player');
    const eCol = teamColors(this.game, 'enemy');
    if (game.waystation) {
      const ws = game.waystation;
      const wx = ws.x * sx;
      mctx.fillStyle = ws.owner === 'player' ? pCol.light : ws.owner === 'enemy' ? eCol.accent : '#f2c14e';
      mctx.beginPath();
      mctx.moveTo(wx, h * 0.14);
      mctx.lineTo(wx + 4, h * 0.28);
      mctx.lineTo(wx, h * 0.42);
      mctx.lineTo(wx - 4, h * 0.28);
      mctx.closePath();
      mctx.fill();
    }
    const ob = game.objective;
    if (ob) {
      if (ob.zone) {
        mctx.fillStyle = ob.control === 'player' ? 'rgba(90,220,180,0.28)' : ob.control === 'enemy' ? 'rgba(255,90,60,0.25)' : 'rgba(240,193,75,0.24)';
        mctx.fillRect(ob.zone[0] * sx, 2, (ob.zone[1] - ob.zone[0]) * sx, h - 4);
      }
      if (ob.line != null && ob.phase === 0) {
        mctx.fillStyle = 'rgba(240,193,75,0.85)';
        mctx.fillRect(ob.line * sx - 0.5, 2, 1, h - 4);
      }
      if (ob.beacons) for (const b of ob.beacons) {
        mctx.fillStyle = b.lit ? '#ffd460' : '#6c6a72';
        mctx.fillRect(b.x * sx - 2, h * 0.16, 4, 5);
      }
      if (ob.wells) for (const wl of ob.wells) {
        mctx.fillStyle = wl.owner === 'player' ? '#70c8ff' : '#d67a54';
        mctx.fillRect(wl.x * sx - 2, h * 0.16, 4, 5);
      }
      if (ob.posts) for (const pt of ob.posts) {
        mctx.fillStyle = pt.owner === 'player' ? pCol.accent : pt.owner === 'enemy' ? eCol.accent : '#c9c2b2';
        mctx.fillRect(pt.x * sx - 2, h * 0.16, 4, 5);
      }
    }
    for (const u of game.units) {
      if (u.sheltered || hiddenInDark(game, u)) continue;
      const ux = u.x * sx;
      const uy = h * (0.35 + u.z * 0.3);
      if (u.def.objective) {
        mctx.fillStyle = '#ffe07a';
        mctx.fillRect(ux - 2.5, uy - 2, 5, 5);
        mctx.strokeStyle = '#1b130a';
        mctx.lineWidth = 0.8;
        mctx.strokeRect(ux - 2.5, uy - 2, 5, 5);
        continue;
      }
      if (u.def.hero || u.def.commander) {
        mctx.fillStyle = u.team === 'player' ? '#ffe07a' : '#ff9452';
        mctx.beginPath();
        mctx.moveTo(ux, uy - 3.5);
        mctx.lineTo(ux + 3.5, uy);
        mctx.lineTo(ux, uy + 3.5);
        mctx.lineTo(ux - 3.5, uy);
        mctx.closePath();
        mctx.fill();
        continue;
      }
      mctx.fillStyle = u.veteran ? '#f4cf6a' : (u.team === 'player' ? (u.type === 'miner' ? pCol.light : pCol.accent) : u.type === 'miner' ? '#ffb39f' : '#ff5233');
      const big = u.type === 'brute' || u.type === 'warlord' || u.def.beast;
      mctx.fillRect(ux - (big ? 2 : 1), uy, big ? 4 : 2, big ? 5 : 3);
    }
    // Pulsing danger rings on active tactical alerts.
    for (const a of this.alerts ?? []) {
      if (a.until <= this.now) continue;
      const pr = 3 + ((this.now * 14) % 9);
      mctx.strokeStyle = a.kind === 'gold' ? 'rgba(242,193,78,0.85)' : 'rgba(255,90,65,0.9)';
      mctx.lineWidth = 1.2;
      mctx.beginPath();
      mctx.arc(a.x * sx, h * 0.5, pr, 0, TAU);
      mctx.stroke();
    }
    const team = game.teams.player;
    if (team.stance === 'hold' && team.holdX != null) {
      mctx.fillStyle = '#ffffff';
      mctx.fillRect(team.holdX * sx - 0.5, 2, 1, h - 4);
    }
    mctx.strokeStyle = 'rgba(255,255,255,0.85)';
    mctx.lineWidth = 1;
    mctx.strokeRect(Math.max(0.5, this.cam.x * sx), 0.5, this.view.w * sx, h - 1);
  }
}
