/**
 * **Where a scrubbed `run-once` element latches**, read from the shared fixture both engines run
 * (`docs/motion-spec/fixtures/run-once-complete.json`): at the painted end, progress 1 (or its last frame when one sits
 * past 1), never at a last authored frame that sits before it. The generated rule clamps frames into 0–100% and the
 * platform fills a missing `100%` from the element's own value, so a lone `opacity: '50% 0'` paints 1 → 0 → 1; latched
 * at its frame's 0.5 it froze wherever the scroll had reached (0.1334 in three engines). This reads the latch itself:
 * the completion count and the progress the element holds. A PLAYED case runs to the same painted end when its threshold
 * is crossed (a lone frame's play ramps to 1, not to its frame's 0.5), completes there and holds it. The fixture's `paints` values are the browser row's
 * (`motion-run-once-latch.test.js`); jsdom does no paint.
 *
 * jsdom: the scroll position is `window.scrollY`, overridden here, and every element sits at document position 300 with
 * height 200 against jsdom's 768 px viewport, so progress p is reached at scrollY = 968 p − 468.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { dom, mount, progressOf, settled } from './motion-scroll-env.mjs';

const fixture = JSON.parse(readFileSync(new URL('../docs/motion-spec/fixtures/run-once-complete.json', import.meta.url), 'utf8'));

let y = 0;
Object.defineProperty(dom.window, 'scrollY', { get: () => y, configurable: true });

/** Scroll to `to` and let the frame loop paint (jsdom's visual frames run at 60 Hz). */
const scrollTo = async (to) => {
  y = to;
  dom.window.dispatchEvent(new dom.window.Event('scroll'));
  await new Promise((resolve) => setTimeout(resolve, 80));
  await settled();
};
const yAt = (progress) => 968 * progress - 468;
/**
 * **How late a ramp starts here, in ms.** The ramp clock stamps its start with the global `performance.now()` (Node's,
 * counted from process start) and advances on the frame timestamp, which jsdom counts from the window's creation: the
 * difference holds every ramp at its start until the frame clock catches up (166 ms when traced, 2026-12-17). In a
 * browser the two are one clock. A played step waits its ramp plus this.
 */
const rampLag = Math.max(0, performance.now() - dom.window.performance.now());
/** The progress variable is written to four decimals. */
const four = (value) => Math.round(value * 1e4) / 1e4;

test('the fixture holds its cases (exact counts: a corpus that emptied would pass every row below)', () => {
  assert.equal(fixture.cases.length, 5);
  assert.deepEqual(fixture.cases.map((c) => c.steps.length), [3, 3, 2, 2, 3]);
  assert.deepEqual(fixture.cases.map((c) => c.play ?? 'scroll'), ['scroll', 'scroll', 0.05, 0.05, 0.6]);
  assert.equal(fixture.cases.flatMap((c) => c.steps).filter((s) => s.at === 'mid-ramp').length, 1);
});

for (const c of fixture.cases) {
  test(c.name, async () => {
    const opacity = c.keyframes.opacity;
    /** A played case mounts BELOW its threshold: progress 0 already counts as crossed (the range starts there), so mounted
     *  at 0 it played, and a transition-mode element completed, inside `mount`, before the listener below was on. */
    await scrollTo(yAt(c.play ? -0.2 : 0));
    const play = c.play ?? `'scroll'`;
    /** A numeric play goes to the scroll driver only with a scroll grammar of its own (`kindOf`): a bare one is the
     *  intersection driver's, which this page does not wire, and the element would wait. `anchor: 'self'` is the
     *  element's own transit, the same range `play: 'scroll'` scrubs, with one threshold (progress 0) and no exit
     *  line. */
    const anchor = c.play ? `, anchor: 'self'` : '';
    const host = await mount(`<div data-vd-motion="{ play: ${play}${anchor}, keyframes: { opacity: '${opacity}' }, 'run-once': true, inertia: 0 }">x</div>`);
    const el = host.querySelector('div');
    const completed = [];
    el.addEventListener('vd:motion:complete', (event) => completed.push(event.detail.progress));
    try {
      for (const step of c.steps) {
        await scrollTo(yAt(step.progress));
        /** A played element ramps over `play` seconds from the crossing: wait past the ramp before reading what it holds,
         *  unless the step reads MID-RAMP (scrollTo's 80 ms is under a sixth of the 0.6 s case's ramp). */
        if (c.play && step.at !== 'mid-ramp') await new Promise((resolve) => setTimeout(resolve, c.play * 1000 + 100 + rampLag));
        /** MID-RAMP is read once the ramp has visibly left the start (`rampLag` holds it there first), polled in 10 ms
         *  steps and bounded by the lag plus a third of the ramp: a ramp that never starts fails the `ramping` row below. */
        if (step.at === 'mid-ramp') {
          for (let waited = 0; progressOf(el) === 0 && waited < rampLag + c.play * 333; waited += 10) {
            await new Promise((resolve) => setTimeout(resolve, 10));
          }
        }
        const at = `${opacity} at ${step.progress}`;
        assert.equal(completed.length, step.completed, `${at}: completion count`);
        if (step.holds === 'scroll') {
          assert.equal(progressOf(el), four(step.progress), `${at}: still scrubbing (the driver moved it)`);
        } else if (step.holds === 'ramping') {
          const p = progressOf(el);
          assert.ok(p > 0 && p < 1, `${at}: still ramping, between the painted ends (it holds ${p})`);
        } else if (typeof step.holds === 'number') {
          assert.equal(progressOf(el), four(step.holds), `${at}: back at the painted start, unlatched`);
        } else {
          assert.ok(completed[0] >= 1, `${at}: completed at the end, not before it (it completed at ${completed[0]})`);
          /** A ramped element holds its progress variable; a transition-mode one (two frames at 0% and 100%) writes none,
           *  and holds its played state as the marker the platform transitions on. */
          if (el.style.getPropertyValue('--vm-p') !== '') {
            assert.equal(progressOf(el), four(completed[0]), `${at}: holds the progress it completed at`);
          } else {
            assert.ok(el.hasAttribute('data-vm-on'), `${at}: holds its played state (the marker), latched`);
          }
        }
      }
    } finally {
      host.remove();
      await scrollTo(yAt(0));
    }
  });
}
