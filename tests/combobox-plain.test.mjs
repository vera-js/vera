/**
 * **The page's own box around an `<input list>`, in jsdom, both builds**: the options and the words under `data-vera-` names, rows of the author's own, a mark taken off, one that left the page with
 * its list open or while it waited for its datalist, a shadow root and the development lines. What opens the list, the keys and a choice are the tag's rows (`combobox.test.mjs`), over the same
 * `serve.ts`. jsdom has no popovers, so they are a stand-in here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/combobox/plain');
const said = [];
console.warn = (...args) => String(args[0]).includes('anchor-clipped') || said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const CITIES = '<option>Oslo</option><option>Paris</option><option>Porto</option>';
const BOX = (more = '', lists = `<datalist id="c">${CITIES}</datalist>`, input = 'list="c"') => `<div data-vera-combobox ${more}><label>City <input ${input}></label>${lists}</div>`;
/** `heard` counts what the document and the window hear, by type. */
const page = (markup, { popovers = true } = {}) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  globalThis.MutationObserver = window.MutationObserver;
  const open = new Set(), { matches } = window.Element.prototype;
  window.Element.prototype.matches = function (selector) {
    return selector === ':popover-open' ? this.isConnected && open.has(this) : matches.call(this, selector);
  };
  if (popovers) {
    window.HTMLElement.prototype.showPopover = function () {
      open.add(this);
    };
    window.HTMLElement.prototype.hidePopover = function () {
      open.delete(this);
    };
  }
  const { document } = window;
  const heard = new Map();
  for (const target of [document, window])
  for (const [name, by] of [['addEventListener', 1], ['removeEventListener', -1]]) {
    const real = target[name];
    target[name] = function (type, ...rest) {
      heard.set(type, (heard.get(type) ?? 0) + by);
      return real.call(this, type, ...rest);
    };
  }
  adopt(document);
  return { window, document, heard, closeAll: () => open.clear(), host: document.querySelector('[data-vera-combobox]') };
};
const type = async (host, text, inputType = 'insertText') => {
  const field = host.querySelector('input');
  const { InputEvent } = host.ownerDocument.defaultView;
  field.focus();
  field.value = text;
  field.setSelectionRange(text.length, text.length);
  field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }));
  await task();
};
const press = (host, key) => {
  const { KeyboardEvent } = host.ownerDocument.defaultView;
  host.querySelector('input').focus();
  host.querySelector('input').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true }));
};
const change = (host) => host.querySelector('input').dispatchEvent(new (host.ownerDocument.defaultView.Event)('change', { bubbles: true }));
const list = (host) => host.querySelector('[data-vera-part="list"]');
/** The rows shown, the active one starred; null while closed. */
const rows = (host) => (list(host)?.matches(':popover-open') ? [...list(host).querySelectorAll('[role="option"]:not([hidden])')].map((row) => `${row.getAttribute('aria-selected') === 'true' ? '*' : ''}${row.textContent}`) : null);

test('the box serves its input: the list as one types, a choice by the keys, and the events from the box', async () => {
  const { host } = page(BOX());
  const heard = [];
  for (const name of ['beforecomboboxselect', 'comboboxselect']) host.addEventListener(name, ({ target, detail }) => heard.push([name, target === host, detail.value, detail.reason]));
  await type(host, 'p');
  assert.deepEqual(rows(host), ['Paris', 'Porto']);
  press(host, 'ArrowDown');
  press(host, 'Enter');
  assert.deepEqual([host.querySelector('input').value, rows(host)], ['Paris', null]);
  assert.deepEqual(heard, [['beforecomboboxselect', true, 'Paris', 'keyboard'], ['comboboxselect', true, 'Paris', 'keyboard']]);
});

test('the options and the words are read under data-vera- names (CONTROL: the tag\'s own names are not), and "false" is off', async () => {
  const refused = (host) => host.querySelector('input').validationMessage;
  const { host } = page(BOX('data-vera-strict strict-message="No" data-vera-strict-message="Una de estas" filter="none" data-vera-start-at="Porto" data-vera-complete-inline'));
  press(host, 'ArrowDown');
  assert.deepEqual(rows(host), ['Oslo', 'Paris', '*Porto'], 'the list starts at its row');
  assert.equal(host.querySelector('input').getAttribute('aria-autocomplete'), 'both');
  await type(host, 'os');
  assert.deepEqual([rows(host), host.querySelector('input').value], [['Oslo'], 'oslo'], 'filtered, and completed');
  await type(host, 'x', 'insertFromPaste');
  change(host);
  assert.equal(refused(host), 'Una de estas');
  const off = page(BOX('strict complete-inline data-vera-strict="false" data-vera-complete-inline="false"')).host;
  await type(off, 'os');
  change(off);
  assert.deepEqual([off.querySelector('input').value, refused(off), off.querySelector('input').getAttribute('aria-autocomplete')], ['os', '', 'list']);
  off.setAttribute('data-vera-strict', '');
  await task();
  assert.notEqual(refused(off), '', 'written later too');
  off.setAttribute('data-vera-filter', 'none');
  await type(off, 'z');
  assert.deepEqual(rows(off), ['Oslo', 'Paris', 'Porto']);
});

