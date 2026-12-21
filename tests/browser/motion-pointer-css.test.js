/**
 * **`pointer` paints a scrub that follows the pointer**, read from what each engine paints: an element's opacity
 * follows the pointer's share across the window (`pointer: 'x'`), down it (`'y'`), or its distance from an anchor's
 * center, through the registered `--vm-p` its listener writes each frame. Runs in both browser passes (`motion-*.test.js`); no
 * row here asserts a development-only line. An engine whose pointer is not fine and hovering (no position between taps)
 * shows each element at its rest, unmoving: that branch is read too, and the row names which one the engine took.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { pointer } from '../../packages/motion/dist/development/vera-motion-pointer.js';
import { tilt } from '../../packages/motion/dist/development/vera-motion-tilt.js';
import { until } from './until.js';
import { ON } from './engine.js';

/** `tilt` is its own module: the tilt rows read its sources through the pointer driver, as a page wiring both does. */
wireDirectives([motionHost, pointer, tilt]);

/** Whether this engine reports a fine, hovering pointer: the branch each row reads. */
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
document.body.style.margin = '0';

afterEach(async () => {
  document.querySelectorAll('[data-vd-motion]').forEach((el) => el.remove());
  await frame();
});

/** One element on the page with `value`, marked once the host has named it. */
const scrub = async (value, style = 'position:fixed;left:0;top:0;width:40px;height:40px') => {
  const el = document.createElement('div');
  el.setAttribute('data-vd-motion', value);
  el.style.cssText = style;
  document.body.appendChild(el);
  await until(() => el.hasAttribute('data-vm-motion'), `${ON}: the element was named`, 3000);
  return el;
};

const move = (x, y) => dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
/** The painted opacity: the host writes an animated opacity as `filter: opacity()` (its own layer), so that one is read. */
const opacity = (el) => {
  const style = getComputedStyle(el);
  const filtered = /opacity\(([\d.]+)\)/.exec(style.filter);
  return filtered ? Number(filtered[1]) : Number(style.opacity);
};
/** The paint reached `want`: the listener writes `--vm-p` on the next frame. */
const settles = async (el, want, what) => {
  try {
    await until(() => Math.abs(opacity(el) - want) < 0.03, what, 3000);
  } catch {
    const style = getComputedStyle(el);
    throw new Error(`${ON}: ${what}: painted ${opacity(el)}, want ${want} (written --vm-p ${el.style.getPropertyValue('--vm-p')}, computed ${style.getPropertyValue('--vm-p')}, delay ${style.animationDelay})`);
  }
};

it(`names which branch this engine takes (fine pointer: ${FINE})`, () => {
  expect(typeof FINE).to.equal('boolean');
});

it('x: the opacity follows the pointer\'s share across the window, from its centered rest', async () => {
  const el = await scrub(`{ play: 'scroll', pointer: 'x', keyframes: { opacity: '0, 1' } }`);
  await settles(el, 0.5, 'it rests centered before any move');
  move(innerWidth * 0.2, 10);
  if (!FINE) {
    /** No fine pointer: the element rests, unmoving. */
    for (let k = 0; k < 20; k++) await frame();
    expect(opacity(el), `${ON}: with no fine pointer it stays at its rest`).to.be.closeTo(0.5, 0.03);
    return;
  }
  await settles(el, 0.2, 'a fifth across');
  move(innerWidth * 0.9, 10);
  await settles(el, 0.9, 'nine tenths across');
});

it('y and distance: down the window, and the distance from an anchor\'s center', async () => {
  if (!FINE) return;
  const y = await scrub(`{ play: 'scroll', pointer: 'y', keyframes: { opacity: '0, 1' } }`);
  const box = document.createElement('div');
  box.id = 'box';
  box.style.cssText = 'position:fixed;left:100px;top:100px;width:200px;height:200px';
  document.body.appendChild(box);
  try {
    const d = await scrub(`{ play: 'scroll', pointer: 'distance', anchor: '#box', keyframes: { opacity: '0, 1' } }`);
    /** The box's center: distance 0. */
    move(200, 200);
    await settles(d, 0, 'at the anchor\'s center, distance 0');
    await settles(y, 200 / innerHeight, 'y: its share down the window');
    /** Half the box's half-diagonal out along its diagonal: distance 0.5. */
    move(250, 250);
    await settles(d, 0.5, 'half way to the corner');
  } finally {
    box.remove();
  }
});

it('with inertia 0, the paint is at each new pointer position three frames after the move: nothing eases it', async () => {
  if (!FINE) return;
  const el = await scrub(`{ play: 'scroll', pointer: 'x', inertia: 0, keyframes: { opacity: '0, 1' } }`);
  await settles(el, 0.5, 'it rests centered before any move');
  /** Two moves: a transition on --vm-p, were one written, froze Firefox's seek at the first (browser ledger, 2026-12-20). */
  for (const share of [0.2, 0.8]) {
    move(innerWidth * share, 10);
    for (let k = 0; k < 3; k++) await frame();
    expect(opacity(el), `${ON}: three frames after the move to ${share}`).to.be.closeTo(share, 0.03);
  }
});

