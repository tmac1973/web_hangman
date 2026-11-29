// Which mode the game is in. Deliberately not in src/game/: the machine is
// mode-agnostic, so its tests stay valid for both modes and there is one code
// path through a round.
//
// Mode changes are SETTINGS changes and travel on this module's own subscribe,
// never on src/subscribe.js's game-event stream. main.js is the only place the
// two meet.
//
// The value lives in the shared hangman.v1 document rather than its own key. A
// first read of a pre-Phase-10 install still finds hangman.mode, because store.js
// migrates it; this module does not know or care.

import { read, write } from './store.js';

const MODES = ['normal', 'hard'];

let current = decode(read().mode);
const handlers = new Set();

function decode(value) {
  return MODES.includes(value) ? value : 'normal';
}

export function getMode() {
  return current;
}

export function isHard() {
  return current === 'hard';
}

/** @returns {boolean} whether anything changed */
export function setMode(mode) {
  if (!MODES.includes(mode)) {
    throw new TypeError(`unknown mode: ${mode}`);
  }
  if (mode === current) return false;

  current = mode;
  write({ mode });
  for (const fn of handlers) {
    try {
      fn(mode);
    } catch (error) {
      console.error('mode: a subscriber threw', error);
    }
  }
  return true;
}

export function toggleMode() {
  return setMode(current === 'hard' ? 'normal' : 'hard');
}

/**
 * @param {(mode: string) => void} fn
 * @returns {() => void}
 */
export function subscribe(fn) {
  handlers.add(fn);
  return () => handlers.delete(fn);
}

export { MODES };
