/**
 * **`@verajs/motion/playback` in real engines**, over both ways the lean host plays: a transition (the play driver) and a
 * CSS animation (`./keyframes`). Each call is read by what the element shows.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { until, ever, frames } from './until.js';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { intersection } from '../../packages/motion/dist/development/vera-motion-intersection.js';
import { keyframes } from '../../packages/motion/dist/development/vera-motion-keyframes.js';
import { stagger } from '../../packages/motion/dist/development/vera-motion-stagger.js';
import { playback } from '../../packages/motion/dist/development/vera-motion-playback.js';

const across = (el) => { const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(el).transform); return m ? +m[1].split(',')[4] : 0; };
const KINDS = {
  'a transition': "{ play: 1, ease: 'linear', keyframes: { translate-x: '0, 100' } }",
  'a list of stops': "{ play: 1, ease: 'linear', keyframes: { translate-x: '0, 50, 100', opacity: '1, 1, 1' } }",
};

let host;
before(() => { wireDirectives([motionHost, intersection, stagger, keyframes]); });
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); window.scrollTo(0, 0); });
afterEach(async () => {
  host.remove();
  await emulateMedia({ reducedMotion: 'no-preference' });
});

const mount = async (value, parent = host) => {
  const el = parent.appendChild(document.createElement('div'));
  el.style.cssText = 'height: 40px; width: 40px';
  el.setAttribute('data-vd-motion', value);
  await until(() => el.hasAttribute('data-vm-on'), 'it to start', 3000);
  return el;
};

/** A parent no taller than its element: a loop pauses once neither it nor its parent is in view, and `host` is the page. */
const section = () => host.appendChild(document.createElement('section'));

