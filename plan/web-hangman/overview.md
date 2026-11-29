# web_hangman — Project Overview

A single-page browser hangman game, built as a portfolio-grade showcase piece:
hand-drawn-feeling SVG line-art, a large curated word library organised by
category, an onscreen keyboard mirrored by the physical one, and a UI polished
enough to be the thing people remember.

Repo: `tmac1973/web_hangman` (public, GitHub Pages). Currently empty apart from
`README.md` and `.gitignore` — everything below is greenfield.

## Problem

Most web hangman games are either throwaway toys with a hard-coded list of fifty
words and clip-art graphics, or textbook exercises in a framework. There is no
version that feels *designed*: one where the word library is rich enough that a
good player never sees the same word twice in a week, where the gallows art is
drawn rather than pasted in, and where every interaction — tapping a key, missing
a letter, losing — has a considered response.

The gap this project closes is craft, not features. The game itself is one the
player already knows; the value is entirely in how it looks, sounds and behaves.

## Goals

1. **One page, one click to play.** No sign-in, no menus, no loading screen. A
   static skeleton frame paints immediately and the first guess is possible
   within two seconds of opening the page.
2. **A genuinely large curated library.** 20 categories, 130–280 words each,
   exactly 4,000 words total. Every entry is a common, guessable, lowercase a–z
   word — no proper nouns, no obscure fillers, no padding.
3. **Category hints that define the difficulty.** Normal mode names the category;
   hard mode does not. That is the only difference between the modes. Switching
   modes starts a new word, so a round's hint state never changes mid-play.
4. **SVG as the medium, not an image tag.** The gallows and figure are inline SVG
   built from paths, so they animate, scale to any viewport, respond to
   `prefers-reduced-motion`, and inherit the page's colour tokens.
5. **An onscreen keyboard that is the primary control**, fully mirrored by
   physical typing, with used letters visibly marked so the player never has to
   remember what they have tried.
6. **Polish as a deliverable.** Motion, sound, typography, empty and error
   states, focus order, and screen-reader announcements are all in scope and
   specified, not left to the end.
7. **Zero build step.** Plain ES modules and static files; the source in the
   repo is what the browser runs, and CI publishes it without compiling. The one
   codegen script (`npm run data`) is an authoring tool that turns hand-edited
   JSON into committed modules — it is not a build, and the page never runs it.
   CI runs it in `--check` mode only, so it never rewrites what gets published.

## Non-goals (v1)

Deliberately excluded, so they cannot creep in:

- Accounts, profiles, or any server backend — there is no server.
- Global or per-category leaderboards, and any multiplayer or versus mode.
- Shareable result cards or generated images.
- Player-authored or imported word lists.
- Translations and localisation of UI strings.
- PWA manifest, offline install, and service workers.
- Word *difficulty tiers*: hard mode changes the hint, never the word pool.
- Multi-word answers, phrases, hyphens and apostrophes — every answer is a
  single a–z word, so no Space key is needed.
- Mobile-specific layouts. The page is desktop-first and must remain usable and
  unclipped at narrow widths, but small screens are not the design target.

## Primary user flow

1. The player opens the page. A line-art gallows stands empty, blanks are laid
   out for an unseen word, the category chip reads the category name (normal
   mode), and the onscreen keyboard waits. A fresh random word was chosen on
   load.
2. The player taps a letter — or types it. The key depresses and marks itself
   used; a soft click plays. Correct letters drop into their blanks with a
   short settle; incorrect ones cost a strike: one body part draws itself in,
   the strike pips tick down, a low cue sounds.
3. The player keeps going. The category hint stays visible the whole time in
   normal mode. In hard mode it is absent from the start, and the reveal at the
   end names it.
4. **Win** — the last missing letter lands, the figure is never finished, the
   word settles, a one-line gloss appears, and a win cue plays.
   **Lose** — the sixth strike completes the figure, the whole word reveals in
   the danger colour, and the gloss appears.
5. The player presses **Play again**. A new random word is drawn, the gallows
   clears, the keyboard resets, and the round counter and streak update.
6. A mode toggle switches between normal and hard; the choice is remembered.

## Key constraints

- **No build, no framework, no dependencies at runtime.** ES modules, inline
  SVG, WebAudio synthesis. `python3 -m http.server` or GitHub Pages is a
  complete deployment.
- **Static hosting only.** Everything ships in the repo: code, word data,
  styles. No API calls at play time, so the game works with no network beyond
  the initial page load.
- **The word data is the long pole.** 4,000 words each with a 4–9 word gloss is
  4,000 authored lines. It is produced by a scripted seed-and-vet pipeline over a
  licensed public frequency list, then categorised and trimmed by hand — not
  typed from scratch.
- **Single-page DOM budget.** The whole game is one document; the keyboard,
  gallows and blanks are persistent nodes that change state, not nodes that are
  rebuilt per guess.
- **Accessibility is a constraint on the design, not an addition to it.** Full
  keyboard play, visible focus, ARIA live announcements of every state change,
  `prefers-reduced-motion` and high-contrast support, and hit targets that clear
  the WCAG 2.5.8 AA minimum of 24px at every viewport and reach 44px from about
  540px up. The original 44px-at-every-width target is geometrically impossible:
  ten keys is the widest QWERTY row, and 10 × 44px plus nine gaps needs 476px
  against a 328px content box at 360px. Keys are therefore fluid — see
  `phase-06-onscreen-keyboard.md`.
