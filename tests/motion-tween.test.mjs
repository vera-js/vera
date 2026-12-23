/** **`@verajs/motion/tween` where there are no frames** (a server): the end value once, and it never rejects. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './dist.mjs';

const { tween } = await load('motion/tween');

test('with no frames the end value is given once, and it answers true', async () => {
  assert.equal(typeof requestAnimationFrame, 'undefined', 'CONTROL: this process has no frames');
  const seen = [];
  assert.equal(await tween(0, 5, { onUpdate: (value) => { seen.push(value); } }), true);
  assert.deepEqual(seen, [5]);
});

test('a signal aborted before it begins: nothing is given, and it answers false', async () => {
  const seen = [];
  assert.equal(await tween(0, 5, { signal: AbortSignal.abort(), onUpdate: (value) => { seen.push(value); } }), false);
  assert.deepEqual(seen, []);
});

test('an onUpdate that throws: false, no rejection, and the error is reported as uncaught', async () => {
  const thrown = new Error('planted');
  const reported = new Promise((resolve) => { process.once('uncaughtException', resolve); });
  assert.equal(await tween(0, 5, { onUpdate() { throw thrown; } }), false);
  assert.equal(await reported, thrown);
});
