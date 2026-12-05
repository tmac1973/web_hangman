import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame, normalizeKey } from '../src/game/machine.js';
import { MAX_STRIKES, STRIKE_PARTS } from '../src/game/strikes.js';

// A fixture index, so the machine is tested without the generated data modules.
// The real one arrives with the authored library in Phase 02.
function fixtureIndex(categories) {
  const total = categories.reduce((n, c) => n + c.words.length, 0);
  let offset = 0;
  const meta = categories.map((c) => {
    const entry = { slug: c.slug, name: c.name, count: c.words.length, offset };
    offset += c.words.length;
    return entry;
  });
  return {
    TOTAL_WORDS: total,
    CATEGORIES: meta,
    CATEGORY_LOADERS: Object.fromEntries(
      categories.map((c) => [
        c.slug,
        () => Promise.resolve({ category: { slug: c.slug, name: c.name, words: c.words } }),
      ])
    ),
  };
}

const INDEX = fixtureIndex([
  {
    slug: 'animals',
    name: 'Animals',
    words: [
      { w: 'zebra', g: 'a striped horse of the plains' },
      { w: 'llama', g: 'a long-necked south american relative of the camel' },
    ],
  },
  { slug: 'birds', name: 'Birds', words: [{ w: 'heron', g: 'a long-legged grey wading bird' }] },
]);

