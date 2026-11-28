/**
 * The scroller var (`--vm-s`) is written only while a live element reads it.
 *
 * Its one reader is tier C's cascade declaration on an element that is NOT native: a native
 * element's `@supports (animation-timeline: view())` rule replaces the delay the var would drive.
 * Writing an inherited registered property on the root restyles every element, which measured
 * 81–96% of a scroll step's style cost on all three engines, so an all-native region writes
 * nothing. Each test below fails if a reader is left without the write, or a page without readers
 * still gets it. The tests share one page in order: the first runs before anything reads the var.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, motion, presets, settled, enableMotion, disableMotion } from '../../packages/directives/dist/development/vera-directives.js';

wireDirectives([motion, presets]);

const native = CSS.supports('animation-timeline', 'view()');
const frame = () => new Promise((r) => requestAnimationFrame(r));
const settle = async () => { await settled(); await frame(); await frame(); };
const scrollTo = async (y) => { window.scrollTo(0, y); await frame(); await settle(); };
const opacityOf = (el) => Number(getComputedStyle(el).filter.match(/opacity\(([\d.]+)\)/)?.[1] ?? NaN);
const scrollVar = () => document.documentElement.style.getPropertyValue('--vm-s');
const SCRUB = "{ keyframes: { opacity: '0% 0, 100% 1' }, inertia: 0 }";

document.body.style.margin = '0';
const pad = document.createElement('div');
pad.style.cssText = 'position:relative;height:600vh';
document.body.appendChild(pad);
const place = (el, top) => { el.style.cssText = `position:absolute;top:${top}vh;height:60px;width:40px;`; pad.appendChild(el); return el; };
/** Two scroll positions inside the transit of an element whose top is at `top` vh. */
const midway = (el) => [el.offsetTop - window.innerHeight * 0.75, el.offsetTop - window.innerHeight * 0.4];

const natives = [120, 125, 130].map((top) => {
  const el = document.createElement('div');
  el.setAttribute('data-vd-motion', SCRUB);
  return place(el, top);
});

it('an all-native page writes no scroller var, and every element still scrubs', async () => {
  await settle();
  for (const el of natives) expect(el.hasAttribute('data-vm-native'), 'native exactly where the engine can').to.equal(native);
  const [a, b] = midway(natives[0]);
  await scrollTo(a);
  const first = natives.map(opacityOf);
  await scrollTo(b);
  const second = natives.map(opacityOf);
  for (const [i, v] of second.entries()) {
    expect(v, 'mid-flight').to.be.greaterThan(0).and.lessThan(1);
    expect(v, 'it moved with the scroll').to.be.greaterThan(first[i]);
  }
  /** Where nothing is native, every element is a reader and the write stays on (the engine edge). */
  if (native) expect(scrollVar(), 'no reader, no write').to.equal('');
  else expect(scrollVar(), 'readers everywhere without view()').to.not.equal('');
});

it('stagger members (tier C, never native) scrub beside native elements', async () => {
  const host = document.createElement('div');
  host.setAttribute('data-vd-motion', "{ stagger: '10%' }");
  host.innerHTML = [0, 1, 2].map(() => `<div data-vd-motion="${SCRUB}" style="height:40px">m</div>`).join('');
  place(host, 200);
  host.style.height = 'auto';
  await settle();
  const members = [...host.children];
  for (const m of members) expect(m.hasAttribute('data-vm-native'), 'a stagger offset keeps it off view()').to.equal(false);
  const [a, b] = midway(members[0]);
  await scrollTo(a);
  const first = members.map(opacityOf);
  await scrollTo(b);
  for (const [i, m] of members.entries()) expect(opacityOf(m), 'it moved with the scroll').to.be.greaterThan(first[i]);
  host.remove();
  await settle();
});

it('an element under an overflow ancestor (never native) scrubs beside native elements', async () => {
  const clip = document.createElement('div');
  place(clip, 300);
  clip.style.overflow = 'hidden';
  clip.style.height = '80px';
  const el = document.createElement('div');
  el.setAttribute('data-vd-motion', SCRUB);
  el.style.height = '60px';
  clip.appendChild(el);
  await settle();
  expect(el.hasAttribute('data-vm-native'), 'an overflow ancestor would capture view()').to.equal(false);
  const [a, b] = midway(clip);
  await scrollTo(a);
  const first = opacityOf(el);
  await scrollTo(b);
  expect(opacityOf(el), 'it moved with the scroll').to.be.greaterThan(first);
  clip.remove();
  await settle();
});

it('after the page switch turns motion off and on, the remaining elements still scrub', async () => {
  /** Only the natives remain. Disabling strips every mark; re-enabling restores the styles but not
   *  the native mark, so an element native before the toggle reads the scroller var after it. */
  disableMotion();
  await settle();
  enableMotion();
  await settle();
  const [a, b] = midway(natives[0]);
  await scrollTo(a);
  const first = natives.map(opacityOf);
  await scrollTo(b);
  for (const [i, el] of natives.entries()) expect(opacityOf(el), 'it moved with the scroll').to.be.greaterThan(first[i]);
});

it('a reader joining after steps nobody read paints its true progress on its first frame', async () => {
  /** Nothing reads the var while the page scrolls (the natives go; on an engine without view()
   *  they were readers), so the root holds a stale value when the reader joins. */
  for (const el of natives) el.remove();
  await settle();
  const late = document.createElement('div');
  /** `anchor: 'self'` keeps the default transit and stays tier C (motion-generate-parity's forcer). */
  late.setAttribute('data-vd-motion', "{ keyframes: { opacity: '0% 0, 100% 1' }, inertia: 0, anchor: 'self' }");
  /** Its top will be 400vh; the scroll goes there first, before it joins. */
  const b = window.innerHeight * 4 - window.innerHeight * 0.4;
  await scrollTo(b);
  /** No scroll event after it joins: the region's first paint is the only writer that can serve it. */
  place(late, 400);
  await settled();
  const first = opacityOf(late);
  expect(late.hasAttribute('data-vm-native'), 'anchor: self stays tier C').to.equal(false);
  /** A 1 px nudge makes a pass write the var; its value is the truth the first frame must match. */
  await scrollTo(b + 1);
  const truth = opacityOf(late);
  expect(truth, 'mid-flight').to.be.greaterThan(0).and.lessThan(1);
  expect(Math.abs(first - truth), 'the first frame already reads the true progress').to.be.lessThan(0.02);
});
