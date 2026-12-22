// Phase 5 verification: deterministic tick/checksum/applyCommand, command-log Replays &
// Battle Receipts, zero-server Lockstep Multiplayer (1v1 Skirmish & 2P Co-op Last Stand),
// Gamepad API input mapping, and PWA manifest / Service Worker integrity.
import { offlineShell } from '../scripts/shell.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Game } from '../src/sim/game.mjs';
import { ReplayRecorder, ReplayPlayer, encodeReplay, decodeReplay, verifyReplay, battleReceipt } from '../src/sim/replay.mjs';
import { LockstepSession, createLoopbackPair } from '../src/net/lockstep.mjs';
import { GamepadInput } from '../src/input/gamepad.mjs';

describe('Phase 5: Deterministic tick counter, checksum & applyCommand', () => {
  it('increments tickCount deterministically and matches checksums across identical runs', () => {
    const a = new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 501 });
    const b = new Game({ mode: 'skirmish', mapId: 'sunscar', seed: 501 });
    for (let i = 0; i < 180; i++) {
      if (i === 10) {
        a.applyCommand('player', { c: 'train', u: 'blade' });
        b.applyCommand('player', { c: 'train', u: 'blade' });
      }
      if (i === 90) {
        a.applyCommand('player', { c: 'stance', s: 'attack' });
        b.applyCommand('player', { c: 'stance', s: 'attack' });
      }
      a.step(1 / 60);
      b.step(1 / 60);
    }
    assert.equal(a.tickCount, 180);
    assert.equal(a.checksum(), b.checksum(), 'identical command streams must produce bit-identical checksums');
    // Diverging by one command immediately alters checksum
    b.applyCommand('player', { c: 'train', u: 'miner' });
    b.step(1 / 60);
    a.step(1 / 60);
    assert.notEqual(a.checksum(), b.checksum(), 'diverging state must change checksum');
  });

  it('supports symmetric 1v1 PvP (noEnemyAi) and 2P Co-op Last Stand bonuses', () => {
    const pvp = new Game({ mode: 'skirmish', mapId: 'euphrates', faction: 'persian', noEnemyAi: true, seed: 502 });
    assert.equal(pvp.ai.enemy, undefined, 'noEnemyAi disables enemy AI controller');
    assert.equal(pvp.teams.player.gold, pvp.teams.enemy.gold, 'PvP gives symmetric starting gold');
    assert.equal(pvp.teams.player.fortress.maxHp, pvp.teams.enemy.fortress.maxHp, 'PvP gives symmetric fortress HP');
    assert.equal(pvp.teams.enemy.incomeMult, 1, 'PvP gives symmetric income');

    const solo = new Game({ mode: 'survival', mapId: 'sunscar', seed: 503 });
    const coop = new Game({ mode: 'survival', mapId: 'sunscar', coop: true, seed: 503 });
    assert.equal(coop.teams.player.gold, solo.teams.player.gold + 150, 'Co-op grants +150 starting gold');
    assert.equal(coop.teams.player.popCap, solo.teams.player.popCap + 12, 'Co-op grants +12 army cap');
  });
});

describe('Phase 5: Deterministic Command Replays & Battle Receipts', () => {
  it('records, serializes, and replays a complex battle with bit-identical final checksum', () => {
    const opts = { mode: 'skirmish', mapId: 'damascus', faction: 'byzantine', difficulty: 'soldier', seed: 510 };
    const g = new Game(opts);
    const rec = new ReplayRecorder(opts);

    const run = (cmd) => {
      g.applyCommand('player', cmd);
      rec.record(g.tickCount, 'player', cmd);
    };

    for (let t = 0; t < 600; t++) {
      if (t === 5) run({ c: 'train', u: 'miner' });
      if (t === 15) run({ c: 'train', u: 'blade' });
      if (t === 25) run({ c: 'train', u: 'archer' });
      if (t === 120) run({ c: 'formation', f: 'tight' });
      if (t === 180) run({ c: 'holdX', x: 1100 });
      if (t === 240) run({ c: 'stance', s: 'attack' });
      if (t === 360) {
        const fighter = g.units.find((u) => u.team === 'player' && u.def.combat);
        if (fighter) run({ c: 'control', id: fighter.id });
      }
      if (t >= 370 && t <= 400) run({ c: 'input', i: { move: 1, attack: t === 385, dodge: t === 395 } });
      if (t === 410) run({ c: 'control', id: null });
      g.step(1 / 60);
    }

    const data = rec.finish(g);
    const encoded = encodeReplay(data);
    assert.ok(encoded.startsWith('RF1:'), 'replay string carries RF1 header');
    assert.ok(encoded.length < 3000, `encoded replay should be compact (got ${encoded.length} chars)`);

    const decoded = decodeReplay(encoded);
    assert.equal(decoded.endHash, g.checksum());

    const result = verifyReplay(encoded);
    assert.equal(result.tickCount, 600);
    assert.equal(result.hash, g.checksum(), 'replayed battle must end on bit-identical checksum');
    assert.equal(result.matches, true);

    const receipt = battleReceipt(data, 'Damascus');
    assert.ok(receipt.includes('Ridgefront · Damascus'));
    assert.ok(receipt.includes('RF1:'));
  });

  it('ReplayPlayer advances smoothly across playback speeds and reports progress', () => {
    const opts = { mode: 'skirmish', mapId: 'sunscar', seed: 511 };
    const g = new Game(opts);
    const rec = new ReplayRecorder(opts);
    for (let t = 0; t < 120; t++) g.step(1 / 60);
    const data = rec.finish(g);

    const player = new ReplayPlayer(data);
    player.speed = 2;
    for (let f = 0; f < 30; f++) player.advance(1 / 60); // 0.5s wall time at 2x = 60 ticks
    assert.equal(player.game.tickCount, 60);
    assert.ok(Math.abs(player.progress() - 0.5) < 0.02);
    player.paused = true;
    player.advance(0.5);
    assert.equal(player.game.tickCount, 60, 'paused replay must not advance');
  });
});

