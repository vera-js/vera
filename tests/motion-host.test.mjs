/**
 * **THE LEAN MOTION HOST ON THE KERNEL** (`@verajs/motion/host` + `/intersection`, wired into
 * `@verajs/directives/core`).
 *
 * jsdom is the regression net here, not the oracle: it has a CSSOM to write rules into but no layout, no transitions
 * and no `IntersectionObserver`. So the trigger is a stub that records what it observes and lets a test deliver
 * entries, and what is asserted is what the host decides: the element's marks, the rules in its root's sheet, what the
 * trigger watches, and what is refused. The three-engine behavior is `tests/browser/motion-host.test.js`.
 *
 * Each case takes a fresh document, kernel, host and driver (a query on each bundle URL): the host's page settings
 * and the driver's observer are module state, one per page.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { isProduction, load } from './dist.mjs';
import { objectOf, presetLines, presetObject, presetTexts } from './motion-presets.mjs';
import { CLOSED, gatedBy } from './fixtures/motion-when-texts.mjs';

let count = 0;
/** One page: the globals the bundles read, a recording trigger, and fresh bundles. */
const page = async (body = '') => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent']) globalThis[k] = dom.window[k];
  const io = { watched: new Set(), made: 0, callback: null, margin: null, margins: [] };
  /** A platform stand-in: the observer the driver makes, recording what it watches. */
  globalThis.IntersectionObserver = class {
    constructor(callback, options) {
      io.made++;
      /** The platform passes the observer itself as the second argument, as here. */
      io.callback = (entries) => callback(entries, this);
      io.margin = options?.rootMargin;
      io.margins.push(options?.rootMargin);
    }
    observe(el) { io.watched.add(el); }
    unobserve(el) { io.watched.delete(el); }
  };
  const key = `?host-${++count}`;
  const kernel = await load('directives/core', key);
  const { motionHost } = await load('motion/host', key);
  const { intersection } = await load('motion/intersection', key);
  const { presets } = await load('motion/presets', key);
  const { springs } = await load('motion/springs', key);
  const { stagger } = await load('motion/stagger', key);
  const doc = dom.window.document;
  const rules = () => {
    const sheet = doc.querySelector('style[data-vm-sheet]')?.sheet;
    return sheet ? [...sheet.cssRules].map((r) => r.cssText) : [];
  };
  /** An entry as the platform delivers it: `top` is the element's top, the root's bottom fixed at 800. */
  const enter = (el, intersecting, top = 100) => io.callback([{
    target: el, isIntersecting: intersecting, rootBounds: { bottom: 800 }, boundingClientRect: { top },
  }]);
  return { dom, doc, kernel, motionHost, intersection, presets, springs, stagger, io, rules, enter };
};

/** Console warnings during `fn`, so a refusal's code can be asserted (development prints them; production does not). */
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

const FADE = `{ keyframes: { opacity: '0% 0, 100% 1', 'translate-y': '0% 40px, 100% 0px' }, play: 0.6 }`;

test('an element is compiled, named, written, armed and watched', async () => {
  const p = await page(`<div id="a" data-vd-motion="${FADE}"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection]);
  const a = p.doc.getElementById('a');
  const name = a.getAttribute('data-vm-motion');
  assert.match(name ?? '', /^vm[0-9a-z]{14}$/, 'the element carries its content-hashed rule name');
  assert.equal(a.hasAttribute('data-vm-armed'), true, 'armed (no animation frame in node, so at once)');
  assert.equal(p.io.watched.has(a), true, 'the trigger watches it');
  assert.equal(p.io.margin, '0px 0px 0% 0px', 'the trigger line: classic\'s default, the top entering the viewport');
  const text = p.rules().join('\n');
  assert.match(text, new RegExp(`\\[data-vm-motion="${name}"\\] \\{filter: opacity\\(0\\); transform: translateY\\(40px\\);\\}`), `the resting state: ${text}`);
  assert.match(text, /transition-duration: 0\.6s/, 'the timing');
  assert.match(text, new RegExp(`\\[data-vm-motion="${name}"\\]\\[data-vm-on\\] \\{filter: opacity\\(1\\); transform: translateY\\(0px\\);\\}`), 'the played state');
  assert.match(text, /@media \(prefers-reduced-motion: reduce\)/, 'the reduced-motion neutralizer');
  assert.match(text, /@media \(scripting: none\)/, 'the no-script state');
});

test('the trigger plays on entry, resets only on a bottom exit, and run-once stops watching', async () => {
  const p = await page(`<div id="a" data-vd-motion="${FADE}"></div><div id="b" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.4, run-once: true }"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection]);
  const a = p.doc.getElementById('a'), b = p.doc.getElementById('b');
  p.enter(a, true);
  assert.equal(a.hasAttribute('data-vm-on'), true, 'plays on entry');
  p.enter(a, false, -500);
  assert.equal(a.hasAttribute('data-vm-on'), true, 'a TOP exit does not reset');
  p.enter(a, false, 900);
  assert.equal(a.hasAttribute('data-vm-on'), false, 'a bottom exit resets');
  p.enter(b, true);
  assert.equal(b.hasAttribute('data-vm-on'), true, 'CONTROL: the run-once element plays');
  assert.equal(p.io.watched.has(b), false, 'and is no longer watched');
  assert.equal(p.io.watched.has(a), true, 'CONTROL: the other still is');
});

