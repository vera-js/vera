/**
 * **`@verajs/motion/starter` is a kernel the other motion packs wire into**: the starter (kernel, host, play-once,
 * presets in one file) plus the springs, stagger, scroll and kinetics packs, wired in one call, each doing its job in a real
 * engine, and no `kernel-twice` said. The packs carry no kernel, so they wire into whichever one the page has. CONTROL
 * (the last row): `@verajs/directives/core` loaded beside the starter is a second kernel, and saying so is the warning
 * this file's other rows prove absent. Runs in the production pass too (`motion-*.test.js`), on the `.min` bundles,
 * where the packs moving is the proof: `kernel-twice` is development-only, so its two rows are skipped there by name.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { wireDirectives, motion, intersection, presets } from '../../packages/motion/dist/development/vera-motion-starter.js';
import { springs } from '../../packages/motion/dist/development/vera-motion-springs.js';
import { stagger } from '../../packages/motion/dist/development/vera-motion-stagger.js';
import { scroll } from '../../packages/motion/dist/development/vera-motion-scroll.js';
import { kinetics } from '../../packages/motion/dist/development/vera-motion-kinetics.js';
import { until } from './until.js';

const frame = () => new Promise((r) => requestAnimationFrame(r));
const said = [];
const warn = console.warn;
console.warn = (...args) => {
  said.push(args.map(String).join(' '));
  warn.apply(console, args);
};

let host;
before(() => {
  host = document.createElement('div');
  host.innerHTML = `
    <div id="fade" data-vd-motion="fade-up" style="height:40px">preset</div>
    <div id="spring" data-vd-motion="{ keyframes: { opacity: '0, 1' }, play: 0.6, ease: 'spring(0.3)' }" style="height:40px">spring</div>
    <ul data-vd-motion="{ stagger: 10 }"><li class="s" data-vd-motion="fade-up">a</li><li class="s" data-vd-motion="fade-up">b</li></ul>
    <div style="height:${innerHeight * 2}px"></div>
    <div id="scrub" data-vd-motion="{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', inertia: 0 }" style="height:100px">scrub</div>
    <div style="height:${innerHeight * 3}px"></div>`;
  document.body.appendChild(host);
  wireDirectives([motion({ play: 0.6 }), intersection, presets, springs, stagger, scroll, kinetics]);
});
after(() => {
  host.remove();
  window.scrollTo(0, 0);
});

/** A played element is on once the play-once driver starts it (`data-vm-on`); a scrubbed one is the classic runtime's once its content hash is set. */
const played = (el) => until(() => el.hasAttribute('data-vm-on'), `${el.id || el.className} to play`, 3000);
const marked = (el) => until(() => /^[0-9a-z]{14}$/.test(el.getAttribute('data-vm-motion') ?? ''), `${el.id || el.className} to start`, 3000);

describe('the starter as the page kernel, with springs, stagger and scroll wired into it', () => {
  it('a preset element starts (the starter\'s own presets and play-once)', async () => {
    await played(host.querySelector('#fade'));
  });

  it('a spring-eased element runs a linear() curve (springs wired into the starter)', async () => {
    const el = host.querySelector('#spring');
    await played(el);
    expect(getComputedStyle(el).transitionTimingFunction, 'the spring sampled into linear()').to.match(/linear\(/);
  });

  it('a staggered child starts later than the one before it (stagger wired into the starter)', async () => {
    const items = [...host.querySelectorAll('.s')];
    for (const item of items) await played(item);
    const delays = items.map((li) => parseFloat(getComputedStyle(li).transitionDelay));
    expect(delays[0], 'the first child waits nothing').to.equal(0);
    expect(delays[1], 'the second waits its step').to.be.greaterThan(0);
  });

  /** `inertia` is a key only kinetics plays: the CSS scroll driver hands this scrub to kinetics, as a page's would. */
  it('a scrubbed element follows the scroll (scroll wired into the starter)', async () => {
    const el = host.querySelector('#scrub');
    await marked(el);
    window.scrollTo(0, el.offsetTop - innerHeight / 2);
    await frame();
    await frame();
    /** Opacity rides `filter: opacity()` (the scroll driver's write path, as in motion-host-scroll.test.js). */
    const opacity = Number(/opacity\(([\d.]+)\)/.exec(getComputedStyle(el).filter)?.[1]);
    expect(opacity, 'mid-flight').to.be.greaterThan(0).and.lessThan(1);
  });

  it('one kernel on the page: no kernel-twice said', () => {
    expect(said.filter((s) => s.includes('kernel-twice')), said.join('\n')).to.deep.equal([]);
  });

  it('CONTROL: directives-core loaded beside the starter is a second kernel, and says kernel-twice', async () => {
    const core = await import('../../packages/directives/dist/development/vera-directives-core.js');
    core.wireDirectives([]);
    await until(() => said.some((s) => s.includes('kernel-twice')), 'kernel-twice from the second kernel', 3000);
  });
});
