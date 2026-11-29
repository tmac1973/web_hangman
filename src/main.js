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
import { setSkeletonLength, hideSkeleton } from './render/skeleton.js';

document.body.dataset.phase = 'loading';

const playAgain = document.getElementById('play-again');

// src/data/ is generated from the hand-authored library, which is written over
// the whole of Phase 02. A dynamic import keeps the engine usable on a checkout
// where that work is still in progress, instead of failing the page at load.
let game = null;

// The renderers subscribe whether or not there are words yet, so the page is
// wired and verifiable on a checkout where the library is still being authored.
wireRenderers();

/** Thrown when the build is incomplete rather than unreachable. */
class EmptyLibrary extends Error {}

/**
 * The one path that can fail at load: the generated data modules. Retry re-runs
 * exactly this, so a transient failure recovers without a reload.
 */
async function loadLibrary() {
  // No cache-buster. The module is already in the registry after the first
  // attempt, so Retry costs nothing, and appending a query would make the page
  // depend on the network — breaking it offline, where a reload is the point.
  const index = await import('./data/index.js');
  // The frame is in index.html so it is correct from first paint; this only sets
  // how many placeholder tiles to show, from the library's median word length.
  setSkeletonLength(index.MEDIAN_LENGTH);
  if (index.TOTAL_WORDS === 0) {
    // A distinct condition from a failed import: nothing went wrong on the
    // network, the build is incomplete. That only happens on a checkout where
    // data/words/ is still being authored, so it warns rather than failing.
    throw new EmptyLibrary();
  }
  game = createGame({ index, drawWord });
  exposeToConsole();
  startRound();
}

const errorPanel = document.getElementById('error-panel');
const errorDetail = document.getElementById('error-detail');

function showError(message) {
  document.body.dataset.phase = 'error';
  errorDetail.textContent = message;
  errorPanel.hidden = false;
}

function hideError() {
  errorPanel.hidden = true;
}

function startLoad() {
  hideError();
  document.body.dataset.phase = 'loading';
  loadLibrary().catch((error) => {
    if (error instanceof EmptyLibrary) {
      // Not a failure. This is the state of a checkout where data/words/ is
      // still being authored, and the page is meant to stay loadable there.
      console.warn('The word library is empty. Run `npm run data`.');
      // Nothing will emit a start event to clear the skeleton, so clear it here:
      // the page stays inspectable with its renderers wired and no round.
      hideSkeleton();
      return;
    }
    console.warn('Could not load the word library:', error);
    showError(
      'The word list could not be loaded. This usually means the page could not ' +
        'reach its own files — check your connection and try again.'
    );
  });
}

document.getElementById('error-retry').addEventListener('click', startLoad);

startLoad();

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
    // The first start is what ends the loading state.
    if (event.kind === 'start') hideSkeleton();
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

// Returns the promise so the console wrapper can await a real new round rather
// than reading the one still on screen.
function startRound() {
  return game
    .start()
    .then((current) => {
      emit({ kind: 'start', current });
      return current;
    })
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

// Assigned once a game exists, not at module scope: startLoad() is not awaited, so
// `game` is still null when the rest of this file finishes running. Binding it
// eagerly left __hangman null on a page that was otherwise playable.
function exposeToConsole() {
  window.__hangman = {
    ...game,
    // Through submitGuess so a console guess emits like any other and the board
    // repaints; guessing the raw game would move the state and paint nothing.
    guess: submitGuess,
    // The same path the Play again button takes, so it repaints and returns the
    // round that was just drawn rather than the one being replaced.
    start: startRound,
  };
}
window.__hangmanInfo = { MAX_STRIKES, STRIKE_PARTS };
