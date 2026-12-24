/**
 * **The CSS scroll driver on a server**: `renderHostMotion` serves a `play: 'scroll'` element when the page wires
 * `scroll`, through the driver's own `rules`, with the name the client's activation gives the same markup, so the
 * client adopts the served sheet and writes nothing twice. With kinetics wired too, the whole-page call
 * (`@verajs/motion/ssr`) hands kinetics none of them.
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
    full: (await load('motion/ssr', key)).renderHostMotion,
  };
};

const SCRUB = `{ play: 'scroll', keyframes: { opacity: '0, 1' } }`;
const HELD = `{ play: 'scroll', hold: 0.3, keyframes: { opacity: '0, 1' } }`;
const PLAYED = `{ play: 0.6, keyframes: { opacity: '0, 1' } }`;
const BODY = `<div id="scrub" data-vd-motion="${SCRUB}">x</div><div id="held" data-vd-motion="${HELD}">x</div>`
  + `<div id="played" data-vd-motion="${PLAYED}">x</div>`;
const page = (visual) => new JSDOM(`<!doctype html><head></head><body>${BODY}</body>`, { url: 'http://localhost/', pretendToBeVisual: visual });
const nameOf = (doc, id) => doc.getElementById(id).getAttribute('data-vm-motion');

test('the server serves a lean scrub with the name the client gives it, and kinetics is handed none', async () => {
  const dom = page(false);
  const b = await bundles(dom);
  const doc = dom.window.document;
  const wire = [b.motionHost, b.intersection, b.scroll, b.kinetics];
  const report = b.full(doc, { wire });
  assert.equal(doc.querySelector('style[data-vm-sheet="motion"]'), null, 'kinetics is not handed the lean scrubs: it writes no sheet');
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
  /** The scrub's own name there would keep its animation, and its progress, on a page open as the setting is turned on. */
  assert.match(sheet, new RegExp(`\\[data-vm-motion="${served.scrub}"\\]\\[data-vm-motion="${served.scrub}"\\][^{]*\\{[^}]*animation-name: ${served.scrub}-0r;`), 'at rest it runs keyframes of another name');
  const stops = (name) => new RegExp(`@keyframes ${name} (\\{[^}]*\\}[^}]*\\}\\s*\\})`).exec(sheet)?.[1];
  assert.match(stops(`${served.scrub}-0`) ?? '', /opacity\(0\).*opacity\(1\)/, 'CONTROL: the scrub\'s keyframes are read from the sheet');
  assert.equal(stops(`${served.scrub}-0r`), stops(`${served.scrub}-0`), 'and the rest\'s are the same');

  const client = page(true);
  const c = await bundles(client);
  c.kernel.wireDirectives([c.motionHost, c.intersection, c.scroll, c.kinetics]);
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 20));
  const activated = { scrub: nameOf(client.window.document, 'scrub'), held: nameOf(client.window.document, 'held'), played: nameOf(client.window.document, 'played') };
  assert.deepEqual(activated, served, 'the client names each element as the server did');
});

test('kinetics wired with no scroll driver is handed nothing: the scrub waits, served by neither pass', async () => {
  const dom = page(false);
  const b = await bundles(dom);
  const doc = dom.window.document;
  const wire = [b.motionHost, b.intersection, b.kinetics];
  const report = b.full(doc, { wire });
  assert.equal(report.rendered, 1, 'the host served only the played element');
  assert.equal(doc.querySelector('style[data-vm-sheet="motion"]'), null, 'kinetics plays a scrub only through a scroll driver: it is handed none');
  assert.equal(nameOf(doc, 'scrub'), null, 'the scrub is not marked by the host');
});
