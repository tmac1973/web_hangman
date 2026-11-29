# Phase 08 — Accessibility layer: announcements, semantics, contrast

## Goal

Make the game fully playable and legible without sight or a pointer: every state
change announced, a correct semantic tree, and contrast that holds in both colour
schemes and in forced-colors mode.

## Depends on

- Phase 01 — `#live` and `#skip-keyboard` exist; the focus-ring token is set.
- Phase 05 — the word state and reveal are what gets announced.
- Phase 06 — the keyboard is the interaction being announced about.
- Phase 07 — `hintCategory()` is the single source of whether the category may be
  named yet, so this phase never re-implements the mode rule.

## Design decisions

- **One polite live region, one sentence per event.** `src/render/announce.js`
  composes a single sentence and replaces `#live`'s text. Nothing appends, so a
  screen reader is never asked to read a transcript.
- **"Letters" always means characters of the answer**, never distinct letters, in
  every sentence below. `"Six letters"` is `word.length`; `"Five letters remain"`
  is the count of `masked` entries with `shown === false`. Both are computed from
  `current()`, so the wording cannot drift from the board.
- **The announcement is the source of truth for the word's state**, which is why
  the tiles are `aria-hidden` (Phase 05). Sentence shapes, all built by the pure
  `sentenceFor(event, mode)`:
  - *start, normal*: `"New word. Category: Birds. Six letters, six guesses."`
  - *start, hard*: `"New word. Category hidden. Six letters, six guesses."`
  - *hit*: `"T is in the word, positions 3 and 8. Five letters remain."`
  - *miss*: `"T is not in the word. Four guesses left."`
  - *won*: `"Correct. The word was heron — a long-legged wading bird."`
  - *lost*: `"Out of guesses. The word was heron — a long-legged wading bird."`
  - *repeat*, *ignored*: `null` — nothing is spoken.
- **`sentenceFor` is pure and DOM-free**, so the wording is asserted in Node
  without a browser. The DOM half is a separate `announce(sentence)`.
- **Re-announcing identical text** is handled by clearing `#live` then writing on
  the next microtask, so two consecutive misses of different letters that produce
  the same tail are still read.
- **Semantics are audited, not added blindly.** Landmarks, one accessible name per
  control, and the strike count mirrored in `#pips`'s `aria-label` (the element
  itself is built in Phase 10; this phase specifies its semantics and adds them
  when it lands).
- **Contrast is a token property.** Both schemes are checked to 4.5:1 for text
  and 3:1 for strokes and the focus ring; failures are fixed in the `:root` and
  dark blocks, never per component.

## Tasks

1. Implement `src/render/announce.js`: pure `sentenceFor(event, mode)` returning
   the strings above or `null`, using `hintCategory(mode, event.current)` from
   Phase 07 for the category clause, and `announce(sentence)` writing to `#live`.
2. Register a hub handler in `main.js` that calls `announce(sentenceFor(...))`,
   last in the handler order so the DOM is already updated when it is read.
3. Add landmarks to `index.html`: `<header>`, `<main>`, `<footer>`,
   `aria-labelledby` on the two stage panels, and wire `#skip-keyboard` to jump
   focus to the first key.
4. Audit every interactive element's accessible name and state: the mode toggle
   (`aria-pressed`), each key (`aria-label` plus `aria-disabled` when the round
   ends), and Play again. The mute button's name and `aria-pressed` are audited in
   Phase 09, which is what creates it.
5. Run the contrast audit for both schemes against the Phase 01 palette table;
   adjust tokens until text, strokes, focus ring and dimmed `miss` keys all pass,
   and update the table's ratios if they change.
6. Add a `@media (forced-colors: active)` block that drops decorative strokes and
   expresses the key states through system colours and the `--rule` border.
7. Add `test/announce.test.mjs`: a hit lists positions; a miss lists guesses left;
   `repeat` and `ignored` return `null`; the win and lose sentences contain both
   the word and the gloss; and in hard mode no sentence before the reveal contains
   the category name.