- **Local persistence only**, through `localStorage`; it must degrade to a
  working game when storage is blocked.

## Success criteria

- A player can start a game and make their first guess within two seconds of the
  page opening, with no interaction other than the URL.
- Across 2,000 random draws, no word appears more than twice and all 20
  categories appear, and no word is one a literate adult could not reasonably
  guess.
- Every word validates: single token, `^[a-z]+$`, 3–12 characters, unique across
  the whole pool, gloss of 4–9 words, category present in the category list, and
  every category at its exact target. The validator exits non-zero on violation.
- The game is fully playable with the keyboard alone, and its state is correctly
  announced to a screen reader: word length, category where allowed, which
  letters have been tried and whether each was in the word, and guesses remaining.
- The gallows, figure, blanks and keyboard are crisp at any viewport width from
  360px to 4K: nothing clipped at any of the five widths in the Phase 01
  checklist, and no vertical scrolling at the desktop widths.
- With `prefers-reduced-motion: reduce`, every animation is replaced by an
  instant state change, and nothing is lost.
- Sound is never a requirement: the game is fully legible muted, and no audio
  plays before the first user gesture.
- The page loads and plays from GitHub Pages at
  `https://tmac1973.github.io/web_hangman/` with no console errors.
- The design reads as deliberate rather than assembled. This is judged, not
  measured: Phase 11's density and typography passes plus a screenshot review of
  the five canonical viewports in Phase 12, recorded in `docs/verification.md`
  against a fixed list — one accent colour, one type pairing, consistent optical
  spacing, line-art only, no default browser control visible anywhere.

## Decisions

| # | Question | Decision |
|---|---|---|
| 1 | What is this game mainly for? | Portfolio-grade showcase piece — maximum craft over feature count. |
| 2 | How is it built and run? | Vanilla JS + ES modules, zero build, no framework or runtime deps. |
| 3 | How big is the word set? | ~4,000 words: ~15–20 categories × 150–300 words, curated by hand. Resolved during planning to 20 categories of 130–280, exactly 4,000 — see Phase 02, which is authoritative. |
| 4 | Core rules? | Classic 6 strikes, one gallows body part per wrong guess; repeat letters free. |
| 5 | How is the word obtained? | Always random from the whole pool; the player never picks a category. |
| 6 | What separates hard mode? | Just the hint — no category shown. Same pool, same 6 strikes. |
| 7 | Deployment target? | GitHub Pages from `main`, published by a workflow. |
| 8 | Persistence? | `localStorage`: wins/losses, streak, mode preference, last few words. |
| 9 | Device target? | Desktop-first; must stay usable and unclipped at narrow widths. |
| 10 | Sound? | Light WebAudio-synthesised cues with a mute toggle; nothing before first gesture. **On by default** (settled in Phase 09 — the gesture gate, not the flag, is what keeps the first load quiet). |
| 11 | Physical keyboard? | Both, fully mirrored — typing equals tapping, keys show used state, focusable. |
| 12 | Visual direction? | Minimal editorial line-art: line-art gallows, whitespace, one accent colour. |
| 13 | Answer format? | Single words, `a–z` only. No phrases, hyphens, apostrophes or Space key. |
| 14 | How are the words produced? | Scripted seed from a public frequency list + automated vetting + manual trim. |
| 15 | End of round? | Reveal word + category + one-line gloss, then a Play again button. |
| 16 | Where do definitions come from? | One curated 4–9 word gloss per word, authored alongside the word list. |
| 17 | Accessibility / localisation? | Strong a11y (keyboard, ARIA live, reduced motion, high contrast); English only. Hit targets revised during Phase 06 from "44px" to fluid — 24px AA floor at 360px, 52px on desktop — because ten 44px keys cannot fit a 360px viewport. |
| 18 | Explicit non-goals? | Accounts, backend, leaderboards, multiplayer, share cards, custom lists, translations, PWA. |

### Decisions made while planning the phases

| # | Question | Decision |
|---|---|---|
| 19 | How does the data reach the page? | JSON authored in `data/`, compiled to per-category ES modules, imported lazily. |
| 20 | How is the code organised? | A pure state machine plus renderers subscribing to one hub in `src/subscribe.js`. |
| 21 | How is it tested? | `node:test` for logic and data, a written manual checklist for UI, motion, audio and screen readers. Zero dependencies. |
| 22 | Keyboard layout? | QWERTY, mirroring the physical board. |
| 23 | Where does the seed come from? | `hermitdave/FrequencyWords` `en_50k.txt` (CC-BY-SA-4.0), vendored with attribution. |
| 24 | How is the gallows animated? | One inline svg, named groups, CSS stroke-dash draw-in keyed off `data-strikes`. |
| 25 | Styling and type? | One `styles.css` with a pinned token layer; system font stack, no webfonts. |
| 26 | Stats on screen? | A compact footer strip plus five recent-word chips, and strike pips in the header. |
| 27 | Who names the categories? | The plan fixes all 20 with exact counts, in Phase 02. |
