// The compositor's shaders (GLSL ES 3.00). See compositor.mjs for the order they run in.
// Positions are in field units on screen: (0, 0) is the top left of the view, y goes down.

export const MAX_LIGHTS = 14;
export const MAX_HEATS = 8;

// One triangle that covers the screen. vUv: (0, 0) top left.
export const SCREEN_VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// Pass 1: the living painting behind the field: clouds drift, rivers run, leaves stir, mist lies along
// the foot of the hills. Alpha carries how much a spot glows by itself, for the bloom.
export const BACK_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uBack;    // the map's painting
uniform sampler2D uMask;    // where it may move: r water, g leaves, b sky
uniform sampler2D uNoise;   // tiling: r slow clouds, g another, b ripples, a grain
uniform vec2 uView;
uniform vec4 uSky;          // where the painting lies on screen: left, top, width, height
uniform float uHorizon;
uniform float uFloor;       // below this the ground covers everything
uniform float uTime;
uniform float uLod;         // how much finer the painting is than the screen
uniform vec3 uHaze;
uniform float uMist;
uniform vec2 uSun;
uniform vec3 uSunCol;
uniform float uRays;
uniform float uNight;
uniform float uClouds;      // strength of the cloud shadows
uniform vec4 uGlow;         // a crater: x, y, radius, strength
uniform vec4 uDusk;         // the light as the battle wears on
out vec4 outColor;

