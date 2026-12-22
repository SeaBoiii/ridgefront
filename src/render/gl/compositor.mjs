// The painter's table. The soldiers, the ground and the walls are drawn in ink on an ordinary 2D
// canvas, as they always were; everything that covers the whole screen is done here on the graphics
// card, where it costs next to nothing: the living backdrop, light and shadow, smoke and flame,
// weather, bloom and the colour grade.
//
//   1. back     the map's painting, moving: no sharper than the painting itself is
//   2. scene    the ink field over it, lit, with shafts of light and blown sand
//      sprites  smoke, dust, flame and sparks, then the weather, straight on top
//   3. bloom    what glows, halved four times and added back up
//   4. final    heat shimmer, bloom, tone, grade, vignette and grain, onto the screen
//
// Where WebGL2 is missing or switched off, `enabled` stays false and the renderer paints the same
// things in 2D. Health bars and words go on a clear canvas above (`over`), so no light, shimmer or
// grade ever touches them.
import { buildMask, sceneryOf } from '../scenery.mjs';
import { SpriteBatch, STRIDE, MAX_SPRITES, rgba } from './sprites.mjs';
import {
  MAX_LIGHTS, MAX_HEATS, SCREEN_VS, BACK_FS, SCENE_FS, SPRITE_VS, SPRITE_FS, WEATHER_VS, WEATHER_FS, BRIGHT_FS, DOWN_FS, UP_FS, FINAL_FS,
} from './shaders.mjs';

const NOISE = 256;
const BLOOM_STEPS = 4;
const KEEP_MAPS = 3;

// How many of each thing the sky throws at the field, and how fast the wind carries it (field units
// a second for the nearest; the far ones go slower).
export const WEATHER = {
  dust: { id: 1, n: 90, wind: [95, 0] },
  snow: { id: 2, n: 260, wind: [-10, 46] },
  blizzard: { id: 3, n: 620, wind: [-310, 122] },
  rain: { id: 4, n: 460, wind: [-160, 800] },
  embers: { id: 5, n: 80, wind: [11, -34] },
  inferno: { id: 6, n: 180, wind: [16, -42] },
  sandstorm: { id: 7, n: 520, wind: [560, 9] },
  fireflies: { id: 8, n: 44, wind: [0, 0] },
};

// Four kinds of cloudy noise that repeat without a seam, one in each channel.
export function buildNoise(size = NOISE, seed = 7) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const lattice = Array.from({ length: 4096 }, r);
  const out = new Uint8Array(size * size * 4);
  const layers = [[4, 5, 0.55, 0], [6, 5, 0.55, 991], [18, 3, 0.5, 2203]];
  layers.forEach(([base, octaves, gain, off], ch) => {
    const v = new Float32Array(size * size);
    let lo = Infinity;
    let hi = -Infinity;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0;
        let amp = 1;
        let f = base;
        for (let o = 0; o < octaves; o++) {
          const gx = (x / size) * f;
          const gy = (y / size) * f;
          const x0 = Math.floor(gx);
          const y0 = Math.floor(gy);
          const tx = gx - x0;
          const ty = gy - y0;
          const u = tx * tx * (3 - 2 * tx);
          const w = ty * ty * (3 - 2 * ty);
          const at = (a, b) => lattice[((a % f) * 157 + (b % f) * 419 + off + o * 683) & 4095];
          const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * u;
          const bot = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * u;
          sum += (top + (bot - top) * w) * amp;
          amp *= gain;
          f *= 2;
        }
        v[y * size + x] = sum;
        if (sum < lo) lo = sum;
        if (sum > hi) hi = sum;
      }
    }
    for (let i = 0; i < v.length; i++) out[i * 4 + ch] = Math.round(((v[i] - lo) / (hi - lo)) * 255);
  });
  for (let i = 0; i < size * size; i++) out[i * 4 + 3] = Math.floor(r() * 256);
  return out;
}

class Program {
  constructor(gl, vs, fs) {
    const make = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const a = make(gl.VERTEX_SHADER, vs);
    const b = make(gl.FRAGMENT_SHADER, fs);
    this.gl = gl;
    this.id = gl.createProgram();
    gl.attachShader(this.id, a);
    gl.attachShader(this.id, b);
    gl.linkProgram(this.id);
    if (!gl.getProgramParameter(this.id, gl.LINK_STATUS)) {
      throw new Error(`shader: ${gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(this.id)}`);
    }
    gl.deleteShader(a);
    gl.deleteShader(b);
    this.at = new Map();
  }

