/**
 * **An effect made after a setup, owned by the element** (`effect(fn, { owner: host })`, then `run()`): it ends with the element
 * as the setup's own do, and runs again when a kept one comes back. What a component stands on that is set up later than its
 * element, for a part that came late.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Event', 'CustomEvent', 'requestAnimationFrame', 'cancelAnimationFrame']) globalThis[key] = dom.window[key];
const { define, effect, flush, signal } = await load('core');
const doc = dom.window.document;
const task = () => new Promise((resolve) => setTimeout(resolve, 0));

const log = [];
const state = signal(0);
let setups = 0;
const setup = () => {
  setups++;
  effect(() => {
    log.push('own');
    return () => log.push('own gone');
  });
};
define('late-plain', setup);
define({ tag: 'late-kept', persist: 5 }, setup);

const made = async (tag) => {
  const host = doc.createElement(tag);
  doc.body.append(host);
  flush();
  await task();
  log.length = 0;
  effect(() => {
    log.push(`late ${state.value}`);
    return () => log.push('late gone');
  }, { owner: host }).run();
  return host;
};
/** A write, and what ran for it. */
const write = async () => {
  log.length = 0;
  state.value++;
  flush();
  await task();
  return log.map((line) => line.replace(/\d+/, ''));
};

test('it runs at once, follows what it read, and ends as its element is removed; the element set up again does not bring it back', async () => {
  const host = await made('late-plain');
  assert.equal(log.length, 1, 'run() ran it');
  assert.deepEqual(await write(), ['late gone', 'late '], 'CONTROL: a write runs it');
  log.length = 0;
  host.remove();
  assert.deepEqual(log.toSorted(), ['late gone', 'own gone'], 'both cleanups, in the removal itself');
  assert.deepEqual(await write(), [], 'and a write wakes nothing');
  const before = setups;
  doc.body.append(host);
  flush();
  await task();
  assert.deepEqual([setups - before, log], [1, ['own']], 'back, the setup runs: what it finds then is its own to serve');
  assert.deepEqual(await write(), []);
  host.remove();
});

test('on an element that is kept while it is out, it ends at the removal and runs again at the return, once', async () => {
  const host = await made('late-kept');
  log.length = 0;
  host.remove();
  assert.deepEqual(log.toSorted(), ['late gone', 'own gone']);
  assert.deepEqual(await write(), [], 'out of the page nothing wakes it');
  const before = setups;
  doc.body.append(host);
  flush();
  await task();
  assert.deepEqual([setups - before, log.map((line) => line.replace(/\d+/, '')).toSorted()], [0, ['late ', 'own']], 'kept: no setup, and each effect once');
  assert.deepEqual(await write(), ['late gone', 'late '], 'and it follows again');
  /** Past its time out it is torn down, so the process can end. */
  host.remove();
});
