/**
 * **The plain menu bar's script in jsdom, both builds**: its roles and one tab stop as it is served, the arrows, an item that comes and goes, its mark taken off, one in a shadow root, what
 * development says, and the tag's farewell. Open menus, the mouse and the look are `tests/browser/menubar-plain.test.js`'s. jsdom starts no animation, so one added later is served here as
 * the focus comes to it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/menubar/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const BAR = (more = '') => `<div data-vera-menubar aria-label="D" ${more}><button id="a">A</button><button id="b">B</button><button id="c" disabled>C</button><a id="d" href="#d">D</a></div>`;
const state = (root) => [...root.querySelector('[data-vera-menubar]').children].map((item) => [item.id, item.getAttribute('role'), item.getAttribute('tabindex')]);
const key = (at, name) => at.dispatchEvent(new at.ownerDocument.defaultView.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true }));

test('it is a menubar of menuitems with one tab stop, the arrows pass a disabled item, and one added later is an item', async () => {
  const document = page(BAR());
  const bar = document.querySelector('[data-vera-menubar]');
  assert.deepEqual([bar.getAttribute('role'), state(document).map(([, role]) => role)], ['menubar', ['menuitem', 'menuitem', 'menuitem', 'menuitem']]);
  assert.equal(bar.querySelectorAll('[tabindex="0"]').length, 1);
  document.getElementById('b').focus();
  key(document.activeElement, 'ArrowRight');
  assert.equal(document.activeElement.id, 'd');
  bar.insertAdjacentHTML('beforeend', '<button id="e">E</button>');
  await task();
  key(document.activeElement, 'ArrowRight');
  assert.deepEqual([document.activeElement.id, document.activeElement.getAttribute('role')], ['e', 'menuitem']);
});

test('its mark taken off, it is as the page wrote it, and put back it is served as the focus comes', async () => {
  const document = page(BAR());
  const bar = document.querySelector('div');
  bar.removeAttribute('data-vera-menubar');
  await task();
  assert.equal(bar.outerHTML, BAR().replace(' data-vera-menubar', '').replace(' >', '>').replace('disabled>', 'disabled="">'));
  bar.setAttribute('data-vera-menubar', '');
  document.getElementById('a').focus();
  assert.equal(bar.getAttribute('role'), 'menubar');
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = BAR();
  adopt(adopted);
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => root.firstChild.getAttribute('role')), [null, 'menubar']);
});

test('development says a bar with no name and one of links only; production says nothing', async () => {
  codes();
  page('<div data-vera-menubar><button>A</button></div><div data-vera-menubar aria-label="N"><a href="#a">A</a></div>');
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['menubar-no-name', 'menubar-navigation']);
});

test('the tag says once for a page that it goes, with the markup to write in its place; production says nothing', async () => {
  const { window } = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true });
  for (const name of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[name] = window[name];
  const { flush } = await load('core');
  await load('vera-components/menubar');
  codes();
  const BARS = '<vera-menubar aria-label="D"><button>A</button></vera-menubar>';
  window.document.body.innerHTML = BARS + BARS;
  flush();
  await task();
  assert.equal(said.length, isProduction ? 0 : 1, said.join(' | '));
  if (!isProduction) assert.match(said[0], /data-vera-menubar/);
});
