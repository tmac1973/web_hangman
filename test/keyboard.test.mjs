import { byId, El } from './helpers/dom-stub.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'styles.css'),
  'utf8'
);

// Comments explain the traps, so a negative assertion must not read them.
const cssCode = css.replace(/\/\*[\s\S]*?\*\//g, '');

import {
  buildKeyboard,
  paintKey,
  flashKey,
  setDisabled,
  resetAll,
  attachPhysicalKeyboard,
  KEYS,
  ROWS,
} from '../src/render/keyboard.js';

// The stub is imported first: keyboard.js calls getElementById at module scope.

const guesses = [];
const submit = (letter) => guesses.push(letter);
const key = (letter) => byId.get('keyboard').querySelectorAll('.key').find((k) => k.dataset.letter === letter);
const stateOf = (letter) => key(letter).dataset.state ?? null;

const press = (key_, opts = {}) =>
  window.dispatch({ type: 'keydown', key: key_, repeat: false, ...opts });

test.beforeEach(() => {
  guesses.length = 0;
  byId.get('keyboard').replaceChildren();
  buildKeyboard(submit);
  attachPhysicalKeyboard(submit);
});

test('26 keys are built in three QWERTY rows', () => {
  const built = byId.get('keyboard').children;
  assert.deepEqual(built.map((r) => r.children.length), [10, 9, 7]);
  assert.deepEqual(built.map((r) => r.children.map((k) => k.dataset.letter).join('')), ROWS);
  assert.equal(KEYS.length, 26);
});

test('each key is a real button with a letter and a spoken name', () => {
  const button = key('q');
  assert.equal(button.tagName, 'BUTTON');
  assert.equal(button.type, 'button');
  assert.equal(button.textContent, 'Q');
  assert.equal(button.getAttribute('aria-label'), 'letter Q');
});

test('building twice does not duplicate the keys', () => {
  buildKeyboard(submit);
  assert.equal(byId.get('keyboard').querySelectorAll('.key').length, 26);
});

test('a click submits exactly one guess', () => {
  key('q').dispatch({ type: 'click' });
  assert.deepEqual(guesses, ['q']);
});

test('a physical letter submits one guess', () => {
  press('q');
  assert.deepEqual(guesses, ['q']);
});

test('the two input paths are identical', () => {
  key('q').dispatch({ type: 'click' });
  press('q');
  assert.deepEqual(guesses, ['q', 'q']);
});

test('a physical letter flashes its key', () => {
  press('q');
  assert.equal(key('q').dataset.pressed, 'true');
});

test('a click does not flash, because the button animates itself', () => {
  key('q').dispatch({ type: 'click' });
  assert.equal(key('q').dataset.pressed, undefined);
});

test('the flash clears after --t-fast', async () => {
  press('q');
  await new Promise((r) => setTimeout(r, 160));
  assert.equal(key('q').dataset.pressed, undefined);
});

test('a fast second press does not cut the first flash short', async () => {
  press('q');
  await new Promise((r) => setTimeout(r, 60));
  press('q');
  assert.equal(key('q').dataset.pressed, 'true');
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(key('q').dataset.pressed, 'true', 'the timer restarted from the second press');
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(key('q').dataset.pressed, undefined);
});

test('paintKey maps hit and miss', () => {
  paintKey('a', 'hit');
  paintKey('s', 'miss');
  assert.deepEqual([stateOf('a'), stateOf('s')], ['hit', 'miss']);
});

test('paintKey ignores repeat and ignored so a hit cannot be overwritten', () => {
  paintKey('a', 'hit');
  paintKey('a', 'repeat');
  assert.equal(stateOf('a'), 'hit');
  paintKey('a', 'miss');
  assert.equal(stateOf('a'), 'hit', 'a guessed key keeps its hit state');
});

test('paintKey on an unknown letter is harmless', () => {
  paintKey('7', 'hit');
  assert.equal(byId.get('keyboard').querySelectorAll('.key').length, 26);
});

test('setDisabled marks every key and the region', () => {
  setDisabled(true);
  assert.ok(byId.get('keyboard').querySelectorAll('.key').every((k) => k.disabled));
  assert.equal(key('a').getAttribute('aria-disabled'), 'true');
  assert.equal(byId.get('keyboard').dataset.disabled, 'true');

  setDisabled(false);
  assert.ok(byId.get('keyboard').querySelectorAll('.key').every((k) => !k.disabled));
});

test('resetAll returns every key to idle and re-enables them', () => {
  paintKey('a', 'hit');
  paintKey('s', 'miss');
  press('d');
  setDisabled(true);

  resetAll();

  assert.equal(byId.get('keyboard').querySelectorAll('.key').every((k) => !k.dataset.state), true);
  assert.equal(key('d').dataset.pressed, undefined);
  assert.equal(key('a').disabled, false);
});

test('modifier keys do nothing', () => {
  for (const k of ['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'Escape', 'F1', 'ArrowLeft']) {
    press(k);
  }
  assert.deepEqual(guesses, []);
});

test('a keydown with a modifier does nothing', () => {
  press('a', { ctrlKey: true });
  press('a', { metaKey: true });
  press('a', { altKey: true });
  assert.deepEqual(guesses, []);
});

test('non-letters and held keys do nothing', () => {
  press('1');
  press('*');
  press('é');
  press('a', { repeat: true });
  assert.deepEqual(guesses, []);
});

test('a letter typed into a text field goes to the field, not the game', () => {
  const input = new El('input');
  input.parentNode = byId.get('keyboard');
  press('a', { target: input });
  assert.deepEqual(guesses, []);
});

test('a letter typed with a key button focused still guesses', () => {
  // Buttons activate on Enter and Space alone, so claiming the letter here would
  // mean nothing happened after every click, since a click leaves focus on the
  // key. Verified in the browser too.
  press('a', { target: key('q') });
  assert.deepEqual(guesses, ['a']);
});

test('the physical listener is registered on window once per attach', () => {
  assert.ok(window.listeners.get('keydown'), 'keydown listener missing');
});

// Ten 44px keys plus nine gaps need 476px, which no viewport in this project's
// range offers. These guard the layout against going back to a fixed size.

test('keys are sized from the row, not a fixed width', () => {
  assert.match(cssCode, /\.key\s*\{[^}]*--key-now:\s*clamp\(/);
  assert.match(cssCode, /--key-now[^)]*calc\(\(100% - 9 \* var\(--key-gap\)\) \/ 10\)/);
  assert.doesNotMatch(cssCode, /\.key\s*\{[^}]*width:\s*var\(--key-size\)/);
});

test('keys are square via aspect-ratio, not a height', () => {
  // A height would resolve the same 100% against the row's auto height.
  assert.match(cssCode, /\.key\s*\{[^}]*aspect-ratio:\s*1/);
  assert.doesNotMatch(cssCode, /\.key\s*\{[^}]*height:/);
});

test('the key row is a real width so percentages resolve', () => {
  assert.match(cssCode, /\.key-row\s*\{[^}]*width:\s*100%/);
});

test('the floor is the 24px AA minimum', () => {
  assert.match(cssCode, /--key-now:\s*clamp\(24px,/);
});
