# Phase 11 — Polish pass: motion, states, empty & error paths

## Goal

The phase that turns a working game into a designed one. Every transition timed
and ordered, every state given an appearance, and the failure paths made graceful.

## Depends on

- Phase 01 — the tokens this phase tunes and the `#skeleton` / `#error-panel`
  regions it fills.
- Phase 02 — the data modules whose lazy import the skeleton waits on.
- Phase 03 — `game.start()`, whose rejection the error panel catches.
- Phase 04 — the gallows parts and the `data-strikes` hook it sets.
- Phase 05 — the tiles, the reveal line, and `data-phase` on `<body>`.
- Phase 06 — the key press and state transitions.
- Phase 08 — the reduced-motion contract this phase must honour.
- Phase 09 — the cues, which must land on the same beat as the motion.
- Phase 10 — the header pips, whose fill is part of the miss timeline.

Requires every feature phase above to be complete, because it tunes the whole
page at once.

## The four timelines

Expressed in the Phase 01 tokens plus four new motion tokens defined here —
`--hold-win: 240ms` · `--hold-lose: 320ms` · `--sway-displace: 6px` ·
`--settle-scale: 1.02` — and written to `docs/motion.md` so the numbers are
reviewable rather than buried in CSS. No rule outside `:root` and this table
carries a literal duration or distance.

| Event | Sequence |
|---|---|
| Correct guess | key press `--t-fast` → letter drop `--t-med` `--ease-spring`, overlapping → key state `--t-fast`. Total ≈300ms |
| Miss | key press → part draw-in `--t-slow` `--ease-out-soft` → pip fill `--t-med`, pip delayed `--stagger` so the eye goes to the gallows first |
| Win | final letter → hold `--hold-win` → word container settle (`--settle-scale` over `--t-med`) → reveal line fade-up → `win` cue on the hold, not before |
| Lose | sixth part `--t-slow` → hold `--hold-lose` → word reveal in `--danger` over `--t-med` → `#figure` displaced `--sway-displace` and released as one damped `--t-slow` keyframe on top of the idle sway → reveal line → `lose` cue |

Holds are delays, not durations, and are excluded from the duration rule below.

## Design decisions

- **Motion has a script, not a per-element opinion.** If an animation is not in
  the table above, it does not exist.
- **`data-phase` is the only end-state hook.** Values `loading | playing | won |
  lost | error`, written only by `src/main.js` (Phase 01 sets `loading`, Phase 05
  the three round states, Phase 11 `error`). No renderer reaches into
  another's element to style an end state.
- **Nothing exceeds `--t-slow` (420ms)** except the 2s looping idle sway Phase 04
  introduces, which is ambient rather than transitional. Only `transform` and
  `opacity` animate — never `width`, `height`, `top`, `left` or `margin` — so the
  page never reflows during play.
- **Loading and failure are real states, not gaps.** The board shows a skeleton
  while the data module resolves, and a failed import shows a recoverable panel
  with a Retry button. The skeleton is a static frame, not an animated spinner,
  and it is gone before the first guess is possible.
- **The sway is one behaviour, not two.** Phase 04's tension sway runs while
  `data-strikes >= 4`; the lose flourish is a single damped displacement layered
  on top of it, not a competing animation.

## Tasks

1. Write `docs/motion.md` with the four timelines and their token values.
2. Add `error` to the `data-phase` values `main.js` sets (`loading` comes from
   Phase 01, `playing`/`won`/`lost` from Phase 05), and
   refactor any end-state CSS from Phases 04–06 and 10 to key off it.
3. Move every remaining visual sequence into CSS `transition-delay` so no JS
   timer drives motion. The only timer that stays in JS is Phase 06's
   `data-pressed` flash, which is an input echo rather than a transition.
4. Build the skeleton into `#skeleton`: the gallows frame at 20% opacity, a row of
   blank tiles at `--tile-w` whose count is the library's `MEDIAN_LENGTH` (emitted
   by `build-data.mjs`, so the frame matches the words the player will see), and
   keys in idle state. Remove it on the first `start` event.
5. Build `#error-panel`: one line of explanation and a Retry button that re-runs
   the import path; wire it to the `catch` around `game.start()` in `main.js`,
   setting `data-phase="error"`.
6. Implement the win and lose flourishes exactly as the table specifies, and
   reconcile them with Phase 04's sway so they do not fight.
7. Micro-typography pass: `font-variant-numeric: tabular-nums` on the stats
   strip, display `letter-spacing` tuned, `text-wrap: balance` on the reveal
   line, optical alignment of the header controls.
