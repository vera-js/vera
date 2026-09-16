/**
 * **`enableMotion()` RESTORES EVERY PART OF MOTION EXCEPT THE PART THE AUTHOR CALLED IT FOR.**
 *
 * Brian ruled the shape of the developer override: *"a developer force override via a root marker
 * only JS sets, so the no-JS neutraliser still holds."* Half of it exists — `enableMotion()`
 * (`group.ts:156`) — and the marker does not. Without it the two halves contradict each other in
 * shipped bytes.
 *
 * The emitted neutraliser carries no exclusion. From the committed SSR fixture, verbatim:
 *
 *     @media (prefers-reduced-motion: reduce) {
 *       [data-vm-motion="…"][data-vm-motion] { … transition: none; }
 *     }
 *
 * and the seek half is `animation: none` (`generate.ts:884`). **A media query answers to the OS
 * preference; `enableMotion()` sets JS state** (`wanted`, `following`, then `resolvePreferences()`),
 * which a media query cannot see. So regions track, the driver writes, events and `onProgress` fire
 * — and the visual result is exactly what reduced motion asked for.
 *
 * **The seek half is worse than the transition half.** Seek mode DRIVES through `animation` +
 * `animation-delay` (`generate.ts:701`, `:816`), so `animation: none` removes the mechanism itself
 * rather than merely its smoothing.
 *
 * **THIS FILE IS EXPECTED TO FAIL UNTIL THE ROOT MARKER LANDS.** It is written first, deliberately:
 * the contradiction was reasoned from CSS semantics and the shipped rule, and "therefore the element
 * jumps" had never been observed. If these pass as written, the reasoning is wrong and THAT is the
 * finding — which is why the controls below matter more than the assertions.
 *
 * **It lives in the browser suite because nothing else can answer it.** The observable is a computed
 * value mid-interpolation under an emulated preference; jsdom computes no animation and applies no
 * media query, so a node-side probe would certify either behaviour as working.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { wireDirectives, motion, settled } from '../../packages/directives/dist/development/vera-directives.js';
import { enableMotion } from '../../packages/motion/dist/development/vera-motion-internal.js';

const frame = () => new Promise((r) => requestAnimationFrame(r));
const settle = async () => { await settled(); await frame(); await frame(); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let host;
before(() => { wireDirectives([motion]); });
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
afterEach(async () => { host.remove(); await settle(); await emulateMedia({ reducedMotion: 'no-preference' }); });

/** Mount one motion element and return it, settled. */
const mount = async (attr) => {
  host.innerHTML = `<div data-vd-motion="${attr.replaceAll('"', '&quot;')}" style="opacity:0">x</div>`;
  await settle();
  return host.querySelector('div');
};

/** The opacity the page is actually painting, as a number. */
const opacityOf = (el) => {
  const filter = getComputedStyle(el).filter;
  const m = /opacity\(([\d.]+)\)/.exec(filter);
  return m ? Number(m[1]) : Number(getComputedStyle(el).opacity);
};

const FROM_TO = "{ keyframes: { opacity: '0, 1' }, play: 0.6 }";
const PULSE = "{ keyframes: { opacity: '0% 0, 50% 1, 100% 0' }, play: 0.6 }";

describe('THE CONTROLS — without these, every assertion below is unfalsifiable', () => {
  it('CONTROL A: with NO reduced-motion preference, a from→to play animates', async () => {
    await emulateMedia({ reducedMotion: 'no-preference' });
    const el = await mount(FROM_TO);
    el.setAttribute('data-vm-on', '');
    await wait(200);
    const mid = opacityOf(el);
    expect(mid, `nothing animated at all — the harness cannot see motion, so no other result here means anything (read ${mid})`)
      .to.be.greaterThan(0).and.to.be.lessThan(1);
  });

  it('CONTROL B: under reduced motion WITHOUT the override, it does NOT animate', async () => {
    /**
     * This is the control that proves `emulateMedia` actually took. Without it, "it animated" is
     * equally consistent with the preference never having been applied — the failure mode this
     * repository keeps finding, in a new instrument.
     */
    await emulateMedia({ reducedMotion: 'reduce' });
    const el = await mount(FROM_TO);
    el.setAttribute('data-vm-on', '');
    await wait(200);
    const mid = opacityOf(el);
    expect(mid, 'reduced motion did not neutralise — emulateMedia may not have applied, and CONTROL A proves nothing')
      .to.satisfy((v) => v === 0 || v === 1);
  });
});

describe('THE DEFECT — enableMotion() under reduced motion', () => {
  it('a TRANSITION-mode play should animate when the author forces motion', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    enableMotion();
    const el = await mount(FROM_TO);
    el.setAttribute('data-vm-on', '');
    await wait(200);
    const mid = opacityOf(el);
    expect(mid, `enableMotion() was called, so this element should be mid-interpolation — it read ${mid}, ` +
      'which is an instant jump: `transition: none` is still in the cascade because the neutraliser ' +
      'carries no `:root:not([data-vm-force])` exclusion')
      .to.be.greaterThan(0).and.to.be.lessThan(1);
  });

  it('a SEEK-mode play should animate too — and this half loses its MECHANISM, not its smoothing', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    enableMotion();
    const el = await mount(PULSE);
    el.setAttribute('data-vm-on', '');
    await wait(200);
    const mid = opacityOf(el);
    expect(mid, `a pulse keeps the ramp, which drives through \`animation\` + \`animation-delay\` — ` +
      `\`animation: none\` removes the driver itself, not just its easing (read ${mid})`)
      .to.be.greaterThan(0);
  });
});
