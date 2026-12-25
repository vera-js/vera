/**
 * **`data-vd-each` on the kernel page**, where the kernel walks the page and the engine is a layer on it (`reactivity`):
 * in any wiring order, and wired after a page's served rows have started without their items.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const GLOBALS = ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'MutationObserver', 'ShadowRoot', 'CSSStyleSheet', 'getComputedStyle'];
let copies = 0;
/** A document of its own and fresh copies of the kernel, the engine layer and the packs, as two bundles on a page are. */
const page = async (markup) => {
  const { window } = new JSDOM(`<!doctype html><body>${markup}</body>`, { pretendToBeVisual: true, url: 'http://localhost/' });
  for (const key of GLOBALS) globalThis[key] = window[key];
  globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
  globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window);
  const copy = `?each-${++copies}`;
  const { wireDirectives } = await load('directives/core', copy);
  const { reactivity, stateOf } = await load('directives/standalone', copy);
  const { interactions } = await load('directives/interactions', copy);
  const { each } = await load('directives/each', copy);
  return { wireDirectives, reactivity, stateOf, interactions, each, body: window.document.body };
};
const settle = () => new Promise((done) => setTimeout(done, 60));
const texts = (body) => [...body.querySelectorAll('li')].map((li) => li.textContent);
console.warn = () => {};

const LIST = (rows = '') => `<ul data-vd-state="{ words: ['x', 'y'] }"><template data-vd-each="words as word" data-vd-each-index="i"${rows && ' data-vera-each="2"'}><li><b data-vd-text="word"></b><i data-vd-text="i"></i></li></template>${rows}</ul><p data-vd-text="after"></p>`;

test('in every wiring order the rows are drawn, follow the list, and what stands after them starts', async () => {
  for (const order of [['reactivity', 'interactions', 'each'], ['each', 'interactions', 'reactivity'], ['interactions', 'reactivity', 'each']]) {
    const p = await page(`<div data-vd-state="{ after: 'yes' }">${LIST()}</div>`);
    p.wireDirectives(order.map((name) => p[name]));
    await settle();
    assert.deepEqual(texts(p.body), ['x0', 'y1'], order.join());
    assert.equal(p.body.querySelector('p').textContent, 'yes', order.join());
    const [first] = p.body.querySelectorAll('li');
    p.stateOf(p.body.querySelector('ul')).words = ['x', 'z', 'w'];
    await settle();
    assert.deepEqual(texts(p.body), ['x0', 'z1', 'w2'], order.join());
    assert.equal(p.body.querySelector('li'), first);
  }
});

const SERVED = ['x', 'y'].map((word, i) => `<li data-vera-each="${i}"><b data-vd-text="word">${word}</b><i data-vd-text="i">${i}</i></li>`).join('');

test('served rows are taken over where the list starts first', async () => {
  const p = await page(LIST(SERVED));
  const served = [...p.body.querySelectorAll('li')];
  p.wireDirectives([p.reactivity, p.interactions, p.each]);
  await settle();
  assert.deepEqual([...p.body.querySelectorAll('li')], served);
  p.stateOf(p.body.querySelector('ul')).words = ['q', 'y'];
  await settle();
  assert.deepEqual(texts(p.body), ['q0', 'y1']);
});

test('served rows that started before the pack was wired are drawn again, and follow the list', async () => {
  const p = await page(LIST(SERVED));
  const served = [...p.body.querySelectorAll('li')];
  p.wireDirectives([p.reactivity, p.interactions]);
  await settle();
  p.wireDirectives([p.each]);
  await settle();
  const now = [...p.body.querySelectorAll('li')];
  assert.deepEqual(texts(p.body), ['x0', 'y1']);
  assert.ok(now.every((li) => !served.includes(li)));
  p.stateOf(p.body.querySelector('ul')).words = ['q'];
  await settle();
  assert.deepEqual(texts(p.body), ['q0']);
});