test('two elements with the same motion share one set of rules', async () => {
  const p = await page(`<div id="a" data-vd-motion="${FADE}"></div><div id="b" data-vd-motion="${FADE}"></div><div id="c" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6 }"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection]);
  const [a, b, c] = ['a', 'b', 'c'].map((id) => p.doc.getElementById(id).getAttribute('data-vm-motion'));
  assert.equal(a, b, 'equal motions share a name');
  assert.notEqual(a, c, 'CONTROL: a different motion has its own');
  assert.equal(p.rules().filter((r) => r.startsWith(`[data-vm-motion="${a}"] {`)).length, 1, 'the resting rule is written once');
});

test('ORDER NEVER MATTERS: the driver before the host, and a driver wired later starts what waited', async () => {
  const p = await page(`<div id="a" data-vd-motion="${FADE}"></div>`);
  p.kernel.wireDirectives([p.intersection, p.motionHost]);
  assert.equal(p.doc.getElementById('a').hasAttribute('data-vm-armed'), true, 'the driver first, in one call');

  const q = await page(`<div id="a" data-vd-motion="${FADE}"></div>`);
  const seen = await warnings(() => q.kernel.wireDirectives(q.motionHost));
  const a = q.doc.getElementById('a');
  assert.equal(a.hasAttribute('data-vm-motion'), false, 'with no driver, the element waits unmarked');
  if (!process.env.VERA_DIST) assert.ok(seen.some((w) => w.includes('motion-no-driver')), `development names the missing driver: ${seen}`);
  q.kernel.wireDirectives(q.intersection);
  assert.equal(a.hasAttribute('data-vm-armed'), true, 'the late driver starts it');
  assert.equal(q.io.watched.has(a), true, 'and watches it');
  a.remove();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(q.io.watched.has(a), false, 'a late-started element is still torn down when it leaves');
  assert.equal(a.hasAttribute('data-vm-motion'), false, 'its marks go with it');
});

test('teardown: an element that leaves is unwatched and unmarked; an edit rebuilds it', async () => {
  const p = await page(`<div id="a" data-vd-motion="${FADE}"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection]);
  const a = p.doc.getElementById('a');
  const first = a.getAttribute('data-vm-motion');
  a.setAttribute('data-vd-motion', `{ keyframes: { opacity: '0, 1' }, play: 0.3 }`);
  await new Promise((r) => setTimeout(r, 0));
  assert.notEqual(a.getAttribute('data-vm-motion'), first, 'an edit compiles the new value');
  assert.equal(p.io.watched.has(a), true, 'and keeps it watched');
  p.enter(a, true);
  a.remove();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(p.io.watched.has(a), false, 'unwatched');
  for (const mark of ['data-vm-motion', 'data-vm-armed', 'data-vm-on']) assert.equal(a.hasAttribute(mark), false, `${mark} removed`);
});

