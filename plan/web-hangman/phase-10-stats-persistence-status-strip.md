# Phase 10 — Stats, persistence & the status strip

## Goal

Local-only memory of how the player is doing — wins, losses, streak, the last
five words — plus the header strike pips, all stored in one `localStorage`
document and all degrading to a clean slate when storage is unavailable.

## Depends on

- Phase 01 — `#statusbar`, `#pips` and `#chip-popover` exist.
- Phase 03 — round outcomes come from the machine's terminal results.
- Phase 05 — the hub, which is where a round end is observed.
- Phase 07 — `src/state/persist.js`, which this phase keeps as its storage layer.
- Phase 09 — the `hangman.sound` key this phase migrates into the shared
  document.

Phase 08 specifies the accessible names for the pips and chips built here, but
this phase does not depend on it: those names are applied here as part of building
the elements.

## Design decisions

- **One document, one key.** `src/state/store.js` owns `hangman.v1` as a single
  JSON object:
  `{ games, wins, losses, streak, bestStreak, mode, sound, recent }` where
  `recent` is an array of at most five
  `{ w, g, category, outcome }` entries, newest first. `mode` and `sound`
  move inside it.
- **A one-time migration, then the old keys are gone.** On first read, if
  `hangman.v1` is absent but `hangman.mode` or `hangman.sound` exist, their
  values are carried in and both old keys are removed. `persist.js` grows a
  `removeKey(key)` for this. `mode.js` and `sound.js` then read and write through
  `store.js` while keeping their existing public APIs, so the Phase 07 and Phase
  09 tests still pass with their storage stubs pointed at the new key.
- **Write on round end only.** No writes per guess; the document stays under 2KB
  and a write is one synchronous `setItem`.
- **The strip is quiet by design.** A footer row of
  `12 played · 9 won · 75% · streak 3 · best 7` plus five word chips, in
  `--ink-soft` at label size so it never competes with the board.
- **Chips are focusable buttons** that open a shared tooltip-style popover showing
  `word · category` and the gloss, so the recent list doubles as vocabulary review
  without a second screen. The gloss and category are stored per entry, so no data
  lookup is needed to render history.
- **Corrupt or absent data is reset, never fatal.** A parse failure or a shape
  mismatch discards the document and starts fresh.

## Tasks

1. Implement `src/state/store.js`: `read()`, `write(patch)`, `recordRound(event)`,
   `resetStats()`, with schema validation on read, the migration above, and the
   `persist.js` wrapper. `resetStats()` is the only reset entry point and the only
   one the UI calls; it zeroes the counters and `recent` and leaves `mode` and
   `sound` alone. Streak: a win increments, a loss resets to 0, `bestStreak` holds
   the maximum.
2. Refactor `src/state/mode.js` and `src/audio/sound.js` to go through
   `store.js` without changing their exported APIs.
3. Add `removeKey` to `src/state/persist.js` and call it from the migration.
4. Call `store.recordRound` from a hub handler in `main.js` when
   `event.current.status !== 'playing'`, and register a stats renderer for the
   start of a round so the strip is correct on first paint.
5. Implement `src/render/stats.js`: paint the footer numbers into `#statusbar`
   and build the five chips. The store field `games` is labelled `played`,
   `wins` → `won`, `streak` → `streak`, `bestStreak` → `best`; the win rate is
   `wins / games`, formatted as one decimal with a trailing `.0` dropped (`75%`,
   `66.7%`), and shown as `—` when `games` is 0.
6. Implement the popover using the `#chip-popover` element from the DOM
   contract, positioned from the chip's bounding rect, opened on hover and focus,
   closed on Escape and blur, `role="tooltip"`, referenced by `aria-describedby`
   from the chip.
7. Build `#pips`: six `<span>` dots inside `#pips`, filled from the same result
   the gallows reads, with `aria-label` `"n guesses left"` and `aria-live="off"`
   so they do not compete with the live region.
8. Add a "Reset stats" button to the footer that requires a second click within
   4 seconds to confirm, labelled to say so, calling `store.resetStats()`.
9. Add `test/store.test.mjs`: streak increments and resets; `bestStreak` holds;
   corrupt JSON resets; the migration carries an old `hangman.mode` value in and
   deletes both old keys; a throwing `localStorage` leaves the game playable;
   `recent` caps at five and drops the oldest; `resetStats()` preserves `mode`.
