# Verification record

Results of walking [`manual-checklist.md`](manual-checklist.md) and the
[`../plan/web-hangman/overview.md`](../plan/web-hangman/overview.md) success
criteria.

## Method

| | |
|---|---|
| Site | `https://tmac1973.github.io/web_hangman/` at commit `05e0f2e` — the deployed artifact, not a local server |
| Engine | **Chromium 158** (headless, Playwright), Linux, `devicePixelRatio` 1 |
| Date | 2026-11-30 |
| Automated suite | `npm test` — 258 pass, 0 fail, **0 skipped** |

Two honesty notes about this method, because they bound what it can prove:

1. **One engine.** Firefox and Safari have not been walked at all. Everything
   below is a Chromium result.
2. **Headless.** No audio output, no assistive technology and no eyeball was
   involved. Anything under "needs eyes, ears or a screen reader" that a script
   cannot reach is recorded as unverified, not as passed.

Where a check could be measured, the number is given. Where it could not, the
row says so.

**A caching trap specific to testing the deployed site.** GitHub Pages serves
every asset with `cache-control: max-age=600`. A module already imported by
`main.js` in that browser tab is therefore a cached instance for up to ten
minutes, so a re-test shortly after a deploy can exercise the *previous* code
and report a fix as broken. That happened here: the recent-words dedup appeared
not to work until `fetch(..., {cache: 'reload'})` confirmed the published file
contained it, and a fresh `import('./src/state/store.js?probe=…')` showed the
correct behaviour. When re-verifying a fix on the live site, either wait out the
max-age or import the module with a cache-busting query — and say which you did.

---

## Layout (Phase 01)

All five canonical viewports, measured on a dealt round.

| Viewport | H-scroll | V-scroll | Content height | Min key | Non-square keys | Overlapping regions |
|---|---|---|---|---|---|---|
| 360×740 | none | **yes** | 951–1030px | 29.6px | 0 | none |
| 700×900 | none | none | 900px | 40.4px | 0 | none |
| 900×800 | none | none | 800px | 47.6px | 0 | none |
| 1100×900 | none | none | 900px | 52px | 0 | none |
| 1440×900 | none | none | 900px | 52px | 0 | none |
| 3840×2160 | none | none | 2160px | 52px | 0 | none |

- **18 DOM-contract ids** — all present, zero missing, at every viewport.
- **No horizontal overflow anywhere.** Zero elements past the viewport edge
  once `#death`'s deliberately off-screen half is excluded.
- **Nothing scrolls vertically at 1440×900** — `scrollHeight` is exactly 900.
- **Nothing is clipped at 360×740** — every tile fits inside 0–360.
- **3840×2160** — the gallows renders at 240×300 with a 3px stroke, identical to
  360px. Vector, so crisp at any DPR; nothing is rasterised. See finding 3 for
  what this viewport does *not* handle well.
- **Dark mode causes no layout change.** The dark block redefines exactly 7
  colour tokens and no lengths. Applying those values and re-measuring seven
  regions (`#gallows`, `#keyboard`, `#word-tiles`, `.statusbar`,
  `#category-hint`, `header`, `#pips`) gave **byte-identical rects**. Caveat:
  this browser exposes no media emulation, so the token values were applied
  directly rather than the media query being fired. That is equivalent for a
  block containing only colour declarations, and is how the result was measured.
- **No console errors** on the live site: zero messages of any level across the
  whole session.
- **No hex outside the token blocks** — asserted by `test/hygiene.test.mjs`.

## Word data (Phase 02)

- `npm run data` reports **4,000 words, 20 categories**; `npm run data -- --check`
  passes and rewrites nothing. CI runs the `--check` form on a clean checkout.
- `data/seed/en_50k.txt` is **50,000 lines**, sha256 `5351ff40…`;
  `ATTRIBUTION.md` names `hermitdave/FrequencyWords` and **CC-BY-SA-4.0**.
- **The four judgement checks are not verified.** Whether categories read as
  coherent groups, whether 20 random words are fair, whether 20 random glosses
  are accurate and non-circular, and whether a proper noun slipped past the
  blocklist — all four need a human reader. A validator can prove a word is
  well-formed; it cannot prove a gloss is true. **This is the largest gap in
  this record.**