test('the kernel\'s trust rule decides: nothing under data-vd-untrusted animates', async () => {
  const p = await page(`<section data-vd-untrusted><div id="a" data-vd-motion="${FADE}"></div></section><div id="b" data-vd-motion="${FADE}"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection]);
  assert.equal(p.doc.getElementById('a').hasAttribute('data-vm-motion'), false, 'refused');
  assert.equal(p.doc.getElementById('b').hasAttribute('data-vm-motion'), true, 'CONTROL: the sibling outside animates');
});

test('PASS-THROUGH: an unknown key is real CSS; a value that can fetch is refused unless the page allows URLs', async () => {
  const value = `{ keyframes: { color: '0% red, 100% blue', 'background-image': '0% url(a.png), 100% url(b.png)' }, play: 0.5 }`;
  const p = await page(`<div id="a" data-vd-motion="${value}"></div>`);
  const seen = await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
  const text = p.rules().join('\n');
  assert.match(text, /color: red/, 'the unknown key passes through');
  assert.equal(/url\(/.test(text), false, `no fetching value reaches the sheet: ${text}`);
  if (!process.env.VERA_DIST) assert.ok(seen.some((w) => w.includes('motion-url-refused')), `development names the refusal: ${seen}`);

  const q = await page(`<div id="a" data-vd-motion="${value}"></div>`);
  q.kernel.wireDirectives([q.motionHost({ allowUrls: true }), q.intersection]);
  assert.match(q.rules().join('\n'), /url\(/, 'CONTROL: allowed, the value is written');
});

test('POSITIONING: a positioning key is refused unless the page allows positioning; transform stays', async () => {
  /** The overlay: fixed, covering the page, on top; every spelling the refusal must catch, in any case. */
  const value = `{ keyframes: { Position: 'fixed, fixed', inset: '0, 0', 'inset-inline-start': '0, 0', 'Z-Index': '9, 9', top: '0px, 0px', left: '0px, 0px', right: '0px, 0px', bottom: '0px, 0px', width: '10px, 20px', margin: '1px, 2px', 'translate-y': '0% 10px, 100% 0px' }, play: 0.5 }`;
  const positioning = /(^|[\s;{])(position|z-index|inset[\w-]*|top|right|bottom|left)\s*:/im;
  const p = await page(`<div id="a" data-vd-motion="${value}"></div>`);
  const seen = await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
  const text = p.rules().join('\n');
  assert.match(text, /transform: translateY\(10px\)/, 'CONTROL: the transform member is written, so the element did compile');
  assert.equal(positioning.test(text), false, `no positioning key reaches the sheet: ${text}`);
  assert.match(text, /width: 10px/, `width is not a positioning key, so it passes: ${text}`);
  assert.match(text, /margin: 1px/, `margin is not a positioning key, so it passes: ${text}`);
  if (!process.env.VERA_DIST) {
    const named = seen.filter((w) => w.includes('motion-positioning-refused'));
    assert.equal(named.length, 8, `development names each refused key: ${seen}`);
  }

  const q = await page(`<div id="a" data-vd-motion="${value}"></div>`);
  q.kernel.wireDirectives([q.motionHost({ allowPositioning: true }), q.intersection]);
  const allowed = q.rules().join('\n');
  assert.match(allowed, /position: fixed/i, `CONTROL: allowed, the value is written: ${allowed}`);
  assert.match(allowed, /z-index: 9/i, `CONTROL: allowed, the value is written: ${allowed}`);
});

test('the page default play, and an element with neither is refused by name', async () => {
  const p = await page(`<div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' } }"></div>`);
  p.kernel.wireDirectives([p.motionHost({ play: 0.8 }), p.intersection]);
  assert.match(p.rules().join('\n'), /transition-duration: 0\.8s/, 'the page default applies');

  const q = await page(`<div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' } }"></div>`);
  const seen = await warnings(() => q.kernel.wireDirectives([q.motionHost, q.intersection]));
  assert.equal(q.doc.getElementById('a').hasAttribute('data-vm-motion'), false, 'no play anywhere: not marked');
  if (!process.env.VERA_DIST) assert.ok(seen.some((w) => w.includes('motion-no-play')), `named: ${seen}`);
});

/** `play` as written, and the seconds it plays; null for one refused. */
const PLAYS = [['-1', null], ['3601', null], ['0', 0], ['3600', 3600], ['-0.1', null], ["'1s'", null], ["'0.5'", 0.5], ["'1e999'", null]];
test('`play` is a number from 0 to 3600, as kinetics takes it: any other is named, and counts as not written', async () => {
  for (const [written, seconds] of PLAYS) {
    const markup = `<div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: ${written} }"></div>`;
    const named = (seen) => seen.filter((line) => line.includes('motion-setting-number') && line.includes('from 0 to 3600')).length;
    const expected = seconds === null && !process.env.VERA_DIST ? 1 : 0;
    const p = await page(markup);
    const seen = await warnings(() => p.kernel.wireDirectives([p.motionHost({ play: 0.8 }), p.intersection]));
    const text = p.rules().join('\n');
    assert.ok(text.includes(`transition-duration: ${seconds ?? 0.8}s`), `play: ${written} with a page default: ${text}`);
    assert.equal(named(seen), expected, `play: ${written}: ${seen}`);
    const q = await page(markup);
    const alone = await warnings(() => q.kernel.wireDirectives([q.motionHost, q.intersection]));
    assert.equal(q.doc.getElementById('a').hasAttribute('data-vm-motion'), seconds !== null, `play: ${written} with no page default`);
    assert.equal(named(alone), expected, `play: ${written}: ${alone}`);
    assert.equal(alone.filter((line) => line.includes('motion-no-play')).length, 0, 'one mistake, one line');
  }
});

test('a preset, a spring and a stagger with their modules unwired are refused by naming the module', async () => {
  const p = await page(`<div id="a" data-vd-motion="fade-up"></div><div id="b" data-vd-motion="${FADE.replace('play: 0.6', "play: 0.6, ease: 'spring(0.3)'")}"></div>`);
  const seen = await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
  assert.equal(p.doc.getElementById('a').hasAttribute('data-vm-motion'), false, 'a preset name with no presets module');
  if (!process.env.VERA_DIST) {
    assert.ok(seen.some((w) => w.includes('motion-pack-unwired') && w.includes('presets')), `presets named: ${seen}`);
    assert.ok(seen.some((w) => w.includes('motion-pack-unwired') && w.includes('springs')), `springs named: ${seen}`);
  }
});

test('a root whose style element gets no sheet leaves its element unmarked, and the document still animates', async () => {
  /**
   * jsdom gives a `<style>` inside a shadow root no sheet (measured: `.sheet` is null), so this is the host's
   * no-sheet path, not shadow-root delivery: that is asserted in real engines (`tests/browser/motion-host.test.js`).
   */
  const p = await page(`<div id="host"></div><div id="b" data-vd-motion="${FADE}"></div>`);
  const root = p.doc.getElementById('host').attachShadow({ mode: 'open' });
  root.innerHTML = `<div id="a" data-vd-motion="${FADE}"></div>`;
  p.kernel.wireDirectives([p.motionHost, p.intersection]);
  assert.equal(root.querySelector('style[data-vm-sheet]')?.sheet ?? null, null, 'CONTROL: jsdom gave the shadow root\'s style no sheet');
  assert.equal(root.getElementById('a').hasAttribute('data-vm-motion'), false, 'with no sheet, the element is left unmarked');
  assert.equal(p.doc.getElementById('b').hasAttribute('data-vm-motion'), true, 'CONTROL: the document\'s element still animates');
});

test('an unclosed bracket in a keyframe list refuses that list, as the shared corpus pins for the full engine', async () => {
  /** The rows of `docs/motion-spec/fixtures/motion-refusal-order.json` named "an unclosed … refuses the property's
   *  whole list", and their control, read by the lean host: one grammar, two engines, one answer. */
  const cases = [
    [`{ keyframes: { opacity: '0% 0, 100% (1' }, play: 0.5 }`, false],
    [`{ keyframes: { opacity: "0% 0, 100% url(a" }, play: 0.5 }`, false],
    [`{ keyframes: { opacity: '0% 0, 100% 1' }, play: 0.5 }`, true],
  ];
  for (const [value, usable] of cases) {
    const p = await page();
    const el = p.doc.createElement('div');
    el.setAttribute('data-vd-motion', value);
    p.doc.body.appendChild(el);
    await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
    assert.equal(el.hasAttribute('data-vm-motion'), usable, `${value}: ${usable ? 'CONTROL: animates' : 'refused'}`);
  }
});

test('PRESETS: a name compiles as its object would, and an unknown name is refused by name', async () => {
  const p = await page(`<div id="a" data-vd-motion="fade-up"></div><div id="b" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1', 'translate-y': '0% 40px, 100% 0px' }, ease: 'ease-out', scroll: '85%', play: 0.6 }"></div><div id="c" data-vd-motion="fade-sideways"></div>`);
  const seen = await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection, p.presets]));
  const [a, b, c] = ['a', 'b', 'c'].map((id) => p.doc.getElementById(id));
  assert.match(a.getAttribute('data-vm-motion') ?? '', /^vm/, 'the preset animates');
  assert.equal(a.getAttribute('data-vm-motion'), b.getAttribute('data-vm-motion'), 'and shares its rules with the same motion written out');
  assert.equal(c.hasAttribute('data-vm-motion'), false, 'an unknown name is refused');
  if (!process.env.VERA_DIST) assert.ok(seen.some((w) => w.includes('motion-preset-unknown')), `named: ${seen}`);
});

