/**
 * **`scrollCss` paints a scrub on the platform's own view timeline**, read from what each engine paints: an element's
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
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motion } from '../../packages/motion/dist/development/vera-motion-host.js';
import { scrollCss } from '../../packages/motion/dist/development/vera-motion-scroll-css.js';
import { until } from './until.js';
import { ON } from './engine.js';

wireDirectives([motion, scrollCss]);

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

it('a key only the full driver runs is refused: the element is never named', async () => {
  const { el, named } = await refuse();
  /** Control: an acceptable value next to it was named, so the refused one had its turn. */
  expect(named.hasAttribute('data-vm-motion'), `${ON}: CONTROL, the plain scrub was named`).to.equal(true);
  expect(el.hasAttribute('data-vm-motion'), `${ON}: the inertia value is held, unnamed`).to.equal(false);
});

it('development says which key the full driver runs, once, and the plain scrub beside it says nothing', async () => {
  const { seen } = await refuse();
  const said = seen.filter((w) => w.includes('motion-key-other-driver'));
  expect(said.length, `${ON}: development says it once: ${seen.join(' | ')}`).to.equal(1);
  expect(said[0], `${ON}: and names the key`).to.match(/inertia/);
  expect(said[0], `${ON}: and says only the full driver runs the key, not that the element is unscrubbed`).to.match(/is run only by the full scroll driver, which is not driving this element/);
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
const DRIVERS = {
  full: ['vera-motion-scroll', 'scroll'],
  lean: ['vera-motion-scroll-css', 'scrollCss'],
};
const CORPUS = [
  `{ play: 'scroll', keyframes: { opacity: '0, 1' } }`,
  `{ play: 'scroll', keyframes: { 'translate-y': '40px, 0px' } }`,
  `{ play: 'scroll', keyframes: { opacity: '0% 0, 50% 1, 100% 0.5' } }`,
  `{ play: 'scroll', ease: 'ease-in', keyframes: { opacity: '0, 1', scale: '0.5, 1' } }`,
  /** Ranges in the full driver's grammar: element edges on viewport lines, and the one-token shorthand. */
  `{ play: 'scroll', scroll: 'top 80%, bottom 20%', keyframes: { opacity: '0, 1' } }`,
  `{ play: 'scroll', scroll: '70%, 30%', keyframes: { opacity: '0, 1' } }`,
];
/** Each value's range ends as the full driver resolves them (runtime.ts alignmentAt): [e1, p1, e2, p2]. */
const ENDS = [[0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 0.8, 1, 0.2], [0, 0.7, 0, 0.3]];
/**
 * The build this pass loaded, read from where this file's own scroll-css import came from: the production pass rewrites
 * it to the `.min` bundle and refuses development paths, so each page imports the same build this file runs on.
 */
const MIN = performance.getEntriesByType('resource').some((e) => new URL(e.name).pathname.endsWith('/motion/dist/vera-motion-scroll-css.min.js'));
const dist = (pkg, name) => new URL(`../../packages/${pkg}/dist/${MIN ? `${name}.min.js` : `development/${name}.js`}`, import.meta.url).href;

/** A page wiring one driver, with each corpus value on its own element, at one place and size. */
const page = async (driver) => {
  const [file, name] = DRIVERS[driver];
  const frameEl = document.createElement('iframe');
  /** Sized by attribute before its document loads: Firefox can keep a `vh` in `animation-range` resolved against an
   *  iframe's default 150 px height when the size comes from style alone (docs/BROWSER-LEDGER.md, 2026-12-21). */
  frameEl.width = '400';
  frameEl.height = '300';
  frameEl.style.cssText = 'position:fixed;left:0;top:0;width:400px;height:300px;border:0;';
  const els = CORPUS.map((value, i) => `<div id="e${i}" data-vd-motion="${value}" style="position:absolute;top:${900 + i * 10}px;left:${i * 50}px;width:40px;height:200px"></div>`).join('');
  frameEl.srcdoc = `<!doctype html><body style="margin:0"><div style="position:relative;height:3000px">${els}</div>` +
    `<script type="module">import { wireDirectives } from '${dist('directives', 'vera-directives-core')}';` +
    `import { motion } from '${dist('motion', 'vera-motion-host')}';` +
    `import { ${name} } from '${dist('motion', file)}';` +
    `window.atWire = innerHeight; wireDirectives([motion, ${name}]); window.wired = true;</` + `script>`;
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

/** Whether the lean paint differs from the full one past the row's tolerances. */
const differs = (want, got) => Math.abs(got.opacity - want.opacity) > 0.03 ||
  got.filter.length !== want.filter.length || got.filter.some((n, k) => Math.abs(n - want.filter[k]) > 0.03) ||
  got.transform.length !== want.transform.length || got.transform.some((n, k) => Math.abs(n - want.transform[k]) > Math.max(0.5, Math.abs(want.transform[k]) * 0.03));

/** A lean element's geometry, named in every mismatch: the page's sizes, its size at wiring, the resolved range. */
const geometry = (frameEl, i) => {
  const style = frameEl.contentWindow.getComputedStyle(frameEl.contentDocument.getElementById(`e${i}`));
  return { innerHeight: frameEl.contentWindow.innerHeight, clientHeight: frameEl.clientHeight, atWire: frameEl.contentWindow.atWire, start: style.animationRangeStart, end: style.animationRangeEnd };
};
const pxOf = (g) => [...`${g.start} ${g.end}`.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));

/**
 * **Firefox's 150 px range, recognized exactly and once** (docs/BROWSER-LEDGER.md, 2026-12-21): in a long suite, Firefox
 * can keep a `vh` in the lean page's `animation-range` resolved at the iframe's first 150 px height while the page reads
 * 300 (the driver writes `vh`; the lengths read here are the engine's resolved px). A mismatch on that signature, and only that one, rebuilds the lean page once and is logged; the signature is
 * the stale range's lengths being exactly half the rebuilt page's, with the page reading its full height. Any other
 * mismatch, or a second hit, fails with the geometry. Removed when the lean range stops depending on the viewport.
 */
const KNOWN_150 = '[known FF 150px]';
const isStale150 = (stale, fresh) => {
  const a = pxOf(stale);
  const b = pxOf(fresh);
  return stale.innerHeight === 300 && a.length > 0 && a.length === b.length && a.some((n, k) => n !== b[k]) && a.every((n, k) => n * 2 === b[k]);
};

it('the parity differential: on every corpus value, at five shares of its range, the lean driver paints what the full one does', async function () {
  this.timeout(30000);
  if (!NATIVE) return;
  const full = await page('full');
  let lean = await page('lean');
  let rebuilt = false;
  try {
    const V = 300;
    const Ah = 200;
    let moved = 0;
    for (let i = 0; i < CORPUS.length; i++) {
      const A = 900 + i * 10;
      const [e1, p1, e2, p2] = ENDS[i];
      const from = A + e1 * Ah - p1 * V;
      const to = A + e2 * Ah - p2 * V;
      const seen = [];
      for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const y = Math.round(from + share * (to - from));
        await scrollBoth([full, lean], y, i);
        const want = paintOf(full, i);
        let got = paintOf(lean, i);
        let shape = geometry(lean, i);
        if (differs(want, got) && !rebuilt) {
          const fresh = await page('lean');
          const again = geometry(fresh, i);
          if (isStale150(shape, again)) {
            console.log(`${KNOWN_150} ${ON}: value ${i}: lean range ${shape.start} / ${shape.end} at innerHeight ${shape.innerHeight} (${shape.atWire} at wiring), rebuilt: ${again.start} / ${again.end} (${again.atWire} at wiring)`);
            lean.remove();
            lean = fresh;
            rebuilt = true;
            await scrollBoth([full, lean], y, i);
            got = paintOf(lean, i);
            shape = geometry(lean, i);
          } else fresh.remove();
        }
        const where = `${ON}: value ${i} (${CORPUS[i]}) at ${share} (scrollY ${y}): full ${JSON.stringify(want)}, lean ${JSON.stringify(got)}; lean geometry ${JSON.stringify(shape)}${rebuilt ? '; after one 150 px rebuild' : ''}`;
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
    expect(style.getPropertyValue('animation-name'), `${ON}: the element's own keyframes`).to.match(/^vm[0-9a-z]+-0$/);
    expect(await restPaint(el, style), `${ON}: it paints the rest`).to.be.closeTo(painted, 0.02);
  });
}
