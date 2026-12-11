/** **`afterPaint()`**: the wiring two frames on, at once when eager or woken, once, and never after the release. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

globalThis.__DEV__ = true;
const { afterPaint } = await import('../packages/components-utils/src/after-paint.ts');

const place = (eager = false) => {
  const { window } = new JSDOM('<x-host></x-host>', { pretendToBeVisual: true });
  const host = window.document.querySelector('x-host');
  const said = [];
  const later = afterPaint(host, eager, () => {
    said.push('wired');
    return () => said.push('undone');
  });
  const frame = () => new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
  return { said, later, frame };
};

test('it wires two frames on: not in the insertion task, not at the first frame', async () => {
  const { said, frame } = place();
  assert.deepEqual(said, [], 'not in the task');
  await frame();
  assert.deepEqual(said, [], 'not at the first frame');
  await frame();
  await frame();
  assert.deepEqual(said, ['wired'], 'CONTROL: wired by the second');
});

test('eager wires at once', () => {
  const { said } = place(true);
  assert.deepEqual(said, ['wired']);
});

test('a wake wires at once and once: a second wake and the frames add nothing', async () => {
  const { said, later, frame } = place();
  later.wake();
  later.wake();
  assert.deepEqual(said, ['wired']);
  await frame();
  await frame();
  await frame();
  assert.deepEqual(said, ['wired']);
});

test('a release before the frames wires nothing, a wake after it neither; a release after wiring undoes it', async () => {
  const early = place();
  early.later.release();
  early.later.wake();
  await early.frame();
  await early.frame();
  await early.frame();
  assert.deepEqual(early.said, []);
  const wired = place(true);
  wired.later.release();
  wired.later.wake();
  assert.deepEqual(wired.said, ['wired', 'undone']);
});
