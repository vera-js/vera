/**
 * **`@verajs/motion/tween` and `./playback` in a process that renders with `@verajs/ssr`.** Its DOM has
 * `requestAnimationFrame` and `matchMedia`, so neither says there is a browser; it has no `KeyframeEffect` and no
 * animations. `tween` took the frames for a browser's, and its promise rejected where it is documented never to.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './dist.mjs';

const { parsePage } = await import('@verajs/ssr');
const { tween } = await load('motion/tween');
const { playback } = await load('motion/playback');

/** What `run` answers, and every line printed meanwhile. */
const heard = async (run) => {
  const { warn, error } = console, said = [];
  console.warn = console.error = (...args) => said.push(args.join(' '));
  try { return [await run(), said]; } finally { Object.assign(console, { warn, error }); }
};

test('tween: the end value is given once, it answers true, and nothing is said of the ease', async () => {
  assert.deepEqual([typeof requestAnimationFrame, typeof matchMedia, typeof KeyframeEffect], ['function', 'function', 'undefined'], "CONTROL: the server's DOM is here");
  for (const options of [{}, { duration: 0.05 }, { duration: 0.05, ease: 'linear' }, { ease: 'spring(0.3)' }, { duration: 0 }]) {
    const seen = [];
    const [whole, said] = await heard(() => tween(0, 5, { ...options, onUpdate: (value) => { seen.push(value); } }));
    assert.deepEqual([whole, seen, said], [true, [5], []], JSON.stringify(options));
  }
});

test('tween: a signal aborted before it begins gives nothing and answers false', async () => {
  const seen = [];
  assert.equal(await tween(0, 5, { signal: AbortSignal.abort(), onUpdate: (value) => { seen.push(value); } }), false);
  assert.deepEqual(seen, []);
});

test('tween: an onUpdate that throws answers false, and its error is reported as uncaught', async () => {
  const thrown = new Error('planted');
  const { setTimeout: real } = globalThis;
  const tasks = [];
  globalThis.setTimeout = (task) => { tasks.push(task); };
  try {
    assert.equal(await tween(0, 5, { onUpdate() { throw thrown; } }), false);
  } finally {
    globalThis.setTimeout = real;
  }
  assert.equal(tasks.length, 1);
  assert.throws(tasks[0], thrown);
});

test('playback: every call answers, and nothing is written on an element whose motion has not started', async () => {
  const page = parsePage('<!doctype html><html><head></head><body><p data-vd-motion="{ play: 0.2 }">a</p><p data-vm-motion="vm1" data-vm-armed>b</p></body></html>');
  const [plain, armed] = page.querySelectorAll('p');
  for (const element of [plain, armed, document.createElement('p')]) {
    const [, said] = await heard(async () => {
      const one = playback(element);
      assert.equal(one.play().pause().seek(0.5).reverse(), one);
      one.rate = 2;
      assert.equal(one.rate, 2);
      await one.finished;
    });
    assert.deepEqual(said, []);
  }
  assert.deepEqual(plain.getAttributeNames(), ['data-vd-motion']);
});
