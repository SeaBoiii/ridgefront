// Deterministic lockstep multiplayer engine for 1v1 Skirmish and 2P Co-op Last Stand.
// Works identically over WebRTC DataChannels (browser) or in-memory channels (Node tests).
import { Game } from '../sim/game.mjs';

export class LockstepSession {
  constructor({ role = 'host', mode = '1v1', gameOpts = {}, transport, turnLen = 2, delayTurns = 2, onDesync = null, onState = null }) {
    this.role = role; // 'host' | 'guest'
    this.mode = mode; // '1v1' | 'coop'
    this.localTeam = mode === '1v1' ? (role === 'host' ? 'player' : 'enemy') : 'player';
    this.remoteTeam = mode === '1v1' ? (role === 'host' ? 'enemy' : 'player') : 'player';
    this.turnLen = turnLen;
    this.delayTurns = delayTurns;
    this.transport = transport;
    this.onDesync = onDesync;
    this.onState = onState;

    const fullOpts = mode === '1v1'
      ? { ...gameOpts, mode: 'skirmish', noEnemyAi: true }
      : { ...gameOpts, mode: 'survival', coop: true };
    this.game = new Game(fullOpts);

    this.currentTurn = 0;
    this.acc = 0;
    this.waiting = false;
    this.desynced = false;
    this.rttMs = 0;
    this.pendingCmds = [];
    this.localTurns = new Map();
    this.remoteTurns = new Map();
    this.sentTurns = new Set();
    this.hashes = new Map();
    this.lastInputSig = null;

    // Pre-seed initial latency buffer turns with empty command bundles so tick 0 starts immediately.
    for (let t = 0; t < delayTurns; t++) {
      this.localTurns.set(t, []);
      this.remoteTurns.set(t, []);
      this.sentTurns.add(t);
    }

    if (this.transport?.onMessage) {
      this.transport.onMessage((msg) => this.handleMessage(msg));
    }
  }

  queueCommand(cmd) {
    if (!cmd || !cmd.c) return;
    if (cmd.c === 'input') {
      const sig = JSON.stringify(cmd.i ?? {});
      const hasEdge = !!(cmd.i?.releaseCharge || cmd.i?.ability || cmd.i?.dodge);
      if (!hasEdge && this.lastInputSig === sig) return;
      this.lastInputSig = sig;
    }
    this.pendingCmds.push(cmd);
  }

  flushTurn(targetTurn) {
    if (this.sentTurns.has(targetTurn)) return;
    const cmds = this.pendingCmds;
    this.pendingCmds = [];
    this.localTurns.set(targetTurn, cmds);
    this.sentTurns.add(targetTurn);
    const msg = { type: 'turn', turn: targetTurn, cmds };
    // Attach periodic state hash every 30 turns (~1s) for immediate desync detection.
    const checkTurn = this.currentTurn;
    if (checkTurn > 0 && checkTurn % 30 === 0 && this.hashes.has(checkTurn)) {
      msg.ht = checkTurn;
      msg.h = this.hashes.get(checkTurn);
    }
    this.transport?.send?.(msg);
  }

  handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'turn') {
      this.remoteTurns.set(msg.turn, Array.isArray(msg.cmds) ? msg.cmds : []);
      if (msg.ht != null && msg.h != null && this.hashes.has(msg.ht)) {
        if (this.hashes.get(msg.ht) !== msg.h && !this.desynced) {
          this.desynced = true;
          this.onDesync?.({ turn: msg.ht, local: this.hashes.get(msg.ht), remote: msg.h });
        }
      }
    } else if (msg.type === 'ping') {
      this.transport?.send?.({ type: 'pong', ts: msg.ts });
    } else if (msg.type === 'pong' && typeof msg.ts === 'number') {
      this.rttMs = Math.max(0, Math.round(Date.now() - msg.ts));
    }
  }

  ping() {
    this.transport?.send?.({ type: 'ping', ts: Date.now() });
  }

  // Try to execute a single lockstep turn if both peers' inputs for currentTurn have arrived.
  stepTurn() {
    const k = this.currentTurn;
    this.flushTurn(k + this.delayTurns);
    if (!this.localTurns.has(k) || !this.remoteTurns.has(k)) {
      this.waiting = true;
      return false;
    }
    this.waiting = false;
    const localCmds = this.localTurns.get(k);
    const remoteCmds = this.remoteTurns.get(k);
    this.localTurns.delete(k);
    this.remoteTurns.delete(k);

    // Canonical execution order: Host commands first, then Guest commands (bit-identical on both peers).
    const ordered = this.role === 'host'
      ? [[this.localTeam, localCmds], [this.remoteTeam, remoteCmds]]
      : [[this.remoteTeam, remoteCmds], [this.localTeam, localCmds]];
    for (const [teamId, list] of ordered) {
      for (const cmd of list) this.game.applyCommand(teamId, cmd);
    }
    for (let i = 0; i < this.turnLen; i++) this.game.step(1 / 60);
    this.currentTurn++;
    if (this.currentTurn % 30 === 0) {
      this.hashes.set(this.currentTurn, this.game.checksum());
      if (this.hashes.size > 20) {
        const oldest = this.hashes.keys().next().value;
        this.hashes.delete(oldest);
      }
    }
    return true;
  }

  tick(dt) {
    this.acc += Math.min(dt, 0.25);
    const turnDt = this.turnLen / 60;
    let ran = 0;
    while (this.acc >= turnDt && ran < 6) {
      if (!this.stepTurn()) break;
      this.acc -= turnDt;
      ran++;
    }
    // Cap accumulator while waiting for peer so recovering doesn't fast-forward violently.
    if (this.waiting && this.acc > turnDt * 2) this.acc = turnDt;
    return ran;
  }

  close() {
    this.transport?.close?.();
    this.onState?.('closed');
  }
}

// Paired in-memory transport for deterministic Node tests and local diagnostics.
export function createLoopbackPair() {
  const listeners = { a: [], b: [] };
  const mk = (self, other) => ({
    send(msg) {
      const copy = JSON.parse(JSON.stringify(msg));
      for (const fn of listeners[other]) fn(copy);
    },
    onMessage(fn) {
      listeners[self].push(fn);
    },
    close() {
      listeners[self].length = 0;
    },
  });
  return [mk('a', 'b'), mk('b', 'a')];
}
