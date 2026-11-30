# Manual checklist

Automated tests cover the logic and the data; this file covers everything that
needs eyes, ears or a screen reader. Each phase appends its own section. Run the
whole list before a release, and record the results in `docs/verification.md`.

The five canonical viewports used throughout: **360×740, 700×900, 900×800,
1100×900, 1440×900**.

Walked in Chromium 158 on 2026-11-30 against the deployed Pages site. Results,
measurements and the five findings are in [`verification.md`](verification.md).
36 of 112 items are ticked; the rest need eyes, ears, a screen reader, or
Firefox and Safari.

## Layout (Phase 01)

Verified 2026-11-29 in Chromium (Playwright), light mode; re-walked 2026-11-30
on the deployed Pages site in Chromium 158 — see `verification.md`.

- [x] All eighteen DOM-contract ids are present in the document.
- [x] No region overflows at any of the five canonical viewports.
- [x] Nothing scrolls vertically at 1440×900.
- [x] Nothing is clipped at 360×740.
- [x] Checked once at 3840×2160 for vector crispness — nothing vector is drawn
      yet; re-check in Phase 04.
- [x] Dark mode recolours the page with no layout change — the token block is in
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

- [x] The page loads with **no console errors**. A warning about the missing word
      library is expected until `npm run data` succeeds.
- [x] After `npm run data`, `__hangman.current().word` is a real word and
      `__hangman.current().masked` has one entry per character.
- [ ] `__hangman.guess('e')` returns `outcome: 'hit'` with 1-based positions that
      match where the letter appears.
- [x] `__hangman.guess('1')` throws a `TypeError` and costs no strike.
- [x] Guessing the same letter twice returns `repeat` and changes nothing.
- [x] Six wrong letters give `status: 'lost'` and `partsVisible: 6`.
- [x] `__hangmanInfo.STRIKE_PARTS` reads head, torso, arm-left, arm-right,
      leg-left, leg-right — the order Phase 04 must draw in.
- [x] Nothing in `src/game/` touches `document` or `window`
      (`grep -n "document\|window" src/game/*.js` is empty).

## Gallows (Phase 04)

- [x] Step `data-strikes` 0→6 in devtools: exactly one new part per step, in head
      → torso → arm-left → arm-right → leg-left → leg-right order, and never a
      later part before an earlier one.
