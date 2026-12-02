/**
 * **What a typed text finds** (`fold` and `matching`, shared by combobox and the command palette), as plain functions from
 * their source: case and marks in the language of the text, the order of the rows, and the spaces around a query. The
 * components' own suites hold what each does with it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fold, matching } from '../packages/shared-utils/src/finding.ts';

const rows = (language, ...texts) => texts.map((text) => ({ text: fold(text, language), name: text }));
const names = (found) => found.map(({ name }) => name);

test('fold: case and marks go, and nothing else does', () => {
  assert.equal(fold('São PAULO', 'en'), 'sao paulo');
  assert.equal(fold('Zürich 2', undefined), 'zurich 2');
  assert.equal(fold('ß', 'de'), 'ß', 'CONTROL: no mark, so it stays');
});

test('fold: lower case in its language first, so a Turkish "İ" is an "i" (CONTROL: "I" is a dotless one there, and not in English)', () => {
  assert.equal(fold('İstanbul', 'tr'), 'istanbul');
  assert.equal(fold('ISPARTA', 'tr'), 'ısparta');
  assert.equal(fold('ISPARTA', 'en'), 'isparta');
});

test('matching: any part of the text, in the rows\' own order, and the very rows given', () => {
  const given = rows('en', 'Porto', 'Oslo', 'São Paulo');
  assert.deepEqual(names(matching(given, 'O', 'en')), ['Porto', 'Oslo', 'São Paulo']);
  assert.deepEqual(names(matching(given, 'lo', 'en')), ['Oslo', 'São Paulo']);
  assert.deepEqual(names(matching(given, 'sao', 'en')), ['São Paulo']);
  assert.equal(matching(given, 'slo', 'en')[0] === given[1], true);
  assert.deepEqual(names(matching(given, 'xyz', 'en')), [], 'CONTROL: it can find nothing');
});

test('matching: spaces around the query are left out, those inside it count, and an empty one finds every row', () => {
  const given = rows('en', 'New file', 'Newfile');
  assert.deepEqual(names(matching(given, '  new file ', 'en')), ['New file']);
  assert.deepEqual(names(matching(given, 'newf', 'en')), ['Newfile'], 'CONTROL');
  assert.equal(matching(given, '  ', 'en').length, 2);
});
