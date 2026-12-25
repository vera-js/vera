/**
 * **The page's own scroller with the mark, as a virtual list in jsdom, both builds**: which rows it asks for, its options under `data-vera-` names and followed, its functions, also in the task
 * that adds it, a mark taken off, a shadow root, the development lines and the tag's farewell. jsdom lays nothing out: the scroller is 400 px high by hand and no row is measured. Real rows are the
 * engines' (`tests/browser/virtual-list-plain.test.js`, and the tag's `virtual-list.test.js`), over the same `serve.ts`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt, rangeOf, scrollToIndex, splice } = await load('vera-components/virtual-list/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));

const LIST = (more = 'data-vera-count="1000"', inner = '<ul></ul>') => `<div data-vera-virtual-list ${more} aria-label="Rows">${inner}</div>`;
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  for (const name of ['clientHeight', 'clientWidth']) Object.defineProperty(window.HTMLElement.prototype, name, { get: () => 400 });
  window.HTMLElement.prototype.scrollBy = () => {};
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const askedOf = (list) => {
  const asked = [];
  list.addEventListener('virtualrange', ({ detail }) => asked.push([detail.start, detail.end, detail.keep]));
  return asked;
};

test('it asks for the rows of its height and some more, and its options are followed (CONTROL: the tag\'s own names are not read)', async () => {
  const document = page(LIST('data-vera-count="1000" data-vera-estimate="40" data-vera-overscan="0" count="3"'));
  const list = document.querySelector('div');
  const asked = askedOf(list);
  await task();
  /** The 10 rows that fit in 400 px, and the one that starts at the edge. */
  assert.deepEqual(asked, [[0, 11, -1]]);
  assert.deepEqual(rangeOf(list), { start: 0, end: 11, keep: -1 });
  list.setAttribute('data-vera-estimate', '20');
  await task();
  assert.deepEqual(asked.at(-1), [0, 21, -1]);
  list.setAttribute('data-vera-count', '5');
  await task();
  assert.deepEqual(asked.at(-1), [0, 5, -1]);
  list.setAttribute('data-vera-count', '100');
  list.setAttribute('data-vera-columns', '4');
  await task();
  assert.deepEqual([list.getAttribute('data-vera-virtual-axis'), asked.at(-1)], ['grid', [0, 84, -1]]);
});

test('splice writes the count, and scrollToIndex asks for the rows there, also in the task that adds the list', async () => {
  const document = page('');
  document.body.innerHTML = LIST('data-vera-count="1000" data-vera-overscan="0"');
  const list = document.querySelector('div');
  assert.equal(list.hasAttribute('role') || list.querySelector('ul').hasAttribute('role'), false, 'CONTROL: not served yet');
  splice(list, 0, 0, 10);
  assert.equal(list.getAttribute('data-vera-count'), '1010');
  assert.equal(list.querySelector('ul').getAttribute('role'), 'list');
  const asked = askedOf(list);
  await task();
  scrollToIndex(list, 500);
  assert.equal(asked.at(-1)[0], 500);
  assert.deepEqual(rangeOf(document.createElement('div')), { start: 0, end: 0, keep: -1 }, 'one with no mark is served by nothing');
});

test('its mark taken off, it is as the page wrote it and asks for nothing', async () => {
  const document = page(LIST());
  const list = document.querySelector('div');
  await task();
  list.removeAttribute('data-vera-virtual-list');
  await task();
  assert.equal(list.outerHTML, '<div data-vera-count="1000" aria-label="Rows"><ul></ul></div>');
  const asked = askedOf(list);
  list.setAttribute('data-vera-count', '3');
  await task();
  assert.deepEqual(asked, []);
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = LIST();
  adopt(adopted);
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => root.querySelector('ul').getAttribute('role')), [null, 'list']);
});

test('development says a mark with no list and a page that renders no row, and once that the tag goes; production says nothing', async () => {
  /** What the lists of the rows before are told, a second after they came. */
  await task(1100);
  codes();
  page(LIST(undefined, '') + LIST());
  await task(1100);
  assert.deepEqual(codes(), isProduction ? [] : ['virtual-list-no-list', 'virtual-list-no-rows']);
  const { window } = new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = window[key];
  await load('vera-components/virtual-list');
  document.body.innerHTML = '<vera-virtual-list count="2"><ul></ul></vera-virtual-list>'.repeat(2);
  await task(1100);
  const goes = said.filter((line) => line.includes('virtual-list-tag-goes'));
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<div data-vera-virtual-list data-vera-count="10000">/);
});
