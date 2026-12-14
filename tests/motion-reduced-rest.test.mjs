/**
 * **The reduced-motion rest** (a visitor's `prefers-reduced-motion: reduce`): every element rests at one point of its
 * animation instead of animating. A scrub rests where it would be with the element centered in the viewport, or at its
 * `hold`; a played transition at its end, or its start under `hold: 'start'`; an unmatched `when` gate at its start.
 * The server writes what needs no geometry; the client's resting state writes the measured rest and drives nothing.
 * The arithmetic is `rest.ts`'s and the shared fixture's; these are the wiring's claims, under jsdom. Paint (the tail's
 * paused animation at the rest progress) is browser truth and lives in the browser suite.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const tick = () => new Promise((resolve) => setTimeout(resolve, 25));
const quiet = async (fn) => {
  const warn = console.warn;
  const seen = [];
  console.warn = (...args) => seen.push(args.map(String).join(' '));
  try { await fn(); } finally { console.warn = warn; }
  return seen;
};

/** A matchMedia whose reduced-motion answer the test flips, telling every listener as an engine does. */
const preference = (reduced, coarse = false) => {
  const listeners = new Set();
  const media = (query) => ({
    get matches() { return /reduce/.test(query) ? state.reduced : /coarse/.test(query) ? coarse : false; },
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
const page = async (body, reduced, coarse = false) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { pretendToBeVisual: true, url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent', 'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  const pref = preference(reduced, coarse);
  dom.window.matchMedia = pref.media;
  globalThis.matchMedia = pref.media;
  const key = `?rest-${++count}`;
  const kernel = await load('directives/core', key);
  const { motion } = await load('motion/host', key);
  const { transition } = await load('motion/transition', key);
  const { scroll } = await load('motion/scroll', key);
  const doc = dom.window.document;
  return { dom, pref, kernel, motion, transition, scroll, doc, el: (id) => doc.getElementById(id) };
};

/** Every rule text in the page's classic sheet (jsdom takes classic's `<style data-vm-sheet="motion">` fallback). */
const classicRules = (doc) => [...doc.querySelectorAll('style[data-vm-sheet="motion"]')]
  .flatMap((s) => [...s.sheet.cssRules].map((r) => r.cssText));

const SCRUB = `{ keyframes: { opacity: '0, 1' }, play: 'scroll' }`;

/**
 * jsdom has no layout: every box is 0 high at 0, and the viewport 768. The default range runs from the element's start
 * at the viewport's bottom (−768) to its end at the top (0), and the centering position is 0 + 0/2 − 768/2 = −384, so
 * the centered rest is (−384 + 768) / 768 = 0.5. A planted miss shows as any other number.
 */
test('resting at load: a scrub is marked, undriven, and carries its centered rest', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, true);
  const seen = await quiet(async () => { p.kernel.wireDirectives([p.motion, p.scroll]); await tick(); });
  assert.deepEqual(seen, [], `nothing refused: ${seen}`);
  const s = p.el('s');
  assert.match(s.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'marked (its rules delivered)');
  assert.equal(s.style.getPropertyValue('--vm-rest'), '0.5', 'the centered rest of the default range');
  assert.equal(s.style.getPropertyValue('--vm-p'), '', 'and nothing drives it');
});

/** Brian, 2026-12-14 ("Yeah resting makes sense - same as desktop right?"): touch-disable yields to reduced motion. */
test('a touch device that disables motion on touch still RESTS when its visitor asks for less motion', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, true, true);
  await quiet(async () => { p.kernel.wireDirectives([p.motion, p.scroll({ disableOnTouch: true })]); await tick(); });
  const s = p.el('s');
  assert.ok(s.hasAttribute('data-vm-motion'), 'marked');
  assert.equal(s.style.getPropertyValue('--vm-rest'), '0.5', 'touch-disabled AND reduced: it rests, as on a desktop');
  p.pref.flip(false);
  await tick();
  assert.equal(s.style.getPropertyValue('--vm-rest'), '', 'CONTROL: touch-disabled, not reduced: disabled, no rest');
  assert.equal(s.style.getPropertyValue('--vm-p'), '', 'and not driven');
});

test('a hold overrides the centered rest, in each of its spellings', async () => {
  const p = await page(`
    <div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: 'start' }"></div>
    <div id="b" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: 'end' }"></div>
    <div id="c" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: 0.3 }"></div>
    <div id="d" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: '0.3' }"></div>`, true);
  await quiet(async () => { p.kernel.wireDirectives([p.motion, p.scroll]); await tick(); });
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => p.el(id).style.getPropertyValue('--vm-rest')), ['0', '1', '0.3', '0.3'],
    'start 0, end 1, a number and its string spelling alike');
});

