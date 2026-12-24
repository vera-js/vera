/** **The plain icon (`icon.css`) in the three engines**: a letter's size, and what stands against it. It has no script. Correctness only. */
import { expect } from '@esm-bundle/chai';
import { ON } from './engine.js';

document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${new URL('../../packages/components/icon/dist/vera-icon.css', import.meta.url).href}">`);
await new Promise((resolve, reject) => {
  document.head.lastElementChild.addEventListener('load', resolve);
  document.head.lastElementChild.addEventListener('error', reject);
});

it('it is as large as a letter and not squeezed in a row; a width of its own, a rule of the page and no look stand (CONTROL: with no mark it is the engine\'s size)', () => {
  const wrap = document.createElement('div');
  wrap.innerHTML = `<style>.mine{inline-size:30px}</style><p style="font-size:20px;display:flex;inline-size:40px"><svg data-vera-icon></svg><svg data-vera-icon width="24"></svg><svg data-vera-icon class="mine"></svg><b style="flex:none;inline-size:200px"></b></p><svg data-vera-icon data-vera-look="none"></svg><svg></svg>`;
  document.body.append(wrap);
  const sizes = [...wrap.querySelectorAll('svg')].map((svg) => { const { width, height } = svg.getBoundingClientRect(); return [Math.round(width), Math.round(height)]; });
  expect(sizes.slice(0, 3), ON).to.deep.equal([[20, 20], [24, 20], [30, 20]]);
  expect(sizes[3], `${ON}: no look is as with no mark`).to.deep.equal(sizes[4]);
  expect(sizes[4][0], `${ON}: CONTROL`).to.be.above(100);
  wrap.remove();
});
