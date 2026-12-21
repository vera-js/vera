/**
 * **`motion`, the whole motion bundle in one wire** (`@verajs/motion`, the package root): the host, the play-once, scroll
 * and pointer drivers and the presets. Wired bare it is the five listed by hand; called with the host's options it is
 * `motionHost(options)` and the other four. `motionLite` (`./starter-lite`) is the host, the play-once driver and the
 * presets, the same way. A part wired beside a bundle is refused by the kernel's one-holder rule, naming the seam. The
 * starter is the kernel and this root, export for export. The root's file, `vera-motion.min.js`, reuses the name the
 * retired `./core` bundle had: it exports `motion` and none of `./core`'s names, so a stale `./core` file fails here.
 *
 * What is compared is each side's own record: the seams and directives a connector contributes (recorded on a fake
 * kernel, the way a server pass holds them), and the names and rules a real kernel's page ends with. CONTROL rows show
 * each comparison can tell two wirings apart.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

let count = 0;
/** Fresh bundles per page (a query per URL): the host's settings and each driver's observer are module state. */
const bundles = async (dom) => {
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent', 'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame?.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame?.bind(dom.window);
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const key = `?motion-bundles-${++count}`;
  return { kernel: await load('directives/core', key), motionHost: (await load('motion/host', key)).motionHost,
    motionLite: (await load('motion/starter-lite', key)).motionLite, ...(await load('motion', key)) };
};

/** A kernel's seams that hold what each connector contributes, in order, and every directive it registers. */
const recorder = () => {
  const held = [];
  const directives = [];
  const seams = {
    _$seams$: true,
    directive: (d) => directives.push(d),
    contribute: (name, value) => held.push([name, value]),
    seam: (name) => held.find(([n]) => n === name)?.[1],
  };
  return { seams, held, directives };
};

test('motion wired bare contributes exactly the seams the five parts listed by hand do, in order and shape', async () => {
  const b = await bundles(new JSDOM('<!doctype html>', { url: 'http://localhost/' }));
  const one = recorder();
  b.motion(one.seams);
  const five = recorder();
  for (const part of [b.motionHost, b.intersection, b.scroll, b.pointer, b.presets]) part(five.seams);
  assert.ok(one.held.length >= 6, `CONTROL: motion contributed the seams (${one.held.map(([n]) => n)})`);
  assert.deepEqual(one.held.map(([n]) => n), five.held.map(([n]) => n), 'the same seams, in the same order');
  /** Each seam the same value, or, where a part builds its seam per connect (the host's, a pack's), one of the same shape:
   *  the page-level row below compares what the two wirings make, name for name and rule for rule. */
  const shape = (v) => (typeof v === 'object' && v !== null ? `object{${Object.keys(v).join()}}` : typeof v);
  one.held.forEach(([name, value], i) => assert.ok(value === five.held[i][1] || shape(value) === shape(five.held[i][1]), `${name}: the same value or shape`));
  assert.ok(one.held.filter(([, v], i) => v === five.held[i][1]).length >= 3, 'CONTROL: the drivers\' seams are the very same objects');
  assert.equal(one.directives.length, five.directives.length, 'the same directives registered');
  one.directives.forEach((d, i) => assert.equal(d.name, five.directives[i].name, 'the same directive, by name'));
  assert.ok(one.directives.length >= 1, 'CONTROL: the host registered its directive');
  const four = recorder();
  for (const part of [b.motionHost, b.intersection, b.scroll, b.pointer]) part(four.seams);
  assert.notDeepEqual(four.held.map(([n]) => n), one.held.map(([n]) => n), 'CONTROL: four parts are told apart from five');
});

test('motionLite wired bare contributes exactly the seams the host, the play-once driver and the presets do, in order', async () => {
  const b = await bundles(new JSDOM('<!doctype html>', { url: 'http://localhost/' }));
  const lite = recorder();
  b.motionLite(lite.seams);
  const three = recorder();
  for (const part of [b.motionHost, b.intersection, b.presets]) part(three.seams);
  assert.ok(lite.held.length >= 3, `CONTROL: motionLite contributed the seams (${lite.held.map(([n]) => n)})`);
  assert.deepEqual(lite.held.map(([n]) => n), three.held.map(([n]) => n), 'the same seams, in the same order');
  assert.equal(lite.directives.length, three.directives.length, 'the same directives registered');
  const whole = recorder();
  b.motion(whole.seams);
  assert.notDeepEqual(whole.held.map(([n]) => n), lite.held.map(([n]) => n), 'CONTROL: the whole bundle is told apart from the lite one');
});

