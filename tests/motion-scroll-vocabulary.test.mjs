/**
 * **The vocabulary packs on the scroll driver** (`@verajs/motion/paint`, `/path`, `/sequence`): the retired motion
 * pack's vocabulary suite (`directives-motion-vocabulary`), carried over with its claims unchanged. Every value says
 * `play: 'scroll'`, how the lean host picks this driver. The packs are wired AFTER the driver (the env wires host and
 * scroll first), so every row also shows a late pack reaching the runtime through the kernel's seam.
 *
 * Not carried here: the pack's `split` rows. `split` is a directive of its own and its own piece.
 *
 * jsdom notes: `CSS` is deliberately NOT exposed, so paint's `CSS.supports` guard skips and the accept path is
 * testable; canvas has no 2D context here, which makes sequence's whole validation chain observable through its final
 * refusal.
 */
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import test from 'node:test';
import { isProduction, load } from './dist.mjs';
import { capture, codeOf, dom, mount as place, rejections, settled, sheetText, wireDirectives } from './motion-scroll-env.mjs';

const { paint } = await load('motion/paint');
const { path } = await load('motion/path');
const { sequence } = await load('motion/sequence');
const late = await capture(() => wireDirectives([paint, path, sequence]));

const doc = dom.window.document;
const mount = (html) => place(html);
const frame = () => new Promise((r) => dom.window.requestAnimationFrame(() => r()));

test('CONTROL: the packs wired after the driver printed nothing', () => {
  assert.deepEqual(late.lines, [], `${late.lines}`);
});

test('a per-property ease is accepted with NOTHING wired for it — the browser is the solver', async () => {
  const host = await mount(
    `<div data-vd-motion="{ play: 'scroll', keyframes: { opacity: { frames: '0% 0, 100% 1', ease: 'ease-in' } }, ease: 'ease-out' }">x</div>`);
  const el = host.querySelector('div');
  /** The easings pack is RETIRED (the sweep): no module, no wiring step, no refusal. */
  assert.equal(rejections(el).length, 0, 'both ease slots accepted');
  /** Since easing groups this shape GENERATES — the browser is the solver, so the surface is the
   *  marker and the variable, not an inline filter (jsdom evaluates no CSS animation). */
  assert.match(el.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'rides the generated path');
  host.remove();
  await settled();
});

test('paint wired: authored values are TEXT keyframes now — the browser blends them', async () => {
  const host = await mount(
    `<div data-vd-motion="{ play: 'scroll', keyframes: { background: '0% red, 100% blue' } }">x</div>`);
  const el = host.querySelector('div');
  /** The slot-and-step machinery is gone: the authored strings land in the generated rule at
   *  their authored stops and interpolation is the engine's own (value-level blend claims are
   *  browser truth). jsdom's honest surface is the marker and the rule text. */
  assert.match(el.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'paint rides the generated path');
  const css = sheetText();
  assert.match(css, /background: red/, 'the authored start, verbatim');
  assert.match(css, /background: blue/, 'the authored end, verbatim');
  assert.equal(rejections(el).length, 0);
  host.remove();
  await settled();
});

test('paint refuses the image-sourcing family even where CSS.supports is absent', async () => {
  const host = await mount(
    `<div data-vd-motion="{ play: 'scroll', keyframes: { background: '0% red, 100% image-set(&quot;https://evil.test/x&quot; 1x)' } }">x</div>`);
  const el = host.querySelector('div');
  assert.ok(rejections(el).some((r) => r.code === 'motion-bad-value'), 'the fetching value was refused');

  /**
   * **The whole list goes, not just the offending entry.** This used to assert that the clean
   * `red` keyframe survived alone; under the malformed-entry rule nothing from a refused list
   * reaches CSS, which serves this test's actual purpose — keeping a fetching value out of any
   * sheet — more strongly rather than less.
   */
  const css = sheetText();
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
    const host = await mount(`<div data-vd-motion="{ play: 'scroll', keyframes: { background: '0% ${value}, 100% red' } }">x</div>`);
    const css = sheetText();
    assert.equal(rejections(host.querySelector('div')).length, 0, `CONTROL ${value}: accepted`);
    assert.ok(css.includes(`background: ${value}`), `CONTROL ${value}: reaches the sheet`);
    host.remove();
    await settled();
  }
  for (const value of ['u\\72l(https://evil.test/b.png)', '\\75 rl(https://evil.test/c.png)', 'src(&quot;https://evil.test/d.png&quot;)']) {
    const host = await mount(`<div data-vd-motion="{ play: 'scroll', keyframes: { background: '0% ${value}, 100% red' } }">x</div>`);
    const css = sheetText();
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
    `<div data-vd-motion="{ play: 'scroll', keyframes: { background: '0% red, 100% blue' } }">x</div>`);
  const css = sheetText();
  assert.match(css, /background:\s*red/, 'a list with nothing wrong in it emits');
  host.remove();
  await settled();
});

