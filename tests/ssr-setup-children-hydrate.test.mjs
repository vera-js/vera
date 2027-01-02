/**
 * **What the server now serves for an element that draws nothing, taken up by the client.** A light element that
 * never renders keeps its children on the server, with no hidden element and no statement of a light tree, as it does
 * in the browser. Here that markup, made by the real server in a process of its own with slots wired, is put in a page
 * that wires the renderer, hydration, slots and slot hydration: the words must still be the element's own, nothing
 * may be added and nothing said. CONTROL: an element that does render a template with no slot is served with its words
 * in the hidden element, and they are hidden after the take-up too, as they are in a browser that never met a server.
 * KNOWN, and said as it is: the markup a server before this one wrote for an element that draws nothing (its words in
 * the hidden element) stays as served when this client takes it up, so a page not published again is as it was.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const FIXTURE = new URL('./fixtures/ssr/setup-children-ssr.js', import.meta.url).href;
const WORDS = '<p>Words of a person</p>';
/** The server in its own process: its shim installs a DOM, which must not meet this file's jsdom. */
const SERVED = JSON.parse(
  execFileSync(process.execPath, [...process.execArgv, '--input-type=module', '-e', `
import { renderToString } from '@verajs/ssr';
import { wire } from '@verajs/core';
const { slots } = await import('@verajs/renderer/slots');
wire([slots]);
console.warn = () => {};
const out = {};
for (const tag of ['st-nothing', 'st-bare', 'st-slotless', 'st-finds', 'st-appends']) out[tag] = (await renderToString(${JSON.stringify(FIXTURE)}, { tag, children: ${JSON.stringify(WORDS)} })).html;
process.stdout.write(JSON.stringify(out));
`], { cwd: new URL('..', import.meta.url), encoding: 'utf8' })
);

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment', 'MutationObserver', 'ShadowRoot', 'CSSStyleSheet', 'Event', 'CustomEvent'])
  globalThis[key] = dom.window[key];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
const { wire, flush } = await load('core');
const { renderer } = await load('renderer');
const { hydration } = await load('renderer/hydration');
const { slots } = await load('renderer/slots');
const { hydrateSlots } = await load('renderer/hydrate-slots');
wire([renderer, hydration, slots, hydrateSlots]);
await import(FIXTURE);
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

/** The markup in the page and settled: the host, and what was said meanwhile. */
const take = async (markup) => {
  const wrap = document.body.appendChild(document.createElement('div'));
  const said = [];
  const warn = console.warn;
  console.warn = (...parts) => said.push(parts.join(' '));
  try {
    wrap.innerHTML = markup;
    flush();
    await settle();
  } finally {
    console.warn = warn;
  }
  return { host: wrap.firstElementChild, said };
};
/** The words as a reader meets them: the host's own child, in no hidden element. */
const shown = (host) => {
  const p = host.querySelector('p');
  return p !== null && p.parentNode === host && p.closest('[hidden]') === null;
};

for (const tag of ['st-nothing', 'st-bare'])
  test(`<${tag}>, which draws nothing: served with its words its own, and taken up as served`, async () => {
    assert.equal(SERVED[tag], `<${tag}>${WORDS}</${tag}>`);
    const { host, said } = await take(SERVED[tag]);
    assert.equal(shown(host), true, host.outerHTML);
    assert.equal(host.outerHTML, SERVED[tag], 'nothing was added, moved or marked');
    assert.deepEqual(said, [], 'and nothing said');
  });

test('CONTROL: a template with no slot is served with its words hidden, and they are hidden after the take-up too', async () => {
  assert.ok(SERVED['st-slotless'].includes(`<ins hidden="" data-vm-unassigned="">${WORDS}</ins>`), SERVED['st-slotless']);
  const { host, said } = await take(SERVED['st-slotless']);
  assert.equal(shown(host), false, host.outerHTML);
  assert.equal(host.querySelectorAll('p').length, 1, `the words are there once: ${host.outerHTML}`);
  assert.equal(host.querySelectorAll('main').length, 1, `and the render once: ${host.outerHTML}`);
  assert.deepEqual(said.filter((line) => line.includes('hydration')), [], 'taken up without a fallback');
});

test('KNOWN: the markup an earlier server wrote for an element that draws nothing stays as served', async () => {
  const before = `<st-nothing data-vm-light="1:0"><ins hidden="" data-vm-unassigned="">${WORDS}</ins></st-nothing>`;
  const { host, said } = await take(before);
  assert.equal(shown(host), false, 'the words stay in the hidden element: a page published with that server is as it was');
  assert.equal(host.querySelector('ins > p') !== null, true, host.outerHTML);
  assert.deepEqual(said, [], 'and nothing is said of it');
});

/** Counted as a reader would: not inside a hidden element. */
const visible = (host, selector) => [...host.querySelectorAll(selector)].filter((node) => node.closest('[hidden]') === null).length;

test('a component that makes a button unless it finds one, around a slot: served with the button in its light content, and taken up whole', async () => {
  assert.equal(SERVED['st-finds'], `<st-finds data-vm-light="1:0*2"><!--[-->${WORDS}<button></button><!--]--></st-finds>`);
  const { host, said } = await take(SERVED['st-finds']);
  assert.deepEqual([visible(host, 'p'), visible(host, 'button')], [1, 1], host.outerHTML);
  assert.deepEqual(said, [], 'and nothing said');
});

/**
 * KNOWN, and a fault of the take-up that no server can mend: the script makes a second button before the client adopts
 * the served light content, the adoption falls back, and the render it draws anew has an empty slot. The browser alone
 * ends with the words and one button. Held here as it is, so the mend has a row that turns.
 */
test('KNOWN: a component that makes a button without looking, around a slot: the take-up falls back, says so, and leaves the host empty', async () => {
  assert.equal(SERVED['st-appends'], `<st-appends data-vm-light="1:0*2"><!--[-->${WORDS}<button></button><!--]--></st-appends>`);
  const { host, said } = await take(SERVED['st-appends']);
  assert.deepEqual([visible(host, 'p'), visible(host, 'button')], [0, 0], host.outerHTML);
  assert.equal(said.filter((line) => line.includes('hydration-fallback')).length, 1, said.join('\n'));
});
