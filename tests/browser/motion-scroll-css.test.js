/**
 * **`scroll` paints a scrub on the platform's own view timeline**, read from what each engine paints: an element's
 * opacity follows its pass through the viewport, the full driver's default range (`top bottom` to `bottom top`, which
 * is CSS's `cover`). The full driver documents that range as `(scrollY + V - A) / (Ah + V)` (runtime.ts), and this file
 * holds the lean driver to the same numbers at several scroll positions, so the two drivers paint the same scrub.
 *
 * An engine without `animation-timeline: view()` shows the FINISHED state, unmoving: that branch is read too, and the
 * row names which engines took it. Under reduced motion it rests at its `hold`, or centered (0.5 of `cover`), as the full
 * driver rests a scrub; the parity differential runs both drivers side by side on a corpus and compares what they paint.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { scroll } from '../../packages/motion/dist/development/vera-motion-scroll.js';
import { LEAN_GRAMMAR } from '../motion-lean-grammar-cases.mjs';
import { until } from './until.js';
import { ON } from './engine.js';

wireDirectives([motionHost, scroll]);

/** Whether this engine runs scroll-driven animations: the branch each row reads. */
const NATIVE = CSS.supports('animation-timeline: view()');

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
document.body.style.margin = '0';
const pad = document.createElement('div');
pad.style.cssText = 'position:relative;height:400vh';
document.body.appendChild(pad);

afterEach(async () => {
  pad.replaceChildren();
  window.scrollTo(0, 0);
  await frame();
});

/** One scrubbed element, `height` px tall, `top` px down the page, marked once the host has named it. */
const scrub = async (value, top = 1200, height = 200) => {
  const el = document.createElement('div');
  el.setAttribute('data-vd-motion', value);
  el.style.cssText = `position:absolute;top:${top}px;left:0;width:40px;height:${height}px;`;
  pad.appendChild(el);
  await until(() => /^vm[0-9a-z]+$/.test(el.getAttribute('data-vm-motion') ?? ''), `${ON}: the element was named`, 3000);
  return el;
};

/**
 * The `opacity(x)` in a `filter` value, or NaN when there is none: motion's `opacity` key compiles to `filter: opacity()`
 * (compile.ts PROPS), so the `opacity` property stays 1 and an absent value must not read as 0.
 */
const filterOpacity = (filter) => {
  const x = /opacity\(([\d.]+)\)/.exec(filter)?.[1];
  return x === undefined ? NaN : Number(x);
};

/** The painted opacity after scrolling to `y` and letting the timeline update: both the property and the filter's. */
const opacityAt = async (el, y) => {
  window.scrollTo(0, y);
  await frame();
  await frame();
  const style = getComputedStyle(el);
  const filtered = filterOpacity(style.filter);
  return Number(style.opacity) * (Number.isNaN(filtered) ? 1 : filtered);
};

const SCRUB = `{ play: 'scroll', keyframes: { opacity: '0, 1' } }`;

it(`names which branch this engine takes (native view(): ${NATIVE})`, () => {
  /** The README sentence and the browser-ledger entry read this line from each engine's run. */
  expect(typeof NATIVE, `${ON}: CSS.supports answered`).to.equal('boolean');
});

it('the scrub follows the full driver\'s default range at several scroll positions, or rests finished without view()', async () => {
  const el = await scrub(SCRUB);
  const V = window.innerHeight;
  const A = el.getBoundingClientRect().top + window.scrollY;
  const Ah = el.getBoundingClientRect().height;
  /** The full driver's default progress (runtime.ts), clamped as a fill-both animation holds its ends. */
  const progress = (y) => Math.min(1, Math.max(0, (y + V - A) / (Ah + V)));
  for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const y = Math.round(A - V + share * (Ah + V));
    const painted = await opacityAt(el, y);
    const expected = NATIVE ? progress(y) : 1;
    expect(painted, `${ON}: at ${share} of the range (scrollY ${y}), native ${NATIVE}`).to.be.closeTo(expected, 0.05);
  }
  /** Control: the reading moved with the scroll on a native engine, so the rows above did not read a still element. */
  if (NATIVE) expect(await opacityAt(el, Math.round(A - V + 0.9 * (Ah + V))) - await opacityAt(el, Math.round(A - V + 0.1 * (Ah + V))),
    `${ON}: the scrub moved`).to.be.greaterThan(0.5);
});