test('SPRINGS: a spring is a linear() curve with an ease-out written before it', async () => {
  const p = await page(`<div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6, ease: 'spring(0.3)' }"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection, p.springs]);
  const armed = p.rules().find((r) => r.includes('[data-vm-armed]')) ?? '';
  assert.match(armed, /transition-timing-function: linear\(0, /, `the curve: ${armed}`);
  assert.equal(p.doc.getElementById('a').hasAttribute('data-vm-motion'), true, 'CONTROL: it animates');
});

test('STAGGER: each motion child of a staggered parent is offset by its place, and reads one shared rule', async () => {
  const child = `{ keyframes: { opacity: '0, 1' }, play: 0.6 }`;
  const p = await page(`<ul data-vd-motion="{ stagger: 10 }"><li data-vd-motion="${child}"></li><li data-vd-motion="${child}"></li><li data-vd-motion="${child}"></li></ul><p id="lone" data-vd-motion="${child}"></p>`);
  await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection, p.stagger]));
  const items = [...p.doc.querySelectorAll('li')];
  assert.deepEqual(items.map((li) => li.style.getPropertyValue('--vm-so')), ['0', '0.1', '0.2'], 'one step per child, in order');
  assert.equal(new Set(items.map((li) => li.getAttribute('data-vm-motion'))).size, 1, 'one shared rule');
  assert.match(p.rules().join('\n'), /transition-delay: calc\(var\(--vm-so, 0\) \* 0\.6s\)/, 'the delay reads the offset');
  const q = await page(`<ol data-vd-motion="{ stagger: '20%' }"><li data-vd-motion="${child}"></li><li data-vd-motion="${child}"></li></ol>`);
  await warnings(() => q.kernel.wireDirectives([q.motionHost, q.intersection, q.stagger]));
  assert.deepEqual([...q.doc.querySelectorAll('li')].map((li) => li.style.getPropertyValue('--vm-so')), ['0', '0.2'], 'a quoted percent reads the same');
  const lone = p.doc.getElementById('lone');
  assert.notEqual(lone.getAttribute('data-vm-motion'), items[0].getAttribute('data-vm-motion'), 'CONTROL: an unstaggered element has its own rules, with no delay');
});

test('STAGGER, the way back: the group\'s last offset is written once on the parent, and each child\'s offset back as it leaves (the last in leaves first)', async () => {
  const child = `{ keyframes: { opacity: '0, 1' }, play: 0.6 }`;
  const p = await page(`<ul id="u" data-vd-motion="{ stagger: 10 }"><li data-vd-motion="${child}"></li><li data-vd-motion="${child}"></li><li data-vd-motion="${child}"></li></ul>`);
  await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection, p.stagger]));
  await new Promise((r) => setTimeout(r, 0));
  const items = [...p.doc.querySelectorAll('li')];
  assert.equal(p.doc.getElementById('u').style.getPropertyValue('--vm-sn'), '0.2', 'the span, once, on the parent');
  assert.deepEqual(items.map((li) => li.style.getPropertyValue('--vm-sb')), ['', '', ''], 'nothing written per child as the group starts');
  for (const li of items) p.enter(li, true);
  assert.deepEqual(items.map((li) => li.hasAttribute('data-vm-on')), [true, true, true], 'CONTROL: all three played');
  for (const li of items) p.enter(li, false, 900);
  assert.deepEqual(items.map((li) => li.hasAttribute('data-vm-on')), [false, false, false], 'CONTROL: all three left through the bottom');
  assert.deepEqual(items.map((li) => Number(li.style.getPropertyValue('--vm-sb'))), [0.2, 0.1, 0], 'the offset back: the span minus each child\'s own');
  assert.match(p.rules().join('\n'), /transition-delay: calc\(var\(--vm-sb, 0\) \* 0\.6s\)/, 'resting delays by the offset back');
});

test('a parent that carries only `stagger` is a setting: no refusal, unmarked, and its children still stagger (CONTROL: a value with neither still refuses)', async () => {
  const child = `{ keyframes: { opacity: '0, 1' }, play: 0.6 }`;
  const p = await page(`<ul id="u" data-vd-motion="{ stagger: 10 }"><li data-vd-motion="${child}"></li><li data-vd-motion="${child}"></li></ul><p id="bare" data-vd-motion="{ play: 0.6 }"></p>`);
  const seen = await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection, p.stagger]));
  const items = [...p.doc.querySelectorAll('li')];
  assert.deepEqual(items.map((li) => li.style.getPropertyValue('--vm-so')), ['0', '0.1'], 'the children stagger by the parent');
  assert.equal(p.doc.getElementById('u').hasAttribute('data-vm-motion'), false, 'the parent itself is not animated');
  const refusals = seen.filter((w) => w.includes('motion-no-keyframes'));
  /** Development prints one, for the bare value only; production prints none. */
  if (process.env.VERA_DIST) assert.deepEqual(refusals, [], `production prints nothing: ${seen}`);
  else {
    assert.equal(refusals.length, 1, `exactly one refusal, the bare value's: ${seen}`);
    assert.match(refusals[0], /<p>/, `CONTROL: the value with neither keyframes nor stagger is still refused by name: ${refusals[0]}`);
  }
});

/**
 * jsdom refuses an open selector and one with a comment, and its `insertRule` throws at a string that ends in an escaped
 * backslash, so what an engine takes is the browser file's to say.
 */
test('a `when` that closes what it opens is taken, with brackets and quotes held as text', async () => {
  const taken = CLOSED.filter((when) => !when.includes('/*') && !when.includes('\\\\"'));
  assert.equal(taken.length, 11);
  const p = await page(taken.map(() => '<p></p>').join(''));
  const all = [...p.doc.querySelectorAll('p')];
  all.forEach((element, i) => element.setAttribute('data-vd-motion', gatedBy(taken[i], 0)));
  p.kernel.wireDirectives([p.motionHost, p.intersection]);
  const sheet = p.rules().join('\n');
  all.forEach((element, i) => {
    assert.match(element.getAttribute('data-vm-motion') ?? '', /^vm/, `${taken[i]} is taken`);
    assert.ok(sheet.includes(element.getAttribute('data-vm-motion')), `${taken[i]} has its rules`);
  });
});

test('a `when` of 200,000 characters is refused by its length, before anything reads through it', async () => {
  /** `/* ` opens a comment 66,667 times and closes none: read through, each opening looks to the end of the text. */
  for (const piece of ['/* ', '"', '(', '\\']) {
    const p = await page('<p></p>');
    const element = p.doc.querySelector('p');
    element.setAttribute('data-vd-motion', gatedBy(piece.repeat(Math.ceil(200_000 / piece.length)), 0));
    const from = performance.now();
    await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
    const took = performance.now() - from;
    assert.equal(element.hasAttribute('data-vm-motion'), false, piece);
    assert.ok(took < 500, `${piece}: ${took.toFixed(0)} ms`);
  }
});

