/**
 * **The plain range in jsdom, both builds**: what serves an input and a box around two, their options by the names a page writes, two copies and the development lines. How a value is shown is
 * the tag's code and `range.test.mjs`'s. How one added later is heard, presses and paint are `tests/browser/range-plain.test.js`'s.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/range/plain');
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
const fill = (input) => ['from', 'to'].map((end) => input.style.getPropertyValue(`--_vera-range-${end}`));
const move = (input, value) => {
  input.value = value;
  input.dispatchEvent(new input.ownerDocument.defaultView.Event('input', { bubbles: true }));
};
const ONE = (more = '') => `<span id="v"></span><input type="range" aria-label="Volume" value="40" data-vera-range${more}>`;
const TWO = (more = '') => `<div data-vera-range-pair data-vera-value-in="v" data-vera-unit="percent"${more}><span id="v"></span>${[20, 80].map((value) => `<input type="range" aria-label="${value}" value="${value}" data-vera-range>`).join('')}</div>`;

test('one slider has its fill, its text and what is said of it, at an event, an attribute and a reset; the page\'s own aria-valuetext stands', async () => {
  const document = page(`<form>${ONE(' data-vera-value-in="v" data-vera-unit="percent"')}<input type="range" aria-label="b" aria-valuetext="mine" data-vera-range data-vera-unit="percent"></form>`);
  const [input, mine] = document.querySelectorAll('input');
  const text = () => [document.querySelector('#v').textContent, input.getAttribute('aria-valuetext')];
  assert.deepEqual([fill(input), text(), mine.getAttribute('aria-valuetext')], [['-1', '0.4'], ['40%', '40%'], 'mine']);
  move(input, 65);
  assert.deepEqual([fill(input), text()], [['-1', '0.65'], ['65%', '65%']]);
  input.setAttribute('data-vera-origin', '50');
  input.removeAttribute('data-vera-unit');
  await task();
  assert.deepEqual([fill(input), text()], [['0.5', '0.65'], ['65', null]]);
  document.querySelector('form').reset();
  await task();
  assert.deepEqual(text(), ['40', null]);
  assert.deepEqual(codes(), []);
});

test('two in a box are one: each has its end, the text is both, and neither passes the other', async () => {
  const document = page(TWO());
  const [low, high] = document.querySelectorAll('input');
  const text = () => document.querySelector('#v').textContent;
  assert.deepEqual([low, high].map((input) => [input.getAttribute('data-vera-range-end'), ...fill(input), input.getAttribute('aria-valuetext')]), [['low', '0.2', '0.8', '20%'], ['high', '0.2', '0.8', '80%']]);
  assert.match(text(), /20.*80/);
  const read = [];
  low.addEventListener('input', () => read.push(low.value));
  move(low, 95);
  assert.deepEqual([read, high.value, text()], [['80'], '80', '80%']);
  high.remove();
  await task();
  assert.deepEqual([low.hasAttribute('data-vera-range-end'), high.hasAttribute('data-vera-range-end'), high.hasAttribute('style'), text()], [false, false, false, '80%']);
  document.querySelector('div').append(high);
  await task();
  assert.equal(high.getAttribute('data-vera-range-end'), 'high', 'put back it is the high end again');
  assert.deepEqual(codes(), []);
});

test('with the box\'s mark taken off they are two sliders of their own, and with its own taken off one is the page\'s, with nothing of ours', async () => {
  const document = page(TWO());
  const [low, high] = document.querySelectorAll('input');
  document.querySelector('div').removeAttribute('data-vera-range-pair');
  await task();
  assert.deepEqual([low, high].map((input) => [input.hasAttribute('data-vera-range-end'), ...fill(input), input.hasAttribute('aria-valuetext')]), [[false, '-1', '0.2', false], [false, '-1', '0.8', false]]);
  low.removeAttribute('data-vera-range');
  await task();
  move(low, 50);
  assert.equal(low.hasAttribute('style'), false);
  low.setAttribute('data-vera-range', '');
  await task();
  assert.deepEqual(fill(low), ['-1', '0.5'], 'CONTROL: marked again');
  codes();
});

test('one in the tag is the tag\'s, and one with no mark nobody\'s (CONTROL: beside them one is served)', () => {
  const document = page(`<vera-range>${ONE()}</vera-range><input type="range">${ONE()}`);
  const inputs = [...document.querySelectorAll('input')];
  inputs.forEach((input) => move(input, 10));
  assert.deepEqual(inputs.map((input) => input.hasAttribute('style')), [false, false, true]);
});

test('development names what is wrong, once, by the names a page writes; production says nothing', async () => {
  const GOOD = 'type="range" aria-label="a" data-vera-range';
  page(`<input type="range" data-vera-range><input type="number" data-vera-range><input ${GOOD} data-vera-value-in="none"><output id="live"></output><input ${GOOD} data-vera-value-in="live"><div data-vera-range-pair>${`<input ${GOOD}>`.repeat(3)}</div><div data-vera-range-pair><input ${GOOD}><input ${GOOD} max="9"></div><div data-vera-range-pair></div><input ${GOOD} data-vera-unit="wat">`);
  await task();
  await task();
  assert.deepEqual(codes().sort(), isProduction ? [] : ['range-bad-unit', 'range-live-value', 'range-no-control', 'range-no-name', 'range-no-value', 'range-third-input', 'range-two-scales', 'range-wrong-element']);
});
