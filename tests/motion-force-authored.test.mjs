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

const { wireDirectives, motion, settled, enableMotion, disableMotion } = await load('directives');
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
  doc.documentElement.setAttribute('data-vm-force', '');
  const lines = await warnings();
  if (isProduction) assert.equal(named(lines).length, 0, 'production carries no check');
  else assert.ok(named(lines).length >= 1, `development names the code; printed: ${JSON.stringify(lines)}`);
  doc.documentElement.removeAttribute('data-vm-force');
});

test('CONTROL: the marker enableMotion() writes is not reported', async () => {
  enableMotion();
  assert.ok(doc.documentElement.hasAttribute('data-vm-force'), 'enableMotion() wrote the marker');
  const lines = await warnings();
  assert.equal(named(lines).length, 0, 'a JS-set marker is in contract');
  disableMotion();
});
