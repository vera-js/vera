/**
 * **A hook's callback that is not a function is refused AT THE CALL, in both builds** (Brian's ruling, 2026-11-14).
 * `effect(undefined)` used to register and fail at its first run, far from the call that made it, and core's immediate
 * hook (`createHook`) returned `undefined` silently: the same mistake, two outcomes. Both now throw a `TypeError` coded
 * `callback-not-function` before anything is registered; the owner check still comes first (`no-owner`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './dist.mjs';

const core = await load('core');
const createHook = core.inserts.$s[2];
const NOT_FUNCTIONS = [['undefined', undefined], ['null', null], ['a number', 123], ['an object', { run() {} }], ['a string', 'fn']];

const throwsAtCall = (make, label) => {
  let error;
  try { make(); } catch (e) { error = e; }
  assert.ok(error instanceof TypeError, `${label}: a TypeError at the call (got ${error})`);
  assert.match(String(error.message), /callback-not-function/, `${label}: coded callback-not-function`);
};

test('effect(notAFunction) throws at the call, coded, before registering anything', () => {
  for (const [label, value] of NOT_FUNCTIONS) {
    const owner = {};
    throwsAtCall(() => core.effect(value, { owner }), `effect(${label})`);
  }
});

test('createHook({ callback: notAFunction }) throws at the call, coded (it returned undefined silently before)', () => {
  for (const [label, value] of NOT_FUNCTIONS) {
    const element = {};
    throwsAtCall(() => createHook({ element, priority: 50, callback: value }), `createHook(${label})`);
  }
});

test('the owner is checked first: no owner and no callback is no-owner, as before', () => {
  assert.throws(() => core.effect(undefined), /no-owner/);
  assert.throws(() => createHook({ priority: 50, callback: undefined }), /no-owner/);
});

test('control: a function is accepted by both, so the refusals above are about the callback alone', () => {
  const owner = {};
  const box = core.effect(() => {}, { owner });
  assert.equal(typeof box?.run, 'function', 'effect(fn) returns the effect');
  box.stop();
  const run = createHook({ element: {}, priority: 50, callback: () => {} });
  assert.equal(typeof run, 'function', 'createHook hands back its runner');
});

/**
 * **Core's immediate hook runs inside the write that wakes it.** The directives engine registers every directive's apply
 * through `createHook`, and `watch`'s loop cap rests on this: a firing woken while a watch's write is running belongs to
 * that write's cascade. Queued, a watch would wake after the write returned, see nothing running, and a loop would go
 * uncounted. Control: a default effect, queued, runs after the write.
 */
test('an immediate hook runs inside the write that wakes it (the directives watch cap depends on it)', async () => {
  const store = core.createStore({ n: 0 });
  const order = [];
  const run = createHook({ element: {}, priority: 30, callback: () => { order.push(`hook saw ${store.n}`); } });
  run(undefined, true);
  const owner = {};
  const queued = core.effect(() => { order.push(`effect saw ${store.n}`); }, { owner });
  queued.run();
  order.length = 0;
  store.n = 1;
  order.push('write returned');
  await new Promise((resolve) => setTimeout(resolve, 0));
  queued.stop();
  assert.equal(order[order.length - 1], 'effect saw 1', 'CONTROL: the queued effect ran after the write returned');
  assert.deepEqual(order.slice(0, 2), ['hook saw 1', 'write returned'], 'the immediate hook ran inside the write');
});
