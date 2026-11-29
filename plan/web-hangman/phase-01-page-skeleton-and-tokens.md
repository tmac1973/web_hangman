# Phase 01 — Page skeleton, DOM contract & design tokens

## Goal

One static page that renders the full layout with placeholder content at every
viewport width, plus two things every later phase builds against: the **DOM
contract** (every region and element id the game will ever need, created now) and
the **token layer** (every colour, length and timing value, pinned now). No game
logic, no data, no SVG figure yet.

## Depends on

Nothing. This is the first phase.

## Design decisions

- **Single `index.html`, single `styles.css`, ES modules under `src/`.** No
  bundler, no framework, no runtime dependencies. The repo source is what the
  browser runs.
- **The whole DOM contract is created here, empty.** Later phases fill these
  regions and may add descendant ids inside their own region (the svg groups in
  Phase 04, the generated keys and chips in Phases 06 and 10), but no later phase
  adds a new top-level region or a new id outside one it already owns. The
  contract ids are:

  | Id | Region | Filled by |
  |---|---|---|
  | `#app-title` | `header > h1` | this phase |
  | `#header-controls` | `header` control group (empty) | Phase 07, Phase 09 |
  | `#pips` | `header` strike pips (empty) | Phase 10 |
  | `#gallows-panel` | `main.stage` left column | Phase 04 |
  | `#gallows` | the inline `<svg>` inside it | Phase 04 |
  | `#word-panel` | `main.stage` right column | Phase 05 |
  | `#category-hint` | hint chip above the word | Phase 07 |
  | `#word-tiles` | tile container | Phase 05 |
  | `#word-meta` | reveal line under the word | Phase 05 |
  | `#play-again` | button, hidden until a round ends | Phase 05 |
  | `#keyboard` | keyboard container (empty) | Phase 06 |
  | `#statusbar` | `footer` stats strip (empty) | Phase 10 |
  | `#chip-popover` | shared gloss popover, hidden by default | Phase 10 |
  | `#live` | `role="status"` live region, visually hidden | Phase 08 |
  | `#skeleton` | loading skeleton overlay | Phase 11 |
  | `#error-panel` | failure panel, hidden by default | Phase 11 |
  | `#skip-keyboard` | skip link, visible on focus | Phase 08 |

- **Two `<body>` state attributes, introduced by the phases that need them.**
  `data-phase` (`loading | playing | won | lost | error`) is written only by
  `src/main.js` — Phase 01 sets it to `loading`, Phase 05 updates it from
  `current().status`, Phase 11 adds `error`. `data-mode` (`normal | hard`) is
  written only by Phase 07. `data-strikes` lives on the `#gallows` svg only, set
  by Phase 04. Other `data-*` attributes exist on generated children inside a
  single renderer (`data-shown` and `data-revealed` on tiles, `data-state` and
  `data-pressed` on keys, `data-length` on `#word-tiles`) and no renderer reads
  another's.
- **Desktop-first grid.** Two columns at ≥900px (gallows left, word + keyboard
  right), one column below, inside a `100dvh` frame so the game never scrolls.
- **Tokens before rules.** No component may hard-code a literal colour, length
  or duration; everything resolves to a `:root` custom property.
- **System font stack only.** No webfonts, so first paint is not gated on a
  network request. Display character comes from weight, size and tracking.

## The palette

Pinned now so no later phase invents a hex value. Ratios are against the
background they sit on and all meet WCAG 2.2 AA.

| Token | Light | Dark | Use | Ratio |
|---|---|---|---|---|
| `--paper` | `#f7f6f3` | `#14151a` | page background | — |
| `--panel` | `#ffffff` | `#1b1d24` | card background | — |
| `--ink` | `#1b1b1b` | `#eceae4` | body text, gallows frame | 15.9:1 / 15.2:1 |
| `--ink-soft` | `#6d6a64` | `#9a978f` | labels, figure strokes | 5.0:1 / 6.3:1 |
| `--rule` | `#d9d5cc` | `#2e313a` | hairlines, blank underlines | non-text |
| `--accent` | `#2f6f4f` | `#57b98a` | correct letters, focus ring, hit keys | 5.5:1 / 7.6:1 |
| `--danger` | `#b4402f` | `#e2685a` | sixth part, lost reveal | 5.2:1 / 5.5:1 |

One more pair the table did not list, added by the Phase 08 audit: **text painted
on the accent fill** (`--panel` on `--accent`) is **5.99:1 light, 6.98:1 dark** —
buttons, the skip link, a hit key. It passes because `--panel` inverts with the
scheme. A fixed colour does not work for this pair: `--accent` is dark in the
light scheme (luminance 0.13) and bright in the dark one (0.39), so no single
value clears 4.5:1 against both.

`test/contrast.test.mjs` computes every ratio above from the tokens with the WCAG
2.2 formula, so the table cannot drift out of date silently. It also fails any rule
that dims text with a fractional `opacity`, which composites with the background
and quietly breaks the ratio the token appears to satisfy.

Ratios are measured against `--paper` in each scheme and all clear WCAG 2.2 AA
(4.5:1 text, 3:1 non-text).

## The scale

