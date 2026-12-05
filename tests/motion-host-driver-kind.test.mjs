/**
 * **The host picks the driver by the value's `play`, and a late driver starts only its own kind** (the first slice toward the scroll driver,
 * `packages/motion/src/host/host.ts` + `compile.ts`'s `read` / `kindOf`). `play: 'scroll'` asks the seam
 * `'motion-driver-scroll'`, anything else `'motion-driver'`; an element whose driver is not wired waits and is never
 * reinterpreted as the other kind (by design). Without the kinds, a transition wired late would have started a
 * scroll element as a play-once.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

let count = 0;
const page = async (body) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent']) globalThis[k] = dom.window[k];
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} };
  const key = `?kind-${++count}`;
  const kernel = await load('directives/core', key);
  const { motion } = await load('motion/host', key);
  const { transition } = await load('motion/transition', key);
  const doc = dom.window.document;
  return { kernel, motion, transition, doc, el: (id) => doc.getElementById(id) };
};

const warnings = (fn) => {
  const seen = [];
  const warn = console.warn;
  console.warn = (...args) => seen.push(args.map(String).join(' '));
  try {
    fn();
  } finally {
    console.warn = warn;
  }
  return seen;
};

const PLAY = `{ keyframes: { opacity: '0, 1' }, play: 0.6 }`;
const SCROLL = `{ keyframes: { opacity: '0, 1' }, play: 'scroll' }`;

/** A scroll driver as a module would contribute it: records what it was asked to start. */
const scrollDriver = (started) => (seams) => {
  const driver = { kind: 'scroll', shape: 's0', rules() {}, start(el) { started.push(el.id); }, stop() {} };
  seams.contribute('motion-driver-scroll', driver);
  seams.seam('motion')?.started(driver);
};

test('a scroll value with only the play driver wired waits, unmarked, and names the scroll driver', async () => {
  const p = await page(`<div id="a" data-vd-motion="${PLAY}"></div><div id="s" data-vd-motion="${SCROLL}"></div>`);
  const seen = warnings(() => p.kernel.wireDirectives([p.motion, p.transition]));
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), true, 'CONTROL: the play value runs on the play driver');
  assert.equal(p.el('s').hasAttribute('data-vm-motion'), false, 'the scroll value is never played once');
  const named = seen.filter((w) => w.includes('motion-no-driver'));
  assert.equal(named.length, isProduction ? 0 : 1, `development names it once: ${seen}`);
  if (!isProduction) assert.match(named[0], /scroll/, named[0]);
});

test('a play driver wired late starts the play waiters and never a scroll waiter', async () => {
  const p = await page(`<div id="a" data-vd-motion="${PLAY}"></div><div id="s" data-vd-motion="${SCROLL}"></div>`);
  warnings(() => p.kernel.wireDirectives(p.motion));
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), false, 'CONTROL: with no driver, the play value waits');
  const late = warnings(() => p.kernel.wireDirectives(p.transition));
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), true, 'the late play driver starts its own kind');
  assert.equal(p.el('s').hasAttribute('data-vm-motion'), false, 'and leaves the scroll waiter waiting');
  /** Until scroll compiles (the next slice), a refusal is the only trace of a play driver trying a scroll value. */
  if (!isProduction) assert.deepEqual(late.filter((w) => w.includes('motion-no-play')), [], `the play driver never tried the scroll value: ${late}`);
});

test('a scroll driver wired late is handed only the scroll waiters', async () => {
  const p = await page(`<div id="a" data-vd-motion="${PLAY}"></div><div id="s" data-vd-motion="${SCROLL}"></div>`);
  warnings(() => p.kernel.wireDirectives(p.motion));
  const started = [];
  warnings(() => p.kernel.wireDirectives(scrollDriver(started)));
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), false, 'the play waiter is not handed to the scroll driver');
  warnings(() => p.kernel.wireDirectives(p.transition));
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), true, 'CONTROL: the play waiter was still waiting for its own kind');
  assert.deepEqual(started.filter((id) => id === 'a'), [], 'the scroll driver never started the play element');
});
