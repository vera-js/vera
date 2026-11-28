/**
 * The motion vocabulary modules, wired: paint, path, sequence,
 * split. Its own file because wiring is module state and the base motion
 * suite asserts the UNWIRED answers (the pack-unwired
 * refusal) — one process each, no bleed.
 *
 * jsdom notes: `CSS` is deliberately NOT exposed, so paint's
 * `CSS.supports` guard skips and the accept path is testable; canvas has no
 * 2D context here, which makes sequence's whole validation chain observable
 * through its final refusal.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'HTMLCanvasElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent',
  'MutationObserver', 'CSSStyleSheet', 'getComputedStyle']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, motion, presets, paint, path, sequence, split, settled, rejections } =
  await load('directives');
wireDirectives([motion, presets, paint, path, sequence, split]);

const doc = dom.window.document;
const frame = () => new Promise((r) => dom.window.requestAnimationFrame(() => r()));
const mount = async (html) => {
  const host = doc.createElement('div');
  host.innerHTML = html;
  doc.body.appendChild(host);
  await settled();
  await frame();
  await frame();
  return host;
};

test('a per-property ease is accepted with NOTHING wired for it — the browser is the solver', async () => {
  const host = await mount(
    `<div data-vd-motion="{ keyframes: { opacity: { frames: '0% 0, 100% 1', ease: 'ease-in' } }, ease: 'ease-out' }">x</div>`);
  const el = host.querySelector('div');
  /** The easings pack is RETIRED (the sweep): no module, no wiring step, no refusal. */
  assert.equal(rejections(el).length, 0, 'both ease slots accepted');
  /** Since easing groups this shape GENERATES — the browser is the solver, so the surface is the
   *  marker and the variable, not an inline filter (jsdom evaluates no CSS animation). */
  assert.match(el.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'rides the generated path');
  host.remove();
  await settled();
});

test('paint wired: authored values are TEXT keyframes now — the browser blends them (8c)', async () => {
  const host = await mount(
    `<div data-vd-motion="{ keyframes: { background: '0% red, 100% blue' } }">x</div>`);
  const el = host.querySelector('div');
  /** The slot-and-step machinery is gone: the authored strings land in the generated rule at
   *  their authored stops and interpolation is the engine's own (value-level blend claims are
   *  browser truth). jsdom's honest surface is the marker and the rule text. */
  assert.match(el.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'paint rides the generated path');
  const css = [...doc.querySelectorAll('style[data-vm-sheet="motion"]')].map((n) => n.textContent).join('\n');
  assert.match(css, /background: red/, 'the authored start, verbatim');
  assert.match(css, /background: blue/, 'the authored end, verbatim');
  assert.equal(rejections(el).length, 0);
  host.remove();
  await settled();
});

test('paint refuses the image-sourcing family even where CSS.supports is absent', async () => {
  const host = await mount(
    `<div data-vd-motion="{ keyframes: { background: '0% red, 100% image-set(&quot;https://evil.test/x&quot; 1x)' } }">x</div>`);
  const el = host.querySelector('div');
  assert.ok(rejections(el).some((r) => r.code === 'motion-bad-value'), 'the fetching value was refused');

  /**
   * **The whole list goes, not just the offending entry.** This used to assert that the clean
   * `red` keyframe survived alone; under the malformed-entry rule nothing from a refused list
   * reaches CSS, which serves this test's actual purpose — keeping a fetching value out of any
   * sheet — more strongly rather than less.
   */
  const css = [...doc.querySelectorAll('style[data-vm-sheet="motion"]')].map((n) => n.textContent).join('\n');
  assert.ok(!css.includes('image-set'), 'the refused value is nowhere in any sheet');
  assert.ok(!/background:\s*red/.test(css), 'and neither is the rest of the list it came from');
  host.remove();
  await settled();
});

