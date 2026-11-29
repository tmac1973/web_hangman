// A fake store and window must exist before sound.js is imported: it reads the
// preference at module scope and the gate registers listeners on window.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { El } from './helpers/dom-stub.mjs';

const store = new Map();
let blockStorage = false;

globalThis.localStorage = {
  getItem(key) {
    if (blockStorage) throw new Error('storage disabled');
    return store.has(key) ? store.get(key) : null;
  },
  setItem(key, value) {
    if (blockStorage) throw new Error('quota exceeded');
    store.set(key, String(value));
  },
  removeItem(key) {
    if (blockStorage) throw new Error('storage disabled');
    store.delete(key);
  },
};

globalThis.window = new El('window');

const synth = await import('../src/audio/synth.js');

const KEY = 'hangman.sound';

// A fresh module instance is the only way to exercise the module-scope read, and
// each case needs its own query string.
let caseCount = 0;
const freshSound = () => import(`../src/audio/sound.js?case=${++caseCount}`);

const { cueFor, setEnabled, isEnabled, isPreferred, toggleEnabled, armGestureGate } =
  await freshSound();

const event = (outcome, status = 'playing') => ({
  kind: 'guess',
  outcome,
  letter: 'e',
  positions: [2],
  current: { status },
});

test('a hit while playing is a hit cue', () => {
  assert.equal(cueFor(event('hit')), 'hit');
});

test('a miss while playing is a miss cue', () => {
  assert.equal(cueFor(event('miss')), 'miss');
});

test('the hit that wins the round is a win cue', () => {
  assert.equal(cueFor(event('hit', 'won')), 'win');
});

test('the miss that loses the round is a lose cue', () => {
  assert.equal(cueFor(event('miss', 'lost')), 'lose');
});

test('repeat and ignored are silent', () => {
  assert.equal(cueFor(event('repeat')), null);
  assert.equal(cueFor(event('ignored')), null);
});

test('a start event is silent', () => {
  assert.equal(cueFor({ kind: 'start', current: { status: 'playing' } }), null);
});

test('an event with no display model is silent', () => {
  assert.equal(cueFor(null), null);
  assert.equal(cueFor({ kind: 'guess' }), null);
  // Without current the status is unknown, so a win could be answered with a
  // plain hit cue. Silence is the safe answer to a malformed event.
  assert.equal(cueFor({ kind: 'guess', outcome: 'hit' }), null);
});

test('sound is on by default', () => {
  assert.equal(isPreferred(), true);
});

// Phase 10 moved the preference into the shared hangman.v1 document. The legacy
// key is read once by the migration and then deleted, so a test that wants the
// migration path must clear the document first.
const freshDoc = () => {
  store.delete('hangman.v1');
  store.delete(KEY);
};

test('a stored preference is read at load', async () => {
  freshDoc();
  store.set(KEY, 'off');
  assert.equal((await freshSound()).isPreferred(), false);
});

test('a legacy preference migrates into the document and its key is removed', async () => {
  freshDoc();
  store.set(KEY, 'off');
  const mod = await freshSound();
  assert.equal(mod.isPreferred(), false);
  assert.equal(store.get(KEY), undefined, 'the legacy key must be gone');
  assert.equal(JSON.parse(store.get('hangman.v1')).sound, false);
});

test('an unparseable stored value falls back to on', async () => {
  freshDoc();
  store.set(KEY, 'maybe');
  assert.equal((await freshSound()).isPreferred(), true);
});

test('setEnabled persists in the document', () => {
  assert.equal(setEnabled(false), false);
  assert.equal(JSON.parse(store.get('hangman.v1')).sound, false);
  assert.equal(setEnabled(true), true);
  assert.equal(JSON.parse(store.get('hangman.v1')).sound, true);
  assert.equal(store.get(KEY), undefined, 'the legacy key must not be written');
});

test('toggleEnabled flips', () => {
  setEnabled(true);
  assert.equal(toggleEnabled(), false);
  assert.equal(toggleEnabled(), true);
});

test('isEnabled is false before the gesture gate opens', () => {
  setEnabled(true);
  armGestureGate();
  assert.equal(isEnabled(), false, 'nothing may sound before a gesture');
  window.dispatch({ type: 'keydown', key: 'a' });
  assert.equal(isEnabled(), true, 'a keypress unlocks audio');
});

test('a pointerdown also unlocks', () => {
  setEnabled(true);
  armGestureGate();
  window.dispatch({ type: 'pointerdown' });
  assert.equal(isEnabled(), true);
});

test('the gate is one-shot: arming twice does not re-register', () => {
  setEnabled(true);
  armGestureGate();
  window.dispatch({ type: 'keydown', key: 'a' });
  armGestureGate();
  assert.equal(isEnabled(), true);
});

test('a muted game stays silent even after a gesture', () => {
  setEnabled(false);
  armGestureGate();
  window.dispatch({ type: 'keydown', key: 'a' });
  assert.equal(isEnabled(), false);
});

test('blocked storage leaves sound on and the game working', async () => {
  blockStorage = true;
  const mod = await freshSound();
  assert.equal(mod.isPreferred(), true);
  assert.doesNotThrow(() => mod.setEnabled(false));
  assert.equal(mod.isPreferred(), false, 'the preference still applies in memory');
});

test('the synth disables itself rather than throwing with no AudioContext', () => {
  // Last: it puts the module into its disabled state permanently.
  assert.doesNotThrow(() => synth.play('hit'));
  assert.doesNotThrow(() => synth.play('miss'));
  assert.doesNotThrow(() => synth.play('win'));
  assert.doesNotThrow(() => synth.play('lose'));
  assert.equal(synth.isBroken(), true);
});

test('an unknown cue name is ignored', () => {
  assert.doesNotThrow(() => synth.play('fanfare'));
});

test('the gate is armed before the keyboard listener is attached', async () => {
  // Both listen on window for keydown. Registration order is the only thing that
  // decides whether the first typed letter unlocks audio before or after its own
  // cue is checked, and a synthetic keydown is not a browser gesture, so this
  // cannot be shown by dispatching one.
  const main = readFileSync(
    new URL('../src/main.js', import.meta.url),
    'utf8'
  );
  const gate = main.indexOf('armGestureGate()');
  const keys = main.indexOf('attachPhysicalKeyboard(');
  assert.ok(gate !== -1, 'main.js never arms the gesture gate');
  assert.ok(keys !== -1, 'main.js never attaches the physical keyboard');
  assert.ok(gate < keys, 'the gate must be armed before the keyboard is attached');
});
