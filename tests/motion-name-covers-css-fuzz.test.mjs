/**
 * **The naming contract, over random COMBINATIONS rather than one axis at a time.**
 *
 * `tests/motion-name-covers-css.test.mjs` varies one setting per case, which is the right shape for
 * naming the culprit when it fails — and structurally blind to a gap that only appears when two
 * settings interact. If `scroll` were covered alone and uncovered in the presence of `anchor`, that
 * suite would pass. This one walks whole shapes.
 *
 * The property is the same biconditional, asserted over the corpus at once rather than per pair:
 *
 * - **One marker, two different rule sets** is the silent-wrong-animation. `acquire` keeps the rule
 *   it already has on a hash hit, so the second body is refused and (since 2026-09-13) its element
 *   goes unmarked and unanimated. Before that it wore the first body's animation instead.
 * - **One rule set, two markers** is needless fragmentation — the same CSS inserted twice under
 *   different names, which is the dedupe silently not working.
 *
 * Both directions are checked by GROUPING, which is what makes this O(n) rather than O(n²) and lets
 * the volume be worth something.
 *
 * Seeds rotate in CI (`tests/fuzz-seeds.mjs`): the standing array is the regression net, and CI adds
 * derived seeds on top so every run walks ground no run has walked. A failure on a rotated seed is
 * usually a FIND that predates the commit under test — investigate it, never re-run until green.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { extendSeeds } from './fuzz-seeds.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node',
  'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame'])
  globalThis[key] = key === 'window' ? dom.window : dom.window[key];

const { fromAttribute } = (await load('motion/internal')).writePath;
const { settings } = await load('motion/internal');

const SEEDS = extendSeeds([0x5eed01, 0x5eed02, 0x5eed03, 0x5eed04, 0x5eed05]);
/** Scaled off SEEDS.length so a rotated run adds territory rather than re-walking it. */
const SHAPES_PER_SEED = 140;

/** The same LCG the other fuzz suites use — cheap, stable, replayable from the printed seed. */
const rng = (seed) => {
  let s = seed % 0x7fffffff || 1;
  return () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
};
const pick = (random, list) => list[Math.floor(random() * list.length) % list.length];

/**
 * Candidate values per setting TYPE, never per key — a per-key table would be the curated list this
 * whole family of suites exists to refuse, and would go stale the moment a setting is added. Several
 * options each so combinations actually differ.
 */
const VALUES = {
  number: (def, random) => String(Math.floor(random() * Math.min(def.max ?? 3, 3))),
  boolean: (_def, random) => (random() < 0.5 ? 'true' : 'false'),
  length: (_def, random) => `'${Math.floor(random() * 400)}px'`,
  easing: (_def, random) => `'${pick(random, ['linear', 'ease-in', 'ease-out', 'ease-in-out'])}'`,
  selector: (_def, random) => `'${pick(random, ['#a', '#b', '.c', '.d'])}'`,
  range: (_def, random) => `'${pick(random, ['0 1', '0.2 0.8', '0.1 0.9', 'top 80% bottom 20%'])}'`,
  string: (_def, random) => `'${pick(random, ['--a', '--b', '--c'])}'`,
  offset: (_def, random) => `'${pick(random, ['10%', '20%', '5%'])}'`,
  origin: (_def, random) => `'${pick(random, ['top', 'center', 'bottom', 'left'])}'`,
};

const PROPERTIES = ['opacity', 'translate-y', 'translate-x', 'scale', 'rotate', 'blur'];

const shapeFor = (random) => {
  const frames = [];
  const count = 1 + Math.floor(random() * 3);
  const used = new Set();
  for (let i = 0; i < count; i++) {
    const property = pick(random, PROPERTIES);
    if (used.has(property)) continue;
    used.add(property);
    const from = Math.floor(random() * 3);
    const to = from + 1 + Math.floor(random() * 3);
    frames.push(`${property}: '0% ${from}, 100% ${to}'`);
  }
  if (!frames.length) frames.push("opacity: '0% 0, 100% 1'");

  const chosen = [];
  for (const def of settings()) {
    if (random() > 0.28) continue;
    const make = VALUES[def.type];
    /** An unknown TYPE fails loudly rather than being skipped: a skipped setting is a hole in the
     *  corpus that reports as a pass. */
    assert.ok(make, `no fuzz values for setting type '${def.type}' (${def.key})`);
    chosen.push(`${def.key}: ${make(def, random)}`);
  }
  return `{ keyframes: { ${frames.join(', ')} }${chosen.length ? ', ' + chosen.join(', ') : ''} }`;
};

/** Every rule the MARKER keys, with the marker blanked so the comparison is about the rules.
 *  Checked against the object rather than trusted — the sibling suite's first draft named only the
 *  seek-mode rules and reported a real mismatch as identical CSS. */
const RULE_FIELDS = ['elementRule', 'armedRule', 'activeRule', 'noJsRule', 'reducedRule', 'nativeRule'];

const signatureOf = (generated) => {
  const escaped = Object.entries(generated)
    .filter(([key, value]) => typeof value === 'string' && value.includes('{') && !RULE_FIELDS.includes(key))
    .map(([key]) => key);
  assert.deepEqual(escaped, [], 'a CSS rule field exists that this comparison does not cover');
  const rules = [...RULE_FIELDS.map((key) => generated[key]), ...generated.segments.map((s) => s.media)];
  return rules.join('\0').replaceAll(generated.hash, '');
};

test('a marker names the same CSS, or different CSS gets a different marker', () => {
  const cssByHash = new Map();
  const hashByCss = new Map();
  let generatedCount = 0;
  let attempted = 0;

  for (const seed of SEEDS) {
    const random = rng(seed);
    for (let i = 0; i < SHAPES_PER_SEED; i++) {
      const attribute = shapeFor(random);
      attempted++;
      const element = dom.window.document.createElement('div');
      const generated = fromAttribute(element, attribute);
      /** Null is legitimate — a shape outside the generated path's scope routes to the old one. */
      if (!generated) continue;
      generatedCount++;

      const signature = signatureOf(generated);
      const seenCss = cssByHash.get(generated.hash);
      if (seenCss === undefined) cssByHash.set(generated.hash, { signature, attribute });
      else {
        assert.equal(signature, seenCss.signature,
          `seed ${seed}: two shapes share the marker ${generated.hash} but generate different CSS, ` +
            `so the second is refused and its elements go unanimated.\n  A: ${seenCss.attribute}\n  B: ${attribute}`);
      }

      const seenHash = hashByCss.get(signature);
      if (seenHash === undefined) hashByCss.set(signature, { hash: generated.hash, attribute });
      else {
        assert.equal(generated.hash, seenHash.hash,
          `seed ${seed}: two shapes generate identical CSS under different markers, so the same ` +
            `rules are inserted twice.\n  A: ${seenHash.attribute}\n  B: ${attribute}`);
      }
    }
  }

  /**
   * The controls, without which a generator that produced one degenerate shape forever would pass
   * this suite perfectly.
   */
  assert.equal(attempted, SEEDS.length * SHAPES_PER_SEED, 'every shape must have been attempted');
  assert.ok(generatedCount > attempted * 0.5,
    `NON-ZERO CONTROL: only ${generatedCount} of ${attempted} shapes generated CSS at all — the ` +
      'generator is producing shapes the generated path declines, so this suite is mostly idling');
  assert.ok(cssByHash.size > 50,
    `NON-ZERO CONTROL: only ${cssByHash.size} distinct markers across ${generatedCount} shapes — ` +
      'the corpus is not varied enough for the grouping above to have tested anything');
});
