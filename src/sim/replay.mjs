// Deterministic command-log replay recorder, compact serializer, and playback driver.
// Replays store initial Game options + [tick, teamBit, cmd] tuples (~1-3 KB per battle)
// so any battle replays bit-identically at 0.5x–4x speed or verifies headlessly in Node.
import { Game } from './game.mjs';
import { RULES_VERSION } from '../data.mjs';

const REPLAY_MAGIC = 'RF1:';
const CMD_FIELDS = ['c', 'u', 's', 'x', 'm', 'f', 'id', 'i', 'dur'];

export function sanitizeMeta(opts = {}) {
  const m = {
    v: 1,
    mode: opts.mode ?? 'skirmish',
    seed: opts.seed ?? 1,
  };
  const keys = [
    'level', 'trial', 'mapId', 'difficulty', 'faction', 'playerFaction',
    'survivalFaction', 'campaignDiff', 'doctrine', 'gambit', 'veterans', 'lineup',
    'preset', 'feature', 'noEnemyAi', 'coop', 'width',
  ];
  for (const k of keys) {
    if (opts[k] !== undefined && opts[k] !== null) m[k] = opts[k];
  }
  return m;
}

function compactCmd(cmd) {
  const out = {};
  for (const k of CMD_FIELDS) {
    if (cmd[k] !== undefined) out[k] = cmd[k];
  }
  if (out.x != null) out.x = Math.round(out.x * 10) / 10;
  if (out.i) {
    const inp = {};
    if (out.i.move) inp.move = out.i.move;
    if (out.i.attack) inp.attack = 1;
    if (out.i.charging) inp.charging = 1;
    if (out.i.releaseCharge) inp.releaseCharge = 1;
    if (out.i.ability) inp.ability = 1;
    if (out.i.dodge) inp.dodge = 1;
    if (out.i.aimX != null) inp.aimX = Math.round(out.i.aimX);
    out.i = inp;
  }
  return out;
}

function expandInput(inp) {
  return {
    move: inp?.move ?? 0,
    attack: !!inp?.attack,
    charging: !!inp?.charging,
    releaseCharge: !!inp?.releaseCharge,
    ability: !!inp?.ability,
    dodge: !!inp?.dodge,
    aimX: inp?.aimX ?? null,
  };
}

export class ReplayRecorder {
  constructor(meta = {}) {
    this.meta = sanitizeMeta(meta);
    this.cmds = [];
    this.lastInput = { player: null, enemy: null };
    this.endTick = 0;
    this.endHash = 0;
    this.outcome = null;
  }

  record(tick, teamId, cmd) {
    if (!cmd || !cmd.c) return;
    const compact = compactCmd(cmd);
    if (compact.c === 'input') {
      const sig = JSON.stringify(compact.i);
      const hasEdge = !!(compact.i.releaseCharge || compact.i.ability || compact.i.dodge);
      if (!hasEdge && this.lastInput[teamId] === sig) return;
      this.lastInput[teamId] = sig;
    }
    const tb = teamId === 'enemy' ? 1 : 0;
    this.cmds.push([tick | 0, tb, compact]);
  }

  finish(game) {
    this.endTick = game.decidedTick ?? game.tickCount;
    this.endHash = game.decidedHash ?? game.checksum();
    this.outcome = {
      status: game.status,
      time: Math.round(game.endTime ?? game.time),
      kills: game.teams.player.stats.kills,
      lost: game.teams.player.stats.lost,
      wave: game.wave?.cleared ?? 0,
    };
    return this.toData();
  }

  toData() {
    return {
      v: 1,
      rules: RULES_VERSION,
      meta: this.meta,
      endTick: this.endTick,
      endHash: this.endHash,
      outcome: this.outcome,
      cmds: this.cmds,
    };
  }
}

