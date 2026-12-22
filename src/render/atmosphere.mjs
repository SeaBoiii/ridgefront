// Sky, light, weather and air. The renderer paints the field; this paints everything around it.
//
// There are two ways to do that. With WebGL2 the compositor (gl/) does it all on the graphics card,
// and frame() below tells it what the day is like. Without it, or on a slow machine, the same things
// are drawn on the 2D canvas, more simply, by the draw* methods.
import { burns, FORT_BASE, HORIZON_Y, GROUND_TOP, laneY } from './field.mjs';
import { biomeLight } from './rig.mjs';
import { sceneryOf } from './scenery.mjs';
import { rgba } from './gl/sprites.mjs';
import { MAX_LIGHTS, MAX_HEATS } from './gl/shaders.mjs';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrap = (v, span) => ((v % span) + span) % span;
const CLEAR = [0, 0, 0, 0];

const WARM = [1, 0.52, 0.18];
const LAVA = [1, 0.4, 0.14];
const COOL = [0.55, 0.82, 1];

export class Atmosphere {
  constructor(renderer) {
    this.r = renderer;
    this.flakes = [];
    this.lightList = [];
    this.sky = { x: 0, y: 0, w: 1, h: 1 };
  }

  // What is falling or blowing just now, or null when the player has turned weather off.
  kind(game) {
    const r = this.r;
    return r.settings.weather === false ? null : r.weatherOverride ?? game.weather;
  }

  // How far the day has worn on: sunlit at the start, dusky by the time walls burn.
  drama(game) {
    const stage = Math.max(game.teams.player.fortress?.stage ?? 0, game.teams.enemy.fortress?.stage ?? 0);
    return clamp(game.time / 540, 0, 0.5) + stage * 0.1 + (game.siege?.stage ?? 0) * 0.14;
  }

  // Where the painting lies on screen (field units): its horizon sits on the field's, it slides
  // slowly as the camera moves, and it always reaches the top of the view, however far out you zoom.
  skyRect(game, camX, img) {
    const v = this.r.view;
    const top = this.r.effTop;
    const aspect = img ? img.width / img.height : 2.33;
    let h = (HORIZON_Y - Math.min(0, top)) / game.map.horizon;
    let w = h * aspect;
    const range = Math.max(1, game.width + 120 - v.w);
    let f = clamp((w - v.w) / range, 0, 0.3);
    if (w < v.w + range * 0.06) {
      w = v.w + range * 0.06;
      h = w / aspect;
      f = 0.06;
    }
    const s = this.sky;
    s.x = -(camX + 60) * f;
    s.y = HORIZON_Y - game.map.horizon * h - top;
    s.w = w;
    s.h = h;
    return s;
  }

  // ---------------------------------------------------------------- light

  // Everything that burns: fires, burning walls, lava, lightning, men alight. Each light is
  // [x, y, reach, strength, r, g, b] on the field, the strongest first.
  lights(game, x0, x1) {
    const { now, fx, props } = this.r;
    const out = this.lightList;
    out.length = 0;
    const boost = 1 + (game.feat?.dark ?? 0) * 0.6;
    const add = (x, y, reach, s, c) => {
      if (x > x0 - reach && x < x1 + reach) out.push([x, y, reach, s * boost, c[0], c[1], c[2]]);
    };
    for (const teamId of ['player', 'enemy']) {
      const f = game.teams[teamId].fortress;
      if (f && f.stage >= 2) add(f.x, FORT_BASE - 60, 230 + f.stage * 55, (0.4 + f.stage * 0.14) * (0.86 + Math.sin(now * 9.5 + f.x) * 0.09 + Math.sin(now * 23 + f.x) * 0.05), WARM);
    }
    for (const h of game.hazards ?? []) {
      if (burns(h)) add(h.x, laneY(0.5) - 16, h.r * 2.4, 1.05 * clamp(h.t, 0, 1) * (0.86 + Math.sin(now * 12 + h.id) * 0.14), WARM);
    }
    for (const p of props.back ?? []) {
      if (p.kind === 'vent') add(p.x, p.y - 8, 120 * p.s, 0.75 * (0.75 + Math.sin(now * 2.8 + p.seed * 6) * 0.25), LAVA);
    }
    for (const b of fx.bolts) {
      const end = b.path?.[b.path.length - 1];
      if (end) add(end[0], end[1], 210, 1.7 * clamp(1 - b.age / b.life, 0, 1), COOL);
    }
    for (const b of game.objective?.beacons ?? []) if (b.lit) add(b.x, laneY(0) - 46, 250, 0.8 * (0.9 + Math.sin(now * 10 + b.n) * 0.1), WARM);
    for (const p of game.projectiles) if (p.fire) add(p.x, laneY(p.z ?? 0.5) - p.y, 80, 0.55, WARM);
    for (const u of game.units) if (u.burnT > 0 && !u.dead && !u.sheltered) add(u.x, laneY(u.z) - 24, 72, 0.5, WARM);
    out.sort((a, b) => b[3] * b[2] - a[3] * a[2]);
    if (out.length > MAX_LIGHTS) out.length = MAX_LIGHTS;
    return out;
  }

