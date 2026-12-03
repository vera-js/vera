/**
 * **@vera-hooks/virtual-range against the plain way of doing it**: an array of sizes, summed each time. Every answer of a
 * seeded run of measures, splices and questions is compared with it. The range, the ends and an empty list have rows of
 * their own.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extendSeeds } from './fuzz-seeds.mjs';
import { load } from './dist.mjs';

const { createVirtualRange } = await load('vera-hooks/virtual-range');

/** mulberry32. */
const randomFrom = (seed) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

test('every offset and index is the one of a plain array, through measures and splices', () => {
  let asked = 0;
  for (const seed of extendSeeds([1, 2, 3, 4, 5, 6])) {
    const random = randomFrom(seed);
    const upTo = (n) => Math.floor(random() * (n + 1));
    const estimate = 10 + upTo(40);
    let plain = new Array(upTo(60)).fill(estimate);
    const list = createVirtualRange({ count: plain.length, estimate });
    for (let turn = 0; turn < 300; turn++) {
      const what = random();
      if (what < 0.5 && plain.length > 0) {
        const index = upTo(plain.length - 1);
        const size = 1 + upTo(200);
        assert.equal(list.measure(index, size), size - plain[index], `seed ${seed}, turn ${turn}`);
        plain[index] = size;
      } else if (what < 0.65) {
        const at = upTo(plain.length);
        const removed = upTo(5);
        const added = upTo(6);
        list.splice(at, removed, added);
        plain = [...plain.slice(0, at), ...new Array(added).fill(estimate), ...plain.slice(at + removed)];
      }
      const index = upTo(plain.length);
      const sum = plain.slice(0, index).reduce((a, b) => a + b, 0);
      const total = plain.reduce((a, b) => a + b, 0);
      const offset = upTo(total + 20) - 10;
      let at = 0;
      for (let end = plain[0]; at < plain.length - 1 && end <= offset; end += plain[++at]);
      assert.deepEqual([list.count, list.offsetOf(index), list.total(), list.indexAt(offset)], [plain.length, sum, total, at], `seed ${seed}, turn ${turn}`);
      asked++;
    }
  }
  assert.ok(asked >= 1800, `CONTROL: ${asked}`);
});

test('the range is what is seen and the overscan, more of it where the scrolling goes, within the ends', () => {
  const list = createVirtualRange({ count: 100, estimate: 10, overscan: 4 });
  assert.deepEqual(list.range({ top: 300, height: 50 }), { start: 26, end: 40 });
  assert.deepEqual(list.range({ top: 300, height: 50, travel: 1 }), { start: 28, end: 40 });
  assert.deepEqual(list.range({ top: 300, height: 50, travel: -1 }), { start: 26, end: 38 });
  assert.deepEqual(list.range({ top: -40, height: 50 }), { start: 0, end: 6 });
  assert.deepEqual(list.range({ top: 5000, height: 50 }), { start: 95, end: 100 });
  assert.deepEqual(list.range({ top: 0, height: 0 }), { start: 0, end: 0 }, 'not laid out');
});

test('no rows, then some; a row that is not laid out, or not there, changes nothing', () => {
  const list = createVirtualRange({ count: 0, estimate: 10 });
  assert.deepEqual([list.total(), list.indexAt(50), list.range({ top: 0, height: 50 })], [0, 0, { start: 0, end: 0 }]);
  list.splice(0, 0, 3);
  assert.equal(list.total(), 30);
  for (const [index, size] of [[1, 0], [1, NaN], [-1, 50], [3, 50]]) assert.equal(list.measure(index, size), 0, `${index}, ${size}`);
  assert.equal(list.total(), 30);
  assert.equal(list.measure(1, 25), 15);
  assert.equal(list.total(), 45, 'CONTROL');
});

test('a row is named at its own start whatever fraction its size is, and the one above it just before', () => {
  for (const [name, part] of [['whole (CONTROL)', 1], ['64ths', 64], ['60ths', 60], ['7ths', 7]]) {
    const random = randomFrom(9);
    const list = createVirtualRange({ count: 5000, estimate: 40 });
    for (let i = 0; i < 20000; i++) list.measure(Math.floor(random() * 5000), (1 + Math.floor(random() * 100 * part)) / part);
    let off = 0;
    for (let i = 1; i < 5000; i++) if (list.indexAt(list.offsetOf(i)) !== i || list.indexAt(list.offsetOf(i) - 0.01) !== i - 1) off++;
    assert.equal(off, 0, name);
  }
});

test('a size that is no size and an index that is no index change nothing', () => {
  const list = createVirtualRange({ count: 4, estimate: 10 });
  for (const [index, size] of [[1.5, 20], [1, Infinity], [NaN, 20], ['1', 20]]) assert.equal(list.measure(index, size), 0, `${index}, ${size}`);
  assert.deepEqual([0, 1, 2, 3, 4].map(list.offsetOf), [0, 10, 20, 30, 40]);
  assert.equal(list.measure(1, 20), 10, 'CONTROL');
});