test('rows of the author\'s own have their value in data-vera-value (CONTROL: data-value is no name of ours)', async () => {
  const { host } = page(BOX('', '<ul data-vera-part="list"><li data-vera-value="apple"><b>Apple</b>, red</li><li data-value="no">Pear</li></ul>', ''));
  for (const value of ['apple', 'Pear']) {
    await type(host, value.slice(0, 3));
    press(host, 'ArrowDown');
    press(host, 'Enter');
    assert.equal(host.querySelector('input').value, value);
  }
});

test('its mark taken off, the markup is as it was; put back, it is served as the focus comes', async () => {
  const { document, host } = page(BOX());
  const before = document.createElement('div');
  before.innerHTML = BOX();
  await type(host, 'p');
  assert.notEqual(rows(host), null, 'CONTROL');
  for (const node of [host, before.firstChild]) node.removeAttribute('data-vera-combobox');
  await task();
  assert.equal(host.isEqualNode(before.firstChild), true, host.outerHTML);
  host.querySelector('input').blur();
  host.setAttribute('data-vera-combobox', '');
  await type(host, 'o');
  assert.deepEqual(rows(host), ['Oslo', 'Porto']);
});

test('one taken out of the page with its list open is let go at the next press, and works when it comes back', async () => {
  const { window, document, heard, host } = page(BOX());
  /** At rest: what serving hears stays, but for the box's own two, which go with it. */
  const at = () => ['reset', 'click', 'pointerdown', 'pointermove', 'keydown'].map((name) => heard.get(name) ?? 0);
  assert.deepEqual(at().slice(0, 2), [1, 1], 'CONTROL: heard while it is served');
  await type(host, 'p');
  assert.equal(at()[2], 2, 'CONTROL: heard while it is open');
  host.remove();
  document.body.dispatchEvent(new window.Event('pointerdown', { bubbles: true, composed: true }));
  assert.deepEqual(at(), [0, 0, 1, 0, 0]);
  document.body.append(host);
  await type(host, 'o');
  assert.deepEqual(rows(host), ['Oslo', 'Porto']);
});

test('one that waits for its datalist is let go as it leaves, and serves the one that came as it is back', async () => {
  const { document, heard, host } = page(BOX('', ''));
  press(host, 'ArrowDown');
  await task();
  assert.equal(rows(host), null, 'CONTROL: nothing to suggest yet');
  host.remove();
  await task();
  assert.equal(heard.get('reset'), 0);
  document.body.insertAdjacentHTML('beforeend', `<datalist id="c">${CITIES}</datalist>`);
  document.body.append(host);
  await type(host, 'o');
  assert.deepEqual(rows(host), ['Oslo', 'Porto']);
});

test('moved in the page with its list open, the input says it is closed once it has the focus, and it opens again', async () => {
  const { document, heard, host, closeAll } = page(`${BOX()}<main></main>`);
  const input = host.querySelector('input');
  await type(host, 'p');
  assert.equal(input.getAttribute('aria-expanded'), 'true', 'CONTROL');
  document.querySelector('main').append(host);
  /** The platform closes a popover that leaves the page, for a moment too. */
  closeAll();
  input.focus();
  assert.equal(input.getAttribute('aria-expanded'), 'false');
  press(host, 'ArrowDown');
  assert.deepEqual([rows(host), heard.get('resize')], [['*Paris', 'Porto'], 1], 'the one before is not followed any more');
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not); an engine with no popovers keeps its own datalist', () => {
  const { document } = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = BOX();
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => root.querySelector('input').getAttribute('role')), [null, 'combobox']);
  const { host } = page(BOX(), { popovers: false });
  assert.deepEqual([host.querySelector('input').getAttribute('list'), host.querySelector('input').hasAttribute('role')], ['c', false]);
});

test('development says what is missing, with names of the box\'s own, and nothing of the tag\'s going; production says nothing', async () => {
  codes();
  page(BOX());
  page('<div data-vera-combobox></div>');
  page(BOX('', '', 'list="none"'));
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['combobox-no-input', 'combobox-no-suggestions']);
  page(`<div lang="fr">${BOX('data-vera-strict')}</div>`);
  await task();
  assert.equal(said.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(said[0], /Give it data-vera-count-label, data-vera-more-label, data-vera-empty-label, data-vera-loading-label, data-vera-strict-message in/);
});
