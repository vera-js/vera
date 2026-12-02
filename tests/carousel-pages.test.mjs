/** **The carousel's page math**: where it can stop, for whole and fractional widths, gaps, and slides wider than the view. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearest, pagesOf } from '../packages/components/carousel/src/carousel/pages.ts';

/** `count` slides of `size` with `gap` between them, in a view of `view`. */
const pages = (size, gap, count, view) => {
  const slides = Array.from({ length: count }, (_, i) => ({ start: i * (size + gap), size }));
  return pagesOf(slides, view, Math.max(0, count * size + (count - 1) * gap - view)).map((at) => Math.round(at));
};

test('one slide at a time is a page each, fractional widths too', () => {
  assert.deepEqual(pages(100, 0, 4, 100), [0, 100, 200, 300]);
  assert.deepEqual(pages(100.4, 0, 3, 100.4), [0, 100, 201]);
});

test('several in view: a page starts at the first slide not shown whole, and the last is the end', () => {
  assert.deepEqual(pages(40, 8, 4, 100), [0, 84]);
  assert.deepEqual(pages(33.33, 0, 9, 100), [0, 100, 200]);
});

test('all in view is one page, none is none, and a slide wider than the view is a page', () => {
  assert.deepEqual(pages(50, 0, 2, 100), [0]);
  assert.deepEqual(pagesOf([], 100, 0), []);
  assert.deepEqual(pages(150, 0, 3, 100), [0, 150, 300]);
});

test('the nearest page to a position', () => {
  assert.deepEqual([0, 49, 51, 400].map((at) => nearest([0, 100, 200], at)), [0, 0, 1, 2]);
  assert.equal(nearest([], 5), 0);
});
