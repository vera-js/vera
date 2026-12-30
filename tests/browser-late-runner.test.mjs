/** tests/browser/late-runner.js on planted times: a browser row shows a late runner only when a machine makes one. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ON } from './browser/engine.js';
import { LateRunner, VoidReading, heard, readTwice } from './browser/late-runner.js';

/** Inputs at the times given, each a `keydown` that says it came then; `now` is the last of them unless said. */
const at = (times, { limit = 500, count = times.length, now = times.at(-1), mark = null } = {}) => {
  const target = new EventTarget();
  let clock = mark;
  const hearing = heard('a word', limit, [[target, 'keydown']], () => clock);
  if (mark !== null) hearing.mark();
  for (const time of times) {
    const event = new Event('keydown');
    Object.defineProperty(event, 'timeStamp', { value: time });
    target.dispatchEvent(event);
  }
  clock = now;
  return () => hearing.check(count);
};

test('inputs in time pass, up to the limit; at it the reading is void, whichever two it lies between', () => {
  at([1000, 1100, 1599])();
  assert.throws(at([1000, 1500, 1510]), (error) => error instanceof LateRunner && error.message === "a word: 500 ms between two inputs, and the component's limit is 500 ms: void, not the component's");
  assert.throws(at([1000, 1010, 1613]), /a word: 603 ms between/);
});

test('the time may run from a mark of the row, and an input that never came is late once the limit is past', () => {
  at([1400], { mark: 1000, count: 2 })();
  assert.throws(at([1600], { mark: 1000, count: 2 }), LateRunner);
  assert.throws(at([], { mark: 1000, count: 2, now: 1700 }), LateRunner);
});

test('a wrong count is a failure of the row and no lateness (CONTROL that the inputs were heard)', () => {
  for (const [times, options, words] of [
    [[], { count: 2, now: 9000 }, /CONTROL: 2 inputs were to be heard, and 0 were/],
    [[1000], { count: 2, now: 1100 }, /CONTROL: 2 inputs were to be heard, and 1 were/],
    [[1000, 1010, 1020], { count: 2 }, /CONTROL: 2 inputs were to be heard, and 3 were/],
  ])
    assert.throws(at(times, options), (error) => !(error instanceof LateRunner) && words.test(error.message));
});

/** What `readTwice` did with a row whose readings end as `ends` says, one after another: an error to throw, or null. */
const run = async (ends) => {
  const did = [];
  const context = { test: { title: 'the row' }, timeout: (ms) => (ms === undefined ? 5000 : void did.push(`time ${ms}`)) };
  const log = console.log;
  console.log = (line) => did.push(line);
  let error = null;
  try {
    await readTwice(async function () {
      assert.equal(this, context, "the row has mocha's own context");
      did.push('read');
      const end = ends.shift();
      if (end) throw end;
    }, () => did.push('clear')).call(context);
  } catch (thrown) {
    error = thrown;
  } finally {
    console.log = log;
  }
  return { did, error };
};
/** The engine is named too: a gate's browser step runs three. */
const SAID = `VOID READING in ${ON}, read once more: the row: late`;

test('a void reading is said, cleared away and taken once more, with a whole time; a second one fails by name', async () => {
  assert.deepEqual(await run([null]), { did: ['read'], error: null });
  assert.deepEqual(await run([new LateRunner('late'), null]), { did: ['read', SAID, 'clear', 'time 5000', 'read'], error: null });
  assert.deepEqual(await run([new VoidReading('late'), null]), { did: ['read', SAID, 'clear', 'time 5000', 'read'], error: null }, 'a cause of its own');
  const again = new LateRunner('late again');
  assert.deepEqual(await run([new LateRunner('late'), again]), { did: ['read', SAID, 'clear', 'time 5000', 'read'], error: again });
});

test("the component's own failure is never tried twice, in the first reading or the second", async () => {
  const wrong = new Error('it stepped twice');
  assert.deepEqual(await run([wrong, null]), { did: ['read'], error: wrong });
  assert.deepEqual(await run([new LateRunner('late'), wrong]), { did: ['read', SAID, 'clear', 'time 5000', 'read'], error: wrong });
});
