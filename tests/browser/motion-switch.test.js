/**
 * **A visitor who turns reduced motion on and back off gets every scrubbed element back**, on the
 * lean host's scroll driver (`@verajs/motion/kinetics`, classic regions behind the host's seam). The OS setting is driven
 * for real (`emulateMedia`), which is the path every visitor takes: its `change` reaches each region's switch.
 *
 * Two controls hold every row. The TRIGGER: a page-level listener on the media query counts exactly one `change` per
 * toggle, or the engine is not testing a toggle at all. The PATH: a scrubbed element runs NATIVE (`data-vm-native`, a
 * CSS scroll timeline) where the engine can, or on the JS driver; `anchor: 'self'` keeps one on the JS driver in every
 * engine, so a green is never one mechanism tested three times. Each row prints the path each element took.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { kinetics } from '../../packages/motion/dist/development/vera-motion-kinetics.js';
import { until } from './until.js';
import { ON } from './engine.js';
/** Every scrub to kinetics: these rows read its runtime, which a page reaches through a key its CSS driver cannot play. */
import { toKinetics } from '../motion-kinetics-route.mjs';

await emulateMedia({ reducedMotion: 'no-preference' });
wireDirectives([motionHost, kinetics, toKinetics]);

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const settle = async () => { await new Promise((r) => setTimeout(r, 0)); await frame(); await frame(); };
const scrollTo = async (y) => { window.scrollTo(0, y); await frame(); await settle(); };
const opacityOf = (el) => Number(/opacity\(([\d.]+)\)/.exec(getComputedStyle(el).filter)?.[1] ?? NaN);
const scrollVar = () => document.documentElement.style.getPropertyValue('--vm-s');
const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;
const midway = (el) => [docTop(el) - window.innerHeight * 0.75, docTop(el) - window.innerHeight * 0.4];
const path = (el) => (el.hasAttribute('data-vm-native') ? 'native' : 'driver');

/** The trigger's control: every `change` the media query fires, counted. */
const query = matchMedia('(prefers-reduced-motion: reduce)');
let changes = 0;
query.addEventListener('change', () => changes++);
/** Reduce, run `during`, then back to no preference: exactly one `change` each way, or the engine tested nothing. */
const toggle = async (during = async () => {}) => {
  const before = changes;
  await emulateMedia({ reducedMotion: 'reduce' });
  await until(() => changes === before + 1, `${ON}: CONTROL: reduce fired one change`, 2000);
  await settle();
  try {
    await during();
  } finally {
    await emulateMedia({ reducedMotion: 'no-preference' });
  }
  await until(() => changes === before + 2, `${ON}: CONTROL: no-preference fired one change`, 2000);
  await settle();
};

const SCRUB = "{ keyframes: { opacity: '0% 0, 100% 1' }, inertia: 0, play: 'scroll' }";
const DRIVEN = "{ keyframes: { opacity: '0% 0, 100% 1' }, inertia: 0, anchor: 'self', play: 'scroll' }";
document.body.style.margin = '0';
const pad = document.createElement('div');
pad.style.cssText = 'position:relative;height:600vh';
document.body.appendChild(pad);
const place = (raw, top) => {
  const el = document.createElement('div');
  el.setAttribute('data-vd-motion', raw);
  el.style.cssText = `position:absolute;top:${top}vh;height:60px;width:40px;`;
  pad.appendChild(el);
  return el;
};
const started = (el) => until(() => /^[0-9a-z]{14}$/.test(el.getAttribute('data-vm-motion') ?? ''), `${ON}: the element started`, 3000);
const scrubs = async (el) => {
  const [a, b] = midway(el);
  await scrollTo(a);
  const first = opacityOf(el);
  await scrollTo(b);
  return [first, opacityOf(el)];
};

afterEach(async () => {
  await emulateMedia({ reducedMotion: 'no-preference' });
  pad.replaceChildren();
  await scrollTo(0);
});

it('both paths stop while reduced, and scrub again with their marks after', async () => {
  const els = [place(SCRUB, 120), place(DRIVEN, 300)];
  await Promise.all(els.map(started));
  const paths = els.map(path);
  console.log(`${ON}: paths ${paths.join(', ')}`);
  expect(paths[1], `${ON}: CONTROL: anchor: self stays on the JS driver`).to.equal('driver');
  for (const el of els) {
    const [a, b] = await scrubs(el);
    expect(b, `${ON}: CONTROL: ${path(el)} scrubs before the toggle`).to.be.greaterThan(a);
  }
  await toggle(async () => {
    for (const el of els) {
      const [a, b] = await scrubs(el);
      /** As text: an element with no motion reads NaN at both positions, and NaN equals nothing. */
      expect(String(b), `${ON}: while reduced, the ${paths[els.indexOf(el)]} element does not scrub`).to.equal(String(a));
    }
  });
  els.forEach((el, i) => {
    expect(/^[0-9a-z]{14}$/.test(el.getAttribute('data-vm-motion') ?? ''), `${ON}: ${paths[i]}: its rule mark is back`).to.equal(true);
    expect(path(el), `${ON}: the same path a fresh load takes`).to.equal(paths[i]);
  });
  for (const el of els) {
    const [a, b] = await scrubs(el);
    expect(b, `${ON}: ${path(el)} scrubs after the toggle`).to.be.greaterThan(a);
  }
});

