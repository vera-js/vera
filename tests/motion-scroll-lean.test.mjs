/**
 * **A plain scrub is the CSS scroll driver's, on every page**: what it reads, refuses and writes, on the lean page
 * (`[motionHost, scroll]`) and beside kinetics (`[motionHost, scroll, kinetics]`). The kinetics suites read the same claims on
 * kinetics' parser through the routing drivers (`motion-kinetics-route.mjs`); a user's plain scrub reaches this one.
 * Each named value is `motion-lean-grammar-cases.mjs`'s, which the browser parity file reads too. A keyframe this path
 * cannot write (`kineticOnly`: `shadow`, `path`, a band, a `{ frames }` object) is never written, on the client or the
 * server, in either build; with kinetics wired the element is kinetics' whole.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { LEAN_GRAMMAR } from './motion-lean-grammar-cases.mjs';

let count = 0;
const page = async (body, { reduced = false, visual = true } = {}) => {
  const dom = new JSDOM(`<!doctype html><head></head><body>${body}</body>`, { pretendToBeVisual: visual, url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent', 'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame?.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame?.bind(dom.window);
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  const media = (q) => ({ matches: reduced && /reduce/.test(q), media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  dom.window.matchMedia = media;
  globalThis.matchMedia = media;
  const key = `?lean-${++count}`;
  const b = {
    kernel: await load('directives/core', key), ...(await load('motion/host', key)), ...(await load('motion/intersection', key)),
    ...(await load('motion/scroll', key)), ...(await load('motion/presets', key)), ...(await load('motion/paint', key)),
    ...(await load('motion/path', key)), ...(await load('motion/kinetics', key)), ...(await load('motion/host-ssr', key)), full: (await load('motion/ssr', key)).renderHostMotion,
  };
  const doc = dom.window.document;
  return { dom, b, doc, el: (id) => doc.getElementById(id) };
};
const tick = () => new Promise((resolve) => setTimeout(resolve, 40));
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
const codes = (seen) => seen.map((s) => s.match(/motion-[a-z-]+/)?.[0]).filter(Boolean);
/** Every rule on the page, from every motion sheet (the host's and kinetics'). */
const sheet = (doc) => [...doc.querySelectorAll('style[data-vm-sheet]')].flatMap((s) => [...s.sheet.cssRules].map((r) => r.cssText)).join('\n');
/** The CSS path names an element `vm…`; kinetics names it with its 14-character content hash. */
const CSS_NAME = /^vm[0-9a-z]{14}$/;
const KINETICS_NAME = /^[0-9a-z]{14}$/;
const K = "keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll'";

/** Wire `[packs…, motionHost, scroll]` on a page holding one element `value`; answer its name, the codes said, the sheet. */
const lean = async (value, packs = [], extra = []) => {
  const p = await page(`<div id="s" data-vd-motion="${value}"></div>`);
  const seen = await quiet(async () => {
    p.b.kernel.wireDirectives([...packs.map((n) => p.b[n]), p.b.motionHost, p.b.scroll, ...extra.map((n) => p.b[n])]);
    await tick();
  });
  return { p, name: p.el('s').getAttribute('data-vm-motion'), said: codes(seen), css: sheet(p.doc) };
};

test('every named lean case: accepted ones are named by the CSS path, refused ones say their code in development', async () => {
  assert.ok(LEAN_GRAMMAR.length >= 16, `the case list holds its floor: ${LEAN_GRAMMAR.length}`);
  let accepted = 0;
  for (const c of LEAN_GRAMMAR) {
    const { name, said } = await lean(c.raw, c.packs);
    const want = c.rejected.map((r) => r.code);
    assert.deepEqual(said, isProduction ? [] : want, `${c.name}: development says ${want.join(', ') || 'nothing'}: ${said}`);
    /** A refusal that still plays the stops (positions named, clamped) is named; one with nothing left is not. */
    const plays = !want.length || want.every((w) => w === 'motion-bad-position' || w === 'motion-duplicate-position');
    assert.equal(CSS_NAME.test(name ?? ''), plays, `${c.name}: named by the CSS path: ${name}`);
    if (plays) accepted++;
  }
  /** CONTROL: both outcomes occurred, so neither assertion read one branch only. */
  assert.ok(accepted > 0 && accepted < LEAN_GRAMMAR.length, `accepted ${accepted} of ${LEAN_GRAMMAR.length}`);
});

