import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

// Phase 01 establishes a DOM contract: every region and id the game will ever
// need exists in index.html from the start, so no later phase adds a top-level
// region. The list mirrors the table in
// plan/web-hangman/phase-01-page-skeleton-and-tokens.md.

const CONTRACT_IDS = [
  'app-title',
  'header-controls',
  'pips',
  'gallows-panel',
  'gallows',
  'death',
  'word-panel',
  'category-hint',
  'word-tiles',
  'word-meta',
  'play-again',
  'keyboard',
  'statusbar',
  'chip-popover',
  'live',
  'skeleton',
  'error-panel',
  'skip-keyboard',
];

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

test('every contract id exists in index.html', () => {
  const missing = CONTRACT_IDS.filter((id) => !html.includes(`id="${id}"`));
  assert.deepEqual(missing, [], `missing ids: ${missing.join(', ')}`);
});

test('ids in index.html are unique', () => {
  const found = [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  const dupes = found.filter((id, i) => found.indexOf(id) !== i);
  assert.deepEqual(dupes, [], `duplicate ids: ${dupes.join(', ')}`);
});

test('body starts in the loading phase', () => {
  assert.match(html, /<body[^>]*data-phase="loading"/);
});

test('the overlays cannot cover the page once they are done with', () => {
  for (const id of ['error-panel', 'chip-popover']) {
    const tag = html.match(new RegExp(`<div id="${id}"[^>]*>`))?.[0];
    assert.ok(tag, `#${id} missing`);
    assert.match(tag, /\shidden/, `#${id} must start hidden`);
  }

  // The skeleton is the exception, and deliberately so: it must be visible on the
  // first paint, before any module has run to un-hide it. What matters is that
  // something takes it away — body[data-phase] is set inline in the head, so it is
  // never left covering the page.
  const skeleton = html.match(/<div id="skeleton"[^>]*>/)?.[0];
  assert.ok(skeleton, '#skeleton missing');
  assert.doesNotMatch(skeleton, /\shidden/, 'the skeleton must show before JS runs');
  // Whitespace-flexible: this asserts the rule exists, not how it is formatted.
  assert.match(
    css,
    /body:not\(\[data-phase="loading"\]\)\s+\.skeleton\s*\{[^}]*display:\s*none/
  );
  assert.match(html, /<body[^>]*data-phase="loading"/);
});

test('references are relative, so the site works under the Pages prefix', () => {
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  const absolute = refs.filter((r) => r.startsWith('/') && !r.startsWith('//'));
  assert.deepEqual(absolute, [], `root-absolute paths: ${absolute.join(', ')}`);
});

test('no hex colour appears outside the token blocks', () => {
  const lines = css.split('\n');
  let depth = 0;
  let inTokens = false;
  const offenders = [];

  lines.forEach((line, i) => {
    const opens = (line.match(/\{/g) || []).length;
    const closes = (line.match(/\}/g) || []).length;
    if (depth === 0 && /:root\s*\{/.test(line)) inTokens = true;
    if (inTokens && depth === 0 && closes > opens) inTokens = false;
    if (!inTokens && /#[0-9a-fA-F]{3,8}\b/.test(line)) {
      offenders.push(`${i + 1}: ${line.trim()}`);
    }
    depth += opens - closes;
  });

  assert.deepEqual(offenders, [], `hex outside tokens:\n${offenders.join('\n')}`);
});

test('no literal length outside the token block, except breakpoints', () => {
  const lines = css.split('\n');
  let depth = 0;
  let inTokens = false;
  const offenders = [];

  lines.forEach((line, i) => {
    const opens = (line.match(/\{/g) || []).length;
    const closes = (line.match(/\}/g) || []).length;
    if (depth === 0 && /:root\s*\{/.test(line)) inTokens = true;
    if (inTokens && depth === 0 && closes > opens) inTokens = false;
    // Media feature values are breakpoints, not component lengths.
    const bare = line.replace(/\(\s*(?:min|max)-width[^)]*\)/g, '');
    if (!inTokens && /[\d.]+px/.test(bare)) offenders.push(`${i + 1}: ${line.trim()}`);
    depth += opens - closes;
  });

  assert.deepEqual(offenders, [], `literal px outside tokens:\n${offenders.join('\n')}`);
});

test('no selector redeclares a property an earlier rule already set', () => {
  // Rules accrete as phases append their own section. A later rule for the same
  // selector is fine when it adds properties; when it repeats one, the later
  // value wins silently and the earlier intent is lost.
  const blocks = [...css.matchAll(/^([.#a-zA-Z][^{}@\n]*)\{([^}]*)\}$/gm)];
  const seen = new Map();
  const clashes = [];

  for (const [, selector, body] of blocks) {
    const props = [...body.matchAll(/^\s*([a-z-]+)\s*:/gm)].map((m) => m[1]);
    for (const prop of props) {
      const key = `${selector.trim()} { ${prop}`;
      if (seen.has(key)) clashes.push(`${key}:}`);
      else seen.set(key, true);
    }
  }

  assert.deepEqual(clashes, [], `redeclared properties:\n${clashes.join('\n')}`);
});

test('reduced motion zeroes both duration and delay', () => {
  // Transitions that carry a transition-delay would still stagger under reduced
  // motion if only the duration were cleared.
  const block = css.match(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?\n\}/)?.[0] ?? '';
  assert.match(block, /transition-duration:\s*0(\.01)?m?s\s*!important/);
  assert.match(block, /transition-delay:\s*0m?s\s*!important/);
  assert.match(block, /animation-duration:[\s\S]*!important/);
});

test('the mode toggle exists and states its own effect', () => {
  const button = html.match(/<button id="mode-toggle"[^>]*>/)?.[0];
  assert.ok(button, 'no #mode-toggle button');
  assert.match(button, /aria-pressed="false"/);
  assert.match(button, /title="Starts a new word"/);
  assert.match(button, /type="button"/);
});

test('the hint element carries the id the renderer writes', () => {
  assert.match(html, /<p id="category-hint"/);
});

test('the sound toggle exists, is labelled and its glyph is decorative', () => {
  const button = html.match(/<button id="sound-toggle"[\s\S]*?<\/button>/)?.[0];
  assert.ok(button, 'no #sound-toggle button');
  assert.match(button, /aria-pressed="true"/);
  assert.match(button, /aria-label="Sound, on\./);
  assert.match(button, /<svg[^>]*aria-hidden="true"/);
  assert.match(button, /<svg[^>]*focusable="false"/);
});

test('a decorative svg inside a control is hidden from assistive technology', () => {
  // A path inside a labelled button would otherwise be announced as a nameless
  // graphic. This does NOT apply to the gallows, which is a real image with a
  // role="img" and a title.
  const buttons = [...html.matchAll(/<button\b[\s\S]*?<\/button>/g)].map((m) => m[0]);
  const bad = buttons
    .filter((b) => /<svg\b/.test(b) && !/<svg[^>]*aria-hidden="true"/.test(b))
    .map((b) => b.match(/id="([^"]+)"/)?.[1] ?? b.slice(0, 40));
  assert.deepEqual(bad, [], `buttons with an unlabelled svg: ${bad.join(', ')}`);
});

// The gallows svg is deliberately NOT covered by the rule above: it is a real
// image with role="img" and a title, asserted in gallows.test.mjs.

test('no class rule is left behind when its markup goes away', () => {
  // Regions are replaced by renderers as phases land, and a rule for a class
  // nothing emits any more reads as if something still uses it.
  const js = walk(join(root, 'src'))
    .filter((f) => /\.js$/.test(f))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');

  const declared = [...new Set([...css.matchAll(/\.([a-z][a-z0-9_-]*)/g)].map((m) => m[1]))];
  // A modifier is matched on its block, because renderers build them from a
  // template: `chip chip--${outcome}` never contains the literal chip--won.
  const unused = declared.filter((cls) => {
    const block = cls.split('--')[0];
    return !html.includes(block) && !js.includes(block);
  });
  assert.deepEqual(unused, [], `classes no rule should own: ${unused.join(', ')}`);
});

test('every token used is declared', () => {
  const declared = new Set(
    [...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1])
  );
  const used = new Set([...css.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]));
  const undeclared = [...used].filter((t) => !declared.has(t));
  assert.deepEqual(undeclared, [], `used but never declared: ${undeclared.join(', ')}`);
});
