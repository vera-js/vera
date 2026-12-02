/** **@vera-components/repeater's names, from source**: which are a repeater's to count, and what they become. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameAt, segments } from '../packages/components/repeater/src/repeater/names.ts';

test('a name is its segments, and one that is not written so is none', () => {
  assert.deepEqual(segments('items'), ['items']);
  assert.deepEqual(segments('items[0][name]'), ['items', '0', 'name']);
  assert.deepEqual(segments('items[]'), ['items', '']);
  for (const bad of ['items[0', 'items]0[', '[0]', 'items[0]x', 'items[[0]]', '']) assert.equal(segments(bad), null, bad);
});

test('the index after the base is the row, whatever stood there, and the rest stays', () => {
  assert.equal(nameAt('items[0][name]', 'items', 3), 'items[3][name]');
  assert.equal(nameAt('items[new][tags][]', 'items', 1), 'items[1][tags][]');
  assert.equal(nameAt('items[7]', 'items', 0), 'items[0]');
});

test('a nested one follows its base, which the outer repeater has counted', () => {
  assert.equal(nameAt('items[0][options]', 'items', 2), 'items[2][options]', 'CONTROL: the nested repeater itself');
  assert.equal(nameAt('items[0][options][5][label]', 'items[2][options]', 1), 'items[2][options][1][label]');
});

test('a flat name, another list and a name without an index are left alone (CONTROL: one with its index is not)', () => {
  for (const name of ['items[]', 'other[0][name]', 'items', 'do', 'itemsx[0]']) assert.equal(nameAt(name, 'items', 1), null, name);
  assert.equal(nameAt('items[0]', 'items', 1), 'items[1]', 'CONTROL');
});
