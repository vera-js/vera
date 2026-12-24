/** **The plain format-number in jsdom, both builds.** jsdom runs no animation, so how one added later is heard is the engines': `tests/browser/plain-text.test.js`. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/format-number/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en-US"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};

test('it is written as its own attributes ask, and follows each change of it; every digit is kept', async () => {
  const document = page('<data value="1234.5" data-vera-format-number data-vera-currency="EUR">x</data><data value="0.25" data-vera-format-number data-vera-percent>x</data><data value="0.25" data-vera-format-number data-vera-percent="false">x</data><data value="12" data-vera-format-number data-vera-unit="kilometer" data-vera-unit-display="long">x</data>');
  const all = document.querySelectorAll('data');
  assert.deepEqual([...all].map((data) => data.textContent), ['€1,234.50', '25%', '0.25', '12 kilometers']);
  all[0].value = '99';
  all[1].removeAttribute('data-vera-percent');
  all[3].lang = 'de';
  await task();
  assert.deepEqual([...all].map((data) => data.textContent), ['€99.00', '0.25', '0.25', '12 Kilometer']);
  assert.deepEqual(codes(), []);
});

test('development names what is wrong, once; production says nothing', async () => {
  page('<data data-vera-format-number>a</data><data value="1,5" data-vera-format-number>b</data><data value="1" data-vera-format-number data-vera-currency="Euro">c</data><data value="1" data-vera-format-number><b>d</b></data><p data-vera-format-number>e</p>');
  await task();
  const lines = [...said];
  assert.deepEqual(codes(), isProduction ? [] : ['format-number-no-data', 'format-number-bad-value', 'format-number-bad-option', 'format-number-markup', 'format-number-wrong-element']);
  if (!isProduction) assert.match(lines[2], /data-vera-currency="Euro"/);
});
