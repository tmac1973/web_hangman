# Phase 02 — Word library & data pipeline

## Goal

A validated 4,000-word library across 20 categories, each word carrying a short
gloss, authored as JSON and compiled into lazily-importable ES modules. This is
the long pole; it starts early and runs in parallel with the phases around it.

## Depends on

- Phase 01 — for `package.json`, which this phase adds one script to. Nothing
  else; it touches only `data/`, `scripts/`, `src/data/` and `test/`, so it
  proceeds alongside Phase 01 in every other respect.

## Design decisions

- **Categories and targets are fixed** (name, slug, word count). The counts sum
  to exactly 4,000 and the validator requires an exact match:

  | # | Category | Slug | Words |
  |---|---|---|---|
  | 1 | Animals | `animals` | 280 |
  | 2 | Birds | `birds` | 170 |
  | 3 | Sea life | `sea-life` | 170 |
  | 4 | Insects & spiders | `insects` | 130 |
  | 5 | Plants & trees | `plants` | 210 |
  | 6 | Fruit & vegetables | `produce` | 230 |
  | 7 | Food & drink | `food-drink` | 250 |
  | 8 | Kitchen & cooking | `kitchen` | 170 |
  | 9 | Household & furniture | `household` | 210 |
  | 10 | Tools & materials | `tools` | 180 |
  | 11 | Clothing & accessories | `clothing` | 210 |
  | 12 | Body & health | `body` | 200 |
  | 13 | Nature & weather | `nature` | 210 |
  | 14 | Places & buildings | `places` | 210 |
  | 15 | Travel & transport | `travel` | 200 |
  | 16 | Music & instruments | `music` | 160 |
  | 17 | Sports & games | `sports` | 210 |
  | 18 | Jobs & people | `people` | 200 |
  | 19 | Feelings & character | `feelings` | 190 |
  | 20 | School & learning | `school` | 210 |

- **Words are a–z only, and a name normally written with a hyphen or a space is
  excluded rather than closed up.** Decided while authoring, after `^[a-z]+$` was
  found to be steering content. A quota-filling author will invent `antshrike` or
  `owlnightjar` rather than fail the count, so the rule as written rewards
  fabrication. The chosen answer is to ban such names outright: no hyphen support in
  `WORD_RE`, no closed-up house spellings. Four entries were deleted for it
  (`antshrike`, `shrikethrush`, `brushturkey`, `malleefowl`) and one I had added
  myself (`teakettle`, normally two words). The cost is real vocabulary in birds,
  plants, tools and food, and it makes those quotas harder to fill honestly — so
  when a category resists, the answer is a rarer genuine single-word name, never a
  rejoinder. `vet.mjs` cannot detect a fabricated closed compound, so this rule
  lives in the author's judgement and in review, not in the validator.
- **A word belongs to the category that is its primary sense, not the one that
  reaches it first.** `vet.mjs` forbids a word appearing twice, which is correct,
  but it cannot say which category should win, and while categories are authored in
  parallel the winner is decided by whoever writes the file first. Observed:
  `pharmacy` landed in **body** ("the shop where you buy medicine"), `island` in
  **kitchen** (a work surface), `crescent` in **nature** (a moon phase) while
  **places** also wanted it, and `cape`, `dock`, `spring`, `square`, `court`,
  `block`, `range` and `terminal` were all unavailable to `places` because an
  earlier category had claimed a different sense. The fix is not to relax the rule —
  one answer per word is what makes the hint honest — but to check the sense before
  claiming a word, and to let `places`-style broad categories go first.
- **The seed is one named, licensed file.** `data/seed/en_50k.txt`, the
  50,000 most frequent English words from `hermitdave/FrequencyWords` (derived
  from the Google Books n-gram corpus), **CC-BY-SA-4.0**. Of the top 5,000 ranks,
  4,720 survive the a–z, length and blocklist filters, so the whole 4,000-word
  library can be drawn from words that are common by construction — no need to
  dig into the rare tail. It is vendored so the
  pipeline runs offline and is reproducible, and `data/seed/ATTRIBUTION.md`
  records the source URL, licence, the commit fetched and the date. Frequency
  ranking gives us common words by construction; we do the categorising by hand.
