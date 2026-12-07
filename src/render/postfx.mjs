// Thin zero-dependency WebGL2 post-processing pass: filmic soft bloom on fire/lightning,
// real-time rising heat shimmer over flames & lava vents, subtle gouache paper-tooth grain,
// and trauma-driven chromatic impact punch. Falls back transparently to pure Canvas 2D.

const VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uTime;
uniform float uTrauma;
uniform float uBloom;
uniform float uGrain;
uniform int uHeatCount;
uniform vec4 uHeat[8]; // (u, v, radiusU, strength)
out vec4 fragColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 bright(vec3 c) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float k = smoothstep(0.70, 1.05, l);
  return c * k;
}

void main() {
  vec2 uv = vUv;
  // Real-time rising heat shimmer above burning walls, naphtha fire patches and lava vents.
  for (int i = 0; i < 8; i++) {
    if (i >= uHeatCount) break;
    vec4 h = uHeat[i];
    vec2 d = uv - h.xy;
    float rx = d.x / max(0.015, h.z);
    float ry = d.y / max(0.03, h.z * 1.7);
    // Shimmer rises upward above the flame source (d.y < 0 in top-down UV).
    if (ry < 0.35 && ry > -1.45) {
      float fall = exp(-(rx * rx * 2.2 + pow((ry + 0.45) * 1.15, 2.0)));
      float w = sin(uv.y * 92.0 + uTime * 9.5 + float(i) * 2.1) * cos(uv.x * 46.0 - uTime * 5.2);
      uv.x += w * fall * h.w * 0.0032;
      uv.y += w * fall * h.w * 0.0012;
    }
  }
  uv = clamp(uv, vec2(0.001), vec2(0.999));

  // Trauma-driven chromatic impact punch on Heavy Stone hits and citadel collapse.
  float ca = uTrauma * uTrauma * 0.0042;
  vec3 col;
  if (ca > 0.0003) {
    col.r = texture(uTex, clamp(uv + vec2(ca, 0.0), 0.0, 1.0)).r;
    col.g = texture(uTex, uv).g;
    col.b = texture(uTex, clamp(uv - vec2(ca, 0.0), 0.0, 1.0)).b;
  } else {
    col = texture(uTex, uv).rgb;
  }

  // Soft 9-tap HDR-style bloom on glowing embers, fire, parries and lightning.
  if (uBloom > 0.01) {
    vec2 px = uTexel * 3.2;
    vec3 b = bright(col) * 0.24;
    b += bright(texture(uTex, uv + vec2( px.x,  0.0)).rgb) * 0.12;
    b += bright(texture(uTex, uv + vec2(-px.x,  0.0)).rgb) * 0.12;
    b += bright(texture(uTex, uv + vec2( 0.0,  px.y)).rgb) * 0.12;
    b += bright(texture(uTex, uv + vec2( 0.0, -px.y)).rgb) * 0.12;
    b += bright(texture(uTex, uv + vec2( px.x,  px.y)).rgb) * 0.07;
    b += bright(texture(uTex, uv + vec2(-px.x,  px.y)).rgb) * 0.07;
    b += bright(texture(uTex, uv + vec2( px.x, -px.y)).rgb) * 0.07;
    b += bright(texture(uTex, uv + vec2(-px.x, -px.y)).rgb) * 0.07;
    col += b * uBloom;
  }

  // Subtle gouache paper-tooth texture grain.
  if (uGrain > 0.001) {
    float g = (hash(floor(gl_FragCoord.xy * 0.5) + floor(uTime * 12.0) * 0.07) - 0.5) * uGrain;
    col += g;
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export class PostFX {
  constructor(sourceCanvas) {
    this.source = sourceCanvas;
    this.canvas = null;
    this.gl = null;
    this.supported = false;
    this.enabled = false;
    this.texW = 0;
    this.texH = 0;
    this.heatData = new Float32Array(32);
    if (typeof document === 'undefined' || !sourceCanvas?.parentElement) return;
    const c = document.createElement('canvas');
    c.className = 'postfx-canvas';
    c.setAttribute('aria-hidden', 'true');
    c.hidden = true;
    const gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return;
    const vs = compile(gl, gl.VERTEX_SHADER, VS);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    this.prog = prog;
    this.vao = gl.createVertexArray();
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.loc = {
      tex: gl.getUniformLocation(prog, 'uTex'),
      texel: gl.getUniformLocation(prog, 'uTexel'),
      time: gl.getUniformLocation(prog, 'uTime'),
      trauma: gl.getUniformLocation(prog, 'uTrauma'),
      bloom: gl.getUniformLocation(prog, 'uBloom'),
      grain: gl.getUniformLocation(prog, 'uGrain'),
      heatCount: gl.getUniformLocation(prog, 'uHeatCount'),
      heat: gl.getUniformLocation(prog, 'uHeat'),
    };
    c.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.supported = false;
      this.setEnabled(false);
    });
    sourceCanvas.insertAdjacentElement('afterend', c);
    this.canvas = c;
    this.gl = gl;
    this.supported = true;
  }

  setEnabled(on) {
    const active = !!(on && this.supported && this.canvas);
    this.enabled = active;
    if (this.canvas) this.canvas.hidden = !active;
  }

  render({ time = 0, trauma = 0, bloom = 0.42, grain = 0.022, heats = [] } = {}) {
    if (!this.enabled || !this.gl || !this.source) return false;
    const gl = this.gl;
    const w = this.source.width;
    const h = this.source.height;
    if (!w || !h) return false;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    if (this.texW !== w || this.texH !== h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.source);
      this.texW = w;
      this.texH = h;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.source);
    }
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.uniform1i(this.loc.tex, 0);
    gl.uniform2f(this.loc.texel, 1 / w, 1 / h);
    gl.uniform1f(this.loc.time, time);
    gl.uniform1f(this.loc.trauma, trauma);
    gl.uniform1f(this.loc.bloom, bloom);
    gl.uniform1f(this.loc.grain, grain);
    const n = Math.min(8, heats.length);
    for (let i = 0; i < n; i++) {
      this.heatData[i * 4] = heats[i][0];
      this.heatData[i * 4 + 1] = heats[i][1];
      this.heatData[i * 4 + 2] = heats[i][2];
      this.heatData[i * 4 + 3] = heats[i][3];
    }
    gl.uniform1i(this.loc.heatCount, n);
    if (n > 0) gl.uniform4fv(this.loc.heat, this.heatData);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
}
