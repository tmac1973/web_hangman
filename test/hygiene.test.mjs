import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, resolve, sep } from 'node:path';

// The project's two structural rules: no dependencies at all, and no import that
// points at a file that does not exist. Both are cheap to check and both are the
// kind of thing that breaks silently.

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.git') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, acc);
    else if (/\.(js|mjs)$/.test(entry)) acc.push(full);
  }
  return acc;
}

const sources = walk(join(root, 'src'))
  .concat(walk(join(root, 'scripts')))
  .concat(walk(join(root, 'test')));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

test('the source tree is not empty', () => {
  assert.ok(sources.length > 0, 'no .js or .mjs files found under src/ or test/');
});

test('there are no dependencies, dev or otherwise', () => {
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
    assert.deepEqual(pkg[field] ?? {}, {}, `package.json must not declare ${field}`);
  }
});

// src/data/ is generated from data/words/, which is authored by hand over the
// whole of Phase 02. Until that lands the generated modules legitimately do not
// exist, so imports that resolve into that directory are skipped — and once the
// library exists this check applies to them like any other. The test is on the
// resolved path, not the specifier text, so it covers both '../src/data/index.js'
// from a test and '../data/index.js' from src/game/.
const generatedDir = join(root, 'src', 'data') + sep;
const libraryReady = existsSync(join(root, 'src/data/index.js'));

test('every relative import resolves to a file that exists', () => {
  const broken = [];
  for (const file of sources) {
    const text = readFileSync(file, 'utf8');
    const patterns = [
      /(?:^|\n)\s*(?:import|export)[^'"`;]*?from\s*['"](\.[^'"]+)['"]/g,
      /(?:^|\n)\s*import\s*['"](\.[^'"]+)['"]/g,
      /\bimport\(\s*['"](\.[^'"]+)['"]\s*\)/g,
    ];
    for (const pattern of patterns) {
      for (const match of text.matchAll(pattern)) {
        // A specifier containing ${ } is built at runtime — build-data.mjs emits
        // dynamic imports of that shape. Those are not static references, and the
        // emitted registry is covered by test/build-data.test.mjs instead.
        if (match[1].includes('${')) continue;
        const target = resolve(dirname(file), match[1]);
        if (!libraryReady && target.startsWith(generatedDir)) continue;
        const candidates = [target, `${target}.js`, `${target}.mjs`, join(target, 'index.js')];
        if (!candidates.some(existsSync)) {
          broken.push(`${relative(root, file)} -> ${match[1]}`);
        }
      }
    }
  }
  assert.deepEqual(broken, [], `unresolvable imports:\n${broken.join('\n')}`);
});

test('no source file reaches outside the project or uses a bare specifier', () => {
  const offenders = [];
  for (const file of sources) {
    const text = readFileSync(file, 'utf8');
    // Require the import/export keyword before `from`. Matching `from` on its own
    // reads prose as an import: a gloss ending "...to leave from" sits right next
    // to the next entry's opening quote, and the two quotes looked like a specifier.
    for (const match of text.matchAll(/\b(?:import|export)\b[^'"]*\bfrom\s*['"]([^'"]+)['"]/g)) {
      const spec = match[1];
      if (spec.startsWith('.')) continue;
      if (spec.startsWith('node:')) continue;
      offenders.push(`${relative(root, file)} -> ${spec}`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `bare specifiers need a dependency, which this project forbids:\n${offenders.join('\n')}`
  );
});

test('every script in package.json references a file that exists', () => {
  const offenders = [];
  for (const [name, command] of Object.entries(pkg.scripts ?? {})) {
    for (const match of command.matchAll(/(?:node|--test)\s+([\w./-]+\.(?:mjs|js|ts))/g)) {
      if (!existsSync(join(root, match[1]))) offenders.push(`${name}: ${match[1]}`);
    }
    if (/\bnpx\b/.test(command)) offenders.push(`${name}: uses npx, which fetches a package`);
  }
  assert.deepEqual(offenders, [], `scripts that will not run:\n${offenders.join('\n')}`);
});
