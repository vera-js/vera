/**
 * **<vera-rating> where hydration is wired**, which cannot be undone, so it has a page of its own: `rating.test.js` is the same element
 * without it. Read after the flush and a microtask turn, which is before a paint.
 */
import { expect } from '@esm-bundle/chai';
import { flush, wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { hydration } from '@verajs/renderer/hydration';
import '@vera-components/rating';
import { ON } from './engine.js';

wire([renderer, hydration]);

const STARS = '[data-vera-part="stars"]';
const settle = async () => {
  flush();
  await Promise.resolve();
  flush();
};
const mount = async (html) => {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  const served = holder.querySelector(STARS);
  document.body.append(holder);
  await settle();
  return { holder, host: holder.firstElementChild, served };
};
const read = (host) => [host.textContent.trim(), host.querySelectorAll(STARS).length, host.querySelectorAll('i').length];

it('CONTROL: hydration is wired, so markup a server would send for stars alone keeps its node', async () => {
  const live = await mount('<vera-rating value="3.7"></vera-rating>');
  const markup = live.holder.innerHTML;
  live.holder.remove();
  const { holder, host, served } = await mount(markup);
  expect(served !== null && host.querySelector(STARS) === served, ON).to.equal(true);
  holder.remove();
});

it("the author's words are kept, over the server's stars too, and through a removal and a return", async () => {
  for (const stars of ['', '<span data-vera-part="stars" data-vera-rating-stars="" aria-hidden="true"><i data-fill="10"></i></span>']) {
    const { holder, host } = await mount(`<vera-rating value="3.7">3.7 out of 5${stars}</vera-rating>`);
    expect(read(host), `${ON}: ${stars}`).to.deep.equal(['3.7 out of 5', 1, 5]);
    host.remove();
    await settle();
    holder.append(host);
    await settle();
    expect(read(host), `${ON}: back, ${stars}`).to.deep.equal(['3.7 out of 5', 1, 5]);
    holder.remove();
  }
});

it('a clone of a live one has the words and one set of stars', async () => {
  const { holder, host } = await mount('<vera-rating value="3.7">3.7 out of 5</vera-rating>');
  const clone = holder.appendChild(host.cloneNode(true));
  await settle();
  expect(read(clone), ON).to.deep.equal(['3.7 out of 5', 1, 5]);
  clone.setAttribute('value', '1');
  await settle();
  expect([...clone.querySelectorAll('i')].map((star) => star.dataset.fill), `${ON}: and they are its own`).to.deep.equal(['10', '0', '0', '0', '0']);
  holder.remove();
});
