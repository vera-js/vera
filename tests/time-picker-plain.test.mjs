/**
 * **The page's own box around a time input, in jsdom, both builds**: the options and the words under `data-vera-` names, a list of the author's own, what is given back with the mark, one that left
 * the page with its list open, a shadow root and the development lines. What is offered, the keys and a choice are the tag's rows (`time-picker.test.mjs`), over the same `serve.ts`; real keys
 * and the list's place are `tests/browser/time-picker-plain.test.js`'s. jsdom has no popovers: `popovers.mjs` stands in.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { popovers } from './popovers.mjs';

const { adopt } = await load('vera-components/time-picker/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const BOX = (more = '', input = '', after = '') => `<div data-vera-time-picker data-vera-hour-cycle="h23" ${more}><label>Start <input type="time" ${input}></label>${after}</div>`;
/** `heard` counts what the document hears, by type. */
const page = async (markup, { stand = true } = {}) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  globalThis.MutationObserver = window.MutationObserver;
  if (stand) popovers(window);
  const { document } = window;
  const heard = new Map();
  for (const [name, by] of [['addEventListener', 1], ['removeEventListener', -1]]) {
    const real = document[name];
    document[name] = function (type, ...rest) {
      heard.set(type, (heard.get(type) ?? 0) + by);
      return real.call(this, type, ...rest);
    };
  }
  adopt(document);
  await task();
  const host = document.querySelector('[data-vera-time-picker]');
  return { window, document, heard, host };
};
const part = (host, name) => host.querySelector(`[data-vera-part="${name}"]`);
const rows = (host) => [...part(host, 'popup').children].map((row) => row.textContent);
const press = async (node) => {
  const { MouseEvent } = node.ownerDocument.defaultView;
  node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
  await task();
};

test('the box serves its input: its options and words by data-vera- names, and a choice is a user\'s edit', async () => {
  const { host } = await page(BOX('data-vera-interval="60" data-vera-now-label="" data-vera-clear-label="Clear" data-vera-trigger-label="Pick" interval="5"', 'min="08:00" max="10:00" value="08:00"'));
  const heard = [];
  for (const type of ['input', 'change']) host.addEventListener(type, () => heard.push(type));
  assert.equal(part(host, 'trigger').getAttribute('aria-label'), 'Pick, Start');
  assert.equal(part(host, 'popup').getAttribute('data-vera-time-picker-part'), 'popup');
  assert.deepEqual([...host.attributes].map(({ name }) => name).filter((name) => !name.startsWith('data-vera-')), ['interval'], 'nothing is written on the box');
  await press(part(host, 'trigger'));
  assert.equal(part(host, 'popup').matches(':popover-open'), true);
  assert.equal(rows(host).length, 4, "the clear row and three hours: the tag's own names say nothing here");
  assert.equal(rows(host)[0], 'Clear');
  await press(part(host, 'popup').children[2]);
  assert.equal(host.querySelector('input').value, '09:00');
  assert.deepEqual(heard, ['input', 'change']);
  assert.equal(part(host, 'popup').matches(':popover-open'), false);
  host.setAttribute('data-vera-interval', '30');
  await press(part(host, 'trigger'));
  assert.equal(rows(host).length, 6, 'a change is followed');
});

test('slots of the author\'s own, in the page and not in the box: an edit while it is open is seen', async () => {
  const { host, document } = await page(`${BOX('', 'list="slots"')}<datalist id="slots"><option value="09:15"></option></datalist>`);
  assert.equal(host.querySelector('input').hasAttribute('list'), false, 'one list, not two');
  await press(part(host, 'trigger'));
  assert.equal(rows(host).length, 1);
  await press(part(host, 'trigger'));
  document.getElementById('slots').insertAdjacentHTML('beforeend', '<option value="10:40"></option>');
  await press(part(host, 'trigger'));
  assert.equal(rows(host).length, 2);
});

test('with its mark taken off the box is as it was, and marked again it is served', async () => {
  const markup = BOX('', 'list="none"');
  const { host } = await page(markup);
  assert.ok(part(host, 'trigger'), 'CONTROL');
  host.removeAttribute('data-vera-time-picker');
  await task();
  assert.equal(host.outerHTML, markup.replace(' data-vera-time-picker', '').replace('"h23" >', '"h23">').replace('" >', '">').replaceAll('time" list', 'time" list'));
  host.setAttribute('data-vera-time-picker', '');
  adopt(host.ownerDocument);
  await task();
  assert.ok(part(host, 'trigger'));
});

test('one taken out with its list open, by a node around it: the page lets go of it at the next key and press, and put back it works', async () => {
  const { host, document, window, heard } = await page(`<section>${BOX()}</section>`);
  await press(part(host, 'trigger'));
  assert.equal(heard.get('pointerdown') ?? 0, 2, 'CONTROL: the entry hears it once, and an open list too');
  const section = document.querySelector('section');
  part(host, 'popup').hidePopover();
  await task();
  assert.equal(heard.get('pointerdown') ?? 0, 1, 'closed, no more');
  section.remove();
  document.body.dispatchEvent(new window.Event('pointerdown', { bubbles: true }));
  document.body.append(section);
  await press(part(host, 'trigger'));
  await press(part(host, 'popup').children[1]);
  assert.equal(host.querySelector('input').value, '00:30');
});

test('a reset is followed, and a disabled input disables the button', async () => {
  const { host, document } = await page(`<form>${BOX('', 'value="09:00"')}</form>`);
  const input = host.querySelector('input');
  await press(part(host, 'trigger'));
  await press(part(host, 'popup').children[1]);
  document.querySelector('form').reset();
  await press(part(host, 'trigger'));
  assert.equal(part(host, 'popup').querySelector('[aria-selected="true"]').textContent, rows(host)[18], '09:00 again');
  input.disabled = true;
  await task();
  assert.deepEqual([part(host, 'trigger').disabled, part(host, 'popup').matches(':popover-open')], [true, false]);
});

test('a shadow root is served once it is adopted; an engine with no popovers keeps the input as it is', async () => {
  const { document } = await page('<p></p>');
  const root = document.querySelector('p').attachShadow({ mode: 'open' });
  root.innerHTML = BOX();
  await task();
  assert.equal(part(root, 'trigger'), null, 'CONTROL');
  adopt(root);
  assert.ok(part(root, 'trigger'));
  const plain = await page(BOX(), { stand: false });
  assert.equal(typeof plain.host.showPopover, 'undefined', 'CONTROL');
  assert.equal(part(plain.host, 'trigger'), null);
});

test('development says what is missing, and production nothing', async () => {
  codes();
  await page('<div data-vera-time-picker></div>');
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['time-picker-no-input']);
  await page('<div data-vera-time-picker><input type="time"></div>');
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['time-picker-no-name']);
});
