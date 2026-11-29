import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// WCAG 2.2 relative luminance and contrast, computed from the tokens themselves
// so the palette cannot drift out of compliance unnoticed. Contrast is a token
// property: a failure is fixed in :root or the dark block, never per component.

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

function tokensFrom(block) {
  const out = {};
  for (const m of block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) {
    out[m[1]] = m[2].trim();
  }
  return out;
}

const rootBlock = css.match(/:root\s*\{([\s\S]*?)\n\}/)[1];
const darkBlock = css.match(
  /@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([\s\S]*?)\n\s*\}/
)[1];

const LIGHT = tokensFrom(rootBlock);
const DARK = { ...LIGHT, ...tokensFrom(darkBlock) };

function channel(v) {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Pairs that must clear 4.5:1 (text) or 3:1 (large text, strokes, UI).
const TEXT = [
  ['--ink', '--paper'],
  ['--ink', '--panel'],
  ['--ink-soft', '--paper'],
  ['--ink-soft', '--panel'],
  // Text painted on the accent fill: buttons, the skip link, a hit key.
  ['--panel', '--accent'],
];

const NON_TEXT = [
  ['--accent', '--paper'],
  ['--accent', '--panel'],
  ['--danger', '--paper'],
  ['--danger', '--panel'],
];

for (const [scheme, tokens] of [['light', LIGHT], ['dark', DARK]]) {
  test(`${scheme}: text pairs clear 4.5:1`, () => {
    const fails = TEXT.map(([fg, bg]) => [fg, bg, contrast(tokens[fg], tokens[bg])])
      .filter(([, , ratio]) => ratio < 4.5)
      .map(([fg, bg, ratio]) => `${fg} on ${bg} = ${ratio.toFixed(2)}:1`);
    assert.deepEqual(fails, []);
  });

  test(`${scheme}: strokes, accents and the focus ring clear 3:1`, () => {
    const fails = NON_TEXT.map(([fg, bg]) => [fg, bg, contrast(tokens[fg], tokens[bg])])
      .filter(([, , ratio]) => ratio < 3)
      .map(([fg, bg, ratio]) => `${fg} on ${bg} = ${ratio.toFixed(2)}:1`);
    assert.deepEqual(fails, []);
  });
}

test('both schemes define the same colour token names', () => {
  const lightColors = Object.keys(LIGHT).filter((k) => /^#/.test(LIGHT[k]));
  const darkColors = Object.keys(DARK).filter((k) => /^#/.test(DARK[k]));
  const missing = lightColors.filter((k) => !darkColors.includes(k));
  assert.deepEqual(missing, [], `dark scheme does not redefine: ${missing.join(', ')}`);
});

test('text on the accent fill uses --panel, which flips with the scheme', () => {
  // --accent is dark in the light scheme and bright in the dark one, so no fixed
  // colour clears 4.5:1 against both. --panel does, because it inverts too.
  // Phase 06 got this wrong by introducing a fixed --on-accent; it computed
  // 2.96:1 in light mode while the original var(--panel) was 5.99:1.
  const bodies = [...css.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
  const onAccent = bodies.filter((b) => /background[^;]*var\(--accent\)/.test(b));
  assert.ok(onAccent.length > 0, 'nothing paints on --accent; is the token gone?');
  const wrong = onAccent.filter((b) => !/color:\s*var\(--panel\)/.test(b));
  assert.deepEqual(wrong, [], `on --accent but not --panel:\n${wrong.join('\n')}`);
});

test('no fixed on-accent token has crept back', () => {
  assert.doesNotMatch(css, /--on-accent/);
});

test('no element is dimmed with a fractional opacity', () => {
  // Opacity composites the text with whatever is behind it, so it silently
  // reduces contrast: --ink-soft at 0.55 over --paper measures 2.93:1, under the
  // 4.5:1 the same colour at full strength passes. De-emphasis must come from a
  // token, not from transparency.
  //
  // Only a fractional *declaration* counts. A transition naming opacity is not
  // dimming anything, and exempting any block that merely contains the word
  // "transition" let a real violation through.
  const offenders = [...css.matchAll(/([^{}]*)\{([^}]*)\}/g)]
    .filter(([, , body]) =>
      [...body.matchAll(/(?:^|[;{])\s*opacity:\s*([^;]+)/g)]
        .some(([, value]) => /^0?\.\d/.test(value.trim())))
    .map(([, sel]) => sel.trim());
  assert.deepEqual(offenders, [], `fractional opacity on: ${offenders.join(' | ')}`);
});

export { contrast, luminance };
