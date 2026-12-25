/**
 * **The page's own box around a text field, in jsdom, both builds**: the options and the words under `data-vera-` names, a mark taken off, one that left the page with its list open, a shadow
 * root and the development lines. What opens the list, the keys and a choice are the tag's rows (`mention-input.test.mjs`), over the same `serve.ts`; real keys and the list's place are
 * `tests/browser/mention-input-plain.test.js`'s. jsdom has no popovers and no editing, so both are stand-ins here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/mention-input/plain');
const said = [];
console.warn = (...args) => String(args[0]).includes('anchor-clipped') || said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const PEOPLE = '<option value="ann">Ann Lee</option><option value="bo">Bo Díez</option>';
const BOX = (more = '', lists = `<datalist>${PEOPLE}</datalist>`, label = 'Comment ') => `<div data-vera-mention-input ${more}><label>${label}<textarea></textarea></label>${lists}</div>`;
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
  window.Range.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 });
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
  return { window, document, heard, closeAll: () => open.clear(), host: document.querySelector('[data-vera-mention-input]') };
};
const type = async (host, text) => {
  const field = host.querySelector('textarea');
  const { InputEvent } = host.ownerDocument.defaultView;
  field.focus();
  field.value = text;
  field.setSelectionRange(text.length, text.length);
  field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  await task();
};
const press = async (host, key) => {
  const { KeyboardEvent } = host.ownerDocument.defaultView;
  host.querySelector('textarea').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true }));
  await task();
};
const list = (host) => host.querySelector('[data-vera-part="list"]');
/** The rows shown, the active one starred; null while closed. */
const rows = (host) => (list(host)?.matches(':popover-open') ? [...list(host).querySelectorAll('[role="option"]')].map((row) => `${row.getAttribute('aria-selected') === 'true' ? '*' : ''}${row.textContent}`) : null);

test('the box serves its field: the list after @, a choice by Enter, and the events from the box', async () => {
  const { host } = page(BOX());
  const heard = [];
  for (const name of ['mentionquery', 'beforementionselect', 'mentionselect']) host.addEventListener(name, ({ target, detail }) => heard.push([name, target === host, detail.value ?? detail.query]));
  await type(host, 'Hi @a');
  assert.deepEqual(rows(host), ['*ann Ann Lee']);
  await press(host, 'Enter');
  assert.deepEqual([host.querySelector('textarea').value, rows(host)], ['Hi @ann ', null]);
  assert.deepEqual(heard, [['mentionquery', true, 'a'], ['beforementionselect', true, 'ann'], ['mentionselect', true, 'ann']]);
  assert.deepEqual([...host.querySelectorAll('mark')].map((node) => node.textContent), ['@ann']);
});

test('the options and the words are read under data-vera- names, on the datalist too (CONTROL: the tag\'s own names are not)', async () => {
  const lists = `<datalist data-vera-trigger="@">${PEOPLE}</datalist><datalist data-vera-trigger="#" aria-busy="true"><option>bug</option></datalist>`;
  const { host } = page(BOX('data-vera-trigger="@ #" trigger="!" filter="none" data-vera-loading-label="Cargando" loading-label="No"', lists));
  await type(host, '!b');
  assert.equal(rows(host), null, 'CONTROL: the tag\'s own trigger');
  await type(host, '@b');
  assert.deepEqual(rows(host), ['*bo Bo Díez'], 'CONTROL: filtered');
  await type(host, '#b');
  assert.deepEqual([rows(host), host.querySelector('[data-vera-part="more"]').textContent], [['bug'], 'Cargando']);
  host.setAttribute('data-vera-filter', 'none');
  await type(host, '@b');
  assert.deepEqual(rows(host), ['ann Ann Lee', 'bo Bo Díez'].map((row, i) => (i === 0 ? `*${row}` : row)), 'written later too');
  const other = page(BOX('', `<datalist data-trigger="@">${PEOPLE}</datalist>`)).host;
  await type(other, '@b');
  assert.deepEqual(rows(other), ['*bo Bo Díez'], 'a data-trigger of the page\'s is no name of ours: the datalist is for every trigger');
});

test('its mark taken off, the markup is as it was; put back, it is served as the focus comes', async () => {
  const { document, host } = page(BOX());
  const before = document.createElement('div');
  before.innerHTML = BOX();
  await type(host, '@a');
  assert.notEqual(rows(host), null, 'CONTROL');
  host.removeAttribute('data-vera-mention-input');
  await task();
  before.firstChild.removeAttribute('data-vera-mention-input');
  assert.equal(host.isEqualNode(before.firstChild), true, host.outerHTML);
  host.querySelector('textarea').blur();
  host.setAttribute('data-vera-mention-input', '');
  await type(host, '@b');
  assert.deepEqual(rows(host), ['*bo Bo Díez']);
});

test('one taken out of the page with its list open is let go at the next press, and works when it comes back', async () => {
  const { window, document, heard, host } = page(BOX());
  /** At rest: what serving the page itself hears stays. */
  const rest = new Map(heard);
  const more = () => ['selectionchange', 'pointerdown', 'pointermove', 'keydown'].map((name) => (heard.get(name) ?? 0) - (rest.get(name) ?? 0));
  await type(host, '@a');
  assert.ok(more()[0] === 1 && more()[1] === 1, `CONTROL: heard while open, ${more()}`);
  host.remove();
  document.body.dispatchEvent(new window.Event('pointerdown', { bubbles: true, composed: true }));
  assert.deepEqual(more(), [0, 0, 0, 0]);
  document.body.append(host);
  await type(host, '@b');
  assert.deepEqual(rows(host), ['*bo Bo Díez']);
});

test('moved in the page with its list open, it opens again at the next letter', async () => {
  const { document, heard, host, closeAll } = page(`${BOX()}<main></main>`);
  await type(host, '@a');
  document.querySelector('main').append(host);
  /** The platform closes a popover that leaves the page, for a moment too. */
  closeAll();
  await type(host, '@an');
  assert.deepEqual([rows(host), heard.get('resize')], [['*ann Ann Lee'], 1], 'the one before is not followed any more');
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not); an engine with no popovers keeps the field as it is', () => {
  const { document } = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = BOX();
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => root.querySelector('textarea').hasAttribute('aria-controls')), [false, true]);
  const { host } = page(BOX(), { popovers: false });
  assert.equal(host.outerHTML, BOX().replace('input >', 'input="">'));
});

test('development says what is missing, with names of the box\'s own, and nothing of the tag\'s going; production says nothing', async () => {
  codes();
  page(BOX());
  page('<div data-vera-mention-input></div>');
  page(BOX('', '', ''));
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['mention-input-no-field', 'mention-input-no-name']);
  page(`<div lang="fr">${BOX()}</div>`);
  await task();
  assert.equal(said.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(said[0], /Give it data-vera-count-label, data-vera-more-label, data-vera-empty-label, data-vera-loading-label in/);
});
