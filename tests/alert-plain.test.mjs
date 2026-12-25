/**
 * **The plain alert's script in jsdom, both builds**: one that stands there when a document is adopted, its name and its word, hidden and shown, a press on its close and
 * development's lines. jsdom runs no animation, so how one added later is heard, and its motion, are the engines': `tests/browser/alert-plain.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/alert/plain');
const lines = [];
console.warn = (...args) => lines.push(String(args[0]));
const codes = () => lines.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const wait = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const CLOSE = '<button type="button" data-vera-part="close" aria-label="Dismiss">×</button>';
const page = (markup, lang = 'en') => {
  const { window } = new JSDOM(`<!doctype html><html lang="${lang}"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  const { document } = window;
  return { window, document, box: document.querySelector('[data-vera-alert]'), heard: () => [...document.querySelectorAll('[data-vera-announce="polite"] > *')].map((line) => line.textContent) };
};
const word = (node) => node.getAttribute('data-vera-alert-word');

test('it is a group named by its heading, which has the severity word; both follow a heading that goes and one that comes, and another variant', async () => {
  const { document, box } = page('<div data-vera-alert data-vera-variant="warning"><h3>Full</h3><p>Two</p></div>');
  const heading = box.querySelector('h3');
  assert.deepEqual([box.getAttribute('role'), box.getAttribute('aria-labelledby') === heading.id && heading.id !== '', word(heading), word(box)], ['group', true, 'Warning:', null]);
  heading.remove();
  box.setAttribute('data-vera-variant', 'danger');
  await wait();
  assert.deepEqual([box.hasAttribute('aria-labelledby'), word(box)], [false, 'Error:']);
  const later = document.createElement('h2');
  later.textContent = 'Late';
  box.prepend(later);
  await wait();
  assert.deepEqual([box.getAttribute('aria-labelledby') === later.id, word(later), word(box)], [true, 'Error:', null]);
  const own = page('<section role="region" aria-label="Mine" data-vera-alert data-vera-variant="info" data-vera-variant-label="Note"><h3>x</h3></section>').box;
  assert.deepEqual([own.getAttribute('role'), own.hasAttribute('aria-labelledby'), word(own.firstChild)], ['region', false, 'Note:']);
  await wait();
  assert.deepEqual(codes(), []);
});

test('served it says nothing, but where it asks to; hidden and shown again it is said', async () => {
  const { box, heard } = page('<div data-vera-alert data-vera-variant="info"><p>Quiet</p></div><div data-vera-alert data-vera-say="polite"><p>Asked</p></div>');
  await wait(400);
  assert.deepEqual(heard(), ['Asked']);
  box.hidden = true;
  await wait();
  box.hidden = false;
  await wait(400);
  assert.deepEqual(heard(), ['Asked', 'Information: Quiet']);
});

test('a press on its close asks, then hides it, moves the focus on and tells; a canceled one, and one the page took, leave it', () => {
  const { window, document, box } = page(`<div data-vera-alert><p>x</p>${CLOSE}</div><button id="next">n</button>`);
  const close = box.querySelector('button');
  const seen = [];
  for (const type of ['beforealertclose', 'alertclose']) document.addEventListener(type, (event) => seen.push([type, event.target === box, box.hidden]));
  const refuse = (event) => event.preventDefault();
  document.addEventListener('beforealertclose', refuse, { once: true });
  close.click();
  assert.equal(box.hidden, false);
  box.addEventListener('click', refuse, { once: true });
  close.click();
  assert.deepEqual([box.hidden, seen.length], [false, 1]);
  close.focus();
  close.click();
  assert.deepEqual([box.hidden, document.activeElement.id], [true, 'next']);
  assert.deepEqual(seen.slice(1), [['beforealertclose', true, false], ['alertclose', true, true]]);
  window.close();
});

test('development names an English word in a page of another language and a close with no name, once; production says nothing', async () => {
  page('<div data-vera-alert data-vera-variant="info"><p>a</p></div><div data-vera-alert data-vera-variant="info" data-vera-variant-label="Info"><p>b</p><button data-vera-part="close"></button></div>', 'fr');
  await wait(20);
  assert.deepEqual(codes(), isProduction ? [] : ['alert-language', 'alert-close-name']);
});