  use() {
    this.gl.useProgram(this.id);
    return this;
  }

  loc(name) {
    let l = this.at.get(name);
    if (l === undefined) this.at.set(name, l = this.gl.getUniformLocation(this.id, name));
    return l;
  }

  f(name, ...v) {
    this.gl[`uniform${v.length}f`](this.loc(name), ...v);
    return this;
  }

  i(name, v) {
    this.gl.uniform1i(this.loc(name), v);
    return this;
  }

  v4(name, arr, n) {
    if (n) this.gl.uniform4fv(this.loc(name), arr, 0, n * 4);
    return this;
  }
}

export class Compositor {
  constructor(source) {
    this.source = source;
    this.supported = false;
    this.enabled = false;
    this.slow = false;
    this.canvas = null;
    this.over = null;
    this.gl = null;
    this.batch = new SpriteBatch();
    this.maps = new Map();
    this.lightAt = new Float32Array(MAX_LIGHTS * 4);
    this.lightCol = new Float32Array(MAX_LIGHTS * 3);
    this.heat = new Float32Array(MAX_HEATS * 4);
    this.drift = [0, 0];
    if (typeof document === 'undefined' || !source?.parentElement) return;
    const layer = (name) => {
      const c = document.createElement('canvas');
      c.className = name;
      c.setAttribute('aria-hidden', 'true');
      c.hidden = true;
      return c;
    };
    // Ask first for a real graphics card. A browser that has to imitate one is slower at this than at
    // plain 2D, so `slow` tells the renderer to leave it alone unless the player insists.
    const want = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' };
    this.canvas = layer('scene-gl');
    let gl = this.canvas.getContext('webgl2', { ...want, failIfMajorPerformanceCaveat: true });
    if (!gl) {
      this.canvas = layer('scene-gl');
      gl = this.canvas.getContext('webgl2', want);
      this.slow = true;
    }
    if (!gl) return;
    this.gl = gl;
    try {
      this.build();
    } catch (err) {
      console.warn('The painted light is off:', err.message);
      return;
    }
    const over = layer('scene-over');
    this.over = over.getContext('2d');
    source.after(this.canvas, over);
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.supported = false;
      this.setEnabled(false);
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      try {
        this.build();
      } catch {
        this.supported = false;
      }
    });
    this.supported = true;
  }

  build() {
    const gl = this.gl;
    this.maps.clear();
    this.size = '';
    this.sourceSize = '';
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.prog = {
      back: new Program(gl, SCREEN_VS, BACK_FS),
      scene: new Program(gl, SCREEN_VS, SCENE_FS),
      sprite: new Program(gl, SPRITE_VS, SPRITE_FS),
      weather: new Program(gl, WEATHER_VS, WEATHER_FS),
      bright: new Program(gl, SCREEN_VS, BRIGHT_FS),
      down: new Program(gl, SCREEN_VS, DOWN_FS),
      up: new Program(gl, SCREEN_VS, UP_FS),
      final: new Program(gl, SCREEN_VS, FINAL_FS),
    };
    this.empty = gl.createVertexArray();
    this.spriteVao = gl.createVertexArray();
    this.spriteBuf = gl.createBuffer();
    gl.bindVertexArray(this.spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuf);
    gl.bufferData(gl.ARRAY_BUFFER, MAX_SPRITES * STRIDE * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    this.ink = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.noise = this.texture(gl.LINEAR, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NOISE, NOISE, 0, gl.RGBA, gl.UNSIGNED_BYTE, buildNoise());
    this.blank = this.texture(gl.NEAREST, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([26, 32, 38, 255]));
    this.targets = [];
    this.back = null;
    this.supported = true;
  }

  texture(filter, wrap) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  }

  setEnabled(on) {
    this.enabled = !!(on && this.supported);
    if (!this.canvas || !this.over) return;
    this.canvas.hidden = !this.enabled;
    this.over.canvas.hidden = !this.enabled;
    // The ink canvas still takes the clicks and touches, so it is only made clear, not hidden.
    this.source.classList.toggle('under-gl', this.enabled);
  }

  // The scene and the bloom steps, sized to the screen.
  resize(w, h) {
    const size = `${w}x${h}`;
    if (this.size === size) return;
    this.size = size;
    const gl = this.gl;
    for (const c of [this.canvas, this.over.canvas]) {
      c.width = w;
      c.height = h;
    }
    for (const t of this.targets) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    const target = (tw, th) => {
      const tex = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
      if (this.hdr) gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, tw, th);
      else gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, tw, th);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fbo, w: tw, h: th };
    };
    this.targets = [target(w, h)];
    // A card may offer float targets and still refuse this one: fall back to ordinary colour.
    if (this.hdr && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      this.hdr = false;
      this.size = '';
      this.resize(w, h);
      return;
    }
    for (let i = 1; i <= BLOOM_STEPS; i++) this.targets.push(target(Math.max(2, w >> i), Math.max(2, h >> i)));
    this.target = target;
    this.backSize = '';
  }

  // The backdrop's own target. On a very sharp screen the painting is stretched, so there is nothing to
  // gain from working its water and sky out once for every pixel of the screen.
  backTarget(fine) {
    const k = Math.max(0.5, Math.min(1, Math.ceil(fine * 8) / 8));
    const w = Math.ceil(this.canvas.width * k);
    const h = Math.ceil(this.canvas.height * k);
    if (this.backSize !== `${w}x${h}`) {
      this.backSize = `${w}x${h}`;
      if (this.back) {
        this.gl.deleteTexture(this.back.tex);
        this.gl.deleteFramebuffer(this.back.fbo);
      }
      this.back = this.target(w, h);
    }
    return this.back;
  }

  // A map's painting and the mask of what may move in it. The last few are kept.
  prepare(map, img) {
    let m = this.maps.get(map.id);
    if (m && m.img === img) {
      this.maps.delete(map.id);
      this.maps.set(map.id, m);
      return m;
    }
    const gl = this.gl;
    const back = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    const w = 560;
    const h = Math.round((w * img.height) / img.width);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, w, h);
    const mask = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, buildMask(g.getImageData(0, 0, w, h).data, w, h, sceneryOf(map), map.horizon));
    m = { img, back, mask };
    this.maps.set(map.id, m);
    for (const [id, old] of this.maps) {
      if (this.maps.size <= KEEP_MAPS) break;
      gl.deleteTexture(old.back);
      gl.deleteTexture(old.mask);
      this.maps.delete(id);
    }
    return m;
  }

  // Start a frame: the words' canvas is wiped and handed back, ready to draw on.
  begin() {
    this.batch.clear();
    this.resize(this.source.width, this.source.height);
    const o = this.over;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, o.canvas.width, o.canvas.height);
    return o;
  }

  bind(unit, tex) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  }

  into(t) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t?.fbo ?? null);
    gl.viewport(0, 0, t?.w ?? this.canvas.width, t?.h ?? this.canvas.height);
  }

  // f: everything about this frame, in field units (see Renderer.composite).
  render(f) {
    if (!this.enabled) return false;
    const gl = this.gl;
    const { w, h } = f.view;
    const sc = f.scenery;
    const time = f.time % 7200;
    const pic = f.map && f.img ? this.prepare(f.map, f.img) : null;

    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.empty);
    const sky = f.sky;
    const sun = [sky.x + sc.sun[0] * sky.w, sky.y + sc.sun[1] * sky.h];

    // 1. The painting behind the field.
    const fine = pic ? pic.img.width / (sky.w * f.pixel) : 1;
    const back = this.backTarget(fine);
    this.bind(1, pic?.back ?? this.blank);
    this.bind(2, pic?.mask ?? this.blank);
    this.bind(3, this.noise);
    this.into(back);
    this.prog.back.use().i('uBack', 1).i('uMask', 2).i('uNoise', 3)
      .f('uView', w, h).f('uSky', sky.x, sky.y, sky.w, sky.h).f('uHorizon', f.horizon).f('uFloor', f.floor).f('uTime', time)
      .f('uLod', pic ? Math.max(0, Math.log2(fine * (this.canvas.width / back.w)) - 0.25) : 0)
      .f('uHaze', ...f.haze).f('uMist', f.mist).f('uSun', ...sun).f('uSunCol', ...sc.sunColor).f('uRays', f.rays)
      .f('uNight', sc.night ? 1 : 0).f('uClouds', f.clouds).f('uDusk', ...f.dusk)
      .f('uGlow', ...(sc.glow ? [sky.x + sc.glow[0] * sky.w, sky.y + sc.glow[1] * sky.h, sc.glow[2] * sky.w, 1] : [0, 0, 1, 0]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 2. The field, fresh from the 2D canvas, laid over it.
    this.bind(0, this.ink);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const size = `${this.source.width}x${this.source.height}`;
    if (this.sourceSize !== size) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.source);
      this.sourceSize = size;
    } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.source);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const n = Math.min(MAX_LIGHTS, f.lights.length);
    for (let i = 0; i < n; i++) {
      const l = f.lights[i];
      this.lightAt.set([l[0], l[1], l[2], l[3]], i * 4);
      this.lightCol.set([l[4], l[5], l[6]], i * 3);
    }
    this.bind(1, back.tex);
    const p = this.prog.scene.use().i('uInk', 0).i('uBack', 1).i('uNoise', 3)
      .f('uView', w, h).f('uCam', f.camX).f('uTime', time).f('uAmbient', ...f.ambient)
      .f('uSun', ...sun).f('uSunCol', ...sc.sunColor).f('uRays', f.rays).f('uClouds', f.clouds).f('uStorm', ...f.storm)
      .i('uLights', n).v4('uLight', this.lightAt, n);
    if (n) gl.uniform3fv(p.loc('uLightCol'), this.lightCol, 0, n * 3);
    this.into(this.targets[0]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Smoke and fire over the scene, then whatever the sky throws. A puff hides the glow behind it.
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    const b = this.batch;
    if (b.n) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuf);
      gl.bufferData(gl.ARRAY_BUFFER, MAX_SPRITES * STRIDE * 4, gl.DYNAMIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.data, 0, b.n * STRIDE);
      this.prog.sprite.use().i('uNoise', 3).f('uView', w, h).f('uLean', sc.dir * 0.7, -0.7).f('uTint', ...f.air);
      gl.bindVertexArray(this.spriteVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.n);
    }
    const wx = WEATHER[f.weather];
    if (wx) {
      const gust = f.weather === 'sandstorm' ? 1 + Math.max(0, Math.sin(f.time * 0.35)) * 0.8 : 1;
      this.drift[0] += wx.wind[0] * gust * f.dt;
      this.drift[1] += wx.wind[1] * f.dt;
      this.prog.weather.use().f('uView', w, h).f('uDrift', this.drift[0], this.drift[1], f.camX, time).i('uKind', wx.id);
      gl.bindVertexArray(this.empty);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(wx.n * f.density));
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.empty);

    // 3. Bloom, down and back up.
    const T = this.targets;
    const step = (prog, from, to, gain) => {
      this.into(to);
      this.bind(0, from.tex);
      prog.use().i('uTex', 0).f('uTexel', 1 / from.w, 1 / from.h);
      if (gain != null) prog.f('uGain', gain);
      if (prog === this.prog.bright) prog.f('uKnee', this.hdr ? 1.04 : 0.93, this.hdr ? 1.8 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    step(this.prog.bright, T[0], T[1]);
    for (let i = 2; i <= BLOOM_STEPS; i++) step(this.prog.down, T[i - 1], T[i]);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = BLOOM_STEPS; i > 1; i--) step(this.prog.up, T[i], T[i - 1], 0.85);
    gl.disable(gl.BLEND);

    // 4. Onto the screen.
    const hn = Math.min(MAX_HEATS, f.heats.length);
    for (let i = 0; i < hn; i++) this.heat.set(f.heats[i], i * 4);
    this.into(null);
    this.bind(0, T[0].tex);
    this.bind(1, T[1].tex);
    this.prog.final.use().i('uTex', 0).i('uBloomTex', 1).f('uTime', time).f('uTrauma', f.trauma).f('uBloom', 0.34).f('uGrain', 0.018)
      .f('uTop', ...rgba(f.grade.top)).f('uBottom', ...rgba(f.grade.bottom)).f('uAspect', w / h).i('uHeats', hn).v4('uHeat', this.heat, hn);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
}
