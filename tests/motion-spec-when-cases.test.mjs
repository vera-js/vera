/**
 * **Every shared `when` case has its browser row** (`docs/motion-spec/fixtures/when-gate-behavior.json`, a surface shared
 * with omni): each case name appears in the title of a row in `tests/browser/motion-host.test.js`, where the case is
 * run in three engines. A case added to the fixture without a row, or a row renamed away from its case, fails here.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const fixture = JSON.parse(readFileSync(new URL('../docs/motion-spec/fixtures/when-gate-behavior.json', import.meta.url), 'utf8'));
const source = readFileSync(new URL('./browser/motion-host.test.js', import.meta.url), 'utf8');
const rows = [...source.matchAll(/\bit\((['`])(.*?)\1/g)].map((m) => m[2]);

/** Whether `name` leads a row's title, or is joined into it with `and`: a whole name, never a prefix of a longer one. */
export const covered = (name, titles) => titles.some((title) => new RegExp(`(^|\\band )${name}( and\\b|:)`).test(title));

test('every shared `when` case is a browser row, by name', () => {
  const names = fixture.cases.map((c) => c.name);
  assert.ok(names.length >= 4, `CONTROL: the fixture carries its cases (${names.length})`);
  assert.equal(rows.length, source.match(/\bit\(/g).length, 'CONTROL: every row\'s title was read');
  assert.ok(rows.length >= 4, `CONTROL: rows were found (${rows.length})`);
  assert.deepEqual(names.filter((name) => !covered(name, rows)), [], 'cases without a row');
});

test('the match is by whole name: a missing case, and a prefix of a longer name, read as uncovered', () => {
  assert.equal(covered('when-load-matched-rests', ['when-load-matched-rests: x']), true, 'CONTROL: a titled row covers its case');
  assert.equal(covered('when-seen-never-replays', ['when-change-unseen-waits and when-seen-never-replays: x']), true, 'CONTROL: a joined title covers both');
  assert.equal(covered('when-unknown', ['when-load-matched-rests: x']), false, 'a case with no row');
  assert.equal(covered('when-load', ['when-load-matched-rests: x']), false, 'a prefix of a longer name');
});
