/**
 * **A NAMESPACED KERNEL READS ITS OWN ATTRIBUTES, AND ONLY THOSE.** `namespace('acme')`, called before wiring, makes one
 * copy of the kernel read `data-acme-vd-*` instead of `data-vd-*`: a widget that bundles its own kernel onto a page
 * running another never activates the page's elements, and the page's kernel never activates the widget's. The
 * namespace goes before `vd`, so the default kernel never mistakes `data-acme-vd-x` for a directive named `acme-x`; a
 * name with a `vd` segment is refused, since only such a name makes one kernel's prefix the start of another's.
 *
 * `data-vd-untrusted` is never namespaced: a refusal holds for every kernel. A late or malformed `namespace()` is
 * refused in both builds (development says so), and the development two-kernels warning stays quiet between kernels in
 * different namespaces, which never meet, while a second kernel in the SAME namespace is still reported.
 *
 * Each case loads its own kernel copy (`load(name, query)` is a separate module instance), as a widget's bundle is.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'ShadowRoot']) globalThis[k] = dom.window[k];

const settle = () => new Promise((r) => setTimeout(r, 30));
let copies = 0;
/** A separate kernel copy, its console output captured from load to the end of `fn`. */
const kernelCopy = async () => load('directives/kernel', `?ns-copy-${++copies}`);
const capture = async (fn) => {
  const said = [];
  const warn = console.warn;
  console.warn = (...args) => said.push(args.join(' '));
  try {
    await fn();
  } finally {
    console.warn = warn;
  }
  return said;
};
let names = 0;
/** A directive with a unique name that records which elements it activated. */
const recorder = () => {
  const name = `ns${++names}`;
  const seen = [];
  return { name, seen, directive: { name, init(element) { seen.push(element.id); } } };
};
const body = (html) => { dom.window.document.body.innerHTML = html; };

test('a namespaced copy reads data-<ns>-vd-*, the default copy reads data-vd-*, and neither reads the other', async () => {
  const name = `ns${++names}`;
  const pageSeen = [];
  const widgetSeen = [];
  body(`<i id="p" data-vd-${name}></i><i id="w" data-acme-vd-${name}></i>`);
  await capture(async () => {
    const def = await kernelCopy();
    const acme = await kernelCopy();
    acme.namespace('acme');
    def.wireDirectives({ name, init(element) { pageSeen.push(element.id); } });
    acme.wireDirectives({ name, init(element) { widgetSeen.push(element.id); } });
    await settle();
  });
  assert.deepEqual(pageSeen, ['p'], 'the default copy activates only data-vd-*');
  assert.deepEqual(widgetSeen, ['w'], 'the acme copy activates only data-acme-vd-*, for the same directive name');
});

test('elements added later follow the same split, through each copy\'s own watcher', async () => {
  const r = recorder();
  const s = [];
  body('');
  await capture(async () => {
    const acme = await kernelCopy();
    acme.namespace('acme');
    acme.wireDirectives({ name: r.name, init(element) { s.push(element.id); } });
    await settle();
    dom.window.document.body.insertAdjacentHTML('beforeend', `<i id="late-w" data-acme-vd-${r.name}></i><i id="late-p" data-vd-${r.name}></i>`);
    await settle();
  });
  assert.deepEqual(s, ['late-w'], 'a namespaced copy watches its own attribute, added later');
});

test('data-vd-untrusted is never namespaced: it refuses a namespaced copy\'s elements too', async () => {
  const r = recorder();
  body(`<div data-vd-untrusted><i id="inside" data-acme-vd-${r.name}></i></div><i id="outside" data-acme-vd-${r.name}></i>`);
  await capture(async () => {
    const acme = await kernelCopy();
    acme.namespace('acme');
    acme.wireDirectives(r.directive);
    await settle();
  });
  assert.deepEqual(r.seen, ['outside'], 'inside the page\'s untrusted marker nothing activates; CONTROL: outside it does');
});

test('a late or malformed namespace() is refused in both builds; development says so', async () => {
  const late = recorder();
  const bad = recorder();
  body(`<i id="d1" data-vd-${late.name}></i><i id="a1" data-acme-vd-${late.name}></i><i id="d2" data-vd-${bad.name}></i>`);
  const said = await capture(async () => {
    const k1 = await kernelCopy();
    k1.wireDirectives(late.directive);
    k1.namespace('acme');
    const k2 = await kernelCopy();
    /** The last four would collide: `data-vd-vd-`, `data-vd-x-vd-`, `data-x-vd-vd-` and `data-a-vd-b-vd-` each start
     *  another kernel's prefix (the default's, `vd`'s, `x`'s, `a`'s), which reads their elements as its own directives. */
    for (const name of ['Acme', 'a_b', '-a', 'a-', '', 'vd--x', 'vd', 'vd-x', 'x-vd', 'a-vd-b']) k2.namespace(name);
    k2.wireDirectives(bad.directive);
    await settle();
    /** Elements added AFTER the late call: a refusal that only warned would switch the prefix here, which the elements
     *  already activated cannot show (the plant that took the guard out read green in production until these). */
    dom.window.document.body.insertAdjacentHTML('beforeend', `<i id="d3" data-vd-${late.name}></i><i id="a3" data-acme-vd-${late.name}></i>`);
    await settle();
  });
  assert.deepEqual(late.seen, ['d1', 'd3'], 'a namespace after wiring changes nothing, in both builds: the copy keeps the default prefix for elements added later too');
  assert.deepEqual(bad.seen, ['d2'], 'a malformed name changes nothing');
  const refused = said.filter((line) => line.includes('kernel-namespace-refused'));
  assert.equal(refused.length, isProduction ? 0 : 11, `development names each refusal: ${said.join(' | ')}`);
});

test('the two-kernels warning: quiet between namespaces, still said for a second copy in the same namespace', async () => {
  /** A namespace no other case uses, so only the copies made here can share it. Every earlier copy in this file
   *  (default or `acme`) answers each new copy's question; none of them is `zeta`. */
  const first = await capture(async () => {
    const zeta = await kernelCopy();
    zeta.namespace('zeta');
    zeta.wireDirectives(recorder().directive);
  });
  assert.equal(first.filter((line) => line.includes('kernel-twice')).length, 0,
    `kernels in other namespaces are not reported: ${first.join(' | ')}`);
  const again = await capture(async () => {
    const zeta2 = await kernelCopy();
    zeta2.namespace('zeta');
    zeta2.wireDirectives(recorder().directive);
  });
  assert.equal(again.filter((line) => line.includes('kernel-twice')).length, isProduction ? 0 : 1,
    'a second kernel in the SAME namespace is reported (development)');
  const plain = await capture(async () => {
    const def = await kernelCopy();
    def.wireDirectives(recorder().directive);
  });
  assert.equal(plain.filter((line) => line.includes('kernel-twice')).length, isProduction ? 0 : 1,
    'CONTROL: a second default kernel is still reported (development)');
});

test('the namespace refusal\'s words cost production nothing', () => {
  const dir = new URL('../packages/directives/dist/', import.meta.url);
  const min = readFileSync(new URL('vera-directives-kernel.min.js', dir), 'utf8');
  const dev = readFileSync(new URL('development/vera-directives-kernel.js', dir), 'utf8');
  assert.equal(dev.includes('kernel-namespace-refused'), true, 'CONTROL: the development build carries it');
  assert.equal(min.includes('kernel-namespace-refused'), false, 'no code in production');
  assert.equal(min.includes('data-vd-untrusted'), true, 'CONTROL: the shared marker is in production');
});
