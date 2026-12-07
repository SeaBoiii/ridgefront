import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { ALL_TRAINABLE, CAMPAIGN, FACTIONS, MAPS, RESEARCH, TIPS, TRAINABLE, UNITS } from '../src/data.mjs';

const art = (name) => new URL(`../assets/art/${name}`, import.meta.url);

test('every painted asset and font the game loads is in the repository', async () => {
  for (const name of ['fort-player.webp', 'logo.webp', ...Object.values(FACTIONS).map((f) => f.art), ...MAPS.map((m) => m.art)]) {
    assert.ok(existsSync(art(name)), `missing assets/art/${name}`);
  }
  const { HISTORY } = await import('../src/history.mjs');
  for (const h of HISTORY) assert.ok(existsSync(art(`portraits/${h.id}.webp`)), `missing portrait for ${h.id}`);
  for (const name of ['reem-kufi-latin.woff2', 'OFL.txt']) {
    assert.ok(existsSync(new URL(`../assets/fonts/${name}`, import.meta.url)), `missing assets/fonts/${name}`);
  }
});

test('every map names a scenery set and the campaign visits every map and faction', () => {
  const sets = ['desert', 'persian', 'marsh', 'highland', 'lava', 'snow', 'river', 'orchard', 'nile', 'nubia', 'zagros', 'plain', 'dunes'];
  for (const m of MAPS) assert.ok(sets.includes(m.props), `${m.name} has no scenery set`);
  const used = new Set(CAMPAIGN.map((l) => l.map));
  for (const m of MAPS) assert.ok(used.has(m.id), `${m.name} is never fought over in the campaign`);
  const factions = new Set(CAMPAIGN.map((l) => l.enemy.faction));
  for (const f of Object.keys(FACTIONS)) assert.ok(factions.has(f), `the campaign never fights the ${f} faction`);
});

test('campaign levels reference real maps, units and tips', () => {
  // Ids are save keys: unique, 1..n in some order (the later battles were slotted in among
  // the first nineteen), and the first battle comes first.
  const ids = CAMPAIGN.map((l) => l.id);
  assert.deepEqual([...ids].sort((a, b) => a - b), ids.map((_, i) => i + 1), 'level ids are 1..n, each once');
  assert.equal(ids[0], 1);
  for (const level of CAMPAIGN) {
    assert.ok(MAPS.some((m) => m.id === level.map), `${level.name}: unknown map ${level.map}`);
    for (const t of level.units) assert.ok(TRAINABLE.includes(t), `${level.name}: ${t} is not trainable`);
    for (const t of level.enemy.units) assert.ok(ALL_TRAINABLE.includes(t), `${level.name}: the enemy cannot train ${t}`);
    assert.ok(FACTIONS[level.enemy.faction], `${level.name}: unknown faction ${level.enemy.faction}`);
    for (const t of level.enemy.start ?? []) assert.ok(UNITS[t], `${level.name}: starts with unknown ${t}`);
    for (const a of level.allies ?? []) {
      assert.ok(a.spawn.includes(a.hero) && UNITS[a.hero].hero, `${level.name}: allies need their hero`);
      for (const t of a.spawn) assert.ok(UNITS[t]?.hero, `${level.name}: ally ${t} is not a hero unit`);
    }
    if (level.unlock) assert.ok(level.units.includes(level.unlock), `${level.name}: unlocks a unit it does not allow`);
    for (const tip of level.tips ?? []) assert.ok(TIPS[tip], `${level.name}: unknown tip ${tip}`);
    for (const s of level.enemy.script ?? []) for (const t of s.spawn) assert.ok(UNITS[t], `${level.name}: script spawns unknown ${t}`);
    assert.ok(level.par > 0 && level.brief.length > 20);
  }
});

test('trainable units have unique hotkeys and research prerequisites exist', () => {
  const keys = TRAINABLE.map((t) => UNITS[t].hotkey);
  assert.equal(new Set(keys).size, keys.length);
  for (const r of RESEARCH) {
    for (const t of r.needs ?? []) assert.ok(UNITS[t], `${r.id} needs unknown unit ${t}`);
    if (r.after) assert.ok(RESEARCH.some((x) => x.id === r.after), `${r.id} follows unknown research ${r.after}`);
  }
});

test('the archived first version ships alongside the game', async () => {
  const { readFile } = await import('node:fs/promises');
  const html = await readFile(new URL('../archived/index.html', import.meta.url), 'utf8');
  assert.match(html, /archived first version/);
  assert.match(html, /src="\.\/src\/main\.mjs"/, 'the archive must use relative paths so it works under /archived/');
  for (const f of ['src/main.mjs', 'src/engine.mjs', 'src/styles.css']) assert.ok(existsSync(new URL(`../archived/${f}`, import.meta.url)), `missing archived/${f}`);
  const build = await readFile(new URL('../scripts/build.mjs', import.meta.url), 'utf8');
  assert.match(build, /'archived'/, 'the build must copy archived/ into dist/');
});

test('every scenery sprite and sound recording the game loads is in the repository', async () => {
  const { SPRITES } = await import('../src/render/props.mjs');
  for (const [kind, spec] of Object.entries(SPRITES)) {
    assert.ok(existsSync(new URL(`../assets/art/props/${spec.file}`, import.meta.url)), `missing sprite for ${kind}`);
  }
  const src = readFileSync(new URL('../src/audio.mjs', import.meta.url), 'utf8');
  const samples = JSON.parse(`{${src.match(/const SAMPLES = \{([^}]*)\}/)[1].replace(/(\w+):/g, '"$1":').replace(/,\s*$/, '')}}`);
  for (const [name, takes] of Object.entries(samples)) {
    for (let i = 1; i <= takes; i++) assert.ok(existsSync(new URL(`../assets/audio/${name}_${i}.mp3`, import.meta.url)), `missing ${name}_${i}.mp3`);
  }
  for (const bed of src.match(/const AMBIENCE = \{([^}]*)\}/)[1].matchAll(/: '([a-z_]+)'/g)) {
    assert.ok(existsSync(new URL(`../assets/audio/amb-${bed[1]}.mp3`, import.meta.url)), `missing ambience ${bed[1]}`);
  }
});
