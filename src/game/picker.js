// Chooses the word for a round. Depends on nothing but the index it is handed,
// which keeps the game layer testable without the generated data modules.

// The shape an index must provide. The real one is src/data/index.js; tests pass
// a fixture with the same three exports.
//
//   CATEGORIES       [{ slug, name, count, offset }]  offsets cumulative
//   TOTAL_WORDS      number
//   CATEGORY_LOADERS { [slug]: () => Promise<{ category }> }

const cache = new Map();

/**
 * Pick one word from the whole library, every word equally likely.
 *
 * A pick-per-category would make a word in a 130-word category roughly twice as
 * likely as one in a 280-word category, so the draw is weighted by category size:
 * one integer over the whole library, resolved to a category by cumulative
 * offset, then to a word inside it.
 *
 * @param {{CATEGORIES: Array<{slug:string,name:string,count:number,offset:number}>,
 *          TOTAL_WORDS: number,
 *          CATEGORY_LOADERS: Record<string, () => Promise<{category: {words: Array<{w:string,g:string}>}>>}}} index
 * @param {() => number} rng
 * @returns {Promise<{word: string, gloss: string, slug: string, name: string}>}
 */
export async function drawWord(index, rng) {
  const { CATEGORIES, TOTAL_WORDS } = index;

  if (!CATEGORIES?.length || !(TOTAL_WORDS > 0)) {
    throw new Error('drawWord: the index has no words');
  }

  const roll = rng();
  // Guarded on the roll, not the product: an rng outside [0, 1) is the mistake a
  // caller can actually make, and reporting it here is clearer than a wrong index.
  if (!(roll >= 0) || roll >= 1) {
    throw new RangeError(`drawWord: rng returned ${roll}, expected 0 <= x < 1`);
  }

  const pick = Math.floor(roll * TOTAL_WORDS);

  const entry = categoryForOffset(CATEGORIES, pick);
  const words = await wordsFor(index, entry.slug);
  const word = words[pick - entry.offset];

  if (!word) {
    throw new Error(
      `drawWord: category ${entry.slug} has ${words.length} words but offset ${pick} asked for index ${pick - entry.offset}`
    );
  }

  return { word: word.w, gloss: word.g, slug: entry.slug, name: entry.name };
}

function categoryForOffset(categories, pick) {
  for (const entry of categories) {
    if (pick >= entry.offset && pick < entry.offset + entry.count) return entry;
  }
  throw new Error(`drawWord: offset ${pick} falls outside every category band`);
}

async function wordsFor(index, slug) {
  if (!cache.has(slug)) {
    const loader = index.CATEGORY_LOADERS?.[slug];
    if (!loader) throw new Error(`drawWord: no loader for category ${slug}`);
    cache.set(
      slug,
      loader().then(({ category }) => category.words)
    );
  }
  return cache.get(slug);
}

/** Test hook: forget which categories have been imported. */
export function resetWordCache() {
  cache.clear();
}
