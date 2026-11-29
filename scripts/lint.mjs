// A dependency-free lint. Three rules, each one a mistake that is easy to make
// and easy to miss: a leftover debugger statement, a console.log shipped into the
// page, and a stray work marker left in the source.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCAN_DIRS = ['src', 'scripts'];

// This file contains the literal words it searches for, so it cannot police
// itself. Everything else in the repo is fair game.
const SELF = fileURLToPath(import.meta.url);

function walk(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, acc);
    else if (/\.(js|mjs)$/.test(entry)) acc.push(full);
  }
  return acc;
}

const problems = [];
let files = 0;

for (const dir of SCAN_DIRS) {
  const abs = join(root, dir);
  let found;
  try {
    found = walk(abs);
  } catch {
    continue; // the directory does not exist yet
  }
  files += found.length;

  for (const file of found) {
    if (file === SELF) continue;
    const rel = relative(root, file);
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      const at = `${rel}:${i + 1}`;
      if (/\bdebugger\b/.test(line)) problems.push(`${at}: debugger statement left in`);
      if (/\bconsole\.log\s*\(/.test(line) && dir === 'src') {
        problems.push(`${at}: console.log in shipped code (use console.warn/error)`);
      }
      if (/\b(TODO|FIXME|XXX)\b/.test(line)) {
        problems.push(`${at}: unresolved marker — fix it or file it`);
      }
    });
  }
}

if (problems.length) {
  console.error(`lint failed:\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}

console.log(`lint clean: ${files} files, no debugger, no console.log, no TODO markers`);