test('one half of a range moves the range; the four-stop bare list spreads its stops evenly', async () => {
  const half = await lean(`{ ${K}, scroll: '70%' }`);
  const none = await lean(`{ ${K} }`);
  assert.notEqual(half.name, none.name, 'the given half is part of the rule');
  assert.match(half.css, /animation-range: entry-crossing/, `written as its own range: ${half.css.slice(0, 300)}`);
  const spread = await lean(`{ keyframes: { opacity: '0, 1, 0, 1' }, play: 'scroll' }`);
  assert.match(spread.css, /linear\(0 0%, 1 33\.333%, 0 66\.667%, 1 100%\)/, `stops at 0, 33.333, 66.667, 100%: ${spread.css.slice(0, 400)}`);
});

test('a preset on a scrub is its keyframes written out, over the scrub\'s own range: its play line is no range', async () => {
  const preset = await lean(`{ preset: 'fade-up', play: 'scroll' }`, ['presets']);
  const written = await lean(`{ keyframes: { opacity: '0% 0, 100% 1', 'translate-y': '0% 40px, 100% 0px' }, ease: 'ease-out', play: 'scroll' }`, ['presets']);
  assert.match(preset.name ?? '', CSS_NAME, 'CONTROL: the CSS path took it');
  assert.equal(preset.name, written.name, 'one name, one rule set, as classic scrubs it');
  const lined = await lean(`{ preset: 'fade-up', play: 'scroll', scroll: '85%' }`, ['presets']);
  assert.notEqual(lined.name, preset.name, 'CONTROL: a line the element writes is a range of its own');
  const unwired = await lean(`{ preset: 'fade-up', play: 'scroll' }`);
  assert.equal(unwired.name, null, 'with no presets wired the element is not named');
  if (!isProduction) assert.ok(unwired.said.includes('motion-pack-unwired'), `and development names the pack: ${unwired.said}`);
});

test('a pack wired before the driver reaches it; without paint a real CSS property still passes through', async () => {
  const painted = await lean(`{ keyframes: { background: '0% red, 100% blue' }, play: 'scroll' }`, ['paint']);
  assert.match(painted.name ?? '', CSS_NAME);
  assert.match(painted.css, /background: red/, 'the authored start, verbatim');
  /** On purpose (the host's table passes real CSS through): `background` needs no pack on this path. */
  const bare = await lean(`{ keyframes: { background: '0% red, 100% blue' }, play: 'scroll' }`);
  assert.equal(bare.name, painted.name, 'the same rule without paint');
});

test('a keyframe the CSS path cannot write is never written: shadow, path, a band and a frames object, beside one it can', async () => {
  for (const [label, frames, packs] of [
    ['shadow', `shadow: '0 0 0 #000, 0 8px 16px #000'`, ['paint']],
    ['path', `path: '0% 0, 100% 100'`, ['path']],
    ['a band', `translate-y: '0% 0px, 100% 40px; [phone]: 100% 10px'`, []],
    ['a frames object', `scale: { frames: '0% 0.5, 100% 1', ease: 'ease-in' }`, []],
  ]) {
    const { name, said, css } = await lean(`{ keyframes: { opacity: '0, 1', ${frames} }, play: 'scroll' }`, packs);
    assert.match(name ?? '', CSS_NAME, `${label}: the element plays its other key`);
    assert.match(css, /opacity\(1\)/, `${label}: CONTROL, the key it can write is written`);
    assert.doesNotMatch(css, /shadow:|path:|phone|frames:/, `${label}: nothing it cannot write is on the sheet: ${css.slice(0, 500)}`);
    assert.doesNotMatch(css, /translateY\(40px/, `${label}: no band's text inside a declaration`);
    assert.deepEqual(said, isProduction ? [] : ['motion-needs-kinetics'], `${label}: development names it once: ${said}`);
  }
});

test('positions past 0–100 and a position written twice are named in development; both builds play the stops alike', async () => {
  const over = await lean(`{ keyframes: { opacity: '0% 0, 120% 1' }, play: 'scroll' }`);
  const fine = await lean(`{ ${K} }`);
  assert.equal(over.name, fine.name, 'past 100% the end is the end, in both builds');
  if (!isProduction) assert.deepEqual(over.said, ['motion-bad-position']);
  const twice = await lean(`{ keyframes: { translate-y: '50% 10px, 50% 40px, 100% 0px' }, play: 'scroll' }`);
  assert.match(twice.name ?? '', CSS_NAME, 'the stops still play');
  if (!isProduction) assert.deepEqual(twice.said, ['motion-duplicate-position']);
});

test('under reduced motion the scrub rests at its hold, and enableMotion() forces it in development only', async () => {
  const p = await page(`<div id="s" data-vd-motion="{ ${K}, hold: 0.3 }"></div>`, { reduced: true });
  await quiet(async () => {
    p.b.kernel.wireDirectives([p.b.motionHost, p.b.scroll]);
    await tick();
  });
  const css = sheet(p.doc);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/, 'a reduce rule is written');
  assert.match(css, /animation-delay: -0\.3s/, 'resting at its hold');
  const bad = await page(`<div id="s" data-vd-motion="{ ${K}, hold: 'later' }"></div>`, { reduced: true });
  const said = codes(await quiet(async () => {
    bad.b.kernel.wireDirectives([bad.b.motionHost, bad.b.scroll]);
    await tick();
  }));
  assert.match(bad.el('s').getAttribute('data-vm-motion') ?? '', CSS_NAME, 'a hold that is no rest point: the element still plays');
  assert.match(sheet(bad.doc), /animation-delay: -0\.5s/, 'and rests centered, as with no hold');
  assert.deepEqual(said, isProduction ? [] : ['motion-setting-hold'], `development names it: ${said}`);
  p.b.enableMotion();
  await tick();
  assert.equal(p.doc.documentElement.hasAttribute('data-vm-force'), !isProduction, 'forced in development, never in production');
});

