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
- **Key size is fluid, not a fixed 44px.** `clamp(24px, (100% - 9 * --key-gap) /
  10, --key-size)`. The original "44px at every viewport" is impossible — see the
  hit-target note below. `--key-min` remains the header control height, not a key
  floor.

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

## Implementation notes

- **The 44px hit target is not achievable at 360px, and the plan asserted it was.**
  Ten keys is the widest row: 10 × 44 + 9 × 4px gaps = 476px, against a 360px
  viewport with 328px of content box. Measured before the fix: `scrollWidth` 492
  at `clientWidth` 360 — horizontal overflow, which Phase 01's checklist forbids.
  The two requirements cannot both hold. Keys are now fluid,
  `clamp(24px, (100% - 9 * --key-gap) / 10, --key-size)`, giving 29px at 360px,
  34px at 480px and the full 52px from 600px up. 29px clears the WCAG 2.5.8 AA
  floor of 24px but not the 2.5.5 AAA floor of 44px. **Decided with the user:
  accept the fluid sizing and amend the overview**, which is done — the overview
  now states the AA floor and the ~540px point at which 44px becomes reachable.
  `--key-min` is still referenced, by `.controls` for the header row's height; it
  was never a key floor in the shipped CSS.
- **A percentage inside a custom property resolves where it is used, not where it
  is declared.** `--key-now: calc((100% - …) / 10)` on `.keyboard`, consumed by
  `.key`, resolved `100%` against the key's containing block — and a flex row
  sized to its content gave 14px keys. Two fixes: `.key-row { width: 100% }` so
  the containing block is real, and the declaration moved onto `.key` where it is
  read. The same trap would have hit the word tiles if their container had been
  shrink-to-fit.
- **`height: var(--key-now)` gives a non-square key.** The `100%` in a height
  resolves against the row's *height*, which is auto, so keys measured 29.2 × 24.
  `aspect-ratio: 1` is what makes them square.
- **The physical listener must not skip a focused button.** The obvious guard —
  ignore the key if `event.target.closest('button, input, …')` — silently breaks
  typing after any click, because a click leaves focus on the key and buttons
  activate on Enter and Space alone, never on a letter. The guard now lists only
  real text inputs. Verified in the browser: click T, then type `zi`, and both
  register.
- **`buildKeyboard`'s re-entry guard reads the DOM, not a private Map.** Keyed on
  a module-level `buttons` Map it returned early after a test cleared
  `#keyboard`, so the map pointed at detached nodes and every later test failed.
- **The "Phase 01 key-state table" this phase was told to use does not exist.**
  Phase 01 set `--key-size`, `--key-gap` and `--key-min` and a `.keyboard` grid,
  and no `data-state` rules at all. The three states are defined here.
- **A miss keeps a `--panel` background.** The plan asked for a `--rule`-tinted
  one; `--ink-soft` on `--rule` computes to 3.6:1, under the 4.5:1 the letter
  needs. The diagonal strike carries the state instead.
- **`--on-accent` — this note was wrong, and Phase 08 reverted it.** I claimed
  `.btn--primary`'s `var(--panel)` on `--accent` was 3.08:1 and replaced it with a
  fixed `#0e1b15`. Both numbers were computed against a **guessed** light accent
  (`#3f9d68`) rather than the real `#2f6f4f`, which the Phase 01 palette table
  states. The actual figures: `var(--panel)` is **5.99:1 light and 6.98:1 dark** —
  already passing — while my "fix" was **2.96:1 in light mode**. It made things
  worse and shipped that way through Phase 06 and 07. Reverted in Phase 08, with a
  test that computes the ratio from the tokens so the guess cannot be repeated.
  The lesson is the one the palette table exists to enforce: read the pinned value,
  don't infer it.
- **`--t-fast` is read at runtime** by `flashKey` rather than hardcoded as 120ms,
  so the JS timer and the CSS flash cannot drift.
- **The browser's HTTP cache served a stale `src/data/index.js`** — the empty
  stub from an earlier phase — while `fetch(..., {cache:'no-store'})` returned the
  freshly generated file. It looked like the generator had failed. A new port
  cleared it; worth suspecting first whenever generated data reads as empty.
