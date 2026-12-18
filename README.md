# web_hangman

A single-page hangman game for the browser, built as a portfolio piece: hand-drawn
SVG line-art, a curated library of 4,000 words across 20 categories, normal and hard
modes, an onscreen keyboard mirrored by the physical one, and WebAudio cues. There is
no build step and no dependency of any kind — the source in this repo is byte-for-byte
what the browser runs.

**Play it: <https://tmac1973.github.io/web_hangman/>**

Beyond the twelve planned phases this branch carries one extra piece of work:
**issue #24**, a decorative Death figure in the top-right corner who slides further
into the board as the strikes climb. Details under [Status](#status).

## Status

The game is complete and playable locally. Everything below was run against this
checkout on 2026-11-30, not taken from the plan.

- **What this run added (issue #24)** — `<svg id="death">` in `index.html`, a `death`
  section in `styles.css`, and `test/death.test.mjs`. The slide is pure CSS: six
  `body:has(#gallows[data-strikes="N"]) .death` rules set a `--death-off` percentage,
  and no JavaScript writes his position. Committed as `cea2fbf`.
  Verification passed first time (1 build, 0 repair cycles): **258 tests pass, 0 fail**,
  lint clean over 45 files, page references resolve. He is drawn but has **not been
  eyeballed in a browser** — the manual checks for him in
  `docs/manual-checklist.md` are all still unticked.
- **Everything before it** — Phases 01–11 are merged (`#1`–`#12`) and the 4,000-word
  library was authored across `#13`–`#23`; `src/data/` is generated and current. A
  throwaway headless-Chromium load of the served page reached `data-phase="playing"` with its
  word tiles painted and reported no page errors — one smoke check by me, not a recorded
  walkthrough. So: you can play a full game locally right now.
- **Phase 12, done except the human half.** Pages deploys from `main` on every
  push (`.github/workflows/pages.yml`), the live URL is at the top of this file,
  `LICENSE` covers the code (MIT) and the word library (CC-BY-SA-4.0)
  separately, and `CONTRIBUTING.md` and `CHANGELOG.md` are in. The manual
  checklist has been walked in **Chromium 158** against the deployed site and
  recorded in `docs/verification.md` with screenshots at all five canonical
  viewports plus 3840×2160 — **36 of 112 items ticked**. The remaining 76 are
  the ones that need eyes, ears, a screen reader, or an engine I cannot drive.

  Until that walk is recorded there is no end-to-end browser walkthrough anywhere in
  the repo.
- **Still open by nature:** `docs/manual-checklist.md` has 106 unticked items across its
  thirteen sections — everything that needs eyes, ears or a screen reader. Six are ticked,
  all in the Phase 01 layout section, recorded 2026-11-29 in Chromium (light mode); the
  Death figure's nine checks are unverified, as are all audio and screen-reader checks.
- **One caveat to know before shipping:** the reveal depends on CSS `:has()`. In a
  browser without it, Death simply keeps his strike-0 value and stays off-screen — a
  graceful degradation, but an invisible feature.
- **Housekeeping:** commit `cea2fbf` was made **unsigned** because the signing key was
  unavailable at commit time. Re-sign it before pushing if the branch requires signed
  commits.

## Features

What the tree actually contains:

- **The round.** Classic six strikes, repeat letters free, one wrong guess draws one
  body part. Win reveals the word's gloss; lose reveals the whole word in the danger
  colour. Logic lives in `src/game/machine.js` with no DOM, no timers and no imports
  outside `src/game/`, so it runs under plain `node --test`. `src/game/strikes.js` fixes
  the part order and those strings double as the SVG group ids, so art and logic cannot
  drift.
- **Two modes.** Normal names the category the whole round; hard hides it until the end.
  Switching starts a new word so a hint never changes mid-round (`src/state/mode.js`).
  The machine itself is mode-agnostic — one code path through a round.
- **Gallows art as inline SVG** (`index.html`, `src/render/gallows.js`): every animated
  path carries `pathLength="1"`, so a strike is a dash-offset from 1 to 0 keyed entirely
  off `#gallows[data-strikes]`. The figure has an idle sway nested inside the lose drop
  so the two `transform`s compose (see `docs/motion.md`).
- **Death slides in from the upper right** (issue #24, new here). `position: fixed`,
  `z-index: -1`, `pointer-events: none`, `aria-hidden="true"`; only `transform` animates,
  so the slide cannot reflow the page. Scaled down at the two narrow breakpoints and
  re-painted with `CanvasText` under `forced-colors`. Nothing in JS knows he exists —
  `test/death.test.mjs` asserts that `src/render/gallows.js` still never mentions him.
- **Onscreen QWERTY keyboard** (`src/render/keyboard.js`) as the primary control, fully
  mirrored by physical typing, keys marked used, with fluid sizing — clamped between the
  24px WCAG 2.5.8 AA floor at narrow widths and `--key-size: 52px` on desktop.
- **Sound without files** (`src/audio/synth.js`, `sound.js`): four synthesised cues under
  200ms each, nothing audible before the first user gesture, mute toggle remembered.
- **Stats and persistence** (`src/state/store.js`): one atomic `localStorage` document
  behind one key — played, won, rate, streak, best, five recent words — degrading to a
  working game when storage is blocked.
- **Accessibility layer**: one polite live region replaced rather than appended
  (`src/render/announce.js`), skip link that focuses the first live key, visible focus,
  reduced-motion support via one global rule, and a contrast audit computed from the
  tokens themselves (`test/contrast.test.mjs`).
- **A zero-build page.** ES modules, relative paths throughout (prefix-safe for a
  `/web_hangman/` subdirectory), a static skeleton frame that paints before any module
  runs, and an error panel with a retry path.
- **A word pipeline that resists fabrication**: `scripts/vet.mjs` for form,
  `scripts/wordlist.mjs` for "is this a real word" against a corpus list with a
  reasoned allowlist, and `npm run check-library` to run both at once.

## Requirements

- **Node.js.** Developed and verified on v26.13.1; CI pins 22 (`node --test` needs 18+).
- **Python 3**, only for the local static server (`npm run serve` runs
  `python3 -m http.server`) — 3.14.10 here. Any static server works as well.
- **Nothing else.** No installs: `package.json` declares no dependencies at all and
  CI fails if a `node_modules/` directory or a lockfile appears. `test/hygiene.test.mjs`
  enforces the same rule from the test side.
- A browser with `:has()` support for the Death slide; the game plays normally without it.

## Build and run

There is no build. Serve the repo root and open it.

```sh
npm run serve          # python3 -m http.server → http://localhost:8000
```

Serving is required, not optional: browsers refuse ES modules over `file://`.

Other entry points, all run here:

```sh
npm test                                        # node --test test/*.test.mjs — 258 tests, <1s
npm run lint                                    # no debugger, no console.log, no TODO markers (45 files)
node scripts/check-page.mjs                     # every src/href resolves; no root-absolute paths
npm run data                                    # validate data/words/ and regenerate src/data/
npm run data -- --check                         # validate only, and fail if src/data/ is stale
npm run check-library                           # counts + vet + wordlist in one command
npm run seed                                    # rebuild the candidate pool → data/_unsorted.json
npm run seed -- 50000                           # same, from a deeper slice of the frequency list
```

Current output of the three checks the whole suite stands behind:

```
ℹ tests 258   ℹ pass 258   ℹ fail 0
lint clean: 45 files, no debugger, no console.log, no TODO markers
index.html references resolve: index.html is self-consistent
data check passed: 4000 words, 20 categories, src/data/ is current
```

For poking at the running page from devtools, `main.js` exposes `__hangman` (with
`guess(letter)` and `start()` routed through the same emit path as a click) and
`__hangmanInfo` (`MAX_STRIKES`, `STRIKE_PARTS`). To watch Death's ladder without losing
a real round, set `document.getElementById('gallows').dataset.strikes = '3'` and step it
up one at a time.

## Tests

```sh
npm test                             # node --test test/*.test.mjs
```

19 suites, 258 tests, roughly a second, no browser or fixture server needed. Coverage,
read from the files:

| Suite | Covers |
|---|---|
| `machine`, `picker`, `subscribe` | the state machine, word drawing, the event hub's fan-out |
| `gallows`, `word-render`, `keyboard`, `hint`, `stats`, `announce` | each renderer against a DOM stub (`test/helpers/dom-stub.mjs`) |
| `mode`, `store` | the mode switch and the persisted document, including corrupt and blocked storage |
| `sound` | cue selection and the gesture gate |
| `contract` | the Phase 01 DOM contract: every id exists, ids are unique, classes are used, no hex or literal px outside `:root` |
| `hygiene`, `contrast` | the zero-dependency rule and dead imports; WCAG contrast computed from the tokens |
| `data`, `build-data`, `wordlist` | the library's validity, the generator, and "is every word real or explained" |
| `death` | the new figure: markup present and hidden from AT, sibling of `main`, base offset in `:root`, strictly monotonic slide across all six strikes, `transform`-only transition, no looping or dash animation, no JS writer |

CI (`.github/workflows/ci.yml`) runs the suite, `node --check` on every source file,
`npm run lint`, `node scripts/check-page.mjs`, and `npm run data -- --check` once all 20
category files exist — which they now do, so that gate is live rather than skipped.

Things automated tests cannot see are collected in `docs/manual-checklist.md`, one
section per phase plus "Death figure (issue #24)". It is the project's stated way of
verifying UI, motion, audio and screen readers, and most of it is unticked — that, not
the test suite, is where the real uncertainty lives.

## Project layout

```
index.html            the whole page; every region and id it will ever need,
                      plus the two decorative svgs (#gallows, #death)
styles.css            one stylesheet — tokens in :root, then layout, then pieces
favicon.svg
src/
  main.js             entry point: loads the library, wires renderers, owns emits
  subscribe.js        the one event hub renderers subscribe to
  game/               pure logic — state machine, picker, strike order. No DOM.
  data/               GENERATED from data/words/ — never edit by hand
  render/             one module per thing on screen (gallows, word, keyboard,
                      hint, stats, announce, skeleton)
  state/              mode, persistence, the stats document
  audio/              cue selection and WebAudio synthesis
data/
  categories.json     the 20 categories with their exact word counts
  words/*.json        the authored library — one file per category, plus allowlist.txt
  seed/               the licensed frequency list and a corpus wordlist, with attribution
scripts/              build-data, vet, wordlist, check-library, seed-draft, lint,
                      check-page, blocklist.txt
test/                 node:test suites + fixtures/ for the builder + helpers/dom-stub.mjs
docs/
  motion.md           every animation that exists, with its tokens
  manual-checklist.md the manual verification list, by phase
plan/web-hangman/     overview.md and the twelve phase specs
.haruspex-request/    the autonomous run's plan, TODO, decisions and report
.github/workflows/    ci.yml only — see Known gaps
```

## Word data

`data/words/*.json` is the source of truth; `src/data/` is generated from it and is
committed so the page needs no build. The library is finished: 4,000 words, all 20
categories at target, `npm run check-library` clean.

Authoring goes: `npm run seed` writes the uncategorised candidates in frequency order
(generated, gitignored) → move entries into `data/words/<slug>.json` with a 4–9 word
gloss until the file hits its `target` → `npm run data` validates and regenerates.
Words the seed must never suggest go in `scripts/blocklist.txt`; exceptions to the
corpus wordlist go in `data/words/allowlist.txt`, each with a reason. The validator is
strict about form (`^[a-z]+$`, 3–12 characters, globally unique, category present,
exact count) and the wordlist check exists because a form-only validator can be satisfied
by inventing a compound — see the header comment in `scripts/wordlist.mjs`.

**Licence:** the game code is **MIT** (`LICENSE`). The word library is separate
work and is **CC-BY-SA-4.0**, seeded from `en_50k.txt` in
[hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords), derived from
the Google Books n-gram corpus — see `data/seed/ATTRIBUTION.md`. The categories and
glosses are original. The two licences are spelled out at the foot of `LICENSE`; the
ShareAlike obligation attaches to the library, not to the code that reads it.

## Known gaps and next steps

Roughly in the order someone should pick them up; `.haruspex-request/REPORT-coding.md`
has the full history of this run.

1. **Walk the Death checklist by eye** — the last section of
   `docs/manual-checklist.md`. Confirm one inch of slide per miss and none at strike 0,
   no horizontal scrollbar or reflow at 360×740, 700×900, 900×800, 1100×900, 1440×900,
   that `z-index: -1` keeps his strokes behind the masthead controls and keys at the two
   scaled-down widths, that reduced motion snaps rather than slides, that dark mode and
   forced colours keep him legible, and that a screen reader says nothing about him.
2. **Tune the offsets if they read badly.** `test/death.test.mjs` asserts only that they
   decrease, so `80/60/44/30/15/0%` is free to change — keep the last at `0%`, not
   negative, or he clips at the viewport edge. Also check `--death-top: 104px` against
   real masthead heights (measured 101px unwrapped, 87px wrapped; breakpoint overrides
   96px and inherited).
3. **Decide the `:has()` baseline.** Either document the no-`:has()` degradation or add a
   small JS writer later.
4. **Read the glosses.** All 4,000 of them. `docs/verification.md` calls this the
   largest gap in the record: a validator can prove a word is well-formed, never
   that its gloss is true.
5. ~~Fix the recent-words duplication~~ — found by the verification walk and fixed
   in the same commit: a repeated word now moves to the front instead of taking a
   second slot.
6. **Walk the checklist in Firefox and Safari.** One engine has been tested, and
   `:has()`, `aspect-ratio` and `conic-gradient` all have real engine histories.
7. **Listen to it, and try a screen reader.** All ten sound checks are unverified,
   and the announcements look correct in the DOM, which is not the same as NVDA
   reading them well.
8. Close issue #24 — the Death figure it asked for is shipped, walked and recorded.