// A deterministic rng so a test can name the word it expects.
function rngFrom(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

async function game(drawn, rng = () => 0) {
  const g = createGame({
    rng,
    drawWord: async () => drawn,
  });
  await g.start();
  return g;
}

const ZEBRA = { word: 'zebra', gloss: 'a striped horse of the plains', slug: 'animals', name: 'Animals' };

test('a fresh round is playing with every guess available', async () => {
  const g = await game(ZEBRA);
  const c = g.current();
  assert.equal(c.status, 'playing');
  assert.equal(c.strikesLeft, MAX_STRIKES);
  assert.equal(c.strikesMade, 0);
  assert.equal(c.partsVisible, 0);
  assert.equal(c.word, 'zebra');
  assert.equal(c.masked.length, 5);
  assert.ok(c.masked.every((tile) => tile.shown === false), 'nothing is revealed at the start');
});

test('current() is complete from the first call after start resolves', async () => {
  const g = await game(ZEBRA);
  const c = g.current();
  for (const key of ['word', 'gloss', 'slug', 'name', 'status', 'masked', 'guessed', 'strikesMade', 'strikesLeft', 'partsVisible']) {
    assert.ok(key in c, `current() is missing ${key}`);
  }
  assert.equal(c.gloss, ZEBRA.gloss);
  assert.equal(c.name, 'Animals');
});

test('a hit reports every position of the letter, one-based', async () => {
  const g = await game({ ...ZEBRA, word: 'banana' });
  const result = g.guess('a');
  assert.equal(result.outcome, 'hit');
  assert.deepEqual(result.positions, [2, 4, 6]);
  assert.equal(result.current.masked.filter((t) => t.shown).length, 3);
  assert.equal(result.current.strikesMade, 0, 'a hit costs nothing');
});

test('a hit reveals all instances of the letter at once', async () => {
  const g = await game({ ...ZEBRA, word: 'banana' });
  g.guess('n');
  assert.deepEqual(
    g.current().masked.map((t) => t.shown),
    [false, false, true, false, true, false]
  );
});

test('a miss costs one strike and advances the figure', async () => {
  const g = await game(ZEBRA);
  const result = g.guess('q');
  assert.equal(result.outcome, 'miss');
  assert.deepEqual(result.positions, []);
  assert.equal(result.current.strikesMade, 1);
  assert.equal(result.current.strikesLeft, MAX_STRIKES - 1);
  assert.equal(result.current.partsVisible, 1);
  assert.equal(result.current.status, 'playing');
});

test('a repeated letter is free, silent and changes nothing', async () => {
  const g = await game(ZEBRA);
  g.guess('z');
  const before = g.current();
  const again = g.guess('z');
  assert.equal(again.outcome, 'repeat');
  assert.deepEqual(again.positions, []);
  assert.equal(again.current.strikesMade, before.strikesMade);
  assert.equal(again.current.partsVisible, before.partsVisible);

  g.guess('q');
  const repeatedMiss = g.guess('q');
  assert.equal(repeatedMiss.outcome, 'repeat');
  assert.equal(repeatedMiss.current.strikesMade, 1, 'a repeated miss must not cost twice');
});

test('six misses lose the round and complete the figure', async () => {
  const g = await game(ZEBRA);
  for (const letter of 'qwxkjv') g.guess(letter);
  const c = g.current();
  assert.equal(c.status, 'lost');
  assert.equal(c.strikesMade, MAX_STRIKES);
  assert.equal(c.partsVisible, STRIKE_PARTS.length);
  assert.equal(c.strikesLeft, 0);
});

test('the sixth miss loses even when it would not have ended the word', async () => {
  const g = await game({ ...ZEBRA, word: 'zebra' });
  for (const letter of 'qwxkjp') g.guess(letter);
  assert.equal(g.current().status, 'lost');
});

test('completing the word wins and adds no part', async () => {
  const g = await game(ZEBRA);
  for (const letter of 'zebr') g.guess(letter);
  const last = g.guess('a');
  assert.equal(last.outcome, 'hit');
  assert.equal(last.current.status, 'won');
  assert.equal(last.current.strikesMade, 0);
  assert.equal(last.current.partsVisible, 0, 'a win must not draw anything');
});

test('a win on a letter that also appears earlier still wins', async () => {
  const g = await game({ ...ZEBRA, word: 'banana' });
  g.guess('b');
  g.guess('n');
  const last = g.guess('a');
  assert.equal(last.current.status, 'won');
});

test('guessing after the round ends is ignored and changes nothing', async () => {
  const g = await game(ZEBRA);
  for (const letter of 'zebr') g.guess(letter);
  g.guess('a');
  const before = g.current();
  const after = g.guess('q');
  assert.equal(after.outcome, 'ignored');
  assert.equal(after.current.status, 'won');
  assert.equal(after.current.strikesMade, before.strikesMade);
  assert.equal(after.current.partsVisible, before.partsVisible);
});

test('masked reveals by guess alone, never because the round ended', async () => {
  const g = await game(ZEBRA);
  for (const letter of 'qwxkjv') g.guess(letter);
  const c = g.current();
  assert.equal(c.status, 'lost');
  // Phase 05 reveals the answer by styling the tiles still hidden, so the model
  // must leave them hidden.
  assert.equal(c.masked.filter((t) => !t.shown).length, 5);
  assert.equal(c.word, 'zebra', 'the word itself is always available to renderers');
});

test('guessed is a copy, so a renderer cannot corrupt the round', async () => {
  const g = await game(ZEBRA);
  g.guess('z');
  g.current().guessed.add('q');
  assert.equal(g.current().strikesMade, 0, 'mutating the copy must not change the game');
  assert.equal(g.current().guessed.has('q'), false);
});

test('a second start replaces the round completely', async () => {
  let drawn = ZEBRA;
  const g = createGame({ rng: () => 0, drawWord: async () => drawn });
  await g.start();
  g.guess('q');
  g.guess('z');
  drawn = { word: 'heron', gloss: 'a wading bird', slug: 'birds', name: 'Birds' };
  await g.start();
  const c = g.current();
  assert.equal(c.word, 'heron');
  assert.equal(c.status, 'playing');
  assert.equal(c.strikesMade, 0);
  assert.equal(c.partsVisible, 0);
  assert.equal(c.guessed.size, 0);
  assert.ok(c.masked.every((t) => !t.shown));
});

test('guessing before the first draw resolves is ignored, not an error', async () => {
  const g = createGame({
    rng: () => 0,
    drawWord: () => new Promise((resolve) => setTimeout(() => resolve(ZEBRA), 0)),
  });
  const result = g.guess('z');
  assert.equal(result.outcome, 'ignored');
  assert.equal(result.current.word, null);
  await g.start();
  assert.equal(g.guess('z').outcome, 'hit');
});

test('normalizeKey accepts either case and rejects everything else', () => {
  assert.equal(normalizeKey('a'), 'a');
  assert.equal(normalizeKey('Z'), 'z');
  for (const bad of ['', 'ab', '1', ' ', '-', '\u212A', null, undefined, 7, {}, ['a']]) {
    assert.equal(normalizeKey(bad), null, `normalizeKey(${String(bad)}) should be null`);
  }
});

test('guess throws TypeError on input that is not a letter', async () => {
  const g = await game(ZEBRA);
  for (const bad of ['1', 'ab', '', ' ']) {
    assert.throws(() => g.guess(bad), TypeError, `guess(${JSON.stringify(bad)}) should throw`);
  }
  assert.equal(g.current().strikesMade, 0, 'a rejected guess must not cost a strike');
});

test('the default drawWord path works against an index', async () => {
  const g = createGame({ index: INDEX, rng: rngFrom([0.5]) });
  await g.start();
  assert.ok(['zebra', 'llama', 'heron'].includes(g.current().word));
});

test('createGame with no index throws only when it must draw', async () => {
  const g = createGame({});
  assert.equal(g.current().word, null);
  await assert.rejects(() => g.start(), /index has no words|Cannot read|undefined/);
});

test('STRIKE_PARTS is the order the gallows follows', () => {
  assert.deepEqual(STRIKE_PARTS, ['head', 'torso', 'arm-left', 'arm-right', 'leg-left', 'leg-right']);
  assert.equal(MAX_STRIKES, 6);
  assert.equal(STRIKE_PARTS.length, MAX_STRIKES);
});