test('a rule that throws leaves no element marked without its rules: the next of the value writes them', async () => {
  const p = await page(`<p data-vd-motion="${FADE}"></p><p data-vd-motion="${FADE}"></p>`);
  const [first, second] = p.doc.querySelectorAll('p');
  /** The sheet as it is made: its second rule throws, once, as an engine does at a rule it cannot read. */
  const make = p.doc.createElement.bind(p.doc);
  let calls = 0;
  p.doc.createElement = (name, ...rest) => {
    const element = make(name, ...rest);
    if (name !== 'style') return element;
    const read = Object.getOwnPropertyDescriptor(p.dom.window.HTMLStyleElement.prototype, 'sheet').get;
    Object.defineProperty(element, 'sheet', { get() {
      const sheet = read.call(element);
      if (sheet && !Object.hasOwn(sheet, 'insertRule')) {
        const insert = sheet.insertRule.bind(sheet);
        sheet.insertRule = (text, at) => { if (++calls === 2) throw new Error('planted'); return insert(text, at); };
      }
      return sheet;
    } });
    return element;
  };
  await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection]));
  assert.ok(calls > 2, 'CONTROL: the planted throw came, and rules after it');
  assert.equal(first.hasAttribute('data-vm-motion'), false, 'the first is left alone');
  const name = second.getAttribute('data-vm-motion');
  assert.ok(name, 'the second is marked');
  assert.ok(p.rules().some((rule) => rule.includes(`"${name}"`) && rule.includes('[data-vm-on]')), 'and has the rule that plays it');
});

test('reduced motion outranks every rule of every motion, the ones written after its block too', async () => {
  const gate = "{ keyframes: { opacity: '0, 1' }, play: 2, when: '.open' }";
  const held = "{ keyframes: { opacity: '0, 1' }, play: 3, hold: 'start' }";
  const p = await page(`<div data-vd-motion="${FADE}"></div><div id="g" data-vd-motion="${gate}"></div><div id="h" data-vd-motion="${held}"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection]);
  const rules = [...p.doc.querySelector('style[data-vm-sheet]').sheet.cssRules];
  const block = rules.findIndex((r) => r.conditionText?.includes('prefers-reduced-motion') || r.media?.mediaText.includes('prefers-reduced-motion'));
  /** A selector's weight in this sheet: its attributes, each `:not()` and `:is()` counting its one. `:where()` counts none. */
  const weight = (selector) => (selector.replace(/:where\([^)]*\)/g, '').match(/\[data-vm-/g) ?? []).length - (selector.includes(':is(') ? 1 : 0);
  for (const id of ['g', 'h']) {
    const name = `"${p.doc.getElementById(id).getAttribute('data-vm-motion')}"`;
    const own = rules.map((r, at) => ({ at, selector: r.selectorText ?? '' })).filter(({ selector }) => selector.includes(name));
    assert.ok(own.some(({ at }) => at > block), `${id}: CONTROL: rules of this motion sit after the reduced block`);
    const reduced = [...rules[block].cssRules].find((r) => r.selectorText.includes(name)).selectorText.split(',')[0];
    const count = reduced.split(name).length - 1;
    for (const { selector } of own) assert.ok(count > weight(selector), `${id}: ${reduced} must outrank ${selector}`);
  }
});

test('A RULE\'S NAME carries the driver\'s rule shape and the page\'s URL setting, so equal names mean equal rules', async () => {
  const markup = `<div id="a" data-vd-motion="${FADE.replace(/"/g, "'")}"></div>`;
  /** A driver that writes nothing, contributed with the shape token given: only the name can tell them apart. */
  const fake = (shape) => (seams) => seams.contribute('motion-driver', { shape, rules() {}, start() {}, stop() {} });
  const nameWith = async (wiring) => {
    const p = await page(markup);
    await warnings(() => p.kernel.wireDirectives(wiring(p)));
    return p.doc.getElementById('a').getAttribute('data-vm-motion');
  };
  const real = await nameWith((p) => [p.motionHost, p.intersection]);
  const sameShape = await nameWith((p) => [p.motionHost, fake('t6')]);
  const otherShape = await nameWith((p) => [p.motionHost, fake('t5')]);
  const urlsAllowed = await nameWith((p) => [p.motionHost({ allowUrls: true }), p.intersection]);
  assert.match(real, /^vm[a-z0-9]+$/, 'CONTROL: the element was named');
  assert.equal(sameShape, real, 'CONTROL: the same declarations under the same shape token give the same name');
  assert.notEqual(otherShape, real, 'another rule shape gives another name');
  assert.notEqual(urlsAllowed, real, 'another URL setting gives another name');
});

