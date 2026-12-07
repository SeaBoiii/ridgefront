import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/sim/game.mjs';
import { CAMPAIGN, DRILLS } from '../src/data.mjs';
import { campaignStars, honourProgress, reliefText } from '../src/honours.mjs';

const KINDS = ['fort', 'time', 'minersLost', 'soldiersLost', 'escortsLost', 'objectiveTime', 'braced', 'elephants', 'ghuls', 'commanders', 'duels', 'chargeKills', 'fireKills', 'siege', 'relief', 'ifrit', 'noDouse', 'lightKills', 'tiredBreaks', 'trapFull', 'trapSwift', 'mudKills', 'mudLost', 'neverDry', 'combatTrained', 'reliefPosts'];

test('every campaign battle has two honours of known kinds, with text', () => {
  for (const l of CAMPAIGN) {
    assert.equal(l.honours?.length, 2, `${l.name} needs two honours`);
    for (const h of l.honours) {
      assert.ok(KINDS.includes(h.kind), `${l.name}: unknown honour ${h.kind}`);
      assert.ok(h.text && h.text.length > 8, `${l.name}: honour needs text`);
    }
  }
});

test('stars are the victory plus honours, and honours from earlier attempts still count', () => {
  const level = CAMPAIGN.find((l) => l.id === 1); // lose no miners; win within 7:00
  const g = new Game({ mode: 'campaign', level: 1, seed: 3 });
  g.status = 'victory';
  g.endTime = 100;
  let r = campaignStars(level, g);
  assert.deepEqual(r.now, [true, true]);
  assert.equal(r.stars, 3);
  g.teams.player.stats.minersLost = 1;
  g.endTime = 600;
  r = campaignStars(level, g);
  assert.equal(r.stars, 1);
  r = campaignStars(level, g, [true, false]);
  assert.equal(r.stars, 2, 'an honour won before is kept');
  g.status = 'defeat';
  assert.equal(campaignStars(level, g).stars, 0);
});

test('relief records whether it came on time, in a crisis or after a breakthrough', () => {
  const level = CAMPAIGN.find((l) => l.id === 12);
  const g = new Game({ mode: 'campaign', level: 12, seed: 2 });
  g.ai = {};
  g.teams.enemy.fortress.hp = g.teams.enemy.fortress.maxHp * 0.55;
  g.tick(0.1);
  assert.equal(g.relief?.by, 'assault');
  g.status = 'victory';
  assert.equal(honourProgress(level.honours[0], g).met, true);
  assert.match(reliefText(level, 'Khalid'), /expected by 9:00.*below 40%.*60%/);
});

test('mangonel damage to the walls is counted for the siege honour', () => {
  const g = new Game({ mode: 'campaign', level: 7, seed: 1 });
  g.ai = {};
  const fort = g.teams.enemy.fortress;
  const cat = g.spawn('player', 'catapult', 600);
  g.damage(fort, 500, 'crush', cat);
  assert.ok(g.teams.player.stats.siegeDmg > 0);
  g.damage(fort, 500, 'crush', g.spawn('player', 'blade', 600));
  assert.ok(g.teams.player.stats.siegeDmg < g.teams.player.stats.damage);
});

test('drills are won by holding out, and their enemy only fields its script', () => {
  for (const d of DRILLS) assert.ok(d.brief && d.lesson && d.enemy.passive, `${d.id} is incomplete`);
  const drill = DRILLS.find((d) => d.id === 'shelter');
  const g = new Game({ mode: 'drill', levelDef: drill, seed: 4 });
  assert.equal(g.ai.enemy, undefined);
  g.setMinerMode('player', 'shelter');
  for (let t = 0; t < drill.surviveUntil + 2 && g.status === 'playing'; t += 0.25) g.tick(0.25);
  assert.equal(g.status, 'victory');
  assert.ok(g.teams.player.stats.vein > 100, 'sheltered miners kept earning');
});
