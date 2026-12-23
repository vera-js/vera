/**
 * **`@verajs/motion/keyframes`: multi-step plays and `loop` for the lean host.** jsdom runs no animation, so what is
 * asserted here is what the module decides: which elements it takes, the rules and names it writes, what it refuses, that
 * it shares the seam with kinetics in either wiring order, and that a server writes the client's own rules. How it
 * plays, turns round and pauses is `tests/browser/motion-keyframes.test.js`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

let count = 0;
const page = async (html) => {
  /** Visual, so it has the frames kinetics' development check waits for. */
  const dom = new JSDOM(`<!doctype html><head></head><body>${html}</body>`, { url: 'http://localhost/', pretendToBeVisual: true });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent']) globalThis[k] = dom.window[k];
  globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
  /** A platform stand-in: each observer, with what it watches. */
  const observers = [];
  globalThis.IntersectionObserver = class {
    constructor(callback, options) {
      Object.assign(this, { callback, options, watched: new Set() });
      observers.push(this);
    }
    observe(el) { this.watched.add(el); }
    unobserve(el) { this.watched.delete(el); }
  };
  const key = `?keyframes-${++count}`;
  const doc = dom.window.document;
  return {
    dom, doc, observers, key,
    kernel: await load('directives/core', key),
    ...(await load('motion/host', key)), ...(await load('motion/intersection', key)), ...(await load('motion/stagger', key)),
    ...(await load('motion/keyframes', key)),
    css: () => [...(doc.querySelector('style[data-vm-sheet="host"]')?.sheet.cssRules ?? [])].map((rule) => rule.cssText),
  };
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

const div = (value, id = 'a') => `<div id="${id}" data-vd-motion="${value}"></div>`;
const HOP = `{ play: 0.6, keyframes: { translate-y: '0, -20, 0' } }`;
const FADE = `{ play: 0.6, keyframes: { opacity: '0, 1' } }`;

/** One page with the module wired, and its host sheet's text without spaces' accidents. */
const played = async (value, options = {}) => {
  const p = await page(div(value));
  const said = await warnings(() => p.kernel.wireDirectives([p.motionHost(options), p.intersection, p.stagger, p.keyframes]));
  const text = p.css().join('\n').replace(/\s+/g, ' ');
  const element = p.doc.getElementById('a');
  return { ...p, said, text, element, name: element.getAttribute('data-vm-motion') };
};
/** The stops of the one `@keyframes` block, as [position, declarations]. */
const framesOf = (text, name) => {
  const block = new RegExp(`@keyframes ${name} \\{((?: ?[\\d.]+% ?\\{[^}]*\\})+)`).exec(text);
  return block ? [...block[1].matchAll(/([\d.]+%) ?\{([^}]*)\}/g)].map(([, at, body]) => [at, body.trim()]) : null;
};

test('a list that ends where it began is written with every stop, and a plain play stays the play driver\'s', async () => {
  const hop = await played(HOP);
  assert.deepEqual(framesOf(hop.text, hop.name), [
    ['0%', 'transform: translateY(0px);'], ['50%', 'transform: translateY(-20px);'], ['100%', 'transform: translateY(0px);'],
  ]);
  assert.match(hop.text, /animation-duration: 0\.6s/);
  assert.match(hop.text, /animation-timing-function: linear/, 'three stops run straight between them unless an ease is written');
  assert.deepEqual(hop.said, []);
  const fade = await played(FADE);
  assert.ok(fade.name, 'CONTROL: the plain play is marked');
  assert.doesNotMatch(fade.text, /@keyframes|animation-name/, 'and it is a transition');
  assert.match(fade.text, /transition-property/);
});

test('an authored ease runs over each segment; two keys of one property with different stops run straight, and say so', async () => {
  const eased = await played(`{ play: 0.6, ease: 'ease-in', keyframes: { translate-y: '0, -20, 0' } }`);
  assert.match(eased.text, /animation-timing-function: ease-in/);
  const apart = await played(`{ play: 1, ease: 'ease-in', keyframes: { translate-y: '0, -20, 0', scale: '1, 2' } }`);
  assert.deepEqual(framesOf(apart.text, apart.name)[1], ['50%', 'transform: translateY(-20px) scale(1.5);'], 'the key with no stop there is worked out');
  assert.match(apart.text, /animation-timing-function: linear/);
  assert.equal(apart.said.filter((w) => w.includes('motion-ease-misaligned')).length, isProduction ? 0 : 1, String(apart.said));
});

test('a key keeps its own stops: a property is written only where it has one', async () => {
  const { text, name } = await played(`{ play: 1, keyframes: { opacity: '0, 1', color: 'red, lime, blue' } }`);
  assert.deepEqual(framesOf(text, name).map(([at, body]) => [at, body.includes('color'), body.includes('filter')]),
    [['0%', true, true], ['50%', true, false], ['100%', true, true]]);
});

