/**
 * **The kernel answers for its markup too**: a page whose only directives are the kernel's (`@verajs/directives/core`, all that motion
 * needs) was told that no engine is wired, though it works. A file of its own, since the warning is once a page
 * (`missing-module-quiet.test.mjs` says why); `missing-module-warnings.test.mjs` shows it is said where nothing is wired.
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
const started = [];
wireDirectives([{ name: 'probe', init: (element) => { started.push(element.localName); } }]);

test('a wired kernel is never told its markup does nothing', async (t) => {
  if (isProduction) return t.skip('the whole check is a __DEV__ branch — production has neither it nor its message');

  const seen = [];
  const original = console.warn;
  console.warn = (...args) => seen.push(args.join(' '));
  try {
    dom.window.customElements.define('kernel-thing', class extends dom.window.HTMLElement {
      connectedCallback() {
        init({ host: this, shadow: 'open' }, () => {
          return () => html`${dom.window.document.createRange().createContextualFragment(
          '<p data-vd-probe></p>'
        )}`;
        });
      }
    });
    dom.window.document.body.appendChild(dom.window.document.createElement('kernel-thing'));
    await new Promise((resolve) => setTimeout(resolve, 0));
  } finally {
    console.warn = original;
  }

  assert.deepEqual(seen.filter((w) => w.includes('no directives engine is wired')), [],
    'a page that works must never be told it is broken');
  assert.deepEqual([...globalThis[Symbol.for('vera.claims')]], ['data-vd-']);
});
