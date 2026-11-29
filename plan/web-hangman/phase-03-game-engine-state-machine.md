# Phase 03 — Game engine: state machine, picker, strikes

## Goal

The whole game as pure logic with no DOM at all: a state machine that answers
"what happens when the player guesses a letter", a random word picker, and the
strike model. Every later phase renders this.

## Depends on

- Phase 01 — `src/main.js` exists as the module entry point to wire into.
- Phase 02 — `src/data/index.js` provides `CATEGORIES`, `TOTAL_WORDS` and
  `CATEGORY_LOADERS`.

## The public API

Later phases and the tests all use these exact names. Nothing else is exported
from `src/game/`.

```js
// src/game/strikes.js
export const STRIKE_PARTS = ['head', 'torso', 'arm-left', 'arm-right',
                             'leg-left', 'leg-right'];
export const MAX_STRIKES = 6;

// src/game/picker.js
export async function drawWord(index, rng) {}   // -> { word, gloss, slug, name }

// src/game/machine.js
export function normalizeKey(raw) {}             // -> 'a'..'z' or null
export function createGame({ index, rng, drawWord }) {}
```

`createGame` returns `{ start, guess, current }`, where
`current()` gives the **only** display model renderers may read:

```js
{
  word, gloss, slug, name,           // the answer
  status,                            // 'playing' | 'won' | 'lost'
  masked,                            // [{ letter, shown }] one per character
  guessed,                           // Set<string>
  strikesMade, strikesLeft,
  partsVisible,                      // 0..6, index into STRIKE_PARTS
}
```

and `guess(letter)` returns

```js
{ outcome,              // 'hit' | 'miss' | 'repeat' | 'ignored'
  letter, positions,    // 1-based indexes the letter fills, [] on a miss
  current }             // the same display model, after the change
```

## Design decisions

- **`src/game/` imports nothing but the data layer.** No `document`, no `window`,
  no timers. It runs under `node --test` with no DOM present.
- **Explicit statuses.** `playing`, `won`, `lost`. `status` is the single name
  for round state everywhere in the project; `data-phase` on `<body>` is derived
  from it by Phase 05 and Phase 11. Guessing in a finished round returns
  `outcome: 'ignored'` and changes nothing.
- **Guesses are events, results are data.** Renderers subscribe to the result
  object; they never read and rewrite game state.
- **Repeat letters are free and silent** — `repeat`, no strike, no sound, no
  announcement.
- **6 strikes, one part each**, in the `STRIKE_PARTS` order above: head, torso,
  arm-left, arm-right, leg-left, leg-right. The same strings are the svg group
  ids in Phase 04 (`#part-arm-left`), so the two files cannot drift.
- **The picker is weighted by category size.** `drawWord` picks an integer in
  `[0, TOTAL_WORDS)` and uses the cumulative `offset` fields from
  `CATEGORIES` to choose a category, then a uniform index inside it. This makes
  every word in the library equally likely, which a naive pick-per-category
  would not.
- **One rng, injected.** `createGame({ rng })` defaults to
  `Math.random`; tests pass a seeded function for determinism.
- **The draw is async and cached.** `start()` awaits `CATEGORY_LOADERS`, so only
  the drawn word's category module is parsed. `main.js` calls `start()`
  immediately on load, in parallel with the first paint.

## Tasks

1. Implement `src/game/strikes.js` exactly as the API block specifies.
   `STRIKE_PARTS` is the canonical strike order and the single source of the six
   part names; Phase 04 uses these strings as its svg group ids.
2. Implement `src/game/picker.js`: `drawWord(index, rng)` resolves the chosen
   category through `CATEGORY_LOADERS[slug]()` (memoised in a `Map` so a category
   is imported once), picks `words[Math.floor(rng() * words.length)]`, and returns
   `{ word: w, gloss: g, slug, name }`.
3. Implement `src/game/machine.js`:
   a. `normalizeKey(raw)` accepts a single a–z character or its uppercase form and
      returns the lowercase letter, otherwise `null`.
   b. `createGame({ index, rng = Math.random, drawWord })` returns
      `{ start, guess, current }`. `start()` awaits `drawWord` and resets
      `strikesMade`, `guessed` and `status`.
   c. `guess(raw)` runs `normalizeKey` first and throws a `TypeError` if it
      returns `null`; short-circuits to `repeat` or `ignored`; otherwise records
      the letter, increments `strikesMade` on a miss, and derives `status` as
      `lost` when `strikesMade === MAX_STRIKES` or `won` when every distinct
      letter of `word` is in `guessed`.
   d. `current()` builds `masked` from `word` and `guessed`, and
      `partsVisible = strikesMade`.
