/**
 * **<vera-rating> on real engines**: the stars are drawn before the words whatever the order, the words stay in the
 * accessibility tree and the stars are out of it by their attribute (no row reads the tree itself), and each tenth has its own rule. Where the cut is painted is judged on the components page.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { hydration } from '@verajs/renderer/hydration';
import '@vera-components/rating';
import { ON } from './engine.js';

wire([renderer, hydration]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const mount = async (html) => {
  const holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = html;
  await frame();
  return holder;
};

it("with hydration wired the author's words are kept, over the server's stars too, and through a removal and a return", async () => {
  for (const served of ['', '<span data-vera-part="stars" data-vera-rating-stars="" aria-hidden="true"><i data-fill="10"></i></span>']) {
    const holder = await mount(`<vera-rating value="3.7">3.7 out of 5${served}</vera-rating>`);
    const host = holder.firstElementChild;
    const read = () => [host.textContent.trim(), host.querySelectorAll('[data-vera-part="stars"]').length, host.querySelectorAll('i').length];
    expect(read(), `${ON}: ${served}`).to.deep.equal(['3.7 out of 5', 1, 5]);
    host.remove();
    await frame();
    holder.append(host);
    await frame();
    expect(read(), `${ON}: back, ${served}`).to.deep.equal(['3.7 out of 5', 1, 5]);
    holder.remove();
  }
});

it('the stars are drawn before the words, in both directions, and each is a square (CONTROL: look none shows no star)', async () => {
  for (const dir of ['ltr', 'rtl']) {
    const holder = await mount(`<div dir="${dir}"><vera-rating value="3.7"><b>3.7 out of 5</b></vera-rating></div>`);
    const stars = holder.querySelector('[data-vera-part="stars"]').getBoundingClientRect();
    const words = holder.querySelector('b').getBoundingClientRect();
    expect(stars.width, `${ON}: ${dir}, five stars`).to.be.above(60);
    if (dir === 'ltr') expect(stars.right, `${ON}: ltr`).to.be.at.most(words.left + 0.5);
    else expect(stars.left, `${ON}: rtl`).to.be.at.least(words.right - 0.5);
    const star = holder.querySelector('i').getBoundingClientRect();
    expect(Math.abs(star.width - star.height), `${ON}: ${dir}, square`).to.be.below(0.5);
    holder.querySelector('vera-rating').setAttribute('data-vera-look', 'none');
    expect(holder.querySelector('[data-vera-part="stars"]').getBoundingClientRect().width, `${ON}: CONTROL, look none`).to.equal(0);
    holder.remove();
  }
});

it('the fourth star of 3.5 is cut at its middle, the third is full and the fifth empty', async () => {
  const holder = await mount('<vera-rating value="3.5">3.5</vera-rating>');
  const fill = [...holder.querySelectorAll('i')].map((star) => getComputedStyle(star).getPropertyValue('--_vera-rating-fill').trim());
  expect(fill, `${ON}: the share of each`).to.deep.equal(['100%', '100%', '100%', '50%', '0%']);
  const painted = getComputedStyle(holder.querySelectorAll('i')[3], '::after').backgroundImage;
  expect(painted, `${ON}: a gradient is painted`).to.contain('gradient');
  holder.remove();
});

it('on paper the stars are painted (CONTROL: the words ask for nothing)', async () => {
  const holder = await mount('<vera-rating value="3.5"><b>3.5</b></vera-rating>');
  const printed = (s) => s.printColorAdjust || s.webkitPrintColorAdjust;
  expect([printed(getComputedStyle(holder.querySelector('i'), '::after')), printed(getComputedStyle(holder.querySelector('b')))], ON).to.deep.equal(['exact', 'economy']);
  holder.remove();
});

it('assistive technology gets the words, and nothing for the stars', async () => {
  const holder = await mount('<vera-rating value="3.7">3.7 out of 5</vera-rating>');
  const el = holder.querySelector('vera-rating');
  const stars = el.querySelector('[data-vera-part="stars"]');
  expect(stars.getAttribute('aria-hidden'), `${ON}: the stars are out`).to.equal('true');
  expect([el.textContent.trim(), el.closest('[aria-hidden="true"]')], `${ON}: the words are in`).to.deep.equal(['3.7 out of 5', null]);
  expect([...stars.querySelectorAll('i')].map((star) => star.textContent).join(''), `${ON}: no text in a star`).to.equal('');
  holder.remove();
});

it('rating: what the author hides is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
  for (const [markup, selector] of [
    ['<vera-rating value="3">3</vera-rating>', 'vera-rating'],
  ]) {
    const box = document.body.appendChild(document.createElement('div'));
    box.innerHTML = markup;
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    const node = box.querySelector(selector);
    expect(getComputedStyle(node).display, `${ON}: CONTROL, ${selector}`).to.not.equal('none');
    node.hidden = true;
    expect(getComputedStyle(node).display, `${ON}: ${selector}`).to.equal('none');
    box.remove();
  }
});
