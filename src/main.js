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
import { getMode, toggleMode, subscribe as onModeChange } from './state/mode.js';
import { paintHint } from './render/hint.js';
import { sentenceFor, announce } from './render/announce.js';
import {
  cueFor,
  isEnabled as soundEnabled,
  isPreferred,
  setEnabled as setSoundEnabled,
  toggleEnabled as toggleSound,
  armGestureGate,
} from './audio/sound.js';
import * as synth from './audio/synth.js';
import * as store from './state/store.js';
import {
  paintStats,
  paintPips,
  attachChipBehaviour,
  attachReset,
} from './render/stats.js';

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

  // The hint reads the mode alongside the model, so it is the one renderer that
  // needs both streams. main.js is where the two meet.
  subscribe((event) => paintHint(getMode(), event.current), 'hint');
  onModeChange((mode) => paintHint(mode, game ? game.current() : null));

  // Registered last on purpose: the sentence describes the board the other
  // handlers have just painted.
  subscribe((event) => announce(sentenceFor(event, getMode())), 'announce');

  // Order does not matter here: every handler runs in the same task, so the cue
  // lands with the visual change either way.
  subscribe((event) => {
    if (!soundEnabled()) return;
    const cue = cueFor(event);
    if (cue) synth.play(cue);
  }, 'sound');

  // Record, then paint: the round that just ended must already be in the strip by
  // the time it is drawn. A start repaints too, so the pips and the counters are
  // right for the new round.
  subscribe((event) => {
    if (event.kind === 'guess' && event.current.status !== 'playing') {
      store.recordRound(event);
    }
    paintStats();
    paintPips(event.current.strikesMade);
  }, 'stats');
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

// A round's hint state is fixed when the word is drawn, so switching modes
// mid-round would silently reveal or hide the category partway through. Starting
// a new word is the honest option, and the button's title says so.
const modeToggle = document.getElementById('mode-toggle');

function syncModeButton(mode) {
  const hard = mode === 'hard';
  modeToggle.setAttribute('aria-pressed', String(hard));
  modeToggle.setAttribute(
    'aria-label',
    hard ? 'Hard mode, on. Starts a new word.' : 'Hard mode, off. Starts a new word.'
  );
}

// A bare href="#keyboard" only moves the sequential focus navigation starting
// point, because the region is a div. Focusing the first key is what a keyboard
// player actually wants.
const keyboardRegion = document.getElementById('keyboard');

document.getElementById('skip-keyboard').addEventListener('click', (event) => {
  event.preventDefault();
  // The first live key is the useful target. When the round has ended every key
  // is disabled and cannot take focus, so the region itself is the fallback —
  // without it the skip link silently does nothing exactly when a player has
  // least idea where they are.
  const first = keyboardRegion.querySelector('.key:not(:disabled)') ?? keyboardRegion;
  first.focus();
  // Keep the hash in sync so the link still does something without JS.
  history.replaceState(null, '', '#keyboard');
});

modeToggle.addEventListener('click', () => {
  const changed = toggleMode();
  syncModeButton(getMode());
  if (changed && game) startRound();
});

// aria-pressed reflects the stored preference, not whether a sound is currently
// possible: before the first gesture the preference is on while nothing is audible.
const soundToggle = document.getElementById('sound-toggle');

function syncSoundButton() {
  const on = isPreferred();
  soundToggle.setAttribute('aria-pressed', String(on));
  soundToggle.title = on ? 'Sound on' : 'Sound off';
  soundToggle.setAttribute(
    'aria-label',
    on ? 'Sound, on. Mute the game cues.' : 'Sound, off. Unmute the game cues.'
  );
}

soundToggle.addEventListener('click', () => {
  toggleSound();
  syncSoundButton();
});

// The gate must be registered before the keyboard's own keydown listener: both
// listen on window, and if the gate runs second the first typed letter unlocks
// audio only after its cue was already skipped.
armGestureGate();

// Built whether or not there are words, so the control is inspectable on a
// checkout where the library is still being authored.
buildKeyboard(submitGuess);
attachPhysicalKeyboard(submitGuess);
syncModeButton(getMode());
syncSoundButton();
paintHint(getMode(), null);
attachChipBehaviour();
attachReset(store.resetStats);
paintStats();
paintPips(0);

// __hangman is the game itself, so __hangman.guess('e') repaints the board exactly
// as a click does; __hangmanInfo carries the constants.
window.__hangman = game && {
  ...game,
  guess: submitGuess,
  start: () => game.start().then((current) => {
    emit({ kind: 'start', current });
    return current;
  }),
};
window.__hangmanInfo = { MAX_STRIKES, STRIKE_PARTS };
