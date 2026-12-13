/**
 * The generated-CSS write path on real engines: shared rules, out-of-scope values, verbatim ease, bands under @media,
 * per-property animations, transform splits and category inertia — each read from computed styles.
 *
 * Two cases compared it against a live element of directives' motion pack (twin progress across scroll positions, and
 * tier N against tier C on one scrub). That pack is retired (2026-12-05); those two return with the lean scroll module,
 * and the porting checklist names them.
 */
import { expect } from '@esm-bundle/chai';
import { keyframeRegistry, writePath } from '../../packages/motion/dist/development/vera-motion-internal.js';

/** Three properties across both categories, misaligned stops, linear — the union-resampling case. */
const VALUE =
  "{ keyframes: { opacity: '0% 0.2, 100% 0.9', translate-y: '0% 80px, 50% 10px, 100% 0px', " +
  "rotate: '0% 0deg, 100% 90deg' } }";

const frame = () => new Promise((r) => requestAnimationFrame(r));

const numbers = (matrix) => (matrix.match(/-?[\d.]+/g) ?? []).map(Number);

it('identical attributes on different elements share one rule; a tuned twin does not', () => {
  const x = document.createElement('div');
  const y = document.createElement('div');
  const first = writePath.fromAttribute(x, VALUE);
  const second = writePath.fromAttribute(y, VALUE);
  expect(second.hash, 'two hundred fade-ups, one rule').to.equal(first.hash);
  expect(second.groups[0].rule).to.equal(first.groups[0].rule);

  const tuned = writePath.fromAttribute(y, VALUE.replace('80px', '81px'));
  expect(tuned.hash, 'one byte of tuning is a different animation').to.not.equal(first.hash);
});

it('out-of-scope values answer null and name the old path, not a throw', () => {
  const el = document.createElement('div');
  /** What remains out of scope after easing groups: a split CSS itself cannot express, geometry
   *  units, stagger. The one-property collision rule is the boundary — two eases inside `filter`
   *  would be two list entries writing one property, where the later wins and nothing composes. */
  for (const raw of [
    "{ keyframes: { opacity: { frames: '0% 0, 100% 1', ease: 'ease-in' }, blur: '0% 8px, 100% 0px' } }",
    /** skew has no independent property, so a transform split cannot flip — old path. */
    "{ keyframes: { skew-x: '0% 20deg, 100% 0deg', rotate: { frames: '0% 0deg, 100% 90deg', ease: 'ease-in' } } }",
    "{ keyframes: { translate-y: '0px 10px, 100px 0px' } }",
    "{ stagger: '10%' }",
  ]) {
    expect(writePath.fromAttribute(el, raw), raw).to.equal(null);
  }
  /** And the graduates: a band under a non-linear ease (aligned per segment), and a per-property
   *  ease — both null before easing groups, both in scope now. */
  for (const raw of [
    "{ keyframes: { opacity: '0% 0, 100% 1; [0-560]: 0% 0.5, 100% 1' }, ease: 'ease-in' }",
    "{ keyframes: { opacity: { frames: '0% 0, 100% 1', ease: 'ease-in' } } }",
  ]) {
    expect(writePath.fromAttribute(el, raw), raw).to.not.equal(null);
  }
});

it('the ease string is emitted verbatim — the browser is the solver now', () => {
  const el = document.createElement('div');
  const generated = writePath.fromAttribute(
    el, "{ keyframes: { opacity: '0% 0, 100% 1' }, ease: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }");
  expect(generated.elementStyle).to.include('cubic-bezier(0.34, 1.56, 0.64, 1)');
  /** Misaligned stops under ONE non-linear ease SPLIT per target since the sweep — each
   *  property its own animation, its own aligned stops, the same ease: byte-honest where the
   *  retired JS solver was approximate. */
  const misaligned = writePath.fromAttribute(
    el,
    "{ keyframes: { opacity: '0% 0, 100% 1', translate-y: '0% 10px, 50% 5px, 100% 0px' }, ease: 'ease-in' }");
  expect(misaligned.groups.length, 'two targets, two animations, one ease').to.equal(2);
  expect(new Set(misaligned.groups.map((g) => g.ease)).size, 'the same authored curve on both').to.equal(1);
});

/* ── stage 5b: width bands as @media segments ────────────────────────────────────────────────── */