describe('playback', () => {
  for (const [kind, value] of Object.entries(KINDS)) {
    it(`${kind}: pause holds it, play goes on, finished settles at the end`, async () => {
      const el = await mount(value);
      await until(() => across(el) > 10, 'CONTROL: it moves', 3000);
      const it = playback(el).pause();
      await frames(2);
      const at = across(el);
      expect(await ever(() => across(el) !== at, 200), 'held').to.equal(false);
      expect(at, 'part of the way').to.be.within(1, 95);
      await it.play().finished;
      expect(across(el)).to.equal(100);
    });

    it(`${kind}: seek goes to a place and holds there, from the middle, the end, and after a way back`, async () => {
      const el = await mount(value);
      const it = playback(el);
      it.seek(0.5);
      expect(across(el)).to.be.closeTo(50, 1);
      await it.play().finished;
      it.seek(0.25);
      expect(across(el), 'from its end').to.be.closeTo(25, 1);
      expect(await ever(() => Math.abs(across(el) - 25) > 1, 150), 'held').to.equal(false);
    });

    it(`${kind}: reverse plays back to the start, and play from the end begins again`, async () => {
      const el = await mount(value);
      const it = playback(el);
      await it.finished;
      expect(across(el), 'CONTROL: at its end').to.equal(100);
      it.play();
      await frames(2);
      expect(across(el), 'again from the start').to.be.below(60);
      await it.finished;
      it.reverse();
      expect(await ever(() => across(el) > 5 && across(el) < 95, 900), 'on its way back').to.equal(true);
      await it.finished;
      expect(across(el)).to.equal(0);
    });

    it(`${kind}: rate is how fast it plays, and two calls drive one play`, async () => {
      const el = await mount(value);
      await playback(el).finished;
      playback(el).rate = 4;
      expect(playback(el).rate).to.equal(4);
      playback(el).rate = -1;
      expect(playback(el).rate, 'a rate that is none is left out').to.equal(4);
      const began = performance.now();
      await playback(el).play().finished;
      expect(performance.now() - began, 'a 1 s play at 4').to.be.below(700);
    });
  }

  it('rate holds on the way back of a list, a loop included; an endless loop\'s last place is its end', async () => {
    for (const value of [KINDS['a list of stops'], "{ play: 1, ease: 'linear', loop: 'infinite', keyframes: { translate-x: '0, 100' } }"]) {
      const el = await mount(value);
      const it = playback(el);
      it.rate = 2;
      it.seek(1);
      expect(across(el), value).to.be.closeTo(100, 1);
      it.seek(0.6);
      it.reverse();
      await until(() => el.getAnimations()[0]?.playbackRate < 0, 'the way back', 1000);
      expect(el.getAnimations()[0].playbackRate, value).to.equal(-2);
      await it.finished;
      expect(across(el)).to.equal(0);
    }
  });

  it('a finite loop turned round before its way back is done is still one run: its count begins again, and finished settles at the end of that', async () => {
    const el = await mount("{ play: 0.6, ease: 'linear', loop: 2, keyframes: { translate-x: '0, 100' } }");
    const it = playback(el);
    const [loop] = el.getAnimations();
    const pass = () => loop.effect.getComputedTiming();
    let settled = false;
    const done = it.finished.then(() => { settled = true; });
    await until(() => pass().currentIteration === 1 && pass().progress > 0.5, 'its second pass', 3000);
    it.reverse();
    await until(() => loop.playbackRate < 0, 'the way back', 1000);
    await frames(2);
    expect(settled, 'on its way back').to.equal(false);
    expect(across(el), 'CONTROL: turned round part of the way').to.be.above(0);
    it.play();
    await until(() => loop.playbackRate > 0, 'the turn', 1000);
    expect(pass().iterations).to.equal(2);
    expect(pass().currentIteration, 'the first of two again').to.equal(0);
    await until(() => pass().currentIteration === 1, 'the second pass again', 2000);
    expect(settled, 'before the end').to.equal(false);
    await done;
    expect(across(el)).to.equal(100);
  });

  it('a finite loop whose way back is done has ended that run: finished settles, and the next start is a new run of the whole count', async () => {
    const el = await mount("{ play: 0.4, ease: 'linear', loop: 2, keyframes: { translate-x: '0, 100' } }");
    const it = playback(el);
    const first = it.finished;
    await until(() => across(el) > 30, 'CONTROL: it moves', 3000);
    it.reverse();
    await first;
    expect(across(el), 'settled at its start').to.equal(0);
    it.play();
    let settled = false;
    const second = it.finished.then(() => { settled = true; });
    const [loop] = el.getAnimations();
    await until(() => loop.effect.getComputedTiming().currentIteration === 1, 'the second pass', 2000);
    expect(settled, 'before the end').to.equal(false);
    await second;
    expect(across(el)).to.equal(100);
  });

  it('a loop paused by the caller while it is off the screen is still paused when it is back, and plays when asked', async () => {
    const el = await mount("{ play: 1, ease: 'linear', loop: 'infinite', keyframes: { translate-x: '0, 100' } }", section());
    host.style.height = '400vh';
    try {
      await until(() => across(el) > 5, 'CONTROL: it moves', 3000);
      window.scrollTo(0, innerHeight * 1.5);
      const [loop] = el.getAnimations();
      await until(() => loop.playState === 'paused', 'the pause off screen', 3000);
      playback(el).pause();
      const seen = new Promise((resolve) => { new IntersectionObserver((entries, o) => { if (entries.some((e) => e.isIntersecting)) { o.disconnect(); resolve(); } }).observe(el); });
      window.scrollTo(0, 0);
      await seen;
      expect(await ever(() => loop.playState !== 'paused', 200), 'held').to.equal(false);
      playback(el).play();
      await until(() => loop.playState === 'running', 'it to run again', 1000);
    } finally {
      host.style.height = '';
    }
  });

  describe('a held loop starts for nothing but play', () => {
    const LOOP = "{ play: 1, ease: 'linear', loop: 'infinite', keyframes: { translate-x: '0, 100' } }";
    const GATED = LOOP.replace('{ play', "{ when: '.open *', play");
    const state = (el) => el.getAnimations()[0]?.playState;
    /** Still for longer than a pass's tenth: a running loop moves 20 px in it. */
    const still = async (el, what) => {
      /** An engine takes a pause at its next frame, and the place moves until then. */
      await frames(2);
      const at = across(el);
      expect(await ever(() => Math.abs(across(el) - at) > 1, 200), what).to.equal(false);
      return at;
    };
    const runs = async (el) => {
      playback(el).play();
      const at = across(el);
      await until(() => Math.abs(across(el) - at) > 5, 'play to run it', 2000);
    };
    /** Held at its start no run is under way, so `finished` settles at once. */
    const noRun = async (el) => {
      let settled = false;
      playback(el).finished.then(() => { settled = true; });
      await until(() => settled, 'finished, with no run to wait for', 300);
    };
    /** Below the first screen, so scrolling to the top takes it out through the bottom. */
    const below = async () => {
      host.style.cssText = 'padding-top: 150vh; height: 400vh';
      const el = host.appendChild(document.createElement('div'));
      el.style.cssText = 'height: 40px; width: 40px';
      el.setAttribute('data-vd-motion', LOOP);
      window.scrollTo(0, innerHeight);
      await until(() => across(el) > 30, 'CONTROL: it moves', 3000);
      return el;
    };
    const back = async (el) => {
      window.scrollTo(0, innerHeight);
      await until(() => el.hasAttribute('data-vm-on'), 'it to be back', 3000);
    };
    afterEach(() => {
      host.className = '';
      host.style.cssText = '';
    });

    it('out through the bottom it goes back to its start, and rests there on its return', async () => {
      const el = await below();
      playback(el).pause();
      expect(await still(el, 'held where it was')).to.be.above(5);
      window.scrollTo(0, 0);
      await until(() => !el.hasAttribute('data-vm-on') && !el.hasAttribute('data-vm-back'), 'it to have gone back', 3000);
      await back(el);
      expect(await still(el, 'on its return')).to.be.below(1);
      await noRun(el);
      await runs(el);
      let settled = false;
      playback(el).finished.then(() => { settled = true; });
      expect(await ever(() => settled, 150), 'a new run, with a finished of its own').to.equal(false);
    });

    it('back before it has gone all the way, it goes on to its start and rests there', async () => {
      const el = await below();
      await until(() => across(el) > 60, 'far enough for a way back', 2000);
      playback(el).pause();
      window.scrollTo(0, 0);
      await until(() => el.getAnimations()[0]?.playbackRate < 0, 'the way back', 3000);
      await back(el);
      expect(el.hasAttribute('data-vm-back'), 'CONTROL: back in view before it was done').to.equal(true);
      await until(() => !el.hasAttribute('data-vm-back'), 'the way back to end', 3000);
      expect(await still(el, 'at its start')).to.be.below(1);
      await runs(el);
      expect(el.getAnimations()[0].playbackRate, 'forward').to.be.above(0);
      expect(el.getAnimations()[0].effect.getComputedTiming().iterations, 'with its repeats').to.equal(Infinity);
    });

    it('paused on its way back it stays where it was paused, on its return too', async () => {
      const el = await below();
      await until(() => across(el) > 60, 'far enough for a way back', 2000);
      window.scrollTo(0, 0);
      await until(() => el.getAnimations()[0]?.playbackRate < 0, 'the way back', 3000);
      playback(el).pause();
      const at = await still(el, 'on its way back');
      await back(el);
      expect(await still(el, 'on its return')).to.be.closeTo(at, 1);
      await runs(el);
      expect(el.getAnimations()[0].playbackRate, 'forward').to.be.above(0);
      expect(el.getAnimations()[0].effect.getComputedTiming().iterations, 'with its repeats').to.equal(Infinity);
    });

    it('paused before it has started, it comes into view at its start and waits for play', async () => {
      host.style.cssText = 'padding-top: 150vh; height: 400vh';
      const el = host.appendChild(document.createElement('div'));
      el.style.cssText = 'height: 40px; width: 40px';
      el.setAttribute('data-vd-motion', LOOP);
      await until(() => el.hasAttribute('data-vm-armed'), 'it to be ready', 3000);
      expect(el.hasAttribute('data-vm-on'), 'CONTROL: it has not started').to.equal(false);
      playback(el).pause();
      await back(el);
      await until(() => state(el) === 'paused', 'its animation, held', 1000);
      expect(await still(el, 'in view')).to.be.below(1);
      await runs(el);
    });

    it('paused again while it waits its stagger turn to go back, it does not go', async () => {
      host.style.cssText = 'padding-top: 150vh; height: 400vh';
      /** Put in the page whole: an element whose value is written after it is in the page starts twice, and takes two places. */
      const group = document.createElement('div');
      group.setAttribute('data-vd-motion', "{ stagger: '80%' }");
      const [first, last] = [0, 1].map(() => {
        const el = group.appendChild(document.createElement('div'));
        el.style.cssText = 'height: 40px; width: 40px';
        el.setAttribute('data-vd-motion', LOOP);
        return el;
      });
      host.append(group);
      window.scrollTo(0, innerHeight);
      await until(() => across(first) > 40 && across(last) > 5, 'CONTROL: both move', 4000);
      /** The last in leaves first, so the first waits 0.8 s for its turn. */
      playback(first).pause();
      const at = await still(first, 'held');
      window.scrollTo(0, 0);
      await until(() => first.hasAttribute('data-vm-back') && last.getAnimations()[0]?.playbackRate < 0, 'the last on its way back', 3000);
      expect(first.getAnimations()[0].playbackRate, 'CONTROL: the first waits').to.be.above(0);
      playback(first).pause();
      expect(await ever(() => Math.abs(across(first) - at) > 1, 1100), 'past its turn').to.equal(false);
    });

    it('its gate closed and opened again leaves it at its start; let go, it pauses off screen and goes on as any loop', async () => {
      host.className = 'open';
      host.style.height = '400vh';
      const el = await mount(GATED, section());
      await until(() => across(el) > 20, 'CONTROL: it moves', 3000);
      playback(el).pause();
      host.className = '';
      await until(() => el.getAnimations().length === 0, 'the gate to close', 1000);
      host.className = 'open';
      await until(() => state(el) === 'paused', 'the new animation held', 1000);
      expect(await still(el, 'the gate open again')).to.be.below(1);
      await noRun(el);
      await runs(el);
      window.scrollTo(0, innerHeight * 1.5);
      await until(() => state(el) === 'paused', 'the pause off screen', 3000);
      window.scrollTo(0, 0);
      await until(() => state(el) === 'running', 'it to go on: nobody holds it', 3000);
    });

    it('play lets it go while its gate is closed and there is no animation to play', async () => {
      host.className = 'open';
      const el = await mount(GATED);
      await until(() => across(el) > 5, 'CONTROL: it moves', 3000);
      playback(el).pause();
      host.className = '';
      await until(() => el.getAnimations().length === 0, 'the gate to close', 1000);
      playback(el).play();
      host.className = 'open';
      await until(() => across(el) > 20, 'it to run', 3000);
    });

    it('reduced motion turned on and off leaves it at its start', async () => {
      const el = await mount(LOOP);
      await until(() => across(el) > 20, 'CONTROL: it moves', 3000);
      playback(el).pause();
      await emulateMedia({ reducedMotion: 'reduce' });
      await until(() => el.getAnimations().length === 0, 'the loop gone', 1000);
      await emulateMedia({ reducedMotion: 'no-preference' });
      await until(() => state(el) === 'paused', 'the new animation held', 1000);
      expect(await still(el, 'motion allowed again')).to.be.below(1);
      await noRun(el);
      await runs(el);
    });

    it('play under reduced motion lets it go: it runs when motion is allowed again', async () => {
      const el = await mount(LOOP);
      await until(() => across(el) > 20, 'CONTROL: it moves', 3000);
      playback(el).pause();
      await emulateMedia({ reducedMotion: 'reduce' });
      await until(() => el.getAnimations().length === 0, 'the loop gone', 1000);
      playback(el).play();
      expect(el.getAnimations().length, 'nothing runs under reduced motion').to.equal(0);
      await emulateMedia({ reducedMotion: 'no-preference' });
      await until(() => across(el) > 20 && state(el) === 'running', 'it to run', 3000);
    });

    it('seek holds it in its place, and a new value starts afresh', async () => {
      host.style.height = '400vh';
      const el = await mount(LOOP);
      playback(el).seek(0.5);
      window.scrollTo(0, innerHeight * 1.5);
      await frames(4);
      window.scrollTo(0, 0);
      await frames(4);
      expect(await still(el, 'back from off screen')).to.be.closeTo(50, 1);
      el.setAttribute('data-vd-motion', LOOP.replace('100', '80'));
      await until(() => !el.hasAttribute('data-vm-held') && across(el) > 5 && state(el) === 'running', 'the new value to run', 3000);
    });
  });

  it('finished read first on the way back of a run that has settled is pending, and settles at the start', async () => {
    const el = await mount("{ play: 0.6, ease: 'linear', loop: 2, keyframes: { translate-x: '0, 100' } }");
    const it = playback(el);
    await it.finished;
    expect(across(el), 'CONTROL: its count is done').to.equal(100);
    it.reverse();
    await until(() => el.getAnimations()[0]?.playbackRate < 0, 'the way back', 1000);
    let settled = false;
    const back = it.finished.then(() => { settled = true; });
    expect(await ever(() => settled, 100), 'on its way back').to.equal(false);
    await back;
    expect(across(el)).to.equal(0);
  });

  for (const [kind, value] of [['a list', KINDS['a list of stops']], ['a finite loop', "{ play: 0.6, ease: 'linear', loop: 2, keyframes: { translate-x: '0, 100' } }"]]) {
    it(`${kind} reversed the moment it has settled goes all the way back: the end of its play, heard a frame later, does not end that`, async () => {
      const el = await mount(value);
      const [animation] = el.getAnimations();
      let ends = 0;
      animation.addEventListener('finish', () => { ends++; });
      await playback(el).finished;
      expect(ends, 'CONTROL: the event is still to come').to.equal(0);
      playback(el).reverse();
      await until(() => ends === 1, 'the event', 1000);
      await frames(2);
      expect(el.hasAttribute('data-vm-back'), 'on its way back').to.equal(true);
      expect(across(el), 'part of the way').to.be.within(1, 99);
      await playback(el).finished;
      expect(across(el)).to.equal(0);
    });
  }

  it('a settled run turned round on its way back is a new run of the whole count, whenever its finished was read', async () => {
    const el = await mount("{ play: 0.6, ease: 'linear', loop: 2, keyframes: { translate-x: '0, 100' } }");
    const it = playback(el);
    await it.finished;
    it.reverse();
    const [loop] = el.getAnimations();
    await until(() => loop.playbackRate < 0, 'the way back', 1000);
    let settled = 0;
    const done = [it.finished.then(() => { settled++; })];
    await until(() => across(el) < 90, 'part of the way back', 1000);
    it.play();
    await until(() => loop.playbackRate > 0, 'the turn', 1000);
    done.push(it.finished.then(() => { settled++; }));
    expect(loop.effect.getComputedTiming().currentIteration, 'the first of two again').to.equal(0);
    await until(() => loop.effect.getComputedTiming().currentIteration === 1, 'the second pass', 2000);
    expect(settled, 'both pending through the fresh count').to.equal(0);
    await Promise.all(done);
    expect(across(el)).to.equal(100);
  });

  it('under reduced motion a loop does not run, and finished settles at once, finite and endless alike', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    for (const loop of ['2', "'infinite'"]) {
      const el = await mount(`{ play: 1, ease: 'linear', loop: ${loop}, keyframes: { translate-x: '0, 100' } }`);
      let settled = false;
      playback(el).finished.then(() => { settled = true; });
      await until(() => settled, `loop ${loop} to settle`, 300);
      expect(across(el), `loop ${loop} rests at its end`).to.equal(100);
    }
  });

  it('an element that leaves settles finished, and one with no motion or under reduced motion settles at once', async () => {
    const el = await mount("{ play: 1, ease: 'linear', loop: 'infinite', keyframes: { translate-x: '0, 100' } }");
    let settled = false;
    const done = playback(el).finished.then(() => { settled = true; });
    expect(await ever(() => settled, 150), 'CONTROL: an endless loop goes on').to.equal(false);
    el.remove();
    await done;
    const plain = host.appendChild(document.createElement('div'));
    await playback(plain).play().pause().seek(0.5).reverse().finished;
    expect(plain.hasAttribute('data-vm-on'), 'nothing was written on it').to.equal(false);
    await emulateMedia({ reducedMotion: 'reduce' });
    const reduced = await mount(KINDS['a transition']);
    playback(reduced).seek(0.5);
    await playback(reduced).finished;
    expect(across(reduced)).to.equal(100);
  });
});
