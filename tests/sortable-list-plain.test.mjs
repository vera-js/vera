/**
 * **The page's own list with the mark, put in order in jsdom, both builds**: the list is its own host, so a press on another of its rows is a place, the words are under `data-vera-` names, a
 * mark taken off, a shadow root, the development lines and the sheet. The moves themselves are the tag's rows (`sortable-list.test.mjs`), over the same `serve.ts`, and real boxes and drags the
 * engines' (`tests/browser/sortable-list-plain.test.js`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/sortable-list/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const row = (name) => `<li id="${name}"><button type="button" data-vera-part="handle" aria-label="Move ${name}"></button> ${name}</li>`;
const LIST = (more = '', rows = ['Milk', 'Bread', 'Eggs']) => `<ul data-vera-sortable-list ${more}>${rows.map(row).join('')}</ul>`;
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  /** A column of rows, each 40px high with a 4px gap. */
  window.HTMLElement.prototype.getBoundingClientRect = function () {
    const at = this.localName === 'li' ? [...this.parentElement.children].indexOf(this) * 44 : 0;
    const height = this.localName === 'li' ? 40 : this.children.length * 44 - 4;
    return { top: at, bottom: at + height, left: 0, right: 100, width: 100, height };
  };
  adopt(window.document);
  return window.document;
};
const order = (list) => [...list.children].map((item) => item.id).join(' ');
const press = (node) => node.dispatchEvent(new (node.ownerDocument.defaultView.MouseEvent)('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
const handleOf = (root, name) => root.querySelector(`#${name} button`);

test('a press on a handle, then on another row, moves the item in the list itself, and its pair of events comes from the list', async () => {
  const document = page(LIST());
  const list = document.querySelector('ul');
  const heard = [];
  for (const type of ['beforesortablechange', 'sortablechange']) list.addEventListener(type, ({ target, detail }) => heard.push([type, target === list, detail.from, detail.to, order(list)]));
  assert.equal(list.getAttribute('role'), 'list');
  press(handleOf(document, 'Milk'));
  assert.equal(list.getAttribute('data-vera-sorting'), 'keyboard');
  press(document.getElementById('Eggs'));
  assert.deepEqual(heard, [
    ['beforesortablechange', true, 0, 2, 'Milk Bread Eggs'],
    ['sortablechange', true, 0, 2, 'Bread Eggs Milk'],
  ]);
  assert.equal(list.hasAttribute('data-vera-sorting'), false);
});

test('its words are read under data-vera- names (CONTROL: the tag\'s own name is not read)', async () => {
  const document = page(LIST('data-vera-lifted-message="{item} up, {position}/{count}" dropped-message="no"'));
  const spoken = async () => {
    await task(260);
    return document.querySelector('[data-vera-announce="polite"]')?.textContent ?? '';
  };
  press(handleOf(document, 'Bread'));
  assert.match(await spoken(), /Bread up, 2\/3/);
  press(document.getElementById('Milk'));
  assert.match(await spoken(), /Bread dropped, 1 of 3\./);
});

test('its mark taken off, it is as the page wrote it and nothing moves; put back, a press serves it', async () => {
  const document = page(LIST());
  const list = document.querySelector('ul');
  const written = '<ul>' + list.innerHTML + '</ul>';
  list.removeAttribute('data-vera-sortable-list');
  await task();
  assert.equal(list.outerHTML, written);
  press(handleOf(document, 'Milk'));
  assert.equal(list.outerHTML, written);
  list.setAttribute('data-vera-sortable-list', '');
  handleOf(document, 'Milk').focus();
  press(handleOf(document, 'Milk'));
  assert.equal(list.getAttribute('data-vera-sorting'), 'keyboard');
});

test('an <ol> gets no role, and an author\'s role stays', () => {
  const document = page(LIST().replaceAll('ul', 'ol') + LIST('role="listbox"'));
  assert.deepEqual([...document.querySelectorAll('[data-vera-sortable-list]')].map((list) => list.getAttribute('role')), [null, 'listbox']);
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = LIST();
  adopt(adopted);
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => root.firstChild.getAttribute('role')), [null, 'list']);
});

test('development says a mark on what is no list, a list with no handle and a handle with no name; production says nothing', async () => {
  for (const [markup, expected] of [
    [LIST(), []],
    ['<div data-vera-sortable-list></div>', ['sortable-list-no-list']],
    ['<ul data-vera-sortable-list><li>Milk</li></ul>', ['sortable-list-no-handle']],
    ['<ul data-vera-sortable-list><li><button data-vera-part="handle"></button>Milk</li></ul>', ['sortable-list-no-name']],
  ]) {
    codes();
    page(markup);
    await task();
    assert.deepEqual(codes(), isProduction ? [] : expected, markup);
  }
});
