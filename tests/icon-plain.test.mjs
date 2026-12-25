/** **The plain icon's checks in jsdom, both builds.** The icon itself has no script: its size is `tests/browser/icon-plain.test.js`'s. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/icon/plain');
const { window } = new JSDOM('<!doctype html><body><svg data-vera-icon aria-hidden="true"><use href="/icons.svg#check"></use></svg><svg data-vera-icon role="img"><title>Saved</title></svg></body>', { url: 'https://app.example/', pretendToBeVisual: true });
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const task = () => new Promise((resolve) => window.setTimeout(resolve, 5));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);

test('development names an icon that is not told, one named with no role, a sprite the platform or we would not show and a mark on something else, once each; production says nothing', async () => {
  adopt(window.document);
  adopt(window.document);
  await task();
  assert.deepEqual(codes(), [], 'CONTROL: a good one gets nothing');
  const { body } = window.document;
  body.insertAdjacentHTML('beforeend', '<svg data-vera-icon></svg><svg data-vera-icon aria-label="Saved"></svg><span aria-hidden="true"><svg data-vera-icon></svg></span><svg data-vera-icon aria-hidden="true"><use href="https://cdn.example/i.svg#a"></use></svg><svg data-vera-icon aria-hidden="true"><use href="data:image/svg+xml,x#a"></use></svg><i data-vera-icon></i>');
  await task();
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['icon-untold', 'icon-untold', 'icon-cross-origin', 'icon-scheme', 'icon-wrong-element']);
  body.querySelector('svg[aria-label]').setAttribute('role', 'img');
  await task();
  await task();
  assert.deepEqual(codes(), [], 'mended');
});
