/**
 * **The lean motion host in real engines** (`@verajs/motion/host` + `/transition` on `@verajs/directives/kernel`): what
 * jsdom cannot show. A real `IntersectionObserver` plays an element that scrolls in and resets it when it leaves
 * through the bottom; a shadow root gets its own sheet and its element's resting state from it; reduced motion shows
 * the played state; and, in development, `enableMotion()` steps the neutralizer aside.
 *
 * The node suite (`tests/motion-host.test.mjs`) covers the host's decisions broadly; this file is the platform half.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { until, ever } from './until.js';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-kernel.js';
import { motion, enableMotion } from '../../packages/motion/dist/development/vera-motion-host.js';
import { transition } from '../../packages/motion/dist/development/vera-motion-transition.js';

const FADE = "{ keyframes: { opacity: '0, 1' }, play: 0.2 }";
const filterOf = (el) => getComputedStyle(el).filter;

let host;
before(() => { wireDirectives([motion, transition]); });
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); window.scrollTo(0, 0); });
afterEach(async () => {
  host.remove();
  window.scrollTo(0, 0);
  await emulateMedia({ reducedMotion: 'no-preference' });
});

/** An element `below` viewports down the page (0: at the top, in view), with a viewport of room after it. */
const mount = (below = 0, root = host) => {
  const spacer = document.createElement('div');
  spacer.style.height = `${below * 100}vh`;
  const el = document.createElement('div');
  el.textContent = 'x';
  el.style.height = '40px';
  el.setAttribute('data-vd-motion', FADE);
  /** Room below, so the page can scroll the element above the trigger line (at the very end it cannot). */
  const after = document.createElement('div');
  after.style.height = '100vh';
  root.append(spacer, el, after);
  return el;
};

describe('the lean motion host in a real engine', () => {
  it('an element in view plays to its end state', async () => {
    const el = mount(0);
    await until(() => el.hasAttribute('data-vm-on'), 'the element in view to play', 3000);
    await until(() => filterOf(el) === 'opacity(1)', 'the played state to land', 3000);
  });

  it('an element below the fold rests until it scrolls in, and resets when it leaves through the bottom', async () => {
    const el = mount(2);
    await until(() => el.hasAttribute('data-vm-armed'), 'the element to arm', 3000);
    expect(filterOf(el), 'at rest below the fold').to.equal('opacity(0)');
    expect(await ever(() => el.hasAttribute('data-vm-on'), 300), 'CONTROL: it does not play while out of view').to.equal(false);
    el.scrollIntoView({ block: 'center' });
    await until(() => el.hasAttribute('data-vm-on'), 'the element to play once scrolled in', 3000);
    window.scrollTo(0, 0);
    await until(() => !el.hasAttribute('data-vm-on'), 'the element to reset once it leaves through the bottom', 3000);
  });

  it('a shadow root gets its own sheet, and the element its resting state from it', async () => {
    const shadow = host.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    const el = mount(2, shadow);
    await until(() => el.hasAttribute('data-vm-motion'), 'the element inside the shadow root to activate', 3000);
    expect(shadow.querySelector('style[data-vm-sheet]')?.sheet, 'the sheet is in the shadow root').to.not.equal(null);
    expect(filterOf(el), 'its resting state comes from that sheet').to.equal('opacity(0)');
  });

  it('reduced motion shows the played state; enableMotion() (development) lets the author see the animation', async () => {
    const el = mount(2);
    await until(() => el.hasAttribute('data-vm-armed'), 'the element to arm', 3000);
    expect(filterOf(el), 'CONTROL: at rest with no preference').to.equal('opacity(0)');
    await emulateMedia({ reducedMotion: 'reduce' });
    await until(() => filterOf(el) === 'opacity(1)', 'reduced motion to show the played state, out of view', 3000);
    enableMotion();
    expect(document.documentElement.hasAttribute('data-vm-force'), 'the root is marked').to.equal(true);
    await until(() => filterOf(el) === 'opacity(0)', 'the forced page to rest again, so the play can be seen', 3000);
    document.documentElement.removeAttribute('data-vm-force');
  });
});
