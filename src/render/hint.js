// The category hint, which is the only difference between the two modes.
//
// Three states rather than two, because "no round yet" and "hidden by hard mode"
// must not look alike: the second is information about the game, the first is the
// absence of one.

const hintEl = document.getElementById('category-hint');

/**
 * The single rule for when the category may be seen. Phase 08's announcement
 * calls this with the same two arguments rather than keeping its own copy, so
 * the two can never disagree about what hard mode hides.
 *
 * @param {'normal'|'hard'} mode
 * @param {{name: string, status: string}} current
 * @returns {string|null} the category name, or null while it must stay hidden
 */
export function hintCategory(mode, current) {
  if (!current || !current.word) return null;
  if (mode === 'normal') return current.name;
  return current.status === 'playing' ? null : current.name;
}

/**
 * @param {'normal'|'hard'} mode
 * @param {object} current the display model from machine.current()
 */
export function paintHint(mode, current) {
  document.body.dataset.mode = mode;

  const name = hintCategory(mode, current);
  if (name) {
    hintEl.textContent = `Category · ${name}`;
    hintEl.dataset.state = 'shown';
  } else if (current && current.word) {
    // Not "Category —" or an empty element: the hiding is a fact about the game
    // that the player is entitled to know, not a gap in the page.
    hintEl.textContent = 'Category hidden';
    hintEl.dataset.state = 'hidden';
  } else {
    hintEl.textContent = 'Category —';
    hintEl.dataset.state = 'none';
  }
}