test('the rules of a removed scrub stay on the page: a name is a rule set any element may share (on purpose)', async () => {
  const { p, name } = await lean(`{ ${K} }`);
  const before = sheet(p.doc).split('\n').filter((r) => r.includes(name)).length;
  assert.ok(before > 0, 'CONTROL: its rules were delivered');
  p.el('s').remove();
  await tick();
  assert.equal(sheet(p.doc).split('\n').filter((r) => r.includes(name)).length, before, 'removal leaves them for the next element of that name');
});

test('beside kinetics, a value with a keyframe the CSS path cannot write is kinetics\' whole; a plain scrub stays the CSS path\'s', async () => {
  for (const [label, frames, packs, refusal] of [
    ['shadow', `shadow: '0 0 0 #000, 0 8px 16px #000'`, ['paint']],
    ['path', `path: '0% 0, 100% 100', opacity: '0, 1'`, ['path'], 'motion-path-no-selector'],
    ['a band', `translate-y: '0% 0px, 100% 40px; [0-500]: 100% 10px'`, []],
    ['a frames object', `opacity: { frames: '0% 0, 100% 1', ease: 'ease-in' }`, []],
  ]) {
    const { name, said } = await lean(`{ keyframes: { ${frames} }, play: 'scroll' }`, packs, ['kinetics']);
    /** `path` with no `path-selector` is kinetics' own refusal: kinetics read it, which the host would have named otherwise. */
    if (refusal) {
      /** Kinetics says its codes in both builds; the host's would be development-only. */
      assert.deepEqual(said, [refusal], `${label}: kinetics' own refusal, not the host's: ${said}`);
      assert.doesNotMatch(name ?? '', CSS_NAME, `${label}: never the CSS path's`);
      continue;
    }
    assert.match(name ?? '', KINETICS_NAME, `${label}: kinetics names it: ${name} ${said}`);
    assert.deepEqual(said, [], `${label}: nothing refused`);
  }
  /** Real CSS whose names hold the router's words stay the CSS path's, with paint wired or not: kinetics knows neither. */
  for (const [label, frames, packs] of [
    ['text-shadow', `text-shadow: '0% 0 0 #000, 100% 0 4px #000'`, []],
    ['text-shadow with paint', `text-shadow: '0% 0 0 #000, 100% 0 4px #000'`, ['paint']],
    ['clip-path', `clip-path: '0% inset(0), 100% inset(10%)'`, []],
  ]) {
    const { name, said, css } = await lean(`{ keyframes: { ${frames} }, play: 'scroll' }`, packs, ['kinetics']);
    assert.match(name ?? '', CSS_NAME, `${label}: the CSS path's: ${name} ${said}`);
    assert.match(css, new RegExp(label.split(' ')[0] + ': '), `${label}: written as its own CSS`);
  }
  const plain = await lean(`{ ${K} }`, [], ['kinetics']);
  assert.match(plain.name ?? '', CSS_NAME, 'CONTROL: a plain opacity scrub beside kinetics is the CSS path\'s');
});

