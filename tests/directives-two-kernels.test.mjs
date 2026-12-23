/**
 * **The full engine does not report a directive that another kernel on the page runs.** `@verajs/directives` and
 * `@verajs/directives/core` both read `data-vd-*`, so a page with motion on the kernel had every `data-vd-motion` reported
 * as `unknown-directive` while it played. Each row loads fresh copies of both onto a page of its own.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { distUrl, isProduction, load } from './dist.mjs';

const GLOBALS = ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'CSSStyleSheet', 'ShadowRoot', 'getComputedStyle'];
const MARKUP = '<div class="a" data-vd-slide="x"></div><div class="b" data-vd-slide="y"></div><i data-vd-nobody></i>';
let copies = 0;

/** A page whose scripts are still running: `loaded()` ends that, as the last of them and its images would. */
const page = async (markup = MARKUP) => {
  const { window } = new JSDOM(`<!doctype html><body>${markup}</body>`, { pretendToBeVisual: true, url: 'http://localhost/' });
  if (window.document.readyState !== 'complete') await new Promise((resolve) => window.addEventListener('load', resolve));
  for (const key of GLOBALS) globalThis[key] = window[key];
  globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
  globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window);
  let state = 'interactive';
  Object.defineProperty(window.document, 'readyState', { configurable: true, get: () => state });
  const query = `?two-kernels-${++copies}`;
  const ran = [];
  const slide = { name: 'slide', init: (element) => void ran.push(element.className) };
  let engine;
  return {
    ran,
    slide,
    kernel: async (items = [slide], namespace) => {
      const core = await load('directives/core', query);
      if (namespace) core.namespace(namespace);
      core.wireDirectives(items);
    },
    engine: async () => {
      engine = await load('directives', query);
      engine.wireDirectives([engine.interactions]);
      return engine;
    },
    loaded: async () => {
      state = 'complete';
      window.dispatchEvent(new window.Event('load'));
      await engine.settled();
    },
    said: () => engine.rejections().map(({ code, directive }) => `${code} ${directive}`),
    add: async (html) => {
      window.document.body.insertAdjacentHTML('beforeend', html);
      await engine.settled();
    },
  };
};
/** The engine's reports are read from its registry, so its own lines are kept off the console; any other line fails the row. */
const quiet = (name, run) =>
  test(name, async () => {
    const { warn } = console;
    const other = [];
    console.warn = (...parts) => {
      const line = parts.map(String).join(' ');
      /** The loader rows wire a fresh engine each into one core, which says the later one took the place of the earlier. */
      if (!line.includes('[vera] directives: data-vd-') && !line.includes('(wire-replaced)')) other.push(line);
    };
    try {
      await run();
    } finally {
      console.warn = warn;
    }
    assert.deepEqual(other, []);
  });

const NOBODY = 'unknown-directive data-vd-nobody';

for (const first of ['kernel', 'engine'])
  quiet(`the ${first} wired first: what the kernel runs is not reported, and a name nobody runs is`, async () => {
    const at = await page();
    await at[first]();
    await at[first === 'kernel' ? 'engine' : 'kernel']();
    await at.loaded();
    assert.deepEqual(at.ran, ['a', 'b'], 'CONTROL: the kernel ran both');
    assert.deepEqual(at.said(), [NOBODY]);
    await at.add('<div class="c" data-vd-slide="z"></div><i data-vd-nobody></i>');
    assert.deepEqual(at.ran, ['a', 'b', 'c'], 'one added later runs');
    assert.deepEqual(at.said(), [NOBODY, NOBODY], 'and only the other is reported');
  });

quiet('a refusal waits for the page to load; on a loaded page it is there after settled()', async () => {
  const at = await page();
  const engine = await at.engine();
  await engine.settled();
  assert.deepEqual(at.said(), [], 'a later script may still wire it');
  await at.loaded();
  assert.deepEqual(at.said().sort(), [NOBODY, 'unknown-directive data-vd-slide', 'unknown-directive data-vd-slide'], 'nothing did');
  await at.add('<b data-vd-neither></b>');
  assert.equal(at.said().at(-1), 'unknown-directive data-vd-neither');
});

quiet("a pack of the engine's own, wired by a later script, runs once and is not reported", async () => {
  const at = await page();
  const engine = await at.engine();
  await engine.settled();
  const applied = [];
  engine.wireDirectives({ name: 'slide', value: 'literal', docs: { summary: 'Counts.', example: 'data-vd-slide="x"' }, apply: (element) => void applied.push(element.className) });
  await at.loaded();
  assert.deepEqual(applied, ['a', 'b']);
  assert.deepEqual(at.said(), [NOBODY]);
});

