/**
 * The animation recipes the renderer README gives, run in the engines they claim to work in.
 *
 * They are documentation, which is the reason to test them: a recipe that quietly stops working in
 * one engine is worse than no recipe, and one of these already does not work everywhere. Measured
 * rather than assumed, because the feature test lies — all three engines report
 * `CSS.supports('transition-behavior', 'allow-discrete')` as true and Firefox does not honor it
 * for `display`.
 */
import { expect } from '@esm-bundle/chai';
import { until } from './until.js';

const engine = () =>
  /Firefox/.test(navigator.userAgent) ? 'firefox' : /Chrome/.test(navigator.userAgent) ? 'chromium' : 'webkit';

const withStyle = async (css, run) => {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  try {
    return await run();
  } finally {
    style.remove();
  }
};

const settle = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

it('the documented ?hidden fade runs in every engine', async () => {
  await withStyle(
    `.fade { opacity: 1; transition: opacity 600ms linear, visibility 600ms; }
     .fade[hidden] { display: block; opacity: 0; visibility: hidden; }`,
    async () => {
      const element = document.createElement('div');
      element.className = 'fade';
      const button = element.appendChild(document.createElement('button'));
      button.textContent = 'x';
      document.body.appendChild(element);
      button.focus();
      expect(document.activeElement === button, 'CONTROL: shown, its button takes the focus').to.equal(true);
      button.blur();
      /** Reading it commits the starting style; without that the change can coalesce with the
       *  append and no transition is generated at all. */
      expect(Number(getComputedStyle(element).opacity), 'starts opaque').to.equal(1);
      await frame();

      element.hidden = true;

      /**
       * **Polled, not sampled at a fixed instant.** The previous version slept 150ms into a 600ms
       * transition and asserted the value was mid-interpolation. That holds on an idle machine and
       * not on a loaded one: CI saw opacity still exactly `1`, because the transition had not begun
       * when the timer fired. The claim being made is that the element *fades rather than jumps*,
       * and any value strictly between the endpoints proves that whenever it happens to land.
       */
      let mid = null;
      for (let i = 0; i < 120 && mid === null; i++) {
        const style = getComputedStyle(element);
        expect(style.display, 'the UA hidden rule must stay overridden or there is nothing to fade').to.equal('block');
        const value = Number(style.opacity);
        if (value > 0 && value < 1) mid = value;
        else await settle(10);
      }
      expect(mid, `${engine()}: opacity never took a value between 1 and 0 — it jumped`).to.be.a('number');

      await until(() => Number(getComputedStyle(element).opacity) === 0, 'the fade reached transparent', 5000);
      expect(Number(getComputedStyle(element).opacity)).to.equal(0);
      await until(() => getComputedStyle(element).visibility === 'hidden', 'and is hidden once it has faded', 5000);
      button.focus();
      expect(document.activeElement === button, 'nobody can tab into what is out of sight').to.equal(false);
      element.remove();
    }
  );
});

/**
 * The shape the README tells you *not* to use, pinned so the advice is checked rather than
 * remembered. If Firefox starts honoring it, this fails and the README paragraph is stale.
 */
it('display + allow-discrete still does not transition in Firefox', async () => {
  await withStyle(
    /** 5 s, read a frame in: a 600 ms window read at 150 ms closed under load before the read. */
    `.discrete { opacity: 1; transition: opacity 5000ms linear, display 5000ms allow-discrete; }
     .discrete[hidden] { opacity: 0; display: none; }`,
    async () => {
      const element = document.createElement('div');
      element.className = 'discrete';
      element.textContent = 'x';
      document.body.appendChild(element);
      await frame();

      element.hidden = true;
      await frame();
      const displayed = getComputedStyle(element).display !== 'none';
      if (engine() === 'firefox') {
        expect(displayed, 'Firefox began honoring allow-discrete — the README advice is now stale').to.equal(false);
      } else {
        expect(displayed, `${engine()} transitions display`).to.equal(true);
      }
      element.remove();
    }
  );
});

it('startViewTransition is available, which is what animates a real removal', () => {
  expect(typeof document.startViewTransition, `${engine()}`).to.equal('function');
});
