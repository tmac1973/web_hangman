// Checks the library against a wordlist, and records every exception by hand.
//
// WHY THIS EXISTS. vet.mjs can prove a word is well-formed but not that it is a
// real English word. Authoring 4,000 of them by recall produced fabricated
// compounds -- palmvulture, quailthrush, blackpudding -- because the a-z rule
// makes a two-word name unrepresentable and a quota pushes an author to close it
// up rather than fail the count. A validator that can be satisfied by inventing a
// spelling is steering the content wrong.
//
// HOW IT WORKS. A word passes if it is in the wordlist, or if it is listed in
// data/words/allowlist.txt with a reason. The allowlist is the point: it turns
// "is this a word?" from a guess made alone into a short list a person reviews
// once and then never thinks about again.
//
// The wordlist is a corpus word-form list, not a dictionary. It contains many
// inflections and few recent loanwords, so it rejects ciabatta and tiramisu while
// accepting palmvulture. That asymmetry is deliberate: a false reject lands in
// front of a human, and a false accept would hide a fabrication.

import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORD_RE = /^[a-z]+$/;

let words = null;

export function loadWordlist() {
  if (words) return words;
  const raw = gunzipSync(readFileSync(join(root, 'data/seed/wordlist.txt.gz'))).toString('utf8');
  words = new Set(raw.split('\n').filter(Boolean));
  return words;
}

/** Entries are bare words or `word # reason`; blank lines and # comments ignored. */
export function loadAllowlist() {
  const path = join(root, 'data/words/allowlist.txt');
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return new Map();
  }
  const map = new Map();
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [word, ...rest] = trimmed.split(/\s+/);
    map.set(word, rest.join(' ').replace(/^#\s*/, ''));
  }
  return map;
}

/**
 * @param {Record<string, Array<{w: string}>>} wordsByCategory
 * @returns {{unknown: string[], malformed: string[], allowlistUnused: string[]}}
 */
export function checkWordlist(wordsByCategory) {
  const list = loadWordlist();
  const allowed = loadAllowlist();
  const unknown = [];
  const malformed = [];
  const used = new Set();

  for (const [slug, entries] of Object.entries(wordsByCategory)) {
    for (const entry of entries) {
      const w = entry.w;
      if (typeof w !== 'string' || !WORD_RE.test(w)) {
        malformed.push(`${slug}/${w}`);
        continue;
      }
      if (list.has(w)) continue;
      if (allowed.has(w)) {
        used.add(w);
        continue;
      }
      unknown.push(`${slug}/${w}`);
    }
  }

  const allowlistUnused = [...allowed.keys()].filter((w) => !used.has(w));
  return { unknown, malformed, allowlistUnused };
}
