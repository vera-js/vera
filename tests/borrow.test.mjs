/** **`borrow()`**: attributes written on the author's nodes go back where they are still as written, and only there. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { borrow } from '../packages/components-utils/src/borrow.ts';

const node = (html) => new JSDOM(html).window.document.body.firstElementChild;

test('still ours: what was there comes back, an absent one is absent again, one taken off is there again', () => {
  const el = node('<b title="mine" hidden></b>');
  const own = borrow();
  own.write(el, 'title', 'ours');
  own.write(el, 'role', 'note');
  own.write(el, 'hidden', null);
  assert.equal(el.outerHTML, '<b title="ours" role="note"></b>', 'CONTROL');
  own.giveBack();
  assert.deepEqual([el.getAttribute('title'), el.hasAttribute('role'), el.getAttribute('hidden')], ['mine', false, '']);
});

test('changed by the page meanwhile: it stays, whether written, taken off or put on', () => {
  const el = node('<b title="mine" lang="en" hidden></b>');
  const own = borrow();
  own.write(el, 'title', 'ours');
  own.write(el, 'lang', 'de');
  own.write(el, 'hidden', null);
  el.title = 'theirs';
  el.removeAttribute('lang');
  el.setAttribute('hidden', 'until-found');
  own.giveBack();
  assert.deepEqual([el.title, el.hasAttribute('lang'), el.getAttribute('hidden')], ['theirs', false, 'until-found']);
});

test('two writes of one attribute unwind to the first value, or to what the page wrote between them', () => {
  const el = node('<b title="mine"></b>');
  const own = borrow();
  own.write(el, 'title', 'one');
  own.write(el, 'title', 'two');
  own.giveBack();
  assert.equal(el.title, 'mine');
  own.write(el, 'title', 'one');
  el.title = 'theirs';
  own.write(el, 'title', 'two');
  own.giveBack();
  assert.equal(el.title, 'theirs');
});

test('given back once: a second call touches nothing', () => {
  const el = node('<b></b>');
  const own = borrow();
  own.write(el, 'title', 'ours');
  own.giveBack();
  el.title = 'ours';
  own.giveBack();
  assert.equal(el.title, 'ours');
});
