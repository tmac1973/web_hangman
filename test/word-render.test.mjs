import { byId } from './helpers/dom-stub.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  paintTiles,
  revealAll,
  setRevealLine,
  resetWord,
  renderedLength,
} from '../src/render/word.js';
import { setStrikes } from '../src/render/gallows.js';

// The stub is imported first because the renderers call document.getElementById
// at module scope, and ES module imports run in declaration order.

const tiles = () => byId.get('word-tiles').children;
const meta = () => byId.get('word-meta');

const model = (word, guessed, status = 'playing', strikesMade = 0) => ({
  word,
  gloss: 'a long-legged grey wading bird',
  name: 'Birds',
  status,
  strikesMade,
  partsVisible: strikesMade,
  masked: word ? [...word].map((letter) => ({ letter, shown: guessed.includes(letter) })) : [],
});

test.beforeEach(() => {
  byId.get('word-tiles').replaceChildren();
  meta().textContent = '';
  delete meta().dataset.visible;
  byId.get('gallows').dataset.strikes = '0';
  byId.get('gallows-title').textContent = '';
  resetWord(model('heron', []));
});

test('a round builds one tile per character', () => {
  assert.equal(renderedLength(), 5);
  assert.equal(tiles().length, 5);
  assert.equal(byId.get('word-tiles').dataset.length, '5');
});

test('tiles are aria-hidden divs and not focusable', () => {
  for (const tile of tiles()) {
    assert.equal(tile.getAttribute('aria-hidden'), 'true');
    assert.equal(tile.tabIndex, undefined, 'a tile must not be tabbable');
    assert.equal(tile.tagName, 'DIV');
  }
});

test('a guess mutates the tiles it does not rebuild them', () => {
  const first = tiles()[0];
  paintTiles(model('heron', ['e']));
  paintTiles(model('heron', ['e', 'r']));
  assert.equal(tiles()[0], first, 'a guess must not replace the tile nodes');
  assert.equal(renderedLength(), 5);
});

test('a different word rebuilds the tiles', () => {
  const first = tiles()[0];
  resetWord(model('zebra', []));
  assert.notEqual(tiles()[0], first);
});

test('the same word twice does not rebuild', () => {
  const first = tiles()[0];
  paintTiles(model('heron', []));
  assert.equal(tiles()[0], first);
});

test('a hit marks every matching tile and no others', () => {
  resetWord(model('banana', []));
  paintTiles(model('banana', ['a']));
  assert.deepEqual(tiles().map((t) => t.dataset.shown), [
    'false', 'true', 'false', 'true', 'false', 'true',
  ]);
});

test('the reveal line is empty during play', () => {
  assert.equal(meta().textContent, '');
  assert.equal(meta().dataset.visible, undefined);
});

test('the reveal line names the category and the gloss at the end', () => {
  setRevealLine(model('heron', ['h'], 'won'));
  assert.equal(meta().textContent, 'Birds · a long-legged grey wading bird');
  assert.equal(meta().dataset.visible, 'won');
});

test('only the still-hidden tiles take the reveal', () => {
  paintTiles(model('heron', ['e'], 'lost', 6));
  revealAll(model('heron', ['e'], 'lost', 6));
  assert.deepEqual(tiles().map((t) => t.dataset.revealed ?? null), [
    'lose', null, 'lose', 'lose', 'lose',
  ]);
});

test('a win reveals the one missing tile in the win mode', () => {
  paintTiles(model('heron', ['h', 'e', 'r', 'o'], 'won'));
  revealAll(model('heron', ['h', 'e', 'r', 'o'], 'won'));
  assert.deepEqual(tiles().map((t) => t.dataset.revealed ?? null), [
    null, null, null, null, 'win',
  ]);
});

test('an ongoing round carries no reveal attribute', () => {
  revealAll(model('heron', [], 'lost', 6));
  revealAll(model('heron', [], 'playing'));
  assert.deepEqual(tiles().map((t) => t.dataset.revealed ?? null), [null, null, null, null, null]);
});

test('a new round clears the reveal line, the reveals and the letters', () => {
  paintTiles(model('heron', ['e'], 'lost', 6));
  revealAll(model('heron', ['e'], 'lost', 6));
  setRevealLine(model('heron', ['e'], 'lost', 6));

  resetWord(model('zebra', []));

  assert.equal(meta().textContent, '');
  assert.deepEqual(tiles().map((t) => t.dataset.revealed ?? null), [null, null, null, null, null]);
  assert.ok(tiles().every((t) => t.dataset.shown === 'false'));
  assert.equal(tiles().map((t) => t.textContent).join(''), 'zebra');
});

test('a round with no word leaves no tiles behind', () => {
  resetWord(model(null, []));
  assert.equal(tiles().length, 0);
  assert.equal(meta().textContent, '');
});

test('setStrikes writes the attribute and the accessible title', () => {
  setStrikes(3);
  assert.equal(byId.get('gallows').dataset.strikes, '3');
  assert.equal(byId.get('gallows-title').textContent, 'Hangman — 3 of 6 body parts drawn');
});

test('setStrikes clamps to what the art can show', () => {
  setStrikes(-1);
  assert.equal(byId.get('gallows').dataset.strikes, '0');
  setStrikes(9);
  assert.equal(byId.get('gallows').dataset.strikes, '6');
  assert.equal(byId.get('gallows-title').textContent, 'Hangman — 6 of 6 body parts drawn');
});
