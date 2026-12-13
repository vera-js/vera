/**
 * @verajs/directives — `data-vd-untrusted` is opt-in: without the `untrusted` pack the engine refuses nothing and runs
 * no climb, and development says so once per marked element it meets (`untrusted-not-wired`). A page that marks
 * nothing pays nothing (Brian, 2026-12-13); `directives-untrusted.test.mjs` pins the engine with the pack wired.
 *
 * Its own file, so its own process: the pack, once wired, stays wired for the engine's life.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet', 'ShadowRoot']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const warned = [];
const warn = console.warn;
console.warn = (...args) => void warned.push(args.join(' '));
const { wireDirectives, expressions, interactions, settled, rejections } = await load('directives');
const doc = dom.window.document;
wireDirectives([expressions, interactions]);

test('without the pack, markup under the marker activates like any other', async () => {
  const host = doc.createElement('div');
  host.innerHTML = `<div data-vd-untrusted><div data-vd-state="{ n: 'ON' }"><span id="in" data-vd-text="n">off</span></div></div>`;
  doc.body.appendChild(host);
  await settled();
  assert.equal(host.querySelector('#in').textContent, 'ON', 'unwired: the marker refuses nothing');
  host.remove();
});

test('development reports the unwired marker once per marked element; production stays silent', async () => {
  const host = doc.createElement('div');
  host.innerHTML = `<p data-vd-untrusted></p><p data-vd-untrusted></p><p data-vd-state="{}"></p>`;
  doc.body.appendChild(host);
  await settled();
  const codes = rejections().map((r) => r.code).filter((c) => c === 'untrusted-not-wired');
  if (isProduction) assert.equal(codes.length, 0, 'production: no report');
  else {
    /** The earlier row's marked element counts too: three marked elements met in this file. */
    assert.equal(codes.length, 3, `development: one report per marked element, got ${codes.length}`);
    assert.ok(warned.some((w) => w.includes('[vera]') && w.includes('untrusted')), 'CONTROL: the report printed as a [vera] warning');
  }
  host.remove();
  console.warn = warn;
});
