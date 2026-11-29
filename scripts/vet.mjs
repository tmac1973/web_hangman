// The word library's rules, in one pure function. Imported by
// scripts/build-data.mjs and by test/data.test.mjs, and never by the page.

const WORD_RE = /^[a-z]+$/;
const MIN_LEN = 3;
const MAX_LEN = 12;
const MIN_GLOSS_WORDS = 4;
const MAX_GLOSS_WORDS = 9;

export const RULES = { MIN_LEN, MAX_LEN, MIN_GLOSS_WORDS, MAX_GLOSS_WORDS };

/**
 * @param {Record<string, Array<{w: string, g: string}>>} wordsByCategory
 * @param {Array<{slug: string, name: string, target: number}>} categories
 * @returns {string[]} every problem found; empty means the library is valid
 */
export function vet(wordsByCategory, categories) {
  const problems = [];
  const seen = new Map();

  const declared = new Set();
  for (const category of categories) {
    declared.add(category.slug);
    const words = wordsByCategory[category.slug];

    if (!words) {
      problems.push(`${category.slug}: no data/words/${category.slug}.json`);
      continue;
    }

    if (words.length !== category.target) {
      problems.push(
        `${category.slug}: ${words.length} words, target is ${category.target}`
      );
    }

    for (const entry of words) {
      checkEntry(entry, category.slug, problems);
      if (typeof entry.w === 'string' && WORD_RE.test(entry.w)) {
        const prior = seen.get(entry.w);
        if (prior) problems.push(`"${entry.w}" is in both ${prior} and ${category.slug}`);
        else seen.set(entry.w, category.slug);
      }
    }
  }

  for (const slug of Object.keys(wordsByCategory)) {
    if (!declared.has(slug)) problems.push(`${slug}: not listed in data/categories.json`);
  }

  const total = Object.values(wordsByCategory).reduce((n, list) => n + list.length, 0);
  const target = categories.reduce((n, c) => n + c.target, 0);
  if (total !== target) problems.push(`total is ${total} words, targets sum to ${target}`);

  return problems;
}

function checkEntry(entry, slug, problems) {
  const where = `${slug}/${entry.w || '(missing word)'}`;

  if (typeof entry.w !== 'string' || !entry.w) {
    problems.push(`${where}: word is missing`);
    return;
  }
  if (!WORD_RE.test(entry.w)) {
    problems.push(`${where}: not a-z only`);
  } else if (entry.w.length < MIN_LEN || entry.w.length > MAX_LEN) {
    problems.push(`${where}: ${entry.w.length} characters, must be ${MIN_LEN}-${MAX_LEN}`);
  }

  if (typeof entry.g !== 'string' || !entry.g.trim()) {
    problems.push(`${where}: gloss is missing`);
    return;
  }
  const gloss = entry.g.trim();
  const count = gloss.split(/\s+/).length;
  if (count < MIN_GLOSS_WORDS || count > MAX_GLOSS_WORDS) {
    problems.push(`${where}: gloss is ${count} words, must be ${MIN_GLOSS_WORDS}-${MAX_GLOSS_WORDS}`);
  }
  if (/[^\x20-\x7e]/.test(gloss)) problems.push(`${where}: gloss has non-ASCII characters`);
  if (new RegExp(`\\b${entry.w}\\b`, 'i').test(gloss)) {
    problems.push(`${where}: gloss repeats the word itself`);
  }
}
