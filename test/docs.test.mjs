import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// A docs-drift guard. The README's Tests section once led with the raw
// `node --test` invocation and mentioned `npm test` only as an aside, while
// package.json defines the script. These tests tie the two together: the
// documented command is the npm script, and the script stays what the docs say
// it is. Like the other file-based suites, this is pure readFileSync — no DOM,
// no dependencies.

const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8')
);
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const contributing = readFileSync(
  new URL('../CONTRIBUTING.md', import.meta.url),
  'utf8'
);

// The first fenced block after the "## Tests" heading in the README. Scoped to
// that one block on purpose: a whole-repo scan of every command-looking line
// would be brittle and prove nothing.
function testsBlock(markdown) {
  const heading = markdown.indexOf('\n## Tests');
  assert.ok(heading >= 0, 'no "## Tests" heading found');
  const block = markdown
    .slice(heading)
    .match(/```(?:sh|console)?\n([\s\S]*?)```/)?.[1];
  assert.ok(block, 'no fenced command block under the "## Tests" heading');
  return block;
}

test('the README leads with npm test, not the raw node invocation', () => {
  const block = testsBlock(readme);
  assert.match(
    block,
    /^npm test\b/m,
    'the Tests block must document `npm test` as the command'
  );
  assert.doesNotMatch(
    block,
    /^node --test\b/m,
    'the Tests block must not lead with the raw `node --test` invocation'
  );
});

test('the documented command is the real one', () => {
  // If this fails, package.json changed what `npm test` runs and the docs (and
  // this suite) are describing a command nobody can run any more.
  assert.equal(pkg.scripts?.test, 'node --test test/*.test.mjs');
});

test('no committed Markdown documents a test command that contradicts the script', () => {
  // The one targeted assertion that scales: the Commands block of
  // CONTRIBUTING.md must name `npm test` like the README does, so the two docs
  // and the script cannot silently diverge.
  const heading = contributing.indexOf('\n## Running the checks');
  assert.ok(heading >= 0, 'no "## Running the checks" heading in CONTRIBUTING.md');
  const block = contributing.slice(heading).match(/```\w*\n([\s\S]*?)```/)?.[1];
  assert.ok(block, 'no fenced command block under the "## Running the checks" heading');
  assert.match(
    block,
    /^npm test\b/m,
    'CONTRIBUTING.md must document `npm test` like the README does'
  );
});