test('a hold that is not a rest point is refused by name, and the element keeps its centered rest', async () => {
  const p = await page(`
    <div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: '50%' }"></div>
    <div id="b" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: 1.5 }"></div>
    <div id="c" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: 'middle' }"></div>`, true);
  const seen = await quiet(async () => { p.kernel.wireDirectives([p.motion, p.scroll]); await tick(); });
  assert.equal(seen.filter((line) => line.includes('motion-setting-hold')).length, 3, `each named: ${seen}`);
  assert.deepEqual(['a', 'b', 'c'].map((id) => p.el(id).style.getPropertyValue('--vm-rest')), ['0.5', '0.5', '0.5']);
});

test('a live preference change: running → resting → running, the rules neither lost nor doubled', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, false);
  await quiet(async () => { p.kernel.wireDirectives([p.motion, p.scroll]); await tick(); });
  const s = p.el('s');
  const name = s.getAttribute('data-vm-motion');
  const rulesOf = () => classicRules(p.doc).filter((text) => text.includes(name)).length;
  const running = rulesOf();
  assert.ok(running > 0, 'CONTROL: running, its rules are delivered');
  assert.equal(s.style.getPropertyValue('--vm-rest'), '', 'running: no rest');
  p.pref.flip(true);
  await tick();
  assert.equal(s.getAttribute('data-vm-motion'), name, 'resting: still marked, same name');
  assert.equal(s.style.getPropertyValue('--vm-rest'), '0.5', 'resting: its rest');
  assert.equal(rulesOf(), running, 'resting: the same rules, not doubled');
  p.pref.flip(false);
  await tick();
  assert.equal(s.getAttribute('data-vm-motion'), name, 'running again: marked');
  assert.equal(s.style.getPropertyValue('--vm-rest'), '', 'running again: the rest is gone');
  assert.equal(rulesOf(), running, 'running again: the same rules');
  s.remove();
  await tick();
  assert.equal(rulesOf(), 0, 'removed: every rule key released (a key acquired twice would leave its rule)');
});

/**
 * **The load-disabled leak** (a region disabled at load whose elements were activated and never cleared, then
 * enabled): enabling activated again over elements that still held their rule keys, so every key was acquired twice,
 * and removing the element left its rules behind. RED on the code before this change (`_setEnabled` cleared only on the
 * way off); the control is the same element loaded running.
 */
test('loaded resting, then running, then removed: no rule left behind (the load-disabled leak)', async () => {
  const control = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, false);
  await quiet(async () => { control.kernel.wireDirectives([control.motion, control.scroll]); await tick(); });
  const controlName = control.el('s').getAttribute('data-vm-motion');
  control.el('s').remove();
  await tick();
  assert.equal(classicRules(control.doc).filter((text) => text.includes(controlName)).length, 0, 'CONTROL: loaded running, removal releases every rule');

  const p = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, true);
  await quiet(async () => { p.kernel.wireDirectives([p.motion, p.scroll]); await tick(); });
  const s = p.el('s');
  const name = s.getAttribute('data-vm-motion');
  p.pref.flip(false);
  await tick();
  assert.equal(s.getAttribute('data-vm-motion'), name, 'running after load: marked');
  s.remove();
  await tick();
  assert.equal(classicRules(p.doc).filter((text) => text.includes(name)).length, 0, 'loaded resting then run: removal releases every rule');
});

test('the host\'s played transition: hold start is marked; a progress between is refused by name (development)', async () => {
  const p = await page(`
    <div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 'start' }"></div>
    <div id="b" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 0.4 }"></div>
    <div id="c" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5 }"></div>`, true);
  const seen = await quiet(async () => { p.kernel.wireDirectives([p.motion, p.transition]); await tick(); });
  assert.equal(p.el('a').hasAttribute('data-vm-hold-start'), true, 'held at its start: marked');
  assert.equal(p.el('b').hasAttribute('data-vm-hold-start'), false, 'a progress between: not held');
  assert.equal(p.el('c').hasAttribute('data-vm-hold-start'), false, 'CONTROL: no hold, not held');
  assert.equal(p.el('a').getAttribute('data-vm-motion'), p.el('c').getAttribute('data-vm-motion'), 'hold never joins the name');
  const named = seen.filter((line) => line.includes('motion-hold-transition-number')).length;
  assert.equal(named, isProduction ? 0 : 1, `named once in development: ${seen}`);
});

/** The host's sheet as text (jsdom keeps the rules; this reads what was written, the selectors included). */
const hostText = (doc) => [...doc.querySelectorAll('style[data-vm-sheet="host"]')]
  .flatMap((s) => [...s.sheet.cssRules].map((r) => r.cssText)).join('\n');

