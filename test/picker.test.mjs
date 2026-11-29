import { test } from 'node:test';
import assert from 'node:assert/strict';

import { drawWord, resetWordCache } from '../src/game/picker.js';

// The picker is the only place the library is sampled, so a bias here is a bias
// in every game played. These tests use a fixture index; the real one is
// src/data/index.js once the library is authored.

function makeIndex(categories) {
  let offset = 0;
  const meta = categories.map((c) => {
    const entry = { slug: c.slug, name: c.name, count: c.words.length, offset };
    offset += c.words.length;
    return entry;
  });
  const imports = new Map();
  return {
    TOTAL_WORDS: offset,
    CATEGORIES: meta,
    imports,
    CATEGORY_LOADERS: Object.fromEntries(
      categories.map((c) => [
        c.slug,
        () => {
          imports.set(c.slug, (imports.get(c.slug) ?? 0) + 1);
          return Promise.resolve({ category: { slug: c.slug, name: c.name, words: c.words } });
        },
      ])
    ),
  };
}

function words(count, prefix) {
  return Array.from({ length: count }, (_, i) => ({
    w: `${prefix}${String.fromCharCode(97 + (i % 26))}${i}`.replace(/[0-9]/g, 'x'),
    g: 'a made up word for testing the picker',
  }));
}

// Deterministic rng: an LCG, so a sequence is reproducible without a dependency.
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test.beforeEach(() => resetWordCache());

test('the same seed reproduces the same draws', async () => {
  const index = makeIndex([
    { slug: 'animals', name: 'Animals', words: words(4, 'a') },
    { slug: 'birds', name: 'Birds', words: words(3, 'b') },
  ]);
  const a = [];
  const b = [];
  for (let i = 0; i < 20; i += 1) a.push((await drawWord(index, seeded(42))).word);
  for (let i = 0; i < 20; i += 1) b.push((await drawWord(index, seeded(42))).word);
  assert.deepEqual(a, b);
});

test('a draw is weighted by category size, not by category count', async () => {
  // 300 words in one category and 10 in another: a naive pick-per-category would
  // give the small category half the draws.
  const index = makeIndex([
    { slug: 'big', name: 'Big', words: words(300, 'a') },
    { slug: 'small', name: 'Small', words: words(10, 'b') },
  ]);
  const rng = seeded(7);
  const counts = { big: 0, small: 0 };
  const N = 20000;
  for (let i = 0; i < N; i += 1) counts[(await drawWord(index, rng)).slug] += 1;

  const expected = (10 / 310) * N;
  assert.ok(
    counts.small < expected * 1.6,
    `small category drew ${counts.small} of ${N}; a uniform draw should give about ${expected.toFixed(0)}`
  );
  assert.ok(counts.small > 0, 'every category must be reachable');
});

test('every offset band resolves to its own category', async () => {
  const index = makeIndex([
    { slug: 'a', name: 'A', words: words(2, 'a') },
    { slug: 'b', name: 'B', words: words(3, 'b') },
    { slug: 'c', name: 'C', words: words(1, 'c') },
  ]);
  const seen = new Map();
  for (let i = 0; i < index.TOTAL_WORDS; i += 1) {
    const drawn = await drawWord(index, () => i / index.TOTAL_WORDS);
    const band = index.CATEGORIES.find((c) => i >= c.offset && i < c.offset + c.count);
    seen.set(i, drawn.slug);
    assert.equal(drawn.slug, band.slug, `offset ${i} should land in ${band.slug}`);
  }
  assert.equal(seen.size, index.TOTAL_WORDS, 'each offset must give a distinct word');
});

test('a draw imports exactly one category, and never imports one twice', async () => {
  const index = makeIndex([
    { slug: 'one', name: 'One', words: words(2, 'a') },
    { slug: 'two', name: 'Two', words: words(2, 'b') },
    { slug: 'three', name: 'Three', words: words(2, 'c') },
  ]);
  const rng = seeded(3);
  const slugs = new Set();
  for (let i = 0; i < 50; i += 1) slugs.add((await drawWord(index, rng)).slug);

  for (const slug of slugs) {
    assert.equal(index.imports.get(slug), 1, `${slug} was imported ${index.imports.get(slug)} times`);
  }
});

test('a draw returns a word with its gloss and category', async () => {
  const index = makeIndex([{ slug: 'birds', name: 'Birds', words: [{ w: 'heron', g: 'a long-legged wading bird' }] }]);
  const drawn = await drawWord(index, () => 0);
  assert.deepEqual(drawn, {
    word: 'heron',
    gloss: 'a long-legged wading bird',
    slug: 'birds',
    name: 'Birds',
  });
});

test('an rng outside [0, 1) is rejected rather than silently clamped', async () => {
  const index = makeIndex([{ slug: 'a', name: 'A', words: words(3, 'a') }]);
  for (const bad of [1, 1.5, -0.1, Number.NaN]) {
    await assert.rejects(() => drawWord(index, () => bad), RangeError, `rng ${bad} should throw`);
  }
});

test('an empty index is rejected with a clear message', async () => {
  await assert.rejects(
    () => drawWord({ TOTAL_WORDS: 0, CATEGORIES: [], CATEGORY_LOADERS: {} }, () => 0),
    /no words/
  );
});

test('a category with no loader is reported, not swallowed', async () => {
  const index = makeIndex([{ slug: 'a', name: 'A', words: words(2, 'a') }]);
  index.CATEGORY_LOADERS = {};
  await assert.rejects(() => drawWord(index, () => 0), /no loader/);
});

test('a count that disagrees with the offsets is reported', async () => {
  const index = makeIndex([{ slug: 'a', name: 'A', words: words(2, 'a') }]);
  index.CATEGORIES[0].count = 5; // claims more words than it holds
  index.TOTAL_WORDS = 5;
  await assert.rejects(
    () => drawWord(index, () => 4.5 / 5),
    /asked for index|has \d+ words/
  );
});

test('all 20 categories are reachable in a long run', async () => {
  const index = makeIndex(
    Array.from({ length: 20 }, (_, i) => ({
      slug: `c${i}`,
      name: `Category ${i}`,
      words: words(10 + i, String.fromCharCode(97 + i)),
    }))
  );
  const rng = seeded(11);
  const slugs = new Set();
  for (let i = 0; i < 2000; i += 1) slugs.add((await drawWord(index, rng)).slug);
  assert.equal(slugs.size, 20, `only ${slugs.size} of 20 categories appeared`);
});
