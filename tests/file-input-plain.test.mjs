/**
 * **The page's own box around a file input, in jsdom, both builds**: the options and the words under `data-vera-` names, the states it writes, a mark taken off, one that left the page, a shadow
 * root and the development lines. What a pick, a drop and a removal do is the tag's rows (`file-input.test.mjs`), over the same `serve.ts`; the engines' own drop is
 * `tests/browser/file-input-plain.test.js`'s. jsdom has no `DataTransfer` and no `files` that can be set, so both are stand-ins here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/file-input/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const BOX = (more = '', input = 'multiple') => `<div data-vera-file-input ${more}><label>Files <input type="file" name="f" ${input}></label></div>`;
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body><form>${markup}</form></body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  window.DataTransfer = class {
    files = [];
    items = { add: (file) => this.files.push(file) };
  };
  Object.assign(window.URL, { createObjectURL: () => 'blob:1', revokeObjectURL: () => {} });
  for (const input of window.document.querySelectorAll('input')) Object.defineProperty(input, 'files', { value: [], writable: true, configurable: true });
  adopt(window.document);
  return window.document;
};
const file = (document, name, size = 10, type = 'text/plain') => new document.defaultView.File(['x'.repeat(size)], name, { type, lastModified: 1 });
const drag = (host, type, files) => {
  const event = new (host.ownerDocument.defaultView.Event)(type, { bubbles: true, cancelable: true });
  Object.assign(event, { dataTransfer: { types: ['Files'], files, items: [], dropEffect: '' } });
  host.dispatchEvent(event);
  return event.defaultPrevented;
};
const names = (root) => [...root.querySelectorAll('[data-vera-part="name"]')].map((node) => node.textContent);

test('files dropped on the box are the input\'s, listed in it, and the event is the box\'s; while they are over it, it says so', () => {
  const document = page(BOX());
  const host = document.querySelector('div');
  const heard = [];
  host.addEventListener('fileinputchange', ({ target, detail }) => heard.push([target === host, detail.reason, detail.added.length]));
  assert.equal(drag(host, 'dragenter', []), true);
  assert.deepEqual([host.hasAttribute('data-vera-dragging'), host.hasAttribute('data-dragging')], [true, false]);
  drag(host, 'drop', [file(document, 'a.txt'), file(document, 'b.txt')]);
  assert.equal(host.hasAttribute('data-vera-dragging'), false);
  assert.deepEqual([document.querySelector('input').files.length, names(host), heard], [2, ['a.txt', 'b.txt'], [[true, 'drop', 2]]]);
  host.querySelector('[data-vera-part="remove"]').click();
  assert.deepEqual(names(host), ['b.txt']);
});

test('the options and the words are read under data-vera- names (CONTROL: the tag\'s own names are not), and "false" is off', async () => {
  const document = page(BOX('data-vera-max-size="20" max-size="1" data-vera-remove-label="Quitar {name}" data-vera-size-message="{name}: mucho" data-vera-append="false" data-vera-previews="false"'));
  const host = document.querySelector('div'), input = document.querySelector('input');
  drag(host, 'drop', [file(document, 'a.txt', 10)]);
  assert.equal(input.validationMessage, '', 'CONTROL: under the most');
  drag(host, 'drop', [file(document, 'b.png', 30, 'image/png')]);
  assert.deepEqual([names(host), input.validationMessage], [['b.png'], 'b.png: mucho'], 'not joined');
  assert.equal(host.querySelector('[data-vera-part="remove"]').getAttribute('aria-label'), 'Quitar b.png');
  assert.deepEqual([host.querySelector('li').hasAttribute('data-vera-invalid'), host.querySelector('img')], [true, null]);
  host.setAttribute('data-vera-previews', '');
  host.setAttribute('data-vera-append', '');
  host.setAttribute('data-vera-max-size', '1kB');
  await task();
  assert.deepEqual([input.validationMessage, host.querySelectorAll('img').length], ['', 1], 'written later too');
  drag(host, 'drop', [file(document, 'c.txt')]);
  assert.deepEqual(names(host), ['b.png', 'c.txt']);
});

test('its mark taken off, it is the page\'s box again with the files still the input\'s; put back, it is served as the focus comes', async () => {
  const document = page(BOX());
  const host = document.querySelector('div'), input = document.querySelector('input');
  drag(host, 'drop', [file(document, 'a.txt')]);
  host.removeAttribute('data-vera-file-input');
  await task();
  assert.deepEqual([host.querySelectorAll('[data-vera-part],[data-vera-file-input-part]').length, input.files.length, drag(host, 'dragover', [])], [0, 1, false]);
  host.setAttribute('data-vera-file-input', '');
  input.focus();
  assert.deepEqual([names(host), drag(host, 'dragover', [])], [['a.txt'], true]);
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = BOX();
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => root.querySelector('input').hasAttribute('data-vera-file-input-part')), [false, true]);
});

test('development says a box with no file input and a size that is none, and nothing of the tag\'s going; production says nothing', async () => {
  codes();
  page(BOX());
  page('<div data-vera-file-input></div>');
  page(BOX('data-vera-max-size="big"'));
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['file-input-no-input', 'file-input-bad-size']);
});
