// One localStorage document for everything the game remembers.
//
// A single key rather than one per setting: a round end is the only write, so one
// synchronous setItem keeps the whole state atomic — no half-applied update where
// the streak moved but the recent list did not.

import { readKey, writeKey, removeKey } from './persist.js';

const KEY = 'v1';
const LEGACY_MODE = 'mode';
const LEGACY_SOUND = 'sound';
const RECENT_MAX = 5;

const SHAPE = {
  games: 0,
  wins: 0,
  losses: 0,
  streak: 0,
  bestStreak: 0,
  mode: 'normal',
  sound: true,
  recent: [],
};

function isCount(v) {
  return Number.isInteger(v) && v >= 0;
}

function valid(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return false;
  if (!isCount(doc.games) || !isCount(doc.wins) || !isCount(doc.losses)) return false;
  if (!isCount(doc.streak) || !isCount(doc.bestStreak)) return false;
  if (doc.mode !== 'normal' && doc.mode !== 'hard') return false;
  if (typeof doc.sound !== 'boolean') return false;
  if (!Array.isArray(doc.recent) || doc.recent.length > RECENT_MAX) return false;
  return doc.recent.every(
    (e) =>
      e &&
      typeof e === 'object' &&
      typeof e.word === 'string' &&
      typeof e.gloss === 'string' &&
      typeof e.category === 'string' &&
      (e.outcome === 'won' || e.outcome === 'lost')
  );
}

/**
 * Carried in once, then the legacy keys are gone. A document that already exists
 * wins outright: a leftover legacy key is never re-read, so a half-finished
 * migration cannot resurrect an old preference.
 */
function migrate() {
  const mode = readKey(LEGACY_MODE);
  const sound = readKey(LEGACY_SOUND);
  if (mode === null && sound === null) return null;

  const doc = {
    ...SHAPE,
    mode: mode === 'hard' ? 'hard' : 'normal',
    sound: sound === null ? true : sound !== 'off',
  };
  writeKey(KEY, JSON.stringify(doc));
  removeKey(LEGACY_MODE);
  removeKey(LEGACY_SOUND);
  return doc;
}

/** @returns {object} always a complete, valid document */
export function read() {
  const raw = readKey(KEY);
  if (raw === null) {
    const migrated = migrate();
    return migrated ? { ...SHAPE, ...migrated } : { ...SHAPE, recent: [] };
  }
  let doc;
  try {
    doc = JSON.parse(raw);
  } catch {
    // Corrupt is not an error worth surfacing; start clean.
    return { ...SHAPE, recent: [] };
  }
  if (!valid(doc)) return { ...SHAPE, recent: [] };
  return { ...SHAPE, ...doc, recent: doc.recent.map((e) => ({ ...e })) };
}

/**
 * @param {object} patch fields to change; anything absent is left as stored
 * @returns {object} the document as it now stands
 */
export function write(patch) {
  const next = { ...read(), ...patch };
  writeKey(KEY, JSON.stringify(next));
  return next;
}

/**
 * The only write a round makes. Called once, at the end.
 * @param {{current: {word: string, gloss: string, name: string, status: string}}} event
 */
export function recordRound(event) {
  const current = event?.current;
  if (!current || (current.status !== 'won' && current.status !== 'lost')) return read();

  const doc = read();
  const won = current.status === 'won';
  const streak = won ? doc.streak + 1 : 0;
  // The plan's compact w/g names are not used: with the list capped at five
  // entries the saving is nothing, and the abbreviation caused a validation bug
  // that treated the gloss string as a count.
  const entry = {
    word: current.word,
    gloss: current.gloss,
    category: current.name,
    outcome: current.status,
  };

  return write({
    games: doc.games + 1,
    wins: doc.wins + (won ? 1 : 0),
    losses: doc.losses + (won ? 0 : 1),
    streak,
    bestStreak: Math.max(doc.bestStreak, streak),
    // A word seen twice moves to the front rather than taking a second slot.
    // Without this the five slots can hold three distinct words — found while
    // walking the checklist, where the strip read toothache, praline, praline,
    // trolley, trolley. The list doubles as vocabulary review, so repeating
    // oneself is not just untidy, it is the feature failing.
    recent: [entry, ...doc.recent.filter((e) => e.word !== entry.word)].slice(0, RECENT_MAX),
  });
}

/**
 * Zeroes the counters and the history, and deliberately leaves mode and sound
 * alone: forgetting what you scored is not the same as forgetting your settings.
 */
export function resetStats() {
  const doc = read();
  return write({
    games: 0,
    wins: 0,
    losses: 0,
    streak: 0,
    bestStreak: 0,
    recent: [],
    mode: doc.mode,
    sound: doc.sound,
  });
}

export { SHAPE as DEFAULTS, RECENT_MAX };
