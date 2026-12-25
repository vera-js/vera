/**
 * **@verajs/hooks/sortable: importing it changes nothing** (written by `scripts/new-package.mjs`): a hook registers no element and
 * says nothing at import. And one row of its own: a host that is itself its list. The moves are the components' suites'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

test('importing @verajs/hooks/sortable registers nothing and says nothing', async () => {
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  const { warn, error } = console;
  console.warn = console.error = (...args) => said.push(String(args[0]));
  const define = customElements.define;
  let defined = 0;
  customElements.define = (...args) => (defined++, define.apply(customElements, args));
  try {
    await load('hooks/sortable');
  } finally {
    Object.assign(console, { warn, error });
    customElements.define = define;
  }
  assert.equal(defined, 0, 'no element is registered');
  assert.deepEqual(said, []);
});

test('a host that is its own list: a press on another row is a place there (CONTROL: with the list inside the host)', async () => {
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  const { document, MouseEvent, HTMLElement } = dom.window;
  HTMLElement.prototype.getBoundingClientRect = function () {
    const top = this.localName === 'li' ? [...this.parentElement.children].indexOf(this) * 40 : 0;
    return { top, bottom: top + 40, left: 0, right: 100, width: 100, height: 40 };
  };
  const { sortable } = await load('hooks/sortable');
  const ROWS = ['a', 'b', 'c'].map((id) => `<li id="${id}"><button type="button" data-vera-part="handle">${id}</button></li>`).join('');
  const orderAfter = (markup) => {
    document.body.innerHTML = markup;
    const list = document.querySelector('ul');
    const release = sortable(document.body.firstElementChild, { lists: () => [list], say: () => {}, before: () => true, after: () => {} });
    for (const node of [list.querySelector('button'), list.lastElementChild]) node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
    release();
    return [...list.children].map(({ id }) => id).join('');
  };
  assert.equal(orderAfter(`<div><ul>${ROWS}</ul></div>`), 'bca', 'CONTROL');
  assert.equal(orderAfter(`<ul>${ROWS}</ul>`), 'bca');
});
