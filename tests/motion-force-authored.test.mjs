/**
 * **An authored `data-vm-force` is reported in development** (`motion-force-authored`). The marker is how
 * `enableMotion()` excludes a page from every emitted reduced-motion block, and CSS cannot tell a JS-set attribute
 * from a typed one: `<html data-vm-force>` in static markup turns reduced motion off for a visitor who asked for it,
 * with no JavaScript running. Nothing can prevent that, so a development build says so the first time motion writes
 * into the root. Production prints nothing (the check is `__DEV__`-only).
 *
 * Each case runs in a fresh jsdom page and the same process: the warning is read from `console.warn`, which is where
 * the development build sends a page problem.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, motion, settled, enableMotion, disableMotion, activate } = await load('directives');
wireDirectives([motion]);
const doc = dom.window.document;
const frame = () => new Promise((r) => dom.window.requestAnimationFrame(() => r()));

/** Mount one motion element and return every `console.warn` line the activation printed. */
const warnings = async () => {
  const lines = [];
  const warn = console.warn;
  console.warn = (...args) => lines.push(args.join(' '));
  try {
    const host = doc.createElement('div');
    host.innerHTML = `<div data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }">x</div>`;
    doc.body.appendChild(host);
    await settled();
    await frame();
    await frame();
    host.remove();
    await settled();
  } finally {
    console.warn = warn;
  }
  return lines;
};
const named = (lines) => lines.filter((line) => line.includes('motion-force-authored'));

test('CONTROL: a page without the marker says nothing about it, and the motion did write a sheet', async () => {
  doc.documentElement.removeAttribute('data-vm-force');
  const lines = await warnings();
  assert.equal(named(lines).length, 0);
  assert.ok(doc.querySelector('style[data-vm-sheet]') || doc.adoptedStyleSheets.length > 0,
    'motion wrote into the document, so the root was marked (the place the check runs)');
});

test('an authored marker is reported once motion writes into the root (development), silent in production', async () => {
  /**
   * The marker is authored in the markup, so it is there BEFORE motion's first write into its root, which is when
   * the root is marked and checked. A fresh shadow root whose host carries it is that root: the document here has
   * been written into by the case above already.
   */
  const outer = doc.createElement('div');
  outer.setAttribute('data-vm-force', '');
  doc.body.appendChild(outer);
  const shadow = outer.attachShadow({ mode: 'open' });
  const lines = [];
  const warn = console.warn;
  console.warn = (...args) => lines.push(args.join(' '));
  try {
    shadow.innerHTML = `<div data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 0.5' } }">x</div>`;
    activate(shadow);
    await settled();
    await frame();
    await frame();
  } finally {
    console.warn = warn;
  }
  assert.ok(shadow.querySelector('[data-vm-motion]'), 'CONTROL: the element activated, so motion wrote into this root');
  if (isProduction) assert.equal(named(lines).length, 0, 'production carries no check');
  else assert.equal(named(lines).length, 1, `development names the code, once; printed: ${JSON.stringify(lines)}`);
  outer.remove();
  await settled();
});

test('CONTROL: the marker enableMotion() writes is not reported', async () => {
  enableMotion();
  assert.ok(doc.documentElement.hasAttribute('data-vm-force'), 'enableMotion() wrote the marker');
  const lines = await warnings();
  assert.equal(named(lines).length, 0, 'a JS-set marker is in contract');
  disableMotion();
});

test('a root is marked once, not once per rule: thirty distinct rules write its force marker once', async () => {
  /**
   * The override must reach every root motion writes into, so the root is marked when its first rule is acquired.
   * Marking on EVERY acquire was a write on the root per rule at activation, a cost that grows with the page. A fresh
   * shadow root is a root with no history, so its host's writes are counted from zero.
   */
  const outer = doc.createElement('div');
  doc.body.appendChild(outer);
  const shadow = outer.attachShadow({ mode: 'open' });
  let writes = 0;
  const { setAttribute, removeAttribute } = outer;
  outer.setAttribute = function (name, value) { if (name === 'data-vm-force') writes++; return setAttribute.call(this, name, value); };
  outer.removeAttribute = function (name) { if (name === 'data-vm-force') writes++; return removeAttribute.call(this, name); };
  shadow.innerHTML = Array.from({ length: 30 }, (_, i) =>
    `<div data-vd-motion="{ keyframes: { opacity: '0% 0, 100% ${(i + 1) / 100}' } }">x</div>`).join('');
  activate(shadow);
  await settled();
  await frame();
  await frame();
  const marked = [...shadow.querySelectorAll('[data-vm-motion]')].length;
  assert.equal(marked, 30, 'CONTROL: all thirty activated, each with its own rule');
  assert.equal(new Set([...shadow.querySelectorAll('[data-vm-motion]')].map((n) => n.getAttribute('data-vm-motion'))).size, 30,
    'CONTROL: thirty distinct rules, so thirty acquires reached this root');
  assert.equal(writes, 1, 'the root\'s marker was written once');
  outer.remove();
  await settled();
});