test('the host\'s reduce rules: the played state steps aside for a held element and for an unmatched gate', async () => {
  const p = await page(`
    <div id="g" class="open" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, when: '.open' }"></div>
    <div id="h" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 'start' }"></div>
    <div id="gh" class="open" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, when: '.open', hold: 'start' }"></div>`, true);
  await quiet(async () => { p.kernel.wireDirectives([p.motion, p.transition]); await tick(); });
  const text = hostText(p.doc);
  /** A MATCHED gate held at its start: the gate's own rule would play it, and the held rule (more attributes, so it
   *  outranks) rests it at its base. The specificity is the claim jsdom can check; paint is the browser row's. */
  const both = p.el('gh').getAttribute('data-vm-motion');
  assert.equal(p.el('gh').hasAttribute('data-vm-hold-start'), true, 'a matched, held gate is marked held');
  assert.match(text, new RegExp(`\\[data-vm-motion="${both}"\\]\\[data-vm-motion="${both}"\\]\\[data-vm-hold-start\\]\\s*\\{[^}]*opacity(?:: 0|\\(0\\))`), 'and its held rule rests it at its base');
  const gate = p.el('g').getAttribute('data-vm-motion');
  const held = p.el('h').getAttribute('data-vm-motion');
  const reduce = text.slice(text.indexOf('prefers-reduced-motion'));
  assert.ok(reduce.length > 0, 'CONTROL: a reduce block was written');
  assert.match(reduce, new RegExp(`:where\\(\\.open\\)\\[data-vm-motion="${gate}"\\]`), 'a gated element\'s played state only while it matches');
  assert.match(reduce, new RegExp(`\\[data-vm-motion="${held}"\\]\\[data-vm-motion="${held}"\\]:not\\(\\[data-vm-hold-start\\]\\)`), 'the played state steps aside for a held element');
  assert.match(reduce, new RegExp(`\\[data-vm-motion="${held}"\\]\\[data-vm-motion="${held}"\\]\\[data-vm-hold-start\\]\\s*\\{[^}]*opacity(?:: 0|\\(0\\))`), 'a held element rests at its base');
});

/** The server: what needs no geometry, written before any layout (`staticRest`), as classic's `renderMotion` emits it. */
const served = async (body) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { url: 'http://localhost/' });
  const key = `?rest-ssr-${++count}`;
  const { renderMotion } = await load('motion/ssr', key);
  const doc = dom.window.document;
  const report = renderMotion(doc);
  const css = [...doc.querySelectorAll('style[data-vm-sheet]')].map((s) => s.textContent).join('\n');
  return { doc, report, css, rest: (id) => doc.getElementById(id).style.getPropertyValue('--vm-rest') };
};

const scrub = (extra) => `{ keyframes: { opacity: '0, 1' }${extra ? `, ${extra}` : ''} }`;

test('the server writes a scrub\'s rest when every geometry agrees on it, and nothing (the tail\'s 1) when none does', async () => {
  const s = await served(`
    <div id="dflt" data-vd-motion="${scrub('')}"></div>
    <div id="sym" data-vd-motion="${scrub(`scroll: 'top 80%, bottom 20%'`)}"></div>
    <div id="prop" data-vd-motion="${scrub(`scroll: '0.4 60%, 0.8 20%'`)}"></div>
    <div id="ends" data-vd-motion="${scrub(`scroll: 'start bottom, start center'`)}"></div>
    <div id="zero" data-vd-motion="${scrub(`scroll: 'end center, end top'`)}"></div>
    <div id="geo" data-vd-motion="${scrub(`scroll: 'start bottom, end bottom'`)}"></div>
    <div id="anch" data-vd-motion="${scrub(`anchor: '#dflt'`)}"></div>
    <div id="held" data-vd-motion="${scrub(`hold: 0.3`)}"></div>`);
  assert.deepEqual(
    ['dflt', 'sym', 'prop', 'ends', 'zero', 'geo', 'anch', 'held'].map((id) => s.rest(id)),
    ['0.5', '0.5', '0.25', '', '0', '', '', '0.3'],
    'default ½; symmetric ½; proportional a/c = 0.25; ended before centered 1 (unwritten); not begun 0; geometry-dependent and anchored unwritten; a hold');
});

test('the server\'s transitions: hold start marked, a progress between refused by name, the reduce tail carries the rest', async () => {
  const s = await served(`
    <div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 'start' }"></div>
    <div id="b" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 0.4 }"></div>`);
  assert.equal(s.doc.getElementById('a').hasAttribute('data-vm-hold-start'), true, 'held at its start: marked');
  assert.equal(s.doc.getElementById('b').hasAttribute('data-vm-hold-start'), false, 'a progress between: not held');
  assert.equal(s.report.problems.filter((p) => p.code === 'motion-hold-transition-number').length, 1, 'named once');
  assert.match(s.css, /\[data-vm-hold-start\]\s*\{[^}]*opacity(?:: 0|\(0\))/, 'a held transition rests at its base under reduce');
  assert.match(s.css, /animation-delay: calc\(var\(--vm-rest, 1\) \* -1s\)/, 'the seek tail pauses at the rest');
  assert.match(s.css, /animation-iteration-count: 1; animation-direction: normal;/, 'one forward iteration');
});
