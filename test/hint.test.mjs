import { byId } from './helpers/dom-stub.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { hintCategory, paintHint } from '../src/render/hint.js';

const hint = () => byId.get('category-hint');
const model = (word, status = 'playing') => ({
  word,
  name: 'Birds',
  gloss: 'a long-legged grey wading bird',
  status,
});

test('normal mode names the category during play', () => {
  assert.equal(hintCategory('normal', model('heron')), 'Birds');
});

test('hard mode hides the category during play', () => {
  assert.equal(hintCategory('hard', model('heron')), null);
});

test('hard mode names the category once the round is over', () => {
  assert.equal(hintCategory('hard', model('heron', 'won')), 'Birds');
  assert.equal(hintCategory('hard', model('heron', 'lost')), 'Birds');
});

test('no word means no category in either mode', () => {
  for (const mode of ['normal', 'hard']) {
    assert.equal(hintCategory(mode, null), null);
    assert.equal(hintCategory(mode, model(null)), null);
  }
});

test('paintHint writes the three states', () => {
  paintHint('normal', model('heron'));
  assert.equal(hint().textContent, 'Category · Birds');
  assert.equal(hint().dataset.state, 'shown');

  paintHint('hard', model('heron'));
  assert.equal(hint().textContent, 'Category hidden');
  assert.equal(hint().dataset.state, 'hidden');

  paintHint('normal', null);
  assert.equal(hint().textContent, 'Category —');
  assert.equal(hint().dataset.state, 'none');
});

test('paintHint records the mode on body for the styling to key off', () => {
  paintHint('hard', model('heron'));
  assert.equal(document.body.dataset.mode, 'hard');
  paintHint('normal', model('heron'));
  assert.equal(document.body.dataset.mode, 'normal');
});

test('a hidden category is never an empty element', () => {
  paintHint('hard', model('heron'));
  assert.ok(hint().textContent.trim().length > 0, 'the state must be readable');
});

test('the reveal state matches what the reveal line will say', () => {
  // Phase 08 announces from hintCategory, and the reveal line reads current.name
  // directly; if the two disagreed, hard mode would leak or lie.
  const current = model('heron', 'lost');
  paintHint('hard', current);
  assert.equal(hint().textContent, `Category · ${current.name}`);
});
