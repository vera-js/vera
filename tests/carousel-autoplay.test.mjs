/**
 * **<vera-carousel autoplay>, in jsdom, through the built bundle, both builds**: when its timer runs and when it does not, for how long,
 * what stops it for good, what is written on the pause button and given back, and the warning. jsdom has no layout, no media queries
 * and no IntersectionObserver, so each is a stand-in here, and the element's long timeouts are held and run by hand: no row
 * waits. The scroll itself, what is said, and an engine's own pointer and focus are tests/browser/carousel-autoplay.test.js's.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = win[key];
const said = [];
console.warn = (...args) => said.push(String(args[0]));

/** jsdom says `:hover` of an element no pointer was ever on. */
const { matches } = win.Element.prototype;
win.Element.prototype.matches = function (selector) {
  return selector !== ':hover' && matches.call(this, selector);
};

/** The timeouts long enough to be the carousel's clock, by id: what each runs and after how long. 7000 is how long the live region keeps a message. */
const clocks = new Map();
let ids = 1e9;
const { setTimeout: later, clearTimeout: clear } = win;
win.setTimeout = (run, ms, ...rest) => {
  if (!(ms >= 3000) || ms === 7000) return later.call(win, run, ms, ...rest);
  clocks.set(++ids, { run, ms });
  return ids;
};
win.clearTimeout = (id) => {
  if (!clocks.delete(id)) clear.call(win, id);
};
/** How long each clock now runs: one at the most. */
const running = () => [...clocks.values()].map(({ ms }) => ms);
const wait = (ms) => new Promise((resolve) => later.call(win, resolve, ms));

const media = Object.assign(new win.EventTarget(), { matches: false });
win.matchMedia = () => media;
const reduce = (on) => {
  media.matches = on;
  media.dispatchEvent(new win.Event('change'));
};
/** Every observer there is, by what it watches; each says at once that it is in sight, as the engine's first reading does. */
const sights = new Map();
win.IntersectionObserver = class {
  constructor(tell) {
    this.tell = tell;
  }
  observe(node) {
    sights.set(node, this);
    this.tell([{ isIntersecting: true }]);
  }
  disconnect() {
    for (const [node, one] of sights) if (one === this) sights.delete(node);
  }
};
let visibility = 'visible';
Object.defineProperty(document, 'visibilityState', { get: () => visibility });
const show = (state) => {
  visibility = state;
  document.dispatchEvent(new win.Event('visibilitychange'));
};

const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/carousel');

const PAUSE = '<button type="button" data-vera-part="pause" hidden="">Pause</button>';
const SLIDES = (count) => `<div data-vera-part="slides">${'<p><a href="#">x</a></p>'.repeat(count)}</div>`;
/** The scroll has been still for the element's 150 ms, and what follows from it is done. */
const rest = () => wait(250);
let host;
let changes;
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
/** Slides of 100px in a view of 100px: a page each. */
const lay = (list) => {
  let left = 0;
  Object.defineProperties(list, {
    clientWidth: { value: 100 },
    scrollWidth: { get: () => list.children.length * 100 },
    scrollLeft: { get: () => left, set: (to) => {
      left = to;
      list.dispatchEvent(new win.Event('scroll'));
    } },
    scrollTo: { value: (to) => (list.scrollLeft = to.left) },
  });
  for (const slide of list.children) slide.getBoundingClientRect = () => ({ left: [...list.children].indexOf(slide) * 100 - left, width: 100 });
};
const mount = async (autoplay = ' autoplay', { slides = 3, pause = PAUSE } = {}) => {
  said.length = 0;
  changes = [];
  const holder = document.createElement('div');
  holder.innerHTML = `<vera-carousel aria-label="Rooms"${autoplay}>${pause}${SLIDES(slides)}<button type="button" data-vera-part="next" hidden>N</button><div data-vera-part="pages"></div></vera-carousel>`;
  host = holder.firstElementChild;
  lay(part('slides'));
  host.addEventListener('carouselchange', ({ detail }) => changes.push([detail.index, detail.reason]));
  document.body.replaceChildren(host);
  flush();
  await rest();
};
/** Runs the clock out, and lets the page it turns to come to rest. */
const turn = async () => {
  const [[id, { run }]] = clocks;
  clocks.delete(id);
  run();
  await rest();
};
beforeEach(() => {
  document.body.replaceChildren();
  media.matches = false;
  visibility = 'visible';
});

test('it turns a page at a time and goes round, one timeout a page (CONTROL: without the attribute there is none, and the button stays as it was)', async () => {
  await mount('');
  assert.deepEqual([running(), part('pause').outerHTML, sights.size], [[], PAUSE, 0], 'CONTROL');
  await mount();
  assert.deepEqual([running(), part('pause').hidden, part('pause').getAttribute('aria-pressed')], [[5000], false, 'false']);
  for (let i = 0; i < 3; i++) {
    await turn();
    assert.deepEqual(running(), [5000], 'one, anew');
  }
  assert.deepEqual(changes, [[1, 'autoplay'], [2, 'autoplay'], [0, 'autoplay']]);
});

test('how long a page stays: the number written, 3000 at the least, 5000 where it is none, and never past what a timer counts', async () => {
  for (const [written, ms] of [['8000', 8000], ['100', 3000], ['-1', 3000], ['0', 5000], ['often', 5000], ['1e99', 2 ** 31 - 1]]) {
    await mount(` autoplay="${written}"`);
    assert.deepEqual(running(), [ms], written);
  }
  host.setAttribute('autoplay', '9000');
  await rest();
  assert.deepEqual(running(), [9000], 'followed');
});

