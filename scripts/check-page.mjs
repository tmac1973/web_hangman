// Used by CI to fail fast on the two things that break the page silently: a
// reference to a file that is not in the repo, and a root-absolute path, which
// would 404 under the GitHub Pages /web_hangman/ prefix.

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const problems = [];

for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  const ref = match[1];
  if (/^(https?:)?\/\//.test(ref) || ref.startsWith('#') || ref.startsWith('data:')) {
    continue;
  }
  if (ref.startsWith('/')) {
    problems.push(`root-absolute reference "${ref}" will 404 under a subdirectory`);
    continue;
  }
  const target = join(root, ref.split('#')[0]);
  if (!existsSync(target)) problems.push(`"${ref}" is referenced but not in the repo`);
}

const stylesheet = html.match(/<link rel="stylesheet" href="([^"]+)"/)?.[1];
if (stylesheet) {
  const css = readFileSync(join(root, stylesheet), 'utf8');
  for (const match of css.matchAll(/url\((['"]?)(\.{1,2}\/[^)'"]+)\1\)/g)) {
    const target = join(root, dirname(stylesheet), match[2]);
    if (!existsSync(target)) problems.push(`CSS references missing file "${match[2]}"`);
  }
}

if (problems.length) {
  console.error('index.html references files that do not exist:\n' + problems.map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}

console.log(`index.html references resolve: ${basename(join(root, 'index.html'))} is self-consistent`);
