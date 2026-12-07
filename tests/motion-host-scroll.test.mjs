/**
 * **The scroll driver (`@verajs/motion/scroll`): what it writes, what it refuses, and the cascade tier it runs where the
 * native one cannot.** jsdom has no `view()` and no layout, so every element here takes the cascade tier; the native
 * tier's opt-in is a browser row (`tests/browser/motion-host-scroll.test.js`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

let count = 0;
const page = async (body) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent']) globalThis[k] = dom.window[k];
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} };
  const key = `?scroll-${++count}`;
  const kernel = await load('directives/core', key);
  const { motion } = await load('motion/host', key);
  const { transition } = await load('motion/transition', key);
  const { scroll } = await load('motion/scroll', key);
  const doc = dom.window.document;
  return { dom, kernel, motion, transition, scroll, doc, el: (id) => doc.getElementById(id) };
};

const warnings = async (fn) => {
  const seen = [];
  const warn = console.warn;
  console.warn = (...args) => seen.push(args.map(String).join(' '));
  try {
    await fn();
  } finally {
    console.warn = warn;
  }
  return seen;
};

/** Every rule's text in the motion sheet, nested blocks flattened, in order. */
const texts = (doc) => {
  const out = [];
  const walk = (rules) => {
    for (const rule of rules) {
      out.push(rule.cssText);
      if (rule.cssRules && !rule.name) walk(rule.cssRules);
    }
  };
  walk(doc.querySelector('style[data-vm-sheet]').sheet.cssRules);
  return out;
};

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const SCROLL = `{ keyframes: { opacity: '0, 1', 'translate-y': '40, 0' }, play: 'scroll' }`;

test('a scroll element is marked, with one @keyframes per CSS property, the paused seek, and the native block', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCROLL}"></div>`);
  await warnings(() => p.kernel.wireDirectives([p.motion, p.scroll]));
  const name = p.el('s').getAttribute('data-vm-motion');
  assert.match(name ?? '', /^vm/, 'CONTROL: the element is marked');
  const all = texts(p.doc).join('\n');
  assert.match(all, new RegExp(`@keyframes ${name}-0`), 'the first property has its keyframes');
  assert.match(all, new RegExp(`@keyframes ${name}-1`), 'and the second its own');
  assert.match(all, /animation-play-state: paused, paused/, 'the seek holds each animation paused');
  assert.match(all, /animation-delay: calc\(var\(--vm-p\) \* -1s\)/, 'and seeks it by the progress variable');
  assert.match(all, /@supports \(animation-timeline: view\(\)\)/, 'the native tier sits inside @supports');
  assert.match(all, new RegExp(`\\[data-vm-motion="${name}"\\]\\[data-vm-native\\]`), 'and applies only to an opted-in element');
  assert.match(all, /animation-range: cover 0% cover 100%, cover 0% cover 100%/, 'over the cover range, per animation');
});

test('the neutralizers outrank the native rule by specificity: three attributes, animation none', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCROLL}"></div>`);
  await warnings(() => p.kernel.wireDirectives([p.motion, p.scroll]));
  const name = p.el('s').getAttribute('data-vm-motion');
  const self = `[data-vm-motion="${name}"]`;
  const all = texts(p.doc);
  /** Style rules only: a media block's text repeats the rule it holds. */
  const tripled = all.filter((t) => t[0] !== '@' && t.includes(self + self + self) && /animation: none/.test(t));
  assert.equal(tripled.length, 2, `the no-script and reduced-motion rules, each tripled: ${all.join('\n')}`);
});

test('a scrub runs linear unless it names an ease; a played element keeps the ease-out default (control)', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCROLL}"></div>`
    + `<div id="e" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', ease: 'ease-in' }"></div>`
    + `<div id="t" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.5 }"></div>`);
  await warnings(() => p.kernel.wireDirectives([p.motion, p.scroll, p.transition]));
  const all = texts(p.doc).join('\n');
  const rule = (id) => all.split('\n').find((t) => t.startsWith(`[data-vm-motion="${p.el(id).getAttribute('data-vm-motion')}"] {`)) ?? '';
  assert.match(rule('s'), /animation-timing-function: linear, linear/, rule('s'));
  assert.match(rule('e'), /animation-timing-function: ease-in/, rule('e'));
  assert.match(all, /transition-timing-function: cubic-bezier\(0\.33, 1, 0\.68, 1\)/, 'CONTROL: the played element keeps its default');
});

