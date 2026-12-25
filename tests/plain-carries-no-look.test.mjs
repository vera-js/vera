/**
 * **The script of a plain form carries none of its look**: the look is `<name>.css`, which the page links, so a rule that got into `./plain` by an import is paid for twice.
 * Read from the built files.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { packageDirs, ROOT } from '../scripts/packages.mjs';

const read = (dir, path) => readFileSync(`${ROOT}${dir}/${path.slice(2)}`, 'utf8');
const plain = packageDirs().map((dir) => ({ dir, name: dir.split('/').at(-1), manifest: JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8')) }))
  .filter(({ name, manifest }) => manifest.exports?.['./plain'] && manifest.exports[`./${name}.css`]);
/** Each rule's whole body, and each stretch of it: long enough to be no accident. */
const piecesOf = (css) => [...new Set([...css.matchAll(/\{([^{}]{30,})\}/g)].flatMap(([, body]) => [body, ...body.split(';')]).filter((piece) => piece.length > 24))];
const heldIn = (js, css) => piecesOf(css).filter((piece) => js.includes(piece));

/** Held by both, each for its own reader: a key a server wrote is spoken before the script comes, and one the script writes with no sheet linked. */
const BOTH = { kbd: ['content:"" / attr(data-vera-word) " "'] };

test('no plain script holds a declaration of its own sheet (CONTROL: the tags, which adopt theirs, do)', () => {
  assert.ok(plain.length >= 11, `the packages were found: ${plain.map(({ name }) => name)}`);
  const held = plain.map(({ dir, name, manifest }) => [name, heldIn(read(dir, manifest.exports['./plain'].default), read(dir, manifest.exports[`./${name}.css`])).filter((piece) => !BOTH[name]?.includes(piece))]);
  for (const [name, pieces] of Object.entries(BOTH)) {
    const { dir, manifest } = plain.find((entry) => entry.name === name);
    assert.deepEqual(heldIn(read(dir, manifest.exports['./plain'].default), read(dir, manifest.exports[`./${name}.css`])), pieces, `${name}: in both, or off the list`);
  }
  assert.deepEqual(held.filter(([, pieces]) => pieces.length > 0), []);
  const tags = plain.filter(({ dir, name, manifest }) => manifest.exports['.'] && heldIn(read(dir, manifest.exports['.'].default), read(dir, manifest.exports[`./${name}.css`])).length > 0);
  /** icon's tag has no look. */
  assert.deepEqual(plain.filter((entry) => !tags.includes(entry)).map(({ name }) => name), ['icon']);
});
