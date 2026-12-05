/**
 * **@vera-components/skeleton in the engines**: the fill is the border token; text and circle take their shapes and sizes;
 * what is inside keeps the box's size unseen; the pulse runs only where motion is allowed (emulated both ways, each read
 * through `matchMedia` as its control); and `data-vera-look="none"` drops the look.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import '../../packages/components/skeleton/dist/development/vera-skeleton.js';
import { ON } from './engine.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
let box;
const place = async (markup) => {
  box.innerHTML = markup;
  await frame();
  return [...box.querySelectorAll('[data-vera-skeleton]')];
};
const style = (node) => getComputedStyle(node);
const resolved = (value) => {
  const probe = box.appendChild(document.createElement('i'));
  probe.style.color = value;
  const out = style(probe).color;
  probe.remove();
  return out;
};

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'inline-size:300px;font:16px/1.5 sans-serif;color-scheme:light';
});
afterEach(async () => {
  box.remove();
  await emulateMedia({ reducedMotion: 'no-preference' });
});

describe('skeleton', () => {
  it('a block is filled with the border token (CONTROL: an unmarked div is not)', async () => {
    const [block] = await place('<div data-vera-skeleton style="block-size:40px"></div><div id="plain"></div>');
    expect(style(block).backgroundColor, ON).to.equal(resolved('var(--vera-border,light-dark(#e4e4ea,#2e2e37))'));
    expect(style(box.querySelector('#plain')).backgroundColor, 'CONTROL').to.equal('rgba(0, 0, 0, 0)');
  });

  it('text is a line the height of the letters and its width; a circle is round and square', async () => {
    const [text, circle] = await place('<span data-vera-skeleton="text" style="--vera-skeleton-width:100px"></span><span data-vera-skeleton="circle"></span>');
    const line = text.getBoundingClientRect();
    expect([Math.round(line.width), Math.round(line.height)], ON).to.deep.equal([100, 13]);
    const round = circle.getBoundingClientRect();
    expect([Math.round(round.width), Math.round(round.height)]).to.deep.equal([40, 40]);
    expect(style(circle).borderTopLeftRadius).to.equal('50%');
  });

  it('what is inside keeps the box its size, unseen', async () => {
    const [card] = await place('<div data-vera-skeleton><p style="margin:0;block-size:70px">Loaded later</p></div>');
    expect(Math.round(card.getBoundingClientRect().height), ON).to.equal(70);
    expect(style(card.firstElementChild).visibility).to.equal('hidden');
  });

  it('it pulses only where motion is allowed (CONTROL: matchMedia reads each emulation)', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    expect(matchMedia('(prefers-reduced-motion: reduce)').matches, `${ON}: CONTROL, reduce`).to.equal(true);
    let [block] = await place('<div data-vera-skeleton></div>');
    expect(style(block).animationName).to.equal('none');
    await emulateMedia({ reducedMotion: 'no-preference' });
    expect(matchMedia('(prefers-reduced-motion: no-preference)').matches, 'CONTROL, no preference').to.equal(true);
    [block] = await place('<div data-vera-skeleton></div>');
    expect(style(block).animationName).to.equal('vera-skeleton-pulse');
  });

  it('data-vera-look="none" drops it (CONTROL: the skeleton beside it is filled)', async () => {
    const [kept, plain] = await place('<div data-vera-skeleton></div><div data-vera-skeleton data-vera-look="none"></div>');
    expect(style(kept).backgroundColor, `${ON}: CONTROL`).to.not.equal('rgba(0, 0, 0, 0)');
    expect(style(plain).backgroundColor).to.equal('rgba(0, 0, 0, 0)');
  });
});
