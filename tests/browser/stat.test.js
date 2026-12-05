/**
 * **@vera-components/stat in the engines**: the value large with tabular digits over a muted label; the change's arrow is a
 * shape for up and down and a bar for flat, colored success or danger, swapped by inverse; and look none.
 */
import { expect } from '@esm-bundle/chai';
import '../../packages/components/stat/dist/development/vera-stat.js';
import { ON } from './engine.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
let box;
const resolved = (value) => {
  const probe = box.appendChild(document.createElement('i'));
  probe.style.color = value;
  const out = getComputedStyle(probe).color;
  probe.remove();
  return out;
};
const SUCCESS = 'var(--vera-success,light-dark(#1a7f37,#4ac26b))';
const DANGER = 'var(--vera-danger,light-dark(#c4321c,#ff7a66))';
const change = (trend, more = '') => `<div><dt>L</dt><dd>12</dd><dd data-vera-part="change" data-vera-trend="${trend}" ${more}>x</dd></div>`;

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'inline-size:600px;font:16px/1.5 sans-serif;color-scheme:light';
});
afterEach(() => box.remove());

describe('stat', () => {
  it('a large value with tabular digits over a muted, smaller label', async () => {
    box.innerHTML = `<dl data-vera-stat>${change('up')}</dl>`;
    await frame();
    const [label, value] = box.querySelectorAll('dt,dd');
    expect([getComputedStyle(value).fontSize, getComputedStyle(value).fontVariantNumeric], ON).to.deep.equal(['24px', 'tabular-nums']);
    expect(getComputedStyle(label).fontSize).to.equal('14px');
  });

  it('up is success and down danger, swapped by inverse; flat is a bar, not an arrow', async () => {
    box.innerHTML = `<dl data-vera-stat>${change('up')}${change('down')}${change('up', 'data-vera-sense="inverse"')}${change('flat')}</dl><dl data-vera-stat data-vera-sense="inverse">${change('down')}</dl>`;
    await frame();
    const [up, down, upBad, flat, downGood] = box.querySelectorAll('[data-vera-part="change"]');
    expect(getComputedStyle(up).color, ON).to.equal(resolved(SUCCESS));
    expect(getComputedStyle(down).color).to.equal(resolved(DANGER));
    expect(getComputedStyle(upBad).color, 'inverse on the change').to.equal(resolved(DANGER));
    expect(getComputedStyle(downGood).color, 'inverse on the list').to.equal(resolved(SUCCESS));
    expect(getComputedStyle(up, '::before').clipPath).to.match(/polygon/);
    expect(getComputedStyle(flat, '::before').clipPath).to.equal('none');
  });

  it('data-vera-look="none" drops it', async () => {
    box.innerHTML = `<dl data-vera-stat data-vera-look="none">${change('up')}</dl>`;
    await frame();
    expect(getComputedStyle(box.querySelector('dd')).fontSize, ON).to.equal('16px');
  });
});
