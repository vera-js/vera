/**
 * **The reduced-motion rest, painted** (what jsdom cannot show): under `prefers-reduced-motion: reduce` a scrub's
 * animations are paused at its rest progress by the reduce tail (`animation-delay: calc(var(--vm-rest) * -1s)` on a
 * paused 1 s animation, timeline `auto`, one forward iteration). That is engine-shape behavior, so it is asserted here on
 * every engine, at progress 0, 0.5 and 1, for one animation and for a list of two (opacity and transform are separate
 * entries): the computed values must be the keyframes' values at that progress. Where the engine has view timelines, a
 * last row puts the element on the native tier by hand, which the tail must override.
 *
 * The default range is symmetric, so its centered rest is 0.5 at every geometry; `hold` 0 and 1 give the ends. Linear
 * keyframes, so the progress is the value: opacity 0 → 1 (read from `filter`), translate 100px → 0px.
 * A server-rendered scrub, never handed to the client, rests at the value its own rule declares (the first paint and a
 * page with no scripting).
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { until, frames } from './until.js';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { kinetics } from '../../packages/motion/dist/development/vera-motion-kinetics.js';
import { renderMotion } from '../../packages/motion/dist/development/vera-motion-ssr.js';
/** Every scrub to kinetics: these rows read its runtime, which a page reaches through a key its CSS driver cannot play. */
import { toKinetics } from '../motion-kinetics-route.mjs';

let host;
before(() => { wireDirectives([motionHost, kinetics, toKinetics]); });
beforeEach(() => {
  host = document.createElement('div');
  /** Scrollable room on both sides, so a view timeline is active (tier N's own condition) and the range is real. */
  host.innerHTML = '<div style="height:150vh"></div><div id="el" style="height:60px">x</div><div style="height:150vh"></div>';
  document.body.appendChild(host);
  window.scrollTo(0, 0);
});
afterEach(async () => {
  host.remove();
  window.scrollTo(0, 0);
  await emulateMedia({ reducedMotion: 'no-preference' });
});

/** Mount the value, let it activate running, then ask for less motion and let the region rest. */
const rested = async (value) => {
  const el = host.querySelector('#el');
  el.setAttribute('data-vd-motion', value);
  await until(() => el.hasAttribute('data-vm-motion'), 'activated', 3000);
  await frames(2);
  await emulateMedia({ reducedMotion: 'reduce' });
  await until(() => el.style.getPropertyValue('--vm-rest') !== '', 'resting: its rest written', 3000);
  await frames(2);
  return el;
};

/** Opacity is filter-category in vera (it animates `filter: opacity(x)`, compositing with the other filter longhands),
 *  so the animated value is read from `filter`, never from the `opacity` property, which stays 1. */
const opacity = (el) => {
  const m = getComputedStyle(el).filter.match(/opacity\(([\d.]+)(%?)\)/);
  if (!m) return NaN;
  return m[2] === '%' ? Number(m[1]) / 100 : Number(m[1]);
};
/** The translate's y, from whichever form the engine reports (the independent `translate` or a matrix). */
const ty = (el) => {
  const cs = getComputedStyle(el);
  if (cs.translate && cs.translate !== 'none') return Number(cs.translate.split(' ').pop().replace('px', ''));
  const m = cs.transform.match(/matrix\(([^)]+)\)/);
  return m ? Number(m[1].split(',')[5]) : 0;
};
const near = (actual, expected, what) => expect(Math.abs(actual - expected), `${what}: ${actual} vs ${expected}`).to.be.below(0.02 + Math.abs(expected) * 0.01);

