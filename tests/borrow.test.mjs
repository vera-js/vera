/** **`borrow()`**: attributes written on the author's nodes go back where they are still as written, and only there. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { borrow, borrowStyle } from '../packages/components-utils/src/borrow.ts';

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

test('a style: written often, it goes back to the first value, with its priority; one the page changed stays', () => {
  const el = node('<b style="color: red !important; --mine: 1"></b>');
  const own = borrowStyle(el);
  for (const value of ['2', '3']) own.write('--mine', value);
  own.write('color', 'blue');
  own.write('--new', 'a');
  own.write('--theirs', 'a');
  assert.equal(el.style.getPropertyValue('--mine'), '3', 'CONTROL');
  el.style.setProperty('--theirs', 'b');
  own.giveBack();
  assert.deepEqual(
    [el.style.getPropertyValue('--mine'), el.style.getPropertyValue('color'), el.style.getPropertyPriority('color'), el.style.getPropertyValue('--new'), el.style.getPropertyValue('--theirs')],
    ['1', 'red', 'important', '', 'b'],
  );
});

test('a style value already there is not written again: no mutation (CONTROL: another value is)', () => {
  const el = node('<b style="--mine: 1"></b>');
  const own = borrowStyle(el);
  own.write('--mine', '2');
  const records = [];
  const watch = new el.ownerDocument.defaultView.MutationObserver((list) => records.push(...list));
  watch.observe(el, { attributes: true });
  own.write('--mine', '2');
  own.write('--mine', '2');
  assert.equal(watch.takeRecords().length, 0);
  own.write('--mine', '3');
  assert.equal(watch.takeRecords().length, 1, 'CONTROL');
  watch.disconnect();
  own.giveBack();
  assert.equal(el.style.getPropertyValue('--mine'), '1', 'given back to the first');
});

test('a style attribute that was not there is gone again', () => {
  const el = node('<b></b>');
  const own = borrowStyle(el);
  own.write('--a', '1');
  assert.equal(el.hasAttribute('style'), true, 'CONTROL');
  own.giveBack();
  assert.equal(el.hasAttribute('style'), false);
});

test('two values in turn, and the page writes the older one: it is the page\'s', () => {
  const el = node('<b hidden></b>');
  const own = borrow();
  own.write(el, 'hidden', null);
  own.write(el, 'hidden', '');
  el.removeAttribute('hidden');
  own.giveBack();
  assert.equal(el.hasAttribute('hidden'), false);
  el.hidden = true;
  own.write(el, 'hidden', null);
  own.write(el, 'hidden', '');
  own.write(el, 'hidden', null);
  own.giveBack();
  assert.equal(el.hasAttribute('hidden'), true, 'CONTROL: untouched, it is as it was');
});

test('one attribute alone, or the nodes asked for, can be given back first', () => {
  const [a, b] = [node('<b></b>'), node('<b></b>')];
  const own = borrow();
  for (const el of [a, b]) for (const name of ['title', 'lang']) own.write(el, name, 'ours');
  own.undo(a, 'title');
  assert.deepEqual([a.hasAttribute('title'), a.hasAttribute('lang')], [false, true]);
  own.giveBack((el) => el === a);
  assert.deepEqual([a.hasAttribute('lang'), b.title], [false, 'ours']);
  own.giveBack();
  assert.equal(b.hasAttribute('title'), false);
});

test('isOurs: written and as it was left, and not once the page has written it or it is given back', () => {
  const el = node('<b title="mine" lang="de"></b>');
  const own = borrow();
  own.write(el, 'title', 'ours');
  own.write(el, 'lang', 'de');
  assert.deepEqual([own.isOurs(el, 'title'), own.isOurs(el, 'lang'), own.isOurs(el, 'role')], [true, false, false]);
  el.title = 'theirs';
  assert.equal(own.isOurs(el, 'title'), false);
  own.write(el, 'title', 'ours');
  assert.equal(own.isOurs(el, 'title'), true, 'CONTROL: written again');
  own.giveBack();
  assert.deepEqual([own.isOurs(el, 'title'), el.title], [false, 'theirs']);
});
