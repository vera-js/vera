/**
 * **A page loaded while the visitor asks for reduced motion does not scrub**, on the lean host's scroll driver:
 * the setting is on BEFORE the pack is wired, so the first registration happens with motion off. A native scroll
 * timeline needs no script to run, so "off" must mean no rules delivered, not only no JS paint. Turning the setting off
 * afterwards starts every element, on its path.
 *
 * Its own file: the setting has to be on before `wireDirectives` runs, which a file can do only once. The trigger's
 * CONTROL: the media query reads `reduce` before wiring, and the later toggle fires exactly one `change`.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { until } from './until.js';
import { ON } from './engine.js';
/** Every scrub to kinetics: these rows read its runtime, which a page reaches through a key its CSS driver cannot play. */
import { toKinetics } from '../motion-kinetics-route.mjs';

await emulateMedia({ reducedMotion: 'reduce' });
const query = matchMedia('(prefers-reduced-motion: reduce)');
const reducedAtLoad = query.matches;
let changes = 0;
query.addEventListener('change', () => changes++);

const { wireDirectives } = await import('../../packages/directives/dist/development/vera-directives-core.js');
const { motionHost } = await import('../../packages/motion/dist/development/vera-motion-host.js');
const { kinetics } = await import('../../packages/motion/dist/development/vera-motion-kinetics.js');

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const settle = async () => { await new Promise((r) => setTimeout(r, 0)); await frame(); await frame(); };
const scrollTo = async (y) => { window.scrollTo(0, y); await frame(); await settle(); };
const opacityOf = (el) => Number(/opacity\(([\d.]+)\)/.exec(getComputedStyle(el).filter)?.[1] ?? NaN);
const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;
const midway = (el) => [docTop(el) - window.innerHeight * 0.75, docTop(el) - window.innerHeight * 0.4];
const scrubs = async (el) => {
  const [a, b] = midway(el);
  await scrollTo(a);
  const first = opacityOf(el);
  await scrollTo(b);
  return [first, opacityOf(el)];
};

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
const els = [
  place("{ keyframes: { opacity: '0% 0, 100% 1' }, inertia: 0, play: 'scroll' }", 120),
  place("{ keyframes: { opacity: '0% 0, 100% 1' }, inertia: 0, anchor: 'self', play: 'scroll' }", 300),
];
wireDirectives([motionHost, kinetics, toKinetics]);
await settle();

after(async () => { await emulateMedia({ reducedMotion: 'no-preference' }); });

it('loaded under reduced motion, neither path scrubs; turned off, both start', async () => {
  expect(reducedAtLoad, `${ON}: CONTROL: the setting was on before the pack was wired`).to.equal(true);
  console.log(`${ON}: at load: ${els.map((el) => `motion=${el.getAttribute('data-vm-motion') ?? '-'} native=${el.hasAttribute('data-vm-native')}`).join(' | ')}`);
  for (const el of els) {
    const [a, b] = await scrubs(el);
    /** As text: an element with no motion reads NaN at both positions, and NaN equals nothing. */
    expect(String(b), `${ON}: loaded reduced, an element does not scrub (${el.hasAttribute('data-vm-native') ? 'native' : 'driver'})`).to.equal(String(a));
  }
  await emulateMedia({ reducedMotion: 'no-preference' });
  await until(() => changes === 1, `${ON}: CONTROL: no-preference fired one change`, 2000);
  await settle();
  const paths = els.map((el) => (el.hasAttribute('data-vm-native') ? 'native' : 'driver'));
  console.log(`${ON}: after: paths ${paths.join(', ')}`);
  expect(paths[1], `${ON}: CONTROL: anchor: self is on the JS driver`).to.equal('driver');
  for (const el of els) {
    const [a, b] = await scrubs(el);
    expect(b, `${ON}: turned off, the ${el.hasAttribute('data-vm-native') ? 'native' : 'driver'} element scrubs`).to.be.greaterThan(a);
  }
});
