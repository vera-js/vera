/**
 * **components-utils' `markEntering`, alone**: the entering mark a sheet's `@starting-style` keys on, on through the
 * first frame's styles and off at the frame after, read from no style (asking for the node's animations at once made
 * 200 alerts added in one task bring the page's styles up to date 200 times). A node still marked keeps its one pending
 * removal; with no frames it comes off at once; a node removed meanwhile throws nothing. Through the built bundle, both
 * builds, in jsdom with frames (`pretendToBeVisual`) and without; the motion the sheets start is read in
 * `browser/alert.test.js` and `browser/toast.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction } from './dist.mjs';

const { markEntering } = await import(`../packages/components-utils/dist/${isProduction ? 'vera-components-utils.min.js' : 'development/vera-components-utils.js'}`);
const MARK = 'data-x-entering';
const page = (visual) => new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: visual }).window;
const win = page(true);
const frame = () => new Promise((resolve) => win.requestAnimationFrame(() => resolve()));
/** A node in `w`'s page. */
const node = (w = win) => {
  const el = w.document.body.appendChild(w.document.createElement('div'));
  return el;
};

test('the mark is on through the first frame and off at the frame after', async () => {
  const el = node();
  markEntering(el, MARK);
  assert.equal(el.hasAttribute(MARK), true, 'in the task');
  await frame();
  assert.equal(el.hasAttribute(MARK), true, 'the first frame: its styles read the mark');
  await frame();
  assert.equal(el.hasAttribute(MARK), false, 'the frame after');
});

test('a node still marked keeps its one pending removal: entering again schedules none', async () => {
  const el = node();
  let asked = 0;
  const raf = win.requestAnimationFrame;
  win.requestAnimationFrame = (fn) => (asked++, raf.call(win, fn));
  try {
    markEntering(el, MARK);
    markEntering(el, MARK);
    assert.equal(asked, 1);
  } finally {
    win.requestAnimationFrame = raf;
  }
  await frame();
  await frame();
  assert.equal(el.hasAttribute(MARK), false);
});

test('after the mark comes off, entering again marks it again', async () => {
  const el = node();
  markEntering(el, MARK);
  await frame();
  await frame();
  markEntering(el, MARK);
  assert.equal(el.hasAttribute(MARK), true);
  await frame();
  await frame();
  assert.equal(el.hasAttribute(MARK), false);
});

test('taken off and entered again within its two frames: the new mark stays until its own two frames', async () => {
  const el = node();
  markEntering(el, MARK);
  await frame();
  el.removeAttribute(MARK);
  markEntering(el, MARK);
  await frame();
  assert.equal(el.hasAttribute(MARK), true, 'the first entry\'s removal leaves the second entry\'s mark');
  await frame();
  assert.equal(el.hasAttribute(MARK), false, 'its own removal, two frames after it');
});

test('with no frames the mark comes off at once (CONTROL: with frames it is still on)', () => {
  const bare = page(false);
  assert.equal(typeof bare.requestAnimationFrame, 'undefined', 'this jsdom draws no frames');
  const el = node(bare);
  markEntering(el, MARK);
  assert.equal(el.hasAttribute(MARK), false);
  const control = node();
  markEntering(control, MARK);
  assert.equal(control.hasAttribute(MARK), true, 'CONTROL');
});

test('a node removed before its frames: nothing throws, and the mark comes off as usual', async () => {
  const el = node();
  markEntering(el, MARK);
  el.remove();
  await frame();
  await frame();
  assert.equal(el.hasAttribute(MARK), false);
});
