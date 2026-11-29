// The wiring. main.js is the only file that calls game.guess or game.start, and
// the only one that emits; every renderer subscribes here. Nothing in src/render/
// imports anything in src/game/, so a phase can add a renderer without touching
// another.

import { createGame } from './game/machine.js';
import { drawWord } from './game/picker.js';
import { MAX_STRIKES, STRIKE_PARTS } from './game/strikes.js';
import { subscribe, emit } from './subscribe.js';
import { setStrikes } from './render/gallows.js';
import { paintTiles, revealAll, setRevealLine, resetWord } from './render/word.js';
import {
  buildKeyboard,
  paintKey,
  flashKey,
  setDisabled as setKeysDisabled,
  resetAll as resetKeys,
  attachPhysicalKeyboard,
} from './render/keyboard.js';

document.body.dataset.phase = 'loading';

const playAgain = document.getElementById('play-again');

// src/data/ is generated from the hand-authored library, which is written over
// the whole of Phase 02. A dynamic import keeps the engine usable on a checkout
// where that work is still in progress, instead of failing the page at load.
let game = null;

// The renderers subscribe whether or not there are words yet, so the page is
// wired and verifiable on a checkout where the library is still being authored.
wireRenderers();

try {
  const index = await import('./data/index.js');
  if (index.TOTAL_WORDS > 0) {
    game = createGame({ index, drawWord });
    startRound();
  } else {
    console.warn('The word library is empty. Run `npm run data`.');
  }
} catch (error) {
  console.warn(
    'No word library yet, so there is no round to play. Generate one with ' +
      '`npm run data` after authoring data/words/. ' +
      `(${error.message})`
  );
}

/**
 * One handler for the board. It reads only the display model on the event, never
 * the game, which is what keeps src/render/ free of src/game.
 */
function wireRenderers() {
  subscribe((event) => {
    const current = event.current;
    // An empty library leaves no round to render; stay in the loading phase
    // rather than reporting a status the game never reached.
    if (!current) return;

    if (event.kind === 'start') resetWord(current);
    else {
      paintTiles(current);
      revealAll(current);
      setRevealLine(current);
    }
    setStrikes(current.partsVisible);
    setPhase(current.status);
    playAgain.hidden = current.status === 'playing';
  }, 'board');

  // A second subscription, to prove the hub fans one event out to independent
  // renderers: the keyboard knows nothing about the board handler above.
  subscribe((event) => {
    if (event.kind === 'start') {
      resetKeys();
      return;
    }
    paintKey(event.letter, event.outcome);
    setKeysDisabled(event.current.status !== 'playing');
  }, 'keyboard');
}

function setPhase(status) {
  document.body.dataset.phase = status;
}

function startRound() {
  game
    .start()
    .then((current) => emit({ kind: 'start', current }))
    .catch((error) => console.error('Could not start a round:', error));
}

/**
 * The single path a letter takes into the game, from a button in Phase 06 or a
 * physical key. Returns the result so callers can react to it.
 */
export function submitGuess(letter) {
  if (!game) return null;
  const result = game.guess(letter);
  emit({ kind: 'guess', ...result });
  return result;
}

playAgain.addEventListener('click', startRound);

// Built whether or not there are words, so the control is inspectable on a
// checkout where the library is still being authored.
buildKeyboard(submitGuess);
attachPhysicalKeyboard(submitGuess);

// The console stays the interface until the keyboard lands in Phase 06.
// __hangman is the game itself, so __hangman.guess('e') repaints the board the
// same way a click will; __hangmanInfo carries the constants.
window.__hangman = game && {
  ...game,
  guess: submitGuess,
  start: () => game.start().then((current) => {
    emit({ kind: 'start', current });
    return current;
  }),
};
window.__hangmanInfo = { MAX_STRIKES, STRIKE_PARTS };
