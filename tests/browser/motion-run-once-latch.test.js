/**
 * **A scrubbed `run-once` element latches at the painted end**, on the lean host's scroll driver. A run-once element runs
 * on the JS driver in every engine (its latch is a memory, which a CSS timeline cannot hold); its twin runs NATIVE where
 * the engine has a scroll timeline, and on the driver under `anchor: 'self'`, so the control is read on both paths. A lone
 * frame before 100% is the case that tells the two ends apart: `opacity: '50% 0'` is one keyframe, the platform fills
 * `0%` and `100%` from the element's own opacity, and the paint runs 1 → 0 → 1. Latched at its frame's 0.5 the element
 * froze wherever the scroll had reached (0.1334 in Chromium, Firefox and WebKit, 2026-12-16): neither the frame's 0
 * nor the end's 1.
 *
 * Each row places a run-once element beside its twin without `run-once` at the same position, so both have the same
 * progress. The twin is the CONTROL: it must paint the 1 → 0 → 1 shape (low at its frame, high at the end), or the page
 * is not testing a lone frame at all. Every wait is for a painted value, never for a time (`until`).
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { kinetics } from '../../packages/motion/dist/development/vera-motion-kinetics.js';
import { until } from './until.js';
import { ON } from './engine.js';
/** Every scrub to kinetics: these rows read its runtime, which a page reaches through a key its CSS driver cannot play. */
import { toKinetics } from '../motion-kinetics-route.mjs';

wireDirectives([motionHost, kinetics, toKinetics]);

const completed = [];
document.addEventListener('vd:motion:complete', (event) => completed.push(event.target));

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
/** The painted opacity: the engine may write it as `filter: opacity(x)`, so the product of both is read. */
const opacityOf = (el) => {
  const style = getComputedStyle(el);
  const filtered = /opacity\(([\d.]+)\)/.exec(style.filter)?.[1];
  return Number(style.opacity) * (filtered === undefined ? 1 : Number(filtered));
};
const path = (el) => (el.hasAttribute('data-vm-native') ? 'native' : 'driver');
document.body.style.margin = '0';
const pad = document.createElement('div');
pad.style.cssText = 'position:relative;height:400vh';
document.body.appendChild(pad);
const place = (raw, left) => {
  const el = document.createElement('div');
  el.setAttribute('data-vd-motion', raw);
  el.style.cssText = `position:absolute;top:150vh;left:${left}px;height:60px;width:40px;`;
  pad.appendChild(el);
  return el;
};
const started = (el) => until(() => /^[0-9a-z]{14}$/.test(el.getAttribute('data-vm-motion') ?? ''), `${ON}: the element started`, 3000);
/** Progress `t` over the elements' transit (entering at the bottom → leaving at the top). */
const scrollToProgress = async (el, t) => {
  const top = el.getBoundingClientRect().top + window.scrollY;
  window.scrollTo(0, top - window.innerHeight + t * (window.innerHeight + el.offsetHeight));
  await frame();
  await frame();
};

afterEach(async () => {
  pad.replaceChildren();
  completed.length = 0;
  window.scrollTo(0, 0);
  await frame();
});

for (const [name, extra] of [['twin native where the engine has it', ''], ['twin on the JS driver', ", anchor: 'self'"]]) {
  it(`a lone frame before 100% latches at the painted end (${name})`, async () => {
    const twin = place(`{ keyframes: { opacity: '50% 0' }, inertia: 0, play: 'scroll'${extra} }`, 0);
    const once = place(`{ keyframes: { opacity: '50% 0' }, inertia: 0, play: 'scroll', 'run-once': true${extra} }`, 60);
    await Promise.all([started(twin), started(once)]);
    console.log(`${ON}: ${name}: twin ${path(twin)}, run-once ${path(once)}`);

    await scrollToProgress(twin, 0.5);
    await until(() => opacityOf(twin) < 0.1, `${ON}: CONTROL: the twin paints its frame's 0 at 0.5`, 3000);

    /** Past the frame, the paint climbs back toward 1. Latched at the frame, the run-once element stayed near 0.13. */
    await scrollToProgress(twin, 0.75);
    await until(() => opacityOf(twin) > 0.3, `${ON}: CONTROL: the twin climbs back past its frame`, 3000);
    await until(() => opacityOf(once) > 0.3, `${ON}: the run-once element still scrubs past its frame (it read ${opacityOf(once)})`, 3000);
    expect(completed.includes(once), `${ON}: not complete before the end`).to.equal(false);

    await scrollToProgress(twin, 1.1);
    await until(() => completed.includes(once), `${ON}: complete at the end`, 3000);
    await until(() => opacityOf(once) > 0.95, `${ON}: the run-once element paints the end (it read ${opacityOf(once)})`, 3000);

    /** Back at the frame: the twin paints 0 again, the latched element holds the end. */
    await scrollToProgress(twin, 0.5);
    await until(() => opacityOf(twin) < 0.1, `${ON}: CONTROL: the twin is back at its frame`, 3000);
    expect(opacityOf(once) > 0.95, `${ON}: latched at the painted end, not at the frame (it read ${opacityOf(once)})`).to.equal(true);
    expect(completed.filter((el) => el === once).length, `${ON}: complete once`).to.equal(1);
  });
}
