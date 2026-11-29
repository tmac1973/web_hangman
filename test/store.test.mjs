// The store reads localStorage lazily, so the stub only has to exist before the
// first call, not before the import.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
let block = false;

globalThis.localStorage = {
  getItem(k) {
    if (block) throw new Error('storage disabled');
    return store.has(k) ? store.get(k) : null;
  },
  setItem(k, v) {
    if (block) throw new Error('quota exceeded');
    store.set(k, String(v));
  },
  removeItem(k) {
    if (block) throw new Error('storage disabled');
    store.delete(k);
  },
};

const { read, write, recordRound, resetStats, DEFAULTS, RECENT_MAX } =
  await import('../src/state/store.js');

const DOC = 'hangman.v1';

const round = (word, status, over = {}) => ({
  current: {
    word,
    gloss: 'a gloss for ' + word,
    name: 'Animals',
    status,
    ...over,
  },
});

test.beforeEach(() => {
  store.clear();
  block = false;
});

test('a first read is the default document', () => {
  assert.deepEqual(read(), DEFAULTS);
  assert.equal(store.size, 0, 'reading must not write');
});

test('recordRound counts a win and starts a streak', () => {
  const doc = recordRound(round('heron', 'won'));
  assert.equal(doc.games, 1);
  assert.equal(doc.wins, 1);
  assert.equal(doc.losses, 0);
  assert.equal(doc.streak, 1);
  assert.equal(doc.bestStreak, 1);
});

test('a win increments the streak and a loss resets it', () => {
  recordRound(round('a', 'won'));
  recordRound(round('b', 'won'));
  assert.equal(read().streak, 2);
  recordRound(round('c', 'lost'));
  assert.equal(read().streak, 0);
  recordRound(round('d', 'won'));
  assert.equal(read().streak, 1, 'a streak restarts at one, not at the old value');
});

test('bestStreak holds the maximum', () => {
  for (const w of ['a', 'b', 'c', 'd']) recordRound(round(w, 'won'));
  assert.equal(read().bestStreak, 4);
  recordRound(round('e', 'lost'));
  assert.equal(read().streak, 0);
  assert.equal(read().bestStreak, 4, 'a loss must not lower the best');
  recordRound(round('f', 'won'));
  assert.equal(read().bestStreak, 4, 'a shorter streak must not raise it');
});

test('bestStreak rises when a longer streak follows', () => {
  recordRound(round('a', 'won'));
  recordRound(round('b', 'lost'));
  recordRound(round('c', 'won'));
  recordRound(round('d', 'won'));
  recordRound(round('e', 'won'));
  assert.equal(read().bestStreak, 3);
});

test('a round still in progress records nothing', () => {
  const doc = recordRound(round('heron', 'playing'));
  assert.equal(doc.games, 0);
  assert.equal(store.size, 0, 'no write for a non-terminal event');
});

test('a malformed event records nothing', () => {
  for (const bad of [null, {}, { current: null }, { current: {} }]) {
    assert.equal(recordRound(bad).games, 0);
  }
});

test('recent holds at five, newest first', () => {
  for (const w of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) recordRound(round(w, 'won'));
  const { recent } = read();
  assert.equal(recent.length, RECENT_MAX);
  assert.deepEqual(recent.map((e) => e.word), ['g', 'f', 'e', 'd', 'c']);
});

test('a recent entry carries what the popover needs', () => {
  recordRound(round('heron', 'lost'));
  assert.deepEqual(read().recent[0], {
    word: 'heron',
    gloss: 'a gloss for heron',
    category: 'Animals',
    outcome: 'lost',
  });
});

test('resetStats zeroes the counters but keeps the settings', () => {
  write({ mode: 'hard', sound: false });
  recordRound(round('a', 'won'));
  recordRound(round('b', 'lost'));
  const doc = resetStats();
  assert.equal(doc.games, 0);
  assert.equal(doc.wins, 0);
  assert.equal(doc.losses, 0);
  assert.equal(doc.streak, 0);
  assert.equal(doc.bestStreak, 0);
  assert.deepEqual(doc.recent, []);
  assert.equal(doc.mode, 'hard', 'resetting scores must not reset the mode');
  assert.equal(doc.sound, false, 'nor the sound preference');
});

