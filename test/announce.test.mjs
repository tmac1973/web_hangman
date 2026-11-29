import { byId } from './helpers/dom-stub.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { sentenceFor, announce } from '../src/render/announce.js';

// sentenceFor is pure and DOM-free, so the wording is asserted here rather than
// in a browser. "Letters" means characters of the answer throughout, never
// distinct letters.

const live = () => byId.get('live');

const current = (over = {}) => ({
  word: 'heron',
  gloss: 'a long-legged grey wading bird',
  name: 'Birds',
  status: 'playing',
  strikesMade: 0,
  strikesLeft: 6,
  guessed: new Set(),
  masked: [...'heron'].map((letter) => ({ letter, shown: false })),
  ...over,
});

const shown = (word, letters) => ({
  masked: [...word].map((letter) => ({ letter, shown: letters.includes(letter) })),
});

test('a normal-mode start names the category and counts', () => {
  assert.equal(
    sentenceFor({ kind: 'start', current: current() }, 'normal'),
    'New word. Category: Birds. 5 letters, 6 guesses.'
  );
});

test('a hard-mode start hides the category', () => {
  assert.equal(
    sentenceFor({ kind: 'start', current: current() }, 'hard'),
    'New word. Category hidden. 5 letters, 6 guesses.'
  );
});

test('a hit lists every position and what remains', () => {
  const c = current({ ...shown('banana', ['a']), ...{ masked: shown('banana', ['a']).masked } });
  const sentence = sentenceFor(
    { kind: 'guess', outcome: 'hit', letter: 'a', positions: [2, 4, 6], current: c },
    'normal'
  );
  assert.equal(sentence, 'A is in the word, positions 2, 4 and 6. 3 letters remain.');
});

test('a single position is not pluralised', () => {
  const c = { ...current(), ...shown('heron', ['h']) };
  assert.equal(
    sentenceFor({ kind: 'guess', outcome: 'hit', letter: 'h', positions: [1], current: c }, 'normal'),
    'H is in the word, position 1. 4 letters remain.'
  );
});

test('a miss reports the guesses left', () => {
  const c = current({ strikesMade: 2, strikesLeft: 4 });
  assert.equal(
    sentenceFor({ kind: 'guess', outcome: 'miss', letter: 't', positions: [], current: c }, 'normal'),
    'T is not in the word. 4 guesses left.'
  );
});

test('a miss never reports zero guesses left', () => {
  // The sixth miss makes status 'lost', so the end-of-round branch answers first
  // and this sentence is only ever built with one to five guesses remaining.
  for (let strikesLeft = 1; strikesLeft <= 5; strikesLeft += 1) {
    const s = sentenceFor(
      { kind: 'guess', outcome: 'miss', letter: 'z', positions: [], current: current({ strikesLeft }) },
      'normal'
    );
    assert.equal(
      s,
      `Z is not in the word. ${strikesLeft} ${strikesLeft === 1 ? 'guess' : 'guesses'} left.`
    );
  }
});

test('a win names the word and the gloss', () => {
  const c = current({ status: 'won', ...shown('heron', ['h', 'e', 'r', 'o', 'n']) });
  assert.equal(
    sentenceFor({ kind: 'guess', outcome: 'hit', letter: 'n', positions: [5], current: c }, 'normal'),
    'Correct. The word was heron — a long-legged grey wading bird.'
  );
});

test('a loss names the word and the gloss', () => {
  const c = current({ status: 'lost', strikesMade: 6, strikesLeft: 0 });
  assert.equal(
    sentenceFor({ kind: 'guess', outcome: 'miss', letter: 'z', positions: [], current: c }, 'normal'),
    'Out of guesses. The word was heron — a long-legged grey wading bird.'
  );
});

test('the end of a round outranks the guess that caused it', () => {
  // The sixth miss must not announce "not in the word, 0 guesses left"; the
  // player needs to hear that the round is over.
  const c = current({ status: 'lost', strikesMade: 6, strikesLeft: 0 });
  const s = sentenceFor({ kind: 'guess', outcome: 'miss', letter: 'z', positions: [], current: c }, 'normal');
  assert.match(s, /^Out of guesses\./);
});