test('a scroll element needs no play setting on the page', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCROLL}"></div>`);
  const seen = await warnings(() => p.kernel.wireDirectives([p.motion, p.scroll]));
  assert.equal(p.el('s').hasAttribute('data-vm-motion'), true, 'marked with no page-wide play');
  assert.deepEqual(seen.filter((w) => w.includes('motion-no-play')), [], `${seen}`);
});

for (const [key, value] of [['scroll', "'100%, 0%'"], ['anchor', "'#a'"], ['pin', 'true'], ['inertia', '0.2'],
  ['inertia-ease', "'linear'"], ['transform-inertia', '0.2'], ['filter-inertia', '0.2'], ['progress', "'--p'"],
  ['stagger', '10'], ['when', "'.open'"], ['run-once', 'true']]) {
  test(`"${key}" on a scroll element is refused by name and the element is held, unmarked`, async () => {
    const p = await page(`<div id="c" data-vd-motion="${SCROLL}"></div>`
      + `<div id="s" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 'scroll', ${key}: ${value} }"></div>`);
    const seen = await warnings(() => p.kernel.wireDirectives([p.motion, p.scroll]));
    assert.equal(p.el('c').hasAttribute('data-vm-motion'), true, 'CONTROL: a plain scroll element on the same page runs');
    assert.equal(p.el('s').hasAttribute('data-vm-motion'), false, `${key} holds the element`);
    const named = seen.filter((w) => w.includes('motion-scroll-not-yet'));
    assert.equal(named.length, isProduction ? 0 : 1, `development names it once, production is silent: ${seen}`);
    if (!isProduction) assert.match(named[0], new RegExp(`"${key}"`), named[0]);
  });
}

test('the cascade tier: each element gets its range, the page its scroll position, and both go at teardown', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCROLL}"></div><div id="t" data-vd-motion="${SCROLL}"></div>`);
  await warnings(() => p.kernel.wireDirectives([p.motion, p.scroll]));
  await tick();
  const root = p.doc.documentElement;
  for (const id of ['s', 't']) {
    const style = p.el(id).style;
    assert.notEqual(style.getPropertyValue('--vm-r0'), '', `${id} has its range start`);
    assert.notEqual(style.getPropertyValue('--vm-rs'), '', `${id} has its range size`);
    assert.equal(p.el(id).hasAttribute('data-vm-native'), false, `${id} is not opted into view(), which jsdom lacks`);
  }
  assert.equal(root.style.getPropertyValue('--vm-s'), '0', 'the scroll position is written at the start');
  Object.defineProperty(p.dom.window, 'scrollY', { value: 120, configurable: true });
  p.dom.window.dispatchEvent(new p.dom.window.Event('scroll'));
  assert.equal(root.style.getPropertyValue('--vm-s'), '120', 'and again on scroll');
  p.el('s').remove();
  p.el('t').remove();
  await tick();
  Object.defineProperty(p.dom.window, 'scrollY', { value: 300, configurable: true });
  p.dom.window.dispatchEvent(new p.dom.window.Event('scroll'));
  assert.equal(root.style.getPropertyValue('--vm-s'), '120', 'with no element left, the driver stops listening');
});

test('the host\'s scroll-key table equals the scroll driver\'s own keys, both ways (read from source)', () => {
  const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
  const list = (text, pattern) => {
    const m = pattern.exec(text);
    assert.ok(m, `CONTROL: the table is found by ${pattern}`);
    return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort();
  };
  const host = list(read('../packages/motion/src/host/compile.ts'), /SCROLL_KEYS[^=]*= \/\*@__PURE__\*\/ new Set\(\[([^\]]+)\]/);
  const driver = list(read('../packages/motion/src/host/scroll.ts'), /const KEYS = \[([^\]]+)\]/);
  assert.equal(host.length, 8, `CONTROL: the host's table holds its eight names: ${host}`);
  assert.deepEqual(driver, host);
});
