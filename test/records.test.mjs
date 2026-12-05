import assert from 'node:assert/strict';
import test from 'node:test';
import { getBestTime, saveVictory } from '../src/records.mjs';

test('keeps the fastest valid victory separately for each battlefield and difficulty', () => {
  const values = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } });
  try {
    assert.equal(getBestTime('fog-fen', 'scout'), null);
    assert.equal(saveVictory('fog-fen', 'scout', 181), true);
    assert.equal(saveVictory('fog-fen', 'scout', 205), false);
    assert.equal(saveVictory('fog-fen', 'scout', 172), true);
    assert.equal(saveVictory('fog-fen', 'scout', NaN), false);
    assert.equal(getBestTime('fog-fen', 'scout'), 172);
    assert.equal(getBestTime('cinder-pass', 'scout'), null);
    assert.equal(getBestTime('fog-fen', 'warden'), null);
    values.set('ridgefront.best.v1.fog-fen.scout', 'bad data');
    assert.equal(saveVictory('fog-fen', 'scout', 200), true);
    globalThis.localStorage.setItem = () => { throw new Error('storage unavailable'); };
    assert.equal(saveVictory('fog-fen', 'scout', 150), false);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});