float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
  vec2 p = vUv * uView;
  if (p.y > uFloor) {
    outColor = vec4(0.0);
    return;
  }
  vec2 uv = (p - uSky.xy) / uSky.zw;
  vec2 land = vec2(uv.x * uSky.z, p.y);
  vec3 back;
  float glow = 0.0;
  vec4 m = texture(uMask, uv);
  vec2 at = uv;
  // Leaves stir: the higher and leafier, the further.
  if (m.g > 0.02) {
    float gust = texture(uNoise, vec2(uv.x * 0.9 - uTime * 0.021, 0.31)).r;
    float wave = sin(uTime * 1.9 + uv.x * 210.0 + uv.y * 60.0) * 0.6 + sin(uTime * 3.1 + uv.x * 420.0) * 0.4;
    at.x += wave * m.g * (0.25 + gust) * 0.00085;
  }
  // Water: ripples that tighten towards the far bank, running downstream.
  float ripple = 0.0;
  if (m.r > 0.02) {
    float near = smoothstep(0.42, 0.74, uv.y);
    vec2 w = vec2(uv.x * mix(9.0, 4.2, near), uv.y * mix(92.0, 38.0, near));
    float a = texture(uNoise, w * 0.32 + vec2(uTime * 0.012, -uTime * 0.034)).b;
    float b = texture(uNoise, w * 0.51 + vec2(-uTime * 0.019, -uTime * 0.021)).b;
    ripple = (a + b - 1.0);
    at += vec2(ripple * 0.0044, ripple * 0.0064) * m.r * mix(0.55, 1.0, near);
    ripple = smoothstep(0.16, 0.42, a * b * 1.9 - 0.34 + ripple * 0.35) * m.r;
  }
  back = textureLod(uBack, at, uLod).rgb;
  if (m.b > 0.02) {
    // The sky drifts for ever without ever arriving: two copies slide the same way, and each fades
    // out before it has gone too far. Where a cloud would have to come from behind a cliff, the sky
    // stays as painted, or the cliff would leave a ghost beside itself.
    float speckle = texture(uNoise, uv * vec2(2.0, 1.0)).g;
    float t0 = fract(uTime / 46.0 + speckle * 0.35);
    float t1 = fract(t0 + 0.5);
    vec2 flow = vec2(-0.034, 0.0015) * m.b;
    vec2 a0 = at + flow * (t0 - 0.5);
    vec2 a1 = at + flow * (t1 - 0.5);
    vec3 c0 = mix(back, textureLod(uBack, a0, uLod).rgb, smoothstep(0.7, 0.98, texture(uMask, a0).b));
    vec3 c1 = mix(back, textureLod(uBack, a1, uLod).rgb, smoothstep(0.7, 0.98, texture(uMask, a1).b));
    back = mix(back, mix(c0, c1, abs(t0 * 2.0 - 1.0)), smoothstep(0.02, 0.5, m.b));
    if (uNight > 0.5) {
      // Stars, where the painted night is clear.
      vec2 cell = uv * vec2(190.0, 82.0);
      ivec2 id = ivec2(floor(cell));
      vec4 r = vec4(texelFetch(uNoise, id & 255, 0).a, texelFetch(uNoise, (id + ivec2(37, 91)) & 255, 0).a,
                    texelFetch(uNoise, (id + ivec2(151, 13)) & 255, 0).a, texelFetch(uNoise, (id + ivec2(67, 203)) & 255, 0).a);
      float star = smoothstep(0.05 + r.b * 0.13, 0.0, length(fract(cell) - vec2(0.2) - r.xy * 0.6)) * step(0.74, r.a);
      float twinkle = 0.55 + 0.45 * sin(uTime * (1.2 + r.b * 3.0) + r.a * 90.0);
      back += vec3(0.78, 0.88, 1.0) * star * twinkle * (0.3 + r.b * 0.8) * m.b * smoothstep(0.36, 0.16, lum(back));
    }
  }
  // The grain of the paper, so a painting stretched over a sharp screen keeps its texture.
  back *= 0.985 + 0.05 * (texture(uNoise, uv * vec2(9.0, 4.0)).a - 0.5);
  // Sun on the water.
  back += uSunCol * ripple * mix(0.17, 0.2, uNight);
  glow = ripple * 0.06;

  // A crater breathes, and lights the smoke above it.
  if (uGlow.w > 0.0) {
    vec2 d = (p - uGlow.xy) / uGlow.z;
    d.y *= d.y < 0.0 ? 0.62 : 1.9;
    float breath = 0.72 + 0.18 * sin(uTime * 0.9) + 0.1 * sin(uTime * 2.7 + 1.0);
    float smoke = 0.55 + 0.9 * texture(uNoise, vec2(uv.x * 2.2, uv.y * 2.0 + uTime * 0.03)).r;
    float g = exp(-dot(d, d) * 1.7) * breath * smoke * uGlow.w;
    back += vec3(1.0, 0.36, 0.1) * g * 0.75;
    glow = max(glow, g * 0.5);
  }

  if (p.y > uHorizon - 250.0) {
    // Cloud shadows cross the land, not the sky.
    float cs = texture(uNoise, vec2(land.x * 0.00042 - uTime * 0.0052, land.y * 0.0011)).r;
    back *= 1.0 - smoothstep(0.5, 0.72, cs) * uClouds * (1.0 - m.b) * smoothstep(uHorizon - 250.0, uHorizon - 60.0, p.y);
    // Mist along the foot of the hills, thicker and slower the further down it lies.
    float foot = smoothstep(uHorizon - 175.0, uHorizon - 22.0, p.y);
    float drift = texture(uNoise, vec2(land.x * 0.00072 - uTime * 0.0064, p.y * 0.0021 + uTime * 0.0012)).r * 0.6
                + texture(uNoise, vec2(land.x * 0.0017 + uTime * 0.0041, p.y * 0.0052)).g * 0.4;
    float mist = foot * (0.16 + smoothstep(0.36, 0.74, drift) * uMist * 0.8);
    back = mix(back, uHaze, clamp(mist, 0.0, 0.8));
  }

  // The sun's own light in the air around it.
  vec2 toSun = p - uSun;
  back += uSunCol * exp(-dot(toSun, toSun) / 42000.0) * uRays * 0.2 * (0.92 + 0.08 * sin(uTime * 0.7));
  // As the battle wears on, the day goes over to dusk.
  back = mix(back, uDusk.rgb, uDusk.a * smoothstep(uHorizon + 40.0, uHorizon - 320.0, p.y));
  outColor = vec4(back, clamp(glow, 0.0, 1.0));
}`;

// Pass 2: the ink field (the 2D canvas) laid over the painting and lit by the day and by whatever
// burns near it, with shafts of light and blown sand through the air.
export const SCENE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uInk;     // the field: soldiers, ground, walls (premultiplied)
uniform sampler2D uBack;    // pass 1
uniform sampler2D uNoise;
uniform vec2 uView;
uniform float uCam;
uniform float uTime;
uniform vec3 uAmbient;
uniform vec2 uSun;
uniform vec3 uSunCol;
uniform float uRays;
uniform float uClouds;
uniform vec4 uStorm;        // sand or snow in the air, and how thick
uniform int uLights;
uniform vec4 uLight[${MAX_LIGHTS}];     // x, y, radius, strength
uniform vec3 uLightCol[${MAX_LIGHTS}];
out vec4 outColor;

void main() {
  vec2 p = vUv * uView;
  vec4 ink = texture(uInk, vUv);
  vec4 back = texture(uBack, vec2(vUv.x, 1.0 - vUv.y));
  vec3 fire = vec3(0.0);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLights) break;
    vec2 d = p - uLight[i].xy;
    d.y *= 1.35;
    float f = max(0.0, 1.0 - dot(d, d) / (uLight[i].z * uLight[i].z));
    fire += uLightCol[i] * f * f * uLight[i].w;
  }
  vec3 col = back.rgb * (1.0 + fire * 0.22) * (1.0 - ink.a) + fire * 0.05;
  float glow = back.a * (1.0 - ink.a);
  if (ink.a > 0.0) {
    float shade = texture(uNoise, vec2((p.x + uCam) * 0.00042 - uTime * 0.0052, p.y * 0.0011)).r;
    vec3 light = uAmbient * (1.0 - smoothstep(0.5, 0.72, shade) * uClouds * 0.85) + fire * 0.8;
    // Flames, sparks and lightning drawn in ink glow by themselves.
    float hot = clamp(smoothstep(0.975, 1.0, ink.r) * smoothstep(0.16, 0.5, ink.r - ink.b) + smoothstep(0.965, 1.0, min(ink.r, min(ink.g, ink.b))), 0.0, 1.0);
    col += mix(ink.rgb * light, ink.rgb * max(vec3(1.0), light), hot);
    glow += hot * ink.a * 0.75;
  }

  // Shafts of light, soft-edged, fanning out from the sun wherever it stands.
  if (uRays > 0.01) {
    vec2 d = p - uSun;
    float far = length(d);
    vec2 dir = d / max(far, 1.0);
    float a = texture(uNoise, dir * 0.42 + vec2(uTime * 0.0021, 0.17)).r;
    float b = texture(uNoise, dir * 0.83 + vec2(-uTime * 0.0034, 0.61)).g;
    float shaft = smoothstep(0.44, 0.84, a * 0.65 + b * 0.35);
    float reach = smoothstep(20.0, 240.0, far) * exp(-far / 620.0);
    col += uSunCol * shaft * reach * uRays * mix(0.3, 0.17, ink.a);
  }

  // Sand and snow in the wind: banks of it, rolling.
  if (uStorm.a > 0.001) {
    float bank = texture(uNoise, vec2((p.x + uCam * 0.5) * 0.0009 - uTime * 0.11, p.y * 0.0018 + sin(uTime * 0.3) * 0.02)).r * 0.6
               + texture(uNoise, vec2((p.x + uCam * 0.8) * 0.0023 - uTime * 0.21, p.y * 0.0044)).g * 0.4;
    float k = clamp(uStorm.a * (0.45 + smoothstep(0.3, 0.75, bank) * 1.1), 0.0, 0.88);
    col = mix(col, uStorm.rgb * (0.82 + bank * 0.36), k);
    glow *= 1.0 - k;
  }
  outColor = vec4(col, clamp(glow, 0.0, 1.0));
}`;

