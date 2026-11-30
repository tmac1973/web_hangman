# Seed data attribution

`en_50k.txt` in this directory is the 50,000 most frequent English words, copied
from the [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords)
repository.

| | |
|---|---|
| **File** | `content/2018/en/en_50k.txt` |
| **Upstream commit** | `072bbed282316a23651aa7068c7173aa7898cf80` (2019-02-13) |
| **Fetched** | 2026-11-29 |
| **Licence** | CC-BY-SA-4.0 for content (the repository's code is MIT) |
| **Licence text** | https://creativecommons.org/licenses/by-sa/4.0/ |

The list is derived from the Google Books English n-gram corpus. Each line is a
word and its occurrence count, **space**-separated, in descending frequency
order.

## How this project uses it

The frequency list is a **seed only**. `scripts/seed-draft.mjs` filters it to a
pool of common candidate words, and the categories and glosses in
`data/words/` are written by hand. Nothing from the seed is shipped to the
browser: `src/data/` is generated from `data/words/`, not from this file.

## The wordlist

`wordlist.txt.gz` (1.2 MB compressed, 416,292 entries) is a **spell-checking
wordlist**, not the frequency seed, and it serves a different purpose: `vet.mjs`
can prove a word is well-formed but not that it is an English word, and authoring
4,000 of them from recall produced fabricated compounds.

| | |
|---|---|
| **File** | `words.txt` from [dwyl/english-words](https://github.com/dwyl/english-words) |
| **Licence** | `LICENSE.md` is the Unlicense text, public domain. The repo README states no licence and says copyright "still belongs" to the upstream source, so this is Unlicense by the file, not by an unambiguous statement. |
| **Upstream** | aggregated from a list published on Infochimps; **not** a dictionary and not morphologically derived |
| **Fetched** | 2026-11-29 |
| **Filtered** | lowercased, deduplicated, non-`^[a-z]+$` lines dropped: 466,550 → 416,292 |
| **Used by** | `scripts/wordlist.mjs`, enforced in `npm run data` |

It is a **raw aggregated word list**, not a dictionary: no definitions, no
frequency tier, no documented confidence level, and the README offers no caveats
about accuracy. It rejects the fabrications — `palmvulture`, `quailthrush`,
`blackpudding` — and also rejects 109 legitimate words, mostly loanwords:
`ciabatta`, `tiramisu`, `halloumi`, `honeyeater`. That asymmetry is why
exceptions are handled by
`data/words/allowlist.txt` with a written reason per entry, rather than by trusting
the list. The direction of the error is what matters — a false reject lands in
front of a human, a false accept would hide a fabrication.

### The alternative considered

[SCOWL](https://wordlist.aspell.net/scowl_v1-readme/) is the better-documented
source: a permissively licensed combination of twelve dictionaries and several
public-domain lists, published in **size tiers** rather than one undifferentiated
dump, where size 60 is the largest tier the author describes as "fairly confident
to contain no misspellings" and size 95 admits it contains words "not considered
valid by most people". A tiered list is the right shape for this job because the
tier states how much to trust a hit.

It is not vendored here because the word files are not published at a stable raw
URL in the v2 branch — the lists are built from source data by its own Makefile —
so vendoring it means running its build. If this check ever needs tightening, that
is the upgrade path: swap the file and keep `scripts/wordlist.mjs` unchanged.

## ShareAlike note

CC-BY-SA-4.0 applies its ShareAlike term to *contributions within an Adaptation*.
The curated word library in `data/words/` is selected and organised out of this
seed, so if it is ever published as a standalone dataset it must be distributed
under CC-BY-SA-4.0 or a compatible licence, with this attribution intact. The
game's source code is separate work and is MIT.
