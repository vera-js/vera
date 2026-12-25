/**
 * **The page's own box around a gradient's text field, in jsdom, both builds**: an edit, the words under `data-vera-` names, a mark taken off, a form's reset, a shadow root and the
 * development lines, the tag's own going among them. The editing of the text is `gradient-editor-text.test.mjs`'s, and the bar and the dial are `tests/browser/gradient-editor.test.js`'s, over the same
 * `serve.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/gradient-editor/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
/** jsdom says on its own console that it has no canvas; that is the net's limit. */
const page = (markup, serve = adopt) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  globalThis.MutationObserver = window.MutationObserver;
  serve(window.document);
  return window.document;
};
const part = (host, name) => host.querySelector(`[data-vera-part="${name}"]`);
/** A control of ours, moved as a user moves it. */
const slide = (host, name, value) => {
  const control = part(host, name);
  const { Event } = host.ownerDocument.defaultView;
  control.value = value;
  for (const type of ['input', 'change']) control.dispatchEvent(new Event(type, { bubbles: true }));
};

const TEXT = 'linear-gradient(90deg, #ff0000, #0000ff 80%)';
const BOX = (more = '') => `<form><div data-vera-gradient-editor ${more}><label>Background <input name="g" value="${TEXT}"></label></div></form>`;

test('the box writes its field: the angle changed is the field\'s own input and change, and a button adds a stop', () => {
  const document = page(BOX());
  const host = document.querySelector('div'), field = document.querySelector('[name="g"]');
  const heard = [];
  for (const type of ['input', 'change']) document.addEventListener(type, ({ target }) => heard.push([type, target === field]));
  slide(host, 'angle', '45');
  assert.deepEqual([field.value, heard], [TEXT.replace('90deg', '45deg'), [['input', true], ['change', true]]]);
  part(host, 'add').click();
  assert.equal(host.querySelectorAll('[data-vera-part="stop"]').length, 3);
});

test('the words are read under data-vera- names (CONTROL: the tag\'s own names are not)', () => {
  const host = page(BOX('data-vera-add-text="Añadir" data-vera-color-text="Color {n}" undo-text="No"')).querySelector('div');
  assert.deepEqual([part(host, 'add').textContent, part(host, 'color').getAttribute('aria-label'), part(host, 'undo').textContent], ['Añadir', 'Color 1', 'Undo remove']);
});

test('its mark taken off, the markup is as it was; put back, it is served as the focus comes; a reset is followed', async () => {
  const document = page(BOX());
  const host = document.querySelector('div');
  assert.notEqual(part(host, 'panel'), null, 'CONTROL: served');
  const before = document.createElement('div');
  before.innerHTML = BOX();
  host.removeAttribute('data-vera-gradient-editor');
  before.querySelector('div').removeAttribute('data-vera-gradient-editor');
  await task();
  assert.equal(host.outerHTML, before.querySelector('div').outerHTML);
  host.setAttribute('data-vera-gradient-editor', '');
  host.querySelector('[name="g"]').focus();
  slide(host, 'angle', '45');
  assert.equal(part(host, 'angle').value, '45');
  document.querySelector('form').reset();
  await task();
  assert.equal(part(host, 'angle').value, '90');
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = BOX();
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => part(root, 'panel') !== null), [false, true]);
});

test('development says a box with no text field, and once for a page that the tag goes, with the markup to write in its place; production says nothing', async () => {
  codes();
  page(BOX());
  page('<div data-vera-gradient-editor></div>');
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['gradient-editor-no-field']);
  const { window } = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = window[key];
  const { flush } = await load('core');
  await load('vera-components/gradient-editor');
  const tag = '<vera-gradient-editor><label>B <input></label></vera-gradient-editor>';
  window.document.body.innerHTML = tag + tag;
  flush();
  await task(20);
  assert.equal(window.document.querySelectorAll('[data-vera-part="panel"]').length, 2, 'CONTROL: served');
  assert.equal(said.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(said[0], /<div data-vera-gradient-editor>.*\(gradient-editor-tag-goes\)/s);
});
