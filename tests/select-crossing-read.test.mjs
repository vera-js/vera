/**
 * **The read that keeps a list's place as it goes long while open is in the built files** (2026-12-12). Select reads where
 * an open list is as its options cross into the window (`longList`), before their first draw: WebKit on Windows dropped
 * the list to its top at that draw, and the read kept it. The bundles are minified with `pure_getters`, which removes a
 * property read whose value is unused, so the read is stored on the element's entry; this reads the minified bundles for
 * the store and its read, exactly once each, so a refactor that lets the minifier drop it fails here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const BUNDLES = ['packages/components/select/dist/vera-select.min.js', 'packages/components/select/dist/vera-select-elements.min.js'];
/** The store, with the list's scrollTop read in the same expression. */
const READ = /\.crossedAt=[^;]{0,120}?\[part="list"\][^;]{0,40}?\.scrollTop/g;
const reads = (source) => (source.match(READ) ?? []).length;

for (const bundle of BUNDLES)
  test(`${bundle}: the list's place is read and stored as its options cross into the window, once`, () => {
    const source = readFileSync(join(root, bundle), 'utf8');
    assert.equal(reads(source), 1, `${bundle}: found the crossing's read ${reads(source)} times`);
  });

test('CONTROL: a bundle without the read is found to lack it', () => {
  const source = readFileSync(join(root, BUNDLES[0]), 'utf8');
  /** The read gone, as the minifier drops an unused one: the store keeps no scrollTop. */
  const planted = source.replace(READ, (found) => found.replace(/\.scrollTop$/, ''));
  assert.equal(reads(source), 1, 'CONTROL: the real bundle has it');
  assert.equal(reads(planted), 0, 'CONTROL: the planted bundle lacks it');
});
