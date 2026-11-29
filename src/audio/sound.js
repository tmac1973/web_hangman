// Whether the game makes a sound, and which sound an event makes.
//
// Nothing is audible until the player has interacted with the page: the browser
// will not let an AudioContext start before a gesture anyway, and waiting for one
// also means a background tab that auto-plays nothing stays quiet.

// The value lives in the shared hangman.v1 document. store.js migrates a
// pre-Phase-10 hangman.sound key on its first read, so this module never looks at
// it directly.
import { read, write } from '../state/store.js';
import * as synth from './synth.js';

// Sound is on by default. A showcase piece that is silent until the player finds
// the toggle feels broken; the gesture gate is what keeps the first load quiet,
// not this flag.
let enabled = read().sound;
let gated = true;

function unlock() {
  gated = false;
  window.removeEventListener('pointerdown', unlock);
  window.removeEventListener('keydown', unlock);
}

/** Arm the gate once. Called at load, not on first use. */
export function armGestureGate() {
  if (!gated) return;
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

export function isEnabled() {
  return enabled && !gated;
}

/** The stored preference alone, ignoring the gate. */
export function isPreferred() {
  return enabled;
}

export function setEnabled(value) {
  enabled = Boolean(value);
  write({ sound: enabled });
  return enabled;
}

export function toggleEnabled() {
  return setEnabled(!enabled);
}

/**
 * Pure: an event in, a cue name or null out. Testable without an AudioContext.
 *
 * @param {{kind: string, outcome?: string, current: {status: string}}|null} event
 * @returns {'hit'|'miss'|'win'|'lose'|null}
 */
export function cueFor(event) {
  if (!event || event.kind !== 'guess' || !event.current) return null;

  const status = event.current.status;
  // The status outranks the outcome, so the letter that ends the round lands with
  // the weight of ending it rather than as an ordinary hit or miss.
  if (status === 'won') return 'win';
  if (status === 'lost') return 'lose';

  if (event.outcome === 'hit') return 'hit';
  if (event.outcome === 'miss') return 'miss';

  // A repeated or wasted guess changes nothing, so it says nothing.
  return null;
}