8. Density pass at the five canonical viewports from Phase 01 (360×740, 700×900,
   900×800, 1100×900, 1440×900): adjust which spacing tokens the layout uses so
   the board keeps its proportions rather than its margins.
9. Verify every animation added here has a reduced-motion equivalent, and that
   `data-phase` still communicates state with motion fully off.
10. Append a "Polish" section to `docs/manual-checklist.md` covering the four
    timelines, the skeleton, the failure path and the flourishes.

## Files

- `docs/motion.md` (new)
- `index.html` (edit — skeleton and failure panel content)
- `styles.css` (edit — timings, `data-phase`, flourishes, typography, spacing)
- `src/main.js` (edit — phase values, error path)
- `docs/manual-checklist.md` (edit)

## Verification / done when

- A miss reads as one event: the part draws while the pip fills, with no stutter
  and no dropped frames in a 60fps recording.
- No transitional animation exceeds 420ms (the idle sway is the one documented
  exception); a devtools performance trace across ten guesses
  shows no layout thrash and no forced synchronous layout.
- With reduced motion on, every state change is instant and still legible.
- Blocking the data module in devtools produces the failure panel, and Retry
  recovers without a reload.
- The board looks deliberately composed at all five widths — nothing crowds,
  nothing drifts, the keyboard stays aligned with the word.
- The win and lose flourishes are noticeable once and not annoying by the tenth
  round.
- The game reaches an interactive, guessable state within 2 seconds of load on a
  local server, measured from navigation start to the first enabled key.

## Not in this phase

Deployment (Phase 12) and any new feature. If something here seems worth a
feature, it is out of scope.

## Implementation notes

- **Two animations cannot share a property on one element.** The plan asked for the
  lose flourish "layered on top of" Phase 04's idle sway. CSS replaces rather than
  composes a property across two animations, so a `translateY` flourish on `.figure`
  would have cancelled the `rotate` sway outright. The figure is now nested:
  `#figure-drop` translates, `.figure` inside it rotates, and the two compose
  through the transform hierarchy. Same behaviour, two elements.
- **The cue is not delayed.** The plan put `win` on the hold beat. Audio 240ms after
  the action reads as lag, and lag is the one thing audio cannot afford — so the cue
  fires on the event and the hold belongs to the eye alone.
- **The skeleton is static markup, not built by JS.** Phase 01's contract said
  "created empty here", which cannot work: a skeleton assembled after the module
  graph loads is by definition too late to be a loading state. It is now in
  `index.html`, revealed by `body[data-phase="loading"]`, which is set inline in the
  head — so it is correct on the first paint. JS only sets the tile count, from
  `MEDIAN_LENGTH`.
- **`#skeleton` is deliberately not `hidden`.** The contract test asserted every
  overlay starts hidden; that premise is wrong for the one overlay that must show
  before any script runs. The test now checks the mechanism that removes it instead.
- **`window.__hangman` was null on a playable page.** Phase 03 set it at module
  scope from `game`; making the load unawaited left `game` null when that line ran.
  It is now assigned inside `loadLibrary()`. Same class of bug as `__hangman.start`
  returning the *old* round because `startRound()` was not awaited — both are
  consequences of the load becoming asynchronous, which is why both live in this
  phase.
- **A failed import and an empty library are different conditions.** The empty case
  is a checkout where `data/words/` is still being authored, so it warns and leaves
  the page inspectable; only an unreachable module shows the error panel. They must
  not share a message, because Retry cannot fix an unbuilt library.
- **No cache-buster on the data import.** An earlier draft appended
  `?attempt=N` so Retry would re-fetch. That makes the page depend on the network
  and breaks it offline, where a reload is the whole recovery story. The module is
  already in the registry after the first attempt, so Retry costs nothing.
- **The skeleton keyboard is three elements, not 26.** A `repeating-linear-gradient`
  draws the squares. It needs an explicit width: a grid item under
  `justify-items: center` has no intrinsic width, and the gradient then paints
  nothing at all — which is exactly what happened on the first screenshot.
- **`--rule` for the skeleton, not `opacity: 0.2`.** The plan said "20% opacity",
  which is the fractional-opacity contrast trap Phase 08 already got caught by. A
  real token is quieter and honest about it.
- **`.btn` needed `white-space: nowrap`** (Phase 10) and `.error .btn`
  `justify-self: center` — `justify-self: start` is right under the word panel and
  reads as misaligned in a centred panel.

## Deviations from the plan

The sway and the flourish are on two nested elements rather than one. The cues are
undelayed. The skeleton is static markup rather than JS-built and is not
`hidden`. `data-phase` is still the only end-state hook, and no transitional
animation exceeds 420ms.