it('outside the range it holds its ends: the start before it, the end after it', async () => {
  const el = await scrub(SCRUB);
  const A = el.getBoundingClientRect().top + window.scrollY;
  const Ah = el.getBoundingClientRect().height;
  expect(await opacityAt(el, 0), `${ON}: before the range`).to.be.closeTo(NATIVE ? 0 : 1, 0.05);
  expect(await opacityAt(el, Math.round(A + Ah + 50)), `${ON}: after the range`).to.be.closeTo(1, 0.05);
});

it('a range the full driver refuses is refused here too: a pair that only ever runs backwards', async () => {
  const el = document.createElement('div');
  el.setAttribute('data-vd-motion', `{ play: 'scroll', scroll: 'bottom top, top bottom', keyframes: { opacity: '0, 1' } }`);
  pad.appendChild(el);
  const named = await scrub(SCRUB, 1600);
  await frame();
  expect(named.hasAttribute('data-vm-motion'), `${ON}: CONTROL, the plain scrub was named`).to.equal(true);
  expect(el.hasAttribute('data-vm-motion'), `${ON}: the reversed range is held, unnamed`).to.equal(false);
});

/** An `inertia` value appended beside a plain scrub, every warning caught from the append to the control's name. */
const refuse = async () => {
  const seen = [];
  const warn = console.warn;
  console.warn = (...args) => seen.push(args.map(String).join(' '));
  try {
    const el = document.createElement('div');
    el.setAttribute('data-vd-motion', `{ play: 'scroll', inertia: 0.2, keyframes: { opacity: '0, 1' } }`);
    pad.appendChild(el);
    const named = await scrub(SCRUB, 1600);
    return { el, named, seen };
  } finally {
    console.warn = warn;
  }
};

it('without kinetics, a key only kinetics plays does not hold the element: it scrubs without it', async () => {
  const { el, named } = await refuse();
  /** Control: an acceptable value next to it was named, so the other one had its turn. */
  expect(named.hasAttribute('data-vm-motion'), `${ON}: CONTROL, the plain scrub was named`).to.equal(true);
  expect(el.hasAttribute('data-vm-motion'), `${ON}: the inertia value plays on CSS, without its inertia`).to.equal(true);
});

it('development names the key kinetics would play, once, and the plain scrub beside it says nothing', async () => {
  const { seen } = await refuse();
  const said = seen.filter((w) => w.includes('motion-needs-kinetics'));
  expect(said.length, `${ON}: development says it once: ${seen.join(' | ')}`).to.equal(1);
  expect(said[0], `${ON}: and names the key and kinetics`).to.match(/"inertia" is played only by @verajs\/motion\/kinetics, which is not wired/);
  expect(seen.length, `${ON}: CONTROL, the plain scrub beside it says nothing: ${seen.join(' | ')}`).to.equal(1);
});

/** Reduced motion and `hold: 'start'` are read from the rule the driver writes for that query: a page cannot switch the
 *  user's preference, so the row reads the reduce rule's own declarations, and the control is the normal rule. */
const reduceRule = (name) => {
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (!(rule instanceof CSSMediaRule) || !rule.conditionText.includes('prefers-reduced-motion')) continue;
      for (const inner of rule.cssRules) if (inner.selectorText?.includes(`[data-vm-motion="${name}"][data-vm-motion="${name}"]`)) return inner.style;
    }
  }
  return null;
};

/**
 * **The parity differential: the lean driver paints what the full driver paints**, value by value. Each driver runs in
 * its own iframe of one size (a page wires one scroll driver), on the same markup; both are scrolled to the same shares of
 * the element's range and their painted `opacity`, `filter` and `transform` are compared number by number. The full
 * driver is the reference: it is the one whose scrub the rest of motion's suites pin.
 */
/**
 * **The reference is kinetics**, the full motion runtime behind `@verajs/motion/kinetics`, reached through the host's
 * seam as a page reaches it, here for every value (`ROUTE`). Kinetics is the runtime the retired classic `./scroll` entry
 * carried, renamed, and it stays: deleting the old entry leaves this reference as it is.
 */
