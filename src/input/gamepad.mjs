// Gamepad API controller for Ridgefront (Xbox, PlayStation, Steam Deck standard mapping).
// Pure polling with edge detection and configurable deadzone; testable headlessly with mock pads.

const DEADZONE = 0.24;

function axis(v) {
  if (Math.abs(v) < DEADZONE) return 0;
  return Math.sign(v) * ((Math.abs(v) - DEADZONE) / (1 - DEADZONE));
}

function pressed(pad, idx) {
  const b = pad.buttons?.[idx];
  return !!(b && (b.pressed || b.value > 0.5));
}

export class GamepadInput {
  constructor() {
    this.prev = new Map();
    this.connected = false;
    this.id = '';
    this.justConnected = false;
  }

  poll({ commanding = false, pads = null } = {}) {
    const list = pads ?? (typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null);
    let pad = null;
    if (list) {
      for (const p of list) {
        if (p && p.connected !== false) { pad = p; break; }
      }
    }
    this.justConnected = !this.connected && !!pad;
    this.connected = !!pad;
    this.id = pad?.id ?? '';
    if (!pad) {
      this.prev.clear();
      return { connected: false, move: 0, pan: 0, aimDelta: 0, focus: false, attackHeld: false, attackPressed: false, attackReleased: false, actions: [] };
    }

    const edge = (idx) => {
      const now = pressed(pad, idx);
      const was = !!this.prev.get(idx);
      this.prev.set(idx, now);
      return now && !was;
    };
    const state = (idx) => pressed(pad, idx);

    const lx = axis(pad.axes?.[0] ?? 0);
    const rx = axis(pad.axes?.[2] ?? 0);
    const focus = state(6); // LT
    const atkNow = state(0) || state(7); // A or RT
    const atkWas = !!this.prev.get('atk');
    this.prev.set('atk', atkNow);

    const actions = [];
    if (edge(14)) actions.push('defend');   // D-pad Left
    if (edge(12)) actions.push('hold');     // D-pad Up
    if (edge(15)) actions.push('attack');   // D-pad Right
    if (edge(13)) actions.push('miners');   // D-pad Down
    if (edge(3)) actions.push('toggleCommand'); // Y
    if (edge(9)) actions.push('pause');     // Start
    if (edge(8)) actions.push('forge');     // Back / Select
    if (edge(10)) actions.push('raid');     // L3
    if (edge(11)) actions.push('zoomReset');// R3

    if (commanding) {
      if (edge(4) || edge(5)) actions.push('cycle');
      if (edge(1)) actions.push('dodge');   // B
      if (edge(2)) actions.push('ability'); // X
    } else {
      if (edge(4)) actions.push('prevCard'); // LB
      if (edge(5)) actions.push('nextCard'); // RB
      if (edge(0) || edge(7)) actions.push('trainSelected'); // A / RT
      if (edge(1)) actions.push('cancelSelected'); // B
      if (edge(2)) actions.push('formation'); // X
    }

    return {
      connected: true,
      justConnected: this.justConnected,
      move: lx > 0.2 ? 1 : lx < -0.2 ? -1 : 0,
      pan: commanding ? rx : (Math.abs(lx) > Math.abs(rx) ? lx : rx),
      aimDelta: commanding ? rx : 0,
      focus,
      attackHeld: commanding && atkNow,
      attackPressed: commanding && atkNow && !atkWas,
      attackReleased: commanding && !atkNow && atkWas,
      actions,
    };
  }
}