test('path GENERATES since 8b — setup still resolves the offset-path at activation', async () => {
  const host = await mount(`
    <svg><path id="curve" d="M 0 0 C 10 10, 20 10, 30 0"></path></svg>
    <div data-vd-motion="{ play: 'scroll', keyframes: { path: '0% 0, 100% 100' }, path-selector: '#curve' }">x</div>`);
  const el = host.querySelector('div');
  assert.match(el.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'offset-distance rides the generated path');
  assert.ok(el.style.getPropertyValue('offset-path').includes('path('), 'while setup wrote the path inline');
  assert.equal(rejections(el).length, 0);
  host.remove();
  await settled();
});

test('path wired: a selector matching nothing is refused with which way it failed', async () => {
  const host = await mount(
    `<div data-vd-motion="{ play: 'scroll', keyframes: { path: '0% 0, 100% 100' }, path-selector: '#nope' }">x</div>`);
  const reasons = rejections(host.querySelector('div'));
  assert.ok(reasons.some((r) => r.code === 'motion-path-selector-bad'), 'refused');
  if (!isProduction) assert.ok(reasons.some((r) => /matched no element/.test(r.line)));
  host.remove();
  await settled();
});

test('path without path-selector says so instead of traveling along nothing', async () => {
  const host = await mount(`<div data-vd-motion="{ play: 'scroll', keyframes: { path: '0% 0, 100% 100' } }">x</div>`);
  const reasons = rejections(host.querySelector('div'));
  assert.ok(reasons.some((r) => r.code === 'motion-path-no-selector'));
  if (!isProduction) assert.ok(reasons.some((r) => /needs path-selector/.test(r.line)));
  host.remove();
  await settled();
});

test('sequence wired: the whole validation chain runs — a real canvas fails at the 2D context here', async () => {
  /** The stage-6 shape: sequence is a TICK consumer — no `frame` keyframes key, the attribute
   *  names the pack's registered tick and the frame-* settings configure it. */
  const host = await mount(
    `<canvas data-vd-motion="{ play: 'scroll', function: 'sequence', scroll: '100%, 0%', frame-url: '/seq/', frame-count: 10 }"></canvas>`);
  const el = host.querySelector('canvas');
  const reasons = rejections(el);
  /** url passed policy, count parsed — jsdom's context-less canvas is the stop. */
  assert.ok(reasons.some((r) => r.code === 'motion-sequence-context'), JSON.stringify(reasons));
  if (!isProduction) assert.ok(reasons.some((r) => /no 2D context/.test(r.line)), 'reached createSequence');
  host.remove();
  await settled();
});

test('sequence: the tick on a non-canvas is the first refusal', async () => {
  const host = await mount(
    `<div data-vd-motion="{ play: 'scroll', function: 'sequence', scroll: '100%, 0%', frame-url: '/seq/', frame-count: 10 }">x</div>`);
  const reasons = rejections(host.querySelector('div'));
  assert.ok(reasons.some((r) => r.code === 'motion-sequence-canvas'));
  if (!isProduction) assert.ok(reasons.some((r) => /needs a <canvas>/.test(r.line)));
  host.remove();
  await settled();
});

test('sequence: a canvas from ANOTHER realm (an iframe, a popped-out window) is a canvas, not the non-canvas refusal', async () => {
  /** A second JSDOM is a second realm: its canvas is an instance of ITS HTMLCanvasElement, never this page's. */
  const other = new JSDOM('<!doctype html><body></body>').window.document;
  const host = doc.createElement('div');
  const canvas = other.createElement('canvas');
  canvas.setAttribute('data-vd-motion', "{ play: 'scroll', function: 'sequence', scroll: '100%, 0%', frame-url: '/seq/', frame-count: 10 }");
  host.append(canvas);
  assert.equal(canvas instanceof dom.window.HTMLCanvasElement, false, 'CONTROL: the canvas really is from another realm');
  const { lines } = await capture(async () => {
    doc.body.appendChild(host);
    await settled();
    await frame();
    await frame();
  });
  const reasons = lines.map((line) => ({ code: codeOf(line), line }));
  assert.ok(!reasons.some((r) => r.code === 'motion-sequence-canvas'), `read as a canvas: ${JSON.stringify(reasons)}`);
  /** As for this realm's canvas above: jsdom's context-less canvas is the stop, so the chain reached it. */
  assert.ok(reasons.some((r) => r.code === 'motion-sequence-context'), JSON.stringify(reasons));
  host.remove();
  await settled();
});

