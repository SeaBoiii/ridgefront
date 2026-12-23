// Speeches, the war timeline and the act trials.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/sim/game.mjs';
import { CAMPAIGN, ACTS } from '../src/data.mjs';
import { SPEAKERS, SPEECHES, speechWords } from '../src/speeches.mjs';
import { TIMELINE, mapPoint } from '../src/timeline.mjs';
import { TRIALS, trialOf, trialLevel } from '../src/trials.mjs';

const sentences = (t) => t.replace(/\*/g, '').match(/[^.!?\u061f]+[.!?\u061f]*/g).filter((s) => s.trim());

test('every campaign battle opens with a speech, and every speech can be voiced and subtitled', () => {
  for (const l of CAMPAIGN) {
    const list = SPEECHES[l.id] ?? [];
    assert.ok(list.some((s) => s.on === 'start'), `${l.name} has no opening speech`);
    assert.ok(list.length >= 2, `${l.name} needs a turning-point speech`);
  }
  const ids = new Set();
  for (const sp of Object.values(SPEECHES).flat()) {
    assert.ok(!ids.has(sp.id), `speech id ${sp.id} used twice`);
    ids.add(sp.id);
    const who = SPEAKERS[sp.who];
    assert.ok(who, `${sp.id}: unknown speaker ${sp.who}`);
    assert.ok(who.tts && who.lang, `${sp.id}: speaker has no voice or language`);
    assert.ok(sp.native, `${sp.id}: nothing to speak`);
    assert.equal(sentences(sp.native).length, sentences(sp.text).length, `${sp.id}: spoken and subtitle sentences differ`);
    assert.ok(speechWords(sp.text).length > 2);
    if (who.foe) assert.ok((sp.on === 'boss' || sp.on === 'commanderArrives') && sp.utype, `${sp.id}: an enemy speaks when he takes the field`);
  }
});

test('the timeline holds every battle once, on the map', () => {
  const levels = TIMELINE.map((e) => e.level).sort((a, b) => a - b);
  assert.deepEqual(levels, CAMPAIGN.map((l) => l.id).sort((a, b) => a - b));
  for (const e of TIMELINE) {
    const p = mapPoint(e);
    assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, `${e.place} is off the map`);
    assert.ok(e.line.length > 20 && e.when && e.place);
  }
  // Dated entries run forward in time.
  const years = TIMELINE.map((e) => e.year).filter(Boolean);
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
});

test('every act has a Heroic battle and a Challenge, on a battle of that act', () => {
  ACTS.forEach((act, i) => {
    const t = TRIALS.filter((x) => x.act === i);
    assert.deepEqual(t.map((x) => x.kind).sort(), ['challenge', 'heroic'], `${act.name}`);
    for (const x of t) assert.ok(act.levels.includes(x.level), `${x.id} is not a battle of ${act.name}`);
  });
});

test('a trial plays a changed copy of its battle and leaves the campaign untouched', () => {
  const lvl = CAMPAIGN.find((l) => l.id === 22);
  const before = JSON.stringify(lvl);
  const copy = trialLevel(lvl, trialOf('heroic-2'));
  assert.equal(JSON.stringify(lvl), before);
  assert.equal(copy.objective.max, 10);
  assert.ok(copy.enemy.script[1].spawn.length > lvl.enemy.script[1].spawn.length);
  const chal = trialLevel(CAMPAIGN.find((l) => l.id === 21), trialOf('challenge-2'));
  assert.ok(!chal.units.includes('lancer'));
});

test("trial rules: no Forge, a small company, and Mercy's loss limit", () => {
  const ifrit = new Game({ mode: 'campaign', level: 14, trial: 'heroic-4', seed: 2 });
  assert.equal(ifrit.canResearch('player', 'armour').ok, false);
  const small = new Game({ mode: 'campaign', level: 24, trial: 'challenge-4', seed: 2 });
  assert.equal(small.teams.player.soldierCap, 20);
  const mercy = new Game({ mode: 'campaign', level: 25, trial: 'challenge-3', seed: 2 });
  for (let i = 0; i < 9; i++) mercy.kill(mercy.spawn('player', 'blade', 600), null);
  mercy.step(1 / 60);
  assert.equal(mercy.status, 'defeat');
  assert.ok(mercy.trialFailed);
});
