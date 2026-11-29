# Phase 09 — Sound: WebAudio cues and mute

## Goal

Small synthesised cues that confirm an action without ever being required for it,
a mute toggle that persists, and strict silence until the player interacts.

## Depends on

- Phase 01 — `#header-controls` exists and the button tokens are set.
- Phase 03 — the result `outcome` values are what select a cue.
- Phase 05 — the hub, so cues fire from the same event stream as the visuals.
- Phase 06 — the keyboard is the control the player presses first, so the gesture
  gate must already be in place when keys start working. This phase does not
  import from it: the gate is a `window`-level listener.
- Phase 07 — `src/state/persist.js` stores the preference, and
  `#header-controls` holds the button.

## Design decisions

- **WebAudio synthesis only, no audio files.** Every cue is a short oscillator
  envelope, so there is nothing to download, licence or preload.
- **Four cues**, each under 200ms and quiet:
  `hit` — a two-note rise; `miss` — one low detuned tone; `win` — a three-note
  arpeggio; `lose` — a descending pair. No loops, no ambient bed.
- **The cue comes from `status`, not only `outcome`.** A guess whose result leaves
  `status: 'won'` or `'lost'` plays `win`/`lose` instead of `hit`/`miss`, so the
  final letter lands with the right weight. `repeat` and `ignored` play nothing.
- **The `AudioContext` is created lazily on the first user gesture**, never at
  load, so no autoplay warning appears and nothing sounds unprompted.
- **Sound is additive.** If `AudioContext` is unavailable or a call throws, the
  module disables itself silently and the game is unaffected.
- **Sound is ON by default**, with a visible mute control. The overview's flow
  assumes a click on the first guess, and a showcase piece that is silent until
  opted into feels broken. The first gesture gate still means nothing plays
  before the player touches the page.

## Tasks

1. Implement `src/audio/synth.js`: a lazily-created context, a shared
   `envelope({ freq, freqEnd, type, gain, ms })` helper, and `play(name)` for the
   four cues. All ramps use `linearRampToValueAtTime` / `setTargetAtTime` so
   nothing clicks at either end.
2. Implement `src/audio/sound.js`: the one-shot gesture gate (`pointerdown` or
   `keydown` on `window`), the enabled flag at `hangman.sound` through
   `persist.js` (default `true`), `isEnabled()` and `setEnabled(bool)`, and
   `cueFor(event)` — a pure function mapping an event to a cue name or `null`, so
   the mapping is testable without an AudioContext.
3. Add the mute button to `#header-controls`: a toggle labelled "Sound",
   `aria-pressed` reflecting the enabled state, with an inline SVG speaker glyph
   that changes on state. This completes the accessible-name audit Phase 08 left
   open for this control.
4. Register a hub handler in `main.js`: `if (sound.isEnabled()) synth.play(cueFor(event))`.
5. Style the mute button's two states and align it with the mode toggle in the
   control group.
6. Add `test/sound.test.mjs` for `cueFor`: `hit` while playing → `hit`; a `hit`
   that wins → `win`; a `miss` that loses → `lose`; `repeat` and `ignored` →
   `null`; a `start` event → `null`.
7. Append a "Sound" section to `docs/manual-checklist.md`: silence on load before
   any interaction, a cue on the first tap, mute persistence across reload, and
   the game fully legible with sound off.

## Files

- `src/audio/synth.js`, `src/audio/sound.js` (new)
- `test/sound.test.mjs` (new)
- `index.html` (edit — mute button)
- `styles.css` (edit — mute button states)
- `src/main.js` (edit)
- `docs/manual-checklist.md` (edit)

## Verification / done when

- Loading the page produces no autoplay warning and no sound; the first tap
  produces exactly one cue with no click at either end.
- A hit, a miss, a win and a loss are distinguishable by ear within one round,
  and none is louder than a key press should be.
- Muting and unmuting both survive a reload.
- With audio blocked, the game plays identically and silently, no errors.
- A repeated letter is silent.
- `cueFor` tests pass in Node.

## Not in this phase

Music, and any coupling of sound to reduced-motion — they are independent
settings.