test('a legacy hangman.mode migrates in and its key is deleted', () => {
  store.set('hangman.mode', 'hard');
  const doc = read();
  assert.equal(doc.mode, 'hard');
  assert.equal(store.has('hangman.mode'), false, 'the legacy key must be gone');
  assert.equal(store.has(DOC), true);
});

test('a legacy hangman.sound migrates in, on unless explicitly off', () => {
  store.set('hangman.sound', 'off');
  assert.equal(read().sound, false);
  store.clear();
  store.set('hangman.sound', 'on');
  assert.equal(read().sound, true);
});

test('both legacy keys migrate together', () => {
  store.set('hangman.mode', 'hard');
  store.set('hangman.sound', 'off');
  const doc = read();
  assert.deepEqual([doc.mode, doc.sound], ['hard', false]);
  assert.equal(store.size, 1, 'only the document remains');
});

test('the migration runs once: an existing document wins over legacy keys', () => {
  write({ mode: 'normal', games: 4 });
  store.set('hangman.mode', 'hard');
  assert.equal(read().mode, 'normal');
  assert.equal(read().games, 4);
});

test('corrupt JSON resets rather than throwing', () => {
  for (const bad of ['{{', 'null', '[]', '"a string"', '{nope}']) {
    store.set(DOC, bad);
    assert.deepEqual(read(), DEFAULTS, `did not reset for ${bad}`);
  }
});

test('a document of the right shape but wrong values resets', () => {
  const wrong = [
    { ...DEFAULTS, games: -1 },
    { ...DEFAULTS, games: 1.5 },
    { ...DEFAULTS, games: '4' },
    { ...DEFAULTS, mode: 'nightmare' },
    { ...DEFAULTS, sound: 'yes' },
    { ...DEFAULTS, recent: 'heron' },
    { ...DEFAULTS, recent: Array(6).fill({ word: "a", gloss: "g", category: 'c', outcome: 'won' }) },
    { ...DEFAULTS, recent: [{ word: "a", gloss: "g", category: 'c', outcome: 'maybe' }] },
    { ...DEFAULTS, recent: [{ word: 1, gloss: 'g', category: 'c', outcome: 'won' }] },
    { ...DEFAULTS, recent: [{ word: 'a', gloss: 2, category: 'c', outcome: 'won' }] },
    { games: 1 },
  ];
  for (const doc of wrong) {
    store.set(DOC, JSON.stringify(doc));
    assert.deepEqual(read(), DEFAULTS, `accepted ${JSON.stringify(doc).slice(0, 60)}`);
  }
});

test('a document missing a field is filled from the defaults', () => {
  store.set(DOC, JSON.stringify({ games: 3, wins: 2, losses: 1, streak: 2, bestStreak: 5, mode: 'hard', sound: true, recent: [] }));
  const doc = read();
  assert.equal(doc.games, 3);
  assert.equal(doc.mode, 'hard');
});

test('read returns a copy, so a renderer cannot corrupt the store', () => {
  recordRound(round('heron', 'won'));
  const doc = read();
  doc.recent[0].word = 'tampered';
  doc.recent.push({ word: 'x', gloss: 'g', category: 'c', outcome: 'won' });
  doc.games = 999;
  assert.equal(read().recent[0].word, 'heron');
  assert.equal(read().recent.length, 1);
  assert.equal(read().games, 1);
});

test('blocked storage leaves a working, forgetful game', () => {
  block = true;
  assert.deepEqual(read(), DEFAULTS);
  const doc = recordRound(round('heron', 'won'));
  assert.equal(doc.games, 1, 'the session still counts');
  assert.equal(read().games, 0, 'and forgets on the next read');
  assert.doesNotThrow(() => resetStats());
});

test('write merges rather than replaces', () => {
  write({ mode: 'hard' });
  write({ games: 2 });
  assert.equal(read().mode, 'hard');
  assert.equal(read().games, 2);
});

test('the document stays small', () => {
  for (let i = 0; i < 40; i += 1) recordRound(round('somelongword', 'won'));
  assert.ok(store.get(DOC).length < 2048, `document is ${store.get(DOC).length} bytes`);
});
