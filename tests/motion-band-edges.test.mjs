/**
 * Width-band edges, both engines' contract: `docs/motion-spec/fixtures/motion-band-merge.json` (omni-contributed, adopted
 * byte for byte). A band [a-b] covers a <= w < b + 1, in the resize path's merge and in the generated @media query alike, so
 * a fractional width (767.5 on a zoomed or high-DPR page) is in exactly one band; a band over every width is `@media all`.
 * Every case runs through vera's own code: `mergeBandsForWidth` (the merge), generation's segments (the queries), and the
 * segments again for which one a width resolves to.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<body><div id="x">r</div></body>', { pretendToBeVisual: true, url: 'https://x.test/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Event',
  'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'location', 'history', 'getComputedStyle']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { parseMotion, writePath: { generateSimple, mergeBandsForWidth } } = await load('motion/internal');
const fixture = JSON.parse(readFileSync(new URL('../docs/motion-spec/fixtures/motion-band-merge.json', import.meta.url), 'utf8'));

test('the fixture holds every case both engines agreed (exact counts)', () => {
  assert.equal(fixture.merge.length, 8);
  assert.equal(fixture.segments.length, 5);
  assert.equal(fixture.resolve.length, 3);
});

const frame = ([position, positionUnit, value]) => ({ position, positionUnit, value, unit: '' });
const triple = (k) => [k.position, k.positionUnit, k.value];
const band = (b) => ({ min: b.min, max: b.max ?? Infinity, keyframes: (b.keyframes ?? []).map(frame) });

for (const c of fixture.merge) {
  test(`merge: ${c.name}`, () => {
    const bands = c.bands.map(band);
    for (const [w, want] of Object.entries(c.at)) {
      assert.deepEqual(mergeBandsForWidth(c.base.map(frame), bands, Number(w)).map(triple), want, `at width ${w}`);
    }
  });
}

/** The segments generation writes for these bands: one opacity animation, each band its own distinct end value. */
const segmentsFor = (bands) => {
  const spell = (b, i) => `${b.max === null ? `[${b.min}+]` : `[${b.min}-${b.max}]`}: 0% 0.${i + 1}, 100% 0.${i + 5}`;
  const raw = `{ keyframes: { opacity: '0% 0, 100% 1${bands.map((b, i) => `; ${spell(b, i)}`).join('')}' } }`;
  const parsed = parseMotion(document.getElementById('x'), raw, { rejected: [], dropped: [], windowSize: { width: 900, height: 800 } });
  assert.deepEqual(parsed.rejected, [], `${raw} parses clean`);
  const generated = generateSimple(parsed);
  assert.ok(generated, `${raw} generates`);
  return generated.segments.map((s) => [s.min, Number.isFinite(s.max) ? s.max : null, /^@media (.*?) \{/.exec(s.media)?.[1]]);
};

for (const c of fixture.segments) {
  test(`segments: ${c.name}`, () => assert.deepEqual(segmentsFor(c.bands), c.segments));
}

for (const c of fixture.resolve) {
  test(`resolve: ${c.name}`, () => {
    const segments = segmentsFor(c.bands);
    for (const [w, want] of Object.entries(c.at)) {
      const width = Number(w);
      const hits = segments.flatMap(([min, max], i) => (width >= min && width < (max ?? Infinity) + 1 ? [i] : []));
      assert.deepEqual(hits, [want], `width ${w} is in exactly segment ${want}`);
    }
  });
}
