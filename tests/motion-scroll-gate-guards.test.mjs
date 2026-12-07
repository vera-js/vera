/**
 * **The gate guards, both halves of the oscillation defense**: the retired motion pack's suite
 * (`directives-motion-gate-guards`), carried over to the scroll driver with its claims unchanged. The values say
 * `play: 'scroll'` where the pack's said a numeric `play`: both guards belong to the `when` gate, which gates a scrub
 * the same way, and a numeric `play` is the play driver's under the lean host.
 *
 * BEHAVIORAL: a `when` gate that flips more than four times inside the rolling window is a feedback loop (the wiggle
 * found live: an in-view line inside the element's own translate span); the breaker holds the last answer, reports
 * `motion-gate-oscillating` ONCE, and releases after a quiet window. STATIC: an element sensing its own position while a
 * `when` gates a transform on it is diagnosed at activation, before anything wiggles.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { isProduction } from './dist.mjs';
import { capture, codeOf, doc, settled } from './motion-scroll-env.mjs';

const codes = (lines) => lines.map(codeOf);

const mount = async (markup) => {
  const host = doc.createElement('div');
  host.innerHTML = markup;
  for (const el of host.querySelectorAll('[data-vd-motion]')) {
    Object.defineProperty(el, 'offsetTop', { value: 300, configurable: true });
    Object.defineProperty(el, 'offsetHeight', { value: 100, configurable: true });
  }
  const { lines } = await capture(async () => {
    doc.body.appendChild(host);
    await settled();
    await new Promise((r) => setTimeout(r, 40));
  });
  return { host, lines };
};

test('the oscillation breaker: five flips in the window holds the gate and reports once', async () => {
  const { host } = await mount(`
    <div id="osc" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, when: '.on', play: 'scroll', scroll: '100%, 0%', inertia: 0 }">x</div>`);
  const el = host.querySelector('#osc');
  assert.match(el.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'CONTROL: the element runs');

  /** The CONTROL first: two calm flips are ordinary gating, no report. */
  const calm = await capture(async () => {
    for (const state of [true, false]) {
      el.classList.toggle('on', state);
      await new Promise((r) => setTimeout(r, 120));
    }
  });
  assert.equal(codes(calm.lines).filter((c) => c === 'motion-gate-oscillating').length, 0,
    'the CONTROL: calm gating never trips the breaker');

  /** The loop: rapid flips inside the rolling window. Frames drive the evaluation. */
  const loop = await capture(async () => {
    for (let i = 0; i < 10; i++) {
      el.classList.toggle('on');
      await new Promise((r) => setTimeout(r, 45));
    }
    await new Promise((r) => setTimeout(r, 80));
  });
  assert.equal(codes(loop.lines).filter((c) => c === 'motion-gate-oscillating').length, 1,
    `held and reported exactly once: ${loop.lines}`);

  host.remove();
  await settled();
});

test('the static diagnosis: sensing your own position under a transform-moving when is named', async () => {
  if (isProduction) return;
  const feed = await mount(`
    <div id="feed" data-vd-in-view="seen"
         data-vd-motion="{ keyframes: { translate-y: '0% 40, 100% 0' }, when: '.seen', play: 'scroll' }">x</div>`);
  assert.ok(codes(feed.lines).includes('motion-sensor-self-feed'), `named at activation, got: ${feed.lines}`);

  /** And the clean shape stays clean: the sensor on a WRAPPER draws no warning. */
  const clean = await mount(`
    <div data-vd-in-view="seen2">
      <div id="ok" data-vd-motion="{ keyframes: { translate-y: '0% 40, 100% 0' }, when: '.seen2', play: 'scroll' }">x</div>
    </div>`);
  assert.equal(codes(clean.lines).filter((c) => c === 'motion-sensor-self-feed').length, 0,
    'the guard pattern itself is never flagged');
  assert.match(clean.host.querySelector('#ok').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'CONTROL: it runs');

  feed.host.remove();
  clean.host.remove();
  await settled();
});