const DRIVERS = {
  full: ['vera-motion-kinetics', 'kinetics'],
  lean: ['vera-motion-scroll', 'scroll'],
};
/**
 * The full page hands every scrub to kinetics, the reference: a page reaches it through a key the CSS driver cannot
 * play, and this one wires a scroll driver that plays nothing and names a key on every value (as the node suites'
 * `motion-kinetics-route.mjs` does).
 */
const ROUTE = `const route = (seams) => { const m = seams.seam('motion'); for (const kind of ['scroll', 'pointer']) { const d = { kind, shape: 'k', needs: () => 'routed', rules() {}, start() {}, stop() {} }; seams.contribute('motion-driver-' + kind, d); m?.started?.(d); } };`;
const CORPUS = [
  `{ play: 'scroll', keyframes: { opacity: '0, 1' } }`,
  `{ play: 'scroll', keyframes: { 'translate-y': '40px, 0px' } }`,
  `{ play: 'scroll', keyframes: { opacity: '0% 0, 50% 1, 100% 0.5' } }`,
  `{ play: 'scroll', ease: 'ease-in', keyframes: { opacity: '0, 1', scale: '0.5, 1' } }`,
  /** Ranges in the full driver's grammar: element edges on viewport lines, and the one-token shorthand. */
  `{ play: 'scroll', scroll: 'top 80%, bottom 20%', keyframes: { opacity: '0, 1' } }`,
  `{ play: 'scroll', scroll: '70%, 30%', keyframes: { opacity: '0, 1' } }`,
  /** The two lines crossed (the start line above the end's): its view() insets sum to 160% of the scrollport. */
  `{ play: 'scroll', scroll: 'top 20%, bottom 80%', keyframes: { opacity: '0, 1' } }`,
  /** On an element taller than the window (HEIGHTS): the crossing ranges are its own size, past the scrollport's. */
  `{ play: 'scroll', scroll: 'top 80%, bottom 20%', keyframes: { opacity: '0, 1' } }`,
  `{ play: 'scroll', scroll: '70%, 30%', keyframes: { opacity: '0, 1' } }`,
];
/** Each corpus element's height (px): the last two are taller than the 300 px window. */
const HEIGHTS = [200, 200, 200, 200, 200, 200, 200, 600, 600];
/** Each value's range ends as the full driver resolves them (runtime.ts alignmentAt): [e1, p1, e2, p2]. */
const ENDS = [[0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 0.8, 1, 0.2], [0, 0.7, 0, 0.3], [0, 0.2, 1, 0.8], [0, 0.8, 1, 0.2], [0, 0.7, 0, 0.3]];
/**
 * The build this pass loaded, read from where this file's own scroll-css import came from: the production pass rewrites
 * it to the `.min` bundle and refuses development paths, so each page imports the same build this file runs on.
 */
const MIN = performance.getEntriesByType('resource').some((e) => new URL(e.name).pathname.endsWith('/motion/dist/vera-motion-scroll.min.js'));
const dist = (pkg, name) => new URL(`../../packages/${pkg}/dist/${MIN ? `${name}.min.js` : `development/${name}.js`}`, import.meta.url).href;

