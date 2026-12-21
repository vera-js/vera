/**
 * **The scroll driver under REAL geometry** (`@verajs/motion/kinetics`, the classic runtime behind the lean host): the half
 * jsdom cannot answer. The retired September motion pack's scrub rows (`directives-motion`), carried over with their
 * claims unchanged; each value says `play: 'scroll'`, how the lean host picks this driver. Values are asserted as ORDER
 * and BOUNDS, never exact numbers: viewport size differs per engine and per runner config.
 *
 * `inertia: 0` throughout, so values track scroll exactly and no assertion waits on a transition it cannot see finish.
 * The pack's threshold-`play` and `paint` rows are not here: a numeric `play` is the play driver's under the lean host,
 * and the paint vocabulary's wiring is its own piece.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { kinetics } from '../../packages/motion/dist/development/vera-motion-kinetics.js';
import { until } from './until.js';
/** Every scrub to kinetics: these rows read its runtime, which a page reaches through a key its CSS driver cannot play. */
import { toKinetics } from '../motion-kinetics-route.mjs';

wireDirectives([motionHost, kinetics, toKinetics]);

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const settle = async () => {
  await new Promise((r) => setTimeout(r, 0));
  await frame();
  await frame();
};

/** Scroll, then let the rAF-aligned listener run its pass. */
const scrollTo = async (y) => {
  window.scrollTo(0, y);
  await frame();
  await frame();
};

/** COMPUTED style, the one place every write path must agree. Filter carries opacity(); transform's m42 is translateY. */
const opacityOf = (el) => {
  const match = /opacity\(([\d.]+)\)/.exec(getComputedStyle(el).filter);
  return match ? Number(match[1]) : NaN;
};
const translateOf = (el) => {
  const match = /matrix\(([^)]+)\)/.exec(getComputedStyle(el).transform);
  return match ? Number(match[1].split(',')[5]) : NaN;
};

const page = (inner) => {
  const host = document.createElement('div');
  host.innerHTML = `<div style="height:${window.innerHeight * 3}px"></div>${inner}<div style="height:${window.innerHeight * 3}px"></div>`;
  document.body.appendChild(host);
  return host;
};

/** The element is taken by the classic runtime once its content hash is set. */
const started = (el) => until(() => /^[0-9a-z]{14}$/.test(el.getAttribute('data-vm-motion') ?? ''), 'the element to start', 3000);

afterEach(async () => {
  window.scrollTo(0, 0);
  document.querySelectorAll('body > div').forEach((n) => n.remove());
  await settle();
});

