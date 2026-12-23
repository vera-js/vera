/**
 * **A released code keeps its page.** A bundle someone installed links to `verajs.dev/e/<code>` for good, so a code that
 * leaves the tables must be in `scripts/retired-diagnostics.json`, which the pages are written from too. Read from the
 * release tags, so removing or renaming a released code fails here until the file is written again.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROOT } from '../scripts/packages.mjs';
import { readRetired, RETIRED, textOf } from '../scripts/retired-diagnostics.mjs';

test('every code a release holds is in the tables or in the retired file', () => {
  const { read, retired } = readRetired();
  assert.ok(read >= 270, `CONTROL: ${read} released tables were read; with none, fetch the release tags`);
  assert.equal(readFileSync(ROOT + RETIRED, 'utf8').replaceAll('\r\n', '\n'), textOf(retired), 'run node scripts/retired-diagnostics.mjs');
});

test('PLANT: a code taken out of the tables is retired with its last words and version', () => {
  const { retired } = readRetired((code) => code !== 'unknown-directive');
  const found = retired.find(({ entries }) => entries[0].code === 'unknown-directive');
  assert.equal(found?.name, '@verajs/directives');
  assert.match(found.last, /^\d+\.\d+\.\d+$/);
  assert.ok(found.entries[0].message, 'its words are kept');
});