test('sequence: a cross-origin frame-url is refused by the default policy', async () => {
  const host = await mount(
    `<canvas data-vd-motion="{ play: 'scroll', function: 'sequence', scroll: '100%, 0%', frame-url: 'https://cdn.example/seq/', frame-count: 10 }"></canvas>`);
  const reasons = rejections(host.querySelector('canvas'));
  assert.ok(reasons.some((r) => r.code === 'motion-sequence-url'), 'same-origin unless the FACTORY allows');
  if (!isProduction) assert.ok(reasons.some((r) => /https:\/\/cdn\.example\/seq\/" is missing or not permitted/.test(r.line)), 'names the refused URL');
  host.remove();
  await settled();
});

test('an all-bare list of MULTI-TOKEN values spreads, through the retry path', async () => {
  const host = await mount(
    `<div data-vd-motion="{ play: 'scroll', keyframes: { shadow: '0 2px 8px #0003, 0 1px 2px #0002' } }">x</div>`);
  const el = host.querySelector('div');
  assert.deepEqual(
    rejections(el).filter((r) => r.code === 'motion-duplicate-position'), [],
    'two multi-token values are from→to, not two stops at 100%');
  assert.ok(el.hasAttribute('data-vm-motion'), 'and the element resolves');
});

test('a space-separated color reads whole: bare rgb(), oklch() and color-mix() are values, not a position and a tail', async () => {
  /**
   * The first space of `rgb(255 0 0)` cuts it into `rgb(255` and `0 0)`, and the tail reads as nothing: the whole entry
   * is tried before the tail, so the color is the value. Each is a lone bare entry, so it lands at 100%.
   */
  for (const value of ['rgb(255 0 0)', 'oklch(0.7 0.1 200)', 'color-mix(in oklab, red 40%, blue)']) {
    const host = await mount(`<div data-vd-motion="{ play: 'scroll', keyframes: { color: '${value}' } }">x</div>`);
    const el = host.querySelector('div');
    assert.deepEqual(rejections(el).map((r) => r.code), [], `${value}: nothing refused`);
    assert.ok(el.hasAttribute('data-vm-motion'), `${value}: the element resolves`);
    host.remove();
  }
  /** CONTROL: a position before a space-separated color is still a position, and the pair is a from→to. */
  const host = await mount(`<div data-vd-motion="{ play: 'scroll', keyframes: { color: '0% rgb(255 0 0), 100% oklch(0.7 0.1 200)' } }">x</div>`);
  assert.deepEqual(rejections(host.querySelector('div')).map((r) => r.code), [], 'positioned colors read');
  host.remove();
  /** CONTROL: a first token that is neither a position nor the start of a value is still refused. */
  const bad = await mount(`<div data-vd-motion="{ play: 'scroll', keyframes: { opacity: '50x 1' } }">x</div>`);
  assert.deepEqual(rejections(bad.querySelector('div')).map((r) => r.code), ['motion-bad-position'], 'a bad position is named');
  bad.remove();
  await settled();
});

test('CONTROL: the retry path is the one being taken', async () => {
  /**
   * Without this, the test above passes on a `shadow` the parser never read as multi-token — the
   * refusal would simply be absent for the wrong reason. A LONE multi-token value has to land at
   * 100%, which only the retry branch does.
   */
  const host = await mount(
    `<div data-vd-motion="{ play: 'scroll', keyframes: { shadow: '0 2px 8px #0003' } }">x</div>`);
  const el = host.querySelector('div');
  assert.deepEqual(rejections(el).filter((r) => r.code === 'motion-bad-position'), [],
    'a multi-token value is read WHOLE, not refused as a bad position');
  assert.ok(el.hasAttribute('data-vm-motion'), 'the lone multi-token value resolves');
});
