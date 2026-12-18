/**
 * **tree's form warnings are development-only**: the codes `tree-value-twice` and `tree-value-from-text` are in the
 * development bundle of `@vera-components/tree/form` (the positive control: the search finds them) and in no minified
 * tree bundle, so a production page pays nothing for them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const DIST = new URL('../packages/components/tree/dist/', import.meta.url);
const read = (name) => readFileSync(new URL(name, DIST), 'utf8');
const CODES = ['tree-value-twice', 'tree-value-from-text'];

test('the development form bundle carries each code (CONTROL)', () => {
  const text = read('development/vera-tree-form.js');
  for (const code of CODES) assert.ok(text.includes(code), `${code} in the development bundle`);
});

for (const name of ['vera-tree-form.min.js', 'vera-tree.min.js', 'vera-tree-element.min.js'])
  test(`${name} carries none of them`, () => {
    const text = read(name);
    for (const code of CODES) assert.ok(!text.includes(code), `${code} is not in ${name}`);
  });
