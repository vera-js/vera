/**
 * **`@verajs/motion/playback`'s `finished` on an element kinetics plays frame by frame.** Such a play has no
 * animation the browser runs, so `finished` asks kinetics (`vm:motion:wait`) and settles when the play arrives or is stopped. Without the
 * asking it settled at once, while the element was still moving. A file of its own: this page has kinetics and no
 * `./keyframes`, and two transform keys whose three stops differ in shape, which no one transition carries, so kinetics plays them frame by frame.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { until, ever } from './until.js';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { intersection } from '../../packages/motion/dist/development/vera-motion-intersection.js';
import { scroll } from '../../packages/motion/dist/development/vera-motion-scroll.js';
import { kinetics } from '../../packages/motion/dist/development/vera-motion-kinetics.js';
import { stagger } from '../../packages/motion/dist/development/vera-motion-stagger.js';
import { playback } from '../../packages/motion/dist/development/vera-motion-playback.js';

const across = (el) => { const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(el).transform); return m ? +m[1].split(',')[4] : 0; };
/** Out past its end and back to 100, so the place it rests at is neither its start nor its farthest. */
const LIST = "keyframes: { translate-x: '0, 200, 100', translate-y: '0, 1, 2' }";

/**
 * The page's pointer, turned coarse by a row: with `disableOnTouch` that is the shipped way to switch motion off while it
 * runs, the path `disableMotion()` takes (no entry a page loads exports that). Every other query is the engine's.
 */
const coarse = Object.assign(new EventTarget(), { matches: false });
const turnCoarse = (matches) => {
  coarse.matches = matches;
  coarse.dispatchEvent(Object.assign(new Event('change'), { matches }));
};

let host;
let ask;
before(() => {
  ask = window.matchMedia;
  window.matchMedia = (query) => (query === '(pointer: coarse)' ? coarse : ask.call(window, query));
  wireDirectives([motionHost, intersection, scroll, stagger, kinetics({ disableOnTouch: true })]);
});
after(() => { window.matchMedia = ask; });
beforeEach(() => { host = document.body.appendChild(document.createElement('div')); window.scrollTo(0, 0); });
afterEach(async () => {
  host.remove();
  await emulateMedia({ reducedMotion: 'no-preference' });
});

const add = (value, parent = host) => {
  const el = parent.appendChild(document.createElement('div'));
  el.style.cssText = 'height: 40px; width: 40px';
  el.setAttribute('data-vd-motion', value);
  return el;
};
/** The element once it moves, by no animation the browser runs: kinetics puts a paused one in its place each frame. */
const moving = async (el) => {
  await until(() => across(el) > 5, 'CONTROL: it moves', 3000);
  expect(el.getAnimations().map((animation) => animation.playState), 'CONTROL: frame by frame').to.deep.equal(['paused']);
  return el;
};
/** Whether `finished`, read now, has settled, and where the element was as it did. */
const watch = (el) => {
  const state = { settled: false, at: NaN };
  state.done = playback(el).finished.then(() => { state.settled = true; state.at = across(el); });
  return state;
};

