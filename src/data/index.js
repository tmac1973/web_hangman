// Placeholder registry — not produced by build-data.mjs.
//
// data/words/ is authored by hand across Phase 02, and until it is complete
// `npm run data` cannot emit the real registry. Committing this empty one keeps
// the page loadable with no failed request at every point in the project's life.
// The first successful `npm run data` overwrites it. Until then the page warns
// that there is no library, and main.js leaves `window.__hangman` null.

export let LOADED_COUNT = 0;

const cache = new Map();

async function load(slug, importer) {
  if (!cache.has(slug)) {
    LOADED_COUNT += 1;
    cache.set(slug, importer());
  }
  return cache.get(slug);
}

export function resetLoadCounter() {
  LOADED_COUNT = 0;
  cache.clear();
}

export const TOTAL_WORDS = 0;
export const MEDIAN_LENGTH = 5;

export const CATEGORIES = [];

export const CATEGORY_LOADERS = {};