it('a band composes its own segment, switched by @media — and agrees with the old path’s merge', async () => {
  /**
   * The band edge is placed around the RUNNER'S OWN viewport width, so both branches are exercised
   * deterministically on whatever machine runs this: `applies` covers the current width, `misses`
   * starts one pixel above it. The expected values come from the same merge the resize path runs.
   */
  const w = window.innerWidth;
  const build = (edge) =>
    writePath.fromAttribute(document.createElement('div'),
      `{ keyframes: { opacity: '0% 0.6, 100% 0.6; [0-${edge}]: 0% 0.1, 100% 0.1' } }`);

  const applies = build(w + 50);
  const misses = build(w - 1 > 0 ? w - 1 : 1) && writePath.fromAttribute(document.createElement('div'),
      `{ keyframes: { opacity: '0% 0.6, 100% 0.6; [${w + 1}-${w + 999}]: 0% 0.1, 100% 0.1' } }`);

  for (const [generated, expected, label] of [[applies, 0.1, 'band covers viewport'], [misses, 0.6, 'band misses viewport']]) {
    expect(generated.segments.length, `${label}: one segment generated`).to.be.above(0);
    keyframeRegistry.ensureProperty('--vm-p', document.documentElement);
    for (const g of generated.groups) keyframeRegistry.acquire(document, g.hash, g.rule);
    for (const s of generated.segments) for (const r of s.rules) keyframeRegistry.acquire(document, r.hash, r.rule);
    keyframeRegistry.acquire(document, `${generated.hash}#el`, generated.elementRule);
    /** Switches AFTER the element rule — they tie on specificity, so sheet order decides. */
    generated.segments.forEach((s, i) => keyframeRegistry.acquire(document, `${generated.hash}#m${i}`, s.media));

    const el = document.createElement('div');
    document.body.appendChild(el);
    el.setAttribute('data-vm-motion', generated.hash);
    el.style.setProperty('--vm-p', '0.5');
    await frame();
    expect(Number(getComputedStyle(el).filter.match(/opacity\(([\d.]+)\)/)?.[1] ?? NaN), label)
      .to.be.closeTo(expected, 0.01);

    for (const g of generated.groups) keyframeRegistry.release(g.hash);
    for (const s of generated.segments) for (const r of s.rules) keyframeRegistry.release(r.hash);
    generated.segments.forEach((s, i) => keyframeRegistry.release(`${generated.hash}#m${i}`));
    keyframeRegistry.release(`${generated.hash}#el`);
    el.remove();
  }
});

it('identical band content dedupes to one segment hash; the MARKER hash still differs from bandless', () => {
  const el = document.createElement('div');
  const banded = writePath.fromAttribute(el, "{ keyframes: { opacity: '0% 0.6, 100% 0.6; [0-560]: 0% 0.1, 100% 0.1' } }");
  const bandless = writePath.fromAttribute(el, "{ keyframes: { opacity: '0% 0.6, 100% 0.6' } }");
  expect(banded.groups[0].name, 'the BASE composition is byte-identical, so the base rule is shared')
    .to.equal(bandless.groups[0].name);
  expect(banded.hash, 'but the marker identity differs — a band is part of who the element is')
    .to.not.equal(bandless.hash);
});

/* ── stage 5b remainder: easing groups, the transform flip, per-category variables ───────────── */

/** Acquire everything a Generated needs, mark, and hand back a teardown. */
const mountGenerated = (generated) => {
  for (const name of generated.vars.map((v) => v.name)) {
    keyframeRegistry.ensureProperty(name, document.documentElement);
  }
  for (const g of generated.groups) keyframeRegistry.acquire(document, g.hash, g.rule);
  for (const s of generated.segments) for (const r of s.rules) keyframeRegistry.acquire(document, r.hash, r.rule);
  keyframeRegistry.acquire(document, `${generated.hash}#el`, generated.elementRule);
  generated.segments.forEach((s, i) => keyframeRegistry.acquire(document, `${generated.hash}#m${i}`, s.media));
  const el = document.createElement('div');
  document.body.appendChild(el);
  el.setAttribute('data-vm-motion', generated.hash);
  return {
    el,
    done: () => {
      for (const g of generated.groups) keyframeRegistry.release(g.hash);
      for (const s of generated.segments) for (const r of s.rules) keyframeRegistry.release(r.hash);
      generated.segments.forEach((s, i) => keyframeRegistry.release(`${generated.hash}#m${i}`));
      keyframeRegistry.release(`${generated.hash}#el`);
      el.remove();
    },
  };
};

const filterOpacity = (el) =>
  Number(getComputedStyle(el).filter.match(/opacity\(([\d.]+)\)/)?.[1] ?? NaN);

it('a per-property ease is its own animation — two entries, one variable, different curves', async () => {
  const generated = writePath.fromAttribute(document.createElement('div'),
    "{ keyframes: { opacity: { frames: '0% 0, 100% 1', ease: 'ease-in' }, translate-y: '0% 80px, 100% 0px' } }");
  expect(generated.groups.length, 'two timing functions, two list entries').to.equal(2);

  const { el, done } = mountGenerated(generated);
  el.style.setProperty('--vm-p', '0.5');
  await frame();
  /** ease-in at 0.5 sits well below linear; the linear translate sits exactly at its midpoint. */
  expect(filterOpacity(el), 'the eased entry follows ITS curve').to.be.below(0.4);
  expect(filterOpacity(el)).to.be.above(0.2);
  const m42 = numbers(getComputedStyle(el).transform)[5];
  expect(m42, 'the linear entry is untouched by its neighbor’s ease').to.be.closeTo(40, 0.5);
  done();
});

