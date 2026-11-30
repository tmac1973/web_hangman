# Changelog

Notable changes to this project. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- The recent-words list could show the same word twice in its five slots. A
  repeated word now moves to the front, keeping its newest outcome and category,
  and `played` still counts every round. Found while walking the manual
  checklist; see finding 1 in `docs/verification.md`.

## [1.0.0] — 2026-11-30

The first release. A complete game of hangman in a single page, with no build
step and no dependencies of any kind — the source in the repository is
byte-for-byte what the browser runs.

### Added

- **The game.** Classic six-strike hangman. A word is drawn at random from the
  whole library on every round; the gallows fills left to right in the order
  `frame → rope → head → body → arms → legs`; a won round reveals the word in
  the accent colour, a lost round in red.
- **A 4,000-word library** across 20 categories, each entry a word and a short
  gloss shown when a word is revealed. Every word is validated for form
  (`^[a-z]+$`, 3–12 characters), checked for global uniqueness and
  cross-category collision, and looked up in a 416,000-word corpus list — the
  109 exceptions are recorded with a reason in `data/words/allowlist.txt`.
- **SVG line-art**, drawn as one continuous stroke per part and animated by
  `stroke-dashoffset`, so the figure is drawn rather than faded in.
- **An onscreen keyboard** mirroring the physical one: both paths run the same
  handler, keys show hit and miss states, and used keys are disabled.
- **Normal and hard modes.** Normal shows the category; hard shows nothing and
  starts a fresh word when toggled mid-round.
- **Sound** from WebAudio oscillators — no audio files — with a mute toggle,
  silent until the first gesture, and never resumed on a hidden tab.
- **Stats** — games, wins, win rate and a current streak, plus the ten most
  recent words, persisted in one versioned `localStorage` document.
- **Accessibility**: a live region announcing every guess in words, a logical
  tab order, focus-visible rings, `prefers-reduced-motion` support, a
  forced-colours block, and text contrast verified by a test rather than by eye.
- **A decorative Death figure** in the upper-right corner who slides further
  into the board as the strikes climb (issue #24). Position comes entirely from
  CSS keyed on `data-strikes`; no JavaScript writes it.
- **A loading skeleton** in static markup, revealed by a `data-phase` attribute
  set inline in the head, so it is a loading state rather than a flash.
- **CI**: three required checks — the test suite, a lint pass over page
  structure and source hygiene, and the word-data validator. A job fails if a
  dependency appears anywhere in the tree.
- **GitHub Pages** deployment from `main`, staged from an allow-list so the
  plan, seed data and internal docs are never published.
- `LICENSE` — MIT for the code, with the word library's CC-BY-SA-4.0 notice
  stated separately beneath it.

### Known issues

- The manual checklist has been walked in **Chromium 158 only**, against the
  deployed site: 36 of 112 items, recorded with measurements in
  `docs/verification.md`. Firefox and Safari are untested.
- All ten sound checks and all screen-reader checks are **unverified** —
  headless Chromium has no audio device and no AT attached.
- The recent-words list could show the same word twice, because the store appended
  without de-duplicating. Finding 1 in `docs/verification.md` — fixed in
  `[Unreleased]` above.
- At 360×740 the keyboard sits 105px below the fold; at 3840×2160 the layout
  stretches rather than centring. Findings 2 and 3.
- The 4,000 glosses have never had a human read.

## [0.0.0] — 2026-11-28

Initial skeleton: the page, the design tokens, the CI that refuses a dependency.

[Unreleased]: https://github.com/tmac1973/web_hangman/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/tmac1973/web_hangman/releases/tag/v1.0.0
[0.0.0]: https://github.com/tmac1973/web_hangman/commit/b936476
