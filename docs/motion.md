# Motion

Every transitional movement in the game, with its timings. If an animation is not
on this page, it does not exist.

No rule outside `:root` carries a literal duration or distance. Everything below is
a token.

## Tokens

| Token | Value | Used for |
|---|---|---|
| `--t-fast` | `120ms` | key press, key state, colour |
| `--t-med` | `240ms` | letter drop, pip fill, reveal line, settle |
| `--t-slow` | `420ms` | gallows part draw-in, lose drop, Death's slide |
| `--stagger` | `80ms` | second shape of one element |
| `--hold-win` | `240ms` | delay before the win settle |
| `--hold-lose` | `320ms` | delay before the lose flourish |
| `--settle-scale` | `1.02` | win word-panel settle |
| `--sway-displace` | `6px` | lose drop displacement |
| `--sway-period` | `2s` | idle sway loop |
| `--sway-angle` | `1.2deg` | idle sway travel |
| `--figure-origin` | `176px 50px` | pivot, the end of the rope |
| `--death-off` | `100%` base | Death's horizontal offset: wholly off-screen at strike 0, `0%` at the sixth, one step per `data-strikes` value |

Holds are delays, not durations, and are excluded from the 420ms ceiling. The idle
sway is the only loop and the only thing longer than 420ms; it is ambient, not
transitional.

## The four timelines

### Correct guess

| Step | Property | Timing |
|---|---|---|
| Key press echo | `transform` | `--t-fast`, JS |
| Letter drop | `opacity`, `transform` | `--t-med` `--ease-spring`, overlapping |
| Key state colour | `background`, `color`, `border-color` | `--t-fast` |

Total ≈ 300ms. The three overlap: nothing waits on anything.

### Miss

| Step | Property | Timing |
|---|---|---|
| Key press echo | `transform` | `--t-fast`, JS |
| Part draws in | `stroke-dashoffset` | `--t-slow` `--ease-out-soft` |
| Death leans in | `transform` translateX | `--t-slow` `--ease-out-soft` |
| Pip empties | `background` | `--t-med`, delayed `--stagger` |

The pip waits so the eye goes to the gallows first. Death runs on the same beat as
the part: one figure drawing, another arriving, both from `data-strikes` alone. He
is a slide, not a loop — see the idle sway below, which stays the only repeated
motion in the app.

### Win

| Step | Property | Timing |
|---|---|---|
| Final letter drops | `opacity`, `transform` | `--t-med` |
| Hold | — | `--hold-win` |
| Word panel settles | `transform` scale to `--settle-scale` | `--t-med` `--ease-spring` |
| Reveal line fades up | `opacity`, `transform` | `--t-med`, delayed `--hold-win + --t-med` |

### Lose

| Step | Property | Timing |
|---|---|---|
| Sixth part draws | `stroke-dashoffset` | `--t-slow` |
| Hold | — | `--hold-lose` |
| Figure drops and settles | `transform` translateY, damped | `--t-slow`, delayed `--hold-lose` |
| Hidden letters appear | `opacity` (in `--danger`) | `--t-med`, delayed `--hold-lose` |
| Reveal line fades up | `opacity`, `transform` | `--t-med`, delayed `--hold-lose + --t-med` |

## Two things the original script could not do

**The drop and the sway cannot share an element.** Both animate `transform`, and
CSS replaces rather than composes a property across two animations — the second
would cancel the first outright. The figure is therefore nested: `#figure-drop`
carries the lose `translateY`, `.figure` inside it keeps the idle `rotate`, and the
two compose through the transform hierarchy. This is the "one behaviour, not two"
the plan asked for, implemented as two elements.

**The cue is not delayed.** The plan put the `win` cue on the hold beat. Audio
feedback delayed by 240ms reads as lag, and lag is the one thing audio cannot
afford: the cue fires on the event, immediately, while the visual flourish holds.
The hold then belongs to the eye, not the ear.

## Rules

- Only `transform` and `opacity` animate. Never `width`, `height`, `top`, `left` or
  `margin` — the page must not reflow during play.
- `data-phase` on `<body>` is the only page-level end-state hook:
  `loading | playing | won | lost | error`, written only by `src/main.js`.
- The only JS timer that drives anything visual is the key press flash, which is an
  input echo rather than a transition.
- With `prefers-reduced-motion: reduce` every duration and delay is zeroed by one
  global rule, and `data-phase` still carries the state, so nothing depends on
  motion to be understood.
