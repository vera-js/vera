/**
 * **`@verajs/motion/keyframes` in real engines**: a list that ends where it began is seen to move; an element that leaves
 * through the bottom plays back from where it was, a plain play and an endless loop alike, and turns round when it comes
 * back; a loop pauses with its parent off the screen and goes on from the same place; a gate matched on arrival rests;
 * reduced motion shows the end, unmoving. What the module writes is `tests/motion-keyframes.test.mjs`.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { until, ever, frames } from './until.js';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { intersection } from '../../packages/motion/dist/development/vera-motion-intersection.js';
import { keyframes } from '../../packages/motion/dist/development/vera-motion-keyframes.js';
import { playback } from '../../packages/motion/dist/development/vera-motion-playback.js';
import { OPEN, gatedBy } from '../fixtures/motion-when-texts.mjs';

/** The element's own painted offset, across: moving sideways never moves it over the trigger line. */
const across = (el) => { const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(el).transform); return m ? +m[1].split(',')[4] : 0; };
const HOP = "{ play: 1, keyframes: { translate-x: '0, 100, 0' } }";
const LOOP = "{ play: 1, ease: 'linear', loop: 'infinite', keyframes: { translate-x: '0, 100' } }";

let host;
before(() => { wireDirectives([motionHost, intersection, keyframes]); });
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); window.scrollTo(0, 0); });
afterEach(async () => {
  host.remove();
  window.scrollTo(0, 0);
  await emulateMedia({ reducedMotion: 'no-preference' });
});

/** An element in a section of its own, `below` viewports down, with a viewport of room after it. */
const mount = (value, below = 0) => {
  const spacer = document.createElement('div');
  spacer.style.height = `${below * 100}vh`;
  const section = document.createElement('section');
  const el = section.appendChild(document.createElement('div'));
  el.textContent = 'x';
  el.style.cssText = 'height: 40px; width: 40px';
  el.setAttribute('data-vd-motion', value);
  const after = document.createElement('div');
  after.style.height = '200vh';
  host.append(spacer, section, after);
  return el;
};
const into = (el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - innerHeight / 2);
/**
 * Reduced motion turned on or off, and heard by the page. The rules follow the setting at once and the page hears of it in a
 * later frame, so a timer in between reads a start that is about to go, and two changes in one frame are never heard at all
 * (no person makes them). Listened for after the module does, so it has done its part by then.
 */
const turned = async (reducedMotion) => {
  const query = matchMedia('(prefers-reduced-motion: reduce)');
  const heard = new Promise((resolve) => query.addEventListener('change', ({ matches }) => { if (matches === (reducedMotion === 'reduce')) resolve(); }));
  await emulateMedia({ reducedMotion });
  await heard;
};
/** Each frame's offset while `ms` pass. */
const trace = async (el, ms) => {
  const seen = [];
  for (const end = performance.now() + ms; performance.now() < end;) {
    seen.push(across(el));
    await frames(1);
  }
  return seen;
};

