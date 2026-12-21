/**
 * **The host picks the driver by the value's `play`, and a late driver starts only its own kind** (the first slice toward the scroll driver,
 * `packages/motion/src/host/host.ts` + `compile.ts`'s `read` / `kindOf`). `play: 'scroll'` asks the seam
 * `'motion-driver-scroll'`, anything else `'motion-driver'`; an element whose driver is not wired waits and is never
 * reinterpreted as the other kind (by design). Without the kinds, an intersection driver wired late would have
 * started a scroll element as a play-once.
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
  const { motionHost } = await load('motion/host', key);
  const { intersection } = await load('motion/intersection', key);
  const doc = dom.window.document;
  return { kernel, motionHost, intersection, doc, el: (id) => doc.getElementById(id) };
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
  const seen = warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), true, 'CONTROL: the play value runs on the play driver');
  assert.equal(p.el('s').hasAttribute('data-vm-motion'), false, 'the scroll value is never played once');
  const named = seen.filter((w) => w.includes('motion-no-driver'));
  assert.equal(named.length, isProduction ? 0 : 1, `development names it once: ${seen}`);
  if (!isProduction) assert.match(named[0], /scroll/, named[0]);
});

test('a play driver wired late starts the play waiters and never a scroll waiter', async () => {
  const p = await page(`<div id="a" data-vd-motion="${PLAY}"></div><div id="s" data-vd-motion="${SCROLL}"></div>`);
  warnings(() => p.kernel.wireDirectives(p.motionHost));
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), false, 'CONTROL: with no driver, the play value waits');
  const late = warnings(() => p.kernel.wireDirectives(p.intersection));
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), true, 'the late play driver starts its own kind');
  assert.equal(p.el('s').hasAttribute('data-vm-motion'), false, 'and leaves the scroll waiter waiting');
  /** Until scroll compiles (the next slice), a refusal is the only trace of a play driver trying a scroll value. */
  if (!isProduction) assert.deepEqual(late.filter((w) => w.includes('motion-no-play')), [], `the play driver never tried the scroll value: ${late}`);
});

test('a scroll driver wired late is handed only the scroll waiters', async () => {
  const p = await page(`<div id="a" data-vd-motion="${PLAY}"></div><div id="s" data-vd-motion="${SCROLL}"></div>`);
  warnings(() => p.kernel.wireDirectives(p.motionHost));
  const started = [];
  warnings(() => p.kernel.wireDirectives(scrollDriver(started)));
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), false, 'the play waiter is not handed to the scroll driver');
  warnings(() => p.kernel.wireDirectives(p.intersection));
  assert.equal(p.el('a').hasAttribute('data-vm-motion'), true, 'CONTROL: the play waiter was still waiting for its own kind');
  assert.deepEqual(started.filter((id) => id === 'a'), [], 'the scroll driver never started the play element');
});

/**
 * **A scroll key on a play element is refused BY NAME** (driver-owned keys): the nine names the scroll drivers carry
 * are a string table in the host, so `pin` on an element the play driver runs says it belongs to scroll, never "no such
 * key" and never read as something else. Development only; production ignores unknown keys, as before.
 */
const SCROLL_KEYS = ['scroll', 'anchor', 'pin', 'inertia', 'inertia-ease', 'transform-inertia', 'filter-inertia', 'progress', 'pointer'];
const codes = (seen) => seen.map((w) => w.match(/\((motion-[a-z-]+)\)/)?.[1]).filter(Boolean);

test('the scroll table is exactly the nine names, in the source (a silent edit reads red)', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../packages/motion/src/host/compile.ts', import.meta.url), 'utf8');
  const literal = source.match(/const SCROLL_KEYS[^=]*=[^[]*\[([^\]]*)\]/);
  assert.ok(literal, 'CONTROL: the table was found in compile.ts');
  assert.deepEqual([...literal[1].matchAll(/'([^']+)'/g)].map((m) => m[1]), SCROLL_KEYS);
});

/**
 * Classic's own readings of three keys beside a played value (2026-12-07, the motion-whole port): `scroll` (other than a
 * single percentage, the play driver's own line) and `anchor` are the classic runtime's trigger grammar, so the element
 * waits for the scroll driver; `inertia` is classic's `motion-play-with-inertia`, and the element still plays.
 */
const CLASSIC_READ = { scroll: 'waits', anchor: 'waits', inertia: 'motion-play-with-inertia' };

test('each scroll key on a play element is named as the scroll driver\'s; the element still plays', async () => {
  let named = 0;
  for (const key of SCROLL_KEYS) {
    if (key in CLASSIC_READ) continue;
    const p = await page(`<div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6, ${key}: 'x' }"></div>`);
    const seen = warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
    assert.equal(p.el('a').hasAttribute('data-vm-motion'), true, `${key}: CONTROL, the play value still runs`);
    assert.deepEqual(codes(seen), isProduction ? [] : ['motion-key-other-driver'], `${key}: ${seen}`);
    if (!isProduction) assert.match(seen[0], new RegExp(`"${key}" belongs to a scrub, run by @verajs/motion/kinetics`), seen[0]);
    named++;
  }
  assert.equal(named, SCROLL_KEYS.length - Object.keys(CLASSIC_READ).length, 'CONTROL: every other scroll key was checked');
});

