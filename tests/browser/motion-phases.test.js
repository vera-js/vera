/**
 * Activation runs in phases across a batch: every element's reads, then every element's writes, then the page-level
 * reads once for all of them. Reading the page after each element's own writes forced a style and layout of a document
 * that grew with every element, so n elements cost O(n²) (WebKit, 2,000 elements: 49 s; phased, 0.28 s).
 *
 * The tests share one page in order; each starts from an empty pad.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { kinetics } from '../../packages/motion/dist/development/vera-motion-kinetics.js';
/** Every scrub to kinetics: these rows read its runtime, which a page reaches through a key its CSS driver cannot play. */
import { toKinetics } from '../motion-kinetics-route.mjs';

wireDirectives([motionHost, kinetics, toKinetics]);

const native = CSS.supports('animation-timeline', 'view()');
const frame = () => new Promise((r) => requestAnimationFrame(r));
/** The kernel activates on its MutationObserver's microtask; the scroll driver's batch follows in that task. */
const settle = async () => { await new Promise((r) => setTimeout(r, 0)); await frame(); await frame(); };
const SCRUB = "{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', inertia: 0 }";

document.body.style.margin = '0';
const pad = document.createElement('div');
document.body.appendChild(pad);

afterEach(async () => {
  pad.replaceChildren();
  window.scrollTo(0, 0);
  await settle();
});

it('a page that scrolls only once motion has marked its elements still cedes them to the engine', async () => {
  /** The page is shorter than the viewport until `data-vm-motion` lands, so a scroller read taken before the batch's
   *  writes would answer "does not scroll" and keep every element off view(). */
  const sheet = document.createElement('style');
  sheet.textContent = '[data-vm-motion] { min-height: 300vh; }';
  document.head.appendChild(sheet);
  const el = document.createElement('div');
  el.style.height = '50px';
  el.setAttribute('data-vd-motion', SCRUB);
  pad.appendChild(el);
  expect(document.documentElement.scrollHeight > document.documentElement.clientHeight, 'control: no scroll before the marks').to.equal(false);
  await settle();
  expect(el.hasAttribute('data-vm-motion'), 'control: marked').to.equal(true);
  expect(el.hasAttribute('data-vm-native'), 'native exactly where the engine can').to.equal(native);
  sheet.remove();
});

/**
 * The interleave itself, counted: how many times a layout read follows a DOM write during one activation. Each such
 * read forces a style and layout, and one per element is what made activation quadratic. A batch writes everything,
 * then reads, so the count does not grow with the number of elements. Counting rather than timing, because timing
 * samples are tens of milliseconds on two of the three engines; the curve itself is a race reading.
 */
const WRITES = [
  [Element.prototype, ['setAttribute', 'removeAttribute', 'toggleAttribute', 'remove', 'append', 'prepend', 'replaceChildren']],
  [Node.prototype, ['appendChild', 'insertBefore', 'removeChild', 'replaceChild']],
  [CSSStyleDeclaration.prototype, ['setProperty', 'removeProperty']],
  [CSSStyleSheet.prototype, ['insertRule', 'deleteRule', 'replaceSync', 'replace']],
];
const READ_METHODS = [[Element.prototype, ['getBoundingClientRect', 'getClientRects']], [window, ['getComputedStyle']]];
const READ_GETTERS = [
  [Element.prototype, ['scrollHeight', 'scrollWidth', 'scrollTop', 'scrollLeft', 'clientHeight', 'clientWidth', 'clientTop', 'clientLeft']],
  [HTMLElement.prototype, ['offsetTop', 'offsetLeft', 'offsetWidth', 'offsetHeight', 'offsetParent']],
];
/** The inline-style setters motion assigns by name; in Firefox they live on a subclass of CSSStyleDeclaration. */
const STYLE_SETTERS = ['transformOrigin', 'position', 'top'];
const ownerOf = (object, name) => {
  for (let proto = object; proto; proto = Object.getPrototypeOf(proto)) if (Object.getOwnPropertyDescriptor(proto, name)) return proto;
  throw new Error(`no ${name} on the chain`);
};