10. Append a "Stats" section to `docs/manual-checklist.md`: persistence across
    reload, the popover on hover and on keyboard focus, the reset confirmation,
    and the pips' announcement behaviour.

## Files

- `src/state/store.js`, `src/render/stats.js` (new)
- `test/store.test.mjs` (new)
- `src/state/persist.js` (edit — `removeKey`)
- `src/state/mode.js`, `src/audio/sound.js` (edit — route through `store.js`)
- `index.html` (edit — `#chip-popover`, pips and chip markup)
- `styles.css`, `src/main.js`, `docs/manual-checklist.md` (edit)

## Verification / done when

- Ten mixed rounds produce correct `games`, `wins`, `losses`, `streak` and
  `bestStreak` after each reload.
- The strip shows exactly the last five words with the right outcome marker, and
  each chip's popover shows its gloss.
- The popover never renders off-screen at 360px, and Escape dismisses it.
- An existing `hangman.mode` value survives the upgrade to `hangman.v1` and the
  old key is gone afterwards.
- Deleting `hangman.v1`, or filling it with `"{{"`, leaves a working game with
  zeroed stats and no console error.
- With storage blocked entirely, everything works and the strip shows the current
  session's numbers.
- `npm test` passes, including the migration and reset tests.

## Not in this phase

Leaderboards and cross-device sync — both non-goals.

## Implementation notes

- **The plan's compact `w`/`g` field names caused a real bug.** `valid()` checked
  `isCount(e.g)` — but `g` is the **gloss string**, so every document containing a
  real gloss failed validation and silently reset to zeros. `recordRound` appeared
  to work and the next `read()` returned defaults. The entries are now `word` and
  `gloss`: with the list capped at five, the saving was a few bytes and the
  ambiguity was not worth it. A test now feeds a document with each field the wrong
  type and asserts a reset.
- **Filling `#pips` introduced a horizontal overflow the empty element could not.**
  The masthead holds the title, two controls and six pips: 458px against a 328px
  content box at 360px, so `scrollWidth` was 474. `.masthead` now wraps below 900px.
  Phase 01's no-overflow rule had never been tested against a populated pips row.
- **`.btn` needed `white-space: nowrap`.** Wrapping made "Hard mode" two lines and
  the masthead 130px tall on a phone.
- **`#pips` is `aria-hidden`, not `aria-label`ed.** The plan asked for
  `aria-label="n guesses left"`, but the live region already says exactly that in
  every miss sentence — a second announcement would compete with it, and
  `aria-hidden` plus a label is self-contradictory. The label is still written, for
  a reader that exposes the element regardless.
- **Recent chips are focusable buttons with a delegated-free listener set.**
  `pointerenter`/`pointerleave` do not bubble, so delegation needs a capture-phase
  trick that also fires for the container; listeners per chip are simpler and die
  with the rebuild.
- **The popover is clamped, not merely positioned.** A chip near the right edge at
  360px pushed it off-screen; `left` is clamped inside the viewport and it falls
  below the chip when there is no room above.
- **Space text nodes between the stats.** `textContent` was `played1won0rate0%`,
  which a reader may run together; whitespace-only children are not rendered as flex
  items, so the layout is identical. Verified: one row, no overflow.
- **The reset button owns the two-click gesture; `main.js` owns the store write.**
  An earlier draft had it repaint itself *and* a delegated listener call `onReset` —
  two paths for one action. A timer reverts the armed state after 4s so a player who
  walks away does not leave it armed.
- **`read()` deep-copies `recent`**, so a renderer mutating what it painted cannot
  corrupt the store; a test asserts it.
- **The migration runs only when the document is absent**, so a half-finished
  migration can never resurrect an old preference, and the legacy keys are deleted
  on the way in.
- **`test/helpers/dom-stub.mjs` grew text nodes.** Once the renderers passed strings
  to `append`, the stub's tree walk hit objects with no `className`.

## Deviations from the plan

Recent entries are `word`/`gloss`, not `w`/`g`. `#pips` is `aria-hidden` rather than
labelled. The masthead wraps below 900px, which the plan did not anticipate.
