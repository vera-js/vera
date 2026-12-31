/**
 * **<vera-chip-group> over the author's own chips**, through its real bundle in jsdom: the role and the one tab stop it writes,
 * what is an item and what is not, the arrows, Home and End, Delete and Backspace clicking a remove button, focus kept in the row
 * when the chip that had it goes, what it warns (once, with a code), and what it gives back. jsdom has no layout: Up and Down
 * across wrapped lines, right to left and the look are the browser rows'. Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('error', (...args) => said.push(String(args[0])));
virtualConsole.on('warn', (...args) => said.push(String(args[0])));
virtualConsole.on('jsdomError', (error) => said.push(String(error.stack ?? error)));
console.warn = (...args) => said.push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;

const { flush } = await load('core');
await load('vera-components/chip-group');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
/** A removable chip. Its removal is the listener `mount` adds, as an author's would be (jsdom runs no inline handler). */
const chip = (name, more = '') => `<li data-vera-chip>${name} <button type="button" id="${name}" aria-label="Remove ${name}"${more}></button></li>`;
const ROW = `<ul role="list">${chip('a')}${chip('b')}${chip('c')}</ul>`;
const mount = async (inner = ROW, attributes = 'aria-label="Tags"') => {
  const holder = doc.createElement('div');
  holder.innerHTML = `<vera-chip-group ${attributes}>${inner}</vera-chip-group>`;
  holder.firstElementChild.addEventListener('click', (event) => event.target.closest('button')?.closest('[data-vera-chip]')?.remove());
  doc.body.append(holder);
  await settle();
  return holder.firstElementChild;
};
const drop = (el) => el.parentElement.remove();
const key = (target, name, init = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
const stops = (el) => [...el.querySelectorAll('[tabindex]')].map((item) => `${item.id || item.value}:${item.getAttribute('tabindex')}`);
const focused = () => doc.activeElement?.id || doc.activeElement?.localName;

test('the host is a toolbar with one tab stop over each chip\'s own control; a radio, a chip with no control and a hidden one are none; all of it given back', async () => {
  const el = await mount(
    `${chip('a')}<span data-vera-chip>static</span>` +
      '<label data-vera-chip><input type="checkbox" value="s"> S</label>' +
      '<label data-vera-chip><input type="radio" name="r" value="r1"> R</label>' +
      `<div hidden>${chip('h')}</div>${chip('b')}<span data-vera-chip><a href="#t" id="l">tag</a></span>`,
  );
  assert.equal(el.getAttribute('role'), 'toolbar');
  assert.deepEqual(stops(el), ['a:0', 's:-1', 'b:-1', 'l:-1']);
  assert.equal(said.length, 0, said.join(' | '));
  drop(el);
  await settle();
  assert.deepEqual([stops(el), el.hasAttribute('role'), el.hasAttribute('data-vera-chip-group')], [[], false, false]);
  const own = await mount(ROW, 'aria-label="Tags" role="group"');
  assert.equal(own.getAttribute('role'), 'group', 'a role of the page\'s stays');
  drop(own);
});

test('chips written as <vera-chip> are items as marked ones are: a button, a link, a filter\'s checkbox; not a radio, nor a button that is no chip\'s', async () => {
  const el = await mount(
    '<vera-chip>a <button type="button" id="ta" aria-label="Remove a"></button></vera-chip><vera-chip>static</vera-chip>' +
      '<vera-chip><label><input type="checkbox" value="ts"> S</label></vera-chip><vera-chip><label><input type="radio" name="tr" value="tr1"> R</label></vera-chip>' +
      '<vera-chip><a href="#t" id="tl">tag</a></vera-chip><button type="button" id="none">more</button>',
  );
  assert.deepEqual(stops(el), ['ta:0', 'ts:-1', 'tl:-1']);
  doc.getElementById('ta').focus();
  key(doc.activeElement, 'End');
  assert.equal(focused(), 'tl');
  drop(el);
});

test('Left, Right, Home and End move focus and the tab stop, and wrap', async () => {
  const el = await mount();
  doc.getElementById('a').focus();
  for (const [name, to] of [
    ['ArrowRight', 'b'],
    ['ArrowRight', 'c'],
    ['ArrowRight', 'a'],
    ['ArrowLeft', 'c'],
    ['Home', 'a'],
    ['End', 'c'],
  ]) {
    key(doc.activeElement, name);
    assert.equal(focused(), to, name);
  }
  assert.deepEqual(stops(el), ['a:-1', 'b:-1', 'c:0']);
  drop(el);
});

test('Delete and Backspace click a remove button and are taken; an aria-disabled one is not clicked; a checkbox keeps them', async () => {
  const el = await mount(`<ul role="list">${chip('a')}${chip('b', ' aria-disabled="true"')}</ul><label data-vera-chip><input type="checkbox" value="s"> S</label>`);
  let clicks = 0;
  el.addEventListener('click', () => clicks++);
  const b = doc.getElementById('b');
  assert.equal(key(b, 'Delete'), false, 'taken');
  assert.deepEqual([clicks, b.isConnected], [0, true], 'aria-disabled: not clicked');
  assert.equal(key(el.querySelector('input'), 'Backspace'), true, 'a checkbox\'s key is its own');
  assert.equal(key(doc.getElementById('a'), 'Backspace', { ctrlKey: true }), true, 'CONTROL: with Ctrl, the page\'s');
  assert.equal(key(doc.getElementById('a'), 'Backspace'), false);
  assert.deepEqual([clicks, doc.getElementById('a')], [1, null], 'clicked, and the author\'s listener removed it');
  drop(el);
});

test('the chip that had focus goes: focus to the one now in its place, else the one before; a focus the page moved is the page\'s', async () => {
  const el = await mount(`<ul role="list">${chip('a')}${chip('b')}${chip('c')}${chip('d')}</ul>`);
  doc.getElementById('b').focus();
  key(doc.activeElement, 'Delete');
  await settle();
  assert.deepEqual([focused(), stops(el)], ['c', ['a:-1', 'c:0', 'd:-1']], 'the next');
  doc.getElementById('d').focus();
  key(doc.activeElement, 'Backspace');
  await settle();
  assert.equal(focused(), 'c', 'the last went: the one before');
  doc.getElementById('c').closest('li').hidden = true;
  await settle();
  assert.equal(focused(), 'a', 'hidden, it is gone too');
  const outside = doc.body.appendChild(doc.createElement('button'));
  outside.id = 'outside';
  el.addEventListener('click', () => outside.focus(), { once: true });
  key(doc.activeElement, 'Delete');
  await settle();
  assert.equal(focused(), 'outside', 'the page moved it');
  outside.remove();
  drop(el);
});

test('a disabled chip earlier in the row does not shift where focus goes; a disabled one in its place is passed for the next', async () => {
  const el = await mount(`<ul role="list">${chip('a', ' disabled')}${chip('b')}${chip('c')}${chip('d')}${chip('e')}</ul>`);
  doc.getElementById('c').focus();
  key(doc.activeElement, 'Delete');
  await settle();
  assert.equal(focused(), 'd', 'the chip now in its place');
  doc.getElementById('b').disabled = true;
  doc.getElementById('e').focus();
  doc.getElementById('e').closest('li').remove();
  await settle();
  assert.equal(focused(), 'd', 'the last went: the one before');
  doc.getElementById('d').focus();
  doc.getElementById('d').closest('li').remove();
  await settle();
  assert.equal(focused(), 'body', 'only disabled ones are left: none');
  drop(el);
});

test('several chips go in one turn: focus to the next that is still there, whichever went before it', async () => {
  for (const [gone, next] of [['ac', 'd'], ['abc', 'd'], ['cd', 'e'], ['ce', 'd'], ['cde', 'b']]) {
    const el = await mount(`<ul role="list">${[...'abcde'].map((name) => chip(name)).join('')}</ul>`);
    doc.getElementById('c').focus();
    for (const name of gone) doc.getElementById(name).closest('li').remove();
    await settle();
    assert.equal(focused(), next, gone);
    drop(el);
  }
  const el = await mount();
  doc.getElementById('b').focus();
  el.querySelector('ul').innerHTML = `${chip('x')}${chip('y')}${chip('z')}`;
  await settle();
  assert.equal(focused(), 'y', 'every chip another: the one at its place');
  drop(el);
});

test('focus that left the row for elsewhere is not brought back when a chip goes later', async () => {
  const el = await mount();
  const outside = doc.body.appendChild(doc.createElement('button'));
  doc.getElementById('b').focus();
  outside.focus();
  doc.getElementById('b').closest('li').remove();
  await settle();
  assert.equal(doc.activeElement, outside);
  doc.getElementById('a').focus();
  doc.getElementById('a').blur();
  await settle();
  doc.getElementById('a').closest('li').remove();
  await settle();
  assert.equal(doc.activeElement, doc.body, 'focus let go of, a task before: not taken back');
  outside.remove();
  drop(el);
});

test('a chip added later is a stop of the group at once, not a stop of its own', async () => {
  const el = await mount();
  el.querySelector('ul').insertAdjacentHTML('beforeend', chip('e'));
  await settle();
  assert.equal(doc.getElementById('e').getAttribute('tabindex'), '-1');
  drop(el);
});

test('development warns once, with a code, when the group has no name; production says nothing', async () => {
  said.length = 0;
  const el = await mount(ROW, '');
  const lines = said.splice(0);
  if (isProduction) assert.deepEqual(lines, []);
  else {
    assert.equal(lines.length, 1, lines.join(' | '));
    assert.match(lines[0], /^\[vera\] .*chip-group-no-label/);
  }
  drop(el);
  await mount(ROW, 'aria-labelledby="x"').then(drop);
  assert.deepEqual(said, [], 'CONTROL: named, nothing');
});

test('a link chip is moved over by the arrows, and Delete on it is the page\'s, never a click', async () => {
  const el = await mount(`${chip('a')}<span data-vera-chip><a href="#t" id="l">tag</a></span>`);
  let clicks = 0;
  el.addEventListener('click', () => clicks++);
  doc.getElementById('a').focus();
  key(doc.activeElement, 'ArrowRight');
  assert.equal(focused(), 'l');
  assert.equal(key(doc.activeElement, 'Delete'), true, 'not taken');
  assert.equal(clicks, 0);
  drop(el);
});
