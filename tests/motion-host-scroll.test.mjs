/**
 * **The seam between the lean host and the scroll driver** (`@verajs/motion/kinetics`, the classic runtime behind the
 * host): which element each takes, that their two sheets never touch, and that the host's scroll-key table is the
 * driver's. The classic runtime's own behavior is its carried-over suites' (`tests/motion-scroll-classic.test.mjs` and
 * the files beside it).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { toKinetics } from './motion-kinetics-route.mjs';

let count = 0;
const page = async (body) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { pretendToBeVisual: true, url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent', 'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  const key = `?seam-${++count}`;
  const kernel = await load('directives/core', key);
  const { motionHost } = await load('motion/host', key);
  const { intersection } = await load('motion/intersection', key);
  const { kinetics } = await load('motion/kinetics', key);
  const doc = dom.window.document;
  return { dom, kernel, motionHost, intersection, kinetics, doc, el: (id) => doc.getElementById(id) };
};

const quiet = async (fn) => {
  const warn = console.warn;
  const seen = [];
  console.warn = (...args) => seen.push(args.map(String).join(' '));
  try {
    await fn();
  } finally {
    console.warn = warn;
  }
  return seen;
};

const tick = () => new Promise((resolve) => setTimeout(resolve, 25));
const SCROLLED = `{ keyframes: { opacity: '0, 1' }, play: 'scroll' }`;
const PLAYED = `{ keyframes: { opacity: '0, 1' }, play: 0.5 }`;

test('a scroll element goes to the classic runtime, a played one to the host: each in its own sheet', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCROLLED}"></div><div id="t" data-vd-motion="${PLAYED}"></div>`);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.intersection, p.kinetics, toKinetics]);
    await tick();
  });
  assert.deepEqual(seen, [], `nothing refused: ${seen}`);
  assert.match(p.el('s').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'classic names the scroll element (its hash)');
  assert.match(p.el('t').getAttribute('data-vm-motion') ?? '', /^vm/, 'the host names the played one (its own names)');
  const host = p.doc.querySelectorAll('style[data-vm-sheet="host"]');
  assert.equal(host.length, 1, 'one host sheet');
  const hostText = [...host[0].sheet.cssRules].map((r) => r.cssText).join('\n');
  assert.match(hostText, new RegExp(p.el('t').getAttribute('data-vm-motion')), 'CONTROL: the host sheet holds the played rule');
  assert.doesNotMatch(hostText, new RegExp(p.el('s').getAttribute('data-vm-motion')), 'and not the scroll element\'s');
});

test('classic\'s fallback sheet refresh never touches the host\'s sheet, and the host never adopts classic\'s', async () => {
  /** jsdom has no constructed-sheet adoption for classic, so classic takes its `<style data-vm-sheet="motion">` fallback,
   *  which it rewrites whole on every delivery: the case where a shared marker would wipe the host's rules. */
  const p = await page(`<div id="t" data-vd-motion="${PLAYED}"></div>`);
  await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.intersection, p.kinetics, toKinetics]);
    await tick();
  });
  const host = p.doc.querySelector('style[data-vm-sheet="host"]');
  const before = [...host.sheet.cssRules].map((r) => r.cssText).join('\n');
  assert.notEqual(before, '', 'CONTROL: the host wrote its rule');
  const s = p.doc.createElement('div');
  s.setAttribute('data-vd-motion', SCROLLED);
  await quiet(async () => {
    p.doc.body.append(s);
    await tick();
  });
  assert.match(s.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'CONTROL: classic delivered the scroll element');
  assert.equal([...host.sheet.cssRules].map((r) => r.cssText).join('\n'), before, 'the host sheet is unchanged');
  for (const style of p.doc.querySelectorAll('style[data-vm-sheet="motion"]')) {
    assert.notEqual(style, host, 'classic\'s sheet is a different element');
  }
});