test('TWO COPIES ON ONE PAGE: a namespaced widget copy beside the page\'s share one sheet and touch only their own elements', async () => {
  const value = FADE.replace(/"/g, "'");
  const fetching = `{ keyframes: { color: '0% red, 100% blue', 'background-image': '0% url(a.png), 100% url(b.png)' }, play: 0.5 }`;
  const p = await page(`<div id="page" data-vd-motion="${value}"></div><div id="widget" data-acme-vd-motion="${value}"></div>`
    + `<div id="purl" data-vd-motion="${fetching}"></div><div id="wurl" data-acme-vd-motion="${fetching}"></div>`);
  /** The widget's own copy of every bundle, as its bundle would carry them, and its own observer stand-in. */
  const key = '?widget-copy';
  const widget = {
    kernel: await load('directives/core', key),
    motionHost: (await load('motion/host', key)).motionHost,
    intersection: (await load('motion/intersection', key)).intersection,
  };
  /** Each driver makes its observer at its first start, from the global it finds then: the widget gets its own. */
  const widgetWatched = new Set();
  const said = await warnings(() => {
    p.kernel.wireDirectives([p.motionHost, p.intersection]);
    globalThis.IntersectionObserver = class { observe(el) { widgetWatched.add(el); } unobserve(el) { widgetWatched.delete(el); } };
    widget.kernel.namespace('acme');
    widget.kernel.wireDirectives([widget.motionHost({ allowUrls: true }), widget.intersection]);
  });
  const $ = (id) => p.doc.getElementById(id);
  const name = (id) => $(id).getAttribute('data-vm-motion');
  assert.equal(p.doc.querySelectorAll('style[data-vm-sheet]').length, 1, 'one sheet, shared');
  assert.ok(name('page') && name('widget'), 'CONTROL: each copy activated its own element');
  assert.equal(p.io.watched.has($('page')), true, 'the page\'s element is watched by the page\'s driver');
  assert.equal(p.io.watched.has($('widget')), false, 'the widget\'s element is not watched by the page\'s driver');
  assert.equal(widgetWatched.has($('widget')), true, 'the widget\'s element is watched by the widget\'s driver');
  assert.equal(widgetWatched.has($('page')), false, 'the page\'s element is not watched by the widget\'s driver');
  const text = p.rules().join('\n');
  assert.notEqual(name('purl'), name('wurl'), 'the same fetching markup under two URL settings gets two names');
  assert.match(text, new RegExp(`\\[data-vm-motion="${name('wurl')}"\\][^}]*url\\(`), 'the widget, allowing URLs, wrote its value');
  assert.doesNotMatch(text, new RegExp(`\\[data-vm-motion="${name('purl')}"\\][^}]*url\\(`), 'the page, refusing URLs, did not');
  if (!process.env.VERA_DIST) assert.equal(said.filter((w) => w.includes('kernel-twice')).length, 0, 'two namespaces are not two kernels in one');
});

/**
 * **Classic's trigger lines** (2026-12-07, the motion-whole port): a played element plays when its top ENTERS the viewport
 * (classic's default), a preset when its top is 85% down (classic's `REVEAL`), and `scroll: 'N%'` names its own line, one
 * observer per line. Any other `scroll` (two halves, an alignment) or an `anchor` is the classic runtime's grammar, so the
 * value asks for the scroll driver and waits for it by name here, never refused.
 */
test('the trigger lines are classic\'s: entering by default, 85% for a preset, and a written line of its own', async () => {
  const p = await page(`<div id="a" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6 }"></div>`
    + `<div id="b" data-vd-motion="fade-up"></div>`
    + `<div id="c" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6, scroll: '60%' }"></div>`
    + `<div id="d" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6, scroll: '70%, 20%' }"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection, p.presets]);
  for (const id of ['a', 'b', 'c']) assert.equal(p.io.watched.has(p.doc.getElementById(id)), true, `CONTROL: #${id} is watched`);
  assert.deepEqual([...p.io.margins].sort(), ['0px 0px -15% 0px', '0px 0px -40% 0px', '0px 0px 0% 0px'], 'one observer per line');
  /** The line writes no rule, so it is not in the name: #a and #c differ only by line and share one name (one rule set). */
  const nameOf = (id) => p.doc.getElementById(id).getAttribute('data-vm-motion');
  assert.match(nameOf('a') ?? '', /^vm[0-9a-z]{14}$/, 'CONTROL: #a is named');
  assert.equal(nameOf('c'), nameOf('a'), 'one name for one rule set, whatever the line');
  assert.notEqual(nameOf('b'), nameOf('a'), 'CONTROL: a different rule set (the preset) has its own name');
  const d = p.doc.getElementById('d');
  assert.equal(p.io.watched.has(d), false, 'two halves are the classic runtime\'s, not this driver\'s');
  assert.equal(d.hasAttribute('data-vm-motion'), false, 'and wait for the scroll driver unnamed, not refused');
});

/**
 * **Every preset plays at the line the vocabulary pins for it.** The line rides beside the preset's text (presets.ts
 * LINES), not in it, and `motion-vocabulary.json` (the frozen artifact omni vendors) carries it as the preset's `scroll`:
 * each name, alone on a page with the presets pack wired, is watched at that margin. A line that drifts from the
 * vocabulary reads red by its name.
 */
/**
 * **Every preset IS the one motion-vocabulary.json pins**, whole: its text read as the runtime reads it, with its line as
 * `scroll`, equals the file's object for the same name, key order included. The file is GENERATED from this table
 * (`sync-diagnostics`), so this guards drift from the frozen artifact omni vendors, not the table's correctness: a
 * table edit that skips the regeneration reads red here by name (and `--check` reads red in the gate), while a
 * deliberate regeneration moves both, which is the point at which omni's copy is updated. The name sets are equal
 * both ways. Control: a change planted in one preset's TEXT is caught by the same comparison, so this reads the table.
 */
test('every preset equals motion-vocabulary.json\'s object for its name (one table)', () => {
  const pinned = JSON.parse(readFileSync(new URL('../packages/motion/motion-vocabulary.json', import.meta.url), 'utf8'));
  const names = Object.keys(presetTexts);
  assert.ok(names.length >= 10, `CONTROL: the table's names are read (${names.length})`);
  assert.deepEqual([...names].sort(), [...pinned.presets], 'the name sets are equal');
  assert.deepEqual(Object.keys(pinned.presetDefinitions).sort(), [...pinned.presets], 'the file agrees with itself');
  for (const name of names) {
    assert.equal(JSON.stringify(presetObject(name)), JSON.stringify(pinned.presetDefinitions[name]), name);
  }
  const planted = objectOf(presetTexts.fade.replace("'ease-out'", "'linear'"), presetLines.fade);
  assert.notEqual(presetTexts.fade.replace("'ease-out'", "'linear'"), presetTexts.fade, 'CONTROL: the plant changed the text');
  assert.notEqual(JSON.stringify(planted), JSON.stringify(pinned.presetDefinitions.fade), 'CONTROL: a planted change is caught');
});

test('every preset is watched at the line motion-vocabulary.json pins for it', async () => {
  const classic = JSON.parse(readFileSync(new URL('../packages/motion/motion-vocabulary.json', import.meta.url), 'utf8'))
    .presetDefinitions;
  /** The lean table's own names, read from what the pack contributes (a stand-in for the kernel's seams). */
  const probe = await page('');
  const got = new Map();
  probe.presets({ contribute: (name, value) => got.set(name, value), seam: (name) => got.get(name) });
  const lean = Object.keys(got.get('motion-presets') ?? {});
  assert.ok(lean.length >= 10, `CONTROL: the lean table's names are read (${lean.length})`);
  for (const name of lean) {
    assert.ok(classic[name], `CONTROL: the vocabulary has a preset named ${name}`);
    const line = Number.parseFloat(String(classic[name].scroll ?? '100%'));
    /** Both spellings: a bare name (read takes the text directly) and `{ preset: name }` (withPreset merges it). */
    for (const value of [name, `{ preset: '${name}' }`]) {
      const p = await page(`<div id="x" data-vd-motion="${value}"></div>`);
      p.kernel.wireDirectives([p.motionHost, p.intersection, p.presets]);
      assert.equal(p.io.watched.has(p.doc.getElementById('x')), true, `CONTROL: ${value} is watched`);
      assert.deepEqual(p.io.margins, [`0px 0px ${line - 100}% 0px`], `${value}: the vocabulary's line is ${line}%`);
    }
  }
});

/**
 * **Production builds no function per element in the host's directive** (2026-12-07). Every `(code, args) => report(…)`
 * the host passes is a development reporter: in production `report` is empty and the minifier drops the parameter and the
 * arrow with it, unless the parameter is used outside a `__DEV__` branch. Once it was (the preset key's merge), the arrow
 * stayed, as a no-op built for every element (Chromium n1000). Neither the source closure guard nor the IIFE counter sees
 * that, so this reads the production min: the directive's `init` and the late-start loop hold no `=>`. SCOPE: those
 * two per-element entries only, not "no closure anywhere in the host" (run, compile and the drivers are not read here).
 */
const bodyAt = (text, at) => {
  let depth = 0;
  for (let i = text.indexOf('{', at); i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return text.slice(at, i + 1);
  }
  return '';
};
const arrowsIn = (min) => {
  const starts = [...min.matchAll(/init\([a-zA-Z_$]+,[a-zA-Z_$]+\)\{/g)].map((m) => m.index);
  const late = min.indexOf('.kind!==');
  const lateLoop = late < 0 ? '' : bodyAt(min, min.lastIndexOf('for(', late));
  return { inits: starts.length, late: late >= 0, arrows: starts.map((at) => bodyAt(min, at)).concat(lateLoop).filter((b) => b.includes('=>')) };
};

test('production: the host builds no function per element (init and the late-start loop hold no arrow)', { skip: !isProduction }, async () => {
  /** CONTROL: the check fires on the defect's own shape and stays quiet on the fixed one. */
  const planted = 'x={init(n,e){const o=w(t),r=f(e,o,((t,n)=>{}));return r}};O=t=>{for(const[n,e]of h){if(e.kind!==t.kind)continue;f(e.value,o)}}';
  assert.equal(arrowsIn(planted).arrows.length, 1, 'CONTROL: the planted arrow in init is found');
  assert.equal(arrowsIn(planted.replace(',((t,n)=>{})', '')).arrows.length, 0, 'CONTROL: quiet without it');
  const min = readFileSync(new URL('../packages/motion/dist/vera-motion-host.min.js', import.meta.url), 'utf8');
  const found = arrowsIn(min);
  assert.equal(found.inits, 1, 'the directive\'s init, found exactly once');
  assert.equal(found.late, true, 'the late-start loop, found');
  assert.deepEqual(found.arrows, [], 'no arrow built per element');
});

/**
 * **A `when` gate is a state** (Brian, 2026-12-12): matched at load it rests (on at once, before it is armed, and never
 * watched); unmatched it is watched until first seen; once on, nothing takes `data-vm-on` away, so scrolling past and
 * back never replays it. A reveal (no `when`) still resets on a bottom exit: the control that the reset path runs.
 */
test('a `when` gate rests when matched at load, waits to be seen once otherwise, and never replays on scroll', async () => {
  const gate = (id, when) => `<div id="${id}" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.4, when: '${when}' }"></div>`;
  const p = await page(`<div class="open">${gate('m', '.open *')}</div>${gate('u', '.lit')}<div id="r" data-vd-motion="${FADE}"></div>`);
  p.kernel.wireDirectives([p.motionHost, p.intersection]);
  const m = p.doc.getElementById('m'), u = p.doc.getElementById('u'), r = p.doc.getElementById('r');
  assert.equal(m.hasAttribute('data-vm-on'), true, 'matched at load: on at once');
  assert.equal(p.io.watched.has(m), false, 'and never watched: its viewport cannot replay it');
  assert.equal(u.hasAttribute('data-vm-on'), false, 'unmatched at load: not on');
  assert.equal(p.io.watched.has(u), true, 'watched until first seen');
  p.enter(u, true);
  assert.equal(u.hasAttribute('data-vm-on'), true, 'seen: on, so a change from here plays where it is');
  assert.equal(p.io.watched.has(u), false, 'and no longer watched');
  p.enter(r, true);
  p.enter(r, false, 900);
  assert.equal(r.hasAttribute('data-vm-on'), false, 'CONTROL: a reveal still resets on a bottom exit');
  const name = m.getAttribute('data-vm-motion');
  const text = p.rules().join('\n');
  assert.ok(text.includes(`:where(.open *)[data-vm-motion="${name}"]:is([data-vm-on],:not([data-vm-armed]))`),
    `the played state needs the gate AND (on, or not yet armed): ${text}`);
});

/**
 * **A stagger parent's edit reaches the children it staggers**, and only those: a nested group keeps its own. A write of the
 * same value changes nothing (CONTROL), so the re-read is the edit's and not any write's.
 */
test('a nested list with a stagger of its own takes no place in the outer group', async () => {
  const child = "{ keyframes: { opacity: '0, 1' }, play: 0.5 }";
  const li = `<li data-vd-motion="${child}"></li>`;
  const p = await page(`<ul id="u" data-vd-motion="{ stagger: 10 }"><li><ol data-vd-motion="{ stagger: 30 }">${li}${li}</ol></li>${li}${li}</ul>`);
  await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection, p.stagger]));
  await new Promise((resolve) => setTimeout(resolve, 5));
  const read = (selector, property) => [...p.doc.querySelectorAll(selector)].map((el) => el.style.getPropertyValue(property));
  assert.deepEqual(read('ol > li', '--vm-so'), ['0', '0.3'], 'CONTROL: the nested group runs its own');
  assert.deepEqual(read('#u > li[data-vd-motion]', '--vm-so'), ['0', '0.1'], 'the outer list starts with its first item');
  assert.deepEqual(read('#u, ol', '--vm-sn'), ['0.1', '0.3'], 'and ends with its last');
  assert.deepEqual(read('ol', '--vm-so'), [''], 'the nested list itself is offset by nothing');
});

