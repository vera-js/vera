/**
 * **The lean motion host keeps no dropped root alive — measured by collection, in an isolated child process.** The host
 * remembers every root it delivered into, so that `enableMotion()` (development only) can mark the ones already open.
 * That list holds each root WEAKLY: a document or shadow root the page drops must be collectable, whatever the build.
 *
 * The instrument is gc, alone in its own process (`--expose-gc`), as `core-cleanup-release-gc` does. Each root here is a
 * separate jsdom document the kernel watches (`observe(doc)`), because jsdom gives a shadow root's `<style>` no sheet,
 * so a shadow root never reaches the list there; a document reaches it exactly as a shadow root does in a browser. A
 * dropped document is released through the kernel's own `deactivate(doc)`, the only other holder, and is made and
 * dropped inside its own function so no local variable keeps it. The IntersectionObserver stand-in holds nothing, and
 * no `requestAnimationFrame` global exists, so arming runs at once and holds nothing either.
 *
 * Controls: the kept documents are still alive, their elements are still marked, and their sheets still carry rules;
 * a dropped plain object dies (gc ran); and every document, kept or dropped, was delivered into (the list saw it).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { isProduction } from './dist.mjs';

const child = () => JSON.parse(execFileSync(process.execPath, [...(isProduction ? [] : ['--conditions', 'development']), '--expose-gc', '--no-warnings', '--input-type=module', '-e', `
  import { JSDOM } from 'jsdom';
  const main = new JSDOM('<!doctype html><head></head><body></body>', { url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot', 'MutationObserver', 'Event', 'CustomEvent'])
    globalThis[k] = main.window[k];
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  const { load } = await import('./tests/dist.mjs');
  const kernel = await load('directives/core');
  const { motionHost, enableMotion } = await load('motion/host');
  const { intersection } = await load('motion/intersection');
  const warn = console.warn; console.warn = () => {};
  kernel.wireDirectives([motionHost, intersection]);
  const MARKUP = '<!doctype html><head></head><body><div data-vd-motion="{ keyframes: { opacity: \\'0, 1\\' }, play: 0.5 }">x</div></body>';
  /** One watched document, delivered into; returns only what the caller asks to keep. */
  const open = () => {
    const doc = new JSDOM(MARKUP, { url: 'http://localhost/' }).window.document;
    kernel.observe(doc);
    return doc;
  };
  const kept = [open(), open(), open()];
  const droppedRefs = [];
  let deliveredDropped = 0;
  /** Made, delivered into and dropped inside this function: nothing outside holds the document. */
  const openAndDrop = () => {
    const doc = open();
    if (doc.querySelector('[data-vm-motion]') && doc.querySelector('style[data-vm-sheet]')?.sheet?.cssRules.length) deliveredDropped++;
    droppedRefs.push(new WeakRef(doc));
    kernel.deactivate(doc);
  };
  for (let i = 0; i < 3; i++) openAndDrop();
  /** enableMotion walks the list (development) — it must still reach every KEPT root, and prune the rest. */
  enableMotion();
  const dropped = new WeakRef({ plain: true });
  const settle = () => new Promise((r) => setImmediate(r));
  for (let i = 0; i < 6; i++) { global.gc(); await settle(); }
  console.warn = warn;
  process.stdout.write(JSON.stringify({
    deliveredDropped,
    keptAlive: kept.every((d) => d.querySelector('[data-vm-motion]') && d.querySelector('style[data-vm-sheet]')?.sheet?.cssRules.length > 0),
    keptForced: kept.map((d) => d.documentElement.hasAttribute('data-vm-force')),
    droppedAlive: droppedRefs.filter((r) => r.deref() !== undefined).length,
    droppedDied: dropped.deref() === undefined,
  }));
`], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));

test('a root the page drops is collected; the roots it keeps still deliver (and, in development, are marked by enableMotion)', () => {
  const r = child();
  assert.equal(r.droppedDied, true, 'CONTROL: gc ran (a dropped plain object died)');
  assert.equal(r.deliveredDropped, 3, 'CONTROL: every dropped document was delivered into, so the host listed it');
  assert.equal(r.keptAlive, true, 'CONTROL: the kept documents are alive, marked, and their sheets carry rules');
  assert.deepEqual(r.keptForced, isProduction ? [false, false, false] : [true, true, true],
    'CONTROL: enableMotion reached every kept root in development (production has no force override)');
  assert.equal(r.droppedAlive, 0, `the host kept ${r.droppedAlive} dropped root(s) alive`);
});
