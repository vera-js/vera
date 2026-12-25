/**
 * **The page's own box around a date input, or a range's two, in jsdom, both builds**: its words under `data-vera-` names, a choice, the author's own popover come late, what is given back with
 * the mark, one taken out with its calendar open and put back, a shadow root and the development lines. The keys, a preset, a time and a reset are the tag's rows (`date-picker.test.mjs`), over
 * the same `serve.ts`; real keys and the calendar's place are `tests/browser/date-picker-plain.test.js`'s. jsdom has no popovers: `popovers.mjs` stands in.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { popovers } from './popovers.mjs';

const { window } = new JSDOM('<!doctype html><html lang="en-US"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = window[key];
popovers(window);
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);

const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
const { adopt } = await load('vera-components/date-picker/plain');
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 3));
  }
  flush();
};
const BOX = (more = '', inner = '<label>Day <input type="date" value="2026-12-16"></label>') => `<div data-vera-date-picker ${more}>${inner}</div>`;
const mount = async (markup) => {
  document.body.innerHTML = markup;
  adopt(document);
  await settle();
  return document.querySelector('[data-vera-date-picker]');
};
const part = (host, name) => host.querySelector(`[data-vera-part="${name}"]`);
const isOpen = (host) => part(host, 'popup').matches(':popover-open');
const press = async (node) => {
  node.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
  await settle();
};
const cell = (host, date) => host.querySelector(`td[data-date="${date}"]`);

test("the box serves its input: its words by data-vera- names, a chosen day is a user's edit, and nothing is written on the box", async () => {
  const host = await mount(BOX('data-vera-trigger-label="Pick" data-vera-clear-label="Clear" clear-label="no"'));
  const heard = [];
  for (const type of ['input', 'change']) host.addEventListener(type, () => heard.push(type));
  assert.equal(part(host, 'trigger').getAttribute('aria-label'), 'Pick, Day');
  assert.equal(part(host, 'popup').getAttribute('data-vera-date-picker-part'), 'popup');
  assert.deepEqual([...host.attributes].map(({ name }) => name), ['data-vera-date-picker', 'data-vera-trigger-label', 'data-vera-clear-label', 'clear-label']);
  await press(part(host, 'trigger'));
  assert.equal(isOpen(host), true);
  assert.equal(part(host, 'clear').textContent, 'Clear');
  await press(cell(host, '2026-12-18'));
  assert.deepEqual([host.querySelector('input').value, isOpen(host), heard], ['2026-12-18', false, ['input', 'change']]);
});

test('two inputs are a range, and a popover of the page\'s own that comes later is used', async () => {
  const host = await mount(BOX('', '<label>From <input type="date"></label><label>To <input type="date"></label>'));
  host.insertAdjacentHTML('beforeend', '<div data-vera-part="popup" popover id="mine"><button type="button" data-vera-part="preset" value="2026-12-20/2026-12-24">Days</button></div>');
  await settle();
  assert.deepEqual([...host.querySelectorAll('[data-vera-part="popup"]')].map(({ id }) => id), ['mine']);
  await press(part(host, 'trigger'));
  await press(part(host, 'preset'));
  assert.deepEqual([...host.querySelectorAll('input')].map(({ value }) => value), ['2026-12-20', '2026-12-24']);
});

test('with its mark taken off the box is as it was, and marked again it is served', async () => {
  const host = await mount(BOX());
  const inner = '<label>Day <input type="date" value="2026-12-16"></label>';
  assert.notEqual(host.innerHTML, inner, 'CONTROL');
  host.removeAttribute('data-vera-date-picker');
  await settle();
  assert.equal(host.innerHTML, inner);
  host.setAttribute('data-vera-date-picker', '');
  adopt(document);
  assert.ok(part(host, 'trigger'));
});

test('one taken out with its calendar open closes with no word: put back, a key in the input opens it again', async () => {
  const host = await mount(`<section>${BOX()}</section>`);
  await press(part(host, 'trigger'));
  assert.equal(isOpen(host), true, 'CONTROL');
  const section = host.parentNode;
  section.remove();
  /** As an engine does: out of the page it is closed, with no event. */
  const { matches } = window.Element.prototype;
  const shut = new Set([part(host, 'popup')]);
  const { showPopover } = window.HTMLElement.prototype;
  window.Element.prototype.matches = function (selector) {
    return selector === ':popover-open' && shut.has(this) ? false : matches.call(this, selector);
  };
  let asked = 0;
  window.HTMLElement.prototype.showPopover = function () {
    asked++;
    shut.delete(this);
    return showPopover.call(this);
  };
  try {
    document.body.append(section);
    await settle();
    const field = host.querySelector('input');
    field.focus();
    field.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'F4', bubbles: true, cancelable: true, composed: true }));
    assert.equal(asked, 1);
  } finally {
    window.Element.prototype.matches = matches;
    window.HTMLElement.prototype.showPopover = showPopover;
  }
});

test('a shadow root is served once it is adopted', async () => {
  await mount('<p></p>');
  const root = document.querySelector('p').attachShadow({ mode: 'open' });
  root.innerHTML = BOX();
  await settle();
  assert.equal(part(root, 'trigger'), null, 'CONTROL');
  adopt(root);
  assert.ok(part(root, 'trigger'));
});

test('development says what is missing, and production nothing', async () => {
  codes();
  await mount('<div data-vera-date-picker></div>');
  assert.deepEqual(codes(), isProduction ? [] : ['date-picker-no-input']);
  await mount('<div data-vera-date-picker><input type="date"></div>');
  assert.deepEqual(codes(), isProduction ? [] : ['date-picker-no-name']);
});
