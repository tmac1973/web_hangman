# Phase 05 — Word display, round lifecycle & the subscription hub

## Goal

The word on screen — one tile per character, letters settling into place on a
correct guess, the reveal at the end of a round — plus the single subscription
hub every renderer joins, and the Play again lifecycle.

## Depends on

- Phase 01 — `#word-panel`, `#word-tiles`, `#word-meta`, `#play-again` exist; the
  type scale and tile tokens are set.
- Phase 02 — `gloss` and `name` come from the emitted data modules.
- Phase 03 — `current()` supplies the display model and `guess()` the results.
- Phase 04 — `src/render/gallows.js` exists, so this phase's hub can fan one
  result out to a second renderer and prove the pattern.

## Design decisions

- **`src/subscribe.js` is the only game-event wiring.** It exports `subscribe(fn)`
  and `emit(event)`, where an event is either `{ kind: 'guess', ...result }` (the
  four guess outcomes from Phase 03) or `{ kind: 'start', current }` for a fresh
  round. `main.js` calls `emit` from exactly one place — after every `guess()`
  and after `start()` resolves — and each renderer registers a handler. No
  renderer imports another, so the phases stay independent. Settings changes
  (mode, sound) use their own separate subscription and never enter this stream —
  see Phase 07.
- **Tiles are built once per round, then mutated.** `buildTiles(word)` runs only
  when `current().word` differs from the last rendered word; after that only
  `data-shown` and the letter text change. The DOM node count stays flat across a
  round.
- **Tiles are `aria-hidden="true"` `<div>`s**, not focusable and not in the tab
  order. The accessible form of the word is Phase 08's live-region sentence;
  reading twelve empty boxes aloud is worse than reading none.
- **Underscore baseline, not a box.** A tile is a `--tile-w` × `--tile-h` cell
  with a `--rule` bottom border; the letter drops in above it. The mono type
  token keeps the word's width stable as letters appear.
- **Reveal styles, not re-layout.** At end of round the still-hidden tiles get
  `data-revealed="win"` or `"lose"` (danger colour). The word is never rebuilt.
- **`data-phase` on `<body>` is derived here** from `current().status`:
  `playing`, `won`, `lost`. Phase 01 set it to `loading` at first paint and this
  phase replaces that value once a round exists; Phase 11 adds `error`. No other
  phase writes it.
- **The reveal line is one element** — `name · gloss` — appearing under the word
  `var(--t-med)` after the last tile, so the word lands first.

## Tasks

1. Implement `src/subscribe.js` as described, with a dev-mode guard that warns if
   a handler throws rather than breaking the chain.
2. Implement `src/render/word.js`:
   a. `buildTiles(word)` filling `#word-tiles` with one `<div class="tile">` per
      character and setting `data-length` on the container.
   b. `paintTiles(current)` toggling `data-shown` and text per tile.
   c. `revealAll(current)` setting `data-revealed` on every hidden tile.
   d. `setRevealLine(current)` filling `#word-meta` with `name · gloss`, and
      clearing it when the word changes.
3. Add the word section to `styles.css`: tile grid, bottom rule, the letter-drop
   transition (`var(--t-med)` `var(--ease-spring)`, `transform` + `opacity` only),
   the win and lose reveal colours, the `#word-meta` fade-up, and a
   `#word-tiles[data-length="12"]` rule tightening `letter-spacing` so a 12-letter
   word fits at 360px.
4. Wire `src/main.js` into the hub: register `gallows.setStrikes` (Phase 04) and
   the four word functions; call `emit` after each `guess()` and after `start()`;
   set `document.body.dataset.phase` from `current().status`; show and enable
   `#play-again` when the status is not `playing`, and hide it otherwise.
5. Wire `#play-again` to `await game.start()` then
   `emit({ kind: 'start', current: game.current() })`, so every renderer resets
   from one event.
6. Add the reduced-motion overrides for every transition introduced here.
7. Append a "Word display" section to `docs/manual-checklist.md`: a 3-letter
   word, a 12-letter word, a win, a loss, reveal-line timing, and Play again
   clearing the board.

