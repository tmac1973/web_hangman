# Phase 04 — Gallows SVG & strike animation

## Goal

The inline SVG gallows and figure: line-art, six named body-part groups that
draw themselves in on each strike, and the empty-state scaffold the whole page is
judged by.

## Depends on

- Phase 01 — the `#gallows-panel` region exists and the tokens supply stroke
  colours, durations and easings.
- Phase 03 — `STRIKE_PARTS` gives the canonical part order and names, which are
  also the svg group ids.

## Design decisions

- **One inline `<svg>` inside `#gallows-panel`**, `id="gallows"`,
  `viewBox="0 0 240 300"`, `width="var(--gallows-w)"` through CSS,
  `role="img"`, with an `aria-labelledby` pointing at its own `<title id="gallows-title">`.
  The `<title>` is the accessible name; no `aria-label` is added to the svg, so
  the two never fight.
- **Group ids are `STRIKE_PARTS` verbatim.** `#part-head`, `#part-torso`,
  `#part-arm-left`, `#part-arm-right`, `#part-leg-left`, `#part-leg-right`, in
  that order, matching head → torso → arms → legs. The frame is `#gallows-frame`,
  the hanging figure is `#figure` (the parent of all six part groups, and the
  node the sway animates), and the rope is `#gallows-rope`; frame and rope are
  always visible. There is no re-ordering of the strike sequence in CSS or markup.
- **CSS drives the reveal.** JS sets `data-strikes="0…6"` on `#gallows` (and only
  there); rules like `#gallows[data-strikes="3"] #part-arm-left` reveal parts
  cumulatively. Stroke-dash draw-in via `stroke-dasharray`/`stroke-dashoffset`
  transitions, so motion is declarative and one `prefers-reduced-motion` block
  neutralises it.
- **Dash lengths are solved with `pathLength="1"`, not measured.** Every animated
  path carries `pathLength="1"`, so CSS sets `stroke-dasharray: 1` and animates
  `stroke-dashoffset` from `1` to `0` — no per-path numbers to invent and no
  runtime `getTotalLength()` call.
- **Line-art, not fill.** Uniform `var(--stroke-w)` stroke, round caps and joins,
  `--ink` for the frame, `--ink-soft` for the figure, and `--danger` for the
  sixth part only. `--accent` is reserved for correct letters and focus, never
  the gallows. No gradients, no shading, no face beyond two dots for eyes.
- **Geometry is authored by hand in the markup** as paths and simple shapes,
  reviewed visually rather than computed. Coordinates are in the 240×300 space.

## Tasks

1. Add the `<svg id="gallows">` to `#gallows-panel`: `#gallows-frame` (base,
   post, beam), `#gallows-rope` (a short vertical line from the beam), then
   `#figure` wrapping the six part groups in `STRIKE_PARTS` order. Head hangs
   from the rope; torso below it; arms angled from the shoulders; legs from the
   hips. Every animated path carries `pathLength="1"`.
2. In `styles.css`, add a gallows section:
   a. Every part group defaults to `opacity: 0` with `stroke-dasharray: 1` and
      `stroke-dashoffset: 1`; `#gallows[data-strikes="n"] #part-…` for parts
      `1..n` sets `opacity: 1` and `stroke-dashoffset: 0` with
      `transition: stroke-dashoffset var(--t-slow) var(--ease-out-soft),
      opacity var(--t-fast) linear`.
   b. The two-shape limbs stagger their second shape by `var(--stagger)` with
      `transition-delay`.
   c. `#gallows[data-strikes="6"] #part-leg-right { stroke: var(--danger) }`.
3. Add the tension sway: a 2s `ease-in-out` infinite alternate
   `transform: rotate(±1.2deg)` on `#figure` with `transform-origin` at the
   rope's lower end, applied only when `data-strikes >= 4`. This is the only
   idle motion in the app.
4. Implement `src/render/gallows.js`: `setStrikes(n)` writes
   `#gallows.dataset.strikes` and sets `#gallows-title` textContent to
   `"Hangman — n of 6 body parts drawn"`. It reads nothing; it only writes.
5. Wire `src/main.js`: wrap the Phase 03 console hook so that
   `__hangman.guess(l)` calls `game.guess(l)` and then
   `gallows.setStrikes(result.current.partsVisible)`, and call `setStrikes` once
   after `start()` resolves so the board is correct on load. Phase 05 replaces
   this direct call with a hub subscription.
6. Add the reduced-motion overrides for the draw-in and the sway.
7. Append a "Gallows" section to `docs/manual-checklist.md`: step `data-strikes`
   0→6 at 1440px and 360px; check the draw-in reads as drawing rather than
   fading; check the sway starts at four strikes (and that it stops on a new
   round, which is checkable once Phase 05's Play again exists); check reduced
   motion; check dark-mode contrast of every stroke.

## Files

- `index.html` (edit — the svg inside `#gallows-panel`)
- `styles.css` (edit — gallows section, reduced-motion block)
- `src/render/gallows.js` (new)
- `src/main.js` (edit)
- `docs/manual-checklist.md` (edit)

## Verification / done when

- Advancing `data-strikes` 0→6 in devtools reveals exactly one new part per step,
  in `STRIKE_PARTS` order, and never reveals a later part early.
- The svg scales crisply from 360px to 3840px viewports with no stroke-weight
  change and no panel scroll.
- With reduced motion on, parts appear instantly and nothing sways.
- In dark mode every stroke stays visible against `--paper`, verified at the
  ratios in the Phase 01 palette table.
- A screen reader announces the `<title>`, so the art is understandable from it
  alone.

## Not in this phase

Win/lose flourishes (Phase 11), word rendering (Phase 05), and the header strike
pips, which read the same result but are built in Phase 10.

## Implementation notes

- **The reveal is six 0/1 custom properties, not a selector matrix.** The plan
  implied one rule per strikes value per part — 21 selectors, and easy to get
  non-cumulative. Instead each `data-strikes` value sets `--r1…--r6`, and each
  part has one rule reading its own switch. Cumulative by construction.
- **A default `opacity: 0` on part children breaks everything silently.** Written
  as `#gallows g[data-part] > *` it out-specifies `#part-head > *`, so the figure
  stayed invisible at all six strikes. Fixed by giving the switches a base value on
  `#gallows` and removing the default entirely, so visibility has exactly one
  source. `test/gallows.test.mjs` now fails on any rule that hides a part by
  default.
- **Verifying a transition needs the transition to finish.** `getComputedStyle`
  returns the in-flight value, so reading opacity 50ms into a 120ms transition
  reports ~0.4 and looks like a broken reveal. Wait out `--t-slow` plus the
  stagger before asserting.
- **`pathLength="1"` is what makes the draw-in measurable-free** — asserted for
  every non-eye shape, since a missing one leaves that part solid instead of
  drawn.
- **`main.js` wraps `game.guess` to repaint** until Phase 05's subscription hub
  replaces it. That wrapper is the thing Phase 05 deletes.