8. Append an "Accessibility" section to `docs/manual-checklist.md`: play a round
   with the mouse unplugged, play one with a screen reader (NVDA or VoiceOver) and
   the monitor off, check reduced motion, 200% and 400% zoom, and
   `forced-colors: active`.

## Files

- `src/render/announce.js` (new)
- `test/announce.test.mjs` (new)
- `index.html` (edit — landmarks, skip link wiring, accessible names)
- `styles.css` (edit — contrast tokens, forced-colors block)
- `src/main.js` (edit)
- `docs/manual-checklist.md` (edit)

## Verification / done when

- A complete round is playable with Tab, Enter and the physical keyboard only,
  with no pointer.
- With a screen reader on, the player can state the word's length, the category
  (normal mode), which letters they have tried and how many guesses remain, from
  the announcements alone.
- Repeating a letter produces no announcement. (That it also produces no sound is
  checked in Phase 09, which adds the audio path.)
- Every text and non-text element passes WCAG 2.2 AA contrast in both schemes,
  recorded against the palette table.
- At 400% zoom and 360px width nothing overlaps and the keyboard stays usable.
- The announce tests pass in Node, including the hard-mode leak check.

## Not in this phase

Visual motion tuning (Phase 11), and the header pips and stats strip markup
(Phase 10), whose accessible names are specified here and implemented there.

## Implementation notes

- **The contrast audit found a regression I had introduced in Phase 06.** See that
  phase's corrected `--on-accent` note. `var(--panel)` was right; my "fix" was
  2.96:1 in light mode. The palette table in Phase 01 had the correct hex all
  along and I computed against a guess instead of reading it.
- **`test/contrast.test.mjs` computes WCAG 2.2 ratios from the tokens** — no
  dependencies, ~20 lines of luminance maths — so the palette cannot drift out of
  compliance silently, and a claimed ratio can be checked rather than trusted.
- **Fractional `opacity` on text is a contrast bug, and I made one.** Phase 07's
  `.hint[data-state="none"] { opacity: 0.55 }` composites `--ink-soft` with the
  background: **2.93:1 light, 3.24:1 dark**, though the same colour at full
  strength passes at 4.99:1. De-emphasis now comes from the border alone, and a
  test fails on any fractional opacity outside a transition.
- **Two plural bugs, both found only by running the game.** "1 guesses left", and
  a suffix rule that turned "letter" into "letteres". `plural(n, one, many)` takes
  both forms rather than deriving one, and the hit sentence agrees its verb too
  ("1 letter remains"). A pure function under test never surfaced either; the live
  round did.
- **A guess after the round ended re-announced the result.** The status check came
  before the outcome check, so every keypress after a loss read "Out of guesses"
  again. `repeat`/`ignored` are now filtered first.
- **`strikesLeft` is never 0 in the miss sentence** — a sixth miss sets
  `status = 'lost'`, which the branch above returns for. A test asserts the
  sentence only ever carries one to five.
- **The skip link was dead at the end of a round.** `href="#keyboard"` only moves
  the sequential focus navigation starting point on a div, so focus was set to the
  first key — which is `disabled` once a round ends, and a disabled element cannot
  take focus. `#keyboard` is now programmatically focusable (`tabindex="-1"`, out
  of the tab order) and is the fallback target.
- **`announce` defers by a task, not a microtask**, because readers coalesce
  changes within one rendering update and would drop the write.
- **Sentence counts are digits, not words.** The plan's prose showed "Six letters";
  a word list would need a name for every length up to the library's longest word.
- **Landmarks already existed** from Phase 01, so the tree was audited rather than
  extended. The only semantic changes were the skip-link wiring and the tabindex.
- **Stale HTTP cache bit twice more** — `index.html` and generated data both served
  old bytes on a reused port while `curl` showed the new file. When a browser check
  contradicts the file, change the port before believing either.
