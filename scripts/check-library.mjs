// One command that answers "is the library valid right now?".
//
// Exists because retyping the inline vet + wordlist check is how bad entries get
// through: a hand-written probe that filters the wrong problems looks clean. Run
// `npm run check-library` after editing anything in data/words/.

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { vet } from './vet.mjs';
import { checkWordlist } from './wordlist.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const wordsDir = join(root, 'data/words');

const categories = JSON.parse(readFileSync(join(root, 'data/categories.json'), 'utf8')).categories;
const words = {};
try {
  for (const f of readdirSync(wordsDir)) {
    if (f.endsWith('.json')) words[f.replace('.json', '')] = JSON.parse(readFileSync(join(wordsDir, f), 'utf8'));
  }
} catch {
  console.log('data/words/ does not exist yet — nothing authored.');
  process.exit(0);
}

// vet reports missing categories as problems. While the library is being authored
// that is expected, so separate it from real violations.
const all = vet(words, categories);
const authored = Object.keys(words);
const missing = all.filter((p) => p.includes('no data/words/'));
const wrongCount = all.filter((p) => p.includes('target is') && !p.startsWith('total is'));
const totalLine = all.filter((p) => p.startsWith('total is'));
const violations = all.filter((p) => !missing.includes(p) && !wrongCount.includes(p) && !totalLine.includes(p));

const { unknown, malformed } = checkWordlist(words);

// Two spellings of one animal are not two words. vet.mjs compares strings, so
// mollusc/mollusk and wolffish/wolfish pass it while giving a player two answers
// for one gloss. Normalise away the variants that differ only in orthography.
const allWords = Object.values(words).flat().map((e) => e.w);
const canon = (w) =>
  w
    .toLowerCase()
    .replace(/our$/, 'or')
    .replace(/re$/, 'er')
    .replace(/ise$/, 'ize')
    .replace(/ff/g, 'f')
    .replace(/ph/g, 'f')
    .replace(/sc$/, 'sk')
    .replace(/ae/g, 'e')
    .replace(/oe/g, 'e');
const byCanon = new Map();
for (const w of allWords) {
  const k = canon(w);
  if (!byCanon.has(k)) byCanon.set(k, []);
  byCanon.get(k).push(w);
}
const twins = [...byCanon.values()].filter((v) => v.length > 1);

const counts = categories.map((c) => {
  const n = words[c.slug]?.length ?? 0;
  const mark = n === c.target ? 'ok' : n === 0 ? '--' : `${n}/${c.target}`;
  return `${c.slug}:${mark}`;
});

console.log(counts.join('  '));
console.log(`authored ${authored.reduce((n, s) => n + words[s].length, 0)} of ${categories.reduce((n, c) => n + c.target, 0)} words in ${authored.length} of ${categories.length} categories`);
if (totalLine.length) console.log(`note: ${totalLine.join('; ')} (expected while authoring)`);
if (wrongCount.length) console.log(`WRONG COUNT: ${wrongCount.join('; ')}`);
console.log(`vet violations: ${violations.length ? violations.join('; ') : 'NONE'}`);
console.log(`wordlist unknown: ${unknown.length ? unknown.join(', ') : 'NONE'}`);
if (malformed.length) console.log(`malformed: ${malformed.join(', ')}`);
if (twins.length) {
  console.log(`SPELLING TWINS (one thing, two answers): ${twins.map((v) => v.join('/')).join('  ')}`);
}

process.exit(
  violations.length || unknown.length || malformed.length || wrongCount.length || twins.length ? 1 : 0
);