- **Authored source is JSON, output is JS.** `data/words/<slug>.json` is the
  human-edited truth; `scripts/build-data.mjs` emits
  `src/data/categories/<slug>.js` plus a registry. The page never fetches JSON.
- **Lazy per-category import, no eager flatten.** The registry maps slug →
  dynamic `import()` and holds only metadata (slug, name, count) for the other
  nineteen, so booting the page parses one category module, not twenty.
- **Hard validation, not warnings.** Any violation exits non-zero.

## Tasks

1. Vendor the seed: `data/seed/en_50k.txt` (**space**-separated `word count`,
   ranked — verified against the file, not tab-separated as first assumed) and
   `data/seed/ATTRIBUTION.md` with the source URL, a link to the
   CC-BY-SA-4.0 licence, the commit SHA and the fetch date. Add a
   `## Data licence` section to `README.md` carrying that attribution, as the
   licence requires.
2. Write `data/categories.json`: for each of the 20 categories, `slug`, `name`
   and `target` (the counts above). No other fields.
3. Write `scripts/vet.mjs`, exporting a pure `vet(wordsByCategory, categories)`
   that returns an array of problem strings. Rules:
   - every word matches `^[a-z]+$` and is 3–12 characters;
   - every gloss is 4–9 words, ASCII, and does not contain the word itself;
   - no word appears twice in the whole pool, and none in two categories;
   - every category slug in `data/words/` exists in `categories.json` and
     vice versa;
   - each category's count equals its `target` exactly, and the total is 4,000.
4. Write `scripts/build-data.mjs`: read `data/categories.json` and
   `data/words/*.json`, run `vet`, and on success emit
   `src/data/categories/<slug>.js` —
   `export const category = { slug, name, words }` where `words` is an array of
   `{ w, g }` — and `src/data/index.js` exporting `CATEGORIES` (metadata array:
   `slug`, `name`, `count`, `offset`; no word arrays), `TOTAL_WORDS`,
   `MEDIAN_LENGTH` (the median word length across the library, which the Phase 11
   loading skeleton uses),
   `LOADED_COUNT` and `resetLoadCounter()` (instrumentation for the lazy-import
   check below), and `CATEGORY_LOADERS` (slug → `() => import('./categories/<slug>.js')`).
   Each emitted file starts with `// GENERATED by scripts/build-data.mjs — do not edit`.
   On failure print every problem and exit 1.
   A `--check` flag validates without writing and additionally fails if the
   committed `src/data/` output differs from what the current JSON would produce
   — this is what CI runs, so the published bytes are provably the validated
   bytes.
5. Write `scripts/seed-draft.mjs` (authoring-only, never imported by the page):
   read the frequency list, drop tokens failing `^[a-z]+$` and lengths outside
   3–12, drop everything in `scripts/blocklist.txt`, and write `data/_unsorted.json`
   — deliberately outside `data/words/` so `build-data.mjs` never reads it —
   candidates with empty `g` fields for manual categorising.
   `scripts/blocklist.txt` starts from a fixed rule rather than a judgement call:
   every rank-1–50,000 token that the seed list capitalises in ordinary prose
   (nationalities, languages, brand-like tokens), plus every single- and
   two-character token, plus a curated set of slurs and vulgarities. It is
   committed and grows as categories are filled — the only part of the pipeline
   that is expected to change after Phase 02 ships.
6. Fill `data/words/<slug>.json` category by category to the exact target,
   writing each gloss as you go. Work in descending target order so the largest
   categories are done first. The gloss is written by hand at the same moment the
   word is placed in a category — one short noun-phrase definition, checked
   against a dictionary for accuracy but never copied from one, so it stays inside
   the 4–9 word rule and the vetting script's self-reference check. There is no
   automated gloss source; this is the manual half of the pipeline and the reason
   the phase is scheduled long.
