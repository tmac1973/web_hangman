// A fake store must exist before mode.js is imported, because it reads the
// stored mode at module scope.
const store = new Map();
let blockReads = false;
let blockWrites = false;

globalThis.localStorage = {
  getItem(key) {
    if (blockReads) throw new Error('storage disabled');
    return store.has(key) ? store.get(key) : null;
  },
  setItem(key, value) {
    if (blockWrites) throw new Error('quota exceeded');
    store.set(key, String(value));
  },
  removeItem(key) {
    if (blockReads) throw new Error('storage disabled');
    store.delete(key);
  },
};

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getMode, setMode, toggleMode, isHard, subscribe, MODES } from '../src/state/mode.js';

const KEY = 'hangman.mode';

test.beforeEach(() => {
  store.clear();
  blockReads = false;
  blockWrites = false;
  setMode('normal');
});

test('the default is normal', () => {
  assert.equal(getMode(), 'normal');
  assert.equal(isHard(), false);
});

// A fresh module instance is the only way to exercise the module-scope read, so
// each case needs its own query string. Note that test.name is the *function's*
// name and identical in every test, which silently returned a cached instance
// here until it was given explicit tokens.
let caseCount = 0;
const freshMode = () => import(`../src/state/mode.js?case=${++caseCount}`);

test('a stored mode is read at load', async () => {
  store.set(KEY, 'hard');
  const mod = await freshMode();
  assert.equal(mod.getMode(), 'hard');
});

test('an unrecognised stored value falls back to normal', async () => {
  store.set(KEY, 'nightmare');
  const mod = await freshMode();
  assert.equal(mod.getMode(), 'normal');
});

test('a stored null falls back to normal', async () => {
  const mod = await freshMode();
  assert.equal(mod.getMode(), 'normal');
});

test('setMode persists and reports whether anything changed', () => {
  assert.equal(setMode('hard'), true);
  // Phase 10 moved the value into the shared document; the API did not change.
  assert.equal(JSON.parse(store.get('hangman.v1')).mode, 'hard');
  assert.equal(store.get(KEY), undefined, 'the legacy key must not be written');
  assert.equal(setMode('hard'), false, 'setting the same mode is not a change');
});

test('setMode leaves the other document fields alone', () => {
  setMode('hard');
  const before = JSON.parse(store.get('hangman.v1'));
  assert.equal(before.sound, true);
  assert.equal(before.games, 0);
  setMode('normal');
  const after = JSON.parse(store.get('hangman.v1'));
  assert.deepEqual({ ...after, mode: before.mode }, before);
});

test('setMode rejects an unknown mode', () => {
  assert.throws(() => setMode('easy'), TypeError);
  assert.equal(getMode(), 'normal');
});

test('toggleMode flips and returns whether it changed', () => {
  assert.equal(toggleMode(), true);
  assert.equal(getMode(), 'hard');
  assert.equal(isHard(), true);
  assert.equal(toggleMode(), true);
  assert.equal(getMode(), 'normal');
});

test('subscribers are told the new mode', () => {
  const seen = [];
  const off = subscribe((mode) => seen.push(mode));
  setMode('hard');
  toggleMode();
  off();
  setMode('hard');
  assert.deepEqual(seen, ['hard', 'normal']);
});

test('a subscriber that throws does not stop the others or the change', () => {
  const seen = [];
  const errors = [];
  const realError = console.error;
  console.error = (...a) => errors.push(a);
  try {
    subscribe(() => {
      throw new Error('boom');
    });
    subscribe((mode) => seen.push(mode));
    setMode('hard');
  } finally {
    console.error = realError;
  }
  assert.deepEqual(seen, ['hard']);
  assert.equal(getMode(), 'hard');
  assert.equal(errors.length, 1);
});

test('blocked storage does not break the game', () => {
  blockReads = true;
  blockWrites = true;
  assert.equal(getMode(), 'normal');
  assert.equal(setMode('hard'), true, 'the change still applies in memory');
  assert.equal(getMode(), 'hard');
});

test('a failed write is reported as such, not thrown', async () => {
  const persist = await import('../src/state/persist.js');
  blockWrites = true;
  assert.equal(persist.writeKey('probe', 'x'), false);
  blockWrites = false;
  assert.equal(persist.writeKey('probe', 'x'), true);
  assert.equal(persist.readKey('probe'), 'x');
});

test('readKey returns null rather than throwing when storage is blocked', async () => {
  const persist = await import('../src/state/persist.js');
  blockReads = true;
  assert.equal(persist.readKey('anything'), null);
});

test('persist prefixes its keys', async () => {
  const persist = await import('../src/state/persist.js');
  persist.writeKey('thing', '1');
  assert.ok(store.has('hangman.thing'), 'keys must be namespaced');
});

test('MODES is the list the toggle assumes', () => {
  assert.deepEqual(MODES, ['normal', 'hard']);
});