describe('multi-step plays and loops in a real engine', () => {
  it('a `when` left open is refused, and neither element of a list with it is marked or at rest', async () => {
    for (const when of OPEN) {
      const value = gatedBy(when, 0.4).replace("'0.4, 1'", "'0.4, 0.9, 0.4'");
      const pair = [mount(value), mount(value)], plain = mount(HOP);
      await until(() => plain.hasAttribute('data-vm-motion'), `CONTROL: ${when}: a list after them starts`, 3000);
      for (const el of pair) expect([el.hasAttribute('data-vm-motion'), getComputedStyle(el).filter], when).to.deep.equal([false, 'none']);
      host.replaceChildren();
    }
  });

  it('a list that ends where it began goes there and back', async () => {
    const el = mount(HOP);
    await until(() => across(el) > 50, 'the middle of the list to be painted', 3000);
    await until(() => across(el) === 0 && el.getAnimations()[0]?.playState === 'finished', 'the end, back at the start', 3000);
  });

  for (const [what, value] of [['a play', "{ play: 1, ease: 'linear', keyframes: { translate-x: '0, 60, 100', opacity: '1, 1, 1' } }"], ['an endless loop', LOOP]]) {
    it(`${what} that leaves through the bottom plays back from where it was, and rests at its start`, async () => {
      const el = mount(value, 2);
      into(el);
      await until(() => across(el) > 30 && across(el) < 80, 'it to be part of the way', 4000);
      const from = across(el);
      window.scrollTo(0, 0);
      await until(() => !el.hasAttribute('data-vm-on'), 'it to leave', 3000);
      const way = await trace(el, 250);
      const near = Math.max(...way.slice(0, 3));
      expect(near, `it did not jump to its start (${from}: ${way.slice(0, 5)})`).to.be.above(10);
      expect(way[way.length - 1], 'and it is on its way back').to.be.below(near);
      expect(way.every((x, i) => i < 4 || x <= way[i - 1] + 0.5), `only ever backwards: ${way}`).to.equal(true);
      await until(() => across(el) === 0 && !el.hasAttribute('data-vm-back'), 'its start, with nothing left running', 3000);
      expect(el.getAnimations().length).to.equal(0);
    });
  }

  for (const [what, turn] of [['on its way back', 0], ['waiting its turn to go back', 2]]) {
    it(`a loop ${what} when reduced motion is turned on is done with it: allowed again, nothing runs and it is at its start`, async () => {
      const el = mount(LOOP, 2);
      into(el);
      await until(() => across(el) > 50 && across(el) < 90, 'it to be part of the way', 4000);
      /** A stagger's wait before the way back, in plays, as the stagger module writes it. */
      if (turn) el.style.setProperty('--vm-sb', String(turn));
      window.scrollTo(0, 0);
      await until(() => el.hasAttribute('data-vm-back'), 'the way back to be marked', 3000);
      expect(el.getAnimations()[0].playState, 'CONTROL: the case it is').to.equal(turn ? 'paused' : 'running');
      await emulateMedia({ reducedMotion: 'reduce' });
      await until(() => el.getAnimations().length === 0, 'CONTROL: the animation gone', 1000);
      await until(() => !el.hasAttribute('data-vm-back'), 'the mark gone with it', 1000);
      await emulateMedia({ reducedMotion: 'no-preference' });
      expect(await ever(() => el.getAnimations().length > 0 || across(el) !== 0, turn ? 2300 : 500), 'nothing runs').to.equal(false);
    });
  }

  /** The engine sends the event a frame after; sent by hand, it comes as late as it could. */
  it('an animation taken away on an earlier way back says nothing about the one after it', async () => {
    const el = mount(LOOP, 2);
    /** Two plays to wait, so the second way back is still waiting when the event comes. */
    el.style.setProperty('--vm-sb', '2');
    const leaves = async () => {
      into(el);
      await until(() => across(el) > 50 && across(el) < 90, 'it to be part of the way', 4000);
      window.scrollTo(0, 0);
      await until(() => el.hasAttribute('data-vm-back'), 'the way back to be marked', 3000);
      return el.getAnimations()[0];
    };
    const first = await leaves();
    await emulateMedia({ reducedMotion: 'reduce' });
    await until(() => el.getAnimations().length === 0 && !el.hasAttribute('data-vm-back'), 'the first way back over', 1000);
    await emulateMedia({ reducedMotion: 'no-preference' });
    const second = await leaves();
    expect(second === first, 'CONTROL: a new animation').to.equal(false);
    expect(second.playState, 'CONTROL: it waits its turn').to.equal('paused');
    first.dispatchEvent(new Event('cancel'));
    expect(el.hasAttribute('data-vm-back'), 'the mark stays').to.equal(true);
    await until(() => second.playState === 'running', 'its turn to come', 3500);
    await until(() => across(el) === 0 && !el.hasAttribute('data-vm-back'), 'its start', 3000);
  });

  it('an endless loop that comes back during its way back goes on from there, and still repeats', async () => {
    const el = mount("{ play: 2, ease: 'linear', loop: 'infinite', keyframes: { translate-x: '0, 100' } }", 2);
    into(el);
    await until(() => across(el) > 50 && across(el) < 90, 'it to be part of the way', 4000);
    window.scrollTo(0, 0);
    await until(() => el.hasAttribute('data-vm-back'), 'the way back to begin', 3000);
    into(el);
    await until(() => el.hasAttribute('data-vm-on') && !el.hasAttribute('data-vm-back'), 'it to come back', 3000);
    const [first] = await trace(el, 30);
    expect(first, 'from where it was, not from its start').to.be.above(5);
    const seen = await trace(el, 2600);
    expect(seen.some((x, i) => i > 0 && seen[i - 1] - x > 50), 'an end and a new beginning').to.equal(true);
  });

  it('an alternating loop waits its gap at each turn, the start as long as the end, and begins at once', async () => {
    const el = mount("{ play: 0.3, ease: 'linear', loop: 'infinite alternate gap 0.4', keyframes: { translate-x: '0, 100' } }");
    await until(() => el.hasAttribute('data-vm-on'), 'the loop to start', 3000);
    const began = performance.now();
    /** Over a pixel: the first value is a rounded share of the pass, a hair over 0 before the animation has begun. */
    await until(() => across(el) > 1, 'it to move', 3000);
    expect(performance.now() - began, 'no wait before the first pass').to.be.below(200);
    /** How long each whole stay at an end lasts, by the animation's own clock. */
    const stays = { 0: [], 100: [] };
    let [value, since] = [null, 0];
    for (const end = performance.now() + 3200; performance.now() < end; await frames(1)) {
      const now = document.timeline.currentTime;
      const x = across(el);
      const at = x < 0.01 ? 0 : x > 99.99 ? 100 : null;
      if (at === value) continue;
      if (value !== null) stays[value].push(now - since);
      [value, since] = [at, now];
    }
    for (const end of [0, 100]) {
      expect(stays[end].length, `CONTROL: turns seen at ${end}`).to.be.above(0);
      for (const ms of stays[end]) expect(ms, `the stay at ${end}: ${stays[end]}`).to.be.within(300, 500);
    }
  });

  it('a loop pauses while its parent is off the screen, and goes on from the same place', async () => {
    const el = mount(LOOP);
    await until(() => across(el) > 0, 'the loop to run', 3000);
    /** Off through the TOP: the play driver leaves it on, so only the pause stops it. */
    window.scrollTo(0, innerHeight * 1.5);
    await until(() => el.getAnimations()[0]?.playState === 'paused', 'the pause', 3000);
    expect(el.hasAttribute('data-vm-on'), 'CONTROL: it has not left').to.equal(true);
    /** An engine takes a pause at its next frame, and the place moves until then. */
    await until(() => !el.getAnimations()[0].pending, 'the pause to be taken', 1000);
    const at = across(el);
    expect(await ever(() => across(el) !== at, 300), 'it holds still').to.equal(false);
    window.scrollTo(0, 0);
    await until(() => el.getAnimations()[0]?.playState === 'running', 'it to run again', 3000);
    expect(el.getAnimations().length, 'the same animation').to.equal(1);
  });

  it('several that leave together all play back from where they were', async () => {
    const first = mount(LOOP, 2);
    const all = [first, ...[0, 1].map(() => first.parentElement.appendChild(first.cloneNode(true)))];
    into(first);
    await until(() => all.every((el) => across(el) > 40 && across(el) < 90), 'each to be part of the way', 4000);
    /** Read as each is marked, before a frame passes: a look some frames later finds them at their start where one was long. */
    const turns = new Map();
    const watch = new MutationObserver((records) => {
      for (const { target } of records) if (target.hasAttribute('data-vm-back') && !turns.has(target)) turns.set(target, [target.getAnimations()[0]?.playbackRate, across(target)]);
    });
    for (const el of all) watch.observe(el, { attributes: true, attributeFilter: ['data-vm-back'] });
    window.scrollTo(0, 0);
    await until(() => turns.size === 3, () => `all three to turn back, and it is ${turns.size}`, 3000);
    watch.disconnect();
    expect(all.map((el) => turns.get(el)[0]), 'on their way back').to.deep.equal([-1, -1, -1]);
    for (const el of all) expect(turns.get(el)[1], 'part of the way').to.be.above(5);
    await until(() => all.every((el) => across(el) === 0 && !el.hasAttribute('data-vm-back')), 'their start', 3000);
  });

  it('a loop whose way back is done, out of view, pauses again the next time it is off the screen', async () => {
    const el = mount(LOOP, 2);
    into(el);
    await until(() => across(el) > 50 && across(el) < 90, 'it to be part of the way', 4000);
    window.scrollTo(0, 0);
    await until(() => el.hasAttribute('data-vm-back'), 'the way back to begin', 3000);
    await until(() => !el.hasAttribute('data-vm-back'), 'the way back to end out of view', 3000);
    expect(across(el), 'at its start').to.equal(0);
    into(el);
    await until(() => across(el) > 5, 'it to run again', 3000);
    /** Off through the top, which leaves it on. */
    window.scrollBy(0, innerHeight * 1.5);
    await until(() => el.getAnimations()[0]?.playState === 'paused', 'the pause', 3000);
    expect(el.hasAttribute('data-vm-on'), 'CONTROL: it has not left').to.equal(true);
  });

  it('a loop that is still seen goes on with its parent off the screen: a fixed one, and one under a parent with no box', async () => {
    const fixed = mount(LOOP);
    fixed.style.cssText += '; position: fixed; top: 10px; left: 10px';
    /** Placed before it starts, as a page's own CSS would have it. */
    fixed.setAttribute('data-vd-motion', LOOP.replace('play: 1', 'play: 1.1'));
    await until(() => across(fixed) > 0, 'the fixed loop to run', 3000);
    window.scrollTo(0, innerHeight * 1.5);
    expect(await ever(() => fixed.getAnimations()[0]?.playState !== 'running', 400), 'fixed: never paused').to.equal(false);
    window.scrollTo(0, 0);
    const plain = mount(LOOP);
    plain.parentElement.style.display = 'contents';
    plain.setAttribute('data-vd-motion', LOOP.replace('play: 1', 'play: 1.2'));
    into(plain);
    await until(() => across(plain) > 0, 'the loop under a parent with no box to run', 3000);
    expect(await ever(() => plain.getAnimations()[0]?.playState !== 'running', 400), 'seen: it goes on').to.equal(false);
  });

  it('a gate matched on arrival shows its end at once, and plays when it is opened later', async () => {
    const value = "{ play: 1, ease: 'linear', when: '.open', keyframes: { translate-x: '0, 20, 100', opacity: '1, 1, 1' } }";
    const el = mount(value);
    el.className = 'open';
    let short = false;
    for (let i = 0; i < 20; i++) {
      await frames(1);
      if (el.hasAttribute('data-vm-motion') && across(el) !== 100) short = true;
    }
    expect(el.hasAttribute('data-vm-on'), 'CONTROL: it started').to.equal(true);
    expect(short, 'never short of its end').to.equal(false);
    el.className = '';
    await until(() => across(el) === 0, 'closed: its start', 1000);
    el.className = 'open';
    expect(await ever(() => across(el) > 0 && across(el) < 90, 900), 'opened later: it plays').to.equal(true);
  });

  it('a list that has played does not play again when reduced motion is turned on and off; its gate still plays it anew', async () => {
    host.className = 'shut';
    const el = mount("{ play: 0.4, ease: 'linear', when: '.open *', keyframes: { translate-x: '0, 60, 100', opacity: '1, 1, 1' } }");
    await until(() => el.hasAttribute('data-vm-on'), 'it to be seen', 3000);
    host.className = 'open';
    await until(() => el.getAnimations()[0]?.playState === 'finished', 'its play', 3000);
    const events = [];
    el.addEventListener('animationstart', () => events.push('start'));
    await turned('reduce');
    await until(() => el.getAnimations().length === 0, 'CONTROL: the animation gone', 1000);
    await turned('no-preference');
    expect(await ever(() => Math.abs(across(el) - 100) > 0.5, 300), 'it stays at its end').to.equal(false);
    expect(events.length > 0, 'CONTROL: the rules did bring a new animation').to.equal(true);
    host.className = 'shut';
    await until(() => el.getAnimations().length === 0, 'the gate shut', 1000);
    host.className = 'open';
    await until(() => across(el) > 5 && across(el) < 95, 'it to play again', 1000);
  });

  /**
   * **Motion turned off during a loop**: it shows the rest it would have had with motion off from the start, wherever it was,
   * and `finished` settles. Allowed again, it runs from its first pass if it is still on.
   */
  const off = () => emulateMedia({ reducedMotion: 'reduce' });
  const on = () => emulateMedia({ reducedMotion: 'no-preference' });
  /** Whether `finished`, read now, has settled: a box, since a settled promise cannot be asked. */
  const settling = (el) => {
    const box = { done: false };
    playback(el).finished.then(() => { box.done = true; });
    return box;
  };
  for (const [where, value, rest] of [
    ['in a pass', "{ play: 1, ease: 'linear', loop: 3, keyframes: { translate-x: '0, 100' } }", 100],
    ['in a gap', "{ play: 0.2, ease: 'linear', loop: 'infinite gap 2', keyframes: { translate-x: '0, 60' } }", 60],
    ["in a pass, with hold: 'start'", "{ play: 1, ease: 'linear', hold: 'start', loop: 'infinite', keyframes: { translate-x: '0, 100' } }", 0],
  ]) {
    it(`motion turned off during a loop, ${where}: its rest at once, finished settles, and it starts afresh when allowed`, async () => {
      const el = mount(value);
      await until(() => across(el) > 5, 'it to run', 3000);
      if (where === 'in a gap') await until(() => across(el) === 60, 'the gap', 1000);
      const finished = settling(el);
      await frames(3);
      expect(finished.done, 'CONTROL: pending while it runs').to.equal(false);
      await off();
      await until(() => el.getAnimations().length === 0, 'nothing to run', 1000);
      expect(across(el), 'its rest').to.equal(rest);
      await until(() => finished.done, 'finished to settle', 1000);
      await on();
      await until(() => el.getAnimations()[0]?.playState === 'running', 'it to run again', 1000);
      expect(el.getAnimations()[0].effect.getComputedTiming().currentIteration, 'from its first pass').to.equal(0);
    });
  }

  it('motion turned off while a loop is paused out of view: finished settles, and allowed again it waits there from its start', async () => {
    const el = mount("{ play: 1, ease: 'linear', loop: 3, keyframes: { translate-x: '0, 100' } }");
    await until(() => across(el) > 40, 'it to run', 3000);
    window.scrollTo(0, 2 * innerHeight);
    await until(() => el.getAnimations()[0].playState === 'paused', 'the pause', 3000);
    const finished = settling(el);
    expect(await ever(() => finished.done, 300), 'CONTROL: pending while it is paused').to.equal(false);
    await off();
    await until(() => finished.done && el.getAnimations().length === 0, 'finished to settle', 1000);
    expect(across(el), 'its rest').to.equal(100);
    await on();
    await until(() => el.getAnimations()[0]?.playState === 'paused', 'it to wait out of view', 1000);
    expect(across(el), 'at its beginning').to.be.below(20);
    into(el);
    await until(() => across(el) > 40, 'it to run when it is seen', 3000);
  });

  for (const count of ['2', "'2 alternate'"]) {
    it(`a loop of ${count} that has run its count stays at its rest when motion is turned off and on again`, async () => {
      const el = mount(`{ play: 0.3, ease: 'linear', loop: ${count}, keyframes: { translate-x: '0, 100' } }`);
      await until(() => el.getAnimations()[0]?.playState === 'finished', 'its count', 4000);
      const rest = count === '2' ? 100 : 0;
      /** WebKit says `finished` between two frames, with the last frame's style still on the element (3 of 100, once in a full run). */
      await until(() => across(el) === rest, 'CONTROL: where its last pass ended', 1000);
      const events = [];
      el.addEventListener('animationstart', () => events.push('start'));
      await turned('reduce');
      await until(() => el.getAnimations().length === 0, 'CONTROL: the animation gone', 1000);
      await turned('no-preference');
      expect(await ever(() => Math.abs(across(el) - rest) > 0.5, 500), 'nothing runs').to.equal(false);
      expect(events.length > 0, 'CONTROL: the rules did bring a new animation').to.equal(true);
    });
  }

  it('a loop that has run its count, then edited to an endless one, runs when motion is turned off and on again, and nothing throws', async () => {
    const value = (count) => `{ play: 0.3, ease: 'linear', loop: ${count}, keyframes: { translate-x: '0, 100' } }`;
    const el = mount(value('2'));
    await until(() => el.getAnimations()[0]?.playState === 'finished', 'its count', 4000);
    const thrown = [];
    const heard = (event) => { thrown.push(event.message); event.preventDefault(); };
    window.addEventListener('error', heard);
    /** The test runner's own, which fails the row for the control's error too. */
    const runner = window.onerror;
    window.onerror = null;
    try {
      el.setAttribute('data-vd-motion', value("'infinite'"));
      const endless = () => el.getAnimations()[0]?.playState === 'running' && el.getAnimations()[0].effect.getTiming().iterations === Infinity;
      await until(endless, 'the new value to run', 3000);
      await off();
      await until(() => el.getAnimations().length === 0, 'CONTROL: the animation gone', 1000);
      await on();
      await until(endless, 'it to run again', 1000);
      /** A frame past the change, so a listener of it that throws has been heard. */
      await frames(2);
      expect(thrown, 'an endless animation cannot be put at its end').to.deep.equal([]);
      window.dispatchEvent(new ErrorEvent('error', { message: 'control' }));
      expect(thrown, 'CONTROL: an error is heard').to.deep.equal(['control']);
    } finally {
      window.removeEventListener('error', heard);
      window.onerror = runner;
    }
  });

  it('a loop beside `play: 0` is left out: the element is at its end at once and nothing runs', async () => {
    for (const loop of ['2', "'infinite'", "'infinite gap 0.5'"]) {
      const el = mount(`{ play: 0, loop: ${loop}, keyframes: { translate-x: '0, 100' } }`);
      into(el);
      await until(() => el.hasAttribute('data-vm-on'), 'it to start', 3000);
      await until(() => across(el) === 100, `${loop}: its end`, 500);
      expect(await ever(() => across(el) !== 100 || el.getAnimations().some((a) => a.playState === 'running'), 700), loop).to.equal(false);
      host.textContent = '';
      window.scrollTo(0, 0);
    }
  });

  it('reduced motion: a loop shows its end and nothing runs, for every motion on the page', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const first = mount(HOP);
    const el = mount(LOOP);
    const held = mount("{ play: 1, loop: 'infinite', hold: 'start', keyframes: { translate-x: '0, 100' } }");
    /** Each has room of its own below it, so the loop is brought into view. */
    into(el);
    await until(() => el.hasAttribute('data-vm-on'), 'the loop to start', 3000);
    expect([across(first), across(el), across(held)]).to.deep.equal([0, 100, 0]);
    expect(first.getAnimations().length + el.getAnimations().length + held.getAnimations().length).to.equal(0);
    await emulateMedia({ reducedMotion: 'no-preference' });
    await until(() => el.getAnimations().length === 1, 'CONTROL: with motion allowed it runs', 3000);
  });
});