it('without kinetics, a scroll range (a key only kinetics plays) is left out: the element still follows the pointer', async () => {
  /** Development names the key (`motion-needs-kinetics`); the pointer source is the driver's own, so it plays without the range. */
  const el = await scrub(`{ play: 'scroll', pointer: 'x', scroll: 'top 80%, bottom 20%', keyframes: { opacity: '0, 1' } }`);
  expect(el.hasAttribute('data-vm-motion'), `${ON}: the ranged one is named and plays`).to.equal(true);
  /** CONTROL: a pinned one, which would move in the wrong place, is held (`motion-held-for-kinetics`). */
  const pinned = document.createElement('div');
  pinned.setAttribute('data-vd-motion', `{ play: 'scroll', pointer: 'x', pin: '120', keyframes: { opacity: '0, 1' } }`);
  document.body.appendChild(pinned);
  const plain = await scrub(`{ play: 'scroll', pointer: 'x', keyframes: { opacity: '0, 1' } }`);
  expect(plain.hasAttribute('data-vm-motion'), `${ON}: CONTROL, the plain element after it was named`).to.equal(true);
  expect(pinned.hasAttribute('data-vm-motion'), `${ON}: the pinned one is held`).to.equal(false);
  pinned.remove();
});

it('inertia settles the paint toward the pointer: part of the way three frames after a move, there by about inertia', async () => {
  if (!FINE) return;
  const el = await scrub(`{ play: 'scroll', pointer: 'x', inertia: 0.5, keyframes: { opacity: '0, 1' } }`);
  await settles(el, 0.5, 'it rests centered before any move');
  const t0 = performance.now();
  move(innerWidth - 1, 10);
  for (let k = 0; k < 3; k++) await frame();
  const early = opacity(el);
  expect(early > 0.5 && early < 0.95, `${ON}: three frames in, part of the way (${early})`).to.equal(true);
  await settles(el, 1, 'it arrives');
  const took = (performance.now() - t0) / 1000;
  /** Within 0.1% at about inertia (τ = inertia / 6); the 0.03 read tolerance arrives earlier, coarse timers later. */
  expect(took > 0.15 && took < 0.5 * 1.04 + 0.3, `${ON}: arrived at about inertia (${took.toFixed(3)} s)`).to.equal(true);
});

/** Whether this engine has the event type a tilt source needs, and the screen rotation it maps by: named, per engine. */
const TILT = 'DeviceOrientationEvent' in window;
it(`names this engine's tilt support (DeviceOrientationEvent: ${TILT}; screen.orientation.angle: ${typeof screen.orientation?.angle})`, () => {
  expect(typeof screen.orientation?.angle, `${ON}: the rotation tilt maps by`).to.equal('number');
});

it('a tilt source follows the device\'s readings in the paint, around the first reading\'s pose (no mouse: the page\'s fine-pointer query answers no)', async () => {
  const real = window.matchMedia;
  window.matchMedia = (q) => (q.includes('pointer: fine') ? { matches: false, addEventListener() {}, removeEventListener() {} } : real.call(window, q));
  /**
   * Desktop Chromium and WebKit have no DeviceOrientationEvent (measured 2026-12-20, Chromium 159 and WebKit 27.2 under
   * Playwright; Firefox 159 has it): the driver asks only that the type exists, and a reading is a plain event with
   * `beta` and `gamma`, so the row gives the type where the engine has none, and every engine paints the readings.
   */
  const lent = !TILT;
  if (lent) window.DeviceOrientationEvent = class extends Event {};
  try {
    const el = await scrub(`{ play: 'scroll', pointer: 'x, tilt-x', inertia: 0, keyframes: { opacity: '0, 1' } }`);
    await settles(el, 0.5, 'it rests centered');
    const orient = (beta, gamma) => dispatchEvent(Object.assign(new Event('deviceorientation'), { beta, gamma }));
    orient(50, 10);
    for (let k = 0; k < 3; k++) await frame();
    await settles(el, 0.5, 'the first reading (γ 10°) is the pose');
    orient(50, 32.5);
    await settles(el, 0.75, 'γ +22.5° from the pose: three quarters');
    orient(null, null);
    for (let k = 0; k < 3; k++) await frame();
    expect(opacity(el), `${ON}: a reading with no angles changes nothing`).to.be.closeTo(0.75, 0.03);
  } finally {
    window.matchMedia = real;
    if (lent) delete window.DeviceOrientationEvent;
  }
});
