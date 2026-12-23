/**
 * The shared fixture `docs/motion-spec/fixtures/motion-longhand-split.json`, every arm: misaligned stops under one
 * non-linear ease on a composite property split per transform longhand (each entry keeps the curve exactly), and what
 * cannot split runs linear with `motion-ease-misaligned` naming the dropped curve. Omni runs the same arms.
 *
 * Each arm is asserted through generation (the entries, in order: the properties each writes, its timing function)
 * and through the server render, the same code+args a client activation reports.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<body><div id="x">r</div></body>', { pretendToBeVisual: true, url: 'https://x.test/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet',
  'location', 'history', 'getComputedStyle']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { parseMotion, writePath: { generateSimple } } = await load('motion/internal');
const { renderMotion } = await load('motion/ssr');

const { arms } = JSON.parse(readFileSync(new URL('../docs/motion-spec/fixtures/motion-longhand-split.json', import.meta.url), 'utf8'));
const ctx = () => ({ rejected: [], dropped: [], windowSize: { width: 900, height: 800 } });

/** The properties one entry writes, read from its first keyframe's declarations. */
const writes = (rule) => {
  const first = rule.match(/\{ [\d.]+% \{ ([^}]*) \}/);
  assert.ok(first, `a keyframe in ${rule}`);
  return first[1].split('; ').map((d) => d.slice(0, d.indexOf(':')));
};

test('the fixture holds every arm the two engines agreed (a floor, and the names are unique)', () => {
  assert.equal(arms.length, 4);
  assert.equal(new Set(arms.map((a) => a.name)).size, arms.length);
});

for (const arm of arms) {
  test(`${arm.name}: the entries and the dropped curves`, () => {
    const parsed = parseMotion(document.getElementById('x'), arm.raw, ctx());
    assert.deepEqual(parsed.rejected, [], 'the value itself parses clean');
    const generated = generateSimple(parsed);
    assert.ok(generated, 'it generates: nothing is dropped as motion-inexpressible');
    assert.deepEqual(generated.groups.map((g) => [writes(g.rule), g.ease]), arm.groups);
    assert.deepEqual((generated.misaligned ?? []).map((where) => ({ code: 'motion-ease-misaligned', where })),
      arm.rejected);
  });

  test(`${arm.name}: the server render reports the same places`, () => {
    const page = new JSDOM(`<body><div data-vd-motion="${arm.raw}">x</div></body>`, { url: 'https://x.test/' });
    const report = renderMotion(page.window.document);
    assert.equal(report.rendered, 1, 'the CONTROL: the element rendered');
    assert.deepEqual(report.problems.filter((p) => p.code === 'motion-ease-misaligned'),
      arm.rejected.map((r) => ({ code: r.code, args: [r.where] })));
  });
}

test('an exact split moves no existing hash: an aligned transform keeps its one `transform` entry', () => {
  const generated = generateSimple(parseMotion(document.getElementById('x'),
    "{ keyframes: { translate-y: '0% 40px, 100% 0px', scale: '0% 0.9, 100% 1' }, ease: 'ease-out' }", ctx()));
  assert.deepEqual(generated.groups.map((g) => [writes(g.rule), g.ease]), [[['transform'], 'ease-out']]);
  assert.equal(generated.misaligned, undefined, 'nothing dropped, no field');
});

/**
 * **Stops that misalign inside a width band alone**: that width runs linear and the curve is named as dropped; the base keeps
 * its curve. CONTROL: the same band with aligned stops switches the names only, and names nothing.
 */
test('a band whose stops misalign runs linear at its own width, and the base keeps its curve', () => {
  const of = (band) => generateSimple(parseMotion(document.getElementById('x'),
    `{ keyframes: { translate-x: '0% 40px, 100% 0px; [0-500]: ${band}', translate-y: '0% 9px, 100% 0px' }, ease: 'ease-in' }`, ctx()));
  const aligned = of('0% 80px, 100% 0px');
  assert.deepEqual([aligned.misaligned, aligned.segments.length], [undefined, 1], 'CONTROL');
  assert.doesNotMatch(aligned.segments[0].media, /timing-function/, 'CONTROL: the names alone');

  const lone = of('0% 80px, 50% 10px, 100% 0px');
  assert.ok(lone, 'it generates');
  assert.deepEqual(lone.misaligned, ['ease']);
  assert.deepEqual(lone.groups.map((g) => g.ease), ['ease-in'], 'the base keeps its curve');
  assert.match(lone.segments[0].media, /^@media \(width < 501px\) \{ .* animation-timing-function: linear; \} \}$/);
  assert.match(lone.segments[0].rules[0].rule, /50% \{ transform: [^}]*10px/, 'and that width has the stop between');
});
