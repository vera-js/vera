/**
 * **@vera-components/card in the engines**: the padding variable, the edge and corners; raised adds a shadow; media runs to the
 * edges; the link part makes the whole card its hit area while a button inside stays its own; and look none.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/card/dist/development/vera-card.js';
import { ON } from './engine.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
let box;
const place = async (markup) => {
  box.innerHTML = markup;
  await frame();
  return box.firstElementChild;
};
const style = (node) => getComputedStyle(node);

beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'inline-size:300px;font:16px/1.5 sans-serif;color-scheme:light';
});
afterEach(() => box.remove());

describe('card', () => {
  it('24px padding, a 1px edge and 12px corners; --vera-card-padding sets it; raised adds a shadow (CONTROL: flat has none)', async () => {
    let card = await place('<article data-vera-card><p>a</p></article>');
    expect([style(card).paddingTop, style(card).borderTopWidth, style(card).borderTopLeftRadius], ON).to.deep.equal(['24px', '1px', '12px']);
    expect(style(card).boxShadow, 'CONTROL').to.equal('none');
    card = await place('<article data-vera-card="raised" style="--vera-card-padding:10px"><p>a</p></article>');
    expect(style(card).paddingTop).to.equal('10px');
    expect(style(card).boxShadow).to.not.equal('none');
  });

  it('media runs to the card\'s edges', async () => {
    const card = await place('<article data-vera-card><div data-vera-part="media" style="block-size:50px"></div><p>a</p></article>');
    const media = card.firstElementChild.getBoundingClientRect();
    const edge = card.getBoundingClientRect();
    expect([media.left - edge.left, edge.right - media.right, media.top - edge.top], ON).to.deep.equal([1, 1, 1]);
  });

  it('the link part makes the whole card its hit area, and a button inside stays its own', async () => {
    const card = await place('<article data-vera-card><h3 data-vera-part="title"><a data-vera-part="link" href="#x">T</a></h3><p style="block-size:60px">body</p><footer data-vera-part="footer"><button type="button">B</button></footer></article>');
    const edge = card.getBoundingClientRect();
    const body = document.elementFromPoint(edge.left + 30, edge.top + 90);
    expect(body?.closest('a'), `${ON}: the body is the link`).to.equal(card.querySelector('a'));
    const button = card.querySelector('button').getBoundingClientRect();
    expect(document.elementFromPoint(button.left + 2, button.top + 2), 'the button is its own').to.equal(card.querySelector('button'));
  });

  it('a keyboard focus on the link shows a ring, on the card or on the link', async () => {
    const card = await place('<article data-vera-card><h3 data-vera-part="title"><a data-vera-part="link" href="#x">T</a></h3><p>body</p></article>');
    /** As a keyboard gives it: Playwright's WebKit does not Tab to a link (its default, as macOS's), and a Tab from the page there left the document. A key, then the focus, is a keyboard's: the row asks :focus-visible. */
    await sendKeys({ press: 'Shift' });
    const link = card.querySelector('a');
    link.focus();
    expect(document.activeElement, `${ON}: CONTROL, the link has focus`).to.equal(link);
    expect(link.matches(':focus-visible'), 'CONTROL: as a keyboard gives it').to.equal(true);
    const ring = (node) => getComputedStyle(node).outlineStyle !== 'none' && parseFloat(getComputedStyle(node).outlineWidth) > 0;
    expect(ring(card) || ring(link), 'a ring').to.equal(true);
  });

  it("the hit area keeps the card's round corners: a point just inside the box at a corner is not the link", async () => {
    const card = await place('<article data-vera-card style="--vera-radius:16px"><h3 data-vera-part="title"><a data-vera-part="link" href="#x">T</a></h3><p style="block-size:60px">body</p></article>');
    const edge = card.getBoundingClientRect();
    expect(document.elementFromPoint(edge.left + 30, edge.top + 60)?.closest('a'), `${ON}: CONTROL, inside is the link`).to.equal(card.querySelector('a'));
    expect(document.elementFromPoint(edge.left + 2, edge.top + 2)?.closest('a') ?? null, 'the corner').to.equal(null);
  });

  it('data-vera-look="none" drops it', async () => {
    const card = await place('<article data-vera-card data-vera-look="none"><p>a</p></article>');
    expect(style(card).paddingTop, ON).to.equal('0px');
  });
});
