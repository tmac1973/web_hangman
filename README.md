# web_hangman

A single-page hangman game for the browser, built as a showcase piece: hand-drawn
SVG line-art, a curated library of 4,000 words across 20 categories, normal and
hard modes, and an onscreen keyboard mirrored by the physical one.

## Playing

Guess letters one at a time. A correct letter drops into the word; a wrong one
draws a body part on the gallows. Six wrong guesses ends the round.

- **Normal mode** names the word's category the whole round.
- **Hard mode** hides it until the round ends. That is the only difference.

Switching modes starts a new word, so a round's hint never changes mid-play.
Both the onscreen keys and typing on your keyboard work, and they stay in sync.

## Running it locally

There is no build step and no dependencies.

```sh
npm run serve      # python3 -m http.server from the repo root
```

Then open <http://localhost:8000>. Once the page imports modules (Phase 03
onward) it must be served rather than opened from disk, because browsers block
ES modules over `file://`.

```sh
npm test           # node --test, logic and data validation
```

## Layout

```
index.html            the whole page; every region and id it will ever need
styles.css            one stylesheet — tokens in :root, then layout, then pieces
favicon.svg
src/
  main.js             entry point: creates the game, wires the renderers
  game/               pure logic — state machine, word picker, strike order
  data/               generated word modules (see scripts/build-data.mjs)
  render/             one module per thing on screen, each subscribing to events
  state/              mode and persistence
  audio/              WebAudio cue synthesis
data/
  categories.json     the 20 categories and their word counts
  words/*.json        the authored word library — one file per category
  seed/               the licensed frequency list the library was seeded from
scripts/              authoring tools: seed draft, validator, data build
test/                 node:test suites
docs/                 manual checklist and release verification
plan/                 the project overview and 12-phase implementation plan
```

## Regenerating the word data

`data/words/*.json` is the source of truth; `src/data/` is generated from it.

```sh
npm run data                 # validate and emit src/data/
npm run data -- --check      # validate only, and fail if src/data/ is stale
```

The build fails on any word that is not `a–z`, outside 3–12 characters,
duplicated anywhere, or whose gloss breaks the rules.

## Data licence

The word library was seeded from `en_50k.txt` in
[hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords), a
frequency list derived from the Google Books n-gram corpus, licensed
**CC-BY-SA-4.0**. See `data/seed/ATTRIBUTION.md`. The categories and glosses are
original work.

## How it's built

No framework, no bundler, no runtime dependencies — plain ES modules, inline SVG
and WebAudio. The source in this repo is what the browser runs; CI publishes it
without compiling anything. The one codegen script is an authoring tool that
turns hand-edited JSON into committed modules, and CI only checks that it is
up to date.

The design constraints worth knowing before contributing are in
[`plan/web-hangman/overview.md`](plan/web-hangman/overview.md).

## Status

Built in the twelve phases under `plan/web-hangman/`. Phase 01 — the page
skeleton, DOM contract and design tokens — is done; the game logic and art come
next.

## Licence

MIT. See [LICENSE](LICENSE), added in Phase 12.
