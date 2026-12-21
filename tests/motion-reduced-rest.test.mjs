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

/**
 * jsdom has no layout: every box is 0 high at 0, and the viewport 768. The default range runs from the element's start
 * at the viewport's bottom (−768) to its end at the top (0), and the centering position is 0 + 0/2 − 768/2 = −384, so
 * the centered rest is (−384 + 768) / 768 = 0.5. A planted miss shows as any other number.
 */
test('resting at load: a scrub is marked, undriven, and carries its centered rest', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, true);
  const seen = await quiet(async () => { p.kernel.wireDirectives([p.motionHost, p.kinetics, toKinetics]); await tick(); });
  assert.deepEqual(seen, [], `nothing refused: ${seen}`);
  const s = p.el('s');
  assert.match(s.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'marked (its rules delivered)');
  assert.equal(s.style.getPropertyValue('--vm-rest'), '0.5', 'the centered rest of the default range');
  assert.equal(s.style.getPropertyValue('--vm-p'), '', 'and nothing drives it');
});

/** Brian, 2026-12-14 ("Yeah resting makes sense - same as desktop right?"): touch-disable yields to reduced motion. */
test('a touch device that disables motion on touch still RESTS when its visitor asks for less motion', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, true, true);
  await quiet(async () => { p.kernel.wireDirectives([p.motionHost, p.kinetics({ disableOnTouch: true }), toKinetics]); await tick(); });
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
  await quiet(async () => { p.kernel.wireDirectives([p.motionHost, p.kinetics, toKinetics]); await tick(); });
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => p.el(id).style.getPropertyValue('--vm-rest')), ['0', '1', '0.3', '0.3'],
    'start 0, end 1, a number and its string spelling alike');
});

test('a hold that is not a rest point is refused by name, and the element keeps its centered rest', async () => {
  const p = await page(`
    <div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: '50%' }"></div>
    <div id="b" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: 1.5 }"></div>
    <div id="c" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: 'middle' }"></div>`, true);
  const seen = await quiet(async () => { p.kernel.wireDirectives([p.motionHost, p.kinetics, toKinetics]); await tick(); });
  assert.equal(seen.filter((line) => line.includes('motion-setting-hold')).length, 3, `each named: ${seen}`);
  assert.deepEqual(['a', 'b', 'c'].map((id) => p.el(id).style.getPropertyValue('--vm-rest')), ['0.5', '0.5', '0.5']);
});

test('a live preference change: running → resting → running, the rules neither lost nor doubled', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, false);
  await quiet(async () => { p.kernel.wireDirectives([p.motionHost, p.kinetics, toKinetics]); await tick(); });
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
  await quiet(async () => { control.kernel.wireDirectives([control.motionHost, control.kinetics, toKinetics]); await tick(); });
  const controlName = control.el('s').getAttribute('data-vm-motion');
  control.el('s').remove();
  await tick();
  assert.equal(classicRules(control.doc).filter((text) => text.includes(controlName)).length, 0, 'CONTROL: loaded running, removal releases every rule');

  const p = await page(`<div id="s" data-vd-motion="${SCRUB}"></div>`, true);
  await quiet(async () => { p.kernel.wireDirectives([p.motionHost, p.kinetics, toKinetics]); await tick(); });
  const s = p.el('s');
  const name = s.getAttribute('data-vm-motion');
  p.pref.flip(false);
  await tick();
  assert.equal(s.getAttribute('data-vm-motion'), name, 'running after load: marked');
  s.remove();
  await tick();
  assert.equal(classicRules(p.doc).filter((text) => text.includes(name)).length, 0, 'loaded resting then run: removal releases every rule');
});

