/**
 * **@vera-components/code in the engines**: inline code marked itself or in a marked box takes the tint and the monospace face,
 * at 87.5% rounded to a pixel; a kbd beside it does not (its own look); a long name wraps instead of widening its box; a block
 * scrolls sideways and its inner code is plain; and `data-vera-look="none"` drops it.
 */
import { expect } from '@esm-bundle/chai';
import '../../packages/components/code/dist/development/vera-code.js';
import { ON } from './engine.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
let box;
const place = async (markup) => {
  box.innerHTML = markup;
  await frame();
};
const style = (node) => getComputedStyle(node);
const NONE = 'rgba(0, 0, 0, 0)';

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'inline-size:200px;font:16px/1.5 serif;color-scheme:light';
});
afterEach(() => box.remove());

describe('code', () => {
  it('inline code, marked itself or in a marked box, is tinted and monospace at 14px (CONTROL: unmarked code and a kbd are not tinted)', async () => {
    await place('<code data-vera-code>a</code><p data-vera-code><code>b</code><kbd>K</kbd></p><code id="plain">c</code>');
    const [own, inBox] = box.querySelectorAll('code');
    for (const code of [own, inBox]) {
      expect(style(code).backgroundColor, ON).to.not.equal(NONE);
      expect(style(code).fontFamily).to.match(/ui-monospace|Menlo|Consolas|Courier New|monospace/);
      expect(style(code).fontSize).to.equal('14px');
    }
    expect(style(box.querySelector('#plain')).backgroundColor, 'CONTROL: unmarked').to.equal(NONE);
    expect(style(box.querySelector('kbd')).backgroundColor, 'CONTROL: kbd').to.equal(NONE);
  });

  it('a long name wraps inside its box (CONTROL: the same without the look overflows)', async () => {
    const LONG = 'aVeryLongIdentifierWithNoBreaksInItAtAllThatGoesOnAndOn';
    await place(`<p data-vera-code><code>${LONG}</code></p><p data-vera-code data-vera-look="none"><code>${LONG}</code></p>`);
    const [ours, theirs] = box.querySelectorAll('p');
    expect(ours.scrollWidth, ON).to.be.at.most(ours.clientWidth);
    expect(theirs.scrollWidth, 'CONTROL').to.be.above(theirs.clientWidth);
  });

  it('a block scrolls sideways, and its inner code is plain', async () => {
    await place(`<pre data-vera-code><code>${'x'.repeat(200)}</code></pre>`);
    const pre = box.querySelector('pre');
    expect(style(pre).overflowX, ON).to.equal('auto');
    expect(pre.scrollWidth).to.be.above(pre.clientWidth);
    expect(style(pre.firstElementChild).backgroundColor).to.equal(NONE);
    expect(style(pre.firstElementChild).fontSize).to.equal(style(pre).fontSize);
  });
});