test('a scroll element waits for the scroll driver by name, and starts when it is wired', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCROLLED}"></div>`);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost]);
    await tick();
  });
  assert.equal(p.el('s').hasAttribute('data-vm-motion'), false, 'held while no scroll driver is wired');
  assert.ok(seen.some((w) => w.includes('motion-no-driver')) || seen.length === 0, `${seen}`);
  await quiet(async () => {
    p.kernel.wireDirectives([p.kinetics, toKinetics]);
    await tick();
  });
  assert.match(p.el('s').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'started by the late driver');
});

test('a pack wired BEFORE the scroll driver waits on the kernel and reaches it; without the pack its key is refused (control)', async () => {
  const PAINTED = `{ keyframes: { background: '0% red, 100% blue' }, play: 'scroll' }`;
  const p = await page(`<div id="s" data-vd-motion="${PAINTED}"></div>`);
  const { paint } = await load('motion/paint', `?seam-${count}`);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([paint, p.motionHost, p.kinetics, toKinetics]);
    await tick();
  });
  assert.deepEqual(seen, [], `paint first, then the driver: nothing refused: ${seen}`);
  assert.match(p.el('s').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'and the element runs');

  const q = await page(`<div id="s" data-vd-motion="${PAINTED}"></div>`);
  const unwired = await quiet(async () => {
    q.kernel.wireDirectives([q.motionHost, q.kinetics, toKinetics]);
    await tick();
  });
  assert.ok(unwired.length > 0, `CONTROL: with no paint wired, the paint key is refused: ${unwired}`);
});

/**
 * **A preset with `play: 'scroll'` scrubs, over classic's own range** (2026-12-07). Classic applies a preset's keys first, so
 * the preset's `play: 0.6` once outlived the element's own `play: 'scroll'` and the element played once instead of
 * scrubbing; and the 85% reveal line, carried in the preset's text, would have become its range. An authored key wins now,
 * and the line rides beside the text for the play driver only (presets.ts LINES). So the preset element writes exactly
 * the rule set of the same keyframes written out with `play: 'scroll'` and no `scroll`: one name, a paused animation over
 * `cover 0% cover 100%`, no transition rules, no `[data-vm-on]`. CONTROL: a written `scroll: '85%'` is a range of its own.
 */
test('a preset with play: \'scroll\' scrubs exactly as its keyframes written out would, over classic\'s own range', async () => {
  const PRESET = `{ preset: 'fade-up', play: 'scroll' }`;
  const OUT = `{ keyframes: { opacity: '0% 0, 100% 1', 'translate-y': '0% 40px, 100% 0px' }, ease: 'ease-out', play: 'scroll' }`;
  const LINED = `{ preset: 'fade-up', play: 'scroll', scroll: '85%' }`;
  const p = await page(`<div id="a" data-vd-motion="${PRESET}"></div><div id="k" data-vd-motion="${OUT}"></div>`
    + `<div id="b" data-vd-motion="${LINED}"></div>`);
  const { presets } = await load('motion/presets', `?seam-${count}`);
  await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.kinetics, toKinetics, presets]);
    await tick();
  });
  const nameOf = (id) => p.el(id).getAttribute('data-vm-motion') ?? '';
  assert.match(nameOf('a'), /^[0-9a-z]{14}$/, 'CONTROL: classic took the preset element');
  assert.equal(nameOf('a'), nameOf('k'), 'the preset element is the written-out scrub: one name, one rule set');
  const sheet = [...p.doc.querySelectorAll('style[data-vm-sheet="motion"]')].map((n) => n.textContent).join('\n');
  const own = sheet.split('\n').filter((rule) => rule.includes(`"${nameOf('a')}"`)).join('\n');
  assert.match(own, /animation-range: cover 0% cover 100%/, `classic's own range: ${own.slice(0, 300)}`);
  assert.doesNotMatch(own, /transition-duration/, 'no play-once transition rules');
  assert.equal(p.el('a').hasAttribute('data-vm-on'), false, 'no play-once state');
  assert.notEqual(nameOf('b'), nameOf('a'), 'CONTROL: a written 85% line is a range of its own');
  assert.match(sheet, /animation-range: cover 15vh cover 100%/, 'CONTROL: and it reads as that range');

  /** Refusals print in development only. A pointer beside a preset is no refusal; CONTROL: beside a written scroll it is. */
  if (isProduction) return;
  const pointed = await page(`<div id="c" data-vd-motion="{ preset: 'fade-up', play: 'scroll', pointer: 'x' }"></div>`);
  const { presets: cp } = await load('motion/presets', `?seam-${count}`);
  const seen = await quiet(async () => {
    pointed.kernel.wireDirectives([pointed.motionHost, pointed.kinetics, toKinetics, cp]);
    await tick();
  });
  assert.equal(seen.some((w) => w.includes('motion-pointer-with-scroll')), false, `a pointer beside a preset is no refusal: ${seen}`);
  const written = await page(`<div id="d" data-vd-motion="{ preset: 'fade-up', play: 'scroll', pointer: 'x', scroll: '85%' }"></div>`);
  const { presets: wp } = await load('motion/presets', `?seam-${count}`);
  const control = await quiet(async () => {
    written.kernel.wireDirectives([written.motionHost, written.kinetics, toKinetics, wp]);
    await tick();
  });
  assert.ok(control.some((w) => w.includes('motion-pointer-with-scroll')), `CONTROL: a written scroll beside a pointer is refused: ${control}`);
});