test('scroll and anchor beside a played value are classic\'s trigger grammar, and inertia is classic\'s own refusal', async () => {
  for (const [key, reading] of Object.entries(CLASSIC_READ)) {
    const p = await page(`<div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6, ${key}: 'top 80%' }"></div>`);
    const seen = warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
    if (reading === 'waits') {
      assert.equal(p.el('a').hasAttribute('data-vm-motion'), false, `${key}: waits for the scroll driver`);
      assert.deepEqual(codes(seen), isProduction ? [] : ['motion-no-driver'], `${key}: ${seen}`);
    } else {
      assert.equal(p.el('a').hasAttribute('data-vm-motion'), true, `${key}: still plays`);
      assert.deepEqual(codes(seen), isProduction ? [] : [reading], `${key}: ${seen}`);
    }
  }
});

test('a key no driver carries is still "no such key", and a key the host carries prints nothing', async () => {
  const p = await page(`<div id="u" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6, pinn: 'x' }"></div>`);
  const unknown = warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
  assert.deepEqual(codes(unknown), isProduction ? [] : ['motion-no-such-key'], `a near name is not the scroll table's: ${unknown}`);
  const q = await page(`<div id="c" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6, 'run-once': 'true', when: '.x' }"></div>`);
  const carried = warnings(() => q.kernel.wireDirectives([q.motionHost, q.intersection]));
  assert.deepEqual(codes(carried), [], `keys the host carries are never swallowed into a refusal: ${carried}`);
  assert.equal(q.el('c').hasAttribute('data-vm-motion'), true, 'CONTROL: it runs');
});

test('a scroll element with a scroll key and no scroll driver waits for scroll, its keys not refused', async () => {
  const p = await page(`<div id="s" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', pin: 'x' }"></div>`);
  const seen = warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
  assert.deepEqual(codes(seen), isProduction ? [] : ['motion-no-driver'], `${seen}`);
  assert.equal(p.el('s').hasAttribute('data-vm-motion'), false, 'it waits');
});

test("without kinetics the small scrub driver plays what CSS can and names the key, holds a pinned scrub, and kinetics wired later takes both", async () => {
  const PIN = `{ keyframes: { opacity: '0, 1' }, play: 'scroll', pin: '120' }`;
  const p = await page(`<div id="s" data-vd-motion="${SCROLL}"></div><div id="i" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', inertia: 0.2 }"></div><div id="n" data-vd-motion="${PIN}"></div>`);
  const { scroll } = await load('motion/scroll', `?kind-${count}`);
  const seen = warnings(() => p.kernel.wireDirectives([p.motionHost, scroll]));
  assert.equal(p.el('s').hasAttribute('data-vm-motion'), true, `CONTROL: the plain scrub is named: ${seen}`);
  const cssName = p.el('i').getAttribute('data-vm-motion');
  assert.match(cssName ?? '', /^vm[0-9a-z]{14}$/, 'the inertia scrub plays on CSS, without its inertia');
  assert.equal(p.el('n').hasAttribute('data-vm-motion'), false, 'the pinned scrub is held: unpinned it would move in the wrong place');
  assert.deepEqual(codes(seen), isProduction ? [] : ['motion-needs-kinetics', 'motion-held-for-kinetics'], `development names each once: ${seen}`);
  if (!isProduction) assert.match(seen[0], /"inertia" is played only by @verajs\/motion\/kinetics/, seen[0]);
  /** Kinetics' runtime reads styles and frames: the globals its own suites give it. */
  const win = p.doc.defaultView;
  for (const k of ['CSSStyleSheet', 'getComputedStyle']) globalThis[k] = win[k];
  win.requestAnimationFrame = globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16);
  win.cancelAnimationFrame = globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  const { kinetics } = await load('motion/kinetics', `?kind-${count}`);
  warnings(() => p.kernel.wireDirectives([kinetics]));
  /** Kinetics names an element on its first paint, a frame after it takes it. */
  await new Promise((r) => setTimeout(r, 60));
  assert.match(p.el('i').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'wired later, kinetics takes the inertia scrub (its own name)');
  assert.match(p.el('n').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'and starts the pinned one');
  assert.equal(p.el('s').getAttribute('data-vm-motion')?.startsWith('vm'), true, 'CONTROL: the plain scrub stays on CSS');
});

test('kinetics with no scroll driver plays nothing, and development names the driver to wire, not the plain no-driver line', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCROLL}"></div>`);
  const win = p.doc.defaultView;
  for (const k of ['CSSStyleSheet', 'getComputedStyle']) globalThis[k] = win[k];
  win.requestAnimationFrame = globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16);
  win.cancelAnimationFrame = globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  const { kinetics } = await load('motion/kinetics', `?kind-${count}`);
  const seen = warnings(() => p.kernel.wireDirectives([p.motionHost, kinetics]));
  assert.equal(p.el('s').hasAttribute('data-vm-motion'), false, 'kinetics alone takes no element: it plays only through a driver');
  assert.deepEqual(codes(seen), isProduction ? [] : ['motion-kinetics-without-driver'], `development names it once: ${seen}`);
  if (!isProduction) assert.match(seen[0], /wireDirectives\(\[motion, kinetics\]\), or \[motionHost, [^\]]*scroll[^\]]*, kinetics\]/, seen[0]);
  /** CONTROL: the scroll driver wired later starts the element that waited. */
  const { scroll } = await load('motion/scroll', `?kind-${count}`);
  warnings(() => p.kernel.wireDirectives([scroll]));
  assert.equal(p.el('s').getAttribute('data-vm-motion')?.startsWith('vm'), true, 'CONTROL: wired later, the scroll driver plays it');
});

test('CONTROL: with no kinetics and no scroll driver, the same element says the plain no-driver line', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCROLL}"></div>`);
  const seen = warnings(() => p.kernel.wireDirectives([p.motionHost]));
  assert.deepEqual(codes(seen), isProduction ? [] : ['motion-no-driver'], `development: ${seen}`);
});
