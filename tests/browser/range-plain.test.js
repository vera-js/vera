/**
 * **The plain range in the three engines**: its look held to the tag's, one thumb and two, presses on a pair, how one added later is heard, and a shadow root. What it writes is
 * `tests/range-plain.test.mjs`'s, and the pair's rows are `range-two.test.js`'s. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { sendMouse } from '@web/test-runner-commands';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/range/dist/development/vera-range.js';
import { adopt } from '../../packages/components/range/dist/development/vera-range-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const LINK = `<link rel="stylesheet" href="${new URL('../../packages/components/range/dist/vera-range.css', import.meta.url).href}">`;
document.head.insertAdjacentHTML('beforeend', LINK);
await new Promise((resolve, reject) => {
  document.head.lastElementChild.addEventListener('load', resolve);
  document.head.lastElementChild.addEventListener('error', reject);
});

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'width:200px;font-size:16px';
  wrap.innerHTML = inner;
  document.body.append(wrap);
  await until(() => [...wrap.querySelectorAll('input')].every((input) => input.style.length > 0), `${ON}: the sliders are served`, 4000);
  return wrap;
};
const INPUT = (value, more = '') => `<input type="range" aria-label="${value}" value="${value}" ${more}>`;
const look = (input) => {
  const style = getComputedStyle(input), { width, height } = input.getBoundingClientRect();
  return [width, height, ...['appearance', 'position', 'backgroundImage', 'clipPath', 'writingMode', '--_vera-range-from', '--_vera-range-to', '--_vera-range-cut', '--_vera-range-toward', '--_vera-range-tone'].map((name) => (name.startsWith('--') ? style.getPropertyValue(name) : style[name]))].join(';');
};

afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
});

describe('the plain range', () => {
  it('looks as the tag does, with one thumb and with two, across and upright', async () => {
    const seen = new Set();
    for (const [tag, plain] of [['', 'data-vera-range'], ['scale="lg" variant="neutral" origin="50"', 'data-vera-range="lg" data-vera-variant="neutral" data-vera-origin="50"'], ['orientation="vertical"', 'data-vera-range data-vera-orientation="vertical"']])
      for (const pair of [false, true]) {
        const wrap = await mount(`<vera-range ${tag}>${INPUT(20)}${pair ? INPUT(80) : ''}</vera-range><p${pair ? ` data-vera-range-pair ${tag.includes('vertical') ? 'data-vera-orientation="vertical"' : ''}` : ''}>${INPUT(20, plain)}${pair ? INPUT(80, plain) : ''}</p>`);
        const looks = [...wrap.children].map((box) => [...box.querySelectorAll('input')].map(look).join('|'));
        expect(looks[1], `${ON}: ${tag}, ${pair ? 'two' : 'one'}`).to.equal(looks[0]);
        if (pair) expect(getComputedStyle(wrap.lastChild).display, `${ON}: ${tag}`).to.equal(getComputedStyle(wrap.firstChild).display);
        seen.add(looks[1]);
        wrap.remove();
      }
    expect(seen.size, `${ON}: CONTROL, they differ`).to.equal(6);
  });

  it('a press on a pair moves the nearer thumb, in a shadow root with adopt(root) too', async () => {
    const host = (await mount('<section></section>')).firstElementChild;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = LINK;
    await new Promise((resolve) => root.firstElementChild.addEventListener('load', resolve));
    adopt(root);
    adopt(root);
    root.append(Object.assign(document.createElement('p'), { innerHTML: `<b data-vera-range-pair>${INPUT(20, 'data-vera-range')}${INPUT(80, 'data-vera-range')}</b>` }));
    const [low, high] = root.querySelectorAll('input');
    await until(() => high.getAttribute('data-vera-range-end') === 'high', `${ON}: served`, 4000);
    const { left, top, width, height } = low.getBoundingClientRect();
    const press = (share) => sendMouse({ type: 'click', position: [Math.round(left + 10 + share * (width - 20)), Math.round(top + height / 2)] });
    await press(0.35);
    await press(0.65);
    expect([low, high].map((input) => Math.round(input.value / 10)), ON).to.deep.equal([4, 7]);
    expect(Number(low.style.getPropertyValue('--_vera-range-to')), `${ON}: the fill is both's`).to.equal(high.value / 100);
  });
});
