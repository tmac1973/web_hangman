// The onscreen QWERTY keyboard, and the physical keyboard that mirrors it.
//
// Both input paths call the same submitGuess, so a typed letter and a clicked
// one cannot drift apart. The physical path only reads keys and calls that
// function; it never touches the DOM directly.

const keyboardEl = document.getElementById('keyboard');

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const KEYS = ROWS.join('').split('');

const pressTimers = new Map();

/** @type {Map<string, HTMLButtonElement>} */
const buttons = new Map();

function buildKeyboard(onGuess) {
  // The check is the region's own content, not a private flag, so a caller that
  // clears #keyboard gets a rebuild rather than a silent no-op.
  if (keyboardEl.children.length) return;
  keyboardEl.replaceChildren();

  for (const row of ROWS) {
    const rowEl = document.createElement('div');
    rowEl.className = 'key-row';
    for (const letter of row) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'key';
      button.dataset.letter = letter;
      button.textContent = letter.toUpperCase();
      // The accessible name carries the word "letter" so a screen reader does not
      // read a bare "A" as a phonetic alphabet or a grade.
      button.setAttribute('aria-label', `letter ${letter.toUpperCase()}`);
      button.addEventListener('click', () => onGuess(letter));
      rowEl.append(button);
      buttons.set(letter, button);
    }
    keyboardEl.append(rowEl);
  }
}

/**
 * hit and miss only. A repeat or an ignored guess leaves the key exactly as it
 * was, which is what stops a hit key from ever being overwritten with miss.
 */
function paintKey(letter, outcome) {
  const button = buttons.get(letter);
  if (!button) return;
  if (outcome !== 'hit' && outcome !== 'miss') return;
  if (button.dataset.state === 'hit') return;
  button.dataset.state = outcome;
}

function flashKey(letter) {
  const button = buttons.get(letter);
  if (!button) return;

  // Restart the timer rather than let a fast second press land inside the first
  // window, which would clear the flash early. The duration comes from the same
  // token the CSS flash uses, so the two cannot drift.
  clearTimeout(pressTimers.get(letter));
  button.dataset.pressed = 'true';
  pressTimers.set(
    letter,
    setTimeout(() => {
      delete button.dataset.pressed;
      pressTimers.delete(letter);
    }, pressMs())
  );
}

function pressMs() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--t-fast').trim();
  const ms = parseFloat(raw);
  if (!Number.isFinite(ms)) return 120;
  return raw.endsWith('ms') ? ms : ms * 1000;
}

function setDisabled(disabled) {
  for (const button of buttons.values()) {
    button.disabled = disabled;
    button.setAttribute('aria-disabled', String(disabled));
  }
  keyboardEl.dataset.disabled = String(disabled);
}

function resetAll() {
  for (const [letter, button] of buttons) {
    delete button.dataset.state;
    delete button.dataset.pressed;
    clearTimeout(pressTimers.get(letter));
  }
  pressTimers.clear();
  setDisabled(false);
}

/**
 * One letter per keydown, and nothing else. Enter and Space are deliberately not
 * claimed: they belong to whatever button has focus, and taking them here would
 * fire a guess on top of the button's own activation.
 */
function attachPhysicalKeyboard(onGuess) {
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.length !== 1) return;
    if (event.repeat) return;

    const letter = event.key.toLowerCase();
    if (!buttons.has(letter)) return;

    // Only real text fields can consume the key. A focused key button must NOT
    // be skipped here: buttons activate on Enter and Space alone, so a letter
    // typed while a key has focus would otherwise do nothing at all — and every
    // click leaves a key focused.
    const target = event.target;
    if (target && target.closest && target.closest('input, textarea, select, [contenteditable]')) {
      return;
    }

    event.preventDefault();
    onGuess(letter);
    flashKey(letter);
  });
}

export {
  buildKeyboard,
  paintKey,
  flashKey,
  setDisabled,
  resetAll,
  attachPhysicalKeyboard,
  KEYS,
  ROWS,
};
