import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { STRIKE_PARTS, MAX_STRIKES } from '../src/game/strikes.js';

// The gallows art and the strike model agree on six names, and nothing enforces
// that except these tests: CSS reveals groups by id, the machine counts parts by
// index, and Phase 04 promises the two "cannot drift".

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const css = readFileSync(join(root, 'styles.css'), 'utf8');

const svg = html.match(/<svg id="gallows"[\s\S]*?<\/svg>/)?.[0];

test('the svg exists with the contract attributes', () => {
  assert.ok(svg, 'no <svg id="gallows"> in index.html');
  assert.match(svg, /viewBox="0 0 240 300"/);
  assert.match(svg, /role="img"/);
  assert.match(svg, /aria-labelledby="gallows-title"/);
  assert.match(svg, /data-strikes="0"/);
});

test('every STRIKE_PART has a group whose id and data-part match', () => {
  for (const part of STRIKE_PARTS) {
    const group = svg.match(
      new RegExp(`<g id="part-${part}" data-part="${part}"`)
    );
    assert.ok(group, `no <g id="part-${part}" data-part="${part}">`);
  }
});

test('the svg declares exactly the parts the model knows about', () => {
  const ids = [...svg.matchAll(/<g id="part-([a-z-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, STRIKE_PARTS, 'part ids must be in strike order');
  assert.equal(ids.length, MAX_STRIKES);
});

test('the frame, rope and figure groups exist by name', () => {
  for (const id of ['gallows-frame', 'gallows-rope', 'figure']) {
    assert.match(svg, new RegExp(`id="${id}"`), `missing #${id}`);
  }
});

test('every animated path declares pathLength so no length is measured', () => {
  const shapes = [...svg.matchAll(/<(path|circle)\b([^>]*)>/g)];
  const drawn = shapes.filter((m) => !m[2].includes('class="eye"'));
  const missing = drawn.filter((m) => !m[2].includes('pathLength="1"'));
  assert.deepEqual(
    missing.map((m) => m[0]),
    [],
    'shapes revealed by the draw-in need pathLength="1"'
  );
});

test('CSS reveals one part per strike value, in order', () => {
  for (let n = 1; n <= MAX_STRIKES; n += 1) {
    assert.match(
      css,
      new RegExp(`#gallows\\[data-strikes="${n}"\\] \\{[^}]*--r${n}: 1`),
      `strikes ${n} should turn on switch r${n}`
    );
    if (n < MAX_STRIKES) {
      assert.match(
        css,
        new RegExp(`#gallows\\[data-strikes="${n}"\\] \\{[^}]*--r${n + 1}: 0`),
        `strikes ${n} must not reveal part ${n + 1}`
      );
    }
  }
});

test('each part is bound to the switch that reveals it', () => {
  STRIKE_PARTS.forEach((part, i) => {
    assert.match(
      css,
      new RegExp(`#gallows #part-${part} > \\* \\{[^}]*var\\(--r${i + 1}\\)`),
      `#part-${part} should read --r${i + 1}`
    );
  });
});

test('no rule hides a part by default, so the switches are the only source', () => {
  // A `opacity: 0` default on part children out-specifies the switch rules and
  // makes the whole figure invisible at every strike count.
  const offenders = [...css.matchAll(/([^{}]*part[^{}]*)\{([^}]*)\}/g)]
    .filter(([, selector, body]) =>
      /opacity:\s*0(?![.\d])/.test(body) && !/--r\d:\s*0/.test(body))
    .map(([, selector]) => selector.trim());
  assert.deepEqual(offenders, [], `parts hidden by a default rule: ${offenders.join(' | ')}`);
});

test('the switches have a base value, so they are defined without data-strikes', () => {
  assert.match(css, /^#gallows \{ --r1: 0; --r2: 0; --r3: 0; --r4: 0; --r5: 0; --r6: 0; \}$/m);
});

test('the losing part is the only one in --danger', () => {
  assert.match(css, /#gallows\[data-strikes="6"\] #part-leg-right/);
  const dangerUses = [...css.matchAll(/stroke:\s*var\(--danger\)/g)];
  assert.equal(dangerUses.length, 1, '--danger should mark exactly the sixth part');
});

test('the sway is gated on reduced motion and starts at four strikes', () => {
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)/);
  for (const n of [4, 5, 6]) {
    assert.match(css, new RegExp(`#gallows\\[data-strikes="${n}"\\] \\.figure`));
  }
  assert.doesNotMatch(css, /#gallows\[data-strikes="[123]"\] \.figure/);
});

test('the renderer writes the title the accessibility layer announces', async () => {
  const source = readFileSync(join(root, 'src/render/gallows.js'), 'utf8');
  assert.match(source, /gallows-title/);
  assert.match(source, /\$\{n\} of 6 body parts drawn/);
});