/**
 * **A child started again keeps its place.** A script that puts an item in and then gives it its attribute starts it twice in
 * one task (the walk of what arrived, then the attribute's own record), and each start took the next place: three items at
 * 80% began at 2.4, 3.2 and 4 plays. The other way round: what is a new member still takes a place, once.
 */
const staggered = async (body = '') => {
  const p = await page(`<ul id="u" data-vd-motion="{ stagger: '80%' }">${body}</ul><ul id="v" data-vd-motion="{ stagger: 50 }"></ul>`);
  await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection, p.stagger]));
  const settled = () => new Promise((resolve) => setTimeout(resolve, 5));
  await settled();
  const [u, v] = ['u', 'v'].map((id) => p.doc.getElementById(id));
  return {
    u, v, settled, enter: p.enter,
    /** The way a script writes a list: each item in the page first, then its value. */
    append: (parent = u) => {
      const li = parent.appendChild(p.doc.createElement('li'));
      li.setAttribute('data-vd-motion', PLAYED);
      return li;
    },
    offsets: (parent = u) => [...parent.children].map((el) => el.style.getPropertyValue('--vm-so')),
    span: (parent = u) => parent.style.getPropertyValue('--vm-sn'),
  };
};
const PLAYED = "{ keyframes: { opacity: '0, 1' }, play: 1 }";
const ITEM = `<li data-vd-motion="${PLAYED}"></li>`;

