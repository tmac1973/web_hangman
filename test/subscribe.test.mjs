import { test } from 'node:test';
import assert from 'node:assert/strict';

import { subscribe, emit, clearHandlers, handlerCount } from '../src/subscribe.js';

test.beforeEach(() => clearHandlers());

test('subscribe rejects a handler that is not a function', () => {
  for (const value of [undefined, null, 42, 'nope', {}]) {
    assert.throws(() => subscribe(value), { name: 'TypeError', message: /must be a function/ });
  }
  assert.equal(handlerCount(), 0, 'no handler may be registered for a rejected value');
});

test('the TypeError names the handler when a name is given', () => {
  assert.throws(() => subscribe(undefined, 'board'), { name: 'TypeError', message: /board/ });
  assert.throws(() => subscribe(42, 'stats'), { name: 'TypeError', message: /stats/ });

  // Without a caller-supplied name, the generated default must not leak.
  assert.throws(
    () => subscribe(null),
    (error) => error instanceof TypeError && !/handler-\d+/.test(error.message)
  );

  assert.equal(handlerCount(), 0, 'no handler may be registered for a rejected value');
});

test('a handler receives every emitted event', () => {
  const seen = [];
  subscribe((event) => seen.push(event), 'probe');

  emit({ kind: 'start', current: { word: 'a' } });
  emit({ kind: 'guess', outcome: 'hit', current: { word: 'a' } });

  assert.deepEqual(seen.map((e) => e.kind), ['start', 'guess']);
});

test('one emit reaches every handler', () => {
  let a = 0;
  let b = 0;
  subscribe(() => (a += 1), 'a');
  subscribe(() => (b += 1), 'b');
  emit({ kind: 'guess', current: {} });
  assert.deepEqual([a, b], [1, 1]);
});

test('a handler that throws does not stop the others', () => {
  let after = 0;
  const errors = [];
  const realError = console.error;
  console.error = (...args) => errors.push(args);
  try {
    subscribe(() => {
      throw new Error('boom');
    }, 'broken');
    subscribe(() => (after += 1), 'healthy');
    emit({ kind: 'guess', current: {} });
  } finally {
    console.error = realError;
  }

  assert.equal(after, 1, 'the healthy handler must still run');
  assert.equal(errors.length, 1);
  assert.match(errors[0][0], /"broken" threw on a "guess" event/);
});

test('unsubscribe stops delivery', () => {
  let n = 0;
  const off = subscribe(() => (n += 1), 'counted');
  emit({ kind: 'guess', current: {} });
  off();
  emit({ kind: 'guess', current: {} });
  assert.equal(n, 1);
  assert.equal(handlerCount(), 0);
});

test('emit with no kind is reported, not thrown', () => {
  const errors = [];
  const realError = console.error;
  console.error = (...args) => errors.push(args);
  try {
    emit(undefined);
    emit({});
    emit({ current: {} });
  } finally {
    console.error = realError;
  }
  assert.equal(errors.length, 3);
  assert.match(errors[0][0], /without a kind/);
});

test('handlers run in registration order', () => {
  const order = [];
  subscribe(() => order.push('first'), 'first');
  subscribe(() => order.push('second'), 'second');
  subscribe(() => order.push('third'), 'third');
  emit({ kind: 'guess', current: {} });
  assert.deepEqual(order, ['first', 'second', 'third']);
});

test('a handler can unsubscribe itself mid-emit without skipping its successors', () => {
  const order = [];
  const off = subscribe(() => {
    order.push('self');
    off();
  }, 'self');
  subscribe(() => order.push('next'), 'next');
  emit({ kind: 'guess', current: {} });
  emit({ kind: 'guess', current: {} });
  assert.deepEqual(order, ['self', 'next', 'next']);
});
