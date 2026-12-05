/**
 * **The engine's prose seam merges and never replaces** (`seams.prose`, `packages/directives/src/engine.ts`). A pack hands
 * the engine its table of sentences so `ctx.reject(code)` reads them; the engine's own table wins, then the first
 * registration; the same function registered again is no conflict, and a different text for a code already held is
 * ignored and said once (`prose-duplicate`). Development only: production has no seam and no prose.
 *
 * This lost its only test when directives' motion pack was retired (2026-12-05): motion's prose-routes suite exercised it
 * through the pack. Here a plain connector stands in for any pack, so the row holds with no motion on the page.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { printed } from './console-args.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, settled, rejections } = await load('directives');

const FIRST = { 'acme-refused': () => ['acme: the first text.'] };
const said = [];
const warn = console.warn;
console.warn = (...args) => said.push(printed(args).map(String).join(' '));
let handed = false;
try {
  /** One pack registers its table from two connectors (the same functions twice), as a pack with two entries does. */
  wireDirectives((seams) => { handed = typeof seams.prose === 'function'; seams.prose?.(FIRST); });
  wireDirectives((seams) => seams.prose?.(FIRST));
  /** A second pack claims the same code with other words, and one of the engine's own codes. */
  wireDirectives((seams) => seams.prose?.({ 'acme-refused': () => ['other: a replacement.'], 'core-protocol': () => ['other: core.'] }));
  wireDirectives({ name: 'acme', value: 'literal', apply: (el, value, ctx) => ctx.reject('acme-refused') });
  document.body.innerHTML = '<p data-vd-acme="x"></p>';
  await settled();
} finally {
  console.warn = warn;
}
const conflicts = said.filter((line) => line.includes('prose-duplicate'));
const entry = rejections().find((one) => one.code === 'acme-refused');

test('CONTROL: the directive ran and its refusal was recorded, in both builds', () => {
  assert.ok(entry, `no acme-refused in ${JSON.stringify(rejections().map((one) => one.code))}`);
});

test('development: the first text wins, each conflicting code is said once, and the same table twice is silent', { skip: isProduction && 'production: below' }, () => {
  assert.equal(handed, true, 'CONTROL: the connector was handed the prose seam');
  assert.ok(entry.message.includes('acme: the first text.'), `the first registration's text is kept: ${entry.message}`);
  assert.equal(conflicts.length, 2, `one line per conflicting code, none for the repeat: ${conflicts.join(' | ')}`);
  assert.ok(conflicts.some((line) => line.includes('"acme-refused"')) && conflicts.some((line) => line.includes('"core-protocol"')), conflicts.join(' | '));
});

test('production: there is no prose seam, so nothing is said and the refusal carries its code alone', { skip: !isProduction && 'development: above' }, () => {
  assert.equal(handed, false, 'production hands no prose member');
  assert.deepEqual(conflicts, []);
  assert.equal(entry.message, '');
});
