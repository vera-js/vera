/**
 * Turning motion off and on again (`disableMotion()` then `enableMotion()`) gives back everything that ran before.
 *
 * Disabling strips every mark and releases every generated rule; enabling activates each element again through the
 * path first registration takes, so it carries its rules and its marks again, scrubs, gates, announces, keeps its
 * run-once latch, gives the author's inline styles back when it leaves, and is native exactly where a fresh load would
 * make it. Each test toggles the page switch once.
 */
import { expect } from '@esm-bundle/chai';
import { until } from './until.js';
import { wireDirectives, motion, presets, settled, enableMotion, disableMotion } from '../../packages/directives/dist/development/vera-directives.js';

wireDirectives([motion, presets]);

const frame = () => new Promise((r) => requestAnimationFrame(r));
const settle = async () => { await settled(); await frame(); await frame(); };
const scrollTo = async (y) => { window.scrollTo(0, y); await frame(); await settle(); };
const opacityOf = (el) => Number(getComputedStyle(el).filter.match(/opacity\(([\d.]+)\)/)?.[1] ?? NaN);
const scrollVar = () => document.documentElement.style.getPropertyValue('--vm-s');
const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;
/** Two scroll positions inside an element's transit. */
const midway = (el) => [docTop(el) - window.innerHeight * 0.75, docTop(el) - window.innerHeight * 0.4];
const toggle = async () => { disableMotion(); await settle(); enableMotion(); await settle(); };
const SCRUB = "{ keyframes: { opacity: '0% 0, 100% 1' }, inertia: 0 }";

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
const scrubs = async (el) => {
  const [a, b] = midway(el);
  await scrollTo(a);
  const first = opacityOf(el);
  await scrollTo(b);
  return [first, opacityOf(el)];
};

afterEach(async () => {
  pad.replaceChildren();
  await scrollTo(0);
});

it('a scrubbed element carries its rules and marks again and scrubs, native exactly as before', async () => {
  const el = place(SCRUB, 120);
  await settle();
  const [a0, b0] = await scrubs(el);
  expect(b0, 'control: it scrubs before the toggle').to.be.greaterThan(a0);
  const native = el.hasAttribute('data-vm-native');
  await toggle();
  expect(el.hasAttribute('data-vm-motion'), 'its rule mark is back').to.equal(true);
  expect(el.hasAttribute('data-vm-native'), 'the same cession a fresh load makes').to.equal(native);
  const [a, b] = await scrubs(el);
  expect(b, 'it scrubs after the toggle').to.be.greaterThan(a);
});

it('after the toggle the scroller var follows its readers: none on an all-native page, written for a tier-C reader', async () => {
  const natives = [120, 125].map((top) => place(SCRUB, top));
  await settle();
  const nativePage = natives.every((el) => el.hasAttribute('data-vm-native'));
  await toggle();
  await scrubs(natives[0]);
  if (nativePage) expect(scrollVar(), 'no reader, no write').to.equal('');
  /** `anchor: 'self'` stays tier C, a reader on every engine. */
  const reader = place("{ keyframes: { opacity: '0% 0, 100% 1' }, inertia: 0, anchor: 'self' }", 300);
  await settle();
  await toggle();
  expect(reader.hasAttribute('data-vm-native'), 'anchor: self stays tier C').to.equal(false);
  const [a, b] = await scrubs(reader);
  expect(scrollVar(), 'a reader, so the write').to.not.equal('');
  expect(b, 'the reader scrubs after the toggle').to.be.greaterThan(a);
});

it('a when-gated scrub still gates after the toggle: closed it rests at its start, open it tracks', async () => {
  const el = place("{ keyframes: { opacity: '0% 0.2, 100% 0.8' }, when: '.go', inertia: 0 }", 120);
  await settle();
  await toggle();
  const [a, b] = midway(el);
  await scrollTo(b);
  expect(opacityOf(el), 'closed: the authored start').to.equal(0.2);
  el.classList.add('go');
  await settle();
  await scrollTo(a);
  const first = opacityOf(el);
  await scrollTo(b);
  expect(opacityOf(el), 'open: it tracks the scroll').to.be.greaterThan(first);
});

/** A guard on the new path (the tracker announces whether or not rules exist, so the old path passes it too). */
it('an element in view announces itself active again after the toggle', async () => {
  const el = place(SCRUB, 120);
  await settle();
  await scrollTo(midway(el)[1]);
  let active = 0;
  el.addEventListener('vd:motion:active', () => active++);
  await toggle();
  expect(active, 'one active event after re-enable').to.be.greaterThan(0);
});

it('a run-once element that already ran does not replay after the toggle', async () => {
  const el = place("{ keyframes: { opacity: '0% 0, 100% 1' }, run-once: true, when: '.go', play: 0 }", 120);
  await settle();
  await scrollTo(midway(el)[1]);
  el.classList.add('go');
  await until(() => el.hasAttribute('data-vm-on'), 'control: it played', 2000);
  /** The gate closes BEFORE the toggle, so only the latch can hold the element on afterwards: re-activated with an
   *  open gate, an instant play (`play: 0`) would latch again and hide a lost latch. */
  el.classList.remove('go');
  await settle();
  expect(el.hasAttribute('data-vm-on'), 'control: latched through the gate closing').to.equal(true);
  await toggle();
  await frame();
  expect(el.hasAttribute('data-vm-on'), 'latched: the latch carried across the toggle').to.equal(true);
});

it("a pinned element given back after the toggle gets the author's inline styles back, as before it", async () => {
  /** The author's inline position, top and transform-origin: the three a pin and an origin make motion take over. */
  const el = place("{ keyframes: { opacity: '0% 0, 100% 1' }, inertia: 0, pin: '0px', 'transform-origin': 'left top' }", 120);
  el.style.transformOrigin = '10% 20%';
  const authored = () => [el.style.position, el.style.top, el.style.transformOrigin];
  const before = authored();
  await settle();
  expect(authored(), 'control: motion holds them while it runs').to.not.deep.equal(before);
  await toggle();
  expect(authored(), 'held again after the toggle').to.not.deep.equal(before);
  el.remove();
  await settle();
  expect(authored(), 'given back on removal').to.deep.equal(before);
});

it('a native element removed while motion is off leaves an all-native page writing no scroller var after enabling', async () => {
  const natives = [120, 125].map((top) => place(SCRUB, top));
  await settle();
  const nativePage = natives.every((el) => el.hasAttribute('data-vm-native'));
  disableMotion();
  await settle();
  /** Its native mark is already stripped, so the region counts it out as a reader it never counted in. */
  natives[0].remove();
  await settle();
  enableMotion();
  await settle();
  const was = scrollVar();
  const [a, b] = await scrubs(natives[1]);
  expect(b, 'control: it scrubs after enabling').to.be.greaterThan(a);
  /** Without view() every element is a reader and the write is right; the case is the native page. */
  if (nativePage) expect(scrollVar(), 'no reader, no write: enabling recounted').to.equal(was);
});
