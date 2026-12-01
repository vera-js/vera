/**
 * **A first wire that registers no directive still boots the kernel, so a directive wired after it activates the markup
 * that boot walked past.**
 *
 * The kernel once took "nothing wired yet" for "not booted yet": `wire` skipped late activation whenever the registry was
 * empty, trusting the boot walk to find everything. But the first `wire` boots whatever it carries, and some first wires
 * register nothing: `strict` (the README's own order is `wireDirectives([strict])`, then `trust`, then the directives)
 * and any connector that only contributes a seam. The page was walked with no directive to start, and the next wire,
 * finding the registry empty before it, activated nothing either.
 *
 * Each row needs a FRESH kernel whose first wire registers nothing, so each loads its own copy over its own document
 * (`directives-kernel.test.mjs` shares one kernel that has long since wired directives). The two-kernels check asks
 * on the document, so a copy per document is not two kernels on one page.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const GLOBALS = ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'ShadowRoot', 'CSSStyleSheet', 'getComputedStyle'];

/** Delivery runs through MutationObserver: wait past it. */
const settle = () => new Promise((r) => setTimeout(r, 30));

let copies = 0;
/** A loaded document holding `html`, made the global one, and a fresh kernel over it. */
const page = async (html) => {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { pretendToBeVisual: true, url: 'http://localhost/' });
  for (const k of GLOBALS) globalThis[k] = dom.window[k];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  const kernel = await load('directives/kernel', `?first-wire-${++copies}`);
  await settle();
  /** Loaded, so the first wire boots and walks NOW: the case is the late wire, not the deferred boot walk. */
  assert.equal(dom.window.document.readyState, 'complete', 'CONTROL: the page finished loading before the first wire');
  return { kernel, $: (id) => dom.window.document.getElementById(id) };
};

/** A directive with a real side effect, as a directive has: it marks the element it started on and logs its id. */
const marking = (name, started) => ({
  name,
  init: (el) => {
    el.setAttribute('data-started', '');
    started.push(el.id);
  },
});

test('a seam-only first wire: a directive wired after it activates the element already on the page', async () => {
  const p = await page('<b id="x" data-vd-seamonly="1"></b>');
  let ran = 0;
  p.kernel.wireDirectives((seams) => {
    seams.contribute('first-wire-probe', {});
    ran++;
  });
  await settle();
  assert.equal(ran, 1, 'CONTROL: the first wire ran its connector, which registered no directive');

  const started = [];
  p.kernel.wireDirectives(marking('seamonly', started));
  await settle();
  assert.deepEqual(started, ['x'], 'the element the boot walk passed activates when its directive is wired late');
  assert.equal(p.$('x').hasAttribute('data-started'), true, 'and its init ran on it');
});

test('the README\'s strict order: wire [strict], trust a subtree, then wire the directive: the trusted markup activates', async () => {
  const p = await page('<section id="w"><b id="in" data-vd-strictlate="1"></b></section><b id="out" data-vd-strictlate="1"></b>');
  p.kernel.wireDirectives([p.kernel.strict]);
  p.kernel.trust(p.$('w'));
  await settle();

  const started = [];
  p.kernel.wireDirectives(marking('strictlate', started));
  await settle();
  assert.deepEqual(started, ['in'], 'the trusted element activates, and only it (CONTROL: strict holds the other off)');
  assert.equal(p.$('out').hasAttribute('data-started'), false, 'CONTROL: the untrusted element stayed inert under strict');
});

/**
 * **The same order from a classic `<script>` in `<head>`, while the document is still loading.** `boot()` marks the kernel
 * booted but defers its walk to DOMContentLoaded, so the second wire now takes late activation: that walks the observed
 * roots, of which there are none yet, so it starts nothing, and the deferred walk then starts each element once. The
 * page's own load has finished before `readyState` is held at 'loading', so the only DOMContentLoaded is the one sent here.
 */
test('the strict order while the document is loading: the directive starts once, at DOMContentLoaded, on the trusted element only', async () => {
  const p = await page('<section id="w"><b id="in" data-vd-loadlate="1"></b></section><b id="out" data-vd-loadlate="1"></b>');
  const doc = globalThis.document;
  let state = 'loading';
  Object.defineProperty(doc, 'readyState', { configurable: true, get: () => state });
  assert.equal(doc.readyState, 'loading', 'CONTROL: the document reads as loading when the first wire boots');
  p.kernel.wireDirectives([p.kernel.strict]);
  p.kernel.trust(p.$('w'));
  const started = [];
  p.kernel.wireDirectives(marking('loadlate', started));
  await settle();
  assert.deepEqual(started, [], 'nothing starts before DOMContentLoaded: the late activation had no root to walk');

  state = 'interactive';
  doc.dispatchEvent(new globalThis.Event('DOMContentLoaded'));
  await settle();
  assert.deepEqual(started, ['in'], 'the deferred walk starts it exactly once, on the trusted element only');
  assert.equal(p.$('out').hasAttribute('data-started'), false, 'CONTROL: the untrusted element stayed inert under strict');
});
