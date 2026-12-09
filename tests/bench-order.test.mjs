/**
 * **The bench tools' arm order is balanced, replays from its seed, and its control can fail** (2026-12-08).
 *
 * `bench/order.mjs` is the one order every tool that times arms against each other uses. Pinned here: over whole
 * blocks every arm sits in every slot equally often and every ordered pair runs back to back equally often, for 2..6
 * arms and in each mode on its own; the same seed gives the same orders and another seed other ones; a round count
 * that is not a whole number of blocks is refused; and the PLANT (`ORDER_PLANT=1`, the comparator "shuffle" the tools
 * once used) reads UNEQUAL by the control's own message, while an order that never ran is not read as balanced.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { assertWholeBlocks, blockSize, createOrder, runSeed, williams } from '../bench/order.mjs';

const arms = (n) => Array.from({ length: n }, (_, i) => `arm${i}`);
const NONE = {};

test('over whole blocks, every arm sits in every slot and every ordered pair is adjacent equally often (2..6 arms)', () => {
  let checked = 0;
  for (let n = 2; n <= 6; n++) {
    const { order, control } = createOrder(arms(n), 12345, NONE);
    const slot = new Map();
    const pair = new Map();
    for (let r = 0; r < 3 * blockSize(n); r++) {
      const o = order(r);
      assert.deepEqual([...o].sort(), arms(n), `round ${r} is a permutation of the arms (n=${n})`);
      o.forEach((a, k) => slot.set(`${a}@${k}`, (slot.get(`${a}@${k}`) ?? 0) + 1));
      for (let k = 1; k < n; k++) pair.set(`${o[k - 1]}>${o[k]}`, (pair.get(`${o[k - 1]}>${o[k]}`) ?? 0) + 1);
    }
    assert.equal(slot.size, n * n, `every arm reached every slot (n=${n})`);
    assert.equal(new Set(slot.values()).size, 1, `slot counts equal (n=${n})`);
    assert.equal(pair.size, n * (n - 1), `every ordered pair was adjacent (n=${n})`);
    assert.equal(new Set(pair.values()).size, 1, `pair counts equal (n=${n})`);
    const c = control();
    assert.equal(c.equal, true, c.line);
    assert.match(c.line, /^ORDER seed 12345 — run: slots equal .* within-round neighbors equal /);
    checked++;
  }
  assert.equal(checked, 5, 'the five arm counts were all checked');
});

test('each mode is balanced on its own, and the control reports every mode', () => {
  const { order, control } = createOrder(arms(3), 7, NONE);
  for (let r = 0; r < blockSize(3); r++) for (const mode of ['cold', 'steady']) order(r, mode);
  const c = control();
  assert.equal(c.equal, true, c.line);
  assert.match(c.line, /cold: slots equal .*; steady: slots equal /);
});

test('the same seed replays the same orders; another seed gives other ones', () => {
  const take = (seed) => { const { order } = createOrder(arms(4), seed, NONE); return Array.from({ length: 4 * blockSize(4) }, (_, r) => order(r).join()); };
  assert.deepEqual(take(99), take(99));
  assert.notDeepEqual(take(99), take(100));
});

test('the Williams rows: row 0 is 0, 1, n-1, 2, …, and odd n adds the mirror rows', () => {
  assert.deepEqual(williams(4)[0], [0, 1, 3, 2]);
  assert.deepEqual(williams(5)[0], [0, 1, 4, 2, 3]);
  assert.equal(williams(4).length, blockSize(4));
  assert.equal(williams(5).length, blockSize(5));
  assert.deepEqual(williams(5)[5], [...williams(5)[0]].reverse());
});

test('a round count that is not a whole number of blocks is refused, and a whole one is accepted', () => {
  assert.throws(() => assertWholeBlocks(4, 6), /6 rounds for 4 arms is not a whole number of balanced blocks: use a multiple of 4/);
  assert.throws(() => assertWholeBlocks(3, 3), /use a multiple of 6/);
  assert.throws(() => assertWholeBlocks(3, 0), /use a multiple of 6/);
  assert.doesNotThrow(() => assertWholeBlocks(4, 8));
  assert.doesNotThrow(() => assertWholeBlocks(3, 12));
});

test('the seed: BENCH_SEED replays, a bad one is refused, and none given draws a fresh 32-bit seed', () => {
  assert.equal(runSeed({ BENCH_SEED: '4242' }), 4242);
  assert.throws(() => runSeed({ BENCH_SEED: 'x' }), /BENCH_SEED must be an integer/);
  assert.throws(() => runSeed({ BENCH_SEED: '-1' }), /BENCH_SEED must be an integer/);
  const s = runSeed({});
  assert.ok(Number.isInteger(s) && s >= 0 && s <= 0xffffffff, String(s));
});

test('PLANT: the comparator sort (ORDER_PLANT=1) reads UNEQUAL by the control\'s own message', () => {
  const { order, control } = createOrder(arms(5), 12345, { ORDER_PLANT: '1' });
  for (let r = 0; r < 4 * blockSize(5); r++) order(r);
  const c = control();
  assert.equal(c.equal, false, c.line);
  assert.match(c.line, /\(ORDER_PLANT\)/);
  assert.match(c.line, /UNEQUAL/);
});

test('CONTROL: an order that handed out no rounds is not read as balanced', () => {
  const c = createOrder(arms(3), 1, NONE).control();
  assert.equal(c.equal, false);
  assert.match(c.line, /no rounds ordered/);
});

test('an order needs 2 or more distinct arms', () => {
  assert.throws(() => createOrder(['a'], 1, NONE), /2 or more distinct arm names/);
  assert.throws(() => createOrder(['a', 'a'], 1, NONE), /2 or more distinct arm names/);
});
