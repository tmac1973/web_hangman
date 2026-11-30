import { byId } from './helpers/dom-stub.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const { write, read, resetStats, recordRound } = await import('../src/state/store.js');
const { paintStats, paintPips, winRate, attachReset } =
  await import('../src/render/stats.js');

const bar = () => byId.get('statusbar');
const pips = () => byId.get('pips');
const popover = () => byId.get('chip-popover');
const chips = () => bar().querySelectorAll('.chip');
// Spaces are text nodes between the labels and values so textContent reads as
// words; the assertions compare the same text with whitespace collapsed.
const stats = () =>
  [...bar().querySelectorAll('.stat')].map((s) => s.textContent.replace(/\s+/g, ' '));

test.beforeEach(() => {
  store.clear();
  bar().replaceChildren();
  pips().replaceChildren();
  popover().replaceChildren();
  popover().hidden = true;
});

test('a clean slate shows zeros and an em dash for the rate', () => {
  paintStats();
  assert.deepEqual(stats(), ['played 0', 'won 0', 'rate —', 'streak 0', 'best 0']);
});

test('the store fields are labelled as the plan specifies', () => {
  write({ games: 12, wins: 9, losses: 3, streak: 3, bestStreak: 7 });
  paintStats();
  assert.deepEqual(stats(), ['played 12', 'won 9', 'rate 75%', 'streak 3', 'best 7']);
});

test('the win rate keeps one decimal and drops a trailing .0', () => {
  assert.equal(winRate(9, 12), '75%');
  assert.equal(winRate(2, 3), '66.7%');
  assert.equal(winRate(1, 3), '33.3%');
  assert.equal(winRate(0, 1), '0%');
  assert.equal(winRate(1, 1), '100%');
  assert.equal(winRate(0, 0), '—');
});

test('five recent words become chips, newest first', () => {
  for (const w of ['a', 'b', 'c', 'd', 'e', 'f']) recordRound({ current: { word: w, gloss: `g${w}`, name: 'Animals', status: 'won' } });
  paintStats();
  assert.deepEqual(chips().map((c) => c.textContent), ['f', 'e', 'd', 'c', 'b']);
});

test('a repeated word moves to the front instead of taking a second slot', () => {
  write({ games: 0, wins: 0, losses: 0, streak: 0, bestStreak: 0, recent: [] });
  for (const w of ['otter', 'trolley', 'praline']) {
    recordRound({ current: { word: w, gloss: `g${w}`, name: 'Animals', status: 'lost' } });
  }
  // Play trolley again: it must not appear twice.
  recordRound({ current: { word: 'trolley', gloss: 'g trolley', name: 'Places', status: 'won' } });
  const doc = read();
  assert.deepEqual(
    doc.recent.map((e) => e.word),
    ['trolley', 'praline', 'otter'],
    'the list holds distinct words, newest first',
  );
  assert.equal(doc.recent[0].outcome, 'won', 'the newest result wins the slot');
  assert.equal(doc.recent[0].category, 'Places', 'and the newest category');
  // Counters still count every round, repeats included.
  assert.equal(doc.games, 4);
});

test('five distinct words still fill all five slots', () => {
  write({ games: 0, wins: 0, losses: 0, streak: 0, bestStreak: 0, recent: [] });
  for (const w of ['a', 'b', 'c', 'd', 'e', 'f']) {
    recordRound({ current: { word: w, gloss: `g${w}`, name: 'Animals', status: 'won' } });
  }
  assert.deepEqual(read().recent.map((e) => e.word), ['f', 'e', 'd', 'c', 'b']);
});

test('a chip names its word, category and outcome', () => {
  write({
    recent: [
      { word: 'heron', gloss: 'a wading bird', category: 'Birds', outcome: 'won' },
      { word: 'tiger', gloss: 'a large cat', category: 'Animals', outcome: 'lost' },
    ],
  });
  paintStats();
  assert.equal(chips()[0].getAttribute('aria-label'), 'heron, Birds, won');
  assert.equal(chips()[1].getAttribute('aria-label'), 'tiger, Animals, lost');
  assert.equal(chips()[1].className, 'chip chip--lost');
});