// Smoke, dust, flame, embers and sparks, each a small square drawn many times over.
export const SPRITE_VS = `#version 300 es
layout(location = 0) in vec4 aPos;    // x, y, size, turn
layout(location = 1) in vec4 aColor;
layout(location = 2) in vec4 aKind;   // kind, age 0..1, seed, stretch
uniform vec2 uView;
out vec2 vQ;
out vec4 vColor;
out vec4 vKind;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vQ = q;
  vColor = aColor;
  vKind = aKind;
  float c = cos(aPos.w), s = sin(aPos.w);
  vec2 k = q * aPos.z * vec2(1.0, aKind.w);
  vec2 p = aPos.xy + vec2(k.x * c - k.y * s, k.x * s + k.y * c);
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
}`;

export const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 vQ;
in vec4 vColor;
in vec4 vKind;
uniform sampler2D uNoise;
uniform vec2 uLean;     // which way the light comes from
uniform vec3 uTint;     // the day's light on smoke and dust
out vec4 outColor;
void main() {
  float d = length(vQ);
  float t = vKind.y;
  int kind = int(vKind.x + 0.5);
  if (kind == 0) {
    // A puff that breaks up as it ages, lit from the sun's side.
    vec2 at = vQ * 0.085 + vec2(vKind.z, vKind.z * 1.7);
    float n = texture(uNoise, at + vec2(0.0, t * 0.05)).r * 0.65 + texture(uNoise, at * 2.4).b * 0.35;
    float body = smoothstep(1.0, 0.12, d + (0.5 - n) * (0.75 + t * 1.1));
    float a = body * vColor.a;
    if (a < 0.004) discard;
    float side = clamp(dot(vQ, uLean) * 0.34 + (n - 0.5) * 0.7, -0.4, 0.45);
    outColor = vec4(vColor.rgb * uTint * (1.0 + side) * a, a);
  } else if (kind == 1) {
    // An ember or a mote.
    float a = pow(max(0.0, 1.0 - d), 2.2) * vColor.a;
    outColor = vec4(vColor.rgb * a * 1.25, a * 0.12);
  } else if (kind == 2) {
    // A lick of flame: white-hot at the foot, red and torn at the tip.
    float n = texture(uNoise, vec2(vQ.x * 0.11 + vKind.z, vQ.y * 0.09 + t * 0.35 + vKind.z * 2.3)).b;
    float up = (1.0 - vQ.y) * 0.5;
    float wide = mix(0.78, 0.1, up * up);
    float body = smoothstep(wide, wide * 0.15, abs(vQ.x + (n - 0.5) * 0.8 * up)) * smoothstep(1.0, 0.72, vQ.y) * smoothstep(0.0, 0.3 + t * 0.4, 1.0 - up + (n - 0.5) * 0.7);
    float heat = body * (1.0 - t);
    vec3 c = mix(vec3(0.75, 0.1, 0.02), vec3(1.0, 0.42, 0.08), smoothstep(0.05, 0.45, heat));
    c = mix(c, vec3(1.0, 0.86, 0.46), smoothstep(0.45, 0.95, heat));
    outColor = vec4(c * vColor.rgb * heat * vColor.a * 1.35, heat * vColor.a * 0.5);
  } else {
    // A spark: a short bright scratch that tapers behind.
    float along = (vQ.y + 1.0) * 0.5;
    float a = smoothstep(1.0, 0.0, abs(vQ.x) / max(0.06, along)) * along * vColor.a;
    outColor = vec4(mix(vColor.rgb, vec3(1.0), 0.35 * along) * a * 1.7, a * 0.2);
  }
}`;

// Weather: nothing is stored for a flake but its number. Where it is follows from that, the time
// and the wind.
export const WEATHER_VS = `#version 300 es
uniform vec2 uView;
uniform vec4 uDrift;    // how far the wind has carried things, how far the camera has moved, time
uniform int uKind;      // 1 dust 2 snow 3 blizzard 4 rain 5 embers 6 inferno 7 sandstorm 8 fireflies
out vec2 vQ;
out vec4 vColor;
flat out int vShape;    // 0 soft dot, 1 streak
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  float id = float(gl_InstanceID) + 1.0;
  float a = hash(id), b = hash(id + 0.37), s = hash(id + 0.71), ph = hash(id + 0.13) * 6.2832;
  float k = 0.4 + s * 0.8;
  float time = uDrift.w;
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vec2 box = uView + vec2(80.0, 60.0);
  vec2 at = vec2(a * box.x + uDrift.x * k - uDrift.z * k * 0.6, b * box.y + uDrift.y * k);
  vec2 size = vec2(1.0);
  vec2 along = vec2(1.0, 0.0);
  vec4 c = vec4(1.0);
  vShape = 0;
  if (uKind == 2) {
    at.x += sin(time * 0.8 + ph) * 13.0;
    size = vec2(1.1 + s * s * 3.4);
    // The nearest flakes are out of focus.
    c = vec4(vec3(1.0), s > 0.93 ? 0.34 : 0.45 + s * 0.45);
    if (s > 0.93) size *= 2.3;
  } else if (uKind == 3) {
    size = vec2(4.0 + s * 9.0, 0.9 + s * 1.3);
    along = normalize(vec2(-1.0, 0.36));
    c = vec4(vec3(1.0), 0.32 + s * 0.4);
    vShape = 1;
  } else if (uKind == 4) {
    size = vec2(8.0 + s * 9.0, 0.55 + s * 0.35);
    along = normalize(vec2(-0.2, 1.0));
    c = vec4(0.76, 0.85, 0.96, 0.2 + s * 0.24);
    vShape = 1;
  } else if (uKind == 5 || uKind == 6) {
    at.x += sin(time + ph) * 15.0;
    float flick = 0.45 + 0.55 * sin(time * (3.0 + s * 4.0) + ph * 3.0);
    size = vec2(1.1 + s * s * 2.2);
    c = vec4(mix(vec3(1.35, 0.4, 0.1), vec3(1.3, 0.72, 0.28), step(0.7, s)), -max(0.0, flick) * 0.95);
  } else if (uKind == 7) {
    at.y += sin(time * 1.3 + ph) * 15.0;
    size = vec2(9.0 + s * 21.0, 0.5 + s * 0.6);
    along = normalize(vec2(1.0, 0.05));
    c = vec4(0.95, 0.8, 0.58, 0.16 + s * 0.3);
    vShape = 1;
  } else if (uKind == 8) {
    at += vec2(sin(time * 0.6 + ph) * 26.0, cos(time * 0.5 + ph * 1.7) * 18.0);
    float flick = 0.5 + 0.5 * sin(time * 2.1 + ph * 3.0);
    size = vec2(1.6 + s * 1.7);
    c = vec4(vec3(0.86, 1.15, 0.4), -flick * flick * 0.9);
  } else {
    // Dust hanging in the sunlight.
    at.y += sin(time * 0.7 + ph) * 9.0;
    size = vec2(0.9 + s * 2.0);
    c = vec4(1.0, 0.86, 0.64, 0.1 + 0.26 * s * (0.6 + 0.4 * sin(time * 1.1 + ph)));
  }
  at = mod(at, box) - vec2(40.0, 30.0);
  if (uKind == 8) at.y = uView.y * 0.52 + mod(at.y, uView.y * 0.42);
  vec2 side = vec2(-along.y, along.x);
  vec2 p = at + along * q.x * size.x + side * q.y * size.y;
  vQ = q;
  vColor = c;
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
}`;

// A negative alpha means light added to the scene rather than paint over it.
export const WEATHER_FS = `#version 300 es
precision mediump float;
in vec2 vQ;
in vec4 vColor;
flat in int vShape;
out vec4 outColor;
void main() {
  float a = vShape == 1 ? (1.0 - vQ.y * vQ.y) * (1.0 - vQ.x * vQ.x) : smoothstep(1.0, 0.25, length(vQ));
  a *= abs(vColor.a);
  outColor = vec4(vColor.rgb * a, vColor.a < 0.0 ? 0.0 : a);
}`;

// Bloom: keep what glows, halve it a few times, then add the steps back up.
export const BRIGHT_FS = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform vec2 uKnee;     // from what brightness paint glows whatever its alpha says
out vec4 outColor;
vec3 hot(vec2 uv) {
  vec4 c = texture(uTex, uv);
  float top = max(c.r, max(c.g, c.b));
  return min(c.rgb * max(c.a, smoothstep(uKnee.x, uKnee.y, top)), vec3(1.8));
}
void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  outColor = vec4((hot(uv + uTexel * vec2(-1.0, -1.0)) + hot(uv + uTexel * vec2(1.0, -1.0))
                 + hot(uv + uTexel * vec2(-1.0, 1.0)) + hot(uv + uTexel * vec2(1.0, 1.0))) * 0.25, 1.0);
}`;