it('a run-once element that already ran keeps its latch across the toggle', async () => {
  const el = place("{ keyframes: { opacity: '0% 0.2, 100% 0.6' }, 'run-once': true, inertia: 0, play: 'scroll' }", 120);
  await started(el);
  console.log(`${ON}: run-once path ${path(el)}`);
  const [, b] = midway(el);
  await scrollTo(b + window.innerHeight);
  const ran = opacityOf(el);
  expect(Number.isFinite(ran), `${ON}: CONTROL: it ran to a value (${ran})`).to.equal(true);
  await scrollTo(0);
  expect(opacityOf(el), `${ON}: CONTROL: latched, it stays where it ran to`).to.equal(ran);
  await toggle();
  await scrollTo(0);
  expect(opacityOf(el), `${ON}: latched: the latch carried across the toggle`).to.equal(ran);
});

it('a native element removed while reduced leaves an all-native page writing no scroller var after', async () => {
  const natives = [120, 125].map((top) => place(SCRUB, top));
  await Promise.all(natives.map(started));
  const nativePage = natives.every((el) => path(el) === 'native');
  console.log(`${ON}: all-native page ${nativePage}`);
  await toggle(async () => {
    natives[0].remove();
    await settle();
  });
  const was = scrollVar();
  const [a, b] = await scrubs(natives[1]);
  expect(b, `${ON}: CONTROL: it scrubs after`).to.be.greaterThan(a);
  if (nativePage) expect(scrollVar(), `${ON}: no reader, no write: re-enabling recounted`).to.equal(was);
});

/** A tier-C element's per-element range constants (`--vm-r0`, `--vm-r1`, registry.ts), inline while it runs. */
it('while reduced, no element keeps an inline range constant', async () => {
  const els = [place(SCRUB, 120), place(DRIVEN, 300)];
  await Promise.all(els.map(started));
  const inline = () => els.map((el) => [...el.style].filter((name) => name === '--vm-r0' || name === '--vm-r1').join(' ')).filter(Boolean);
  console.log(`${ON}: range constants inline before: ${JSON.stringify(inline())}`);
  expect(inline().length > 0, `${ON}: CONTROL: a running tier-C element carries them (${els.map(path).join(', ')})`).to.equal(true);
  await toggle(async () => {
    expect(inline(), `${ON}: while reduced, the elements carry no --vm-r0/--vm-r1 inline`).to.deep.equal([]);
  });
});

/**
 * The range constants, on a toggle with NO re-measure after it: a ResizeObserver fires only on a box-size change, and a scrub of
 * transform and opacity changes no box, so on such a page nothing re-measures after the switch turns off and only
 * `clear()` can take the constants away. The row's CONTROL is its own observer on every box the region watches: no size
 * changes across the toggle, or the row is not testing that case.
 */
it('with no re-measure after the switch, clear() alone leaves no range constant inline', async () => {
  const els = [
    place("{ keyframes: { opacity: '0% 0.2, 100% 0.8', 'translate-y': '0% 20px, 100% 0px' }, inertia: 0, play: 'scroll' }", 120),
    place("{ keyframes: { opacity: '0% 0.2, 100% 0.8', 'translate-y': '0% 20px, 100% 0px' }, inertia: 0, anchor: 'self', play: 'scroll' }", 300),
  ];
  await Promise.all(els.map(started));
  await settle();
  const inline = () => els.map((el) => [...el.style].filter((name) => name === '--vm-r0' || name === '--vm-r1').join(' ')).filter(Boolean);
  expect(inline().length > 0, `${ON}: CONTROL: a running tier-C element carries them (${els.map(path).join(', ')})`).to.equal(true);
  const sizes = [];
  const watch = new ResizeObserver((entries) => { for (const e of entries) sizes.push(e.target === document.documentElement ? 'html' : e.target.tagName); });
  [document.documentElement, ...els].forEach((el) => watch.observe(el));
  await settle();
  sizes.length = 0;
  await toggle(async () => {
    await frame();
    await frame();
    expect(sizes, `${ON}: CONTROL: no box changed size across the switch, so nothing re-measured`).to.deep.equal([]);
    expect(inline(), `${ON}: with no re-measure, clear() alone left no --vm-r0/--vm-r1 inline`).to.deep.equal([]);
  });
  watch.disconnect();
});