- **Spacing** `--s-1: 4px` · `--s-2: 8px` · `--s-3: 12px` · `--s-4: 16px` ·
  `--s-5: 24px` · `--s-6: 32px` · `--s-7: 48px` · `--s-8: 64px`.
- **Radii** `--r-sm: 4px` · `--r-md: 8px` · `--r-lg: 14px`.
- **Easings** `--ease-out-soft: cubic-bezier(.22,.61,.36,1)` ·
  `--ease-in-out-soft: cubic-bezier(.65,.05,.36,1)` ·
  `--ease-spring: cubic-bezier(.34,1.56,.64,1)`.
- **Durations** `--t-fast: 120ms` · `--t-med: 240ms` · `--t-slow: 420ms` ·
  `--stagger: 80ms` (the delay between two shapes of one limb, and between the
  part draw-in and the pip fill). Every *transitional* animation is at most
  `--t-slow`. The one exception is the gallows idle sway, a deliberate 2s looping
  ambient motion (Phase 04).
- **Component dimensions** `--key-size: 52px` · `--key-gap: 8px` ·
  (Phase 04 adds a second kind of custom property: `--r1…--r6` on `#gallows`,
  per-instance reveal switches set by `data-strikes` rather than design tokens.
  They are declared and consumed entirely inside the gallows rules.)
  `--key-min: 44px` · `--tile-w: 44px` · `--tile-h: 56px` ·
  `--stroke-w: 3px` · `--gallows-w: 240px` · `--gallows-h: 300px`.
- **Key state colours** idle text `--ink` on `--panel` · hit text `--accent` on a
  12% `--accent` tint · miss text `--ink-soft` on a 6% `--rule` tint, with a 1px
  `--rule` diagonal mark drawn across the key. Miss keys are never dimmed by
  opacity — the letter on them is meaningful text and must hold 4.5:1, which an
  alpha fade would break (Phase 06).
- **Type scale** `--fs-display: clamp(28px, 3.2vw, 44px)` weight 700 tracking
  −0.02em · `--fs-title: 20px`/600 · `--fs-body: 16px`/400 ·
  `--fs-label: 13px`/600 tracking 0.06em uppercase ·
  `--fs-blank: clamp(20px, 2.4vw, 32px)` weight 500 in `--font-mono`.
  `test/contract.test.mjs` fails if any `var()` in the stylesheet is undeclared.

## Tasks

1. Create `index.html`: `<!doctype html>`, `<title>` "Hangman", meta
   description, `theme-color` for both schemes, and every region and id in the
   DOM-contract table above, each containing placeholder text except the empty
   containers. `<script type="module" src="./src/main.js">` with a **relative**
   path so the page works under a subdirectory.
2. Create `src/main.js`: set `document.body.dataset.phase = 'loading'` and
   nothing else. No version logging, no imports.
3. Create `styles.css`:
   a. A short modern reset — `box-sizing: border-box`, margin zeroing,
      `-webkit-font-smoothing: antialiased`, `text-wrap: balance` on headings,
      `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }`.
   b. `:root` with every token from the two tables above.
   c. `@media (prefers-color-scheme: dark)` redefining only the seven colour
      tokens.
   d. The grid for the five regions, `min-height: 100dvh`, `overflow: hidden` on
      the frame, and a `@media (max-width: 899px)` single-column fallback.
      *(Corrected in Phase 06: this said "keeps the keyboard at `--key-min`",
      which ten keys make impossible below ~540px. The query now only tightens
      `--key-gap`; key size is fluid.)*
   e. The type scale, with `.visually-hidden` for `#live`.
4. Temporarily outline every region with `1px solid var(--rule)` and confirm no
   region overflows at the five canonical viewports: **360×740, 700×900,
   900×800, 1100×900, 1440×900** (plus 3840×2160 once, for vector crispness).
   Every later phase that needs a layout check uses this list.
5. Create `package.json` with no dependencies and two scripts: `serve` →
   `python3 -m http.server`, `test` → `node --test test/`. Phase 02 adds `data`.
6. Add `docs/manual-checklist.md` with a "Layout" section listing those five
   viewports. Later phases append their own sections.
7. Update `README.md`: what the project is, how to serve it (`npm run serve`,
   which runs `python3 -m http.server` from the repo root), and the directory
   layout this phase establishes.

## Files

- `index.html`, `styles.css`, `src/main.js`, `package.json`,
  `docs/manual-checklist.md` (new)
- `README.md` (edit)

## Verification / done when

- Serving the repo root shows all seventeen contract ids present in the DOM, in
  the right arrangement, with no console errors.
- Nothing scrolls vertically at 1440×900; nothing is clipped at 360×740.
- A grep for hex colours outside the `:root` and dark-mode blocks returns
  nothing; a grep for `px` in the component sections returns nothing that is not
  a token definition.
- Switching the OS to dark mode recolours the page with no layout change.
- Opening `index.html` directly from disk works for Phase 01, which imports no
  modules. From Phase 03 onward the page has `import` statements, and browsers
  block ES modules over `file://` (CORS, opaque origin), so it must be served —
  `npm run serve` is one command.

## Not in this phase

Game state, word data, the gallows SVG, the keyboard, sound, stats, and ARIA
semantics beyond the `#live` placeholder element.