## Files

- `src/subscribe.js`, `src/render/word.js` (new)
- `index.html` (edit — Play again button state)
- `styles.css` (edit — word section, reduced motion)
- `src/main.js` (edit — the hub, `data-phase`)
- `docs/manual-checklist.md` (edit)

## Verification / done when

- Guessing a correct letter drops it into every matching tile at once with no
  layout shift elsewhere on the page.
- A 12-letter word fits at 360×740 without horizontal scrolling or clipping.
- Winning adds no gallows part; losing shows the sixth part and the danger
  reveal.
- `#word-meta` is empty during play and appears after the tiles at the end.
- Play again clears tiles, reveal line, gallows and (from Phase 06) key states,
  and a new word is guessable immediately. Re-check this bullet once Phase 06
  lands; here it covers tiles, reveal line and gallows only.
- No renderer subscribes to a DOM event for game results: a grep for `subscribe(`
  in `src/render/` shows one call per renderer, and no renderer calls
  `game.guess` itself.
- Tiles carry `aria-hidden="true"` and are not tabbable.

## Not in this phase

Category hint visibility per mode (Phase 07), announcements (Phase 08), stats
(Phase 10), and the `error` value of `data-phase` (Phase 11; `loading` is Phase 01's).

## Implementation notes

- **One handler, not one per renderer.** The plan described registering the four
  word functions plus `gallows.setStrikes` separately. They all read the same
  display model on the same event, so `main.js` registers a single `'board'`
  handler that calls them in order. `subscribe(fn, name)` takes a name so a
  handler that throws is identified by label rather than by an id number.
- **`emit` must not let one renderer break the board.** A handler that throws is
  reported and the chain continues — a half-painted board is worse than an error.
  Asserted in `test/subscribe.test.mjs`.
- **A tile is a box plus a `.glyph` child.** Putting the letter directly on the
  tile means hiding it hides the baseline too. The child animates opacity and
  transform; the tile's rule is always there.
- **`data-length="12"` became a `--n` custom property.** The plan's per-length
  letter-spacing rule would need a rule per length and still wouldn't guarantee a
  fit. `--tile-size: min(var(--tile-w), calc((100% - gaps) / var(--n)))` fits any
  length, verified at 12 letters and 360px: one row, no overflow, no overlap.
  `data-length` is still set, for styling.
- **`resetWord` sets `renderedWord = undefined`, not `null`.** `buildTiles`
  compares against `renderedWord` to decide whether to rebuild; a round with no
  word compares equal to `null` and would skip the clearing, leaving the previous
  word's tiles on screen.
- **Renderers subscribe even when there is no library.** Wiring them inside the
  `TOTAL_WORDS > 0` branch left the page completely inert on a checkout where the
  library is still being authored — nothing to verify, and the browser check could
  not run at all. The handler returns early when `current` is null.
- **`window.__hangman.guess` now goes through `submitGuess`.** Phase 03 exposed
  the raw game; with the hub in place a console guess must emit like any other
  guess or the board stops repainting.
- **Reduced motion needs no per-component override.** Phase 01's global block
  zeroes duration *and* delay, which is what matters here — the reveal line's
  240ms delay would otherwise still stagger under reduced motion. A test asserts
  both properties are cleared, but the automation browser cannot report
  `prefers-reduced-motion: reduce`, so it stays a manual check.
- **A duplicate-selector test earned its place.** Phase 01's pieces section and
  this phase's word section both declared `.tiles` and `.meta`; the later,
  simpler rule silently won and dropped the flex layout. The test flags a
  selector that redeclares a property an earlier rule already set, which is the
  case that actually loses information.
- **`test/helpers/dom-stub.mjs` is a ~60-line DOM.** Enough for the renderers, no
  dependencies. It must be imported before anything in `src/render/`, because they
  call `document.getElementById` at module scope and ES imports run in
  declaration order.
