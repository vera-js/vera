/** tests/browser/keys.js on planted stalls: a browser row shows a stall only when a machine makes one. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trackKeys } from './browser/keys.js';

/**
 * A runner whose key's keydown, keyup and answer come at once (0), never (null), or when the given promise resolves. No
 * step waits on a clock: Windows rounds each timer up to about 16 ms, and three in a row passed the limit under test.
 */
const rig = ({ down = 0, up = 0, answer = 0 }, limit = 60) => {
  const target = new EventTarget();
  const got = [];
  target.addEventListener('keydown', () => got.push('keydown'));
  const step = async (when, type) => {
    if (when === null) return new Promise(() => {});
    await when;
    if (type) target.dispatchEvent(new Event(type));
  };
  const send = async () => {
    await step(down, 'keydown');
    await step(up, 'keyup');
    await step(answer);
    return true;
  };
  return { ...trackKeys(send, { target, limit }), got };
};

test('a key that arrives is answered as the runner answers it, and leaves nothing to drain', async () => {
  const { sendKeys, drain, got } = rig({});
  assert.equal(await sendKeys({ press: ' ' }), true);
  await drain();
  assert.deepEqual(got, ['keydown']);
});

test('a stall names its key and the stage it reached', async () => {
  await assert.rejects(rig({ down: null }).sendKeys({ press: ' ' }), /sendKeys\({"press":" "}\) stalled for 60 ms: no keydown reached the page/);
  await assert.rejects(rig({ up: null }).sendKeys({ press: 'Tab' }), /a keydown reached the page, its keyup did not/);
  await assert.rejects(rig({ answer: null }).sendKeys({ press: 'Tab' }), /its events reached the page, the runner did not answer/);
});

test('drain holds the next test until a late key has landed', async () => {
  let land;
  const promise = new Promise((resolve) => (land = resolve));
  const { sendKeys, drain, got } = rig({ down: promise });
  await assert.rejects(sendKeys({ press: ' ' }), /no keydown/);
  assert.deepEqual(got, [], 'CONTROL: the key was still on its way when its test failed');
  let drained = false;
  const draining = drain().then(() => (drained = true));
  await new Promise(setImmediate);
  assert.equal(drained, false, 'drain waits while the key is out');
  land();
  await draining;
  assert.deepEqual(got, ['keydown']);
});

test('drain fails, naming it, when a key never lands', async () => {
  const { sendKeys, drain } = rig({ down: null });
  await assert.rejects(sendKeys({ press: ' ' }), /no keydown/);
  await assert.rejects(drain(), /1 key press\(es\) still on their way after another 60 ms/);
});

/** The runner's time is a planted clock: each press says how long it took, and the one that never lands is out of time at once. */
test("a test's presses share one limit, and drain ends the count", async () => {
  let time = 0;
  const target = new EventTarget();
  const { sendKeys, drain } = trackKeys((took) => (took === null ? new Promise(() => {}) : ((time += took), Promise.resolve(true))), { target, limit: 60, now: () => time });
  for (const took of [20, 20, 20]) assert.equal(await sendKeys(took), true);
  await assert.rejects(sendKeys(null), /sendKeys\(null\) stalled for 0 ms: no keydown reached the page \(the 3 before it took 60 ms, and a test's keys have 60 ms in all\)/);
  await assert.rejects(drain(), /1 key press\(es\) still on their way after another 60 ms/);
  await assert.rejects(sendKeys(null), /sendKeys\(null\) stalled for 60 ms: no keydown reached the page$/, 'the next test has the whole limit');
});

test("the runner's own error is the test's error", async () => {
  const { sendKeys, drain } = trackKeys(async () => { throw new Error('Unknown command'); }, { target: new EventTarget(), limit: 60 });
  await assert.rejects(sendKeys({ press: ' ' }), /^Error: Unknown command$/);
  await drain();
});
