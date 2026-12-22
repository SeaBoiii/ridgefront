import assert from 'node:assert/strict';
import test from 'node:test';
import { MAPS } from '../src/data.mjs';
import { biomeLight, depthInk } from '../src/render/rig.mjs';
import { Effects, GroundWear } from '../src/render/effects.mjs';
import { Compositor } from '../src/render/gl/compositor.mjs';
import { AudioEngine, BIOME_REVERB, VOICES } from '../src/audio.mjs';

test('biome lighting profiles and depth-tiered ink cover every map cleanly', () => {
  for (const m of MAPS) {
    const bl = biomeLight(m, 0);
    assert.ok(bl.dir === 1 || bl.dir === -1, `${m.id} has valid light direction`);
    assert.ok(typeof bl.rim === 'string' && bl.rim.startsWith('rgba('), `${m.id} has rim tint`);
    assert.equal(bl.farTint.length, 3, `${m.id} has farTint RGB`);
    const front = depthInk(1, m, 0);
    const back = depthInk(0, m, 0);
    assert.notEqual(front.ink, back.ink, `${m.id} lifts back-lane ink toward haze`);
  }
  const lava = biomeLight(MAPS.find((m) => m.id === 'cinder'), 0);
  const snow = biomeLight(MAPS.find((m) => m.id === 'frostmere'), 0);
  const night = biomeLight(MAPS.find((m) => m.id === 'sunscar'), 0.85);
  const river = biomeLight(MAPS.find((m) => m.id === 'euphrates'), 0);
  assert.equal(lava.dir, -1);
  assert.equal(snow.dir, 1);
  assert.equal(night.night, true);
  assert.equal(river.water, true);
});

test('GroundWear stamps expiring and evicted decals and clears cleanly', () => {
  const fx = new Effects();
  assert.ok(fx.wear instanceof GroundWear);
  fx.decal({ kind: 'crater', x: 920, y: 500, r: 24, life: 1 });
  fx.update(3.5);
  assert.equal(fx.decals.length, 0, 'expired decal leaves active list');
  assert.equal(fx.wear.stamped, 1, 'expired decal stamps permanently into GroundWear');

  for (let i = 0; i < 270; i++) fx.decal({ kind: 'stain', x: 500 + i * 2, y: 510, r: 3, life: 20 });
  assert.ok(fx.decals.length <= 260, 'active decal list stays capped');
  assert.ok(fx.wear.stamped >= 11, 'evicted decals stamp into GroundWear instead of vanishing');

  fx.clear();
  assert.equal(fx.wear.stamped, 0);
});

test('the compositor stays out of the way when WebGL2 or the page is missing', () => {
  const c = new Compositor(null);
  assert.equal(c.supported, false);
  assert.equal(c.enabled, false);
  c.setEnabled(true);
  assert.equal(c.enabled, false, 'it cannot be switched on without WebGL2');
  assert.equal(c.render({}), false);
});

test('AudioEngine biome reverb, faction voices, mono mode, and Siege Hour tempo work headlessly', () => {
  for (const m of MAPS) {
    assert.ok(BIOME_REVERB[m.id] > 0.5 && BIOME_REVERB[m.id] < 2.0, `BIOME_REVERB defined for ${m.id}`);
  }
  for (const f of ['ember', 'persian', 'byzantine', 'nubian']) {
    assert.equal(VOICES[f].id, f);
  }
  const a = new AudioEngine();
  a.setMono(true);
  assert.equal(a.spatial(2000).pan, 0, 'mono mode collapses stereo pan to 0');
  a.setMono(false);
  assert.notEqual(a.spatial(2000).pan, 0, 'stereo mode restores panning');

  a.music.mode = 'battle';
  a.music.voice = VOICES.byzantine;
  a.setBattleContext({ mapId: 'cinder', stealth: true, siegeStage: 2, clashCount: 18 });
  assert.equal(a.biomeWet, BIOME_REVERB.cinder);
  assert.equal(a.music.stealth, true);
  assert.equal(a.music.tempo, VOICES.byzantine.tempo + 14);
});
