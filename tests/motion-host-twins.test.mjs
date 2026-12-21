/**
 * **THE LEAN HOST'S TWO DELIBERATE TWINS STAY EQUAL TO THE FULL ENGINE'S.** The lean host (`@verajs/motion/host` and
 * `/intersection`) keeps its own copy of two things the full engine also has, so that the full engine's bytes stay as
 * they were raced: the URL refusal (paint's check in `paint.ts`, the lean host's `refusesUrl`) and the stagger
 * property's name (`STAGGER_PROPERTY` in `registry.ts`, the lean `host/properties.ts`). This file is each twin's
 * second address: a change to one side that the other does not follow fails here, naming the value.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { load, distUrl } from './dist.mjs';

/** Values both must REFUSE: the URL-function family, case variants, both escape spellings of `url(`, and `src(`. */
const REFUSED = [
  'url(x.png)', 'URL(x.png)', 'Url(x.png)', 'src(x.png)', 'SRC(x.png)', 'image-set("a.png" 1x)',
  '-webkit-image-set(url(a.png) 1x)', 'image(a.png)', 'cross-fade(url(a.png), url(b.png))', 'element(#a)',
  'u\\72l(x.png)', '\\75 rl(x.png)', 'linear-gradient(red, blue), url(x.png)',
];
/** Values both must ACCEPT: the controls, without which "everything is refused" would pass. */
const ACCEPTED = ['blue', 'linear-gradient(red, blue)', 'rgb(1 2 3)', '0 0 4px red'];

/** Whether the lean host writes `value` for a pass-through key: a fresh page, kernel, host and driver per value. */
let n = 0;
const leanWrites = async (value) => {
  const dom = new JSDOM('<!doctype html><head></head><body></body>', { url: 'http://localhost/' });
  for (const k of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'ShadowRoot',
    'MutationObserver', 'Event', 'CustomEvent']) globalThis[k] = dom.window[k];
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} };
  const key = `?twins-${++n}`;
  const warn = console.warn;
  console.warn = () => {};
  try {
    const kernel = await load('directives/core', key);
    const { motionHost } = await load('motion/host', key);
    const { intersection } = await load('motion/intersection', key);
    const el = dom.window.document.createElement('div');
    /** A custom property: a pass-through key the CSSOM keeps whatever its value, so only the refusal can drop it. */
    el.setAttribute('data-vd-motion', `{ keyframes: { '--twin': "0% blue, 100% ${value.replace(/"/g, "'")}" }, play: 0.5 }`);
    dom.window.document.body.appendChild(el);
    kernel.wireDirectives([motionHost, intersection]);
    const sheet = dom.window.document.querySelector('style[data-vm-sheet]')?.sheet;
    return { marked: el.hasAttribute('data-vm-motion'), text: sheet ? [...sheet.cssRules].map((r) => r.cssText).join('\n') : '' };
  } finally {
    console.warn = warn;
  }
};

test('paint\'s landed check and the lean host\'s refusesUrl refuse the same values, and accept the same controls', async () => {
  const internal = await load('motion/internal');
  const background = internal.paintRows.find((row) => row.key === 'background');
  assert.ok(background?.parseText, 'CONTROL: paint\'s background row must be found, or paint was never asked');
  let refused = 0, accepted = 0;
  for (const value of REFUSED) {
    assert.equal(background.parseText(value), null, `paint must refuse ${value}`);
    const lean = await leanWrites(value);
    assert.equal(lean.marked && lean.text.includes('--twin'), false, `the lean host must refuse ${value}; its sheet: ${lean.text}`);
    refused++;
  }
  for (const value of ACCEPTED) {
    assert.notEqual(background.parseText(value), null, `CONTROL: paint must accept ${value}`);
    const lean = await leanWrites(value);
    assert.equal(lean.marked && lean.text.includes('--twin'), true, `CONTROL: the lean host must write ${value}; its sheet: ${lean.text}`);
    accepted++;
  }
  assert.equal(refused, REFUSED.length);
  assert.equal(accepted, ACCEPTED.length);
});

test('the lean stagger property, in the intersection driver and the stagger module, is the full engine\'s STAGGER_PROPERTY', async () => {
  const { STAGGER_PROPERTY } = (await load('motion/internal')).keyframeRegistry;
  assert.match(STAGGER_PROPERTY, /^--vm-/, 'CONTROL: the full engine must export its stagger property');
  /** Read from the BUILT driver, in this build: the bundle is what a page runs, and both builds must carry the name. */
  for (const bundle of ['motion/intersection', 'motion/stagger']) {
    const text = readFileSync(fileURLToPath(distUrl(bundle)), 'utf8');
    assert.ok(text.includes(STAGGER_PROPERTY), `the lean ${bundle} bundle must name ${STAGGER_PROPERTY}; it names ${[...new Set(text.match(/--vm-[a-z0-9]+/g) ?? [])].join(', ') || 'no --vm- property'}`);
  }
});

test('the lean stagger-back property, in the intersection driver, is the full engine\'s STAGGER_BACK_PROPERTY (the stagger module writes the group\'s span instead)', async () => {
  const { STAGGER_BACK_PROPERTY, STAGGER_PROPERTY } = (await load('motion/internal')).keyframeRegistry;
  assert.match(STAGGER_BACK_PROPERTY, /^--vm-/, 'CONTROL: the full engine must export its stagger-back property');
  assert.notEqual(STAGGER_BACK_PROPERTY, STAGGER_PROPERTY, 'CONTROL: the way back has its own property');
  const staggerText = readFileSync(fileURLToPath(distUrl('motion/stagger')), 'utf8');
  assert.ok(staggerText.includes('--vm-sn'), 'CONTROL: the stagger module writes the group span the driver reads');
  for (const bundle of ['motion/intersection']) {
    const text = readFileSync(fileURLToPath(distUrl(bundle)), 'utf8');
    assert.ok(text.includes(STAGGER_BACK_PROPERTY), `the lean ${bundle} bundle must name ${STAGGER_BACK_PROPERTY}; it names ${[...new Set(text.match(/--vm-[a-z0-9]+/g) ?? [])].join(', ') || 'no --vm- property'}`);
  }
});
