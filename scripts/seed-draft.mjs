// Authoring tool. Reads the licensed frequency seed and writes a flat pool of
// candidates for hand-categorising. Never imported by the page, and its output
// lives outside data/words/ so build-data.mjs cannot mistake it for the library.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORD_RE = /^[a-z]+$/;
const MIN_LEN = 3;
const MAX_LEN = 12;
const TOP_RANK = Number(process.argv[2] ?? 5000);

const blocklistLines = readFileSync(join(root, 'scripts/blocklist.txt'), 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'));

// A repeated entry hides a mistake: the second copy looks like it does something.
const dupes = blocklistLines.filter((w, i) => blocklistLines.indexOf(w) !== i);
if (dupes.length) {
  console.error(`scripts/blocklist.txt lists these twice:\n  ${[...new Set(dupes)].join(', ')}`);
  process.exit(1);
}
const blocklist = new Set(blocklistLines);

const rows = readFileSync(join(root, 'data/seed/en_50k.txt'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line, i) => {
    const fields = line.trim().split(/\s+/);
    if (fields.length !== 2) {
      console.error(`seed line ${i + 1} has ${fields.length} fields, expected 2: "${line}"`);
      process.exit(1);
    }
    return fields;
  });

const kept = [];
const dropped = { nonAlpha: 0, length: 0, blocklist: 0, rank: 0 };

rows.forEach(([word], i) => {
  if (i >= TOP_RANK) {
    dropped.rank += 1;
    return;
  }
  if (!WORD_RE.test(word)) {
    dropped.nonAlpha += 1;
    return;
  }
  if (word.length < MIN_LEN || word.length > MAX_LEN) {
    dropped.length += 1;
    return;
  }
  if (blocklist.has(word)) {
    dropped.blocklist += 1;
    return;
  }
  kept.push({ rank: i + 1, w: word, g: '' });
});

kept.sort((a, b) => a.rank - b.rank);
writeFileSync(join(root, 'data/_unsorted.json'), JSON.stringify(kept, null, 1) + '\n');

console.log(
  `${kept.length} candidates from the top ${TOP_RANK} ranks -> data/_unsorted.json\n` +
    `dropped: ${dropped.rank} below rank ${TOP_RANK}, ${dropped.nonAlpha} not a-z, ` +
    `${dropped.length} outside ${MIN_LEN}-${MAX_LEN} chars, ${dropped.blocklist} blocklisted`
);