test('repeat and ignored are silent', () => {
  for (const outcome of ['repeat', 'ignored']) {
    assert.equal(
      sentenceFor({ kind: 'guess', outcome, letter: 'e', positions: [], current: current() }, 'normal'),
      null,
      `${outcome} must not be announced`
    );
  }
});

test('a guess after the round is over is silent, not a repeat of the result', () => {
  // Found in a live run: a key pressed once the round had been lost re-announced
  // "Out of guesses" on every press, because the status was checked first.
  const lost = current({ status: 'lost', strikesMade: 6, strikesLeft: 0 });
  assert.equal(
    sentenceFor({ kind: 'guess', outcome: 'ignored', letter: 'v', positions: [], current: lost }, 'normal'),
    null
  );
  const won = current({ status: 'won', ...shown('heron', ['h', 'e', 'r', 'o', 'n']) });
  assert.equal(
    sentenceFor({ kind: 'guess', outcome: 'ignored', letter: 'v', positions: [], current: won }, 'normal'),
    null
  );
});

test('counts agree with the noun they take', () => {
  assert.equal(
    sentenceFor({ kind: 'guess', outcome: 'miss', letter: 'z', positions: [], current: current({ strikesLeft: 1 }) }, 'normal'),
    'Z is not in the word. 1 guess left.'
  );
  assert.equal(
    sentenceFor({ kind: 'guess', outcome: 'miss', letter: 'z', positions: [], current: current({ strikesLeft: 2 }) }, 'normal'),
    'Z is not in the word. 2 guesses left.'
  );
  assert.match(
    sentenceFor({ kind: 'start', current: current({ word: 'ox', strikesLeft: 6 }) }, 'normal'),
    /2 letters, 6 guesses/
  );
  assert.match(
    sentenceFor({ kind: 'start', current: current({ word: 'a', strikesLeft: 1 }) }, 'normal'),
    /1 letter, 1 guess/
  );
});

test('no word means nothing to say', () => {
  assert.equal(sentenceFor({ kind: 'start', current: null }, 'normal'), null);
  assert.equal(sentenceFor({ kind: 'start', current: current({ word: null }) }, 'normal'), null);
});

test('hard mode never names the category before the reveal', () => {
  const words = new Set();
  const letters = 'abcdefghijklmnopqrstuvwxyz'.split('');
  const guessed = new Set();
  for (const letter of letters) {
    const masked = shown('heron', [...guessed, letter]).masked;
    const c = current({
      masked,
      guessed: new Set([...guessed, letter]),
      strikesMade: masked.every((m) => !m.shown) ? 1 : 0,
    });
    const s = sentenceFor({ kind: 'guess', outcome: 'hit', letter, positions: [1], current: c }, 'hard');
    words.add(s);
    guessed.add(letter);
    if (masked.every((m) => m.shown)) break;
  }
  for (const s of words) {
    assert.ok(!s.includes('Birds'), `hard mode leaked the category: ${s}`);
  }
});

test('hard mode names the category once the round is over', () => {
  const c = current({ status: 'lost', strikesMade: 6, strikesLeft: 0 });
  const s = sentenceFor({ kind: 'guess', outcome: 'miss', letter: 'z', positions: [], current: c }, 'hard');
  assert.match(s, /heron/);
});

test('the remaining count is characters, not distinct letters', () => {
  // banana has 3 distinct letters but 6 characters; guessing 'a' leaves 3
  // characters hidden, which is what the board shows.
  const c = { ...current({ word: 'banana' }), ...shown('banana', ['a']) };
  const s = sentenceFor({ kind: 'guess', outcome: 'hit', letter: 'a', positions: [2, 4, 6], current: c }, 'normal');
  assert.match(s, /3 letters remain/);
});

test('announce writes one sentence, replacing rather than appending', async () => {
  announce('First sentence.');
  announce('Second sentence.');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(live().textContent, 'Second sentence.');
});

test('identical text is cleared and rewritten so it is read again', async () => {
  announce('Same each time.');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(live().textContent, 'Same each time.');
  announce('Same each time.');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(live().textContent, 'Same each time.');
});

test('announce ignores a null sentence', async () => {
  announce('Something.');
  await new Promise((r) => setTimeout(r, 10));
  announce(null);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(live().textContent, 'Something.');
});

test('the live region is polite, not assertive', () => {
  assert.equal(live().getAttribute('aria-live'), 'polite');
  assert.equal(live().getAttribute('role'), 'status');
});
