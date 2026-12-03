/** **`pages`**, through the real bundle: which pages a row shows, and that its length does not change as the page does. Both builds. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './dist.mjs';

const { pages } = await load('vera-components/pagination');

test('the row: all when they fit, else the ends, the current and its siblings, with a gap where pages are left out', () => {
  for (const [args, expected] of [
    [[1, 0], []],
    [[1, 1], [1]],
    [[3, 7], [1, 2, 3, 4, 5, 6, 7]],
    [[1, 8], [1, 2, 3, 4, 5, null, 8]],
    [[4, 8], [1, 2, 3, 4, 5, null, 8]],
    [[5, 9], [1, null, 4, 5, 6, null, 9]],
    [[6, 9], [1, null, 5, 6, 7, 8, 9]],
    [[50, 100, 2], [1, null, 48, 49, 50, 51, 52, null, 100]],
    [[50, 100, 0], [1, null, 50, null, 100]],
    [[-3, 20], [1, 2, 3, 4, 5, null, 20]],
    [[99, 20], [1, null, 16, 17, 18, 19, 20]],
    [[NaN, NaN], []],
    [[1, Infinity], []],
    [[1, -Infinity], []],
  ])
    assert.deepEqual(pages(...args), expected, JSON.stringify(args));
});

test('for every page of every total, the row holds the current page, is in order, keeps one length past the fit, and a gap hides two or more', () => {
  let read = 0;
  for (const siblings of [0, 1, 2, 3])
    for (let total = 1; total <= 40; total++)
      for (let current = 1; current <= total; current++) {
        const row = pages(current, total, siblings);
        const label = JSON.stringify([current, total, siblings, row]);
        assert.ok(row.includes(current), label);
        assert.equal(row.length, Math.min(total, 2 * siblings + 5), label);
        for (let i = 1; i < row.length; i++) {
          if (row[i] === null) assert.ok(row[i + 1] - row[i - 1] > 2, label);
          else if (row[i - 1] !== null) assert.equal(row[i], row[i - 1] + 1, label);
        }
        read++;
      }
  assert.equal(read, 3280, 'CONTROL: every case was read');
});
