/**
 * **Two values in a tag with nothing between them** (`<p ${a}${b}>`): the second has no place of its own in the parsed
 * tag, so a client render drops it. Development says so, once per template; both builds render the first alone. A server
 * writes both (`tests/ssr-spread-written-after.test.mjs`), and the message says that too.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Text', 'Comment', 'Event', 'CustomEvent', 'CSSStyleSheet', 'requestAnimationFrame', 'cancelAnimationFrame', 'MutationObserver'])
  globalThis[key] = dom.window[key];

const { html } = await load('core');
const { renderInto } = await load('renderer');
const { spread } = await load('renderer/spread');
const a = spread({ id: 'a' });
const b = spread({ lang: 'b' });
const drawn = (view) => {
  const host = document.createElement('div');
  const { warn } = console, said = [];
  console.warn = (...args) => said.push(args.join(' '));
  try { renderInto(view(), host); renderInto(view(), host); } finally { console.warn = warn; }
  return { names: host.querySelector('*').getAttributeNames().sort().join(), said };
};

test('touching values: the first is kept, and development names the tag, once', () => {
  for (const [view, names] of [[() => html`<p ${a}${b}></p>`, 'id'], [() => html`<p ${a}${b} title="t"></p>`, 'id,title'], [() => html`<p title="t" ${a}${b}>${'x'}</p>`, 'id,title']]) {
    const got = drawn(view);
    assert.equal(got.names, names);
    assert.equal(got.said.length, isProduction ? 0 : 1, got.said.join('\n'));
    if (!isProduction) assert.match(got.said[0], /^\[vera\][\s\S]*<p>[\s\S]*nothing between them[\s\S]*the browser ignores the second[\s\S]*A server does write/);
  }
});

test('nothing is said where values have a place of their own', () => {
  for (const view of [
    () => html`<p ${a} ${b}></p>`,
    () => html`<p title="t"${a}></p>`,
    () => html`<p title=${'x'}${'y'}></p>`,
    () => html`<p title="${'x'}${'y'}"></p>`,
    () => html`<p title="${'x'}"${a}></p>`,
    () => html`<p>${'x'}${'y'}</p>`,
    () => html`<p><!--${'x'}${'y'}--></p>`,
  ]) assert.deepEqual(drawn(view).said, [], String(view));
});