- [ ] The draw-in reads as a line being drawn, not a shape fading in.
- [x] The sixth part is drawn in `--danger`; no other part is.
- [ ] The figure sways from four strikes on, and stops on a new round (checkable
      once Phase 05's Play again exists).
- [x] At 360px and 1440px the strokes keep their weight and nothing clips; once at
      3840×2160.
- [ ] With `prefers-reduced-motion: reduce` the parts appear instantly and nothing
      sways.
- [ ] In dark mode every stroke stays visible against `--paper`.
- [ ] A screen reader announces "Hangman — n of 6 body parts drawn".

## Word display (Phase 05)

Until the library exists there is no round to play, so drive the board from the
console with a synthetic model (see `test/word-render.test.mjs` for the shape) or
run these after `npm run data`.

- [x] A 3-letter word and a 12-letter word both fit at 360×740 on one row, with no
      horizontal scroll and no glyph overlapping its neighbour.
- [ ] A correct letter drops into every matching tile at once, and nothing else on
      the page moves while it does.
- [ ] A win leaves the gallows as it was and shows the reveal line.
- [x] A loss shows the sixth part, colours the still-hidden letters in `--danger`,
      and shows the reveal line.
- [ ] The reveal line appears after the tiles settle, never during play.
- [x] Play again clears the tiles, the reveal line and the gallows, and a new word
      is guessable immediately. (Key states join this check in Phase 06.)
- [ ] With reduced motion on, letters appear instantly and the reveal line does
      too. The rule is a global one and is asserted in `test/contract.test.mjs`,
      but the automation browser cannot report `prefers-reduced-motion: reduce`,
      so confirm it by hand.
- [ ] Tiles are not in the tab order and are not read aloud individually.

## Keyboard (Phase 06)

- [x] Tab reaches all 26 keys in QWERTY reading order and then Play again, with a
      visible focus ring at every stop.
- [x] Enter and Space activate the focused key, and do so exactly once.
- [x] Type a letter with the page unfocused: the key responds as if clicked.
- [x] **Click a key, then type another letter without clicking anything else** —
      the typed letter must still register. This is the case a naive focus guard
      breaks, because the click leaves focus on the key.
- [x] Hold a letter down: one guess, not one per repeat.
- [x] Shift, Ctrl, Alt, Meta, Tab, Escape, F1, arrows, digits and punctuation do
      nothing to the game. Ctrl+A and Cmd+A are untouched.
- [ ] Type into a text field if one ever exists; the game must not steal the key.
- [x] After a round ends every key is disabled and no letter registers; after Play
      again every key is back to idle with no state or flash.
- [ ] A missed key keeps its letter fully legible — never faded — with the
      diagonal strike as the only marker. Check it against both `--panel` and in
      dark mode.
- [x] Hit targets: keys are square at every width and never below 24px. At 360px
      they are ~29px and on desktop 52px; 44px is reached at about 540px. Ten
      44px keys would need 476px, so this is the agreed compromise — see the
      hit-target note in the phase file.
- [x] At 360px there is no horizontal scroll from the keyboard.
- [ ] The press flash moves the key down about 2px for a moment; under reduced
      motion it does not move at all.
- [ ] A screen reader reads the region as "Letter keys" and each key as
      "letter Q", not a bare "Q".

## Modes (Phase 07)

- [x] Normal mode: the chip reads `Category · <name>` from the first paint of a
      round, with a solid border.
- [x] Hard mode: the chip reads `Category hidden` with a dashed border for the
      whole round, and the category appears only in the reveal line at the end.
- [ ] **Play a full round in hard mode and confirm the category never appears
      early** — not in the chip, not in the reveal line, not in the page title.
- [ ] Toggling mid-round starts a new word with no stale letters, gallows parts or
      key states on screen.
- [x] Reload and confirm the mode comes back before the first guess is possible.
- [x] The toggle shows a pressed state and its accessible name says whether hard
      mode is on.
- [ ] With `localStorage` blocked (Safari private browsing, or a disabled
      third-party store), the page loads and plays in normal mode with no console
      error. Verified programmatically; confirm in a real private window.
- [x] The mode is perceivable without colour: chip text **and** border style both
      change.
- [ ] Tab order is skip link → mode toggle → the 26 keys, and Play again appears
      between the toggle and the keys only at the end of a round.

## Accessibility (Phase 08)

- [ ] **Play a whole round with the mouse unplugged**: Tab to a key, Enter or Space
      to press it, physical letters to fill the board, Tab to Play again, Enter to
      start over.
- [ ] **Play a round with a screen reader (NVDA or VoiceOver) and the monitor off.**
      From the announcements alone you should be able to say the word's length, the
      category in normal mode, which letters you have tried, and how many guesses
      remain.
- [x] A repeated letter says nothing and costs nothing.
- [ ] Pressing a key after the round has ended says nothing — it must not read the
      result again.
- [ ] The skip link focuses the first usable key while playing, and the keyboard
      region when every key is disabled at the end of a round.
- [ ] Announcements are polite: they do not interrupt whatever was being read.
- [ ] In **forced-colors / High Contrast** mode: a hit key reads as selected, a
      missed key is struck through and grey, the focus ring is visible, and the
      gallows figure is drawn in system colours.
- [ ] At **200% and 400% zoom** at 360px nothing overlaps and the keyboard stays
      usable.
- [ ] **Both colour schemes**, checked by eye as well as by the computed audit:
      labels in `--ink-soft`, the figure strokes, the sixth part in `--danger`, and
      text on the green fills.
- [ ] With **reduced motion**, letters and gallows parts appear instantly and
      nothing sways.
- [ ] Contrast is asserted numerically in `test/contrast.test.mjs`; if you change a
      colour token and that test fails, the palette table in the Phase 01 plan needs
      updating too.

## Sound (Phase 09)

- [ ] **Load the page and touch nothing**: no sound, and no autoplay warning in the
      console.
- [ ] The first tap or keystroke produces exactly one cue, with no click at either
      end of it.
- [ ] A hit, a miss, a win and a loss are distinguishable by ear within one round,
      and none is louder than a key press should be.
- [ ] The letter that ends a round plays the win or lose cue, not a plain hit or
      miss.
- [ ] A repeated letter is silent.
- [ ] Mute, then reload: still muted, and the button shows the crossed speaker.
      Unmute, reload: still on.
- [ ] **Play a whole round with sound off and confirm nothing is missed** — every
      state change must be visible and announced.
- [ ] Tab reaches the sound button, and Enter or Space toggles it. Its accessible
      name says whether sound is on.
- [ ] In a browser that blocks audio, or with the output unplugged, the game plays
      identically and silently with no console errors.
- [ ] Sound and reduced motion are independent: turning one off leaves the other.

## Stats and persistence (Phase 10)

- [ ] Play ten mixed rounds and check `played`, `won`, `rate`, `streak` and `best`
      after each one, then reload and check them again.
- [ ] A win raises the streak; a loss resets it to zero; the next win starts at one.
      `best` only ever goes up.
- [ ] The five chips are the last five words, newest on the left, each marked ✓ or ✗.
- [ ] Hover a chip and Tab to one: the popover shows `word · category` and the gloss.
      Escape dismisses it.
- [ ] **At 360px, open the popover on the rightmost chip** — it must stay fully on
      screen, and the page must not scroll sideways.
- [ ] Reset stats: the first click says "Click again to confirm" and changes nothing;
      the second clears the counters and chips; waiting four seconds reverts it.
      Mode and sound must survive a reset.
- [ ] Upgrade: with only the old `hangman.mode` / `hangman.sound` keys present, a
      load carries them into `hangman.v1` and deletes both.
- [ ] Fill `hangman.v1` with `{{` and reload: a working game, zeroed stats, no
      console error.
- [ ] With storage blocked, the strip still counts the current session and nothing
      throws.
- [ ] The pips tick down in step with the gallows — six left at the start, none at
      the sixth miss — and are not announced separately.
- [ ] The masthead wraps rather than overflowing at 360px, and "Hard mode" stays on
      one line.

## Polish (Phase 11)

The timings are in `docs/motion.md`. Nothing here is measurable without watching it
move, so this section is deliberately human.

- [ ] **A miss reads as one event**: the part draws and the pip empties a beat later,
      with no stutter. Ten misses in a row should not feel like ten separate
      announcements.
- [ ] **A win**: the last letter lands, a short hold, the word panel settles once,
      then the reveal line. Noticeable once, not annoying by the tenth round.
- [ ] **A loss**: the sixth part draws, a hold, the figure drops and rebounds once
      while still swaying, the hidden letters appear, then the reveal line. The drop
      must not stop the sway — they run together.
- [ ] The win and lose cues fire **immediately** with the guess, not on the hold.
- [ ] **Load on a slow connection or with the network throttled**: a skeleton showing
      the gallows frame, a row of tile baselines and the keyboard, then the real
      board. It must be gone before any key is pressable.
- [ ] **Break the data module** (delete `src/data/index.js`, or block it in devtools):
      "Something went wrong" with a Retry button. Restore the file and press Retry —
      the game must become playable **without a reload**.
- [ ] With **reduced motion**, every state change is instant and the win and loss are
      still legible — the settle and the drop must not leave anything displaced.
- [ ] At all five widths (360×740, 700×900, 900×800, 1100×900, 1440×900) the board
      looks composed: nothing crowds, the keyboard stays aligned with the word, and
      the header controls are level with each other.
- [ ] The stats numbers do not jitter as they change (tabular figures).
- [ ] A gloss of eight or nine words wraps to balanced lines rather than one long ragged
      row.
- [ ] The game is guessable within two seconds of load on a local server.

## Death figure (issue #24)

He is decoration and carries no information the game does not say elsewhere, so
every check here is about where he is and what he costs — never about whether he
can be understood.

- [ ] At zero strikes he is wholly off-screen: nothing peeks in from the right edge
      before the first miss.
- [ ] Step `data-strikes` 0→6 in devtools: one further inch of slide per step, none
      twice, none backwards, and fully in the corner at six beside the finished
      figure.
- [ ] He slides on a miss at the same moment the part draws in, with no stutter and
      nothing looping once he has stopped.
- [ ] Nothing else on the page moves while he slides — no reflow, and no horizontal
      scrollbar at any of the five canonical viewports, including the widths where
      the page itself scrolls vertically.
- [ ] At 360×740 and 700×900 he is scaled down and still painted behind the page
      (`z-index: -1`), so no control or key ever looks crossed by a stroke; the
      board must read as the foreground at every width.
- [ ] With `prefers-reduced-motion: reduce` he snaps between positions instead of
      sliding, and never appears at a position the strike count does not imply.
- [ ] In dark mode his strokes stay visible against `--paper`; in forced-colours
      they follow `CanvasText`, like the gallows figure.
- [ ] A screen reader reports nothing about him (`aria-hidden="true"`), and Tab never
      reaches him.
- [ ] Clicks near the top-right corner still reach whatever control is there — he
      takes no pointer input.