describe('the scroll driver in a real engine', () => {
  it("an element edited before its activation finishes still gives the author's inline styles back when it goes", async () => {
    const host = page(`<div id="e" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', inertia: 0, pin: '0px' }" style="height:100px;transform-origin:10% 20%">x</div>`);
    const el = host.querySelector('#e');
    /** As this engine serializes it (Firefox adds the z component). */
    const authored = el.style.transformOrigin;
    /** Edited in the task it joined, so the kernel's one callback connects it (its activation is begun) and then rebuilds
     *  it before the batch finishes: the begun element is torn down and begun again, and that second begin must capture
     *  the author's styles again. */
    el.setAttribute('data-vd-motion', "{ keyframes: { opacity: '0% 0.2, 100% 1' }, play: 'scroll', inertia: 0, pin: '0px' }");
    await settle();
    expect(el.style.position, 'control: the pin holds').to.equal('sticky');
    el.removeAttribute('data-vd-motion');
    await settle();
    expect([el.style.position, el.style.transformOrigin], "the author's inline styles, and none of the driver's").to.deep.equal(['', authored]);
  });

  it('the timeline follows scroll: clamped start below the fold, mid-flight between, clamped end above', async () => {
    const host = page(`<div id="t" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1', translate-y: '0% 40px, 100% 0px' }, play: 'scroll', inertia: 0 }" style="height:100px">x</div>`);
    const el = host.querySelector('#t');
    await started(el);
    await settle();

    expect(opacityOf(el), 'start: opacity clamps to the first keyframe').to.equal(0);
    expect(translateOf(el), 'start: translate clamps too').to.equal(40);

    const mid = el.offsetTop - window.innerHeight / 2;
    await scrollTo(mid);
    const opacity = opacityOf(el);
    const translate = translateOf(el);
    expect(opacity, 'mid: strictly between the keyframes').to.be.greaterThan(0).and.lessThan(1);
    expect(translate, 'mid: moving toward rest').to.be.greaterThan(0).and.lessThan(40);

    await scrollTo(mid + window.innerHeight / 2);
    expect(opacityOf(el), 'more scroll, more progress').to.be.greaterThan(opacity);
    expect(translateOf(el), 'and less remaining travel').to.be.lessThan(translate);

    await scrollTo(el.offsetTop + window.innerHeight * 2.5);
    expect(opacityOf(el), 'end: opacity clamps to the last keyframe').to.equal(1);
    expect(translateOf(el), 'end: translate rests').to.equal(0);
  });

  it('the stagger cascade is real offsets: siblings at one scroll position sit at descending progress', async () => {
    const host = page(`
      <div data-vd-motion="{ stagger: '15%', play: 'scroll' }">
        <div class="s" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', inertia: 0 }" style="height:40px">a</div>
        <div class="s" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', inertia: 0 }" style="height:40px">b</div>
        <div class="s" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', inertia: 0 }" style="height:40px">c</div>
      </div>`);
    const items = [...host.querySelectorAll('.s')];
    for (const item of items) await started(item);
    await settle();
    await scrollTo(items[0].offsetTop - window.innerHeight / 2);
    const values = items.map(opacityOf);
    for (const v of values) expect(v, 'every member is animating').to.be.greaterThan(0).and.lessThan(1);
    expect(values[0], 'first leads second').to.be.greaterThan(values[1]);
    expect(values[1], 'second leads third').to.be.greaterThan(values[2]);
  });

  it('when GATES a scrub: closed it rests at the start, open it tracks scroll', async () => {
    const host = page(`<div id="w" data-vd-motion="{ keyframes: { opacity: '0% 0.2, 100% 0.8' }, play: 'scroll', when: '.go', inertia: 0 }" style="height:50px">x</div>`);
    const el = host.querySelector('#w');
    await started(el);
    await settle();
    expect(opacityOf(el), 'unmatched: the authored start').to.equal(0.2);
    await scrollTo(el.offsetTop);
    expect(opacityOf(el), 'and still, wherever the page is scrolled').to.equal(0.2);

    el.classList.add('go');
    await settle();
    /** A matching element resumes the ordinary scrub, so here it sits BETWEEN the ends: "not 0.2" would pass a jump too. */
    const live = opacityOf(el);
    expect(live, 'matched: scrubbing with the page').to.be.greaterThan(0.2);
    expect(live, 'matched: and not jumped to the end').to.be.lessThan(0.8);

    el.classList.remove('go');
    await settle();
    expect(opacityOf(el), 'closed again: back to the start').to.equal(0.2);
  });

  it('teardown returns the element to its natural state with the page scrolled anywhere', async () => {
    const host = page(`<div id="d" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1', translate-y: '0% 40px, 100% 0px' }, play: 'scroll', inertia: 0 }" style="height:100px">x</div>`);
    const el = host.querySelector('#d');
    await started(el);
    await settle();
    await scrollTo(el.offsetTop - window.innerHeight / 2);
    expect(translateOf(el), 'animating mid-page').to.be.greaterThan(0);
    el.removeAttribute('data-vd-motion');
    await settle();
    expect(el.style.transform, 'nothing of the driver left behind').to.equal('');
    expect(el.style.filter).to.equal('');
    expect(getComputedStyle(el).transform, 'and nothing computed from it').to.equal('none');
  });
});