describe('Phase 5: Zero-Server Lockstep Multiplayer (1v1 & 2P Co-op)', () => {
  it('runs a 1v1 Skirmish across two peers with zero desyncs and identical checksums', () => {
    const [txHost, txGuest] = createLoopbackPair();
    let desyncs = 0;
    const gameOpts = { mapId: 'sunscar', playerFaction: 'arab', faction: 'persian', seed: 520 };
    const host = new LockstepSession({ role: 'host', mode: '1v1', gameOpts, transport: txHost, onDesync: () => desyncs++ });
    const guest = new LockstepSession({ role: 'guest', mode: '1v1', gameOpts, transport: txGuest, onDesync: () => desyncs++ });

    assert.equal(host.localTeam, 'player');
    assert.equal(guest.localTeam, 'enemy');

    for (let turn = 0; turn < 240; turn++) {
      if (turn === 2) {
        host.queueCommand({ c: 'train', u: 'blade' });
        guest.queueCommand({ c: 'train', u: 'shield' });
      }
      if (turn === 12) {
        host.queueCommand({ c: 'train', u: 'archer' });
        guest.queueCommand({ c: 'train', u: 'lancer' });
      }
      if (turn === 40) {
        host.queueCommand({ c: 'stance', s: 'attack' });
        guest.queueCommand({ c: 'stance', s: 'attack' });
      }
      if (turn === 70) {
        host.queueCommand({ c: 'formation', f: 'tight' });
        guest.queueCommand({ c: 'formation', f: 'loose' });
      }
      host.stepTurn();
      guest.stepTurn();
    }

    assert.equal(desyncs, 0, 'zero desyncs across 240 lockstep turns (480 ticks)');
    assert.equal(host.game.tickCount, 480);
    assert.equal(guest.game.tickCount, 480);
    assert.equal(host.game.checksum(), guest.game.checksum(), 'host and guest games must be bit-identical');
    assert.ok(host.game.teams.player.stats.trained >= 1, 'host trained player units');
    assert.ok(host.game.teams.enemy.stats.trained >= 1, 'guest trained enemy units');
  });

  it('runs a 2P Co-op Last Stand across two peers sharing the player citadel with zero desyncs', () => {
    const [txHost, txGuest] = createLoopbackPair();
    let desyncs = 0;
    const gameOpts = { mapId: 'sunscar', survivalFaction: 'coalition', seed: 521 };
    const host = new LockstepSession({ role: 'host', mode: 'coop', gameOpts, transport: txHost, onDesync: () => desyncs++ });
    const guest = new LockstepSession({ role: 'guest', mode: 'coop', gameOpts, transport: txGuest, onDesync: () => desyncs++ });

    assert.equal(host.localTeam, 'player');
    assert.equal(guest.localTeam, 'player');

    for (let turn = 0; turn < 120; turn++) {
      if (turn === 3) host.queueCommand({ c: 'train', u: 'blade' });
      if (turn === 4) guest.queueCommand({ c: 'train', u: 'archer' });
      if (turn === 25) guest.queueCommand({ c: 'relic', id: 'damascus' });
      if (turn === 50) host.queueCommand({ c: 'stance', s: 'hold' });
      host.stepTurn();
      guest.stepTurn();
    }

    assert.equal(desyncs, 0);
    assert.equal(host.game.checksum(), guest.game.checksum(), 'co-op peers must remain bit-identical');
    assert.ok(host.game.relics.has('damascus') && guest.game.relics.has('damascus'), 'co-op relic applies to both peers');
  });

  it('stalls cleanly while waiting for remote turn and detects tampered hashes', () => {
    const delayed = [];
    const txA = { send(m) { delayed.push(m); }, onMessage(fn) { this._fn = fn; } };
    const txB = { send(m) { txA._fn?.(m); }, onMessage(fn) { this._fn = fn; } };
    let desyncInfo = null;
    const a = new LockstepSession({ role: 'host', mode: '1v1', gameOpts: { mapId: 'sunscar', seed: 522 }, transport: txA, delayTurns: 1, onDesync: (d) => { desyncInfo = d; } });
    const b = new LockstepSession({ role: 'guest', mode: '1v1', gameOpts: { mapId: 'sunscar', seed: 522 }, transport: txB, delayTurns: 1 });

    // Turn 0 runs immediately using pre-seeded delay buffer; turn 1 stalls until B's packet arrives.
    assert.equal(a.stepTurn(), true);
    assert.equal(a.stepTurn(), false, 'must wait when remote turn has not arrived');
    assert.equal(a.waiting, true);

    // Deliver A's queued packets to B and step B so B replies
    while (delayed.length) txB._fn?.(delayed.shift());
    assert.equal(b.stepTurn(), true);
    assert.equal(a.stepTurn(), true, 'resumes immediately once remote turn arrives');
    assert.equal(a.waiting, false);

    // Inject a tampered checksum hash for a known check turn
    a.hashes.set(30, 0x12345678);
    a.handleMessage({ type: 'turn', turn: 99, cmds: [], ht: 30, h: 0xdeadbeef });
    assert.equal(a.desynced, true, 'mismatched peer hash must flag desync');
    assert.equal(desyncInfo?.turn, 30);
  });
});