test('the server never serves a keyframe the CSS path cannot write: no band, no shadow declaration', async () => {
  const serve = async (value, packs = []) => {
    const p = await page(`<div id="s" data-vd-motion="${value}"></div>`, { visual: false });
    const report = p.b.renderHostMotion(p.doc, { wire: [p.b.motionHost({}), p.b.intersection, p.b.scroll, ...packs.map((n) => p.b[n])] });
    return { report, text: [...p.doc.querySelectorAll('style')].map((s) => s.textContent).join('\n'), name: p.el('s').getAttribute('data-vm-motion') };
  };
  const banded = await serve(`{ keyframes: { translate-y: '0% 0px, 100% 40px; [phone]: 100% 10px' }, play: 'scroll' }`);
  assert.equal(banded.report.rendered, 0, 'nothing left to serve');
  assert.doesNotMatch(banded.text, /\[|phone/, 'nothing band-shaped in the served CSS');
  const shadowed = await serve(`{ keyframes: { opacity: '0, 1', shadow: '0 0 0 #000, 0 8px 16px #000' }, play: 'scroll' }`, ['paint']);
  assert.equal(shadowed.report.rendered, 1, 'the opacity is served');
  assert.doesNotMatch(shadowed.text, /shadow:/, 'and no shadow declaration');
  const preset = await serve(`{ preset: 'fade-up', play: 'scroll' }`, ['presets']);
  assert.match(preset.text, /translateY\(40px\)/, 'CONTROL: a preset scrub is served with its keyframes');
  const color = await serve(`{ keyframes: { color: '0% red, 100% blue' }, play: 'scroll' }`, ['paint']);
  assert.match(color.text, /color: red/, 'CONTROL: a pack\'s real CSS key is served');
});

test('the server serves each element as the client names it, beside kinetics and without: for every route to kinetics', async () => {
  /** A page served then hydrated: the server pass (the lean `renderHostMotion`, or `@verajs/motion/ssr`'s with kinetics
   *  wired, which serves kinetics' elements in the same call), then the client wired on the same document. Equal names mean one rule set, adopted, never written twice. */
  const agree = async (value, packs, withKinetics) => {
    const p = await page(`<div id="s" data-vd-motion="${value}"></div>`, { visual: false });
    const wire = [p.b.motionHost({}), p.b.intersection, p.b.scroll, ...packs.map((n) => p.b[n]), ...(withKinetics ? [p.b.kinetics] : [])];
    (withKinetics ? p.b.full : p.b.renderHostMotion)(p.doc, { wire });
    const served = p.el('s').getAttribute('data-vm-motion');
    const html = p.doc.documentElement.outerHTML;
    const q = await page(html.replace(/^<html[^>]*>|<\/html>$/g, '').replace(/^<head>([\s\S]*?)<\/head><body>([\s\S]*)<\/body>$/, '$2'));
    q.doc.head.innerHTML = p.doc.head.innerHTML;
    await quiet(async () => {
      q.b.kernel.wireDirectives([...packs.map((n) => q.b[n]), q.b.motionHost, q.b.intersection, q.b.scroll, ...(withKinetics ? [q.b.kinetics] : [])]);
      await tick();
    });
    return { served, hydrated: q.el('s').getAttribute('data-vm-motion') };
  };
  for (const [label, value, packs] of [
    ['shadow', `{ keyframes: { opacity: '0, 1', shadow: '0 0 0 #000, 0 8px 16px #000' }, play: 'scroll' }`, ['paint']],
    ['path', `{ keyframes: { opacity: '0, 1', path: '0% 0, 100% 100' }, play: 'scroll', 'path-selector': '#p' }`, ['path']],
    ['a band', `{ keyframes: { translate-y: '0% 0px, 100% 40px; [0-500]: 100% 10px' }, play: 'scroll' }`, []],
    ['a frames object', `{ keyframes: { opacity: { frames: '0% 0, 100% 1', ease: 'ease-in' } }, play: 'scroll' }`, []],
    ['a key the driver names (inertia)', `{ keyframes: { opacity: '0, 1' }, play: 'scroll', inertia: 0.2 }`, []],
    ['a played shadow', `{ keyframes: { opacity: '0, 1', shadow: '0 0 0 #000, 0 8px 16px #000' }, play: 0.5 }`, ['paint']],
    ['CONTROL: a plain scrub', `{ keyframes: { opacity: '0, 1' }, play: 'scroll' }`, []],
  ]) {
    for (const withKinetics of [true, false]) {
      const { served, hydrated } = await agree(value, packs, withKinetics);
      assert.equal(hydrated, served, `${label}, kinetics ${withKinetics ? 'wired' : 'not wired'}: served ${served}, hydrated ${hydrated}`);
    }
  }
});
