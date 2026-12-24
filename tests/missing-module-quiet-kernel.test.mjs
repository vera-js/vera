/**
 * **The kernel answers for what it has wired, and for no more**: a page whose only directives are the kernel's (`@verajs/directives/core`, all that motion
 * needs) was told that no engine is wired, though it works. An attribute of a pack that is not wired still does nothing there, and is still named.
 * The quiet row comes first: the warning is said once a page, so a quiet row after it would pass whatever the code does.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'MutationObserver',
  'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wire, init, html } = await load('core');
const { renderer } = await load('renderer');
const { wireDirectives } = await load('directives/core');
wire([renderer]);
wireDirectives([{ name: 'probe', init: () => {} }]);

let made = 0;
/** What is said while a component with this markup comes to the page. */
const said = async (markup) => {
  const seen = [];
  const original = console.warn;
  console.warn = (...args) => seen.push(args.join(' '));
  try {
    const tag = `kernel-thing-${++made}`;
    dom.window.customElements.define(tag, class extends dom.window.HTMLElement {
      connectedCallback() {
        init({ host: this, shadow: 'open' }, () => () => html`${dom.window.document.createRange().createContextualFragment(markup)}`);
      }
    });
    dom.window.document.body.append(dom.window.document.createElement(tag));
    await new Promise((resolve) => setTimeout(resolve, 0));
  } finally {
    console.warn = original;
  }
  return seen.filter((line) => line.includes('no directives engine is wired'));
};

test('markup the kernel answers is not called dead, nor its own marker; one it does not answer is named', async (t) => {
  if (isProduction) return t.skip('the whole check is a __DEV__ branch — production has neither it nor its message');
  assert.deepEqual(await said('<p data-vd-probe></p><div data-vd-untrusted></div>'), [], 'a page that works must never be told it is broken');
  const dead = await said('<p data-vd-probe data-vd-show="open"></p>');
  assert.equal(dead.length, 1);
  assert.match(dead[0], /`data-vd-show`/);
  assert.doesNotMatch(dead[0], /data-vd-probe/);
});