describe('Phase 5: Gamepad API controller', () => {
  const mkPad = (axes = [0, 0, 0, 0], btns = {}) => ({
    connected: true,
    id: 'Mock Standard Controller',
    axes,
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: !!btns[i], value: btns[i] ? 1 : 0 })),
  });

  it('filters deadzones and fires edge-triggered RTS and Direct-Control actions', () => {
    const gp = new GamepadInput();
    // Noise inside deadzone is zeroed
    const s0 = gp.poll({ commanding: false, pads: [mkPad([0.1, 0, -0.15, 0], {})] });
    assert.equal(s0.connected, true);
    assert.equal(s0.justConnected, true);
    assert.equal(s0.pan, 0);
    assert.equal(s0.move, 0);

    // RTS bindings: D-pad Right (attack), RB (nextCard), A (trainSelected), X (formation), Start (pause)
    const s1 = gp.poll({ commanding: false, pads: [mkPad([0.8, 0, 0, 0], { 15: true, 5: true, 0: true, 2: true, 9: true })] });
    assert.ok(s1.pan > 0.5);
    assert.ok(s1.actions.includes('attack'));
    assert.ok(s1.actions.includes('nextCard'));
    assert.ok(s1.actions.includes('trainSelected'));
    assert.ok(s1.actions.includes('formation'));
    assert.ok(s1.actions.includes('pause'));

    // Holding the same buttons does NOT re-fire edge actions
    const s2 = gp.poll({ commanding: false, pads: [mkPad([0, 0, 0, 0], { 15: true, 5: true, 0: true })] });
    assert.equal(s2.actions.length, 0, 'held buttons must not repeat edge actions');

    // Direct-control bindings: movement, right-stick aim, LT focus, RT attack press/release, B dodge, X ability
    gp.poll({ commanding: true, pads: [mkPad([0, 0, 0, 0], {})] }); // release all first
    const c1 = gp.poll({ commanding: true, pads: [mkPad([-0.9, 0, 0.75, 0], { 6: true, 7: true, 1: true, 2: true })] });
    assert.equal(c1.move, -1);
    assert.ok(c1.aimDelta > 0.5);
    assert.equal(c1.focus, true);
    assert.equal(c1.attackPressed, true);
    assert.equal(c1.attackHeld, true);
    assert.ok(c1.actions.includes('dodge'));
    assert.ok(c1.actions.includes('ability'));

    const c2 = gp.poll({ commanding: true, pads: [mkPad([0, 0, 0, 0], {})] });
    assert.equal(c2.attackReleased, true);
  });
});

describe('Phase 5: Offline PWA manifest & Service Worker integrity', () => {
  it('ships a valid web app manifest and every precached SW asset exists on disk', async () => {
    const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
    assert.equal(manifest.name, 'Ridgefront');
    assert.equal(manifest.display, 'fullscreen'); // installed, the game has the whole screen: no status bar strip
    assert.deepEqual(manifest.display_override, ['fullscreen', 'standalone']);
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
    for (const icon of manifest.icons) {
      assert.ok(existsSync(new URL(`../${icon.src}`, import.meta.url)), `manifest icon missing: ${icon.src}`);
    }

    // The service worker's shell is written by the build from the module graph (scripts/shell.mjs):
    // every module the game imports must be in it, and every file in it must exist.
    const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
    assert.ok(sw.includes('/* __CORE_SHELL__ */'), 'sw.js keeps the marker the build fills');
    const paths = await offlineShell(new URL('../', import.meta.url));
    for (const mod of ['src/main.mjs', 'src/fieldschool.mjs', 'src/render/text.mjs', 'src/sim/game.mjs', 'src/styles.css']) assert.ok(paths.includes(mod), `the offline shell holds ${mod}`);
    for (const p of paths) assert.ok(existsSync(new URL(`../${p}`, import.meta.url)), `offline shell file missing: ${p}`);
  });
});