test('paint refuses a CSS escape: both spellings of url( are refused, the controls reach the sheet', async () => {
  /**
   * CSS decodes an escape inside a function name before it parses, so `u\72l(…)` and `\75 rl(…)` are `url(…)` that
   * the name test cannot see, and a real engine's `CSS.supports` accepts them (the browser row asserts that). Paint
   * refuses any backslash. The controls show the sheet is read: without them an empty sheet passes every refusal.
   */
  for (const value of ['blue', 'linear-gradient(red, blue)']) {
    const host = await mount(`<div data-vd-motion="{ keyframes: { background: '0% ${value}, 100% red' } }">x</div>`);
    const css = [...doc.querySelectorAll('style[data-vm-sheet="motion"]')].map((n) => n.textContent).join('\n');
    assert.equal(rejections(host.querySelector('div')).length, 0, `CONTROL ${value}: accepted`);
    assert.ok(css.includes(`background: ${value}`), `CONTROL ${value}: reaches the sheet`);
    host.remove();
    await settled();
  }
  for (const value of ['u\\72l(https://evil.test/b.png)', '\\75 rl(https://evil.test/c.png)', 'src(&quot;https://evil.test/d.png&quot;)']) {
    const host = await mount(`<div data-vd-motion="{ keyframes: { background: '0% ${value}, 100% red' } }">x</div>`);
    const css = [...doc.querySelectorAll('style[data-vm-sheet="motion"]')].map((n) => n.textContent).join('\n');
    assert.ok(rejections(host.querySelector('div')).some((r) => r.code === 'motion-bad-value'), `${value}: refused`);
    assert.ok(!css.includes('evil.test') && !css.includes('\\'), `${value}: nowhere in any sheet`);
    host.remove();
    await settled();
  }
});

test('CONTROL: a clean paint list does reach the sheet', async () => {
  /**
   * Without this the assertions above are satisfied by an empty sheet — which is exactly what a
   * broken paint pack, or a mount that never rendered, would also produce.
   */
  const host = await mount(
    `<div data-vd-motion="{ keyframes: { background: '0% red, 100% blue' } }">x</div>`);
  const css = [...doc.querySelectorAll('style[data-vm-sheet="motion"]')].map((n) => n.textContent).join('\n');
  assert.match(css, /background:\s*red/, 'a list with nothing wrong in it emits');
  host.remove();
  await settled();
});

test('path GENERATES since 8b — setup still resolves the offset-path at activation', async () => {
  const host = await mount(`
    <svg><path id="curve" d="M 0 0 C 10 10, 20 10, 30 0"></path></svg>
    <div data-vd-motion="{ keyframes: { path: '0% 0, 100% 100' }, path-selector: '#curve' }">x</div>`);
  const el = host.querySelector('div');
  assert.match(el.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'offset-distance rides the generated path');
  assert.ok(el.style.getPropertyValue('offset-path').includes('path('), 'while setup wrote the path inline');
  assert.equal(rejections(el).length, 0);
  host.remove();
  await settled();
});

test('path wired: a selector matching nothing is refused with which way it failed', async () => {
  const host = await mount(
    `<div data-vd-motion="{ keyframes: { path: '0% 0, 100% 100' }, path-selector: '#nope' }">x</div>`);
  const reasons = rejections(host.querySelector('div'));
  assert.ok(reasons.some((r) => r.code === 'motion-path-selector-bad'), 'refused');
  if (!isProduction) assert.ok(reasons.some((r) => /matched no element/.test(r.message)));
  host.remove();
  await settled();
});

test('path without path-selector says so instead of traveling along nothing', async () => {
  const host = await mount(`<div data-vd-motion="{ keyframes: { path: '0% 0, 100% 100' } }">x</div>`);
  const reasons = rejections(host.querySelector('div'));
  assert.ok(reasons.some((r) => r.code === 'motion-path-no-selector'));
  if (!isProduction) assert.ok(reasons.some((r) => /needs path-selector/.test(r.message)));
  host.remove();
  await settled();
});

test('sequence wired: the whole validation chain runs — a real canvas fails at the 2D context here', async () => {
  /** The stage-6 shape: sequence is a TICK consumer — no `frame` keyframes key, the attribute
   *  names the pack's registered tick and the frame-* settings configure it. */
  const host = await mount(
    `<canvas data-vd-motion="{ function: 'sequence', scroll: '100%, 0%', frame-url: '/seq/', frame-count: 10 }"></canvas>`);
  const el = host.querySelector('canvas');
  const reasons = rejections(el);
  /** url passed policy, count parsed — jsdom's context-less canvas is the stop. */
  assert.ok(reasons.some((r) => r.code === 'motion-sequence-context'), JSON.stringify(reasons));
  if (!isProduction) assert.ok(reasons.some((r) => /no 2D context/.test(r.message)), 'reached createSequence');
  host.remove();
  await settled();
});

