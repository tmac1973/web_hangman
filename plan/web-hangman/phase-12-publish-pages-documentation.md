# Phase 12 — Publish to GitHub Pages & document the project

## Goal

The game is live at a public URL, the repo reads like a portfolio piece, and the
manual checklist has been walked end to end with its results recorded.

## Depends on

- All previous phases. Pages publishes whatever is in the repo, so the generated
  data modules from Phase 02 must be committed and the polish of Phase 11 in.

## Design decisions

- **No build step in CI.** The workflow copies static files with
  `actions/upload-pages-artifact`; there is nothing to compile. The only CI jobs
  are the Node test suite and the data validator.
- **Generated data is committed.** `src/data/` is checked in, so Pages serves the
  same bytes the tests validated and a reader can browse the word library on
  GitHub.
- **Pages from `main`**, published on push, with the environment set to
  `github-pages`, giving the stable URL
  `https://tmac1973.github.io/web_hangman/`.
- **The artifact list is explicit and allow-listed**, so the plan folder, the
  seed data and the docs never go public by accident.
- **Paths must be prefix-safe.** The site lives under `/web_hangman/`, so every
  module and asset reference is relative (`./src/main.js`), never root-absolute.

## Tasks

1. Add `.github/workflows/ci.yml`: on push and pull request, `actions/checkout`,
   `actions/setup-node` with `node-version: '22'`, then
   `npm run data -- --check` and `npm test`. The `--check` flag validates the
   committed library and fails if `src/data/` no longer matches `data/`, so CI
   never rewrites files and Pages serves exactly the bytes the tests validated.
   No dependency install step — there are no dependencies.
2. Add `.github/workflows/pages.yml`: on push to `main`, the same Node setup for
   `npm run data -- --check` as a gate, then `actions/upload-pages-artifact` with an
   explicit file list — `index.html`, `favicon.svg`, `styles.css`, `src/**`,
   `LICENSE` — and `actions/deploy-pages` targeting the `github-pages`
   environment. Nothing else is published: not `.git`, `data/`, `scripts/`,
   `test/`, `docs/`, `plan/` or `README.md`.
3. Audit every URL in `index.html` and the modules for prefix safety; convert any
   root-absolute path to relative.
4. Enable Pages for the repository (`gh api repos/tmac1973/web_hangman/pages` to
   check, the repo settings UI or `gh api` to create), push, and confirm the
   deploy goes green.
5. Add `favicon.svg` — the gallows frame at 24×24 in `--ink` on transparent — and
   complete the meta block: description, `theme-color` for both schemes, and
   `twitter:card` set to `summary`.
6. Rewrite `README.md`: what it is, how to play, the mode rules, the live URL,
   how to run it locally (`npm run serve`), how to regenerate the word data
   (`npm run data`), the directory tree, the test command, the `## Data licence`
   attribution from Phase 02, and a "How it's built" section stating the
   zero-dependency, zero-build rule.
7. Add `LICENSE` (MIT, Tim MacDonald, 2026) and `CONTRIBUTING.md` of three
   paragraphs: the no-dependency rule, how to add a word, and how to run the
   checks.
8. Walk `docs/manual-checklist.md` top to bottom on the latest Chrome, Firefox
   and Safari, at desktop and phone widths. Record browser versions, viewport
   sizes, date and every result in `docs/verification.md`. Fix each failure and
   re-run; where a failure cannot be fixed, record it under a `## Known issues`
   heading with the reason and the phase that would close it. A failure may only
   be left unfixed if it is a browser bug or a non-goal.
9. Check each success criterion in `plan/web-hangman/overview.md` against the
   live site and mark it met in `docs/verification.md`, or record the gap under
   `## Known issues` with the phase that closes it. For the design-quality
   criterion, take a screenshot at each of the five canonical viewports, commit
   them under `docs/screenshots/`, and review them against the overview's fixed
   list (one accent colour, one type pairing, consistent optical spacing,
   line-art only, no default browser control visible), recording each as pass or
   fail.
10. Add `CHANGELOG.md` with a `1.0.0` entry describing the shipped game.

## Files

- `.github/workflows/ci.yml`, `.github/workflows/pages.yml` (new)
- `favicon.svg`, `LICENSE`, `CONTRIBUTING.md`, `CHANGELOG.md` (new)
- `docs/verification.md` (new)
- `README.md` (rewrite)
- `index.html` (edit — meta block, favicon)

## Verification / done when

- A push to `main` turns both workflows green and the live URL serves the game
  with no 404s in the network tab and no console errors. **Met.** Pages deployed
  on the first push after `pages.yml` merged; every runtime asset returns 200 and
  `data/`, `scripts/`, `test/`, `docs/` and `plan/` all return 404.
- The live site works from the Pages prefix URL: modules load, words draw, and
  words from all 20 categories are reachable. **Met.**
- `npm test` and `npm run data -- --check` pass in CI on a clean checkout with no
  cache, and neither rewrites a tracked file. **Met** — 258 tests, 0 skipped.
- The published artifact contains no `data/`, `scripts/`, `test/`, `docs/` or
  `plan/` paths — verified by listing the artifact in CI. **Met**, and the
  workflow also greps the staged tree so the allow-list is checked not trusted.
- The README lets a stranger run the project locally in under two minutes.
  **Met** — one command, `npm run serve`.
- `docs/verification.md` records every checklist item on three browsers with a
  date, and every remaining failure sits under `## Known issues` with a reason.
  **Partly met — the deviation.** Chromium 158 is recorded with measurements and
  screenshots; Firefox and Safari were not available, so they are recorded as
  untested rather than passed. 36 of 112 items are ticked.
- Each overview success criterion is marked met, or its gap is written down with
  the phase that would close it. **Met** — table in `docs/verification.md`, with
  the design-quality criterion failing at 3840×2160 only.
- Each of the five canonical viewports has a committed screenshot reviewed against
  the overview's design list. **Met**, plus one at 3840×2160.

## Deviations and findings

- **Task 3 needed no work** — every reference was already relative.
- **Task 5 was already done** — `favicon.svg` and the meta block existed from
  Phase 01; only `twitter:card` was missing.
- **The walkthrough covers one engine, not three.** The plan assumed all three
  were reachable. They were not, and the honest record says so.
- **Five findings**, in `docs/verification.md`: the recent-words duplication
  (a real bug, needs a fix), the keyboard 105px below the fold at 360×740, the
  layout stretching at 3840×2160, Death's box overlapping a 12-letter word's
  x-range at 900px with only a 17px vertical gap saving it, and Death sitting
  flush against the viewport edge at strike 6.
- **Three measurement traps hit on the way**, all worth remembering: reading a
  `getBoundingClientRect()` during a transition returns the in-flight value, so
  Death's position was stale until the slide settled; comparing only x-ranges
  reported a collision that does not exist; and extrapolating a 12-letter word
  from an 8-letter tile pitch ignored that tiles size themselves from `--n`.

## Not in this phase

Analytics, custom domains, and PWA/offline support — the last is a non-goal.
