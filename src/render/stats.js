// The footer strip: counters, five recent-word chips and their popover, plus the
// header pips.
//
// The strip is deliberately quiet — --ink-soft at label size — because the board is
// the game and this is only a memory of it.

import { read } from '../state/store.js';

const statusEl = document.getElementById('statusbar');
const pipsEl = document.getElementById('pips');
const popoverEl = document.getElementById('chip-popover');

const MAX_PIPS = 6;
const EDGE = 8;

/** 75%, 66.7% — one decimal, and a trailing .0 is dropped. */
export function winRate(wins, games) {
  if (!games) return '—';
  const rounded = Math.round((wins / games) * 1000) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

function label(text, value) {
  const span = document.createElement('span');
  span.className = 'stat';

  const name = document.createElement('span');
  name.className = 'stat__label';
  name.textContent = text;

  const num = document.createElement('span');
  num.className = 'stat__value';
  num.textContent = String(value);

  // A space text node, so textContent reads "played 1" rather than "played1".
  span.append(name, ' ', num);
  return span;
}

function chip(entry) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `chip chip--${entry.outcome}`;
  button.dataset.word = entry.word;
  button.dataset.category = entry.category;
  // The gloss rides on the chip because it is already in the stored entry, so the
  // popover never needs a lookup that could drift from the data.
  button.dataset.gloss = entry.gloss;

  // The name carries what the colour marks visually, so the outcome of a past round
  // is available without opening anything. The gloss is left out deliberately: a
  // sentence per chip would bury the list it belongs to.
  button.setAttribute(
    'aria-label',
    `${entry.word}, ${entry.category}, ${entry.outcome === 'won' ? 'won' : 'lost'}`
  );
  button.textContent = entry.word;

  // Listeners per chip rather than delegation: pointerenter and pointerleave do not
  // bubble, so delegating them needs a capture-phase trick that also fires for the
  // container. Chips are rebuilt each round and die with their listeners.
  button.addEventListener('pointerenter', () => showPopover(button));
  button.addEventListener('pointerleave', hidePopover);
  button.addEventListener('focus', () => showPopover(button));
  button.addEventListener('blur', hidePopover);
  return button;
}

// A destructive action with no undo, so it asks twice. The second click must land
// within the window or the button reverts; a timer, not a flag, so a player who
// walks away does not leave it armed.
const CONFIRM_MS = 4000;
let confirmTimer = null;

/** Set once by main.js. The button owns the two-click gesture; this owns the
 * store write, so the action lives in exactly one place. */
let resetHandler = null;

export function attachReset(onReset) {
  resetHandler = onReset;
}

function resetButton(games) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn--quiet btn--reset';
  button.dataset.confirming = 'false';
  button.textContent = 'Reset stats';
  button.disabled = games === 0;
  button.title = 'Clears the counters and the recent words. Not mode or sound.';

  button.addEventListener('click', () => {
    if (button.dataset.confirming === 'true') {
      clearTimeout(confirmTimer);
      confirmTimer = null;
      if (resetHandler) resetHandler();
      // Repaint after the write so the new numbers are what gets drawn.
      paintStats();
      return;
    }
    button.dataset.confirming = 'true';
    button.textContent = 'Click again to confirm';
    clearTimeout(confirmTimer);
    confirmTimer = setTimeout(() => {
      confirmTimer = null;
      button.dataset.confirming = 'false';
      button.textContent = 'Reset stats';
    }, CONFIRM_MS);
  });

  return button;
}

export function paintStats() {
  const doc = read();
  statusEl.replaceChildren();

  // A space text node between each pair: whitespace-only children are not rendered
  // as flex items, so the layout is unchanged, but textContent reads "played 1 won
  // 0" instead of "played1won0" for anything reading the line in order.
  const parts = [
    label('played', doc.games),
    label('won', doc.wins),
    label('rate', winRate(doc.wins, doc.games)),
    label('streak', doc.streak),
    label('best', doc.bestStreak),
  ];
  const line = document.createElement('p');
  line.className = 'stats__line';
  line.append(...parts.flatMap((part, i) => (i ? [' ', part] : [part])));
  statusEl.append(line);

  statusEl.append(resetButton(doc.games));

  if (!doc.recent.length) return;

  const list = document.createElement('div');
  list.className = 'chips';
  list.setAttribute('role', 'list');
  list.setAttribute('aria-label', 'Recent words');
  for (const entry of doc.recent) {
    const item = document.createElement('span');
    item.setAttribute('role', 'listitem');
    item.append(chip(entry));
    list.append(item);
  }
  statusEl.append(list);
}

/**
 * The pips are decorative. The live region already says "n guesses left" in every
 * miss sentence, so a second announcement would compete with it — which is why
 * #pips is aria-hidden. The label is still written for the case where a reader
 * exposes it anyway.
 */
export function paintPips(strikesMade) {
  // Clamped both ways, as setStrikes in render/gallows.js is: a negative count
  // would otherwise light more pips than exist.
  const made = Math.max(0, Math.min(MAX_PIPS, strikesMade));
  const left = MAX_PIPS - made;
  if (pipsEl.children.length !== MAX_PIPS) {
    pipsEl.replaceChildren();
    for (let i = 0; i < MAX_PIPS; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'pip';
      pipsEl.append(dot);
    }
  }
  [...pipsEl.children].forEach((dot, i) => {
    dot.dataset.left = String(i < left);
  });
  pipsEl.setAttribute('aria-label', `${left} guesses left`);
}

let openChip = null;

function showPopover(button) {
  if (openChip && openChip !== button) openChip.removeAttribute('aria-describedby');

  const rect = button.getBoundingClientRect();
  popoverEl.replaceChildren();

  const head = document.createElement('p');
  head.className = 'popover__head';
  head.textContent = `${button.dataset.word} · ${button.dataset.category}`;

  const gloss = document.createElement('p');
  gloss.className = 'popover__gloss';
  gloss.textContent = button.dataset.gloss;

  popoverEl.append(head, gloss);
  popoverEl.hidden = false;

  // Clamped inside the viewport: a chip near the right edge at 360px would
  // otherwise push the popover off-screen.
  const width = popoverEl.offsetWidth;
  const height = popoverEl.offsetHeight;
  const vw = document.documentElement.clientWidth;
  popoverEl.style.left = `${Math.min(Math.max(rect.left, EDGE), Math.max(EDGE, vw - width - EDGE))}px`;

  // Prefer above the chip; fall below when there is no room, so it never sits off
  // the top of the screen.
  const above = rect.top - height - EDGE;
  popoverEl.style.top = `${above >= EDGE ? above : rect.bottom + EDGE}px`;

  button.setAttribute('aria-describedby', 'chip-popover');
  openChip = button;
}

export function hidePopover() {
  popoverEl.hidden = true;
  popoverEl.style.left = '';
  popoverEl.style.top = '';
  if (openChip) openChip.removeAttribute('aria-describedby');
  openChip = null;
}

/** Escape closes the popover. Called once from main.js. */
export function attachChipBehaviour() {
  window.addEventListener('keydown', (event) => {
    // No stopPropagation: nothing else claims Escape, and swallowing it would
    // silently break whatever does later.
    if (event.key === 'Escape' && !popoverEl.hidden) hidePopover();
  });
}