7. Add `test/data.test.mjs` (node:test): the emitted modules import cleanly;
   `TOTAL_WORDS === 4000`; each category's length equals its target; every word
   matches `^[a-z]+$` with a non-empty gloss; no duplicates across the pool; and
   `vet` rejects a fixture for each rule — a duplicate, a capital, a 2-letter
   word, a 13-letter word, a missing gloss, a self-referential gloss and a wrong
   count.
8. Add the `data` script to the `package.json` Phase 01 created: `data` →
   `node scripts/build-data.mjs`. `serve` and `test` already exist.

## Files

- `data/categories.json`, `data/words/*.json`, `data/seed/*` (new)
- `scripts/vet.mjs`, `scripts/build-data.mjs`, `scripts/seed-draft.mjs`,
  `scripts/blocklist.txt` (new)
- `src/data/index.js`, `src/data/categories/*.js` (generated)
- `test/data.test.mjs` (new)
- `package.json` (edit — add the `data` script)
- `README.md` (edit — data licence section)

## Verification / done when

- `npm run data` exits 0 and prints the per-category counts totalling 4,000.
- `npm test` passes, including all seven `vet` rejection fixtures.
- Drawing 2,000 words from the emitted modules with a seeded rng touches all 20
  categories and repeats no word more than twice. This needs the Phase 03 picker,
  so it is asserted in `test/picker.test.mjs` and re-checked here against the
  final data.
- `src/data/index.js` contains no `fetch`, so nothing is requested at play time.
  (The page is served over HTTP from here on: ES modules will not load from a
  `file://` origin.)
- Importing `src/data/index.js` and drawing one word loads exactly one category
  module, asserted with `LOADED_COUNT` — the only consumer of that export is
  `test/data.test.mjs`; nothing in `src/` imports it.
- `npm run data -- --check` passes on the committed tree, proving `src/data/`
  matches `data/`.

## Not in this phase

The picker that draws a word (Phase 03), anything that renders a word (Phases 05,
11), and the category hint UI (Phase 07).

## Implementation notes

Deviations from this plan found while building it, recorded here so the file
stays the authority.

- **The seed is space-separated, not tab-separated.** Verified against the file:
  every line is `word count` with a single space. `seed-draft.mjs` splits on
  `/\s+/` and fails loudly if a line does not yield exactly two fields, so a
  format change cannot pass silently.
- **`data/categories.json` is an object**, `{ "$comment", "categories": [...] }`,
  not a bare array, so the file can explain itself. Consumers read `.categories`.
- **The blocklist rule changed.** This plan said to drop capitalised-in-prose
  tokens, one- and two-character words, and a curated set of slurs. In practice
  that over-filters: it removes common verbs and adjectives that make good
  answers. What is actually excluded is **function words only** — articles,
  pronouns, prepositions, conjunctions, auxiliaries, demonstratives, numerals —
  because those name nothing and cannot belong to a category. Length filtering
  already removes one- and two-character tokens. The file rejects duplicate
  entries.
- **`LOADED_COUNT` is a live binding** (`export let`, incremented inside the
  memoised loader) rather than a counter object, and `resetLoadCounter()` also
  clears the import cache. Without clearing the cache a second test run would
  report zero loads and the laziness check would prove nothing.
- **`build-data.mjs` gained `--data-dir` and `--out-dir`** so the test suite can
  build a fixture library without touching the real one. Without them the
  generator had no coverage at all.
- **`test.skipIf` does not exist** in Node 22 or 26. Conditional skips use
  `t.skip()` inside the test body, which returns `undefined` — a guard written as
  `if (skip(t)) return` never fires.
- **The CI data guard keys on the library, not the script.** Checking for
  `scripts/build-data.mjs` would have turned the Word data job red the moment
  this phase landed, because the tooling arrives long before the 4,000 entries.
  It now counts `data/words/*.json` against the number of categories.
- **The import-resolution test needed two exemptions** — imports resolving into
  `src/data/` before the library exists, and specifiers containing `${ }`, which
  are emitted code rather than static references. Both are path- and shape-based,
  and the first retires itself once `src/data/index.js` exists.
- **The library is not yet authored**, so three tests skip. Phase 02 is complete
  when they run and pass.