4. Edit `src/main.js` to import the three modules, create a game, call `start()`
   without awaiting, and expose `window.__hangman = game` so the browser console
   can drive guesses while no UI exists yet. Leave the `data-phase` attribute at
   the `loading` value Phase 01 set; Phase 05 is what updates it.
5. Write `test/machine.test.mjs` with a fixture index and a seeded rng, covering:
   a fresh round is `playing` with `strikesLeft: 6` and `partsVisible: 0`; a hit
   reports every 1-based position; a miss costs one strike and advances
   `partsVisible`; a repeat reports `repeat` and changes nothing; six misses give
   `lost` with `partsVisible: 6`; completing the word gives `won` and adds no
   part; guessing after the end gives `ignored`; `normalizeKey` and the
   `TypeError` path; and `current().word` is present from the first `current()`
   call after `start()` resolves.
6. Write `test/picker.test.mjs`: a seeded rng reproduces the same 20 draws;
   2,000 draws touch all 20 categories; each draw's `slug` matches its `offset`
   band; and each category module is imported at most once across the run.

## Files

- `src/game/strikes.js`, `src/game/picker.js`, `src/game/machine.js` (new)
- `src/main.js` (edit)
- `test/machine.test.mjs`, `test/picker.test.mjs` (new)

## Verification / done when

- `npm test` passes both suites in Node with no DOM present.
- `grep -n "document\|window" src/game/*.js` returns nothing — the game layer is
  DOM-free. (`src/main.js` is the only file that touches `window`.)
- A seeded rng reproduces an identical 20-word sequence across two runs.
- From the browser console, `__hangman.guess('z')` returns a result object whose
  `current.masked` reflects the letter.

## Not in this phase

Any DOM rendering, the keyboard, sound, stats, and the mode toggle. The machine
exposes `name` (the category name) and decides nothing about showing it.

## Implementation notes

- **`current()` must never reveal by status.** The first draft set
  `shown = guessed.has(letter) || status !== 'playing'`, which is wrong: Phase 05
  reveals the answer by *styling* the tiles that are still hidden, so a model that
  pre-reveals them leaves the renderer nothing to reveal. `shown` tracks guesses
  only. `test/machine.test.mjs` asserts this directly.
- **`guessed` is returned as a copy.** A renderer that mutated the set would
  change the game without costing a strike. Asserted.
- **Guessing before the first draw resolves returns `ignored`, not an error.**
  `main.js` calls `start()` without awaiting, so a fast keystroke can reach
  `guess()` while there is no word. This is the same outcome a finished round
  gives, which keeps renderers to one branch.
- **The picker guards the rng, not the product.** Checking `pick` after
  `Math.floor(roll * TOTAL_WORDS)` cannot distinguish a bad rng from a valid one,
  and reporting it meant calling `rng()` a second time, which advances the
  sequence. The check is now on `roll` being in `[0, 1)`.
- **`drawWord` reports a count/offset disagreement.** If `CATEGORIES` claims more
  words than the module holds, the old code would have returned `undefined` and
  thrown a confusing error one layer up.
- **`src/main.js` imports the data layer dynamically.** The plan assumed
  `src/data/index.js` exists. It does not until the library is authored, and a
  static import would have made the whole page fail to load — and made every
  `test/hygiene.test.mjs` import check fail — for the rest of Phase 02.
- **`src/data/index.js` is committed as an empty stub** (`TOTAL_WORDS = 0`,
  no categories). Without it the page logs a 404 network error on every load, and
  "no console errors" is a Phase 12 success criterion. The stub carries a
  different header from generated files so it is not mistaken for one, and the
  first successful `npm run data` overwrites it.
- **`window.__hangmanInfo`** exposes `MAX_STRIKES` and `STRIKE_PARTS` to the
  console alongside the game, because until Phase 04 draws anything the console is
  the only way to see the strike order.
