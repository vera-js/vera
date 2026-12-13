/**
 * Width-band edges (omni's §29, 2026-12-13): a band's segment is half-open, [min, max + 1), in the @media query and in the
 * resize path's merge alike, so a fractional width between one band's max and the next band's min (767.5) belongs to the
 * lower band; and a band covering every width writes `@media all`, not an empty (invalid) query.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<body><div id="x">r</div></body>', { pretendToBeVisual: true, url: 'https://x.test/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Event',
  'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'location', 'history', 'getComputedStyle']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { parseMotion, writePath: { generateSimple, mergeBandsForWidth } } = await load('motion/internal');
const ctx = () => ({ rejected: [], dropped: [], windowSize: { width: 900, height: 800 } });
const generate = (raw) => {
  const parsed = parseMotion(document.getElementById('x'), raw, ctx());
  assert.deepEqual(parsed.rejected, [], `${raw} parses clean`);
  const generated = generateSimple(parsed);
  assert.ok(generated, `${raw} generates`);
  return { parsed, generated };
};
const queries = (generated) => generated.segments.map((s) => /^@media (.*?) \{/.exec(s.media)?.[1]);

test('two adjacent bands: half-open range queries, the next one begins at max + 1', () => {
  const { generated } = generate("{ keyframes: { opacity: '0% 0, 100% 1; [0-767]: 0% 0.2, 100% 0.8; [768-1023]: 0% 0.4, 100% 0.6' } }");
  assert.deepEqual(queries(generated), ['(width < 768px)', '(width >= 768px) and (width < 1024px)']);
});

test('a band covering every width is `@media all`, never an empty query', () => {
  const { generated } = generate("{ keyframes: { opacity: '0% 0, 100% 1; [0+]: 0% 0.3, 100% 0.7' } }");
  assert.deepEqual(queries(generated), ['all']);
  for (const segment of generated.segments) assert.doesNotMatch(segment.media, /@media\s+\{/, 'no empty query');
});

test('the merge agrees with the query at a fractional width: 767.5 is the lower band, 1023.5 the upper', () => {
  const { parsed } = generate("{ keyframes: { opacity: '0% 0, 100% 1; [0-767]: 0% 0.2, 100% 0.8; [768-1023]: 0% 0.4, 100% 0.6' } }");
  const [animation] = parsed.animations;
  const at = (w) => mergeBandsForWidth(animation.keyframes, animation.bands, w).map((k) => `${k.position}${k.positionUnit}:${k.value}`);
  const base = at(2000), low = at(700), high = at(900);
  assert.notDeepEqual(low, base, 'CONTROL: the lower band changes the list');
  assert.notDeepEqual(high, low, 'CONTROL: the two bands differ');
  assert.deepEqual(at(767.5), low, '767.5 is in [0, 768): the lower band');
  assert.deepEqual(at(1023.5), high, '1023.5 is in [768, 1024): the upper band');
  assert.deepEqual(at(1024), base, '1024 is past both: the base list');
});