export const DOWN_FS = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
out vec4 outColor;
void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec3 c = texture(uTex, uv).rgb * 4.0;
  c += texture(uTex, uv + uTexel * vec2(-1.0, -1.0)).rgb + texture(uTex, uv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture(uTex, uv + uTexel * vec2(-1.0, 1.0)).rgb + texture(uTex, uv + uTexel * vec2(1.0, 1.0)).rgb;
  outColor = vec4(c * 0.125, 1.0);
}`;

export const UP_FS = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uGain;
out vec4 outColor;
void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec3 c = texture(uTex, uv + uTexel * vec2(-1.0, 0.0)).rgb + texture(uTex, uv + uTexel * vec2(1.0, 0.0)).rgb
         + texture(uTex, uv + uTexel * vec2(0.0, -1.0)).rgb + texture(uTex, uv + uTexel * vec2(0.0, 1.0)).rgb;
  c = c * 2.0 + texture(uTex, uv + uTexel * vec2(-0.5, -0.5)).rgb + texture(uTex, uv + uTexel * vec2(0.5, -0.5)).rgb
              + texture(uTex, uv + uTexel * vec2(-0.5, 0.5)).rgb + texture(uTex, uv + uTexel * vec2(0.5, 0.5)).rgb;
  outColor = vec4(c * uGain / 12.0, 1.0);
}`;

