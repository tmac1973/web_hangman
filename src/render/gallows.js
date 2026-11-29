// Writes the strike count to the svg. It reads nothing — the machine's
// partsVisible is the input, and CSS does the rest from data-strikes.

const svg = document.getElementById('gallows');
const title = document.getElementById('gallows-title');

/**
 * @param {number} strikesMade 0..6
 */
export function setStrikes(strikesMade) {
  const n = Math.max(0, Math.min(6, strikesMade));
  svg.dataset.strikes = String(n);
  title.textContent = `Hangman — ${n} of 6 body parts drawn`;
}
