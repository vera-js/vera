/**
 * INLINE delivery — `renderMotion`'s `inline: true`, the cache-escape hatch's server half.
 *
 * (1) SSR inline emits each element's rules as its OWN style child and writes NO document sheet (a cached fragment is
 * complete); (2) re-rendering rendered markup is idempotent (the fragment-cache flow itself). The client half — a
 * client wired `inline: true` rewriting the child on edit, and taking a server child over in place — drove directives'
 * scroll motion pack, retired 2026-12-05; it returns with the lean scroll module (the porting checklist names both).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<body></body>', { pretendToBeVisual: true, url: 'https://x.test/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet',
  'location', 'history', 'getComputedStyle']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { renderMotion } = await load('motion/ssr');

const VALUE = "{ keyframes: { opacity: '0% 0, 100% 1' }, scroll: '100%, 0%' }";
const child = (el) => [...el.children].find((c) =>
  c.localName === 'style' && c.getAttribute('data-vm-sheet') === 'inline');

test('SSR inline: rules travel with the element, the head stays empty, re-render is idempotent', () => {
  const page = new JSDOM(`<body><div id="a" data-vd-motion="${VALUE}">x</div></body>`,
    { url: 'https://x.test/' });
  const doc = page.window.document;
  const report = renderMotion(doc, { inline: true });
  assert.equal(report.rendered, 1, 'the CONTROL: something rendered');
  const el = doc.getElementById('a');
  const style = child(el);
  assert.ok(style, 'the element carries its own style child');
  assert.match(style.textContent, /@keyframes vm-/, 'keyframes ride inside');
  assert.match(style.textContent, /prefers-reduced-motion/, 'the neutralizer tail rides too');
  assert.equal(style.getAttribute('data-vm-for'), el.getAttribute('data-vm-motion'));
  assert.equal(doc.head.querySelector('style'), null, 'NO document sheet — the fragment is complete');
  assert.doesNotMatch(style.textContent, /@property/, '@property never rides inline (document-global)');

  const before = doc.body.innerHTML;
  renderMotion(doc, { inline: true });
  assert.equal(doc.body.innerHTML, before, 'rendering rendered markup changes nothing');
});
