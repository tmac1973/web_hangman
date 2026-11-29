import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { vet, RULES } from '../scripts/vet.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const categories = JSON.parse(
  readFileSync(join(root, 'data/categories.json'), 'utf8')
).categories;

// The library is authored by hand, so these tests run in two parts: the rules
// are always checked against fixtures, and the real library is checked only once
// data/words/ exists. CI stays green before the data work lands, and strict after.

const wordsDir = join(root, 'data/words');
const libraryReady =
  existsSync(wordsDir) &&
  categories.every((c) => existsSync(join(wordsDir, `${c.slug}.json`)));

// t.skip() returns undefined, so callers must `return skipUnlessAuthored(t)`
// rather than test its result — returning early is what ends the test.
function skipUnlessAuthored(t) {
  if (libraryReady) return false;
  t.skip('data/words/ is not authored yet');
  return true;
}

function fixture(entries) {
  return { animals: entries };
}

function cat(target) {
  return [{ slug: 'animals', name: 'Animals', target }];
}

test('a valid library produces no problems', () => {
  const words = [
    { w: 'zebra', g: 'a striped horse of the African plains' },
    { w: 'tiger', g: 'a large striped cat of Asian forests' },
  ];
  assert.deepEqual(vet(fixture(words), cat(2)), []);
});

test('a word in a-z only', () => {
  const problems = vet(fixture([{ w: 'Zebra', g: 'a striped horse of Africa' }]), cat(1));
  assert.ok(problems.some((p) => p.includes('not a-z only')), problems.join('\n'));
});

test('a word that is too short', () => {
  const problems = vet(fixture([{ w: 'ox', g: 'a large horned draft animal' }]), cat(1));
  assert.ok(problems.some((p) => p.includes('characters')), problems.join('\n'));
});

test('a word that is too long', () => {
  const long = 'pneumonoultramicro';
  const problems = vet(fixture([{ w: long, g: 'a lung disease from dust' }]), cat(1));
  assert.ok(problems.some((p) => p.includes('characters')), problems.join('\n'));
});

test('a missing gloss', () => {
  const problems = vet(fixture([{ w: 'zebra', g: '' }]), cat(1));
  assert.ok(problems.some((p) => p.includes('gloss is missing')), problems.join('\n'));
});

test('a gloss that repeats the word', () => {
  const problems = vet(fixture([{ w: 'zebra', g: 'a zebra with black and white stripes' }]), cat(1));
  assert.ok(problems.some((p) => p.includes('repeats the word')), problems.join('\n'));
});

test('a gloss of the wrong length', () => {
  const problems = vet(fixture([{ w: 'zebra', g: 'a striped horse' }]), cat(1));
  assert.ok(problems.some((p) => p.includes('gloss is')), problems.join('\n'));
});

test('a duplicate word across categories', () => {
  const wordsByCategory = {
    animals: [{ w: 'lion', g: 'a large cat of the African savanna' }],
    birds: [{ w: 'lion', g: 'a large cat of the African savanna' }],
  };
  const cats = [
    { slug: 'animals', name: 'Animals', target: 1 },
    { slug: 'birds', name: 'Birds', target: 1 },
  ];
  const problems = vet(wordsByCategory, cats);
  assert.ok(problems.some((p) => p.includes('is in both')), problems.join('\n'));
});

test('a category count that misses its target', () => {
  const problems = vet(fixture([{ w: 'zebra', g: 'a striped horse of Africa' }]), cat(3));
  assert.ok(problems.some((p) => p.includes('target is 3')), problems.join('\n'));
});

test('a data file with no matching category', () => {
  const problems = vet({ nonexistent: [{ w: 'zebra', g: 'a striped horse of Africa' }] }, cat(0));
  assert.ok(problems.some((p) => p.includes('not listed')), problems.join('\n'));
});

test('a declared category with no data file', () => {
  const problems = vet({}, [{ slug: 'animals', name: 'Animals', target: 1 }]);
  assert.ok(problems.some((p) => p.includes('no data/words/')), problems.join('\n'));
});

test('the category targets sum to the stated total', () => {
  const total = categories.reduce((n, c) => n + c.target, 0);
  assert.equal(total, 4000, 'phase-02 fixes the library at exactly 4,000 words');
  assert.equal(categories.length, 20);
});

test('every category slug is kebab-case and unique', () => {
  const slugs = categories.map((c) => c.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'duplicate slug');
  for (const slug of slugs) assert.match(slug, /^[a-z][a-z-]*$/);
});

test('the seed file parses as word and count on every line', () => {
  const seed = readFileSync(join(root, 'data/seed/en_50k.txt'), 'utf8').split('\n').filter(Boolean);
  assert.ok(seed.length >= 50000, `seed has ${seed.length} lines`);
  const bad = seed.findIndex((line) => line.trim().split(/\s+/).length !== 2);
  assert.equal(bad, -1, `line ${bad + 1} is not "word count"`);
});

test('the authored library passes vet', (t) => {
  if (skipUnlessAuthored(t)) return;
  const wordsByCategory = {};
  for (const c of categories) {
    wordsByCategory[c.slug] = JSON.parse(readFileSync(join(wordsDir, `${c.slug}.json`), 'utf8'));
  }
  assert.deepEqual(vet(wordsByCategory, categories), []);
});

test('the generated modules match the authored data', async (t) => {
  if (skipUnlessAuthored(t)) return;
  const index = await import('../src/data/index.js');
  assert.equal(index.TOTAL_WORDS, 4000);
  assert.equal(index.CATEGORIES.length, 20);
  let offset = 0;
  for (const c of index.CATEGORIES) {
    assert.equal(c.offset, offset);
    offset += c.count;
  }
  assert.equal(offset, 4000);
});

test('drawing one word imports exactly one category module', async (t) => {
  if (skipUnlessAuthored(t)) return;
  const index = await import('../src/data/index.js');
  index.resetLoadCounter();
  assert.equal(index.LOADED_COUNT, 0);
  const { category } = await index.CATEGORY_LOADERS[index.CATEGORIES[0].slug]();
  assert.equal(index.LOADED_COUNT, 1, 'a draw must not import every category');
  assert.ok(category.words.length > 0);
  assert.ok(category.words[0].w && category.words[0].g);
});
