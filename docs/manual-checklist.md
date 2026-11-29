# Manual checklist

Automated tests cover the logic and the data; this file covers everything that
needs eyes, ears or a screen reader. Each phase appends its own section. Run the
whole list before a release, and record the results in `docs/verification.md`.

The five canonical viewports used throughout: **360×740, 700×900, 900×800,
1100×900, 1440×900**.

## Layout (Phase 01)

Verified 2026-11-29 in Chromium (Playwright), light mode.

- [x] All seventeen DOM-contract ids are present in the document.
- [x] No region overflows at any of the five canonical viewports.
- [x] Nothing scrolls vertically at 1440×900.
- [x] Nothing is clipped at 360×740.
- [ ] Checked once at 3840×2160 for vector crispness — nothing vector is drawn
      yet; re-check in Phase 04.
- [ ] Dark mode recolours the page with no layout change — the token block is in
      place, but the test browser reports `prefers-color-scheme: light` and
      cannot be switched from automation. Check manually.
- [x] The page renders correctly served from the repo root, with no console
      errors. (From Phase 03 the page imports modules, so `file://` will not
      work — always use `npm run serve`.)
- [x] No hex colour appears outside the `:root` and dark-mode token blocks.

## Word data (Phase 02)

The pipeline is automated; what needs a human is the judgement in the library
itself. Run these once `data/words/` is complete, when the three skipped tests
in `test/data.test.mjs` start running.

- [ ] Every category reads as a coherent group — no word that makes a player
      guess a different category than the one it sits in.
- [ ] Spot-check 20 random words for guessability: could a literate adult reasonably
      get them? `npm run data` proves they are valid, not that they are fair.
- [ ] Read 20 random glosses: accurate, no circular definition, no word repeated
      from its own entry.
- [ ] No proper noun slipped through the blocklist (place names, brand names,
      given names).
- [ ] `npm run data` reports 4,000 words and `npm run data -- --check` passes on
      a clean checkout.
- [ ] `data/seed/ATTRIBUTION.md` still matches the file actually vendored —
      same source, same commit, same licence.

## Game engine (Phase 03)

Nothing to look at yet — the engine has no interface. These are console checks.
Serve with `npm run serve` and open the page; `window.__hangman` is the game, and
is `null` until the library is generated.

- [ ] The page loads with **no console errors**. A warning about the missing word
      library is expected until `npm run data` succeeds.
- [ ] After `npm run data`, `__hangman.current().word` is a real word and
      `__hangman.current().masked` has one entry per character.
- [ ] `__hangman.guess('e')` returns `outcome: 'hit'` with 1-based positions that
      match where the letter appears.
- [ ] `__hangman.guess('1')` throws a `TypeError` and costs no strike.
- [ ] Guessing the same letter twice returns `repeat` and changes nothing.
- [ ] Six wrong letters give `status: 'lost'` and `partsVisible: 6`.
- [ ] `__hangmanInfo.STRIKE_PARTS` reads head, torso, arm-left, arm-right,
      leg-left, leg-right — the order Phase 04 must draw in.
- [ ] Nothing in `src/game/` touches `document` or `window`
      (`grep -n "document\|window" src/game/*.js` is empty).

## Gallows (Phase 04)

- [ ] Step `data-strikes` 0→6 in devtools: exactly one new part per step, in head
      → torso → arm-left → arm-right → leg-left → leg-right order, and never a
      later part before an earlier one.
- [ ] The draw-in reads as a line being drawn, not a shape fading in.
- [ ] The sixth part is drawn in `--danger`; no other part is.
- [ ] The figure sways from four strikes on, and stops on a new round (checkable
      once Phase 05's Play again exists).
- [ ] At 360px and 1440px the strokes keep their weight and nothing clips; once at
      3840×2160.
- [ ] With `prefers-reduced-motion: reduce` the parts appear instantly and nothing
      sways.
- [ ] In dark mode every stroke stays visible against `--paper`.
- [ ] A screen reader announces "Hangman — n of 6 body parts drawn".
