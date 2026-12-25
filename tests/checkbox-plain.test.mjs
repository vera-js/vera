/**
 * **The plain checkbox's script in jsdom, both builds**: what stands mixed when a document is adopted, a click, a canceled click, the attribute's going, and
 * development's two lines. How an attribute written later is heard (an animation's start) is the engines': `tests/browser/checkbox-plain.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/checkbox/plain');
const BOX = '<label><input type="checkbox" data-vera-checkbox data-vera-indeterminate> All</label>';
const { window } = new JSDOM(`<!doctype html><body>${BOX}${BOX}${BOX}</body>`, { url: 'https://app.example/', pretendToBeVisual: true });
globalThis.MutationObserver = window.MutationObserver;
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const task = () => new Promise((resolve) => window.setTimeout(resolve, 5));
const state = (input) => [input.checked, input.indeterminate, input.hasAttribute('data-vera-indeterminate')];

test('the import does nothing on a server; a document adopted has its boxes mixed; a click clears it, a canceled one does not, and so does the attribute going', async () => {
  const [clicked, canceled, unset] = window.document.querySelectorAll('input');
  assert.deepEqual(state(clicked), [false, false, true], 'CONTROL');
  adopt(window.document);
  for (const input of [clicked, canceled, unset]) assert.deepEqual(state(input), [false, true, true]);
  clicked.click();
  assert.deepEqual(state(clicked), [true, false, false]);
  canceled.addEventListener('click', (event) => event.preventDefault());
  canceled.click();
  assert.deepEqual(state(canceled), [false, true, true]);
  unset.removeAttribute('data-vera-indeterminate');
  await task();
  assert.deepEqual(state(unset), [false, false, false]);
  assert.deepEqual(said, []);
});

test('development names an input with no name and a mark on something else; production says nothing', async () => {
  window.document.body.insertAdjacentHTML('beforeend', '<input type="checkbox" data-vera-checkbox><span data-vera-checkbox></span>');
  await task();
  await task();
  assert.deepEqual(said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]), isProduction ? [] : ['checkbox-no-name', 'checkbox-wrong-element']);
});