test('STAGGER: items put in the page and then given their attribute take one place each, as those that arrive whole', async () => {
  const p = await staggered();
  for (let i = 0; i < 3; i++) p.append();
  await p.settled();
  assert.deepEqual(p.offsets(), ['0', '0.8', '1.6']);
  assert.equal(p.span(), '1.6', 'and the way back is as long as the group');
  const whole = await staggered(ITEM.repeat(3));
  assert.deepEqual([whole.offsets(), whole.span()], [['0', '0.8', '1.6'], '1.6'], 'CONTROL: arrived whole');
});

test('STAGGER: an item appended to a group that has started takes the next place, once', async () => {
  const p = await staggered(ITEM.repeat(2));
  p.append();
  await p.settled();
  assert.deepEqual([p.offsets(), p.span()], [['0', '0.8', '1.6'], '1.6']);
});

test('STAGGER: an item whose value is written again keeps its place, and the next one takes the next', async () => {
  const p = await staggered(ITEM.repeat(3));
  const [, second] = p.u.children;
  const before = second.getAttribute('data-vm-motion');
  second.setAttribute('data-vd-motion', PLAYED.replace('0, 1', '0.5, 1'));
  await p.settled();
  assert.notEqual(second.getAttribute('data-vm-motion'), before, 'CONTROL: it started again');
  assert.deepEqual([p.offsets(), p.span()], [['0', '0.8', '1.6'], '1.6']);
  p.append();
  await p.settled();
  assert.deepEqual(p.offsets(), ['0', '0.8', '1.6', '2.4']);
});

test('STAGGER: an item taken out and put back under its parent keeps its place; under another it takes one there', async () => {
  const p = await staggered(ITEM.repeat(3));
  p.append(p.v);
  const [, second] = p.u.children;
  second.remove();
  await p.settled();
  assert.equal(second.hasAttribute('data-vm-motion'), false, 'CONTROL: it stopped');
  p.append();
  await p.settled();
  p.u.append(second);
  await p.settled();
  assert.deepEqual([p.offsets(), p.span()], [['0', '1.6', '2.4', '0.8'], '2.4'], 'one that joined while it was away has the next place, and it has its own');
  second.remove();
  await p.settled();
  p.v.append(second);
  await p.settled();
  assert.deepEqual([p.offsets(p.v), p.span(p.v)], [['0', '0.5'], '0.5']);
  p.append();
  await p.settled();
  assert.deepEqual(p.offsets(), ['0', '1.6', '2.4', '3.2'], 'the place it left stays empty, as for any item removed');
});

test('STAGGER: a group that has played starts again with the waits it had, by a new value or by coming back', async () => {
  const p = await staggered(ITEM.repeat(3));
  const items = [...p.u.children];
  const on = () => items.map((item) => item.hasAttribute('data-vm-on'));
  for (const item of items) p.enter(item, true);
  assert.deepEqual(on(), [true, true, true], 'CONTROL: it played');
  /** Out through the bottom and in again: the last in left first, and the way in is the one it had. */
  for (const item of items) p.enter(item, false, 900);
  assert.deepEqual(on(), [false, false, false], 'CONTROL: it left');
  assert.deepEqual(items.map((item) => item.style.getPropertyValue('--vm-sb')), ['1.6', '0.8', '0']);
  for (const item of items) p.enter(item, true);
  assert.deepEqual([on(), p.offsets()], [[true, true, true], ['0', '0.8', '1.6']]);
  for (const item of items) item.setAttribute('data-vd-motion', PLAYED.replace('0, 1', '0.5, 1'));
  await p.settled();
  for (const item of items) p.enter(item, true);
  assert.deepEqual([on(), p.offsets(), p.span()], [[true, true, true], ['0', '0.8', '1.6'], '1.6']);
});

test('STAGGER: an item whose offset the page wrote away is given one again', async () => {
  const p = await staggered(ITEM.repeat(2));
  const [first] = p.u.children;
  first.setAttribute('style', 'color: red');
  first.setAttribute('data-vd-motion', PLAYED);
  await p.settled();
  assert.deepEqual(p.offsets(), ['1.6', '0.8']);
});

test('editing a stagger parent gives its children the new offsets, and taking the stagger away clears them', async () => {
  const child = "{ keyframes: { opacity: '0, 1' }, play: 0.5 }";
  const li = `<li data-vd-motion="${child}"></li>`;
  const p = await page(`<ul id="u" data-vd-motion="{ stagger: 10 }">${li}${li}<li><ol data-vd-motion="{ stagger: 30 }">${li}${li}</ol></li></ul>`);
  await warnings(() => p.kernel.wireDirectives([p.motionHost, p.intersection, p.stagger]));
  const u = p.doc.getElementById('u');
  const offsets = (selector) => [...p.doc.querySelectorAll(selector)].map((el) => el.style.getPropertyValue('--vm-so'));
  const settled = () => new Promise((resolve) => setTimeout(resolve, 5));
  const edit = async (value) => {
    await warnings(async () => {
      if (value === null) u.removeAttribute('data-vd-motion');
      else u.setAttribute('data-vd-motion', value);
      await settled();
    });
    return [offsets('#u > li[data-vd-motion]'), offsets('ol > li')];
  };
  await settled();
  assert.deepEqual(await edit('{ stagger: 10 }'), [['0', '0.1'], ['0', '0.3']], 'CONTROL: as it started');
  const names = () => [...p.doc.querySelectorAll('#u > li[data-vd-motion]')].map((el) => el.getAttribute('data-vm-motion'));
  const before = names();
  assert.deepEqual(await edit('{ stagger: 40 }'), [['0', '0.4'], ['0', '0.3']]);
  assert.equal(u.style.getPropertyValue('--vm-sn'), '0.4', 'the group\'s span is the new one');
  assert.deepEqual(await edit(null), [['', ''], ['0', '0.3']]);
  assert.ok(names().every((name, i) => name && name !== before[i]), 'and each runs the motion with no delay in it');
  assert.equal(u.style.getPropertyValue('--vm-sn'), '');
});
