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

## ShareAlike note

CC-BY-SA-4.0 applies its ShareAlike term to *contributions within an Adaptation*.
The curated word library in `data/words/` is selected and organised out of this
seed, so if it is ever published as a standalone dataset it must be distributed
under CC-BY-SA-4.0 or a compatible licence, with this attribution intact. The
game's source code is separate work and is MIT.