const transitions = async (n) => {
  let dirty = false;
  let count = 0;
  const write = () => { dirty = true; };
  const read = () => { if (dirty) { count++; dirty = false; } };
  const undo = [];
  const patch = (owner, name, descriptor) => {
    undo.push([owner, name, Object.getOwnPropertyDescriptor(owner, name)]);
    Object.defineProperty(owner, name, { ...descriptor, configurable: true });
  };
  for (const [owner, names] of WRITES) for (const name of names) {
    const original = owner[name];
    patch(owner, name, { value(...args) { write(); return original.apply(this, args); }, writable: true });
  }
  for (const [owner, names] of READ_METHODS) for (const name of names) {
    const original = owner[name];
    patch(owner, name, { value(...args) { read(); return original.apply(this, args); }, writable: true });
  }
  for (const [owner, names] of READ_GETTERS) for (const name of names) {
    const { get } = Object.getOwnPropertyDescriptor(owner, name);
    patch(owner, name, { get() { read(); return get.call(this); } });
  }
  for (const name of STYLE_SETTERS) {
    const owner = ownerOf(document.body.style, name);
    const { get, set } = Object.getOwnPropertyDescriptor(owner, name);
    patch(owner, name, { get, set(value) { write(); set.call(this, value); } });
  }
  try {
    const nodes = [];
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.style.height = '20px';
      el.setAttribute('data-vd-motion', SCRUB);
      nodes.push(el);
    }
    dirty = false;
    count = 0;
    pad.replaceChildren(...nodes);
    await settle();
    return count;
  } finally {
    /** A patch on `window` shadowed its prototype's method: deleting it uncovers the original. */
    for (const [owner, name, descriptor] of undo.reverse()) {
      if (descriptor) Object.defineProperty(owner, name, descriptor);
      else delete owner[name];
    }
  }
};

it('one activation of 2,000 elements forces layout after a write as often as one of 500', async () => {
  /** The region's first activation also reads the page once for good (the root font size, the engine's capability
   *  probe); a warm-up takes those out, so the two counts compare activation alone. */
  await transitions(10);
  pad.replaceChildren();
  await settle();
  const small = await transitions(500);
  pad.replaceChildren();
  await settle();
  const large = await transitions(2000);
  expect(small, 'control: the counter saw a read follow a write').to.be.greaterThan(0);
  expect(large, `write-then-read transitions: ${small} at 500, ${large} at 2,000`).to.equal(small);
});

/**
 * **The phased order reads the geometry the serial order read** (the two-pass argument: no write of a batch moves an
 * offset, a computed `position` or a computed `perspective`, so reading every element before any element's writes reads
 * what one-at-a-time read). The same mixed page is activated twice: in one batch, and one element per microtask (each
 * element a batch of one, after the elements before it have written). Every element's range is read in the first frame,
 * before a resize re-measure could make the two agree anyway. `?plant=order` adds an author rule that keys layout on
 * motion's own mark, the one thing outside the contract: serial reads then see the earlier elements' margins and the
 * batch does not, so the row must go red.
 */
const MIXED = [
  "{ keyframes: { opacity: '0% 0, 100% 1' }, play: 'scroll', inertia: 0 }",
  "{ keyframes: { translate-y: '0% 40px, 100% 0px' }, play: 'scroll', inertia: 0, scroll: '100%, 0%' }",
  "{ keyframes: { opacity: '0% 0.2, 100% 1' }, play: 'scroll', inertia: 0, pin: '0px' }",
  "{ keyframes: { scale: '0% 0.8, 100% 1' }, play: 'scroll', inertia: 0, scroll: '80%, 20%' }",
];
const mixedNodes = (count) => Array.from({ length: count }, (_, i) => {
  const el = document.createElement('div');
  el.style.height = `${30 + (i % 5) * 17}px`;
  el.style.marginTop = `${(i % 3) * 11}px`;
  el.setAttribute('data-vd-motion', MIXED[i % MIXED.length]);
  return el;
});
const ranges = (nodes) => nodes.map((el) => `${el.style.getPropertyValue('--vm-r0')}|${el.style.getPropertyValue('--vm-r1')}`);
const firstFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

it('a batch of mixed elements reads the same ranges as the same elements activated one at a time', async () => {
  const planted = new URLSearchParams(location.search).get('plant') === 'order';
  const sheet = document.createElement('style');
  if (planted) sheet.textContent = '[data-vm-motion] { margin-bottom: 13px; }';
  document.head.appendChild(sheet);
  try {
    const batch = mixedNodes(40);
    pad.replaceChildren(...batch);
    await firstFrame();
    const together = ranges(batch);
    pad.replaceChildren();
    await settle();
    const serial = mixedNodes(40);
    for (const el of serial) {
      pad.appendChild(el);
      /** The kernel's observer runs at the microtask checkpoint: this element is a batch of one before the next joins. */
      await new Promise((r) => setTimeout(r, 0));
    }
    await firstFrame();
    const oneByOne = ranges(serial);
    expect(together.filter((r) => r !== '|').length, 'control: the batch wrote a range on its elements').to.be.greaterThan(30);
    expect(together, 'batch vs one at a time, element by element').to.deep.equal(oneByOne);
  } finally {
    sheet.remove();
  }
});
