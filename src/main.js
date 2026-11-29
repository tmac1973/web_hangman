// Phase 03: the game exists but nothing renders it yet. This creates a round and
// exposes the engine on the console so play can be driven by hand until Phase 04
// and Phase 05 put it on screen.
//
// data-phase stays at the 'loading' value Phase 01 set; Phase 05 is what updates
// it from the machine's status.

import { createGame } from './game/machine.js';
import { drawWord } from './game/picker.js';
import { MAX_STRIKES, STRIKE_PARTS } from './game/strikes.js';
import { setStrikes } from './render/gallows.js';

document.body.dataset.phase = 'loading';

// src/data/ is generated from the hand-authored library, which is written over
// the whole of Phase 02. A dynamic import keeps the engine usable on a checkout
// where that work is still in progress, instead of failing the page at load.
let game = null;

try {
  const index = await import('./data/index.js');
  if (index.TOTAL_WORDS > 0) {
    game = createGame({ index, drawWord });

    // Until Phase 05 adds the subscription hub, the gallows is driven from here.
    const paint = () => setStrikes(game.current().partsVisible);
    game.start().then(paint).catch((error) => console.error('Could not start a round:', error));

    const guess = game.guess;
    game.guess = (letter) => {
      const result = guess(letter);
      paint();
      return result;
    };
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

// Temporary interface, replaced by the renderers in Phase 05.
window.__hangman = game;
window.__hangmanInfo = { MAX_STRIKES, STRIKE_PARTS };
