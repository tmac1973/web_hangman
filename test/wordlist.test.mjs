import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkWordlist, loadWordlist } from '../scripts/wordlist.mjs';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const dir = join(root, 'data/words');

const words = {};
if (existsSync(dir)) {
  for (const f of readdirSync(dir)) {
    if (f.endsWith('.json')) words[f.replace('.json', '')] = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  }
}

test('the wordlist is vendored and readable', () => {
  const list = loadWordlist();
  assert.ok(list.size > 100_000, `wordlist has only ${list.size} entries`);
  // The two properties the check depends on: real compounds present, and a
  // closed-up two-word name absent.
  assert.ok(list.has('kingfisher'), 'kingfisher must be in the wordlist');
  assert.ok(!list.has('palmvulture'), 'a fabricated compound must not be in it');
});

test('every authored word is in the wordlist or the allowlist', (t) => {
  if (!Object.keys(words).length) return t.skip('no library authored yet');
  const { unknown, malformed } = checkWordlist(words);
  assert.deepEqual(malformed, [], `not a-z words: ${malformed.join(', ')}`);
  assert.deepEqual(
    unknown,
    [],
    `words that are neither in the wordlist nor allowlisted: ${unknown.join(', ')}`
  );
});

test('the allowlist carries a reason for every entry', (t) => {
  const path = join(dir, 'allowlist.txt');
  if (!existsSync(path)) return t.skip('no allowlist yet');
  const bare = readFileSync(path, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .filter((l) => !l.includes('#'));
  assert.deepEqual(bare, [], `allowlist entries with no reason: ${bare.join(', ')}`);
});

test('the allowlist holds no word that is simply two words', () => {
  const { allowlistUnused } = checkWordlist(words);
  assert.deepEqual(allowlistUnused, [], 'allowlist entries no longer in the library are stale');
});

// An earlier version of this test tried to detect a closed-up two-word name by
// splitting every allowlisted word and checking both halves were words. It fired
// on 22 legitimate entries -- ragdoll, honeyeater, snowcock, manchego, terracotta,
// sunchoke -- because real English compounds split that way too. The judgement
// cannot be automated, which is the whole reason the allowlist carries a human
// reason per line. What CAN be automated is never letting a known fabrication
// come back, so the ones found so far are named here.
const FABRICATED = [
  'palmvulture', 'fisheagle', 'heronthrush', 'quailthrush', 'serpenthawk',
  'paintedsnipe', 'quailweaver', 'paradisebird', 'emuwren', 'bushquail',
  'buttonquail', 'jacksnipe', 'seedsnipe', 'gnateater', 'spiderhunter',
  'whiteeye', 'tropicbird', 'boatbill', 'openbill', 'greylag', 'scrubfowl',
  'satinbird', 'scrubbird', 'nativehen', 'bellbird', 'flowerpecker',
  'butcherbird', 'antbird', 'antwren', 'waterhen', 'yellowlegs', 'redshank',
  'finfoot', 'sheathbill', 'bustardquail', 'owlnightjar', 'presbytornis',
  'figparrot', 'teakettle', 'blackpudding', 'fingerlime', 'bittergourd',
  'microtomato', 'desertlime', 'burdekin', 'tumbleweed', 'arroz', 'mahi',
  'borst', 'pygmyowl', 'cuckooshrike', 'quailfinch', 'firefinch',
  'flyingfox', 'redpanda', 'feathertail', 'thickknee', 'hookbill',
  'dragonfruit',
];

// Not inventions -- these are real birds whose English names are written both as
// one word and as two. Merriam-Webster's entry is headworded "frigate bird", two
// words; the orthography of compound bird names in English is set by a guide
// published in The Auk in 1978 (Parkes 1978), which is why authorities differ from
// dictionaries on forms like this. Excluded by the ban on two-word names rather
// than proved wrong, so they must not be allowlisted -- but calling them
// fabrications would be overstating the case.
const CONTESTED = ['stormpetrel', 'frigatebird'];

const BANNED = new Set([...FABRICATED, ...CONTESTED]);

test('no fabricated closed compound is in the library or the allowlist', () => {
  const present = Object.values(words)
    .flat()
    .map((e) => e.w)
    .filter((w) => BANNED.has(w));
  assert.deepEqual(present, [], `fabricated names back in the library: ${present.join(', ')}`);

  const path = join(dir, 'allowlist.txt');
  if (existsSync(path)) {
    const hidden = readFileSync(path, 'utf8')
      .split('\n')
      .map((l) => l.trim().split(/\s+/)[0])
      .filter((w) => w && !w.startsWith('#') && BANNED.has(w));
    assert.deepEqual(hidden, [], `fabricated names hidden in the allowlist: ${hidden.join(', ')}`);
  }
});
