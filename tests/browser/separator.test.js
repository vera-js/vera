/**
 * **@vera-components/separator in the engines**: a marked `<hr>` is one 1px line in the border token (the engine's own is a 2px
 * inset groove, the control); a vertical one is at least a line tall and fills a flex row; one with words has a line either side;
 * and `data-vera-look="none"` drops the look.
 */
import { expect } from '@esm-bundle/chai';
import '../../packages/components/separator/dist/development/vera-separator.js';
import { ON } from './engine.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
let box;
const place = async (markup) => {
  box.innerHTML = markup;
  await frame();
};
const style = (node, pseudo) => getComputedStyle(node, pseudo);
const BORDER = 'var(--vera-border,light-dark(#e4e4ea,#2e2e37))';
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
afterEach(() => box.remove());

describe('separator', () => {
  it('a marked hr is one 1px line in the border token (CONTROL: the engine\'s own hr is not)', async () => {
    await place('<hr data-vera-separator><hr>');
    const [ours, theirs] = box.querySelectorAll('hr');
    expect(ours.getBoundingClientRect().height, ON).to.equal(1);
    expect(style(ours).borderTopColor).to.equal(resolved(BORDER));
    expect(style(theirs).borderTopColor, `${ON}: CONTROL`).to.not.equal(resolved(BORDER));
  });

  it('a vertical one is a line tall in text, and fills a flex row it stretches in', async () => {
    await place('<p><span>a</span><span data-vera-separator="vertical" role="none"></span><span>b</span></p><div style="display:flex;block-size:60px"><span data-vera-separator="vertical"></span></div>');
    const [inText, inRow] = box.querySelectorAll('[data-vera-separator]');
    expect(inText.getBoundingClientRect().width, ON).to.equal(1);
    expect(Math.round(inText.getBoundingClientRect().height)).to.equal(24);
    expect(Math.round(inRow.getBoundingClientRect().height)).to.equal(60);
  });

  it('one with words has a line either side of them', async () => {
    await place('<div data-vera-separator role="separator">or</div>');
    const words = box.firstElementChild;
    for (const side of ['::before', '::after']) {
      expect(style(words, side).borderTopWidth, `${ON}: ${side}`).to.equal('1px');
      expect(parseFloat(style(words, side).width), side).to.be.at.least(16);
    }
  });

  it('data-vera-look="none" drops it (CONTROL: the marked hr beside it is 1px)', async () => {
    await place('<hr data-vera-separator><hr data-vera-separator data-vera-look="none">');
    const [kept, plain] = box.querySelectorAll('hr');
    expect(kept.getBoundingClientRect().height, `${ON}: CONTROL`).to.equal(1);
    expect(plain.getBoundingClientRect().height).to.not.equal(1);
  });
});
