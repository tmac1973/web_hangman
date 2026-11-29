// Whether the game makes a sound, and which sound an event makes.
//
// Nothing is audible until the player has interacted with the page: the browser
// will not let an AudioContext start before a gesture anyway, and waiting for one
// also means a background tab that auto-plays nothing stays quiet.

import { readKey, writeKey } from '../state/persist.js';
import * as synth from './synth.js';

const KEY = 'sound';

let enabled = decode(readKey(KEY));
let gated = true;

function decode(value) {
  // Sound is on by default. A showcase piece that is silent until the player
  // finds a toggle feels broken; the gesture gate is what keeps the first load
  // quiet, not this flag.
  return value === null ? true : value !== 'off';
}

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
  writeKey(KEY, enabled ? 'on' : 'off');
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