const FADE = `{ keyframes: { opacity: '0% 0, 100% 1' } }`;
const SCRUB = `{ play: 'scroll', keyframes: { opacity: '0, 1' } }`;
const PRESET = 'fade-up';
const PAGE = `<div id="fade" data-vd-motion="${FADE}"></div><div id="scrub" data-vd-motion="${SCRUB}"></div>`
  + `<div id="preset" data-vd-motion="${PRESET}"></div>`;

/** One page wired by a real kernel; what it ends with: each element's name, the host's sheet, and every warning. */
const wired = async (wireOf) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${PAGE}</body>`, { url: 'http://localhost/', pretendToBeVisual: true });
  const b = await bundles(dom);
  const said = [];
  const warn = console.warn;
  const error = console.error;
  console.warn = (...a) => said.push(a.join(' '));
  console.error = (...a) => said.push(a.join(' '));
  try {
    b.kernel.wireDirectives(wireOf(b));
    for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 20));
  } finally {
    console.warn = warn;
    console.error = error;
  }
  const doc = dom.window.document;
  const names = Object.fromEntries(['fade', 'scrub', 'preset'].map((id) => [id, doc.getElementById(id).getAttribute('data-vm-motion')]));
  /** The host inserts its rules through the CSSOM (`deliver.ts`), so they are read from the sheet, not the text. */
  const sheet = [...doc.querySelectorAll('style[data-vm-sheet="host"]')].flatMap((s) => [...s.sheet.cssRules].map((r) => r.cssText)).join('\n');
  return { names, sheet, said };
};

test('motion({ play: 0.6 }) is motionHost({ play: 0.6 }) and the other four: one page, name for name and rule for rule', async () => {
  const one = await wired((b) => [b.motion({ play: 0.6 })]);
  const five = await wired((b) => [b.motionHost({ play: 0.6 }), b.intersection, b.scroll, b.pointer, b.presets]);
  for (const id of ['fade', 'scrub', 'preset']) assert.match(one.names[id] ?? '', /^vm[0-9a-z]{14}$/, `CONTROL: ${id} was named`);
  assert.deepEqual(one.names, five.names, 'the same names');
  assert.equal(one.sheet, five.sheet, 'the same rules, byte for byte');
  assert.match(one.sheet, /transition-duration: 0\.6s/, 'the page default play reached the host');
  assert.deepEqual(one.said, [], 'nothing said');
  const bare = await wired((b) => [b.motion]);
  assert.equal(bare.names.fade, null, 'CONTROL: wired bare there is no page default, so a value with no play is refused');
  assert.equal(bare.names.scrub, one.names.scrub, 'and the scrub, which names its own play, is the same');
});

test('a part wired beside motion is refused by the kernel\'s one-holder rule, and the page is the page motion alone gives', async () => {
  const alone = await wired((b) => [b.motion({ play: 0.6 })]);
  const twice = await wired((b) => [b.motion({ play: 0.6 }), b.scroll]);
  assert.deepEqual(twice.names, alone.names, 'the same names');
  assert.equal(twice.sheet, alone.sheet, 'the same rules: the second scroll driver connected nothing');
  if (isProduction) assert.deepEqual(twice.said, [], 'production: the kernel says nothing');
  else {
    assert.equal(twice.said.length, 1, `development: said once: ${twice.said}`);
    assert.match(twice.said[0], /kernel-seam-taken/, 'by the kernel\'s code');
    assert.match(twice.said[0], /motion-driver-scroll/, 'naming the seam');
  }
});

/** **The starter is the kernel and this root, export for export**: no name added, lost or renamed between them. */
test('the starter exports exactly directives core\'s names and the root\'s', async () => {
  const key = `?motion-bundles-${++count}`;
  const starter = Object.keys(await load('motion/starter', key)).sort();
  const parts = [...new Set([...Object.keys(await load('directives/core', key)), ...Object.keys(await load('motion', key))])].sort();
  assert.ok(parts.includes('motion') && parts.includes('wireDirectives'), 'CONTROL: both halves were read');
  assert.deepEqual(starter, parts);
});

/** **The reused file name is the root's bundle, never a stale `./core`** (retired 2026-12-12; its entry exported these). */
test('vera-motion.min.js exports motion and none of the retired ./core\'s names', async () => {
  const root = Object.keys(await load('motion', `?motion-bundles-${++count}`));
  assert.ok(root.length >= 6, `CONTROL: the root's names were read (${root})`);
  assert.ok(root.includes('motion') && !root.includes('motionHost') && !root.includes('base'), `motion, and neither motionHost nor base: ${root}`);
  for (const retired of ['parseMotion', 'generateSimple']) assert.ok(!root.includes(retired), `${retired} (./core's) is not exported`);
});