for (const [hold, p] of [[null, 0.5], [0, 0], [1, 1]]) {
  const extra = hold === null ? '' : `, hold: ${hold}`;
  it(`one animation rests at progress ${p}`, async () => {
    const el = await rested(`{ keyframes: { opacity: '0, 1' }, play: 'scroll'${extra} }`);
    expect(el.style.getPropertyValue('--vm-rest')).to.equal(String(p));
    near(opacity(el), p, 'opacity');
  });
  it(`a list of two animations rests at progress ${p}, both entries`, async () => {
    const el = await rested(`{ keyframes: { opacity: '0, 1', translate-y: '100px, 0px' }, play: 'scroll'${extra} }`);
    near(opacity(el), p, 'opacity');
    near(ty(el), 100 * (1 - p), 'translate');
  });
}

it('CONTROL: with no preference the same element is driven, not rested', async () => {
  const el = host.querySelector('#el');
  el.setAttribute('data-vd-motion', "{ keyframes: { opacity: '0, 1' }, play: 'scroll', hold: 0.3 }");
  await until(() => el.hasAttribute('data-vm-motion'), 'activated', 3000);
  await frames(3);
  expect(el.style.getPropertyValue('--vm-rest'), 'no rest written while running').to.equal('');
  /** At the page top the element is below the viewport, before its range: the scrub paints its start, not the hold. */
  near(opacity(el), 0, 'opacity driven by scroll');
});

/**
 * The resting element is not on the native tier (re-activation while resting does not opt it in), so the override case
 * arises only from the CSS: the tail is page-wide and the native rule applies wherever the mark is. Marked by hand
 * here, where the engine has view timelines, the native rule's `view()` timeline and running state must still lose to
 * the tail.
 */
it('where the engine has view timelines, the tail still rests an element on the native tier', async function () {
  if (!CSS.supports('animation-timeline: view()')) this.skip();
  const el = await rested("{ keyframes: { opacity: '0, 1' }, play: 'scroll' }");
  expect(el.hasAttribute('data-vm-native'), 'CONTROL: resting does not opt the element into the native tier').to.equal(false);
  el.setAttribute('data-vm-native', '');
  await frames(2);
  expect(getComputedStyle(el).animationTimeline, 'the tail overrides the native rule\'s timeline').to.equal('auto');
  near(opacity(el), 0.5, 'opacity at the centered rest, over the native rule');
});

/**
 * **The rule's own rest paints with no client at all.** The server declares a rest every geometry agrees on in the
 * element's rule (`--vm-rest: 0.5` for the default range), and writes nothing on the element. Its output goes into the
 * page without its `data-vd-motion`, so the wired client never takes it: whatever rests it is the served CSS alone.
 */
it('a server-rendered scrub rests at its rule\'s declared rest, with no client and nothing inline', async () => {
  const doc = new DOMParser().parseFromString(
    `<!doctype html><head></head><body><div id="srv" style="height:60px" data-vd-motion="{ keyframes: { opacity: '0, 1' } }">x</div></body>`,
    'text/html');
  expect(renderMotion(doc).rendered, 'CONTROL: the element rendered').to.equal(1);
  const served = doc.getElementById('srv');
  expect(served.getAttribute('style'), 'nothing inline but the page\'s own height').to.equal('height:60px');
  const css = [...doc.head.querySelectorAll('style')].map((s) => s.textContent).join('\n');
  expect(css, 'the rule declares the rest').to.contain('--vm-rest: 0.5;');
  served.removeAttribute('data-vd-motion');
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  const el = document.importNode(served, true);
  host.querySelector('#el').replaceWith(el);
  try {
    await emulateMedia({ reducedMotion: 'reduce' });
    await until(() => matchMedia('(prefers-reduced-motion: reduce)').matches, 'CONTROL: the setting to reach the page', 2000);
    await frames(2);
    expect(el.hasAttribute('data-vm-motion'), 'CONTROL: marked by the server').to.equal(true);
    expect(el.style.getPropertyValue('--vm-rest'), 'CONTROL: no client wrote a rest').to.equal('');
    near(opacity(el), 0.5, 'opacity at the declared rest');
  } finally {
    style.remove();
  }
});