/** A page wiring one driver, with each corpus value on its own element, at one place and size. */
const page = async (driver, sized = true) => {
  const [file, name] = DRIVERS[driver];
  const frameEl = document.createElement('iframe');
  /** Sized by attribute before its document loads: Firefox can keep a `vh` in `animation-range` resolved against an
   *  iframe's default 150 px height when the size comes from style alone (docs/BROWSER-LEDGER.md, 2026-12-21). */
  if (sized) {
    frameEl.width = '400';
    frameEl.height = '300';
  }
  frameEl.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:300px;border:0;';
  const els = CORPUS.map((value, i) => `<div id="e${i}" data-vd-motion="${value}" style="position:absolute;top:${900 + i * 10}px;left:${i * 44}px;width:40px;height:${HEIGHTS[i]}px"></div>`).join('');
  frameEl.srcdoc = `<!doctype html><body style="margin:0"><div style="position:relative;height:3000px">${els}</div>` +
    `<script type="module">import { wireDirectives } from '${dist('directives', 'vera-directives-core')}';` +
    `import { motionHost } from '${dist('motion', 'vera-motion-host')}';` +
    `import { ${name} } from '${dist('motion', file)}';` +
    (driver === 'full' ? `${ROUTE} wireDirectives([motionHost, ${name}, route]);` : `wireDirectives([motionHost, ${name}]);`) + ` window.wired = true;</` + `script>`;
  document.body.appendChild(frameEl);
  await until(() => frameEl.contentWindow?.wired === true && CORPUS.every((_, i) => frameEl.contentDocument.getElementById(`e${i}`)?.hasAttribute('data-vm-motion')),
    `${ON}: the ${driver} page wired and named every element`, 5000);
  /** Control: the page loaded its three bundles, each of the build this file runs on. */
  const loaded = frameEl.contentWindow.performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname).filter((n) => n.includes('/packages/'));
  const built = MIN ? /\/dist\/vera-[a-z-]+\.min\.js$/ : /\/dist\/development\/vera-[a-z-]+\.js$/;
  expect(loaded.length === 3 && loaded.every((n) => built.test(n)), `${ON}: the ${driver} page loaded ${MIN ? 'min' : 'development'}: ${loaded.join(', ')}`).to.equal(true);
  return frameEl;
};

/** Every number the element paints with, in a fixed order: opacity, then the filter's, then the transform's. */
const paintOf = (frameEl, i) => {
  const style = frameEl.contentWindow.getComputedStyle(frameEl.contentDocument.getElementById(`e${i}`));
  const numbers = (text) => (text.match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g) ?? []).map(Number);
  return { opacity: Number(style.opacity), filter: numbers(style.filter), transform: numbers(style.transform) };
};

/**
 * Scroll both pages to `y` and wait for the full driver to settle: it seeks by script and eases toward the scroll
 * position over frames (0.03 of a 0.1 target four frames in, 0.1 by thirty, Chromium), where the native timeline is
 * there at once; it can also sit still for frames before its loop starts. The paint is compared settled: at least 30
 * frames on, then three frames in a row the same, within 120 frames.
 */
const scrollBoth = async (frames, y, i) => {
  for (const f of frames) f.contentWindow.scrollTo(0, y);
  let last = '';
  let same = 0;
  for (let k = 0; k < 120 && (k < 30 || same < 3); k++) {
    await new Promise((r) => frames[0].contentWindow.requestAnimationFrame(() => r()));
    const now = JSON.stringify(paintOf(frames[0], i));
    same = now === last ? same + 1 : 0;
    last = now;
  }
  if (same < 3) throw new Error(`${ON}: the full driver never settled at scrollY ${y} (last ${last})`);
};

it('the parity differential: on every corpus value, at five shares of its range, the lean driver paints what the full one does', async function () {
  /**
   * It counts frames, some 33 at each of its 45 places: 25 s at 60 a second and 50 s at 30, where WebKit has run a whole file
   * (2026-12-24). Under the runner's own 120 s for a file, so a row that hangs is named here.
   */
  this.timeout(90000);
  if (!NATIVE) return;
  const full = await page('full');
  const lean = await page('lean');
  try {
    const V = 300;
    let moved = 0;
    for (let i = 0; i < CORPUS.length; i++) {
      const A = 900 + i * 10;
      const [e1, p1, e2, p2] = ENDS[i];
      const from = A + e1 * HEIGHTS[i] - p1 * V;
      const to = A + e2 * HEIGHTS[i] - p2 * V;
      const seen = [];
      for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const y = Math.round(from + share * (to - from));
        await scrollBoth([full, lean], y, i);
        const want = paintOf(full, i);
        const got = paintOf(lean, i);
        const where = `${ON}: value ${i} (${CORPUS[i]}) at ${share} (scrollY ${y}): full ${JSON.stringify(want)}, lean ${JSON.stringify(got)}`;
        expect(got.opacity, where).to.be.closeTo(want.opacity, 0.03);
        expect(got.filter.length, where).to.equal(want.filter.length);
        got.filter.forEach((n, k) => expect(n, where).to.be.closeTo(want.filter[k], 0.03));
        expect(got.transform.length, where).to.equal(want.transform.length);
        got.transform.forEach((n, k) => expect(n, where).to.be.closeTo(want.transform[k], Math.max(0.5, Math.abs(want.transform[k]) * 0.03)));
        seen.push(JSON.stringify(want));
      }
      if (new Set(seen).size > 1) moved++;
    }
    /** CONTROL: the reference moved on every value, so equal readings are not two still elements. */
    expect(moved, `${ON}: the full driver's paint changed across the shares on every value`).to.equal(CORPUS.length);
  } finally {
    full.remove();
    lean.remove();
  }
});

