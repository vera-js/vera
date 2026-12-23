/** **The crop's arithmetic** (`drag`, `fit`, `pixels`, the zoom and the turn): the edges, the aspect and the least size, by hand-counted cases and by a seeded sweep. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drag, fit, pinched, pixels, turned, turnedCrop, zoomOf, zoomTo } from '../packages/components/image-cropper/src/image-cropper/rect.ts';

const crop = (left, top, width, height) => ({ left, top, width, height });
const free = { aspect: null, width: 5, height: 5 };
const square = { aspect: 1, width: 5, height: 5 };

test('a move stops at the edges and keeps the size', () => {
  assert.deepEqual(drag(crop(10, 10, 50, 50), '', 20, -30, free), crop(30, 0, 50, 50));
  assert.deepEqual(drag(crop(10, 10, 50, 50), '', 99, 99, free), crop(50, 50, 50, 50));
});

test('a handle moves its own edges only, and stops at the least size and at the picture', () => {
  assert.deepEqual(drag(crop(20, 20, 40, 40), 'w', 10, 10, free), crop(30, 20, 30, 40));
  assert.deepEqual(drag(crop(20, 20, 40, 40), 'se', 100, 5, free), crop(20, 20, 80, 45));
  assert.deepEqual(drag(crop(20, 20, 40, 40), 'n', 0, 90, free), crop(20, 55, 40, 5));
});

test('an aspect holds: a corner keeps the other corner, a side grows from the middle', () => {
  assert.deepEqual(drag(crop(20, 20, 40, 40), 'se', 10, 0, square), crop(20, 20, 50, 50));
  assert.deepEqual(drag(crop(20, 20, 40, 40), 'e', 20, 0, square), crop(20, 10, 60, 60));
  assert.deepEqual(drag(crop(20, 20, 40, 40), 'nw', -90, 0, square), crop(0, 0, 60, 60));
});

test('typed numbers: the place gives way to the size, the edited size to the other one by the aspect, no number to the whole', () => {
  assert.deepEqual(fit(crop(80, 0, 50, 50), 'left', free), crop(50, 0, 50, 50));
  assert.deepEqual(fit(crop(0, 0, 50, 30), 'height', square), crop(0, 0, 30, 30));
  assert.deepEqual(fit(crop(0, 0, 50, 30), 'width', square), crop(0, 0, 50, 50));
  assert.deepEqual(fit(crop(NaN, NaN, NaN, NaN), '', free), crop(0, 0, 100, 100));
  assert.deepEqual(fit(crop(0, 0, 100, 100), '', { ...square, aspect: 0.5 }), crop(0, 0, 50, 100));
});

test('whole pixels are inside the crop, and never none', () => {
  assert.deepEqual(pixels(crop(0, 0, 100, 100), 4000, 3000), { x: 0, y: 0, width: 4000, height: 3000 });
  assert.deepEqual(pixels(crop(33.34, 10, 33.33, 50), 1000, 10), { x: 334, y: 1, width: 332, height: 5 });
  assert.deepEqual(pixels(crop(99.9, 99.9, 0.1, 0.1), 3, 3), { x: 2, y: 2, width: 1, height: 1 });
});

test('any drag stays in the picture, keeps the aspect and does not shrink past the least (seeded)', () => {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  let checked = 0;
  for (let i = 0; i < 20000; i++) {
    const aspect = i % 2 ? 0.3 + random() * 3 : null;
    const limits = { aspect, width: 5, height: 5 };
    const start = fit(crop(random() * 100, random() * 100, random() * 100, random() * 100), '', limits);
    const handle = ['', 'n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'][i % 9];
    const now = drag(start, handle, random() * 300 - 150, random() * 300 - 150, limits);
    const shown = JSON.stringify({ limits, start, handle, now });
    assert.ok(now.left > -1e-9 && now.top > -1e-9 && now.left + now.width < 100 + 1e-9 && now.top + now.height < 100 + 1e-9, shown);
    assert.ok(now.width > 5 - 1e-9 && now.height > 5 - 1e-9, shown);
    if (aspect !== null) assert.ok(Math.abs(now.width / now.height - aspect) < 1e-6, shown);
    checked++;
  }
  assert.equal(checked, 20000);
});

test('a zoom: about the middle, the shape kept, moved in at an edge, held at the least size and the whole picture', () => {
  assert.equal(zoomOf(crop(0, 0, 100, 100)), 1);
  assert.equal(zoomOf(crop(10, 10, 25, 50)), 2, 'by the longer side');
  assert.deepEqual(zoomTo(crop(25, 25, 50, 50), 4, free), crop(37.5, 37.5, 25, 25), 'about the middle');
  assert.deepEqual(zoomTo(crop(0, 0, 50, 20), 1, free), crop(0, 0, 100, 40), 'moved in, its shape kept');
  assert.deepEqual(zoomTo(crop(25, 25, 50, 50), 0.5, free), crop(0, 0, 100, 100), 'no larger than the picture');
  assert.deepEqual(zoomTo(crop(40, 40, 20, 20), 100, square), crop(47.5, 47.5, 5, 5), 'no smaller than the least');
  for (const bad of [0, -1, NaN, Infinity * 0]) assert.deepEqual(zoomTo(crop(10, 10, 20, 20), bad, free), crop(10, 10, 20, 20), `zoom ${bad} leaves it`);
  /** A zoom there and back is where it was, where nothing was held. */
  const there = zoomTo(crop(30, 20, 40, 30), 5, free);
  const back = zoomTo(there, zoomOf(crop(30, 20, 40, 30)), free);
  for (const side of ['left', 'top', 'width', 'height']) assert.ok(Math.abs(back[side] - crop(30, 20, 40, 30)[side]) < 1e-9, side);
});