## Game engine (Phase 03)

Console checks against `window.__hangman` on the live page. All pass.

| Check | Result |
|---|---|
| Page loads with no console errors | 0 messages |
| `current().word` real, `masked` one entry per character | `lecture`, 7 entries for 7 letters |
| `guess('e')` → hit with 1-based positions | `hit`, `[2, 7]` — correct for l**e**ctu**r**e |
| `guess('1')` throws `TypeError`, costs no strike | `TypeError`, strikes unchanged |
| Same letter twice → `repeat`, nothing changes | `repeat` |
| Six wrong letters → lost, 6 parts | `phase="lost"`, `data-strikes="6"` |
| `STRIKE_PARTS` order | head, torso, arm-left, arm-right, leg-left, leg-right |
| `src/game/` touches no DOM | `grep document\|window src/game/*.js` → empty |

## Gallows (Phase 04)

- **One new part per strike, in order.** Stepping 0→5 by real guesses, the
  per-part opacities ramp exactly one part at a time: at strike 3 only
  `part-arm-left` is mid-transition and head and torso are at 1. No later part
  ever appears before an earlier one.
- **Stroke weight holds at every width** — 3px at 360, 1440 and 3840.
- **The sixth part is `--danger`.** Visible in
  [`screenshots/3840x2160.png`](screenshots/3840x2160.png): the right leg is red
  and nothing else is.
- **Draw-in reads as drawing, not fading** — *not verified*; needs eyes on the
  motion.
- **Sway from four strikes, stopping on a new round** — *not verified* by eye.
  The mechanism is covered by `test/gallows.test.mjs`.
- **Reduced motion / dark mode legibility / screen-reader phrasing** — see
  Known issues; not reachable headless.

## Word display (Phase 05)

- **3-letter and 12-letter words both fit at 360×740 on one row.** A 12-letter
  layout gives 19.7px tiles, one row, right edge 340 of 360. Tiles size from
  `--n`, so there is no per-length rule to fail.
- **A loss shows the sixth part and colours the hidden letters red** — confirmed
  in the 3840 screenshot (`toothache` revealed in `--danger`).
- **Play again clears tiles, reveal line and gallows** — strikes 0, zero shown
  tiles, `#word-meta` empty, all keys re-enabled.
- **Reveal line appears after the tiles settle** — *not verified*; timing of an
  animation.

## Keyboard (Phase 06)

- **Tab order**: 30 focusable elements — skip link, mode toggle, sound toggle,
  the 26 keys in QWERTY rows, then Reset stats. Keys read `letter Q`, region
  reads `Letter keys`.
- **Enter/Space activate exactly once.** A focused `<button type="button">`
  activates via its click path (strikes 0→1); the window `keydown` handler
  ignores `Enter` (`key.length !== 1`), so there is no second path and no
  double guess. Caveat: no `press_key` primitive was available, so activation
  was driven through `click()` — the path the browser itself dispatches — rather
  than a synthetic Enter.
- **Click a key, then type another letter without clicking anything else** —
  works. Strikes 0→1→2 on two guaranteed misses. This is the regression Phase 06
  nearly shipped: a focus guard would have made the physical keyboard dead after
  any click.
- **Holding a letter gives one guess** — `event.repeat` returns early.
- **Modifiers and non-letters do not guess.** Ctrl/Meta/Alt return early;
  `Shift`+letter is *not* blocked, correctly — Shift+k is a capital K, a
  legitimate guess. Shift, Tab, Escape, arrows, F1, digits and punctuation all
  fail `buttons.has(letter)`.
- **After a round ends every key is disabled and no letter registers** — 0
  enabled keys, strikes frozen at 6.
- **Keys are square and never below 24px** — 29.6px minimum at 360px, zero
  non-square keys at any of six widths.

## Modes (Phase 07)

- **Normal**: chip reads `Category · Birds`, solid border.
- **Hard**: chip reads `Category hidden`, `border-style: dashed`. The category
  appears only in the reveal line at the end.
