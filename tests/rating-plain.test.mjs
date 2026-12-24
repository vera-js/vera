/** **The plain rating in jsdom, both builds.** jsdom runs no animation, so how one added later is heard is the engines': `tests/browser/plain-text.test.js`. How a value fills its stars is `rating.test.mjs`'s. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/rating/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const fills = (rating) => [...rating.querySelectorAll('[data-vera-rating-stars] > i')].map((star) => Number(star.getAttribute('data-fill')));

test('its stars are added once, out of a screen reader\'s way, beside words that stay the page\'s nodes, and follow the value, the max and the words', async () => {
  const document = page('<span data-vera-rating data-vera-value="3.7">3.7 out of 5</span>');
  const rating = document.querySelector('span');
  const words = rating.firstChild;
  assert.deepEqual([fills(rating), words.data, rating.lastChild.getAttribute('aria-hidden')], [[10, 10, 10, 7, 0], '3.7 out of 5', 'true']);
  rating.setAttribute('data-vera-value', '2');
  rating.setAttribute('data-vera-max', '3');
  await task();
  assert.deepEqual([fills(rating), rating.firstChild === words, rating.childNodes.length], [[10, 10, 0], true, 2]);
  const stars = rating.lastChild;
  words.data = '2 out of 3';
  await task();
  assert.equal(rating.lastChild === stars, true, 'words that change leave the stars as they are');
  rating.textContent = '2 of 3';
  await task();
  assert.deepEqual([rating.textContent, fills(rating)], ['2 of 3', [10, 10, 0]]);
  assert.deepEqual(codes(), []);
});

test('stars a server sent are kept (CONTROL: others are written over)', () => {
  const STARS = (fill) => `<span data-vera-part="stars" data-vera-rating-stars="" aria-hidden="true"><i data-fill="${fill}"></i></span>`;
  const { window } = new JSDOM(`<body>${[10, 5].map((fill) => `<b data-vera-rating data-vera-value="1" data-vera-max="1">1${STARS(fill)}</b>`).join('')}</body>`, { pretendToBeVisual: true });
  const ratings = [...window.document.querySelectorAll('b')];
  const before = ratings.map((rating) => rating.lastChild);
  adopt(window.document);
  assert.deepEqual(ratings.map((rating, index) => rating.lastChild === before[index]), [true, false]);
  assert.deepEqual(ratings.map((rating) => [fills(rating), rating.children.length]), [[[10], 1], [[10], 1]]);
});

test('with its mark or its value taken off the stars go, and marked again they are back', async () => {
  const rating = page('<span data-vera-rating data-vera-value="2">2 out of 5</span>').querySelector('span');
  for (const name of ['data-vera-rating', 'data-vera-value']) {
    const was = rating.getAttribute(name);
    rating.removeAttribute(name);
    await task();
    assert.equal(rating.innerHTML, '2 out of 5', name);
    rating.setAttribute(name, was);
    await task();
    assert.equal(fills(rating).length, 5, name);
  }
  codes();
});

test('development names what it lacks, once; production says nothing', async () => {
  page('<span data-vera-rating data-vera-value="1"></span><span data-vera-rating data-vera-value="many">many</span><span data-vera-rating>4</span><span aria-hidden="true"><b data-vera-rating data-vera-value="1"></b></span><span data-vera-rating data-vera-value="0">0 out of 5</span>');
  await task();
  await task();
  if (!isProduction) assert.match(said[1], /data-vera-value="3\.7"/);
  assert.deepEqual(codes(), isProduction ? [] : ['rating-no-text', 'rating-no-value', 'rating-no-value']);
});
