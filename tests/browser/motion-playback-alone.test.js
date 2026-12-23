/**
 * **`@verajs/motion/playback` beside a `loop` on a page without `./keyframes`.** The loop is left out and the element plays
 * once, so `finished` settles when that play ends: a caller waits for what the element is doing, and need not know why
 * it does not repeat. A file of its own, because a page wires a module once and the other suite wires `keyframes`.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { until } from './until.js';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { intersection } from '../../packages/motion/dist/development/vera-motion-intersection.js';
import { playback } from '../../packages/motion/dist/development/vera-motion-playback.js';

const across = (el) => { const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(el).transform); return m ? +m[1].split(',')[4] : 0; };

describe('playback without the loop module', () => {
  before(() => { wireDirectives([motionHost, intersection]); });

  for (const loop of ['2', "'infinite'"]) {
    it(`loop ${loop}: it plays once, and finished settles when that play ends, then at once`, async () => {
      const el = document.body.appendChild(document.createElement('div'));
      try {
        el.style.cssText = 'height: 40px; width: 40px';
        el.setAttribute('data-vd-motion', `{ play: 0.6, ease: 'linear', loop: ${loop}, keyframes: { translate-x: '0, 100' } }`);
        await until(() => el.hasAttribute('data-vm-on') && el.getAnimations().length > 0, 'its play', 3000);
        let settled = false;
        const done = playback(el).finished.then(() => { settled = true; });
        await until(() => across(el) > 20, 'CONTROL: it moves', 2000);
        expect(settled, 'while it plays').to.equal(false);
        await done;
        expect(across(el), 'at its end').to.equal(100);
        expect(el.getAnimations().length, 'nothing repeats').to.equal(0);
        settled = false;
        playback(el).finished.then(() => { settled = true; });
        await until(() => settled, 'finished with nothing left to play', 300);
      } finally {
        el.remove();
      }
    });
  }
});