test('loop: count, alternate and gap reach the rules, the gap as a hold at the end of the iteration', async () => {
  const { text, name, said } = await played(`{ play: 1, loop: 'infinite alternate gap 1', keyframes: { opacity: '0, 1' } }`);
  assert.match(text, /animation-iteration-count: infinite/);
  assert.match(text, /animation-direction: alternate/);
  assert.match(text, /animation-duration: 2s/, 'the play and the gap');
  /** Half the gap at each end: a pass that runs backwards begins with the end of the one before it. */
  const held = framesOf(text, name);
  assert.deepEqual(held.map(([at]) => at), ['0%', '25%', '75%', '100%']);
  assert.deepEqual([held[0][1], held[2][1]], [held[1][1], held[3][1]], 'the first value and the last are held');
  assert.match(text, /animation-delay: -0\.5s/, 'the first pass begins at once');
  const plain = await played(`{ play: 1, loop: 'infinite gap 1', keyframes: { opacity: '0, 1' } }`);
  assert.deepEqual(framesOf(plain.text, plain.name).map(([at]) => at), ['0%', '50%', '100%'], 'without alternate the gap is after the play');
  assert.doesNotMatch(plain.text, /animation-delay/);
  assert.deepEqual(said, []);
  const three = await played(`{ play: 1, loop: 3, keyframes: { opacity: '0, 1' } }`);
  assert.match(three.text, /animation-iteration-count: 3/);
  assert.doesNotMatch(three.text, /animation-direction/);
});

test('a loop that cannot be read, or sits beside run-once, plays once and is named', async () => {
  for (const [value, code] of [['0', 'motion-loop-value'], ['-1', 'motion-loop-value'], ['1.5', 'motion-loop-value'], ["'gap 0.5'", 'motion-loop-value'],
    ["'alternate 3'", 'motion-loop-value'], ["'2 gap -1'", 'motion-loop-value'], ["'infinite', run-once: true", 'motion-loop-with']]) {
    const { text, said, name } = await played(`{ play: 1, loop: ${value}, keyframes: { opacity: '0, 1' } }`);
    assert.ok(name && text.includes('animation-name'), `${value}: it still plays`);
    assert.doesNotMatch(text, /animation-iteration-count/, value);
    assert.equal(said.filter((w) => w.includes(code)).length, isProduction ? 0 : 1, `${value}: ${said}`);
  }
});

test('a loop beside `play: 0` is left out and named, whichever the count, and the page default counts too', async () => {
  for (const [value, options] of [["play: 0, loop: 2", {}], ["play: 0, loop: 'infinite'", {}], ["play: 0, loop: 'infinite gap 0.5'", {}], ["loop: 'infinite'", { play: 0 }]]) {
    const { text, said, name } = await played(`{ ${value}, keyframes: { opacity: '0, 1' } }`, options);
    assert.ok(name && text.includes('animation-duration: 0s'), `${value}: its one play takes no time: ${text}`);
    assert.doesNotMatch(text, /animation-iteration-count/, value);
    assert.equal(said.filter((w) => w.includes('motion-loop-with') && w.includes('play: 0')).length, isProduction ? 0 : 1, `${value}: ${said}`);
  }
  const { said, text } = await played(`{ play: 0, keyframes: { translate-y: '0, -20, 0' } }`);
  assert.match(text, /animation-duration: 0s/, 'CONTROL: a list with no loop takes no time either');
  assert.deepEqual(said, [], 'and is no mistake');
});

test('a server leaves the loop out beside `play: 0` as the client does', async () => {
  const p = await page(div(`{ play: 0, loop: 'infinite gap 0.5', keyframes: { opacity: '0, 1' } }`));
  const { renderHostMotion } = await load('motion/host-ssr', p.key);
  const report = renderHostMotion(p.doc, { wire: [p.motionHost, p.intersection, p.keyframes] });
  assert.equal(report.rendered, 1, 'CONTROL: it is served');
  assert.doesNotMatch(p.doc.querySelector('style[data-vm-sheet="host"]').textContent, /animation-iteration-count/);
  assert.deepEqual(report.problems, isProduction ? [] : [{ code: 'motion-loop-with', args: ['play: 0'] }]);
});

test('without the module, a loop and a list with steps are named once each and the element plays what it can', { skip: isProduction }, async () => {
  const p = await page(div(`{ play: 1, loop: 'infinite', keyframes: { opacity: '0, 1' } }`) + div(HOP, 'b'));
  const said = await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
  assert.equal(said.filter((w) => w.includes('motion-pack-unwired') && w.includes('keyframes')).length, 1, String(said));
  assert.equal(said.filter((w) => w.includes('motion-needs-keyframes')).length, 1, String(said));
  assert.ok(p.doc.getElementById('a').hasAttribute('data-vm-motion'));
});

