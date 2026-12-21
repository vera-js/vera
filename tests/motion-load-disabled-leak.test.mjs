/**
 * **The load-disabled leak.** A classic region whose motion is off at LOAD (a visitor's reduced motion, or touch-disable)
 * still activates every element (`add` marks it and acquires its rule keys) and never clears it. Turning motion on
 * activated the elements again over keys they still held, so every key was acquired twice, and an element removed
 * afterwards left its rules in the sheet. RED before the fix (`_setEnabled` cleared only on the way off), in both
 * builds; the control is the same element loaded with motion on, whose removal releases every rule.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { toKinetics } from './motion-kinetics-route.mjs';

const tick = () => new Promise((resolve) => setTimeout(resolve, 25));
const quiet = async (fn) => {
  const warn = console.warn;
  const seen = [];
  console.warn = (...args) => seen.push(args.map(String).join(' '));
  try { await fn(); } finally { console.warn = warn; }
  return seen;
};

/** A matchMedia whose reduced-motion answer the test flips, telling every listener as an engine does. */
const preference = (reduced) => {
  const listeners = new Set();
  const media = (query) => ({
    get matches() { return /reduce/.test(query) ? state.reduced : false; },
    media: query, onchange: null,
    addEventListener(_, fn) { if (/reduce/.test(query)) listeners.add(fn); },
    removeEventListener(_, fn) { listeners.delete(fn); },
    addListener(fn) { if (/reduce/.test(query)) listeners.add(fn); },
    removeListener(fn) { listeners.delete(fn); },
  });
  const state = { reduced, media, flip(to) { state.reduced = to; for (const fn of listeners) fn({ matches: to }); } };
  return state;
};

let count = 0;
const page = async (body, reduced) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { pretendToBeVisual: true, url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent', 'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  const pref = preference(reduced);
  dom.window.matchMedia = pref.media;
  globalThis.matchMedia = pref.media;
  const key = `?leak-${++count}`;
  const kernel = await load('directives/core', key);
  const { motionHost } = await load('motion/host', key);
  const { intersection } = await load('motion/intersection', key);
  const { kinetics } = await load('motion/kinetics', key);
  const doc = dom.window.document;
  return { dom, pref, kernel, motionHost, intersection, kinetics, doc, el: (id) => doc.getElementById(id) };
};

/** Every rule text in the page's classic sheet (jsdom takes classic's `<style data-vm-sheet="motion">` fallback). */
const classicRules = (doc) => [...doc.querySelectorAll('style[data-vm-sheet="motion"]')]
  .flatMap((s) => [...s.sheet.cssRules].map((r) => r.cssText));

const SCRUB = `{ keyframes: { opacity: '0, 1' }, play: 'scroll' }`;

test('loaded with motion off, turned on, then removed: no rule left behind', async () => {
  const control = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, false);
  await quiet(async () => { control.kernel.wireDirectives([control.motionHost, control.kinetics, toKinetics]); await tick(); });
  const controlName = control.el('s').getAttribute('data-vm-motion');
  assert.ok(classicRules(control.doc).some((text) => text.includes(controlName)), 'CONTROL: loaded running, its rules are delivered');
  control.el('s').remove();
  await tick();
  assert.equal(classicRules(control.doc).filter((text) => text.includes(controlName)).length, 0, 'CONTROL: loaded running, removal releases every rule');

  const p = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, true);
  await quiet(async () => { p.kernel.wireDirectives([p.motionHost, p.kinetics, toKinetics]); await tick(); });
  const s = p.el('s');
  const name = s.getAttribute('data-vm-motion');
  assert.ok(name, 'loaded with motion off: the element is activated all the same (marked)');
  p.pref.flip(false);
  await tick();
  assert.equal(s.getAttribute('data-vm-motion'), name, 'motion on: marked, same name');
  assert.ok(classicRules(p.doc).some((text) => text.includes(name)), 'motion on: its rules are delivered');
  s.remove();
  await tick();
  assert.equal(classicRules(p.doc).filter((text) => text.includes(name)).length, 0, 'loaded off then on: removal releases every rule');
});
