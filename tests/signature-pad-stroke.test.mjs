/** **@vera-components/signature-pad's stroke math, from source**: what a value may hold, and the outline made of a stroke's points. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outline, strokesIn } from '../packages/components/signature-pad/src/signature-pad/stroke.ts';

const line = (count, { step = 10, time = 10, p = () => 0.5 } = {}) => Array.from({ length: count }, (_, i) => ({ x: 100 + i * step, y: 100, t: i * time, p: p(i) }));
/** How tall the shape is at its tallest: the line above is level, so that is its width. */
const tall = (data) => {
  const ys = [...data.replace(/A[^A-Z]*/g, (arc) => `L${arc.trim().split(/[ A]/).slice(-2).join(' ')}`).matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((pair) => Number(pair[2]));
  return Math.max(...ys) - Math.min(...ys);
};

test('a value of path letters and numbers is its strokes, and anything else is none', () => {
  assert.deepEqual(strokesIn('M1 2L3 4Z M5 6L7 -8.5Z'), ['M1 2L3 4Z', 'M5 6L7 -8.5Z']);
  for (const bad of ['M1 2"><script>', 'M1 2 url(x)', 'M1 2&quot;', '<path>', null, undefined, 7, '']) assert.deepEqual(strokesIn(bad), [], String(bad));
});

test('what it draws is a value it takes back, one shape a stroke, with no number that is none', () => {
  const samples = [line(1), line(2), line(40), [...line(5), ...line(5).reverse()], [{ x: 5, y: 5, t: 0, p: 0 }, { x: 5, y: 5, t: 0, p: 1 }], line(3, { time: 0 })];
  for (const points of samples) {
    const data = outline(points, 8, 1);
    assert.deepEqual(strokesIn(data), [data]);
    assert.match(data, /^M.*Z$/);
    assert.doesNotMatch(data, /NaN|Infinity|e-/);
  }
  assert.equal(outline([], 8, 1), '');
});

test('a pen that gives pressure is wider when pressed, and one that gives none is wider when slow', () => {
  const rising = outline(line(40, { p: (i) => 0.1 + i / 50 }), 8, 1);
  const light = outline(line(40, { p: (i) => (i % 2 === 0 ? 0.1 : 0.15) }), 8, 1);
  assert.ok(tall(rising) > tall(light) * 1.5, `${tall(rising)} and ${tall(light)}`);
  const slow = outline(line(40, { time: 100 }), 8, 1);
  const fast = outline(line(40, { step: 40, time: 4 }).map((point, i) => (i === 0 ? { ...point } : point)), 8, 1);
  const end = (data) => Number(/A([\d.]+)/.exec(data)[1]);
  assert.ok(end(slow) > end(fast) * 1.5, `${end(slow)} and ${end(fast)}`);
});

test('thinning 0 is one width whatever the speed', () => {
  assert.equal(tall(outline(line(40, { time: 100 }), 8, 0)), 8);
  assert.equal(tall(outline(line(40, { step: 40, time: 4 }), 8, 0)), 8);
});