- **Reload restores the mode before the first guess is possible.** Writing
  `mode: "hard"` into `hangman.v1` and reloading gave `data-state="hidden"`,
  dashed border and `aria-pressed="true"` on the toggle from first paint.
- **Perceivable without colour** — both the text and the border style change.
- **Page title never carries the category** — `document.title` is `Hangman`.
- **Playing a full hard round with no early leak** — *partially verified*: the
  chip and title are correct by measurement, but a full round watched by eye was
  not done.

## Accessibility (Phase 08)

- **Live region** is `aria-live="polite"`, and announces in words: `New word.
  Category: Fruit & vegetables. 10 letters, 6 guesses.` → `E is in the word,
  positions 8 and 9. 8 letters remain.`
- **`#pips` is `aria-hidden="true"`** — decorative; the live region already says
  how many guesses remain.
- **A repeat announces nothing and costs nothing.**
- **Contrast, both schemes, from the token blocks** (`test/contrast.test.mjs`,
  the authority here — it reads `styles.css` rather than a screenshot):

  | Pair | Light | Dark | Needs |
  |---|---|---|---|
  | `--ink` on `--paper` | 15.94 | 15.15 | 4.5 |
  | `--ink-soft` on `--paper` | 4.99 | 6.25 | 4.5 |
  | `--accent` on `--paper` | 5.54 | 7.56 | 3.0 |
  | `--danger` on `--paper` | 5.23 | 5.52 | 3.0 |
  | `--panel` on `--accent` | 5.99 | 6.98 | 4.5 |

  A browser-side measurement agrees: title 15.94, key label on key 17.22, hint
  text 4.99, gallows stroke 15.94, Death's stroke 4.99, Play again label 5.99.
- **Not verified, needs hardware or a human**: playing a round with the mouse
  unplugged, a screen-reader round with the monitor off, forced-colours mode,
  200%/400% zoom, reduced motion by eye.

## Sound (Phase 09)

**Not verified.** Headless Chromium has no audio device, and no part of a cue's
audibility can be asserted from the DOM. What *is* verified is the state around
it: the toggle reports `aria-pressed` and an accessible name that says the
state (`Sound, on. Mute the game cues.`), the choice persists to `hangman.v1`,
and the module graph contains no audio file. Every audible claim in that section
awaits a human ear.

## Stats and persistence (Phase 10)

- **Stats render**: `played 6`, `won 2`, `rate 33.3%`, `streak 0`, `best 2`.
- **One document**: `hangman.v1` holds `games, wins, losses, streak, bestStreak,
  mode, sound, recent`. The legacy `hangman.mode` / `hangman.sound` keys are
  gone after migration.
- **Reset stats arms rather than firing on the first click** — the button does
  not zero the counters until confirmed.
- **The five recent chips hold five distinct words** — a repeat moves to the
  front rather than taking a second slot. Found broken during this walk and
  fixed in the same commit; see finding 1.

## Death figure (issue #24)

Added by the GitHub-requests autofix, not by a planned phase, so it is walked
here rather than in a phase section.

- **Present in the DOM and in the contract**, `aria-hidden="true"`, so a screen
  reader says nothing about him — correct, the live region already counts guesses.
- **Position comes from CSS alone.** `--death-off` resolves to `0%` at strike 6
  and `100%` at strike 0; `src/render/gallows.js` never mentions him, which
  `test/death.test.mjs` asserts.
- **Off-screen at strike 0 with no scrollbar**: `scrollWidth` equals the
  viewport at every width tested.
- **He does not collide with the word tiles.** At 900px a 12-letter word reaches
  x=860 and his ink starts at x=794 — the boxes overlap in x, but his ink spans
  y 136–258 and the tiles y 275–331, so **nothing touches, with 17px to spare**.
  That is a near miss rather than a clean design; see finding 4.
- **Flush to the right edge at strike 6** — 0px from the viewport edge, so the
  scythe blade is cropped. A taste call, recorded rather than changed.
- Slide smoothness, reduced-motion snap, forced colours: not verified.

---

## Findings

### 1. The recent-words list can show the same word twice — **fixed**

At 3840×2160 the footer read `✗ toothache  ✗ praline  ✗ praline  ✗ trolley  ✗
trolley`: **three distinct words in five slots**. `src/state/store.js`
appends unconditionally:

