/**
 * **The plain table of contents' script in jsdom, both builds**: a link is current, a mark taken off takes ours along, one that left the page lets the window go, a shadow root, the
 * development lines, and the tag's farewell. jsdom has no layout, so which link is current under a scroll is the engines' (`tests/browser/toc-plain.test.js`, and the tag's `toc.test.js`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/toc/plain');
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
/** jsdom gives no element a box, and one with none is not on show. */
const shown = (document) => {
  for (const heading of document.querySelectorAll('h2')) heading.getClientRects = () => [{}];
};
const LIST = '<nav data-vera-toc aria-label="On this page"><ol><li><a href="#one">One</a></li><li><a href="#two">Two</a></li></ol></nav><h2 id="one">One</h2><h2 id="two">Two</h2>';
const current = (root) => [...root.querySelectorAll('[aria-current="true"]')].map((link) => link.textContent);

test('one link is current; its mark taken off, none is, and nothing of ours is left', async () => {
  const document = page(LIST);
  const nav = document.querySelector('nav');
  const written = nav.outerHTML;
  shown(document);
  await task(40);
  assert.equal(current(document).length, 1);
  nav.removeAttribute('data-vera-toc');
  await task();
  assert.equal(nav.outerHTML, written.replace(' data-vera-toc=""', ''));
});

test('one that left the page lets the window go at the next thing it hears (CONTROL: before, it reads)', async () => {
  const document = page(LIST);
  const win = document.defaultView, nav = document.querySelector('nav');
  shown(document);
  await task(40);
  let asked = 0;
  const { requestAnimationFrame } = win;
  win.requestAnimationFrame = (run) => (asked++, requestAnimationFrame.call(win, run));
  const wheel = async () => {
    win.dispatchEvent(new win.Event('resize'));
    await task(40);
  };
  await wheel();
  assert.equal(asked, 1, 'CONTROL');
  nav.remove();
  await wheel();
  asked = 0;
  await wheel();
  assert.equal(asked, 0);
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', async () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = LIST;
  adopt(adopted);
  adopt(adopted);
  await task(40);
  assert.deepEqual([bare, adopted].map((root) => (shown(root), root.querySelector('nav').matches('[data-vera-toc]') && root.querySelector('nav')._$veraTocPlain$ === true)), [false, true]);
});

test('development names what is wrong; production says nothing', async () => {
  codes();
  page('<nav data-vera-toc></nav><nav data-vera-toc><a href="#gone">G</a></nav>');
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['toc-no-links', 'toc-no-heading']);
});

test('the tag says once for a page that it goes, with the markup to write in its place; production says nothing', async () => {
  const { window } = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true });
  for (const name of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[name] = window[name];
  const { flush } = await load('core');
  await load('vera-components/toc');
  codes();
  const TOC = '<vera-toc><nav><a href="#one">One</a></nav></vera-toc>';
  window.document.body.innerHTML = `${TOC}${TOC}<h2 id="one">One</h2>`;
  flush();
  await task();
  assert.equal(said.length, isProduction ? 0 : 1, said.join(' | '));
  if (!isProduction) assert.match(said[0], /<nav data-vera-toc/);
});
