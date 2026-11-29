// The game as pure logic. No DOM, no timers, no imports outside src/game — it
// runs under `node --test` with nothing browser-like present.

import { MAX_STRIKES, STRIKE_PARTS } from './strikes.js';
import { drawWord as defaultDrawWord } from './picker.js';

const KEY_RE = /^[a-z]$/;

/**
 * 'a'..'z', or its uppercase form, in lowercase. Anything else is null.
 * Callers that must reject bad input use guess(); callers that want to ignore it
 * (a stray keystroke, a modifier) check for null.
 */
export function normalizeKey(raw) {
  if (typeof raw !== 'string' || raw.length !== 1) return null;
  const lower = raw.toLowerCase();
  return KEY_RE.test(lower) ? lower : null;
}

/**
 * @param {{
 *   index: object,
 *   rng?: () => number,
 *   drawWord?: (index: object, rng: () => number) => Promise<object>,
 * }} options `index` is only needed when drawWord is not supplied.
 */
export function createGame({ index, rng = Math.random, drawWord = defaultDrawWord } = {}) {
  let round = null;

  function freshState(drawn) {
    return {
      word: drawn.word,
      gloss: drawn.gloss,
      slug: drawn.slug,
      name: drawn.name,
      status: 'playing',
      guessed: new Set(),
      strikesMade: 0,
    };
  }

  async function start() {
    const drawn = await drawWord(index, rng);
    round = freshState(drawn);
    return current();
  }

  function guess(raw) {
    const letter = normalizeKey(raw);
    if (letter === null) {
      throw new TypeError(`guess: ${JSON.stringify(raw)} is not a single a-z letter`);
    }

    // Before the first draw resolves there is no word to guess against. main.js
    // calls start() without awaiting, so this is reachable from a fast keystroke.
    if (!round) return { outcome: 'ignored', letter, positions: [], current: current() };

    if (round.status !== 'playing') {
      return { outcome: 'ignored', letter, positions: [], current: current() };
    }

    if (round.guessed.has(letter)) {
      return { outcome: 'repeat', letter, positions: [], current: current() };
    }

    round.guessed.add(letter);

    const positions = [];
    for (let i = 0; i < round.word.length; i += 1) {
      if (round.word[i] === letter) positions.push(i + 1);
    }

    const outcome = positions.length > 0 ? 'hit' : 'miss';

    if (outcome === 'miss') round.strikesMade += 1;

    // A miss cannot complete the word and a hit cannot cost a strike, so these
    // two conditions are mutually exclusive in practice; lost is checked first
    // so the ordering is never a question.
    if (round.strikesMade >= MAX_STRIKES) round.status = 'lost';
    else if (round.guessed.size === round.word.length) round.status = 'won';

    return { outcome, letter, positions, current: current() };
  }

  function current() {
    if (!round) {
      return {
        word: null,
        gloss: null,
        slug: null,
        name: null,
        status: 'playing',
        masked: [],
        guessed: new Set(),
        strikesMade: 0,
        strikesLeft: MAX_STRIKES,
        partsVisible: 0,
      };
    }

    // shown tracks guesses only, never the round's end. Phase 05 reveals the
    // answer by styling the tiles that are still hidden, so setting shown here
    // would leave that renderer nothing to reveal.
    const masked = [...round.word].map((letter) => ({
      letter,
      shown: round.guessed.has(letter),
    }));

    return {
      word: round.word,
      gloss: round.gloss,
      slug: round.slug,
      name: round.name,
      status: round.status,
      masked,
      guessed: new Set(round.guessed),
      strikesMade: round.strikesMade,
      strikesLeft: MAX_STRIKES - round.strikesMade,
      partsVisible: Math.min(round.strikesMade, STRIKE_PARTS.length),
    };
  }

  return { start, guess, current };
}

function remainingLetters(round) {
  const left = new Set();
  for (const letter of round.word) {
    if (!round.guessed.has(letter)) left.add(letter);
  }
  return left.size;
}