// The last pass: shimmer over the fires, a jolt when something heavy lands, the bloom, the colour
// grade and the vignette, and a breath of paper grain.
export const FINAL_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uBloomTex;
uniform float uTime;
uniform float uTrauma;
uniform float uBloom;
uniform float uGrain;
uniform vec4 uTop;
uniform vec4 uBottom;
uniform float uAspect;
uniform int uHeats;
uniform vec4 uHeat[${MAX_HEATS}];   // x, y, radius (all as fractions of the screen), strength
out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 scene(vec2 uv) { return texture(uTex, vec2(uv.x, 1.0 - uv.y)).rgb; }
void main() {
  vec2 uv = vUv;
  for (int i = 0; i < ${MAX_HEATS}; i++) {
    if (i >= uHeats) break;
    vec4 h = uHeat[i];
    vec2 d = (uv - h.xy) / vec2(max(0.015, h.z), max(0.03, h.z * 1.7));
    if (d.y > 0.35 || d.y < -1.45) continue;
    float fall = exp(-(d.x * d.x * 2.2 + pow((d.y + 0.45) * 1.15, 2.0)));
    float w = sin(uv.y * 92.0 + uTime * 9.5 + float(i) * 2.1) * cos(uv.x * 46.0 - uTime * 5.2);
    uv += vec2(w * 0.0027, w * 0.001) * fall * h.w;
  }
  uv = clamp(uv, vec2(0.001), vec2(0.999));
  float jolt = uTrauma * uTrauma * 0.0042;
  vec3 c = scene(uv);
  if (jolt > 0.0003) {
    c.r = scene(clamp(uv + vec2(jolt, 0.0), 0.0, 1.0)).r;
    c.b = scene(clamp(uv - vec2(jolt, 0.0), 0.0, 1.0)).b;
  }
  c += texture(uBloomTex, vec2(uv.x, 1.0 - uv.y)).rgb * uBloom;
  // Bright paint rolls off instead of clipping; everything else is left as it was painted.
  c = mix(c, 0.86 + 0.14 * (1.0 - exp(-(c - 0.86) / 0.24)), step(0.86, c));
  // The map's grade: a tint from above, a deeper one towards the camera.
  c = mix(c, uTop.rgb, uTop.a * (1.0 - smoothstep(0.0, 0.6, vUv.y)));
  c = mix(c, uBottom.rgb, uBottom.a * smoothstep(0.62, 1.0, vUv.y));
  vec2 v = (vUv - vec2(0.5, 0.46)) * vec2(min(uAspect, 1.9) * 0.56, 1.0);
  c *= 1.0 - 0.34 * smoothstep(0.3, 0.86, length(v));
  // A little more life in the colours, and a hair more contrast.
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 1.07);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.1);
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * uGrain;
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
