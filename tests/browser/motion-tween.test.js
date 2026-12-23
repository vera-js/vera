/**
 * **`@verajs/motion/tween` in real engines**: the browser's own timing functions shape the number, every word a motion
 * value's `ease` takes among them, and stopping, throwing and reduced motion each end it as documented. jsdom has no
 * `KeyframeEffect`, so the whole suite is here; what runs without frames is `tests/motion-tween.test.mjs`.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { tween } from '../../packages/motion/dist/development/vera-motion-tween.js';

/** Each value, with the frame's own time. */
const record = async (from, to, options) => {
  const seen = [];
  const whole = await tween(from, to, { ...options, onUpdate: (value) => { seen.push([document.timeline.currentTime, value]); } });
  return { seen, whole, values: seen.map(([, value]) => value) };
};

describe('a number over time in a real engine', () => {
  afterEach(() => emulateMedia({ reducedMotion: 'no-preference' }));

  it('runs from the first value to exactly the last, once a frame, and answers true', async () => {
    const { values, whole } = await record(10, 20, { duration: 0.3, ease: 'linear' });
    expect(whole).to.equal(true);
    expect(values[0]).to.equal(10);
    expect(values[values.length - 1]).to.equal(20);
    expect(values.length, 'CONTROL: it took frames').to.be.above(4);
    expect(values.every((value, i) => i === 0 || value >= values[i - 1]), String(values)).to.equal(true);
  });

  it('the curve is the browser\'s own: each value is what an animation of that ease has at that time', async () => {
    for (const ease of ['ease-in', 'cubic-bezier(0.3, 1.6, 0.6, 1)', 'steps(4)', 'linear(0, 0.8 30%, 1)']) {
      const { seen } = await record(0, 100, { duration: 0.3, ease });
      const el = document.body.appendChild(document.createElement('div'));
      const control = el.animate({ marginLeft: ['0px', '100px'] }, { duration: 300, easing: ease, fill: 'both' });
      control.pause();
      for (const [now, value] of seen) {
        control.currentTime = now - seen[0][0];
        expect(Math.abs(parseFloat(getComputedStyle(el).marginLeft) - value), `${ease} at ${now - seen[0][0]} ms`).to.be.below(0.5);
      }
      el.remove();
    }
  });

  it('a spring needs nothing wired, and goes past its end before it settles', async () => {
    const { values } = await record(0, 100, { duration: 0.4, ease: 'spring(0.5)' });
    expect(Math.max(...values)).to.be.above(101);
    expect(values[values.length - 1]).to.equal(100);
  });

  it('an aborted signal stops it where it is and answers false; one aborted before is never begun', async () => {
    const stop = new AbortController();
    const seen = [];
    const run = tween(0, 100, { duration: 5, ease: 'linear', signal: stop.signal, onUpdate: (value) => { seen.push(value); } });
    await new Promise((resolve) => setTimeout(resolve, 120));
    stop.abort();
    expect(await run).to.equal(false);
    const count = seen.length;
    expect(count, 'CONTROL: it had begun').to.be.above(1);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(seen.length, 'no frame after it').to.equal(count);
    const { values, whole } = await record(0, 1, { signal: stop.signal });
    expect([values, whole]).to.deep.equal([[], false]);
  });

  it('reduced motion: the end value once', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const { values, whole } = await record(0, 100, { duration: 1 });
    expect([values, whole]).to.deep.equal([[100], true]);
  });

  it('an ease no browser reads runs on the default one', async () => {
    const { warn } = console;
    console.warn = () => {};
    try {
      const { values, whole } = await record(0, 1, { duration: 0.1, ease: 'wobbly' });
      expect([values[values.length - 1], whole]).to.deep.equal([1, true]);
    } finally {
      console.warn = warn;
    }
  });
});