test('sequence: the tick on a non-canvas is the first refusal', async () => {
  const host = await mount(
    `<div data-vd-motion="{ function: 'sequence', scroll: '100%, 0%', frame-url: '/seq/', frame-count: 10 }">x</div>`);
  const reasons = rejections(host.querySelector('div'));
  assert.ok(reasons.some((r) => r.code === 'motion-sequence-canvas'));
  if (!isProduction) assert.ok(reasons.some((r) => /needs a <canvas>/.test(r.message)));
  host.remove();
  await settled();
});

test('sequence: a canvas from ANOTHER realm (an iframe, a popped-out window) is a canvas, not the non-canvas refusal', async () => {
  /** A second JSDOM is a second realm: its canvas is an instance of ITS HTMLCanvasElement, never this page's. */
  const other = new JSDOM('<!doctype html><body></body>').window.document;
  const host = doc.createElement('div');
  const canvas = other.createElement('canvas');
  canvas.setAttribute('data-vd-motion', "{ function: 'sequence', scroll: '100%, 0%', frame-url: '/seq/', frame-count: 10 }");
  host.append(canvas);
  doc.body.appendChild(host);
  assert.equal(canvas instanceof dom.window.HTMLCanvasElement, false, 'CONTROL: the canvas really is from another realm');
  await settled();
  await frame();
  await frame();
  const reasons = rejections(canvas);
  assert.ok(!reasons.some((r) => r.code === 'motion-sequence-canvas'), `read as a canvas: ${JSON.stringify(reasons)}`);
  /** As for this realm's canvas above: jsdom's context-less canvas is the stop, so the chain reached it. */
  assert.ok(reasons.some((r) => r.code === 'motion-sequence-context'), JSON.stringify(reasons));
  host.remove();
  await settled();
});