test('the host\'s played transition: hold start is its own name; a progress between is refused by name (development)', async () => {
  const p = await page(`
    <div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 'start' }"></div>
    <div id="z" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 0 }"></div>
    <div id="b" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 0.4 }"></div>
    <div id="e" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 'end' }"></div>
    <div id="c" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5 }"></div>`, true);
  const seen = await quiet(async () => { p.kernel.wireDirectives([p.motionHost, p.intersection]); await tick(); });
  const name = (id) => p.el(id).getAttribute('data-vm-motion');
  assert.ok(name('c'), 'CONTROL: marked');
  assert.notEqual(name('a'), name('c'), 'held at its start: its own name');
  assert.equal(name('z'), name('a'), '0 is start: the same name');
  assert.equal(name('b'), name('c'), 'a progress between keeps its end: the plain name');
  assert.equal(name('e'), name('c'), 'end is the default: the plain name');
  assert.equal(p.doc.querySelectorAll('[data-vm-hold-start]').length, 0, 'no element carries a mark');
  const named = seen.filter((line) => line.includes('motion-hold-transition-number')).length;
  assert.equal(named, isProduction ? 0 : 1, `named once in development: ${seen}`);
});

/** The host's sheet as text (jsdom keeps the rules; this reads what was written, the selectors included). */
const hostText = (doc) => [...doc.querySelectorAll('style[data-vm-sheet="host"]')]
  .flatMap((s) => [...s.sheet.cssRules].map((r) => r.cssText)).join('\n');

/** The declarations of the reduce rule written for `name` (the doubled attribute, any gate in front of it). */
const reduceRule = (text, name) => {
  const reduce = text.slice(text.indexOf('prefers-reduced-motion'));
  const at = reduce.indexOf(`[data-vm-motion="${name}"][data-vm-motion="${name}"]`);
  return at < 0 ? null : reduce.slice(reduce.indexOf('{', at), reduce.indexOf('}', at) + 1);
};

test('the host\'s reduce rules: a held motion rests at its base, an unmatched gate at its start', async () => {
  const p = await page(`
    <div id="g" class="open" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, when: '.open' }"></div>
    <div id="h" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 'start' }"></div>
    <div id="c" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5 }"></div>
    <div id="gh" class="open" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, when: '.open', hold: 'start' }"></div>`, true);
  await quiet(async () => { p.kernel.wireDirectives([p.motionHost, p.intersection]); await tick(); });
  const text = hostText(p.doc);
  const [gate, held, plain, both] = ['g', 'h', 'c', 'gh'].map((id) => p.el(id).getAttribute('data-vm-motion'));
  assert.ok(text.includes('prefers-reduced-motion'), 'CONTROL: a reduce block was written');
  assert.match(reduceRule(text, plain) ?? '', /opacity(?:: 1|\(1\))/, 'CONTROL: a plain motion rests at its played state');
  assert.match(reduceRule(text, held) ?? '', /opacity(?:: 0|\(0\))/, 'a held motion rests at its base');
  /** A MATCHED gate held at its start: its reduce rule (0-3-0 and up) outranks the gate's own (0-2-0); paint is the
   *  browser row's. */
  assert.match(reduceRule(text, both) ?? '', /opacity(?:: 0|\(0\))/, 'a matched, held gate rests at its base');
  const reduce = text.slice(text.indexOf('prefers-reduced-motion'));
  assert.match(reduce, new RegExp(`:where\\(\\.open\\)\\[data-vm-motion="${gate}"\\]`), 'a gated element\'s played state only while it matches');
  assert.equal(text.includes('data-vm-hold-start'), false, 'no rule reads a mark');
});

/** The server: what needs no geometry, written before any layout (`staticRest`), as classic's `renderMotion` emits it. */
const served = async (body) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { url: 'http://localhost/' });
  const key = `?rest-ssr-${++count}`;
  const { renderMotion } = await load('motion/ssr', key);
  const doc = dom.window.document;
  const report = renderMotion(doc);
  const css = [...doc.querySelectorAll('style[data-vm-sheet]')].map((s) => s.textContent).join('\n');
  /** The rest as the server declares it: in the element's own rule (`--vm-rest`), or '' where none is declared. */
  const rest = (id) => {
    const name = doc.getElementById(id).getAttribute('data-vm-motion');
    const at = css.indexOf(`[data-vm-motion="${name}"][data-vm-motion] {`);
    const rule = at < 0 ? '' : css.slice(at, css.indexOf('}', at));
    return /--vm-rest: ([\d.]+);/.exec(rule)?.[1] ?? '';
  };
  return { doc, report, css, rest };
};

