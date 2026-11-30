import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { MAX_STRIKES } from '../src/game/strikes.js';

// Issue #24 asked for Death in the free space at the top right, edging further
// into the board as the strikes climb. Like the gallows he is driven entirely by
// data-strikes, so these tests are text-only: what must hold is that the markup
// exists, that the CSS ladder is monotonic toward the board, and that nothing but
// transform moves. MAX_STRIKES is the loop bound so the art cannot drift from the
// model — a seventh part would fail here before it reached a browser.

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'styles.css'), 'utf8');

const rootBlock = css.match(/^:root \{([\s\S]*?)^\}/m)?.[1] ?? '';
const deathRule = css.match(/^\.death \{([\s\S]*?)^\}/m)?.[0] ?? '';

test('the svg exists and is hidden from assistive technology', () => {
  const svg = html.match(/<svg id="death"[^>]*>/)?.[0];
  assert.ok(svg, 'no <svg id="death"> in index.html');
  // Pure decoration: the live region already says how many guesses are left, so
  // announcing him too would only compete with it.
  assert.match(svg, /aria-hidden="true"/);
  assert.match(svg, /focusable="false"/);
  assert.match(svg, /viewBox="0 0 120 160"/);
});

test('he is a sibling of main rather than a descendant of a panel', () => {
  const svgAt = html.indexOf('<svg id="death"');
  const mainAt = html.indexOf('<main class="stage">');
  assert.ok(svgAt > 0 && mainAt > svgAt, '#death must come before <main>');
  // A panel would put him inside a labelled region and move him with the board;
  // the corner position needs a top-level element either way.
  assert.doesNotMatch(
    html.slice(svgAt, mainAt),
    /<section/,
    '#death must not sit inside a section'
  );
});

test('the slide has a base value in :root, so it is defined without data-strikes', () => {
  assert.match(rootBlock, /--death-off:\s*100%/);
});

test('each strike slides him further in, monotonically', () => {
  let previous = 100; // the :root base: wholly off-screen at strike 0
  for (let n = 1; n <= MAX_STRIKES; n += 1) {
    const rule = css.match(
      new RegExp(`body:has\\(#gallows\\[data-strikes="${n}"\\]\\) \\.death \\{[^}]*--death-off: ([\\d.]+)%`)
    );
    assert.ok(rule, `strikes ${n} should set --death-off on .death`);
    const offset = Number.parseFloat(rule[1]);
    assert.ok(
      offset < previous,
      `strikes ${n} (${offset}%) must be closer to the board than strikes ${n - 1} (${previous}%)`
    );
    previous = offset;
  }
  assert.equal(previous, 0, 'at the last strike he should be fully visible');
});

test('only the transform transitions, so the slide cannot reflow the page', () => {
  // docs/motion.md: only transform and opacity animate. A left or a width in the
  // moving rule would relayout the board on every miss; his box belongs to the
  // #death rule, where nothing animates it.
  assert.match(deathRule, /transform: translateX\(var\(--death-off\)\)/);
  assert.match(deathRule, /transition: transform var\(--t-slow\) var\(--ease-out-soft\)/);
  assert.doesNotMatch(deathRule, /^\s*(left|width):/m);
});

test('his position is fixed, so he stays in the corner at every breakpoint', () => {
  assert.match(deathRule, /position: fixed/);
  assert.match(deathRule, /right: 0/);
});

test('no rule makes him the second thing to draw in', () => {
  // The slide is the whole effect. A dash-based draw-in would need pathLength
  // attributes, and a looping sway would break the idle-motion rule in
  // docs/motion.md, which names the hanging figure's sway as the only loop.
  assert.doesNotMatch(css, /\.death[^{}]*\{[^}]*(animation|stroke-dasharray)/);
});

test('nothing writes his position from JavaScript', () => {
  // The gallows renderer's stated contract — "CSS does the rest from
  // data-strikes" — holds for him as well.
  const source = readFileSync(join(root, 'src/render/gallows.js'), 'utf8');
  assert.doesNotMatch(source, /death/);
});
