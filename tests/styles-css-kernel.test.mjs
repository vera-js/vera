/**
 * **`data-vd-css` in `@verajs/directives/core`**, the kernel motion is built on, with no engine layer: the text becomes its hash, the rules come once
 * and go a frame after the last user, an edit takes the new text, and served rules are counted. The directive itself is
 * `tests/styles-scoped-css.test.mjs`'s, in the full engine. A process of its own: a page has one of the two.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';
import { load } from './dist.mjs';

/** jsdom's CSS parser logs each `@scope` block; that line is dropped. */
const quiet = new VirtualConsole();
quiet.on('jsdomError', (error) => {
  if (!String(error?.message).startsWith('Could not parse CSS stylesheet')) console.error(error);
});
const { window } = new JSDOM('<!doctype html><head></head><body></body>', { pretendToBeVisual: true, virtualConsole: quiet });
for (const key of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'ShadowRoot']) globalThis[key] = window[key];
window.CSSScopeRule = function CSSScopeRule() {};
const { document } = window;
const said = [];
for (const level of ['warn', 'error']) console[level] = (line) => said.push(line);

const { wireDirectives } = await load('directives/core');
const { scopedCss } = await load('styles/css');
const { servedCss } = await load('styles/css-served');

const task = () => new Promise((resolve) => setTimeout(resolve, 0));
const frames = async () => {
  await task();
  for (let i = 0; i < 2; i++) await new Promise((resolve) => window.requestAnimationFrame(resolve));
};
const rules = () => [...document.head.querySelectorAll('style[data-vera-css]')].map((style) => style.textContent);
const HASH = /^[0-9a-f]{16}$/;

test('the kernel runs it: a hash, the rules once for two, an edit, and no rules after the last has left', async () => {
  document.body.innerHTML = '<p data-vd-css=":scope { color: red }">a</p><p data-vd-css=":scope { color: red }">b</p><p>plain</p>';
  wireDirectives([scopedCss]);
  if (document.readyState === 'loading') await new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve));
  await frames();
  const [a, b] = document.querySelectorAll('p');
  assert.deepEqual(said, []);
  assert.match(a.getAttribute('data-vd-css'), HASH);
  assert.equal(b.getAttribute('data-vd-css'), a.getAttribute('data-vd-css'));
  assert.equal(rules().length, 1, 'still there after the frames: writing the hash back did not lose the rules');
  assert.match(rules()[0], /color: red/);

  a.setAttribute('data-vd-css', ':scope { color: blue }');
  await frames();
  assert.deepEqual(rules().map((css) => /color: (\w+)/.exec(css)[1]).sort(), ['blue', 'red'], 'b keeps the first text');
  b.remove();
  await frames();
  assert.deepEqual(rules().map((css) => /color: (\w+)/.exec(css)[1]), ['blue']);
  a.remove();
  await frames();
  assert.deepEqual(rules(), []);
});

test("served rules are counted by init, and go once what it answers is undone", async () => {
  const seen = [];
  const el = document.createElement('p');
  document.head.insertAdjacentHTML('beforeend', '<style data-vera-css="9958e087f9fc7ad9">p{}</style>');
  document.body.append(el);
  const { destroy } = servedCss.init(el, '9958e087f9fc7ad9');
  await frames();
  seen.push(rules().length);
  /** It leaves too: its hash is written on it, so the kernel of the row before counts it as well. */
  el.remove();
  await frames();
  seen.push(rules().length);
  destroy();
  await frames();
  seen.push(rules().length);
  assert.deepEqual(seen, [1, 1, 0], 'counted, still counted by ours, gone');
  assert.equal(servedCss.init(el, '0000000000000000'), undefined, 'rules that are not there: nothing to undo');
});
