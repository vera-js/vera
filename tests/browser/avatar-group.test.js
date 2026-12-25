/**
 * **@vera-components/avatar-group in the engines**, read from layout and from what is hit-tested or computed, never by eye: the
 * faces overlap in reading order in both directions, the cut is on the leading side, and an item with focus is whole.
 */
import { expect } from '@esm-bundle/chai';
import '../../packages/components/avatar-group/dist/development/vera-avatar-group.js';
import { ON } from './engine.js';

let box;
const FACE = '<span style="display:block;inline-size:40px;block-size:40px;border-radius:50%;background:red"></span>';
const place = (attributes = '') => {
  box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = `<ul ${attributes} aria-label="People" style="font-size:16px;--vera-avatar-size:40px"><li>${FACE}</li><li>${FACE}</li><li><button type="button" aria-label="4 more people">+4</button></li></ul>`;
  return [...box.querySelectorAll('li')];
};
const rect = (node) => node.getBoundingClientRect();
const mask = (node) => getComputedStyle(node).maskImage || getComputedStyle(node).webkitMaskImage;
afterEach(() => box.remove());

it('overlaps each face by a quarter, in reading order, in both directions; an unmarked list is the page\'s (CONTROL)', () => {
  const plain = place('');
  expect(rect(plain[1]).top, `${ON}: CONTROL, unmarked, one under the other`).to.be.above(rect(plain[0]).top);
  box.remove();
  for (const dir of ['ltr', 'rtl']) {
    const [a, b] = place(`data-vera-avatar-group dir="${dir}"`);
    expect(rect(a).top, `${ON}: ${dir}, one row`).to.be.closeTo(rect(b).top, 0.5);
    const overlap = dir === 'ltr' ? rect(a).right - rect(b).left : rect(b).right - rect(a).left;
    expect(overlap, `${ON}: ${dir}`).to.be.closeTo(10, 0.5);
    box.remove();
  }
});

it('the first face is whole, later ones are cut on the leading side, rounded ones straight', () => {
  const [a, b] = place('data-vera-avatar-group');
  expect(mask(a), `${ON}: CONTROL, the first`).to.equal('none');
  /** The center of the circle that is taken out: 10px of overlap less half a face, left of the item. */
  expect(mask(b), `${ON}: ltr`).to.contain('radial-gradient');
  expect(mask(b), `${ON}: ltr, the center`).to.contain('-10px');
  box.remove();
  const [, c] = place('data-vera-avatar-group dir="rtl"');
  expect(mask(c), `${ON}: rtl differs from ltr`).to.not.contain('at -10px');
  box.remove();
  const [, d] = place('data-vera-avatar-group data-vera-shape="rounded"');
  expect(mask(d), `${ON}: rounded`).to.contain('linear-gradient').and.not.contain('radial');
});

it('an item holding focus is whole, so its ring is not cut, and "+N" is a face\'s size (CONTROL: it is cut at rest)', () => {
  const [, , last] = place('data-vera-avatar-group');
  const button = last.querySelector('button');
  expect(mask(last), `${ON}: CONTROL`).to.not.equal('none');
  button.focus();
  expect(mask(last), `${ON}: focused`).to.equal('none');
  expect(rect(button).width, `${ON}: wide`).to.be.closeTo(40, 0.5);
  expect(rect(button).height, `${ON}: tall`).to.be.closeTo(40, 0.5);
});

it('a face or a group the page hides stays hidden (CONTROL: it shows first)', () => {
  const [, , last] = place('data-vera-avatar-group');
  for (const [node, display] of [[last, 'grid'], [last.parentElement, 'flex']]) {
    expect(getComputedStyle(node).display, `${ON}: CONTROL`).to.equal(display);
    node.hidden = true;
    expect(getComputedStyle(node).display, ON).to.equal('none');
  }
});

it('with the first face hidden the next one is whole and at the start (CONTROL: it was cut)', () => {
  for (const dir of ['ltr', 'rtl']) {
    const [a, b, last] = place(`data-vera-avatar-group dir="${dir}"`);
    expect(mask(b), `${ON}: ${dir}, CONTROL`).to.not.equal('none');
    a.hidden = true;
    expect([mask(b), getComputedStyle(b).marginInlineStart], `${ON}: ${dir}`).to.deep.equal(['none', '0px']);
    expect(mask(last), `${ON}: ${dir}, the one after it`).to.not.equal('none');
    box.remove();
  }
});
