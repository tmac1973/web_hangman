# Phase 07 — Normal / hard modes and the category hint

## Goal

The mode toggle, the category hint that is the only difference between the modes,
and the rule that a hard-mode category appears only at the reveal.

## Depends on

- Phase 01 — `#header-controls` and `#category-hint` exist.
- Phase 03 — the machine exposes `name` and decides nothing about showing it.
- Phase 05 — the reveal line is where a hard-mode category first appears, and the
  hub is where this phase's renderer registers.

## Design decisions

- **Mode lives in `src/state/mode.js`, not in the machine.** The machine is
  mode-agnostic; renderers read the mode beside it. This keeps the game logic
  single-pathed and the Phase 03 tests valid for both modes.
- **Two subscription mechanisms, deliberately.** `src/subscribe.js` (Phase 05)
  carries *game events* and is the only wiring for the board. `mode.js` has its
  own tiny `subscribe(fn)` for *settings changes*, which are not game events and
  must not appear on the event stream. `main.js` is the only place the two meet.
- **The hint is one element with two states.** `#category-hint` reads
  `"Category · Birds"` in normal mode and `"Category hidden"` in hard mode, so
  the player always knows which mode they are in rather than inferring it from an
  absence.
- **Hard mode never leaks the category during play.** The reveal line is the only
  place it appears until the round ends, and the announcement built in Phase 08
  reads this same renderer's decision rather than having its own rule:
  `src/render/hint.js` exports `hintCategory(mode, current)`, which returns the
  name in normal mode or at reveal time and `null` otherwise, and Phase 08 calls
  it with the same two arguments.
- **Mode is a toggle button, not a select** — two values, rarely switched, and
  `aria-pressed` expresses it exactly.
- **Changing mode mid-round starts a new word.** A round's hint state is fixed
  when the word is drawn, so silently revealing or hiding the category halfway
  through would be misleading. The toggle calls `game.start()` after switching,
  and its tooltip says so.
- **Persistence goes through `src/state/persist.js`**, a two-function storage
  wrapper (`readKey`, `writeKey`) that swallows any access error. Phase 10 builds
  the full stats document on top of this same module.

## Tasks

1. Implement `src/state/persist.js`: `readKey(key)` and `writeKey(key, value)`,
   each wrapped in `try/catch`, returning `null` on failure.
2. Implement `src/state/mode.js`: `getMode()`, `setMode(m)`, `toggleMode()`,
   `subscribe(fn)`, persisted at `hangman.mode` through `persist.js`, default
   `'normal'`, validated against `['normal', 'hard']` on read.
3. Add the toggle button to `#header-controls`: label "Hard mode",
   `aria-pressed`, `title` "Starts a new word".
4. Implement `src/render/hint.js`: `paintHint(mode, current)` writing the two
   states into `#category-hint`, `hintCategory(mode, current)` returning the name
   or `null`, and setting `document.body.dataset.mode`.
5. Register a hub handler in `main.js` calling `paintHint` on both guess and
   start events, and subscribe the same call to mode changes. On
   `toggleMode()`, switch then start a new round through the Play again path.
6. In `styles.css`, add the hint chip: solid `--rule` border in normal mode,
   dashed border and `--ink-soft` text in hard mode, keyed off
   `body[data-mode="hard"]`; and the toggle button's pressed state.
7. Append a "Modes" section to `docs/manual-checklist.md`: toggle mid-round,
   reload to confirm persistence, confirm the category appears at reveal in hard
   mode and nowhere earlier, and check the toggle's tab order and focus ring.

## Files

- `src/state/persist.js`, `src/state/mode.js`, `src/render/hint.js` (new)
- `index.html` (edit — toggle button inside `#header-controls`)
- `styles.css` (edit — hint chip, toggle states)
- `src/main.js` (edit)
- `docs/manual-checklist.md` (edit)

## Verification / done when

- Normal mode shows the category from the first paint of a round; hard mode shows
  the hidden state and reveals it only at the end, in the reveal line.
- Toggling mid-round starts a fresh word with no stale letters, parts or key
  states on screen.
- Reloading restores the chosen mode before the first guess is possible.
- With `localStorage` blocked, the page loads and plays in normal mode with no
  console error.
- The mode difference is perceivable three ways: the chip's text, its border
  style, and (once Phase 08 adds announcements) the announcement.

## Not in this phase

Difficulty tiers — an explicit non-goal. Hard mode changes the hint only.