test('a chip is a button carrying the gloss for its popover', () => {
  write({ recent: [{ word: 'heron', gloss: 'a wading bird', category: 'Birds', outcome: 'won' }] });
  paintStats();
  assert.equal(chips()[0].tagName, 'BUTTON');
  assert.equal(chips()[0].dataset.gloss, 'a wading bird');
});

test('the chip list is a labelled list', () => {
  write({ recent: [{ word: 'heron', gloss: 'g', category: 'Birds', outcome: 'won' }] });
  paintStats();
  const list = bar().querySelectorAll('.chips')[0];
  assert.equal(list.getAttribute('role'), 'list');
  assert.equal(list.getAttribute('aria-label'), 'Recent words');
});

test('no recent words means no chip list', () => {
  paintStats();
  assert.equal(bar().querySelectorAll('.chips').length, 0);
});

test('the reset control is disabled while there is nothing to reset', () => {
  paintStats();
  const button = bar().querySelectorAll('.btn--reset')[0];
  assert.equal(button.disabled, true);
  assert.equal(button.textContent, 'Reset stats');
});

test('reset asks for confirmation before it is offered', () => {
  write({ games: 4, wins: 2 });
  paintStats();
  const button = bar().querySelectorAll('.btn--reset')[0];
  assert.equal(button.disabled, false);
  button.dispatch({ type: 'click' });
  assert.equal(button.dataset.confirming, 'true');
  assert.equal(button.textContent, 'Click again to confirm');
});

test('the second click resets the counters and keeps the settings', () => {
  write({ games: 4, wins: 2, losses: 2, streak: 2, bestStreak: 3, mode: 'hard', sound: false });
  let reset = 0;
  attachReset(() => {
    reset += 1;
    resetStats();
  });
  paintStats();
  const button = bar().querySelectorAll('.btn--reset')[0];
  button.dispatch({ type: 'click' });
  assert.equal(reset, 0, 'the first click must not reset anything');
  button.dispatch({ type: 'click' });
  assert.equal(reset, 1);
  const doc = JSON.parse(store.get('hangman.v1'));
  assert.deepEqual([doc.games, doc.wins, doc.streak, doc.bestStreak], [0, 0, 0, 0]);
  assert.deepEqual(doc.recent, []);
  assert.deepEqual([doc.mode, doc.sound], ['hard', false]);
});

test('paintStats rebuilds rather than appends', () => {
  write({ games: 1 });
  paintStats();
  paintStats();
  paintStats();
  assert.equal(bar().querySelectorAll('.btn--reset').length, 1);
  assert.equal(stats().length, 5);
});

test('six pips are built once and filled from the strike count', () => {
  paintPips(0);
  assert.equal(pips().children.length, 6);
  assert.deepEqual(pips().children.map((p) => p.dataset.left), [
    'true', 'true', 'true', 'true', 'true', 'true',
  ]);
  paintPips(2);
  assert.deepEqual(pips().children.map((p) => p.dataset.left), [
    'true', 'true', 'true', 'true', 'false', 'false',
  ]);
  assert.equal(pips().getAttribute('aria-label'), '4 guesses left');
});

test('the pips are decorative and labelled for readers that expose them', () => {
  paintPips(6);
  assert.equal(pips().getAttribute('aria-hidden'), 'true');
  assert.equal(pips().getAttribute('aria-label'), '0 guesses left');
});

test('paintPips clamps to the range the model can report', () => {
  paintPips(9);
  assert.equal(pips().getAttribute('aria-label'), '0 guesses left');
  paintPips(-3);
  assert.equal(pips().getAttribute('aria-label'), '6 guesses left');
});

test('repainting the pips does not rebuild the dots', () => {
  paintPips(0);
  const first = pips().children[0];
  paintPips(3);
  assert.equal(pips().children[0], first);
});