test('sequence: a cross-origin frame-url is refused by the default policy', async () => {
  const host = await mount(
    `<canvas data-vd-motion="{ function: 'sequence', scroll: '100%, 0%', frame-url: 'https://cdn.example/seq/', frame-count: 10 }"></canvas>`);
  const reasons = rejections(host.querySelector('canvas'));
  assert.ok(reasons.some((r) => r.code === 'motion-sequence-url'), 'same-origin unless the FACTORY allows');
  if (!isProduction) assert.ok(reasons.some((r) => /https:\/\/cdn\.example\/seq\/" is missing or not permitted/.test(r.message)), 'names the refused URL');
  host.remove();
  await settled();
});

test('split by words: pieces inherit the motion minus stagger, the sentence survives hidden', async () => {
  const host = await mount(
    `<p data-vd-split="words" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, stagger: '10%' }">quick brown fox</p>`);
  const p = host.querySelector('p');
  const pieces = [...p.querySelectorAll('[data-vd-motion]')];
  assert.equal(pieces.length, 3, 'three words, three pieces');
  for (const piece of pieces) {
    assert.equal(piece.getAttribute('aria-hidden'), 'true');
    assert.match(piece.getAttribute('data-vd-motion'), /opacity/, 'the animation traveled');
    assert.doesNotMatch(piece.getAttribute('data-vd-motion'), /stagger/, 'the stagger stayed on the host');
    /** Pieces inherit the host's STAGGER offset, and stagger gates to the old path until
     *  stage 5 — so the old inline surface is the correct instrument here, on purpose. */
    /** Staggered pieces GENERATE since 8a — the surface is the marker (jsdom evaluates no CSS
     *  animation), and every piece shares one identity because the offset is a per-element var. */
    assert.match(piece.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'each piece rides the generated path');
  }
  /**
   * THE CASCADE, observed on the 8a surface: the offset is a per-element VAR now, so "the pieces
   * sit at different points" is the offsets differing — index x 10% — while every piece shares
   * one rule identity. Value-level truth (computed filter differing per piece) is the browser
   * parity suite's claim since the flip.
   */
  const offsets = pieces.map((piece) => piece.style.getPropertyValue('--vm-so'));
  assert.equal(new Set(offsets).size, pieces.length,
    `each piece carries its own offset: ${offsets.join(' | ')}`);
  assert.equal(new Set(pieces.map((piece) => piece.getAttribute('data-vm-motion'))).size, 1,
    'while all pieces share ONE rule identity — the var is what varies');
  assert.match(p.textContent, /quick brown fox/, 'the readable sentence survives');
  const copy = [...p.querySelectorAll('span')].find((span) => !span.hasAttribute('aria-hidden'));
  assert.ok(copy && /quick brown fox/.test(copy.textContent), 'as the visually-hidden copy');
  host.remove();
  await settled();
});

test('split refuses nested markup and comments by name, and leaves the text alone', async () => {
  const host = await mount(
    `<p id="m" data-vd-split="words" data-vd-motion="fade">has <strong>bold</strong></p>
     <p id="c" data-vd-split="chars" data-vd-motion="fade">has <!-- anchor --> comment</p>`);
  /** Two codes, not one with the word as an argument: the word WAS the prose, so passing it kept
   *  the strings in the production bundle the diagnostics table exists to empty. */
  for (const [id, kind, code] of [['m', 'nested markup', 'split-has-markup'], ['c', 'comments', 'split-has-comments']]) {
    const p = host.querySelector(`#${id}`);
    const reasons = rejections(p);
    assert.ok(reasons.some((r) => r.code === code), `${id} refused`);
    if (!isProduction) assert.ok(reasons.some((r) => r.message.includes(kind)), `named ${kind}`);
    assert.equal(p.querySelectorAll('span').length, 0, 'nothing was rewritten');
  }
  host.remove();
  await settled();
});

test('split teardown puts the original text back exactly', async () => {
  const host = await mount(
    `<p data-vd-split="chars" data-vd-motion="fade">abc</p>`);
  const p = host.querySelector('p');
  assert.ok(p.querySelectorAll('[data-vd-motion]').length >= 3, 'split happened');
  p.removeAttribute('data-vd-split');
  await settled();
  assert.equal(p.textContent, 'abc', 'the engine teardown restored the sentence');
  host.remove();
  await settled();
});

test('a split container does not animate as a block — its value is the template', async () => {
  const host = await mount(
    `<p data-vd-split="words" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' } }">one two</p>`);
  const p = host.querySelector('p');
  assert.equal(p.style.filter, '', 'the container itself carries no animation style');
  host.remove();
  await settled();
});

/**
 * **The multi-token retry path spreads too**, and nothing else reaches it.
 *
 * A positionless value only takes the `!hasPosition` branch when it is a SINGLE token — any
 * whitespace commits the entry to the position branch, which then fails to parse a position and
 * retries the whole entry as a value. So `shadow: '0 2px 8px …'` arrives at the spread through a
 * different door from `opacity: '0, 1'`, and the all-bare rule has to hold on both.
 *
 * It needs the paint pack wired, which is why it lives here rather than beside the other
 * `'0, 1'` cases — `shadow` refuses with `motion-pack-unwired` on its own.
 */
test('an all-bare list of MULTI-TOKEN values spreads, through the retry path', async () => {
  const host = await mount(
    `<div data-vd-motion="{ keyframes: { shadow: '0 2px 8px #0003, 0 1px 2px #0002' } }">x</div>`);
  const el = host.querySelector('div');
  assert.deepEqual(
    rejections(el).filter((r) => r.code === 'motion-duplicate-position'), [],
    'two multi-token values are from→to, not two stops at 100%');
  assert.ok(el.hasAttribute('data-vm-motion'), 'and the element resolves');
});

test('CONTROL: the retry path is the one being taken', async () => {
  /**
   * Without this, the test above passes on a `shadow` the parser never read as multi-token — the
   * refusal would simply be absent for the wrong reason. A LONE multi-token value has to land at
   * 100%, which only the retry branch does.
   */
  const host = await mount(
    `<div data-vd-motion="{ keyframes: { shadow: '0 2px 8px #0003' } }">x</div>`);
  const el = host.querySelector('div');
  assert.deepEqual(rejections(el).filter((r) => r.code === 'motion-bad-position'), [],
    'a multi-token value is read WHOLE, not refused as a bad position');
  assert.ok(el.hasAttribute('data-vm-motion'), 'the lone multi-token value resolves');
});
