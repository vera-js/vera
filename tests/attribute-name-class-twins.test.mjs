/**
 * **The renderer's and the server's attribute-name classes are one text** (twins, CODE-PRINCIPLES: a deliberate
 * duplication's second address). The server cannot import the renderer (it ships `src` with no dependencies), so the
 * name read after a hole (`NAME_AFTER` / `NAME_CHAR_AFTER`) and the suffix a name-hole message quotes are written
 * twice; when one moves alone the two sides refuse different templates. Read from the sources, asserted equal, with a
 * planted mismatch that must read red.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const renderer = read('packages/renderer/src/renderer.ts');
const server = read('packages/ssr/src/vera/serializer.ts');

/** The regex literal assigned to `name`, as written. */
const literal = (src, name) => {
  const m = new RegExp(`const ${name} = (/.+/[a-z]*);`).exec(src);
  assert.ok(m, `${name} found`);
  return m[1];
};
/** The suffix regex a name-hole message quotes: the one `const suffix =` line in each file. */
const suffix = (src) => {
  const lines = src.split('\n').filter((l) => /const suffix = \(?\/\^/.test(l));
  assert.equal(lines.length, 1, 'one suffix line');
  return /(\/\^[^/]*\/)/.exec(lines[0])[1];
};
const pairs = (r, s) => [
  ['after the hole', literal(r, 'NAME_AFTER'), literal(s, 'NAME_CHAR_AFTER')],
  ['the quoted suffix', suffix(r), suffix(s)],
];

test('each twin pair is the same text on both sides', () => {
  for (const [what, a, b] of pairs(renderer, server)) assert.equal(b, a, what);
});

test('plant: a class moved on one side alone reads red', () => {
  const planted = server.replace(literal(server, 'NAME_CHAR_AFTER'), String.raw`/^(?:[^\t\n\f\r "'>=/]|[ \t\n\f\r]*=)/`);
  assert.notEqual(planted, server, 'the plant changed the text');
  assert.ok(pairs(renderer, planted).some(([, a, b]) => a !== b));
});
