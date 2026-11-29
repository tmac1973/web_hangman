// The spoken form of the game. One polite live region, one sentence per event,
// replaced rather than appended — a screen reader must never be asked to read a
// transcript of the round.
//
// This is the source of truth for the word's state, which is why the tiles are
// aria-hidden (Phase 05): twelve empty boxes read aloud is worse than none.

import { hintCategory } from './hint.js';

const liveEl = document.getElementById('live');

/** Both forms, not a suffix: "letter"/"letters" takes an s, "guess"/"guesses" an
 * es, and there is no rule worth deriving that from. Counts stay digits — a word
 * list would need a name for every length up to the library's longest entry. */
function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

/** "3", "3 and 8", "1, 4 and 9" — no Oxford comma, which reads as a pause. */
function list(items) {
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Characters of the answer still hidden — never distinct letters. */
function remaining(current) {
  return current.masked.filter((entry) => !entry.shown).length;
}

/**
 * @param {{kind: string, outcome?: string, letter?: string, positions?: number[],
 *          current: object}} event
 * @param {'normal'|'hard'} mode
 * @returns {string|null} the sentence, or null when nothing should be spoken
 */
export function sentenceFor(event, mode) {
  const current = event.current;
  if (!current || !current.word) return null;

  // Checked before the status, so a key pressed after the round is over stays
  // silent rather than reading the result out again.
  if (event.kind === 'guess' && (event.outcome === 'repeat' || event.outcome === 'ignored')) {
    return null;
  }

  // The end of a round outranks the guess that caused it: the sixth miss is
  // "Out of guesses", not "T is not in the word. 0 guesses left."
  if (current.status === 'won' || current.status === 'lost') {
    const opener = current.status === 'won' ? 'Correct.' : 'Out of guesses.';
    return `${opener} The word was ${current.word} — ${current.gloss}.`;
  }

  if (event.kind === 'start') {
    const name = hintCategory(mode, current);
    const category = name ? `Category: ${name}.` : 'Category hidden.';
    return `New word. ${category} ${plural(current.word.length, 'letter', 'letters')}, ${plural(current.strikesLeft, 'guess', 'guesses')}.`;
  }

  const letter = event.letter.toUpperCase();

  if (event.outcome === 'hit') {
    const where = event.positions.length === 1
      ? `position ${event.positions[0]}`
      : `positions ${list(event.positions)}`;
    const left = remaining(current);
    // "1 letter remains" — the verb agrees with the count, which a suffix rule
    // would have missed.
    return `${letter} is in the word, ${where}. ${plural(left, 'letter', 'letters')} ${left === 1 ? 'remains' : 'remain'}.`;
  }

  // strikesLeft is never 0 here: a sixth miss sets status to 'lost', which the
  // branch above already returned for. So this always reports one to five.
  return `${letter} is not in the word. ${plural(current.strikesLeft, 'guess', 'guesses')} left.`;
}

/**
 * Write one sentence to the live region. Identical text is not re-announced by
 * most screen readers, so the region is cleared and rewritten on a later task.
 */
export function announce(sentence) {
  if (!sentence) return;
  liveEl.textContent = '';
  // A microtask is not enough: readers coalesce changes made inside the same
  // rendering update, so this waits for a task boundary.
  setTimeout(() => {
    liveEl.textContent = sentence;
  }, 0);
}
