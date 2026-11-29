# Phase 06 — Onscreen keyboard + physical key mirroring

## Goal

A QWERTY onscreen keyboard that is the game's primary control: 26 real buttons
with hit/miss states, fully mirrored by physical typing, with focus and hit
targets that satisfy the accessibility criteria.

## Depends on

- Phase 01 — the `#keyboard` region exists and `--key-size`, `--key-gap`,
  `--key-min` and the key-state colour table are set.
- Phase 03 — `guess()` is the only way a letter enters the game, from either
  input path; its `outcome` values drive the key state.
- Phase 05 — `src/subscribe.js` exists, so this renderer joins the hub rather
  than listening on its own.

## Design decisions

- **26 native `<button type="button">` elements** in three rows laid out with CSS
  grid offsets so they read as QWERTY. Native buttons give focus, Enter/Space
  activation and a correct a11y tree for free.
- **One input path.** A click and a physical `keydown` both call the same
  `submitGuess(letter)` in `main.js`. The physical path never mutates UI state;
  it goes through the same function the button handler uses, so the two cannot
  drift.
- **Key state is an attribute**: `data-state="idle | hit | miss"`. A `hit` key
  keeps an `--accent` tint; a `miss` key takes the `--ink-soft` text on a
  `--rule`-tinted background with a diagonal strike-through mark, exactly as the
  Phase 01 key-state table specifies. Opacity is never reduced, because the
  letter on a missed key is meaningful text and must still pass 4.5:1. `data-pressed`
  is a separate, transient attribute for the 120ms press flash.
- **`keydown` is filtered hard.** Only single a–z characters, no modifiers, never
  when `event.repeat` is set, and never while `event.target` is a button or
  input that needs the key. Enter and Space are left to the focused button's
  native activation so a key is never double-triggered.
- **`--key-min` (44px) is a floor at every viewport**; the grid gap shrinks before
  the keys do.

## Tasks

1. Implement `src/render/keyboard.js`:
   a. `buildKeyboard()` creating the 26 buttons from a `ROWS` constant
      (`['qwertyuiop', 'asdfghjkl', 'zxcvbnm']`) into `#keyboard`, each with
      `data-letter`, `aria-label="letter A"` and a click handler calling
      `submitGuess(letter)`.
   b. `paintKey(letter, outcome)` mapping `hit`/`miss` to the matching
      `data-state`.
   c. `flashKey(letter)` adding `data-pressed` and removing it after
      `var(--t-fast)` via a stored timeout.
   d. `setDisabled(bool)` toggling `disabled` and `aria-disabled` on all keys.
   e. `resetAll()` returning every key to `idle` and clearing `data-pressed`.
   f. `attachPhysicalKeyboard(submitGuess)` registering the filtered `keydown`
      listener on `window`, calling `submitGuess` then `flashKey`.
   `paintKey(letter, outcome)` returns early for `repeat` and `ignored`, so a
   repeated letter leaves its key exactly as it was and a `hit` key can never be
   overwritten with `miss`.
2. Register a hub handler in `main.js` that, for `kind: 'guess'`, calls
   `keyboard.paintKey(letter, outcome)` and
   `keyboard.setDisabled(current.status !== 'playing')`; for `kind: 'start'`,
   calls `resetAll()` and `setDisabled(false)`.
3. Route `submitGuess(letter)` through `game.guess` → `emit`, and make it the
   function both the buttons and the physical listener use.
4. Add the keyboard section to `styles.css`: three grid rows with the QWERTY
   offsets, the three `data-state` appearances from the Phase 01 key-state table,
   the press transform (`translateY(2px)` plus a shadow change), the
   `:focus-visible` ring, and a `@media (max-width: 899px)` rule that reduces
   `--key-gap` to `--s-1` before reducing `--key-size`.
5. Append a "Keyboard" section to `docs/manual-checklist.md`: tab through all 26
   keys, activate with Enter and Space, type with the board unfocused, hold a key
   down, press Shift/Ctrl/Alt/Escape alone, and check hit targets on a touch
   device.

## Files

- `src/render/keyboard.js` (new)
- `styles.css` (edit — keyboard section)
- `src/main.js` (edit — `submitGuess`, hub handler)
- `docs/manual-checklist.md` (edit)

## Verification / done when

- Clicking a key and typing the same letter produce identical state, identical
  visuals and exactly one call to `guess()`.
- Tab reaches the 26 keys in reading order and then Play again, with a visible
  focus ring at every stop. (The header controls arrive in Phase 07; their tab
  order is checked there.)
- Holding a letter down registers one guess.
- Shift, Ctrl, Alt, Tab, Escape, F1 and any modifier combination do nothing to
  the game.
- After a round ends no key responds; after Play again every key is `idle`.
- Every key is at least 44px square at 360px width.

## Not in this phase

Sound (Phase 09) and announcements (Phase 08) hook the same hub events but live in
their own phases.
