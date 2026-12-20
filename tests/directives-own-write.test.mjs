/**
 * A directive's own write-back of its attribute is not a new value: the css directive writes its hash over the text it
 * was given, and the engine rebuilt the instance from that hash (a teardown and a second setup) for nothing. The engine
 * now keeps the instance through that one write; any later write is the author's and rebuilds, the original text
 * written back included. An `echo` directive writes `#<text>` over a plain text, as the css directive writes its hash,
 * and logs each apply and each cleanup, so every row reads the exact sequence.
 *
 * Standalone, as `directives.test.mjs` is: it imports nothing but the directives bundle.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet'])
  globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, settled } = await load('directives');
const doc = dom.window.document;

const log = [];
wireDirectives([
  {
    name: 'echo',
    value: 'literal',
    apply: (el, value) => {
      log.push(`apply ${value}`);
      if (!value.startsWith('#')) el.setAttribute('data-vd-echo', `#${value}`);
      return () => log.push(`cleanup ${value}`);
    },
  },
]);

const fresh = async () => {
  doc.body.replaceChildren();
  await settled();
  log.length = 0;
};
const echo = async (text) => {
  const el = doc.createElement('p');
  el.setAttribute('data-vd-echo', text);
  doc.body.append(el);
  await settled();
  return el;
};

test('the write-back is kept: one apply from the text, and the hash stays in the attribute', async () => {
  await fresh();
  const el = await echo('a');
  assert.deepEqual(log, ['apply a']);
  assert.equal(el.getAttribute('data-vd-echo'), '#a');
});

test('CONTROL: a value that needs no write-back is applied once, as before', async () => {
  await fresh();
  await echo('#held');
  assert.deepEqual(log, ['apply #held']);
});

test("after the write-back, the author's new text rebuilds", async () => {
  await fresh();
  const el = await echo('a');
  log.length = 0;
  el.setAttribute('data-vd-echo', 'b');
  await settled();
  assert.deepEqual(log, ['cleanup a', 'apply b']);
  assert.equal(el.getAttribute('data-vd-echo'), '#b');
});

test('after the write-back, the author writing the original text back rebuilds: it is not taken for the write-back', async () => {
  await fresh();
  const el = await echo('a');
  log.length = 0;
  el.setAttribute('data-vd-echo', 'a');
  await settled();
  assert.deepEqual(log, ['cleanup a', 'apply a']);
});

test('after the write-back, the author writing the hash itself rebuilds, from the hash', async () => {
  await fresh();
  const el = await echo('a');
  log.length = 0;
  el.setAttribute('data-vd-echo', '#a');
  await settled();
  assert.deepEqual(log, ['cleanup a', 'apply #a']);
});

test('the attribute removed after the write-back tears the instance down', async () => {
  await fresh();
  const el = await echo('a');
  log.length = 0;
  el.removeAttribute('data-vd-echo');
  await settled();
  assert.deepEqual(log, ['cleanup a']);
});
