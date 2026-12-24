/**
 * **<vera-rating>**, through its real bundle in jsdom: how a value fills its stars, the author's words left where they are,
 * a value or a max that changes, and what it warns. Where the stars are painted is the engines' row
 * (`tests/browser/rating.test.js`). Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const said = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(rating-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/rating');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
};
const mount = async (attributes, words = 'words') => {
  const holder = doc.body.appendChild(doc.createElement('div'));
  holder.innerHTML = `<vera-rating ${attributes}>${words}</vera-rating>`;
  await settle();
  return holder.firstElementChild;
};
const fills = (el) => [...el.querySelectorAll('[data-vera-part="stars"] > i')].map((star) => Number(star.getAttribute('data-fill')));

test('a value fills its stars to a tenth, held to 0 and max; a missing one or one that is no number fills none', async () => {
  for (const [attributes, expected] of [
    ['value="3.7"', [10, 10, 10, 7, 0]],
    ['value="3.5"', [10, 10, 10, 5, 0]],
    ['value="9"', [10, 10, 10, 10, 10]],
    ['value="-1"', [0, 0, 0, 0, 0]],
    ['', [0, 0, 0, 0, 0]],
    ['value="many"', [0, 0, 0, 0, 0]],
    ['value="2" max="3"', [10, 10, 0]],
    ['value="1" max="0"', [10, 0, 0, 0, 0]],
    ['value="50" max="100"', [...Array(10).fill(10), ...Array(10).fill(0)]],
    /** 3 stars drawn of a max of 3.4: the value is scaled to them, so 2 is 1.76 stars. */
    ['value="2" max="3.4"', [10, 8, 0]],
  ]) {
    const el = await mount(attributes);
    assert.deepEqual(fills(el), expected, attributes);
    el.parentNode.remove();
  }
  const el = await mount('value="1" max="1000000"');
  assert.equal(fills(el).length, 20, 'a max is held to 20 stars');
  el.parentNode.remove();
  said.length = 0;
});

test("the author's words keep their node and stay out of the stars, which are aria-hidden; a changed value and max are followed", async () => {
  const el = await mount('value="1"', '<b>1 out of 5</b>');
  const words = el.querySelector('b');
  assert.deepEqual(fills(el), [10, 0, 0, 0, 0], 'CONTROL');
  el.setAttribute('value', '2');
  el.setAttribute('max', '3');
  await settle();
  assert.deepEqual(fills(el), [10, 10, 0]);
  assert.equal(el.querySelector('b'), words, 'the same node');
  assert.equal(el.textContent.trim(), '1 out of 5');
  const stars = el.querySelectorAll('[data-vera-part="stars"]');
  assert.equal(stars.length, 1);
  assert.equal(stars[0].getAttribute('aria-hidden'), 'true');
  assert.deepEqual(said.splice(0), []);
  el.parentNode.remove();
});

test('development warns once: no words, no value; production says nothing (CONTROL: words and a value say nothing)', async () => {
  for (const [attributes, words, code] of [
    ['value="3"', '3 out of 5', null],
    ['value="3"', '', /rating-no-text/],
    ['', 'not rated yet', /rating-no-value/],
  ]) {
    said.length = 0;
    const el = await mount(attributes, words);
    if (isProduction || code === null) assert.deepEqual(said, []);
    else {
      assert.equal(said.length, 1, said.join(' | '));
      assert.match(said[0], code);
      assert.match(said[0], /^\[vera\] /);
    }
    el.parentNode.remove();
  }
  said.length = 0;
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<span data-vera-rating data-vera-value="/);
});
