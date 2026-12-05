/**
 * **@vera-components/empty-state in the engines**: a centered column with the author's heading sized the same at any level;
 * roomier in a box 30em wide or more, its padding a clamped share of that width; no padding of its own in a card; and look none.
 */
import { expect } from '@esm-bundle/chai';
import '../../packages/components/empty-state/dist/development/vera-empty-state.js';
import { ON } from './engine.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
let box;
const place = async (markup, width = 300) => {
  box.style.inlineSize = `${width}px`;
  box.innerHTML = markup;
  await frame();
  return box.querySelector('[data-vera-empty-state]');
};
const EMPTY = '<section data-vera-empty-state><span data-vera-part="icon">i</span><h4>Nothing</h4><p>Yet.</p></section>';

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'font:16px/1.5 sans-serif;color-scheme:light';
});
afterEach(() => box.remove());

describe('empty-state', () => {
  it('a centered column, its heading 18px whatever its level', async () => {
    const empty = await place(EMPTY);
    expect(getComputedStyle(empty).textAlign, ON).to.equal('center');
    expect(getComputedStyle(empty.querySelector('h4')).fontSize).to.equal('18px');
  });

  it('roomier in a box 30em wide (CONTROL: a narrow one is tighter)', async () => {
    const narrow = await place(EMPTY, 300);
    expect(getComputedStyle(narrow).paddingTop, `${ON}: CONTROL`).to.equal('32px');
    const wide = await place(EMPTY, 600);
    expect(getComputedStyle(wide).paddingTop).to.equal('48px');
  });

  it('directly in a card it adds no padding', async () => {
    const inCard = await place(`<article data-vera-card>${EMPTY}</article>`);
    expect(getComputedStyle(inCard).paddingTop, ON).to.equal('0px');
    const inBare = await place(`<article data-vera-card data-vera-look="none">${EMPTY}</article>`);
    expect(getComputedStyle(inBare).textAlign, 'a card whose look is off drops its look too').to.not.equal('center');
  });

  it('data-vera-look="none" drops it', async () => {
    const empty = await place('<section data-vera-empty-state data-vera-look="none"><h4>N</h4></section>');
    expect(getComputedStyle(empty).textAlign, ON).to.not.equal('center');
  });
});