it('a transform split flips to independent properties — translate and rotate, each on its own curve', async () => {
  const generated = writePath.fromAttribute(document.createElement('div'),
    "{ keyframes: { translate-y: '0% 80px, 100% 0px', rotate: { frames: '0% 0deg, 100% 90deg', ease: 'ease-in' } } }");
  expect(generated.groups.length, 'the split that forces the flip').to.equal(2);

  const { el, done } = mountGenerated(generated);
  el.style.setProperty('--vm-p', '0.5');
  await frame();
  const style = getComputedStyle(el);
  expect(style.translate, 'translate is its own property now').to.equal('0px 40px');
  const angle = Number(style.rotate.match(/([\d.]+)deg/)?.[1] ?? NaN);
  expect(angle, 'rotate rides ease-in — below the linear 45').to.be.below(40);
  expect(angle).to.be.above(20);
  done();
});

/** The shared fixture's arm 1 (`motion-longhand-split.json`, longhand-split-translate-scale), on real engines: each
 *  longhand must read EXACTLY what the same property animated alone under the same ease reads (the control a
 *  linear run would miss: both differ from the linear values at these places). */
const longhandValue = (el) => {
  const style = getComputedStyle(el);
  return { y: Number(style.translate.split(' ')[1]?.replace('px', '') ?? NaN), s: Number(style.scale) };
};
it('longhand-split-translate-scale: misaligned stops under one ease split per longhand, each on the exact curve', async () => {
  const arm = writePath.fromAttribute(document.createElement('div'),
    "{ keyframes: { translate-y: '0% 40px, 50% 10px, 100% 0px', scale: '0% 0.9, 100% 1' }, ease: 'ease-out' }");
  const alone = (raw) => writePath.fromAttribute(document.createElement('div'), raw);
  const translateAlone = alone("{ keyframes: { translate-y: '0% 40px, 50% 10px, 100% 0px' }, ease: 'ease-out' }");
  const scaleAlone = alone("{ keyframes: { scale: '0% 0.9, 100% 1' }, ease: 'ease-out' }");
  expect(arm.groups.length, 'two entries, translate and scale').to.equal(2);
  expect(arm.misaligned, 'no curve dropped').to.equal(undefined);
  const mounts = [arm, translateAlone, scaleAlone].map(mountGenerated);
  for (const p of [0.25, 0.75]) {
    for (const { el } of mounts) el.style.setProperty('--vm-p', String(p));
    await frame();
    const got = longhandValue(mounts[0].el);
    const ty = numbers(getComputedStyle(mounts[1].el).transform)[5];
    const sc = numbers(getComputedStyle(mounts[2].el).transform)[0];
    expect(got.y, `translate at ${p} reads the lone property under ease-out`).to.be.closeTo(ty, 0.01);
    expect(got.s, `scale at ${p} reads the lone property under ease-out`).to.be.closeTo(sc, 0.0001);
    /** Linear would read 25 px / 5 px and 0.925 / 0.975 here: the curve is really there. */
    expect(Math.abs(got.y - (p === 0.25 ? 25 : 5)), 'translate is eased, not linear').to.be.above(1);
    expect(Math.abs(got.s - (0.9 + 0.1 * p)), 'scale is eased, not linear').to.be.above(0.005);
  }
  for (const { done } of mounts) done();
});

it('a category inertia override seeks by its own variable, and only then', async () => {
  const generated = writePath.fromAttribute(document.createElement('div'),
    "{ keyframes: { opacity: '0% 0, 100% 1', translate-y: '0% 80px, 100% 0px' }, transform-inertia: 0.5 }");
  expect(generated.vars.map((v) => v.name).sort(), 'base plus the transform override')
    .to.deep.equal(['--vm-p', '--vm-p-transform']);
  expect(generated.vars.find((v) => v.name === '--vm-p-transform').inertiaKey)
    .to.equal('transform-inertia');

  const { el, done } = mountGenerated(generated);
  /** Two variables, two numbers — the transform lags at 0.25 while opacity has arrived at 1. */
  el.style.setProperty('--vm-p', '1');
  el.style.setProperty('--vm-p-transform', '0.25');
  await frame();
  expect(filterOpacity(el), 'the base variable drives filter').to.be.closeTo(1, 0.01);
  expect(numbers(getComputedStyle(el).transform)[5], 'its own variable drives transform')
    .to.be.closeTo(60, 0.5);
  done();

  const bare = writePath.fromAttribute(document.createElement('div'),
    "{ keyframes: { opacity: '0% 0, 100% 1', translate-y: '0% 80px, 100% 0px' } }");
  expect(bare.vars.length, 'no override, no second variable — the common case stays one').to.equal(1);
  expect(bare.groups.length, 'and one list entry').to.equal(1);
});

/* ── the scroll-cede tiers: N (native timeline) vs C (one-write scroller) ────────────────────── */