const scrub = (extra) => `{ keyframes: { opacity: '0, 1' }${extra ? `, ${extra}` : ''} }`;

test('the server declares a scrub\'s rest in its rule when every geometry agrees on it, and nothing (the tail\'s 1) when none does', async () => {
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
    'default ½; symmetric ½; proportional a/c = 0.25; ended before centered 1 (none); not begun 0; geometry-dependent and anchored none; a hold');
  assert.equal(s.doc.querySelectorAll('[data-vd-motion]').length, 8, 'CONTROL: every element is here');
  assert.equal(s.doc.querySelectorAll('[style]').length, 0, 'no element is written a style: the rest is in the rules');
});

test('the server\'s rest joins the name: a different rest, another name; the same rest, one name', async () => {
  const s = await served(`
    <div id="a" data-vd-motion="${scrub('')}"></div>
    <div id="half" data-vd-motion="${scrub(`hold: 0.5`)}"></div>
    <div id="h" data-vd-motion="${scrub(`hold: 0.3`)}"></div>
    <div id="h1" data-vd-motion="${scrub(`hold: 1`)}"></div>`);
  const name = (id) => s.doc.getElementById(id).getAttribute('data-vm-motion');
  assert.ok(name('a') && name('h'), 'CONTROL: marked');
  assert.equal(name('half'), name('a'), 'the same rest (½, held there or by the default range): one name');
  assert.notEqual(name('h'), name('a'), 'another rest (0.3): another name');
  assert.notEqual(name('h1'), name('a'), 'a rest of 1 declares nothing: the name of a rule without a rest');
});

/** Names main derived before the rest joined the rules (a rest of 1 declares nothing): equal names, equal text. The
 *  play's name moved once since, on purpose: its rules delay by the stagger offset in and the mirrored offset back
 *  (a played stagger is a time offset, mirrored on the way out), so its text, and so its name, changed. */
test('a scrub resting at 1, and a play, keep main\'s exact names', async () => {
  const s = await served(`
    <div id="e0" data-vd-motion="${scrub(`scroll: 'start bottom, start center'`)}"></div>
    <div id="e1" data-vd-motion="${scrub(`scroll: 'start bottom, end bottom'`)}"></div>
    <div id="p" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5 }"></div>`);
  assert.deepEqual(['e0', 'e1', 'p'].map((id) => s.doc.getElementById(id).getAttribute('data-vm-motion')),
    ['1lfnjb20noser3', '09huy2c078wi1u', '0aa2pel1xtoo4y']);
});

test('the server\'s transitions: hold start its own name, a progress between refused by name, the reduce tail carries the rest', async () => {
  const s = await served(`
    <div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 'start' }"></div>
    <div id="b" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5, hold: 0.4 }"></div>
    <div id="c" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5 }"></div>`);
  const name = (id) => s.doc.getElementById(id).getAttribute('data-vm-motion');
  assert.notEqual(name('a'), name('c'), 'held at its start: its own name');
  assert.equal(name('b'), name('c'), 'a progress between keeps its end: the plain name');
  assert.equal(s.doc.querySelectorAll('[data-vm-hold-start]').length, 0, 'no element carries a mark');
  assert.equal(s.report.problems.filter((p) => p.code === 'motion-hold-transition-number').length, 1, 'named once');
  const reduceOf = (n) => new RegExp(`prefers-reduced-motion[^{]*\\{[^{]*\\[data-vm-motion="${n}"\\]\\[data-vm-motion\\][^{]*\\{([^}]*)\\}`).exec(s.css)?.[1] ?? '';
  assert.match(reduceOf(name('a')), /opacity(?:: 0|\(0\))/, 'a held transition rests at its base under reduce');
  assert.match(reduceOf(name('c')), /opacity(?:: 1|\(1\))/, 'CONTROL: a plain one at its end');
  assert.match(s.css, /animation-delay: calc\(var\(--vm-rest, 1\) \* -1s\)/, 'the seek tail pauses at the rest');
  assert.match(s.css, /animation-iteration-count: 1; animation-direction: normal;/, 'one forward iteration');
});
