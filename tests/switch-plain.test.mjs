/** **The plain switch's checks in jsdom, both builds.** The switch itself has no script: its look and its role are `tests/browser/switch-plain.test.js`. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/switch/plain');
const ROLE = 'type="checkbox" role="switch"';
const { window } = new JSDOM(`<!doctype html><body><label><input ${ROLE} data-vera-switch> Wi-Fi</label></body>`, { url: 'https://app.example/', pretendToBeVisual: true });
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const task = () => new Promise((resolve) => window.setTimeout(resolve, 5));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);

test('development names a switch with no role, one with no name and a mark on something else, once each, and a mended one no more; production says nothing', async () => {
  adopt(window.document);
  adopt(window.document);
  await task();
  assert.deepEqual(codes(), [], 'CONTROL: a good one gets nothing');
  window.document.body.insertAdjacentHTML('beforeend', `<label><input type="checkbox" data-vera-switch> A</label><input ${ROLE} data-vera-switch><span data-vera-switch></span><input type="radio" data-vera-switch>`);
  await task();
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['switch-no-role', 'switch-no-name', 'switch-wrong-element', 'switch-wrong-element']);
  window.document.querySelectorAll('input')[1].setAttribute('role', 'switch');
  await task();
  await task();
  assert.deepEqual(codes(), []);
});
