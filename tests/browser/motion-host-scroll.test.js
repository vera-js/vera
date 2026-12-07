/**
 * **The scroll driver in real engines** (`@verajs/motion/scroll` on the lean host): what jsdom cannot show. An element
 * the page can scroll past runs on the engine's own `view()` timeline; one behind an `overflow: hidden` wrapper (where
 * `view()` would bind to the wrapper and freeze at mid-range) is left on the cascade tier and still follows the page;
 * reduced motion removes the animation; and no keyframe the driver writes holds a value that fetches.
 *
 * The node suite (`tests/motion-host-scroll.test.mjs`) covers the driver's rules and refusals; this file is the platform half.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { until } from './until.js';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { motion } from '../../packages/motion/dist/development/vera-motion-host.js';
import { scroll } from '../../packages/motion/dist/development/vera-motion-scroll.js';

const FADE = "{ keyframes: { opacity: '0, 1' }, play: 'scroll' }";
const filterOf = (el) => getComputedStyle(el).filter;
const frames = (n = 2) => new Promise((resolve) => {
  const step = () => (--n <= 0 ? resolve() : requestAnimationFrame(step));
  requestAnimationFrame(step);
});

let host;
before(() => { wireDirectives([motion, scroll]); });
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); window.scrollTo(0, 0); });
afterEach(async () => {
  host.remove();
  window.scrollTo(0, 0);
  await emulateMedia({ reducedMotion: 'no-preference' });
});

/** An element two viewports down a page with two viewports after it, optionally inside a wrapper with `overflow`. */
const mount = (overflow = null) => {
  const before = document.createElement('div');
  before.style.height = '200vh';
  const el = document.createElement('div');
  el.textContent = 'x';
  el.style.height = '100px';
  el.setAttribute('data-vd-motion', FADE);
  const after = document.createElement('div');
  after.style.height = '200vh';
  let parent = el;
  if (overflow) {
    parent = document.createElement('div');
    parent.style.overflow = overflow;
    parent.append(el);
  }
  host.append(before, parent, after);
  return el;
};

/** The element's filter with its top at `fraction` of the viewport's height, once two frames have passed. */
const at = async (el, fraction) => {
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - innerHeight * fraction);
  await frames(3);
  return filterOf(el);
};

describe('the scroll driver in a real engine', () => {
  it('an element the page scrolls past runs on the native view() timeline and follows the scroll', async () => {
    const el = mount();
    await until(() => el.hasAttribute('data-vm-native'), 'the element to be opted into the native tier', 3000);
    const [animation] = el.getAnimations();
    expect(typeof ViewTimeline === 'function' && animation?.timeline instanceof ViewTimeline, 'on a view timeline').to.equal(true);
    const entering = await at(el, 0.9);
    const inside = await at(el, 0.3);
    expect(entering, 'CONTROL: the two positions differ').to.not.equal(inside);
    expect(inside, 'further in, further along').to.not.equal('opacity(0)');
  });

  it('an element behind overflow: hidden stays on the cascade tier, and still follows the scroll', async () => {
    const el = mount('hidden');
    await until(() => el.style.getPropertyValue('--vm-r0') !== '', 'the element to be measured for the cascade', 3000);
    expect(el.hasAttribute('data-vm-native'), 'never opted into view(), which would freeze it at mid-range').to.equal(false);
    const entering = await at(el, 0.9);
    const inside = await at(el, 0.3);
    expect(entering, 'it moves with the page').to.not.equal(inside);
  });

  it('an element inside a box that scrolls on its own follows the PAGE scroll (the stated limit, as the full engine)', async () => {
    const el = mount('auto');
    await until(() => el.style.getPropertyValue('--vm-r0') !== '', 'the element to be measured for the cascade', 3000);
    expect(el.hasAttribute('data-vm-native'), 'a scroll container in between keeps it off view()').to.equal(false);
    const entering = await at(el, 0.9);
    const inside = await at(el, 0.3);
    expect(entering, 'the page scroll moves it').to.not.equal(inside);
  });

  it('reduced motion removes the animation and shows the element as authored', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const el = mount();
    await until(() => el.hasAttribute('data-vm-motion'), 'the element to be marked', 3000);
    await frames(2);
    expect(el.getAnimations().length, 'no animation runs').to.equal(0);
    expect(filterOf(el), 'the authored style, not the first frame').to.equal('none');
  });

  it('no keyframe the driver writes holds a value that fetches (each keyframe\'s own serialized style)', async () => {
    const values = ['url(x.png)', 'u\\72l(x.png)', '\\75 rl(x.png)', 'image-set("a.png" 1x)', 'src(x.png)'];
    for (const value of values) {
      const el = document.createElement('div');
      el.setAttribute('data-vd-motion', `{ keyframes: { '--k': "0% none, 100% ${value.replace(/"/g, "'")}" }, play: 'scroll' }`);
      host.append(el);
    }
    const control = document.createElement('div');
    control.setAttribute('data-vd-motion', "{ keyframes: { '--k': '0% red, 100% blue' }, play: 'scroll' }");
    host.append(control);
    await until(() => control.hasAttribute('data-vm-motion'), 'CONTROL: a plain value is written', 3000);
    const held = [];
    for (const sheet of [...document.querySelectorAll('style[data-vm-sheet]')].map((s) => s.sheet)) {
      for (const rule of sheet.cssRules) {
        if (rule.type !== CSSRule.KEYFRAMES_RULE) continue;
        for (const frame of rule.cssRules) held.push(frame.style.getPropertyValue('--k'));
      }
    }
    expect(held.some((v) => v.includes('blue')), `CONTROL: the plain value reached its keyframe: ${held}`).to.equal(true);
    expect(held.filter((v) => /url|src\(|image-set|\\/i.test(v)), 'no fetching value in any keyframe').to.deep.equal([]);
  });
});