  // Hot air that makes the view waver: [x, y, reach, strength], all as fractions of the screen.
  heats(game, camX) {
    const { view: v, effTop: top, props } = this.r;
    const out = [];
    const add = (x, y, reach, s) => {
      const u = (x - camX) / v.w;
      if (out.length < MAX_HEATS && u > -0.2 && u < 1.2) out.push([u, (y - top) / v.h, reach / v.w, s]);
    };
    for (const h of game.hazards ?? []) if (burns(h)) add(h.x, laneY(0.5), h.r, clamp(h.t, 0, 1));
    for (const teamId of ['player', 'enemy']) {
      const f = game.teams[teamId].fortress;
      if (f && f.stage >= 2) add(f.x, FORT_BASE - 90, 110, 0.35 + f.stage * 0.14);
    }
    for (const p of props.back ?? []) if (p.kind === 'vent') add(p.x, p.y, 55 * p.s, 0.75);
    return out;
  }

  // ---------------------------------------------------------------- the painted way (WebGL2)

  // This frame's day, for the compositor. (ox, oy) is the field point at the view's top left.
  frame(game, dt, ox, oy, trauma) {
    const r = this.r;
    const { map } = game;
    const s = sceneryOf(map);
    const dark = game.feat?.dark ?? 0;
    const kind = this.kind(game);
    const wild = kind === 'rain' || kind === 'blizzard' || kind === 'sandstorm';
    const img = r.images[map.art];
    const dusk = s.night ? 0 : Math.min(0.32, Math.max(0, this.drama(game) - 0.06) * 0.3);
    const gust = Math.max(0, Math.sin(r.now * 0.35));
    const lights = this.lights(game, r.cam.x, r.cam.x + r.view.w).map((l) => [l[0] - ox, l[1] - oy, ...l.slice(2)]);
    const day = 1 - dark * 0.78;
    return {
      map, img, scenery: s, view: r.view, pixel: r.view.scale * r.view.dpr, camX: ox, time: r.now, dt,
      sky: this.skyRect(game, ox, img),
      horizon: HORIZON_Y - r.effTop,
      floor: GROUND_TOP - r.effTop + 60, // the ground is solid from here down
      haze: rgba(map.haze).slice(0, 3).map((c, i) => c * s.ambient[i] * (s.night ? 0.42 : 1)),
      mist: clamp(s.haze * (kind === 'mist' ? 1.45 : kind === 'dust' ? 0.9 : 1), 0, 1),
      ambient: s.ambient,
      air: s.ambient.map((c) => c * day),
      rays: s.rays * (kind === 'rain' ? 0.15 : kind === 'blizzard' ? 0.1 : kind === 'sandstorm' ? 0.35 : 1) * (1 - dark) * (1 - dusk),
      clouds: wild ? 0.06 : s.night ? 0.12 : 0.24,
      dusk: map.props === 'snow' ? [0.3, 0.37, 0.58, dusk] : [0.66, 0.32, 0.16, dusk],
      storm: kind === 'sandstorm' ? [0.8, 0.6, 0.37, 0.24 + gust * 0.16]
        : kind === 'blizzard' ? [0.88, 0.92, 0.97, 0.26]
          : kind === 'rain' ? [0.52, 0.58, 0.66, 0.14] : CLEAR,
      weather: kind, density: 1,
      lights, heats: this.heats(game, r.cam.x),
      grade: game.feat?.phases?.grade ?? game.grade,
      trauma,
    };
  }

