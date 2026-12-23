/**
 * **No script that can reach the network calls `process.exit()`.** On Windows, `process.exit()` soon after a `fetch` can abort
 * Node on an assertion (nodejs/node#56645), so a check that printed "green" ends with another code, now and then. Such a script
 * sets `process.exitCode` and returns.
 *
 * A script can reach the network when it, or a module of ours it imports, names `fetch`. That is wider than "after an
 * await of the network", which a scan cannot tell. A process a script starts exits for itself, and is not counted.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import { posix } from '../scripts/fs-path.mjs';
import { ROOT } from '../scripts/packages.mjs';
import { withoutComments } from './source-comments.mjs';

/** The files of `code` (a path to its text, comments out) that can reach the network and call `process.exit`. */
const faults = (code) => {
  /** Each file is walked with its own `seen`: an answer kept from inside an import cycle would be read before it was whole. */
  const fetches = (file, seen = new Set()) => {
    if (seen.has(file)) return false;
    seen.add(file);
    const text = code.get(file) ?? '';
    if (/\bfetch\s*\(|globalThis\.fetch\b/.test(text)) return true;
    const imports = [...text.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)].map(([, to]) => path.join(path.dirname(file), to));
    return imports.some((to) => fetches(to, seen));
  };
  return [...code.keys()].filter((file) => fetches(file) && /\bprocess\.exit\s*\(/.test(code.get(file))).sort();
};

test('a script that can reach the network sets exitCode and returns', () => {
  const planted = new Map([
    ['scripts/direct.mjs', 'await fetch(url); process.exit(0);'],
    ['scripts/through.mjs', "import { read } from './reads.mjs'; await read(); process.exit(1);"],
    ['scripts/reads.mjs', 'export const read = (options) => (options.fetch ?? globalThis.fetch)(url);'],
    ['scripts/sets.mjs', "import { read } from './reads.mjs'; process.exitCode = await read();"],
    ['scripts/offline.mjs', 'process.exit(1);'],
    ['scripts/cycle-a.mjs', "import { b } from './cycle-b.mjs'; import { read } from './reads.mjs'; await read(b);"],
    ['scripts/cycle-b.mjs', "import { a } from './cycle-a.mjs'; process.exit(a);"],
  ]);
  assert.deepEqual(faults(planted), ['scripts/cycle-b.mjs', 'scripts/direct.mjs', 'scripts/through.mjs'], 'PLANT: found directly, through an import and inside an import cycle; one that sets the code, and one with no network, are not');

  const files = globSync('scripts/**/*.mjs', { cwd: ROOT }).map(posix);
  const code = new Map(files.map((file) => [file, withoutComments(readFileSync(ROOT + file, 'utf8'), file)]));
  assert.ok(code.has('scripts/check-publishers.mjs') && code.size >= 40, `CONTROL: ${code.size} scripts read`);
  assert.deepEqual(faults(code), [], 'set process.exitCode and return');
});
