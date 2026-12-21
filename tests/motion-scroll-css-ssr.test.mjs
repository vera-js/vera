/**
 * **The CSS scroll driver on a server**: `renderHostMotion` serves a `play: 'scroll'` element when the page wires
 * `scroll`, through the driver's own `rules`, with the name the client's activation gives the same markup, so the
 * client adopts the served sheet and writes nothing twice. Classic's `renderMotion` is then handed none of them
 * (`scrollElements`), and with the full driver wired, as before, every scrub stays classic's.
 *
 * CONTROL: the scrub and a played element on one page get different names, so equal names across the two sides are not
 * one constant. jsdom is the net, not the oracle: what is compared is each side's own name and served text.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

let count = 0;
/** Fresh bundles per page (a query per URL), so no module state carries from one page to the next. */
const bundles = async (dom) => {
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent', 'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
  /** A server's window has no frames (no `pretendToBeVisual`): it gets none here either. */
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame?.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame?.bind(dom.window);
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const key = `?scroll-css-ssr-${++count}`;
  return {
    kernel: await load('directives/core', key),
    ...(await load('motion/host', key)),
    ...(await load('motion/intersection', key)),
    ...(await load('motion/scroll', key)),
    ...(await load('motion/kinetics', key)),
    ...(await load('motion/host-ssr', key)),
  };
};

const SCRUB = `{ play: 'scroll', keyframes: { opacity: '0, 1' } }`;
const HELD = `{ play: 'scroll', hold: 0.3, keyframes: { opacity: '0, 1' } }`;
const PLAYED = `{ play: 0.6, keyframes: { opacity: '0, 1' } }`;
const BODY = `<div id="scrub" data-vd-motion="${SCRUB}">x</div><div id="held" data-vd-motion="${HELD}">x</div>`
  + `<div id="played" data-vd-motion="${PLAYED}">x</div>`;
const page = (visual) => new JSDOM(`<!doctype html><head></head><body>${BODY}</body>`, { url: 'http://localhost/', pretendToBeVisual: visual });
const nameOf = (doc, id) => doc.getElementById(id).getAttribute('data-vm-motion');

test('the server serves a lean scrub with the name the client gives it, and classic is handed none', async () => {
  const dom = page(false);
  const b = await bundles(dom);
  const doc = dom.window.document;
  const wire = [b.motion, b.intersection, b.scroll];
  const only = b.scrollElements(wire);
  assert.equal(only(doc.getElementById('scrub')), false, 'classic is not handed the lean scrub');
  const report = b.renderHostMotion(doc, { wire });
  assert.deepEqual(report.problems, [], 'no problem on a plain page');
  assert.equal(report.rendered, 3, 'both scrubs and the played element were served');
  const served = { scrub: nameOf(doc, 'scrub'), held: nameOf(doc, 'held'), played: nameOf(doc, 'played') };
  assert.notEqual(served.scrub, served.played, 'CONTROL: a scrub and a played element have different names');
  assert.notEqual(served.scrub, served.held, 'CONTROL: a hold is part of the name');
  const sheet = doc.querySelector('style[data-vm-sheet="host"]').textContent;
  assert.match(sheet, /@supports \(animation-timeline: view\(block 0% 0%\)\) and \(animation-range: entry-crossing 0% exit-crossing 100%\)/, 'the served sheet carries the timeline rule, gated on insets and crossing ranges');
  assert.match(sheet, new RegExp(`\\[data-vm-motion="${served.scrub}"\\][^{]*\\{[^}]*animation-timeline: view\\(\\)`), 'on the scrub');
  assert.match(sheet, new RegExp(`\\[data-vm-motion="${served.held}"\\]\\[data-vm-motion="${served.held}"\\][^{]*\\{[^}]*animation-delay: -0\\.3s`),
    'the held scrub rests at 0.3 under reduced motion');

  const client = page(true);
  const c = await bundles(client);
  c.kernel.wireDirectives([c.motion, c.intersection, c.scroll]);
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 20));
  const activated = { scrub: nameOf(client.window.document, 'scrub'), held: nameOf(client.window.document, 'held'), played: nameOf(client.window.document, 'played') };
  assert.deepEqual(activated, served, 'the client names each element as the server did');
});

test('kinetics wired with no scroll driver is handed nothing: the scrub waits, served by neither pass', async () => {
  const dom = page(false);
  const b = await bundles(dom);
  const doc = dom.window.document;
  const wire = [b.motion, b.intersection, b.kinetics];
  assert.equal(b.scrollElements(wire)(doc.getElementById('scrub')), false, 'kinetics plays a scrub only through a scroll driver');
  assert.equal(b.scrollElements(wire)(doc.getElementById('played')), false, 'CONTROL: and not the played element');
  const report = b.renderHostMotion(doc, { wire });
  assert.equal(report.rendered, 1, 'the host served only the played element');
  assert.equal(nameOf(doc, 'scrub'), null, 'the scrub is not marked by the host');
});