test('reduced motion outranks every rule of every motion, wherever its block sits in the sheet', async () => {
  const p = await page(div(HOP) + div(`{ play: 2, when: '.open', keyframes: { translate-y: '0, -9, 0' } }`, 'b'));
  p.kernel.wireDirectives([p.motionHost, p.intersection, p.keyframes]);
  const name = p.doc.getElementById('b').getAttribute('data-vm-motion');
  const reduced = p.css().filter((text) => text.includes('prefers-reduced-motion')).join('\n');
  assert.ok(reduced.includes(`${`[data-vm-motion="${name}"]`.repeat(3)}`), reduced);
  assert.match(reduced, /animation-name: none/);
});

test('kinetics and keyframes share the seam in either order: each plays its own', async () => {
  for (const first of ['keyframes', 'kinetics']) {
    const p = await page(div(HOP) + div(`{ play: 1, keyframes: { shadow: '0 0 0 #000, 0 8px 16px #000' } }`, 'b') + div(FADE, 'c'));
    const { kinetics } = await load('motion/kinetics', p.key);
    const { paint } = await load('motion/paint', p.key);
    const pair = first === 'keyframes' ? [p.keyframes, kinetics] : [kinetics, p.keyframes];
    const said = await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection, paint, ...pair]));
    const name = (id) => p.doc.getElementById(id).getAttribute('data-vm-motion');
    assert.deepEqual(said.filter((w) => w.includes('seam-taken')), [], `${first} first`);
    assert.ok(framesOf(p.css().join('\n').replace(/\s+/g, ' '), name('a')), `${first} first: the list is this module's, in the host's sheet`);
    assert.ok(!p.css().join('').includes(`"${name('b')}"`), `${first} first: the shadow is kinetics', not in the host's sheet`);
    assert.ok(p.css().join('').includes(`"${name('c')}"`), `${first} first: CONTROL, the plain play is the play driver's`);
  }
});

test('a loop watches its own box and its parent\'s, past a parent with no box, and a fixed one watches nothing', async () => {
  const LOOP = `{ play: 1, loop: 'infinite', keyframes: { opacity: '0, 1' } }`;
  const p = await page(`<section id="s"><div id="none" style="display: contents">${div(LOOP)}</div></section><main id="m"><p id="f" style="position: fixed" data-vd-motion="${LOOP}"></p></main>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection, p.keyframes]);
  /** The observer with no line of its own is the loops'; the play driver's has a margin. */
  const watched = p.observers.filter((o) => !o.options).flatMap((o) => [...o.watched]).map((el) => el.id);
  assert.deepEqual(watched.sort(), ['a', 's']);
  assert.ok(p.doc.getElementById('f').hasAttribute('data-vm-motion'), 'CONTROL: the fixed loop runs');
});

test('a loop watches its parent, and everything it set is gone when the element leaves', async () => {
  const p = await page(`<section id="s">${div(`{ play: 1, loop: 'infinite', keyframes: { opacity: '0, 1' } }`)}</section>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection, p.keyframes]);
  const parent = p.doc.getElementById('s');
  const watching = () => p.observers.filter((o) => o.watched.has(parent)).length;
  assert.equal(watching(), 1);
  const element = p.doc.getElementById('a');
  element.remove();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(watching(), 0);
  assert.equal(element.hasAttribute('data-vm-motion'), false);
});

test('a server writes the client\'s rules under the client\'s name', async () => {
  const LOOP = `{ play: 1, loop: 'infinite gap 0.5', keyframes: { rotate: '0, 360' } }`;
  const client = await page(div(HOP) + div(LOOP, 'b'));
  client.kernel.wireDirectives([client.motionHost, client.intersection, client.keyframes]);
  const served = await page(div(HOP) + div(LOOP, 'b'));
  const { renderHostMotion } = await load('motion/host-ssr', served.key);
  const report = renderHostMotion(served.doc, { wire: [served.motionHost, served.intersection, served.keyframes] });
  assert.deepEqual([report.rendered, report.skipped, report.problems], [2, 0, []]);
  const flat = (text) => text.replace(/\s+/g, '');
  for (const id of ['a', 'b']) {
    const name = client.doc.getElementById(id).getAttribute('data-vm-motion');
    assert.equal(served.doc.getElementById(id).getAttribute('data-vm-motion'), name);
    assert.ok(flat(served.doc.querySelector('style[data-vm-sheet="host"]').textContent).includes(`@keyframes${name}{0%{`), `${id}: its keyframes are served`);
  }
});
