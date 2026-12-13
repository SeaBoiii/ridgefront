// The game's content, checked against the code that reads it. Forty battles of data are too much
// to hold in one head: each check here stands for a defect that once shipped (an upgrade that
// could never be bought, a phase key nobody read, a technology that did not exist, a speech for a
// commander who never arrived). A typo in the data should fail here, not in a player's battle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAMPAIGN, UNITS, RESEARCH, CAPSTONES, ALL_RESEARCH, MAPS } from '../src/data.mjs';
import { PLAYER_FACTIONS } from '../src/council.mjs';
import { TRIALS } from '../src/trials.mjs';
import { SPEECHES } from '../src/speeches.mjs';
import { FIELD_SCHOOL } from '../src/fieldschool.mjs';
import { SURVIVAL_TECH, SURVIVAL_MUTATORS } from '../src/sim/game.mjs';

const research = Object.fromEntries(ALL_RESEARCH.map((r) => [r.id, r]));
const offered = (r, units) => !r.needs || r.needs.some((t) => units.has(t));
const num = (lvl) => CAMPAIGN.indexOf(lvl) + 1;

test('every Forge upgrade a battle offers can be bought there (its prerequisite is offered too)', () => {
  const armies = [
    ...CAMPAIGN.map((l) => [`battle ${num(l)} (${l.name})`, l.units]),
    ...PLAYER_FACTIONS.map((f) => [`playing as ${f.name}`, f.units ?? []]),
  ];
  const stuck = [];
  for (const [where, list] of armies) {
    const units = new Set(list);
    for (const r of ALL_RESEARCH) {
      if (!offered(r, units) || !r.after) continue;
      if (!offered(research[r.after], units)) stuck.push(`${where}: ${r.name} waits on ${research[r.after].name}, which is not offered`);
    }
  }
  assert.deepEqual(stuck, []);
});

test('Forge upgrades name real units, real prerequisites and real pairs', () => {
  for (const r of ALL_RESEARCH) {
    for (const t of [...(r.needs ?? []), ...(r.for ?? [])]) assert.ok(UNITS[t], `${r.id}: unit ${t}`);
    if (r.after) assert.ok(research[r.after], `${r.id}: after ${r.after}`);
  }
  for (const c of CAPSTONES) assert.equal(CAPSTONES.filter((x) => x.pair === c.pair).length, 2, `${c.id}: its pair has two`);
  assert.equal(RESEARCH.length + CAPSTONES.length, ALL_RESEARCH.length);
});

test('battle phases use only the keys the phase code reads', () => {
  // Read by updatePhases in src/sim/features.mjs.
  const known = new Set(['at', 'name', 'sub', 'gold', 'weather', 'storm', 'dark', 'grade', 'lull']);
  const src = readFileSync(new URL('../src/sim/features.mjs', import.meta.url), 'utf8');
  for (const k of known) if (k !== 'at') assert.ok(src.includes(`next.${k}`), `updatePhases reads next.${k}`);
  for (const l of CAMPAIGN) {
    for (const ph of l.features?.phases ?? []) {
      for (const k of Object.keys(ph)) assert.ok(known.has(k), `battle ${num(l)} (${l.name}), phase "${ph.name}": unknown key "${k}"`);
      if (ph.weather === 'sandstorm') assert.ok(ph.storm, `battle ${num(l)} (${l.name}), phase "${ph.name}": a sandstorm should set storm: true`);
    }
  }
});

test('every unit a battle spawns, trains or unlocks exists', () => {
  for (const l of CAMPAIGN) {
    for (const t of [...l.units, ...(l.enemy.units ?? [])]) assert.ok(UNITS[t], `battle ${num(l)}: unit ${t}`);
    if (l.unlock) assert.ok(UNITS[l.unlock], `battle ${num(l)}: unlocks ${l.unlock}`);
    for (const s of l.enemy.script ?? []) for (const t of s.spawn ?? []) assert.ok(UNITS[t], `battle ${num(l)} script at ${s.t}s: unit ${t}`);
    for (const a of l.allies ?? []) assert.ok(UNITS[a.hero], `battle ${num(l)}: ally ${a.hero}`);
    assert.ok(MAPS.some((m) => m.id === l.map), `battle ${num(l)}: map ${l.map}`);
  }
});

test('trial rules name units the battle actually has', () => {
  for (const t of TRIALS) {
    const lvl = CAMPAIGN.find((l) => l.id === t.level);
    assert.ok(lvl, `${t.id}: level ${t.level}`);
    for (const u of t.mods.without ?? []) assert.ok(lvl.units.includes(u), `${t.id} (${t.name}) bans ${u}, which battle ${num(lvl)} never offers`);
    for (const u of t.mods.units ?? []) assert.ok(lvl.units.includes(u) || u === 'miner', `${t.id} (${t.name}) allows ${u}, which battle ${num(lvl)} never offers`);
  }
});

test('the Last Stand escalates with real technologies and mutators that do something', () => {
  for (const id of SURVIVAL_TECH) assert.ok(research[id], `Last Stand technology ${id}`);
  const src = readFileSync(new URL('../src/sim/game.mjs', import.meta.url), 'utf8');
  for (const m of SURVIVAL_MUTATORS) assert.ok(src.includes(`mutator === '${m}'`), `the ${m} mutator has an effect`);
});

test('every speech can be heard: its battle exists, and a commander it waits for takes the field', () => {
  for (const [id, list] of Object.entries(SPEECHES)) {
    const lvl = CAMPAIGN.find((l) => l.id === Number(id));
    assert.ok(lvl, `speeches for level ${id}`);
    for (const sp of list) {
      if (!sp.utype) continue;
      const spawned = (lvl.enemy.script ?? []).some((s) => (s.spawn ?? []).includes(sp.utype))
        || (lvl.allies ?? []).some((a) => a.hero === sp.utype)
        || (lvl.enemy.units ?? []).includes(sp.utype) || lvl.enemy.commander === sp.utype;
      assert.ok(spawned, `${sp.id}: waits for ${sp.utype}, who never takes the field in battle ${num(lvl)} (${lvl.name})`);
    }
  }
});

test('the Field School points at controls that exist on the page', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const f of FIELD_SCHOOL) {
    const m = f.target.match(/^#([\w-]+)$|^\[data-([\w-]+)="([\w-]+)"\]$/);
    assert.ok(m, `${f.id}: a simple target`);
    const needle = m[1] ? `id="${m[1]}"` : `data-${m[2]}="${m[3]}"`;
    assert.ok(html.includes(needle), `${f.id}: ${f.target} is on the page`);
  }
});