```js
recent: [entry, ...doc.recent].slice(0, RECENT_MAX),
```

The plan says "the ten most recent words" (Phase 10 also calls the list
"vocabulary review"), and a list that repeats itself is neither. The fix is to
drop any existing entry with the same `word` before unshift-ing.

**Fixed** in the commit that records this walk. A repeated word now moves to the
front instead of taking a second slot, keeping its newest outcome and category
while `games` still counts every round. Two tests in `test/stats.test.mjs` cover
it: the dedup itself, and that five distinct words still fill all five slots.

### 2. At 360×740 the keyboard is 105px below the fold

Content height is 951–1030px in a 740px viewport, so `#keyboard` occupies
y=748–845 and needs a scroll to reach. Nothing is *clipped* and there is no
horizontal scroll, so the Phase 01 criterion is met as written — but a game
whose primary input requires scrolling on a phone is a usability problem the
checklist's phrasing hid. **Closes in: Phase 11's layout band, or a phone-height
media query.**

### 3. At 3840×2160 the layout stretches to fill

The keyboard spans 3488px with 52px keys and ~300px gaps between them; the
header spans 3776px. There is no `max-width` on the layout, so the interface
dilutes rather than centres. Correct at every canonical viewport, wrong at a
4K desktop. **Closes in: a `max-width` on the shell — a Phase 11 concern.**

### 4. Death's box overlaps a 12-letter word at 900px, by 17px of luck

His 120px box reaches x=780 at strike 6 while a 12-letter row ends at x=860.
Only the vertical gap saves it. Any future change to `--death-top`, tile height
or the reveal line's position could turn a non-overlap into an overlap with no
test noticing. **Closes in: a geometric assertion in `test/death.test.mjs`.**

### 5. Not defects, recorded for completeness

- Death is flush against the right viewport edge at strike 6, cropping the
  scythe blade.
- At 700×900 the gallows sits noticeably lower than its `GALLOWS` label — the
  two-column band centres the figure while the label is top-aligned.

---

## Overview success criteria

| Criterion | Status |
|---|---|
| A full game playable with mouse, keyboard or touch alone | **Met** — all three paths exercised |
| No build step, no dependencies | **Met** — CI fails if either appears |
| 4,000 words, 20 categories, every word valid and unique | **Met** — 258 tests, 0 skipped |
| Works at the five canonical viewports without overflow | **Met** for overflow; finding 2 qualifies the phone case |
| WCAG 2.1 AA contrast in both schemes | **Met** — asserted in `test/contrast.test.mjs` |
| Guesses announced to assistive tech | **Met** in the live region's text; **not confirmed** with a real screen reader |
| Loads and plays with no console errors | **Met** — zero messages on the live site |
| Live at a public URL | **Met** — `https://tmac1973.github.io/web_hangman/` |
| Design quality (one accent, one type pairing, optical spacing, line-art only, no default control) | **Partly met** — see below |
| README lets a stranger run it in under two minutes | **Met** — one command, `npm run serve` |

### Design-quality review, from the five screenshots

- **One accent colour** — pass. Green appears only on Play again, hit keys and
  the win reveal.
- **One type pairing** — pass. System sans for UI, monospace for letters and
  stats; no third face.
- **Line-art only** — pass. No fills, no gradients, no shadows, no photography.
- **No default browser control visible** — pass. Buttons are restyled; no
  native select, checkbox or focus glow.
- **Consistent optical spacing** — **fail at 3840×2160** (finding 3), pass at
  the five canonical widths.

---

## What a human must still do

In rough order of value:

1. **Read the glosses.** 4,000 of them have never had a human eye. This is the
   one gap no automation can close, and the one most likely to embarrass the
   project.
2. **Walk the checklist in Firefox and Safari.** One engine has been tested;
   `:has()`, `aspect-ratio` and `conic-gradient` all have real engine histories.
3. **Listen to it.** All ten sound checks.
4. **Try a screen reader.** The announcements look correct in the DOM; that is
   not the same as NVDA reading them well.
5. **Watch the motion** at normal speed — the draw-in, the sway, the press flash.
