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

## Implementation notes

- **A suspended context is resumed, not played.** A fresh `AudioContext` can start
  `suspended`, so the obvious `if (state === 'suspended') return` would swallow the
  very first cue forever. `play` now calls `resume()` and lets the *next* cue
  through — at most one cue is lost, and nothing is queued and played late.
- **Every ramp ends at a true zero.** `setTargetAtTime` approaches its target
  asymptotically and never arrives, so releasing with it leaves a residual signal
  that clicks when the oscillator stops. The envelope attacks, sustains, then
  `linearRampToValueAtTime(0, …)`.
- **`cueFor` returns null when `current` is missing.** Without the display model
  the status is unknown, and answering a round-ending hit with a plain `hit` cue
  would be wrong; silence is the safe answer to a malformed event.
- **`isEnabled()` is `preferred && !gated`, and `isPreferred()` is the stored flag
  alone.** `aria-pressed` must reflect the preference, not audibility — before the
  first gesture sound is "on" while nothing can be heard, and a toggle showing that
  as off would be wrong.
- **The gate is armed before `attachPhysicalKeyboard`.** Both listen on `window`
  for `keydown`; registration order decides whether the first *typed* letter
  unlocks audio before its own cue is checked. A synthetic `keydown` is not a
  browser gesture, so this cannot be shown by dispatching one — `test/sound.test.mjs`
  asserts the source order instead.
- **`armGestureGate` removes both listeners on the first unlock**, so repeated
  arming cannot accumulate handlers.
- **The mute button is not a filled toggle.** "On" is the default state, and a
  filled button reads as a selection; the glyph carries the state instead, with the
  wave and the cross mutually exclusive so the difference is never colour-only.
- **The sound button's `aria-label` states the effect**, matching the mode toggle:
  "Sound, on. Mute the game cues." A bare "Sound" with `aria-pressed` is correct
  ARIA but leaves the player to infer what pressing it does.
- **Audio is additive end to end.** No `AudioContext`, a constructor that throws,
  or a `play` that throws all set a `broken` flag and disable the module silently;
  the game is unaffected. Verified in Node with an empty `window`.
- **Sound is on by default**, as decided during verification rather than in the
  interview — a showcase piece that is silent until the player opts in feels broken.
  The gesture gate is what keeps the first load quiet, not this flag. The overview's
  Q10 records the mute toggle and the gate but not the default; it is stated here.
- **Verifying the cues needed a prototype patch, not a subclass.** `osc.frequency.value`
  reads the *current* value while `setValueAtTime` schedules for the future, so an
  instrumented `start` reported 440 Hz for every note. Patching
  `frequency.setValueAtTime` showed the real frequencies and offsets. A patch applied
  after the context exists misses it entirely, since the instance keeps its own
  `createOscillator`.
