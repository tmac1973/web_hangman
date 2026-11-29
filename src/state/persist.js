// localStorage, wrapped so a blocked or full store is never fatal.
//
// Private browsing, a disabled third-party store and a quota error all throw from
// the ordinary accessors rather than returning null, so every call is guarded.
// Phase 10 builds the stats document on top of this same pair.

const PREFIX = 'hangman.';

/**
 * @param {string} key without the hangman. prefix
 * @returns {string|null} null when unreadable or absent
 */
export function readKey(key) {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

/**
 * @param {string} key without the hangman. prefix
 * @param {string} value
 * @returns {boolean} whether it actually landed
 */
export function writeKey(key, value) {
  try {
    localStorage.setItem(PREFIX + key, value);
    return true;
  } catch {
    // A failed write is not worth interrupting a game over. The next read returns
    // whatever is stored, or null, and callers fall back to their default.
    return false;
  }
}
