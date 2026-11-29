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
