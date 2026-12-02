/**
 * **<vera-toast>'s decisions, with no DOM**: how long a toast stays, what stops its time, which show, what a drag is.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { admitted, axisOf, durationOf, parseDuration, parseMax, paused, swiped } from '../packages/components/toast/src/toast/decide.ts';

const ATTENTION = { hovered: false, focused: false, hidden: false, behindModal: false };

test('a duration is a positive number or none, and nothing is guessed from anything else', () => {
  assert.equal(parseDuration('8000'), 8000);
  assert.equal(parseDuration(' none '), Infinity);
  for (const bad of [null, '', '0', '-1', '5s', 'Infinity']) assert.equal(parseDuration(bad), null, String(bad));
});

test('its own duration, then a question stays, then the region, then the length of the text', () => {
  assert.equal(durationOf(1000, 9000, true, 500), 1000);
  assert.equal(durationOf(null, 9000, true, 5), Infinity, 'the usual time never takes a question away');
  assert.equal(durationOf(null, 9000, false, 500), 9000);
  assert.equal(durationOf(null, null, false, 5), 5000, 'never under five seconds by itself');
  assert.equal(durationOf(null, null, false, 100), 8000);
});

test('time stops for a pointer, focus or a hidden tab; behind a modal only for a toast that asks', () => {
  assert.equal(paused(ATTENTION, true), false, 'CONTROL: it runs');
  for (const why of ['hovered', 'focused', 'hidden']) assert.equal(paused({ ...ATTENTION, [why]: true }, false), true, why);
  assert.equal(paused({ ...ATTENTION, behindModal: true }, false), false);
  assert.equal(paused({ ...ATTENTION, behindModal: true }, true), true);
});

test('only timed toasts count toward max, and they come in order', () => {
  assert.deepEqual(admitted([true, true, true], 2), [true, true, false]);
  assert.deepEqual(admitted([false, false, true, false, true], 1), [true, true, true, true, false]);
  assert.deepEqual(admitted([], 3), []);
  assert.deepEqual(['1', '12', null, '0', 'two', '1.5'].map(parseMax), [1, 12, 3, 3, 3, 3]);
});

test('a drag is undecided, then a swipe or a scroll; far or fast closes', () => {
  assert.equal(axisOf(3, 3), 'none');
  assert.equal(axisOf(-20, 5), 'inline');
  assert.equal(axisOf(5, 20), 'block');
  assert.equal(swiped(-45, 10_000), true, 'far, however slow');
  assert.equal(swiped(20, 100), true, 'short and fast');
  assert.equal(swiped(20, 1000), false);
  assert.equal(swiped(0, 0), false);
});
