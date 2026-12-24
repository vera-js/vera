/**
 * **The plain button's script in jsdom, both builds**: a waiting press and submit refused, `aria-disabled` told and given back, "false" and "true" as a framework
 * writes them, development's four lines and production's none. How a wait is heard without a press (an animation's start) is the engines':
 * `tests/browser/button-plain.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt: serverAdopt } = await load('vera-components/button/plain');
const dom = new JSDOM('<!doctype html><body><button id="sent" data-vera-button data-vera-wait="Saving" aria-disabled="true">Save</button></body>', { url: 'https://app.example/', pretendToBeVisual: true });
const { window } = dom, { document } = window;
globalThis.MutationObserver = window.MutationObserver;
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1] ?? line);
const task = () => new Promise((resolve) => window.setTimeout(resolve, 5));
const add = (markup) => {
  document.body.insertAdjacentHTML('beforeend', markup);
  return document.body.lastElementChild;
};

test('on a server the import does nothing, and a document adopted later is told what stands in it', async () => {
  assert.equal(typeof serverAdopt, 'function');
  serverAdopt(document);
  const sent = document.getElementById('sent');
  assert.equal(sent.hasAttribute('data-vera-speaks'), true, 'it was found');
  sent.removeAttribute('data-vera-wait');
  await task();
  assert.deepEqual([sent.hasAttribute('aria-disabled'), sent.hasAttribute('data-vera-speaks')], [false, false], 'its aria-disabled came with the wait');
  sent.remove();
});

test('a press and a submit of a waiting button are refused before the page hears them, "false" is not waiting, and an aria-disabled of the page stays', async () => {
  const button = add('<button data-vera-button data-vera-wait="false" type="button">Save</button>');
  let heard = 0;
  button.addEventListener('click', () => heard++);
  button.click();
  assert.equal(heard, 1, 'CONTROL');
  button.setAttribute('data-vera-wait', 'true');
  button.click();
  assert.deepEqual([heard, button.getAttribute('aria-disabled'), button.hasAttribute('data-vera-speaks')], [1, 'true', false]);
  button.setAttribute('data-vera-wait', 'Saving');
  await task();
  assert.equal(button.hasAttribute('data-vera-speaks'), true, 'words of its own');
  button.removeAttribute('data-vera-wait');
  await task();
  button.click();
  assert.deepEqual([heard, button.hasAttribute('aria-disabled')], [2, false]);
  button.setAttribute('aria-disabled', 'true');
  button.setAttribute('data-vera-wait', '');
  button.click();
  button.removeAttribute('data-vera-wait');
  await task();
  assert.deepEqual([heard, button.getAttribute('aria-disabled')], [2, 'true'], "the page's, written after its first wait");
  button.remove();
});

test('development says what is wrong with a marked button, once each (CONTROL: a good one gets nothing); production says nothing', async () => {
  said.length = 0;
  add('<button data-vera-button="sm" data-vera-variant="brand" type="button">Buy</button>');
  await task();
  assert.deepEqual(codes(), [], 'CONTROL');
  add('<button data-vera-button type="button"></button>');
  const wrong = add('<button data-vera-button data-vera-variant="brnad" type="button">Buy</button>');
  await task();
  wrong.setAttribute('data-vera-variant', 'brand');
  wrong.setAttribute('data-vera-variant', 'brnad');
  await task();
  const root = add('<section></section>').attachShadow({ mode: 'open' });
  root.innerHTML = '<button data-vera-button data-vera-wait type="button">Save</button>';
  root.firstElementChild.click();
  root.firstElementChild.click();
  assert.deepEqual(codes(), isProduction ? [] : ['button-no-name', 'button-unknown-word', 'button-root-not-adopted']);
});

test('a waiting button of an adopted root with no button.css is told of it, where the engine has animations', { skip: isProduction && 'development only' }, async () => {
  said.length = 0;
  const root = add('<section></section>').attachShadow({ mode: 'open' });
  root.innerHTML = '<button data-vera-button data-vera-wait type="button">Save</button>';
  root.firstElementChild.getAnimations = () => [];
  const { getComputedStyle } = window;
  window.getComputedStyle = () => ({ animationName: 'none' });
  serverAdopt(root);
  await new Promise((resolve) => window.setTimeout(resolve, 1100));
  window.getComputedStyle = getComputedStyle;
  assert.deepEqual(codes(), ['button-no-css']);
});