test('a quarter to the right: what was at the bottom left is at the top left; back is back, in percent and in pixels', () => {
  assert.deepEqual(turned(crop(0, 90, 20, 10), 1), crop(0, 0, 10, 20), 'the bottom left corner');
  assert.deepEqual(turned(crop(0, 0, 20, 10), 1), crop(90, 0, 10, 20), 'the top left one is at the top right');
  assert.deepEqual(turned(crop(10, 20, 30, 40), 2), crop(60, 40, 30, 40));
  assert.deepEqual(turned(crop(10, 20, 30, 40), -1), turned(crop(10, 20, 30, 40), 3));
  assert.deepEqual(turned(crop(10, 20, 30, 40), 0), crop(10, 20, 30, 40), 'CONTROL: no turn');
  /** 20 by 10 pixels, turned: 10 by 20. */
  assert.deepEqual(turned(crop(3, 1, 5, 4), 1, 20, 10), crop(5, 3, 4, 5));
  for (const quarters of [1, 2, 3]) {
    const [across, down] = quarters === 2 ? [20, 10] : [10, 20];
    assert.deepEqual(turned(turned(crop(3, 1, 5, 4), quarters, 20, 10), -quarters, across, down), crop(3, 1, 5, 4), `${quarters} and back`);
  }
});

test('a turned crop: the same part where it is free, and under a ratio its share of the largest, so four turns give its size back, and its place where no edge moved it', () => {
  /** 400 by 200 pixels, then 200 by 400. */
  const limits = (ratio, on) => ({ aspect: ratio === null ? null : on ? ratio * 2 : ratio / 2, width: 1, height: 1 });
  const free = turnedCrop(crop(10, 20, 30, 40), 1, limits(null, false), limits(null, true));
  assert.deepEqual(free, crop(40, 10, 40, 30));
  assert.deepEqual(turnedCrop(fit(crop(0, 0, 100, 100), '', limits(2, false)), 1, limits(2, false), limits(2, true)), crop(0, 37.5, 100, 25), 'the largest of 2 to 1 is the largest again');
  assert.deepEqual(turnedCrop(crop(25, 0, 25, 50), 1, limits(1, false), limits(1, true)), crop(50, 25, 50, 25), 'a square is the same part');
  for (const ratio of [null, 0.4, 1, 2, 3]) {
    for (const [at, sides] of [[40, ['left', 'top', 'width', 'height']], [30, ['width', 'height']]]) {
      const start = fit(crop(at, at, 20, 20), '', limits(ratio, false));
      let now = start;
      for (let i = 0; i < 4; i++) now = turnedCrop(now, 1, limits(ratio, i % 2 === 1), limits(ratio, i % 2 === 0));
      for (const side of sides) assert.ok(Math.abs(now[side] - start[side]) < 1e-9, `${ratio}, from ${at}: ${side}: ${now[side]}, not ${start[side]}`);
    }
  }
});

test('a pinch: the point between the fingers keeps its place in the crop, wherever they go, and the edges hold', () => {
  const at = { x: 30, y: 60 };
  assert.deepEqual(pinched(crop(20, 20, 40, 80), 1.25, at, at, free), crop(20, 20, 40, 80), 'CONTROL: no wider, no change');
  /** A quarter across and half down, before and after. */
  assert.deepEqual(pinched(crop(20, 20, 40, 80), 2.5, at, at, free), crop(25, 40, 20, 40));
  assert.deepEqual(pinched(crop(20, 20, 40, 80), 2.5, at, { x: 40, y: 50 }, free), crop(35, 30, 20, 40), 'taken along');
  assert.deepEqual(pinched(crop(20, 20, 40, 40), 2.5, at, { x: 0, y: 200 }, free), crop(0, 60, 40, 40), 'held at the edges');
  assert.deepEqual(pinched(crop(40, 40, 20, 20), 100, { x: 50, y: 50 }, { x: 50, y: 50 }, square), crop(47.5, 47.5, 5, 5), 'no smaller than the least');
});