describe('finished on an element kinetics plays', () => {
  it('settles when the play arrives, for every reader, and at once after', async () => {
    const el = await moving(add(`{ play: 0.6, ease: 'linear', ${LIST} }`));
    const one = watch(el);
    const two = watch(el);
    await one.done;
    await two.done;
    /** By its place and not by the time: a busy machine can take the whole play in a few frames. Settled at once, it would be near its start. */
    expect(one.at, 'the first reader, as it arrived').to.be.closeTo(100, 0.5);
    expect(two.at, 'the second').to.be.closeTo(100, 0.5);
    const after = watch(el);
    await until(() => after.settled, 'finished with nothing left to play', 300);
  });

  it('a gate that closes and opens again during the play is one run: it settles at the end of that', async () => {
    host.className = 'open';
    const el = await moving(add(`{ play: 0.8, ease: 'linear', when: '.open *', ${LIST} }`));
    const run = watch(el);
    await until(() => across(el) > 100, 'part of the way', 2000);
    host.className = '';
    /** `when` is read again when the element's own attributes change, or the page scrolls. */
    el.setAttribute('data-turn', '1');
    expect(await ever(() => run.settled, 100), 'on its way back').to.equal(false);
    host.className = 'open';
    el.setAttribute('data-turn', '2');
    expect(await ever(() => run.settled, 100), 'turned round').to.equal(false);
    await run.done;
    expect(across(el)).to.be.closeTo(100, 0.5);
    host.className = '';
    el.setAttribute('data-turn', '3');
    const back = watch(el);
    await back.done;
    expect(back.at, 'all the way back').to.be.closeTo(0, 0.5);
  });

  it('settles when the play is stopped: the element gone, its group torn down, motion reduced during it', async () => {
    const gone = await moving(add(`{ play: 4, ${LIST} }`));
    const first = watch(gone);
    expect(await ever(() => first.settled, 100), 'CONTROL: it goes on').to.equal(false);
    gone.remove();
    await until(() => first.settled, 'the element gone', 500);

    const group = host.appendChild(document.createElement('div'));
    group.setAttribute('data-vd-motion-group', '');
    const member = await moving(add(`{ play: 4, ${LIST} }`, group));
    const second = watch(member);
    expect(await ever(() => second.settled, 100), 'CONTROL: a member goes on').to.equal(false);
    group.removeAttribute('data-vd-motion-group');
    await until(() => second.settled, 'its group torn down', 500);

    const reduced = await moving(add(`{ play: 4, ${LIST} }`));
    const third = watch(reduced);
    expect(await ever(() => third.settled, 100), 'CONTROL: the third goes on').to.equal(false);
    await emulateMedia({ reducedMotion: 'reduce' });
    await until(() => third.settled, 'motion reduced', 1000);
    expect(across(reduced), 'at its end').to.be.closeTo(100, 0.5);
  });

  it('settles when motion is switched off during the play', async () => {
    const el = await moving(add(`{ play: 4, ${LIST} }`));
    const run = watch(el);
    expect(await ever(() => run.settled, 100), 'CONTROL: it goes on').to.equal(false);
    turnCoarse(true);
    try {
      await until(() => run.settled, 'motion switched off', 500);
      expect(across(el), "back to the page's own style").to.equal(0);
    } finally {
      turnCoarse(false);
    }
  });

  it('a staggered element still waiting its turn is pending until its own arrival', async () => {
    const group = host.appendChild(document.createElement('div'));
    group.setAttribute('data-vd-motion', "{ stagger: '50%' }");
    const [first, second] = [0, 1].map(() => add(`{ play: 1.2, ease: 'linear', ${LIST} }`, group));
    await moving(first);
    expect(across(second), 'CONTROL: the second waits its turn').to.equal(0);
    const one = watch(first);
    const two = watch(second);
    await one.done;
    expect(two.settled, 'the first has arrived, the second has not').to.equal(false);
    await two.done;
    expect(across(second)).to.be.closeTo(100, 0.5);
  });

  it('an edited value plays again, and finished waits for the new play', async () => {
    const el = await moving(add(`{ play: 4, ${LIST} }`));
    const run = watch(el);
    el.setAttribute('data-vd-motion', "{ play: 0.6, ease: 'linear', keyframes: { translate-x: '0, 200, 60', translate-y: '0, 1, 2' } }");
    expect(await ever(() => run.settled, 150), 'the new play').to.equal(false);
    await run.done;
    expect(across(el)).to.be.closeTo(60, 0.5);
  });

  it('an edit that takes `play` away stops the ramp, and finished settles', async () => {
    const el = await moving(add(`{ play: 30, ease: 'linear', ${LIST} }`));
    const run = watch(el);
    expect(await ever(() => run.settled, 100), 'CONTROL: while it plays').to.equal(false);
    el.setAttribute('data-vd-motion', `{ ${LIST} }`);
    await until(() => run.settled, 'finished once nothing plays', 1000);
  });

  it('is heard from inside a shadow root', async () => {
    const root = host.attachShadow({ mode: 'open' });
    const el = add(`{ play: 0.6, ease: 'linear', ${LIST} }`, root);
    let asked = null;
    const hear = (event) => { asked = event.detail.element; };
    document.addEventListener('vm:motion:wait', hear, true);
    try {
      playback(el).finished.then(() => {});
      await until(() => asked !== null, 'the question at the document', 500);
      expect(asked === el).to.equal(true);
    } finally {
      document.removeEventListener('vm:motion:wait', hear, true);
    }
  });

  it('a run-once play says it is complete before finished settles', async () => {
    const el = add(`{ play: 0.5, run-once: true, ${LIST} }`);
    const order = [];
    el.addEventListener('vd:motion:complete', () => order.push('complete'));
    await moving(el);
    await playback(el).finished.then(() => order.push('finished'));
    expect(order.join()).to.equal('complete,finished');
  });

  it('a scrub is not a play: finished settles at once', async () => {
    const el = add("{ play: 'scroll', inertia: 2, keyframes: { translate-x: '0, 200, 100' } }");
    await until(() => el.hasAttribute('data-vm-motion'), 'its rules', 3000);
    const run = watch(el);
    await until(() => run.settled, 'a scrub', 300);
  });
});