/** The progress the reduce rule paints, read by copying its declarations inline onto the element: inline outranks the
 *  timeline rule, so the element shows what reduced motion would. */
const restPaint = async (el, style) => {
  /**
   * The scrub's own animation ends first, so the rest starts as a paused one. A running animation turned into a paused one
   * moves on until the pause takes hold: on Windows WebKit its `currentTime` read 29 to 31 ms, and the row 0.53 to 0.545
   * for 0.5, 10 runs of 10; with the reset it read 0, 10 of 10.
   */
  el.style.animation = 'none';
  void getComputedStyle(el).animationName;
  el.style.cssText = style.cssText;
  await frame();
  await frame();
  const painted = getComputedStyle(el);
  const filtered = filterOpacity(painted.filter);
  return Number(painted.opacity) * (Number.isNaN(filtered) ? 1 : filtered);
};

/** Each `hold` and the rest it gives: none is centered in the viewport, 0.5 of the `cover` range (the full driver's rest). */
const RESTS = [
  ['no hold', SCRUB, '-0.5s', 0.5],
  ["hold: 'start'", `{ play: 'scroll', hold: 'start', keyframes: { opacity: '0, 1' } }`, '0s', 0],
  ["hold: 'end'", `{ play: 'scroll', hold: 'end', keyframes: { opacity: '0, 1' } }`, '-1s', 1],
  ['hold: 0.3', `{ play: 'scroll', hold: 0.3, keyframes: { opacity: '0, 1' } }`, '-0.3s', 0.3],
  /** A range rests where the full driver rests it with no script (rest.ts staticRest): centered when every geometry
   *  agrees on that point, else the end. */
  ['a range centered at every size', `{ play: 'scroll', scroll: 'top 80%, bottom 20%', keyframes: { opacity: '0, 1' } }`, '-0.5s', 0.5],
  ['a range whose center moves with the size', `{ play: 'scroll', scroll: '70%, 30%', keyframes: { opacity: '0, 1' } }`, '-1s', 1],
];

for (const [label, value, delay, painted] of RESTS) {
  it(`under reduced motion the scrub stops and rests at its hold (${label}: ${painted})`, async () => {
    const el = await scrub(value);
    const style = reduceRule(el.getAttribute('data-vm-motion'));
    expect(style, `${ON}: the reduce rule was written`).to.not.equal(null);
    expect(style.getPropertyValue('animation-timeline'), `${ON}: on time, not on the scroll`).to.equal('auto');
    expect(style.getPropertyValue('animation-play-state'), `${ON}: paused`).to.equal('paused');
    expect(style.getPropertyValue('animation-delay'), `${ON}: at the rest (${style.cssText})`).to.equal(delay);
    expect(style.getPropertyValue('animation-name'), `${ON}: the element's own keyframes, under the rest's name`).to.match(/^vm[0-9a-z]+-0r$/);
    expect(await restPaint(el, style), `${ON}: it paints the rest`).to.be.closeTo(painted, 0.02);
  });
}

it('reduced motion turned on in the middle of a scrub rests it where a page opened under it does, and it scrubs again after', async () => {
  if (!NATIVE) return;
  const el = await scrub(SCRUB);
  const opacity = () => filterOpacity(getComputedStyle(el).filter);
  const { top } = el.getBoundingClientRect();
  try {
    /** Its top at the window's, so near the end of its passage and far from its rest. */
    window.scrollTo(0, scrollY + top);
    await until(() => opacity() > 0.65 && opacity() < 0.95, () => `${ON}: CONTROL: it scrubs, near its end: ${opacity()}`, 3000);
    const before = opacity();
    await emulateMedia({ reducedMotion: 'reduce' });
    await until(() => getComputedStyle(el).animationPlayState === 'paused', `${ON}: the setting to reach it`, 3000);
    await frame();
    await frame();
    expect(opacity(), `${ON}: at its rest, from ${before}`).to.be.closeTo(0.5, 0.005);
    await emulateMedia({ reducedMotion: 'no-preference' });
    await until(() => Math.abs(opacity() - before) < 0.01, () => `${ON}: back at ${before}: ${opacity()}`, 3000);
  } finally {
    await emulateMedia({ reducedMotion: 'no-preference' });
    window.scrollTo(0, 0);
  }
});