quiet("a kernel with a namespace holds no data-vd-* name", async () => {
  const at = await page();
  await at.kernel(undefined, 'acme');
  await at.engine();
  await at.loaded();
  assert.deepEqual(at.ran, []);
  assert.equal(at.said().filter((line) => line === 'unknown-directive data-vd-slide').length, 2);
});

quiet('a kernel wired after the page has loaded is too late: the README says so', async () => {
  const at = await page();
  await at.engine();
  await at.loaded();
  await at.kernel();
  assert.deepEqual(at.ran, ['a', 'b']);
  assert.equal(at.said().filter((line) => line === 'unknown-directive data-vd-slide').length, 2);
});

test("motion's starters hold the kernel without its answer, and the README says so", () => {
  const holds = (name) => readFileSync(new URL(distUrl(name)), 'utf8').includes('vera-holds');
  assert.equal(holds('directives/core'), true, 'CONTROL: the kernel alone answers');
  assert.deepEqual([holds('motion/starter'), holds('motion/starter-lite')], [false, false]);
});

quiet('a kernel that answers only the old question leaves the name unknown', async () => {
  const at = await page();
  let asked = 0;
  document.addEventListener('vera-kernel', (event) => {
    asked++;
    event.detail.answered = true;
    event.detail.peers?.push(() => '');
  });
  document.dispatchEvent(new CustomEvent('vera-kernel', { detail: { answered: false, peers: [] } }));
  assert.equal(asked, 1, 'CONTROL: it answers');
  await at.engine();
  await at.loaded();
  assert.equal(at.said().filter((line) => line === 'unknown-directive data-vd-slide').length, 2);
});

/** One loader on the core every row shares, as a page has; a row says what it does with the kernel's name. */
let asked = [];
let answer = () => false;
let loader;
const withLoader = async (engine, given) => {
  const { wire } = await load('core');
  if (!loader) wire([(loader = { on: 'loader', priority: 50, fn: (name) => (asked.push(name), name === 'slide' && answer()) })]);
  /** The engine adopts the core it is wired into, and with it the page's loaders. */
  wire([engine.directives]);
  asked = [];
  answer = given;
};

quiet('with the kernel wired first, no loader is asked for a name it runs', async () => {
  const at = await page('');
  await at.kernel();
  await withLoader(await at.engine(), () => assert.fail('it was asked to fetch it'));
  await at.loaded();
  await at.add(MARKUP);
  assert.deepEqual(asked, ['nobody'], 'CONTROL: the loader was asked for the other');
  assert.deepEqual(at.said(), [NOBODY]);
});

for (const [code, given] of [
  ['loader-failed', () => Promise.reject(new Error('404'))],
  ['loader-loaded-nothing', () => Promise.resolve()],
])
  for (const wired of [true, false])
    quiet(`${code}: ${wired ? 'not reported where the kernel was wired while it loaded' : 'CONTROL: reported where nothing runs the name'}`, async () => {
      const at = await page('');
      let settle;
      const gate = new Promise((resolve) => (settle = resolve));
      await withLoader(await at.engine(), () => gate.then(given));
      await at.loaded();
      await at.add('<div class="a" data-vd-slide="x"></div>');
      assert.deepEqual(asked, ['slide'], 'the loader was asked, before the kernel was there');
      if (wired) await at.kernel();
      settle();
      await at.add('');
      assert.deepEqual(at.said(), wired ? [] : [`${code} data-vd-slide`]);
      assert.deepEqual(at.ran, wired ? ['a'] : []);
    });

test('a kernel directive wired into the engine is refused with where it belongs', async () => {
  await page('');
  const engine = await load('directives', '?two-kernels-words');
  const { motion } = await load('motion');
  /** Motion says it first, in its own words; any other directive of the kernel's is told by the engine. */
  for (const [what, item, words] of [
    ['motion', motion(), /Import wireDirectives from '@verajs\/directives\/core'.*\(motion-needs-kernel\)/s],
    ...(isProduction ? [] : [['another', { name: 'slide', init() {} }, /"slide" has an `init`, so it is a directive of @verajs\/directives\/core/]]),
  ])
    assert.throws(() => engine.wireDirectives([engine.interactions, item]), (error) => (isProduction ? /./ : words).test(error.message), what);
  if (!isProduction)
    assert.throws(() => engine.wireDirectives({ name: 'plain' }), /got undefined\. It says what apply\(\) receives/, 'CONTROL: any other is told of `value`');
});