test('it waits under the pointer, with the focus inside, on a hidden page and out of sight, and starts anew after (CONTROL: between them it runs)', async () => {
  await mount();
  const sight = (isIntersecting) => sights.get(part('slides')).tell([{ isIntersecting }]);
  const outside = document.body.appendChild(document.createElement('button'));
  for (const [what, hold, free] of [
    ['the pointer', () => host.dispatchEvent(new win.Event('pointerenter')), () => host.dispatchEvent(new win.Event('pointerleave'))],
    ['the focus', () => part('next').focus(), () => outside.focus()],
    ['a hidden page', () => show('hidden'), () => show('visible')],
    ['out of sight', () => sight(false), () => sight(true)],
  ]) {
    assert.deepEqual(running(), [5000], `CONTROL: before ${what}`);
    hold();
    assert.deepEqual(running(), [], what);
    free();
    assert.deepEqual(running(), [5000], `after ${what}`);
  }
  part('next').focus();
  part('pages').firstElementChild.focus();
  assert.deepEqual(running(), [], 'from one inside to another it still waits');
});

test('pause stops it for good, and pressed again it plays at once, though the focus and the pointer are on it', async () => {
  await mount();
  host.dispatchEvent(new win.Event('pointerenter'));
  part('pause').focus();
  part('pause').click();
  assert.deepEqual([running(), part('pause').getAttribute('aria-pressed')], [[], 'true']);
  document.activeElement.blur();
  host.dispatchEvent(new win.Event('pointerleave'));
  assert.deepEqual(running(), [], 'left, it stays stopped');
  host.dispatchEvent(new win.Event('pointerenter'));
  part('pause').focus();
  part('pause').click();
  assert.deepEqual([running(), part('pause').getAttribute('aria-pressed')], [[5000], 'false']);
  part('next').focus();
  assert.deepEqual(running(), [], 'the focus come to another waits again');
  part('pause').addEventListener('click', (event) => event.preventDefault(), { capture: true, once: true });
  part('pause').click();
  assert.equal(part('pause').getAttribute('aria-pressed'), 'false', 'a press the page canceled');
});

test("the user's own turn stops it for good, by a button or a scroll; goTo does not stop it (CONTROL)", async () => {
  await mount();
  host.goTo(2);
  await rest();
  assert.deepEqual([running(), changes], [[5000], [[2, 'script']]], 'CONTROL');
  part('slides').scrollLeft = 100;
  await rest();
  assert.deepEqual([running(), part('pause').getAttribute('aria-pressed'), changes[1]], [[], 'true', [1, 'scroll']]);
  await mount();
  part('next').click();
  assert.deepEqual(running(), [], 'at the press');
  await rest();
  assert.deepEqual([running(), changes], [[], [[1, 'button']]]);
});

test('stopped, it stays stopped when the page swaps the pause button', async () => {
  await mount();
  part('pause').click();
  const old = part('pause');
  old.outerHTML = PAUSE;
  await rest();
  assert.deepEqual([running(), part('pause').getAttribute('aria-pressed'), part('pause').hidden, old.outerHTML], [[], 'true', false, PAUSE]);
});

test('reduced motion: it does not run and the button is hidden, followed live (CONTROL: without it, it runs)', async () => {
  media.matches = true;
  await mount();
  assert.deepEqual([running(), part('pause').hidden], [[], true]);
  reduce(false);
  assert.deepEqual([running(), part('pause').hidden], [[5000], false], 'CONTROL');
  reduce(true);
  assert.deepEqual([running(), part('pause').hidden], [[], true]);
});

test('one page has nothing to turn; a slide more has (CONTROL)', async () => {
  await mount(' autoplay', { slides: 1 });
  assert.deepEqual([running(), part('pause').hidden], [[], true]);
  const slide = part('slides').appendChild(document.createElement('p'));
  slide.getBoundingClientRect = () => ({ left: 100 - part('slides').scrollLeft, width: 100 });
  await rest();
  assert.deepEqual([running(), part('pause').hidden], [[5000], false], 'CONTROL');
});

test('gone with the attribute and with the element: the clock, the observer and what was written on the button', async () => {
  for (const leave of [() => host.removeAttribute('autoplay'), () => host.remove()]) {
    await mount();
    assert.deepEqual([running().length, sights.size], [1, 1], 'CONTROL');
    const button = part('pause');
    leave();
    await rest();
    assert.deepEqual([running(), sights.size, button.outerHTML], [[], 0, PAUSE]);
    host.dispatchEvent(new win.Event('pointerleave'));
    show('visible');
    button.click();
    assert.deepEqual([running(), button.outerHTML], [[], PAUSE], 'nothing hears it');
  }
});

test('with no pause button it does not run, and development says why; one that comes later starts it (CONTROL)', async () => {
  await mount(' autoplay', { pause: '' });
  assert.deepEqual(running(), []);
  assert.deepEqual(said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1] ?? line), isProduction ? [] : ['carousel-no-pause']);
  host.insertAdjacentHTML('afterbegin', PAUSE);
  await rest();
  assert.deepEqual([running(), part('pause').hidden], [[5000], false], 'CONTROL');
});
