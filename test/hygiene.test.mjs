import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, resolve } from 'node:path';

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

const sources = walk(join(root, 'src')).concat(walk(join(root, 'test')));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

test('the source tree is not empty', () => {
  assert.ok(sources.length > 0, 'no .js or .mjs files found under src/ or test/');
});

test('there are no dependencies, dev or otherwise', () => {
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
    assert.deepEqual(pkg[field] ?? {}, {}, `package.json must not declare ${field}`);
  }
});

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
        const target = resolve(dirname(file), match[1]);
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
    for (const match of text.matchAll(/from\s*['"]([^'"]+)['"]/g)) {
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
