# Contributing

## The one rule: no dependencies

This project builds with nothing. No bundler, no transpiler, no framework, no
dev dependency — `package.json` has no `dependencies` or `devDependencies`
sections at all, and CI fails the build if `package-lock.json` or
`node_modules/` appears anywhere in the tree. The reason is not austerity. The
source in this repository is byte-for-byte what the browser runs, so a reader
can open `src/game/machine.js` on GitHub and read the exact code that executes.
A build step would put something between those two facts.

Node's own standard library is fair game and is what the scripts and tests use.
If you think a package would help, the change is still expected to work without
it.

## Adding or changing a word

The library lives in `data/words/<category>.json`: a JSON array of
`{ "w": "otter", "g": "a sleek river mammal that swims on its back" }` objects,
one file per category. `src/data/` is generated from it — never edit those
modules by hand.

A word must be a bare lowercase noun that a player can reason about. The
validator (`scripts/vet.mjs`) enforces `^[a-z]+$` and 3–12 characters on the
word, and 4–9 words on the gloss, which must not contain the word itself and
must be ASCII. It also enforces global uniqueness, so a word cannot appear in
two categories. Beyond what a script can check, the word should be one concept:
no plurals, no proper nouns, no inflected verb forms, no single letters.
Hyphenated compounds are banned outright rather than closed up — `long-sighted`
stays out rather than becoming `longsighted`, because inventing a compound to
satisfy `^[a-z]+$` is how a quota gets filled with non-words. If a category is
short of its target, the fix is to find a real word that belongs there.

`npm run check-library` looks every word up in a 416,000-word corpus list and
reports anything it has never seen, so a form check alone cannot smuggle in an
invention. The legitimate exceptions are in `data/words/allowlist.txt`, one per
line with a reason; adding to that list is a reviewable act, not a way to
silence a warning. It also flags spelling twins (`mollusc`/`mollusk`) that are
different strings but one concept.

File order is not enforced. Eleven categories are alphabetical by `w`; nine are
grouped by sub-theme instead, so `wigeon` is followed by `pintail` rather than
by `woodlark`. Put a new word beside a neighbour that reads sensibly.

After editing, run `npm run data` to regenerate `src/data/` and commit both.
`npm run data -- --check` validates without writing, and CI runs that, so
forgetting to regenerate fails the build rather than shipping stale data.

## Running the checks

```
npm test                     # 258 tests, under a second
npm run lint                 # source hygiene and page structure
npm run data -- --check      # validate the library; never writes
npm run check-library        # counts, vet and wordlist in one command
npm run serve                # a static server on :8000
```

Serve the folder rather than opening `index.html` from disk: the page is ES
modules, and a browser refuses to load them over `file://`.

Every phase of `plan/web-hangman/` ends with a checklist in
`docs/manual-checklist.md`. Changes to layout, contrast, motion or the keyboard
should be walked against the relevant section by eye before you open a pull
request, because those are the properties unit tests here cannot reach.