// Base64url UTF-8 encoding that works identically in Node and modern browsers.
function toB64Url(str) {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(b64) {
  const pad = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  if (typeof Buffer !== 'undefined') return Buffer.from(pad, 'base64').toString('utf8');
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeReplay(data) {
  const json = JSON.stringify(data);
  return REPLAY_MAGIC + toB64Url(json);
}

export function decodeReplay(str) {
  if (typeof str !== 'string') throw new Error('Replay must be a string');
  const trimmed = str.trim();
  if (!trimmed.startsWith(REPLAY_MAGIC)) throw new Error('Invalid replay header');
  const parsed = JSON.parse(fromB64Url(trimmed.slice(REPLAY_MAGIC.length)));
  if (!parsed || parsed.v !== 1 || !parsed.meta || !Array.isArray(parsed.cmds)) {
    throw new Error('Malformed replay payload');
  }
  return parsed;
}

// Fought under other rules of war? Then the same orders may lead somewhere else. (Replays from
// before the rules were numbered carry no number.)
export const sameRules = (data) => (data?.rules ?? 2) === RULES_VERSION;

export class ReplayPlayer {
  constructor(data) {
    this.data = typeof data === 'string' ? decodeReplay(data) : data;
    this.game = new Game({ ...this.data.meta });
    this.cursor = 0;
    this.speed = 1;
    this.paused = false;
    this.acc = 0;
    this.done = false;
  }

  applyDueCommands() {
    const cmds = this.data.cmds;
    while (this.cursor < cmds.length && cmds[this.cursor][0] <= this.game.tickCount) {
      const [, tb, raw] = cmds[this.cursor++];
      const teamId = tb === 1 ? 'enemy' : 'player';
      const cmd = raw.c === 'input' ? { c: 'input', i: expandInput(raw.i) } : raw;
      this.game.applyCommand(teamId, cmd);
    }
  }

  stepOne() {
    this.applyDueCommands();
    this.game.step(1 / 60);
    if (this.data.endTick && this.game.tickCount >= this.data.endTick) this.done = true;
    else if (this.game.status !== 'playing' && this.cursor >= this.data.cmds.length) this.done = true;
  }

  advance(dt) {
    if (this.paused || this.done) return 0;
    this.acc += Math.min(dt, 0.25) * this.speed;
    let steps = 0;
    const maxSteps = Math.max(8, Math.ceil(this.speed * 12));
    while (this.acc >= 1 / 60 && steps < maxSteps && !this.done) {
      this.stepOne();
      this.acc -= 1 / 60;
      steps++;
    }
    return steps;
  }

  runToEnd(maxTicks = 60 * 1200) {
    const target = this.data.endTick || maxTicks;
    while (!this.done && this.game.tickCount < target && this.game.tickCount < maxTicks) {
      this.stepOne();
    }
    return {
      tickCount: this.game.tickCount,
      hash: this.game.decidedHash ?? this.game.checksum(),
      matches: this.data.endHash ? (this.game.decidedHash ?? this.game.checksum()) === this.data.endHash : true,
      status: this.game.status,
    };
  }

  progress() {
    const total = Math.max(1, this.data.endTick || (this.data.cmds.at(-1)?.[0] ?? 1));
    return Math.min(1, this.game.tickCount / total);
  }
}

export function verifyReplay(encoded) {
  const player = new ReplayPlayer(encoded);
  return player.runToEnd();
}

export function battleReceipt(data, label = 'Battle') {
  const o = data.outcome ?? {};
  const m = data.meta ?? {};
  const time = `${Math.floor((o.time ?? 0) / 60)}:${String((o.time ?? 0) % 60).padStart(2, '0')}`;
  const result = m.mode === 'survival' ? `${o.wave ?? 0} waves held` : (o.status === 'victory' ? 'Victory' : 'Defeat');
  return [
    `Ridgefront · ${label}`,
    `${result} in ${time} · ${o.kills ?? 0} slain · ${o.lost ?? 0} lost · seed ${m.seed}`,
    `Hash: ${(data.endHash ?? 0).toString(16).padStart(8, '0')}`,
    encodeReplay(data),
  ].join('\n');
}