test('a preset named on a scroll element resolves from the lean table under classic; with no presets wired classic says so (control)', async () => {
  const PRESET = `{ preset: 'fade-up', play: 'scroll' }`;
  const p = await page(`<div id="s" data-vd-motion="${PRESET}"></div>`);
  const { presets } = await load('motion/presets', `?seam-${count}`);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.kinetics, toKinetics, presets]);
    await tick();
  });
  assert.deepEqual(seen, [], `presets wired after the driver: nothing refused: ${seen}`);
  const name = p.el('s').getAttribute('data-vm-motion') ?? '';
  assert.match(name, /^[0-9a-z]{14}$/, 'classic took the element (its hash)');
  const classic = [...p.doc.querySelectorAll('style[data-vm-sheet="motion"]')].map((n) => n.textContent).join('\n');
  assert.match(classic, new RegExp(name), 'its rule is in classic\'s sheet');
  assert.match(classic, /translate/, 'with the preset\'s keyframes (fade-up moves on y)');

  const q = await page(`<div id="s" data-vd-motion="${PRESET}"></div>`);
  const unwired = await quiet(async () => {
    q.kernel.wireDirectives([q.motionHost, q.kinetics, toKinetics]);
    await tick();
  });
  assert.ok(unwired.some((w) => w.includes('motion-presets-unwired')), `CONTROL: no presets wired reads motion-presets-unwired: ${unwired}`);

  /** Stated, as classic behaved: a table wired in a LATER call reaches elements added after it, not one already refused. */
  const { presets: late } = await load('motion/presets', `?seam-${count}`);
  await quiet(async () => {
    q.kernel.wireDirectives([late]);
    await tick();
  });
  const added = q.doc.createElement('div');
  added.setAttribute('data-vd-motion', PRESET);
  const after = await quiet(async () => {
    q.doc.body.append(added);
    await tick();
  });
  assert.deepEqual(after, [], `an element added after the late table resolves: ${after}`);
  assert.match(added.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'and classic takes it');
});

test('the host\'s enableMotion() forces scroll elements too, in development only; production has no override', async () => {
  const p = await page(`<div id="s" data-vd-motion="${SCROLLED}"></div>`);
  /** The visitor asks for less motion: classic's preference read answers through matchMedia. */
  const reduce = (query) => ({ matches: /reduce/.test(query), media: query, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  p.dom.window.matchMedia = reduce;
  globalThis.matchMedia = reduce;
  const { enableMotion } = await load('motion/host', `?seam-${count}`);
  await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.kinetics, toKinetics]);
    await tick();
  });
  const still = p.el('s').style.getPropertyValue('--vm-p');
  enableMotion();
  await tick();
  const after = p.el('s').style.getPropertyValue('--vm-p');
  delete globalThis.matchMedia;
  if (isProduction) {
    assert.equal(after, still, 'production: the visitor\'s setting holds');
    return;
  }
  assert.equal(still, '', `CONTROL: reduced, the scroll element is not driven (${JSON.stringify(still)})`);
  assert.notEqual(after, '', 'forced in development: the scroll element is driven');
});