  // ---------------------------------------------------------------- the plain way (2D)

  drawSky(ctx, game, camX) {
    const { view: v, images, effTop: top } = this.r;
    const img = images[game.map.art];
    if (!img) {
      ctx.fillStyle = '#1a2026';
      ctx.fillRect(0, 0, v.w, v.h);
      return;
    }
    const s = this.skyRect(game, camX, img);
    // The painting is scaled and hazed once, at the size it has before any zoom, so zooming never
    // builds it again; and never larger than the picture itself.
    const W = Math.min(img.width, Math.ceil((HORIZON_Y / game.map.horizon) * (img.width / img.height) * v.baseScale * v.dpr));
    const H = Math.round((W * img.height) / img.width);
    const key = `${game.map.art}|${W}`;
    if (this.skyCache?.key !== key) {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, W, H);
      const foot = game.map.horizon * H;
      const grad = g.createLinearGradient(0, foot - H * 0.17, 0, foot);
      const [r, gg, b] = rgba(game.map.haze).map((n) => Math.round(n * 255));
      grad.addColorStop(0, `rgba(${r},${gg},${b},0)`);
      grad.addColorStop(1, `rgba(${r},${gg},${b},0.38)`);
      g.fillStyle = grad;
      g.fillRect(0, foot - H * 0.17, W, H * 0.17 + 2);
      this.skyCache = { key, c };
    }
    // Without a zoom it is copied pixel for pixel, which is a good deal cheaper than stretching it.
    const k = v.scale * v.dpr;
    if (Math.abs(s.w * k - W) < 1.5) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.skyCache.c, Math.round(s.x * k), Math.round(s.y * k));
      ctx.restore();
    } else ctx.drawImage(this.skyCache.c, s.x, s.y, s.w, s.h);
    if (this.r.settings.lowFx) return;
    const bl = biomeLight(game.map, game.feat?.dark ?? 0);
    const still = this.r.settings.reduceMotion;
    // Thin high cloud.
    if (!bl.night && !still) {
      const puff = this.r.glow('cloudwisp', 'rgba(255,244,225,0.75)', 'rgba(255,244,225,0)');
      const span = v.w + 760;
      ctx.globalAlpha = game.map.props === 'snow' ? 0.14 : 0.1;
      for (let i = 0; i < 4; i++) {
        ctx.drawImage(puff, wrap(i * 410 + this.r.now * (5 + i * 1.8) - camX * 0.18, span) - 540, 28 + (i % 3) * 44 - top, 360, 68);
      }
      ctx.globalAlpha = 1;
    }
    // Sun glinting on the far water.
    if (bl.water && !bl.night) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,240,195,0.34)';
      ctx.lineWidth = 1.2;
      const now = still ? 0 : this.r.now;
      for (let i = 0; i < 16; i++) {
        const x = wrap(i * 118 + Math.sin(now * 0.9 + i * 2.1) * 14 - camX * 0.22, v.w + 120) - 60;
        const y = HORIZON_Y - top - 12 + (i % 4) * 4.5;
        const len = 10 + Math.sin(now * 3.1 + i * 1.7) * 6;
        ctx.globalAlpha = 0.14 + Math.max(0, Math.sin(now * 2.4 + i * 1.9)) * 0.26;
        ctx.beginPath();
        ctx.moveTo(x - len, y);
        ctx.lineTo(x + len, y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Hawks circling over the field, more of them as men fall. Drawn in both ways of painting.
  drawBirds(ctx, game, camX) {
    const { now, view: v, settings, casualties } = this.r;
    const kind = this.kind(game);
    if (settings.lowFx || kind === 'blizzard' || kind === 'rain' || kind === 'sandstorm' || biomeLight(game.map, game.feat?.dark ?? 0).night) return;
    const birds = Math.min(5, 2 + Math.floor((casualties ?? 0) / 14));
    const span = v.w + 300;
    ctx.save();
    ctx.strokeStyle = 'rgba(28,22,18,0.62)';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    for (let i = 0; i < birds; i++) {
      const a = now * (0.28 + i * 0.06) + i * 1.7;
      const x = wrap(game.width * 0.5 + (i - 2) * 260 - camX * 0.45, span) - 120 + Math.cos(a) * (75 + i * 18);
      const y = 110 + (i % 3) * 32 + Math.sin(a) * 14 - this.r.effTop;
      // A few beats of the wings, then a long glide.
      const beat = Math.max(0, Math.sin(now * 0.7 + i * 2.3));
      const flap = Math.sin(now * (6.2 + i * 0.4) + i * 2) * 3.4 * beat - 0.8;
      const w = 5.5 + (i % 2) * 2;
      ctx.beginPath();
      ctx.moveTo(x - w, y + flap);
      ctx.quadraticCurveTo(x - w * 0.45, y - 2.5, x, y);
      ctx.quadraticCurveTo(x + w * 0.45, y - 2.5, x + w, y + flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawLights(ctx, game, x0, x1) {
    if (this.r.settings.lowFx) return;
    const warm = this.r.glow('dynwarm', 'rgba(255,155,60,1)', 'rgba(255,70,15,0)');
    const cool = this.r.glow('dyncool', 'rgba(165,235,255,1)', 'rgba(80,170,255,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, reach, s, , , blue] of this.lights(game, x0, x1)) {
      ctx.globalAlpha = Math.min(0.42, s * 0.24);
      ctx.drawImage(blue > 0.9 ? cool : warm, x - reach, y - reach * 0.75, reach * 2, reach * 1.5);
    }
    ctx.restore();
  }

  // Soft-edged picture of one sunbeam, lit from its top.
  beamSprite(color) {
    this.beams ??= new Map();
    let c = this.beams.get(color);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const g = c.getContext('2d');
    const across = g.createLinearGradient(0, 0, 64, 0);
    for (let i = 0; i <= 8; i++) across.addColorStop(i / 8, `rgba(255,255,255,${(Math.sin((i / 8) * Math.PI) ** 2).toFixed(3)})`);
    g.fillStyle = across;
    g.fillRect(0, 0, 64, 128);
    g.globalCompositeOperation = 'destination-in';
    const down = g.createLinearGradient(0, 0, 0, 128);
    down.addColorStop(0, 'rgba(0,0,0,0.9)');
    down.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = down;
    g.fillRect(0, 0, 64, 128);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, 64, 128);
    this.beams.set(color, c);
    return c;
  }

  // The light of the late day, sunbeams and the shadows of clouds.
  drawAir(ctx, game, camX) {
    const { view: v, now, settings } = this.r;
    const bl = biomeLight(game.map, game.feat?.dark ?? 0);
    const kind = this.kind(game);
    const drama = this.drama(game);
    if (drama > 0.08 && !bl.night) {
      const a = Math.min(0.22, drama * 0.18);
      ctx.fillStyle = game.map.props === 'snow' ? `rgba(75,92,140,${a * 0.7})` : `rgba(175,86,32,${a})`;
      ctx.fillRect(0, 0, v.w, v.h * 0.72);
    }
    if (settings.lowFx || bl.night || kind === 'rain' || kind === 'blizzard') return;
    if (bl.beam) {
      const beam = this.beamSprite(bl.beam.replace(/,[^,]*\)$/, ',1)'));
      const strength = rgba(bl.beam)[3] * 2.2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const w = 190 + i * 70;
        const x = wrap(i * 420 + now * (6 + i * 2) - camX * 0.12, v.w + 620) - 310;
        ctx.save();
        ctx.globalAlpha = strength * (0.65 + Math.sin(now * 0.45 + i * 2.1) * 0.35);
        // Beams lean away from the side the sun is on.
        ctx.transform(1, 0, (-bl.dir * 190) / v.h, 1, x, 0);
        ctx.drawImage(beam, 0, 0, w, v.h);
        ctx.restore();
      }
      ctx.restore();
    }
    if (settings.reduceMotion) return;
    const shade = this.r.glow('cloudshade', 'rgba(12,10,16,0.75)', 'rgba(12,10,16,0)');
    ctx.globalAlpha = 0.17;
    for (let i = 0; i < 2; i++) {
      const w = 520 + i * 220;
      const x = wrap(i * 680 + now * (14 + i * 5) - camX, v.w + 1000) - 700;
      ctx.drawImage(shade, x, GROUND_TOP - this.r.effTop + 10 + i * 24, w, 150);
    }
    ctx.globalAlpha = 1;
  }

  update(dt, game, painted) {
    const kind = this.kind(game);
    const { view: v, now, settings, cam } = this.r;
    const list = this.flakes;
    const want = painted ? 0 : Math.round(({ snow: 130, blizzard: 340, rain: 240, embers: 55, inferno: 120, dust: 60, sandstorm: 300, fireflies: 34 }[kind] ?? 0) * (settings.lowFx ? 0.5 : 1));
    while (list.length < want) list.push({ x: Math.random() * v.w, y: Math.random() * v.h, s: Math.random(), ph: Math.random() * TAU });
    if (list.length > want) list.length = want;
    const camDx = cam.x - (this.lastCam ?? cam.x);
    this.lastCam = cam.x;
    for (const p of list) {
      p.x -= camDx * (0.4 + p.s * 0.8) * 0.6;
      if (kind === 'snow') {
        p.y += (18 + p.s * 30) * dt;
        p.x += Math.sin(now * 0.8 + p.ph) * 12 * dt - 6 * dt;
      } else if (kind === 'blizzard') {
        p.y += (60 + p.s * 90) * dt;
        p.x -= (160 + p.s * 220) * dt;
      } else if (kind === 'rain') {
        p.y += (520 + p.s * 300) * dt;
        p.x -= 90 * dt;
      } else if (kind === 'embers' || kind === 'inferno') {
        p.y -= (14 + p.s * 26) * dt;
        p.x += Math.sin(now + p.ph) * 14 * dt + 8 * dt;
      } else if (kind === 'dust') {
        p.x += (40 + p.s * 70) * dt;
        p.y += Math.sin(now * 0.7 + p.ph) * 6 * dt;
      } else if (kind === 'sandstorm') {
        const gust = 1 + Math.max(0, Math.sin(now * 0.35)) * 0.8;
        p.x += (260 + p.s * 380) * gust * dt;
        p.y += Math.sin(now * 1.3 + p.ph) * 26 * dt + 8 * dt;
      } else if (kind === 'fireflies') {
        p.x += Math.sin(now * 0.6 + p.ph) * 14 * dt;
        p.y += Math.cos(now * 0.5 + p.ph * 1.7) * 10 * dt;
      }
      if (p.y > v.h + 10) {
        p.y = -10;
        p.x = Math.random() * v.w;
      } else if (p.y < -12) {
        p.y = v.h + 8;
        p.x = Math.random() * v.w;
      }
      if (p.x < -20) p.x += v.w + 40;
      else if (p.x > v.w + 20) p.x -= v.w + 40;
    }
  }

  drawWeather(ctx, game) {
    const kind = this.kind(game);
    const { view: v, now, cam, effTop: top } = this.r;
    const list = this.flakes;
    if (kind === 'mist' || kind === 'fireflies' || kind === 'blizzard') {
      const ms = this.r.glow('mist', 'rgba(220,230,235,1)', 'rgba(220,230,235,0)');
      ctx.globalAlpha = kind === 'blizzard' ? 0.16 : 0.1;
      for (let i = 0; i < 3; i++) {
        const x = wrap(now * (8 + i * 5) - cam.x * (0.2 + i * 0.1), v.w * 1.6 + 720) - v.w * 0.3 - 720;
        ctx.drawImage(ms, x, HORIZON_Y - top - 160 + i * 26, 720, 240);
      }
      ctx.globalAlpha = 1;
    }
    if (kind === 'snow' || kind === 'blizzard') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const p of list) {
        const s = 1 + p.s * 2.2;
        ctx.globalAlpha = 0.5 + p.s * 0.45;
        if (kind === 'blizzard') ctx.fillRect(p.x, p.y, s * 2.5, s * 0.8);
        else {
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
      for (const p of list) {
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 4, p.y + 14 + p.s * 8);
      }
      ctx.stroke();
    } else if (kind === 'embers' || kind === 'inferno' || kind === 'fireflies') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of list) {
        const flick = 0.5 + Math.sin(now * 5 + p.ph * 3) * 0.5;
        ctx.globalAlpha = (kind === 'fireflies' ? 0.6 : 0.8) * flick;
        ctx.fillStyle = kind === 'fireflies' ? '#d8ff9a' : p.s > 0.6 ? '#ffcf7a' : '#ff7a2e';
        ctx.beginPath();
        ctx.arc(p.x, kind === 'fireflies' ? v.h * 0.55 + (p.y % (v.h * 0.4)) : p.y, 1 + p.s * 1.6, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    } else if (kind === 'dust') {
      ctx.fillStyle = 'rgba(240,200,150,0.35)';
      for (const p of list) ctx.fillRect(p.x, p.y, 1 + p.s * 2, 1 + p.s);
    } else if (kind === 'sandstorm') {
      // An ochre veil, rolling banks of dust and streaks of grit.
      const gust = Math.max(0, Math.sin(now * 0.35));
      ctx.fillStyle = `rgba(196,132,66,${0.1 + gust * 0.08})`;
      ctx.fillRect(0, 0, v.w, v.h);
      const sb = this.r.glow('sand', 'rgba(214,160,96,1)', 'rgba(214,160,96,0)');
      ctx.globalAlpha = 0.2 + gust * 0.1;
      for (let i = 0; i < 4; i++) {
        ctx.drawImage(sb, wrap(now * (90 + i * 45) - cam.x * (0.3 + i * 0.15), v.w * 1.8) - v.w * 0.4 - 420, v.h * (0.3 + i * 0.17) - 160, 840, 320);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(236,196,140,0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const p of list) {
        const len = 8 + p.s * 20;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - len, p.y - len * 0.06);
      }
      ctx.stroke();
    }
  }

  // The colour grade and the vignette, baked together into one small image (they are smooth, so a
  // small copy stretched over the screen looks the same) and drawn in a single pass.
  drawGrade(ctx, game) {
    const { view: v } = this.r;
    const grade = game.feat?.phases?.grade ?? game.grade;
    const key = `${grade.top}|${grade.bottom}`;
    if (this.gradeCache?.key !== key) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const g = c.getContext('2d');
      const lg = g.createLinearGradient(0, 0, 0, 128);
      lg.addColorStop(0, grade.top);
      lg.addColorStop(0.6, 'rgba(0,0,0,0)');
      lg.addColorStop(1, grade.bottom);
      g.fillStyle = lg;
      g.fillRect(0, 0, 256, 128);
      const vg = g.createRadialGradient(128, 60, 40, 128, 60, 152);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.4)');
      g.fillStyle = vg;
      g.fillRect(0, 0, 256, 128);
      this.gradeCache = { key, c };
    }
    ctx.drawImage(this.gradeCache.c, 0, 0, v.w, v.h);
  }
}