it('the inset form is what the @supports gate tests: view() with insets and the crossing ranges parse on every engine that scrubs', async () => {
  if (!NATIVE) return;
  /** The gate as the driver wrote it on a lean page, read from its sheets: a change to the driver's text reds this row. */
  const lean = await page('lean');
  let written;
  try {
    const rules = [...lean.contentDocument.styleSheets, ...lean.contentDocument.adoptedStyleSheets].flatMap((sheet) => [...sheet.cssRules]);
    written = [...new Set(rules.filter((r) => r instanceof lean.contentWindow.CSSSupportsRule).map((r) => r.conditionText))];
  } finally {
    lean.remove();
  }
  expect(written, `${ON}: the lean driver wrote one gate`).to.deep.equal(['(animation-timeline: view(block 0% 0%)) and (animation-range: entry-crossing 0% exit-crossing 100%)']);
  expect(CSS.supports(written[0]), `${ON}: the gate the driver wrote holds here`).to.equal(true);
  expect(CSS.supports('animation-timeline: view(block 0% 0%)'), `${ON}: view() with block insets`).to.equal(true);
  expect(CSS.supports('animation-range: entry-crossing 0% exit-crossing 100%'), `${ON}: the crossing ranges`).to.equal(true);
  /** The driver's own gate, both halves as one condition. */
  const both = (range) => CSS.supports(`(animation-timeline: view(block 0% 0%)) and (animation-range: ${range})`);
  expect(both('entry-crossing 0% exit-crossing 100%'), `${ON}: the gate the driver writes`).to.equal(true);
  /** PLANTS: a malformed inset and a misspelled range name each fail, alone and inside the composite. */
  expect(CSS.supports('animation-timeline: view(block 0% 0% 0%)'), `${ON}: three insets are refused`).to.equal(false);
  expect(CSS.supports('animation-range: entry-crosing 0% exit-crossing 100%'), `${ON}: a misspelled range name is refused`).to.equal(false);
  expect(both('entry-crosing 0% exit-crossing 100%'), `${ON}: and fails the composite`).to.equal(false);
});

it('an iframe that takes its size after its scrub is wired still paints the range: no viewport unit is held from its 150 px default', async function () {
  this.timeout(60000);
  if (!NATIVE) return;
  /** Value 4 at 0.1 of its range (scrollY 738 at a 300 px window): the reading Firefox once held from 150 px (0.154545). */
  const i = 4;
  const read = [];
  for (let trial = 0; trial < 8; trial++) {
    const f = await page('lean', false);
    try {
      f.style.height = '300px';
      for (let k = 0; k < 5; k++) await new Promise((r) => f.contentWindow.requestAnimationFrame(() => r()));
      f.contentWindow.scrollTo(0, 738);
      for (let k = 0; k < 5; k++) await new Promise((r) => f.contentWindow.requestAnimationFrame(() => r()));
      expect(f.contentWindow.innerHeight, `${ON}: CONTROL, the window is 300 px`).to.equal(300);
      read.push(f.contentDocument.getElementById(`e${i}`).getAnimations()[0].effect.getComputedTiming().progress);
    } finally {
      f.remove();
    }
  }
  read.forEach((p, k) => expect(p, `${ON}: trial ${k} of ${read.join(', ')}`).to.be.closeTo(0.1, 0.005));
});

/** A case's element on this page's lean wiring, named or not once the host has had its turn (a named control after it). */
const settle = async (value) => {
  const el = document.createElement('div');
  el.setAttribute('data-vd-motion', value);
  pad.appendChild(el);
  const control = document.createElement('div');
  control.setAttribute('data-vd-motion', SCRUB);
  pad.appendChild(control);
  await until(() => control.hasAttribute('data-vm-motion'), `${ON}: the control after it was named`, 3000);
  return el;
};

