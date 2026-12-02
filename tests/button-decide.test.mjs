/**
 * **<vera-button>'s decisions, with no DOM**: a look word is taken only from its list, and the accessible-name warnings
 * by case (no name, an empty explicit name, an explicit name missing the visible text).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APPEARANCES, flat, nameWarnings, pick, SCALES, SHAPES, VARIANTS } from '../packages/components/button/src/button/decide.ts';

test('pick takes a listed word and nothing else', () => {
  assert.equal(pick(VARIANTS, 'brand'), 'brand');
  assert.equal(pick(VARIANTS, 'Brand'), null, 'case is not guessed');
  assert.equal(pick(APPEARANCES, ''), null);
  assert.equal(pick(SCALES, null), null);
  assert.deepEqual([VARIANTS, APPEARANCES, SCALES, SHAPES].map((list) => list.length), [3, 3, 3, 2]);
});

test('flat collapses whitespace as the name computation does', () => {
  assert.equal(flat('  Save \n\t draft '), 'Save draft');
});

test('nameWarnings, by case', () => {
  assert.deepEqual(nameWarnings({ name: '', visible: '', explicit: false }), ['button-no-name']);
  assert.deepEqual(nameWarnings({ name: '', visible: 'Save', explicit: true }), ['button-empty-name']);
  assert.deepEqual(nameWarnings({ name: 'Submit form', visible: 'Send', explicit: true }), ['button-name-mismatch']);
  assert.deepEqual(nameWarnings({ name: 'save Draft now', visible: 'Save draft', explicit: true }), [], 'case-insensitive containment');
  assert.deepEqual(nameWarnings({ name: 'Close', visible: '', explicit: true }), [], 'icon-only with a label');
  assert.deepEqual(nameWarnings({ name: 'Save', visible: 'Save', explicit: false }), []);
});
