/**
 * **The served markup of a class that owns its children, taken up by the client.** The server writes the children where
 * they were written (tests/ssr-owns-children.test.mjs); here that markup, made by the real server in a process of its
 * own, is put in a page that wires slots, hydration and slot hydration, and the class is defined. The children must
 * still be the host's own, none in a hidden element, and the component's setup must read them. The class is one that
 * draws nothing of its own, as the kits that own their children are (a badge, a card, tabs). CONTROL: the same
 * markup as the server wrote it before (the children in the hidden element) is seen as hidden by the same questions.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const CHILDREN = '<b>one</b>text<b>two</b>';
const script = `
import { renderToString } from '@verajs/ssr';
import { wire } from '@verajs/core';
const { slots } = await import('@verajs/renderer/slots');
wire([slots]);
const out = await renderToString(new URL(${JSON.stringify(new URL('./fixtures/ssr/owns-quiet-ssr.js', import.meta.url).href)}), { children: ${JSON.stringify(CHILDREN)} });
process.stdout.write(out.html);
`;
/** The server in its own process: its shim installs a DOM, which must not meet this file's jsdom. */
const SERVED = execFileSync(process.execPath, [...process.execArgv, '--input-type=module', '-e', script], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment', 'MutationObserver', 'ShadowRoot', 'CSSStyleSheet', 'Event', 'CustomEvent'])
  globalThis[key] = dom.window[key];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { init, wire, flush } = await load('core');
const { renderer } = await load('renderer');
const { hydration } = await load('renderer/hydration');
const { slots } = await load('renderer/slots');
const { hydrateSlots } = await load('renderer/hydrate-slots');
wire([renderer, hydration, slots, hydrateSlots]);
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

const counted = [];
customElements.define('owns-quiet-ssr', class extends HTMLElement {
  static ownsChildren = true;
  connectedCallback() {
    init(this, () => {
      counted.push([...this.childNodes].filter((node) => node.localName === 'b').length);
    });
  }
});

/** What a reader gets: the <b> that are the host's own children and in no hidden element. */
const shown = (host) => [...host.querySelectorAll('b')].filter((b) => b.parentNode === host && b.closest('[hidden]') === null).map((b) => b.textContent);
const take = async (markup) => {
  const wrap = document.body.appendChild(document.createElement('div'));
  wrap.innerHTML = markup;
  flush();
  await settle();
  return wrap.firstElementChild;
};

test('the served markup is the fixed server\'s: no hidden element, no light-tree statement', () => {
  assert.equal(SERVED, `<owns-quiet-ssr>${CHILDREN}</owns-quiet-ssr>`);
});

test('taken up with slots and hydration wired, the children are still the host\'s own and its setup read them', async () => {
  counted.length = 0;
  const said = [];
  const warn = console.warn;
  console.warn = (...parts) => said.push(parts.join(' '));
  let host;
  try {
    host = await take(SERVED);
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(shown(host), ['one', 'two'], host.outerHTML);
  assert.equal(host.querySelector('ins'), null, host.outerHTML);
  assert.deepEqual(counted, [2], 'setup ran once and counted both');
  assert.equal(host.textContent, 'onetexttwo', `nothing was added or drawn twice: ${host.outerHTML}`);
  assert.deepEqual(said, [], 'nothing is said');
});

test('CONTROL: the markup as it was served before hides them from the same questions', async () => {
  const before = `<owns-quiet-ssr data-vm-light="1:0"><ins hidden="" data-vm-unassigned="">${CHILDREN}</ins></owns-quiet-ssr>`;
  const warn = console.warn;
  console.warn = () => {};
  let host;
  try {
    host = await take(before);
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(shown(host), [], `the client leaves an owning class's children where it finds them: ${host.outerHTML}`);
});
