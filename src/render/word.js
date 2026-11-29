// The word on screen: one tile per character, letters dropping in on a correct
// guess, and the reveal line at the end of a round.
//
// Tiles are aria-hidden and not focusable. The accessible form of the word is
// the live-region sentence in Phase 08; reading twelve empty boxes aloud is worse
// than reading none.

const tilesEl = document.getElementById('word-tiles');
const metaEl = document.getElementById('word-meta');

let renderedWord = null;

/**
 * Build the tiles, but only when the word actually changed. After this, a guess
 * touches attributes and text rather than nodes, so the DOM budget stays flat
 * across a round.
 */
export function buildTiles(word) {
  if (word === renderedWord) return;
  renderedWord = word;

  tilesEl.replaceChildren();
  if (!word) return;

  tilesEl.dataset.length = String(word.length);
  // --n lets the stylesheet size the tiles from the available width, so a
  // 12-letter word fits a 360px viewport without a per-length rule.
  tilesEl.style.setProperty('--n', String(word.length));
  for (const letter of word) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.setAttribute('aria-hidden', 'true');
    tile.dataset.shown = 'false';
    // The letter is a child so the tile's baseline stays visible while the
    // letter itself animates opacity and transform only.
    const glyph = document.createElement('span');
    glyph.className = 'glyph';
    glyph.textContent = letter;
    tile.append(glyph);
    tilesEl.append(tile);
  }
}

/** Toggle visibility per tile. Never rebuilds. */
export function paintTiles(current) {
  buildTiles(current.word);
  const tiles = tilesEl.children;
  current.masked.forEach((entry, i) => {
    const tile = tiles[i];
    if (!tile) return;
    tile.dataset.shown = String(entry.shown);
  });
}

/**
 * At the end of a round the still-hidden tiles are revealed by styling, not by
 * changing what is in them — machine.current() deliberately leaves them hidden.
 */
export function revealAll(current) {
  if (current.status === 'playing') {
    for (const tile of tilesEl.children) delete tile.dataset.revealed;
    return;
  }
  const mode = current.status === 'won' ? 'win' : 'lose';
  for (const tile of tilesEl.children) {
    if (tile.dataset.shown === 'false') tile.dataset.revealed = mode;
    else delete tile.dataset.revealed;
  }
}

/** `Category · gloss`, empty during play. */
export function setRevealLine(current) {
  if (current.status === 'playing' || !current.word) {
    metaEl.textContent = '';
    delete metaEl.dataset.visible;
    return;
  }
  metaEl.textContent = `${current.name} · ${current.gloss}`;
  metaEl.dataset.visible = current.status;
}

/** Clear everything for a new round. */
export function resetWord(current) {
  // undefined, not null: buildTiles compares against renderedWord, and a round
  // with no word at all would compare equal to null and skip the clearing.
  renderedWord = undefined;
  buildTiles(current.word);
  paintTiles(current);
  revealAll(current);
  setRevealLine(current);
}

/** Test hook: which word the tiles currently represent. */
export function renderedLength() {
  return tilesEl.children.length;
}