test('every scrub key the host names on a played element is one the CSS scroll driver hands to kinetics (read from source)', () => {
  const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
  const list = (text, pattern) => {
    const m = pattern.exec(text);
    assert.ok(m, `CONTROL: the table is found by ${pattern}`);
    return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort();
  };
  const host = list(read('../packages/motion/src/host/compile.ts'), /SCROLL_KEYS[^=]*= \/\*@__PURE__\*\/ new Set\(\[([^\]]+)\]/);
  const kinetic = list(read('../packages/motion/src/host/scroll.ts'), /const KINETIC = \[([^\]]+)\]/);
  assert.equal(host.length, 9, `CONTROL: the host's table holds its nine names: ${host}`);
  /** `scroll` (the range) and `pointer` (the source) are the CSS drivers' own; every other one only kinetics plays. */
  const own = ['pointer', 'scroll'];
  assert.deepEqual(host.filter((k) => !own.includes(k) && !kinetic.includes(k)), [], `each is in the scroll driver's kinetics list: ${kinetic}`);
  assert.deepEqual(own.filter((k) => host.includes(k)), own, 'CONTROL: the two own keys are in the host table');
});

/**
 * **A played value with classic's own trigger grammar goes to classic** (2026-12-07): two `scroll` halves (an enter and an
 * exit line), an alignment or an `anchor` beside a numeric `play` is the classic runtime's play block, run as written. With
 * only the play driver wired it waits for the scroll driver by name, never refused; once wired, classic starts it.
 */
test('a played value with two scroll halves waits for the scroll driver, then starts under classic', async () => {
  const p = await page(`<div id="t" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6, scroll: '70%, 20%' }"></div>`
    + `<div id="c" data-vd-motion="${PLAYED}"></div>`);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.intersection]);
    await tick();
  });
  assert.match(p.el('c').getAttribute('data-vm-motion') ?? '', /^vm[0-9a-z]{14}$/, 'CONTROL: a plain played element is the host\'s');
  assert.equal(p.el('t').hasAttribute('data-vm-motion'), false, 'held while no scroll driver is wired');
  assert.equal(seen.some((w) => /motion-key-other-driver|motion-no-such-key/.test(w)), false, `not refused: ${seen}`);
  await quiet(async () => {
    p.kernel.wireDirectives([p.kinetics, toKinetics]);
    await tick();
  });
  assert.match(p.el('t').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'started by classic once the driver is wired');
});

test('a group names a key it does not have and a translate-z-fix that is not a boolean (development only), beside the axis refusal both builds raise', async () => {
  const group = `{ axis: 'diagonal', intertia: 1, 'translate-z-fix': 'yes', inertia: 0.2 }`;
  const p = await page(`<div data-vd-motion-group="${group}"><div id="s" data-vd-motion="${SCROLLED}"></div></div>`);
  const seen = await quiet(async () => {
    p.kernel.wireDirectives([p.motionHost, p.intersection, p.kinetics, toKinetics]);
    await tick();
  });
  const raised = (code) => seen.filter((line) => line.includes(code));
  assert.equal(raised('motion-group-axis').length, 1, `CONTROL: the axis refusal is raised in both builds: ${seen}`);
  const dev = !isProduction;
  assert.equal(raised('motion-group-unknown-key').length, dev ? 1 : 0, `the misspelled key: ${seen}`);
  if (dev) assert.match(raised('motion-group-unknown-key')[0], /intertia/, 'named by the key');
  assert.equal(raised('motion-group-translate-z-fix').length, dev ? 1 : 0, `the non-boolean: ${seen}`);
  assert.equal(seen.length, dev ? 3 : 1, `nothing else, and the known keys (inertia) say nothing: ${seen}`);
});