it('the named lean cases with no pack read here as in the node rows: named where accepted, unnamed where nothing is left', async () => {
  const plain = LEAN_GRAMMAR.filter((c) => !c.packs.length);
  expect(plain.length, `${ON}: the cases with no pack`).to.be.greaterThan(8);
  let named = 0;
  for (const c of plain) {
    const el = await settle(c.raw);
    const want = c.rejected.every((r) => r.code === 'motion-bad-position' || r.code === 'motion-duplicate-position');
    expect(/^vm[0-9a-z]{14}$/.test(el.getAttribute('data-vm-motion') ?? ''), `${ON}: ${c.name}`).to.equal(want);
    if (want) named++;
  }
  expect(named > 0 && named < plain.length, `${ON}: CONTROL, both outcomes (${named} of ${plain.length})`).to.equal(true);
});

it('development names an ease the engine cannot read, and the element still plays (its ease falls to the engine default)', async () => {
  const warn = console.warn;
  const seen = [];
  console.warn = (...args) => seen.push(args.map(String).join(' '));
  try {
    const bad = await settle(`{ play: 'scroll', ease: wobbly, keyframes: { opacity: '0, 1' } }`);
    const good = await settle(`{ play: 'scroll', ease: ease-in-out, keyframes: { opacity: '0, 1' } }`);
    expect(bad.hasAttribute('data-vm-motion'), `${ON}: the element plays`).to.equal(true);
    expect(good.hasAttribute('data-vm-motion'), `${ON}: CONTROL, a named ease plays`).to.equal(true);
  } finally {
    console.warn = warn;
  }
  expect(seen.filter((w) => w.includes('motion-setting-easing')).length, `${ON}: named once, the named ease not at all: ${seen.join(' | ')}`).to.equal(1);
});

/**
 * **The viewport-unit range the lean driver wrote before its insets, kept as a reference** with its geometry named.
 * Firefox has read `20vh` in it from an iframe's 150 px default inside the full browser suite (0.154545 where 0.1 is
 * meant, at a scroll of 738), though not alone. This row never reds on that known reading: it reds only on a reading
 * that is neither 0.1 nor the 150 px one, which would be a second cause the insets would hide.
 */
it('reference: the old viewport-unit range, sized by style alone, reads 0.1 or the known 150 px value, and says which', async function () {
  this.timeout(60000);
  if (!NATIVE) return;
  const css = '@keyframes ref{from{opacity:0}to{opacity:1}}#r{position:absolute;top:940px;left:0;width:40px;height:200px;'
    + 'animation:ref auto linear both;animation-timeline:view();animation-range:cover calc(0% + 20vh) cover calc(100% + -20vh)}';
  const seen = [];
  for (let trial = 0; trial < 8; trial++) {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:300px;border:0;';
    f.srcdoc = `<!doctype html><body style="margin:0"><style>${css}</style><div style="position:relative;height:3000px"><div id="r"></div></div>`;
    document.body.appendChild(f);
    try {
      await until(() => f.contentDocument?.getElementById('r'), `${ON}: the reference page loaded`, 5000);
      for (let k = 0; k < 5; k++) await new Promise((r) => f.contentWindow.requestAnimationFrame(() => r()));
      f.contentWindow.scrollTo(0, 738);
      for (let k = 0; k < 5; k++) await new Promise((r) => f.contentWindow.requestAnimationFrame(() => r()));
      const anim = f.contentDocument.getElementById('r').getAnimations()[0];
      const progress = anim.effect.getComputedTiming().progress;
      const geometry = { progress, innerHeight: f.contentWindow.innerHeight, clientHeight: f.contentDocument.documentElement.clientHeight,
        rangeStart: String(anim.rangeStart?.offset ?? anim.rangeStart) };
      seen.push(geometry);
      if (Math.abs(progress - 0.1) > 0.005) console.log(`[reference] ${ON} trial ${trial}: ${JSON.stringify(geometry)}`);
    } finally {
      f.remove();
    }
  }
  for (const g of seen) {
    const known = Math.abs(g.progress - 0.1) <= 0.005 || Math.abs(g.progress - 0.154545) <= 0.005;
    expect(known, `${ON}: a reading that is neither 0.1 nor the 150 px one (a second cause): ${JSON.stringify(g)}`).to.equal(true);
  }
});
