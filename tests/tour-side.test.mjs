/** **The side a tour's step goes on** (`sideFor`): the wanted one where it fits, else the first that does, read right to left too. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sideFor } from '../packages/components/tour/src/tour/side.ts';

const view = { width: 1000, height: 800 };
const step = { width: 300, height: 200 };
const at = (left, top, width, height) => ({ left, top, width, height });

test('the wanted side where there is room', () => {
  for (const side of ['top', 'bottom', 'start', 'end']) assert.equal(sideFor(at(450, 350, 100, 100), step, view, side, false), side);
});

test('no room there: the first side that has it', () => {
  assert.equal(sideFor(at(450, 700, 100, 60), step, view, 'bottom', false), 'top');
  assert.equal(sideFor(at(0, 0, 200, 800), step, view, 'bottom', false), 'end', 'a full-height bar on the left');
  assert.equal(sideFor(at(800, 0, 200, 800), step, view, 'bottom', false), 'start', 'and on the right');
});

test('start and end swap right to left', () => {
  assert.equal(sideFor(at(0, 0, 200, 800), step, view, 'bottom', true), 'start');
  assert.equal(sideFor(at(800, 0, 200, 800), step, view, 'end', true), 'end');
});

test('exactly enough is room, one pixel less is not', () => {
  assert.equal(sideFor(at(0, 0, 1000, 580), step, view, 'bottom', false), 'bottom');
  assert.equal(sideFor(at(0, 219, 1000, 581), step, view, 'top', false), 'top', 'no side fits: the wanted one');
  assert.equal(sideFor(at(0, 0, 680, 581), step, view, 'bottom', false), 'end');
});
