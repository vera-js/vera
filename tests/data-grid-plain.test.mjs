/**
 * **The page's own table with the mark, as a grid in jsdom, both builds**: the table is its own host, so its editor stands right after it, and with the mark on an element around it a search beside
 * the table is found; a mark taken off, a table that left the page, a table served once, a shadow root and the development lines. The keys and the filter are the tag's rows
 * (`data-grid.test.mjs`, `data-grid-filter.test.mjs`), over the same `serve.ts`; the browser's own Tab and the look are `tests/browser/data-grid-plain.test.js`'s.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const plain = await load('vera-components/data-grid/plain');
const filter = await load('vera-components/data-grid/plain-filter');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const TABLE = (more = 'data-vera-data-grid', head = '') =>
  `<table ${more} aria-label="T"><thead><tr><th data-vera-key="name">Name${head}</th><th data-vera-key="total" data-vera-editable="number">Total</th></tr></thead><tbody>${[['1', 'Ada', 10], ['2', 'Bo', 20], ['3', 'Cy', 30]].map(([key, name, total]) => `<tr data-vera-key="${key}"><th scope="row">${name}</th><td data-vera-value="${total}">$${total}</td></tr>`).join('')}</tbody></table>`;
const page = (markup, adopt = plain.adopt) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  /** jsdom has none: the size of a table that leaves the page is told by hand. */
  window.sized = [];
  window.ResizeObserver = class {
    constructor(told) {
      window.sized.push(told);
    }
    observe() {}
    disconnect() {}
  };
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const key = (document, name) => document.activeElement.dispatchEvent(new document.defaultView.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true }));
const press = (cell) => cell.dispatchEvent(new cell.ownerDocument.defaultView.MouseEvent('click', { bubbles: true, cancelable: true }));
const editor = (document) => document.querySelector('[data-vera-part="editor"]');
const heardOf = (node) => {
  const heard = [];
  for (const type of ['celledit', 'celleditcancel']) node.addEventListener(type, ({ target, detail }) => heard.push([type, target === node, detail.key, detail.value, detail.reason]));
  return heard;
};
const type = (field, value) => {
  field.value = value;
  field.dispatchEvent(new field.ownerDocument.defaultView.Event('input', { bubbles: true }));
};
const showing = (document) => [...document.querySelectorAll('tbody tr:not([hidden])')].map((row) => row.getAttribute('data-vera-key'));

test('one tab stop, the arrows, and an edit in a field right after the table, kept by Enter one row down; the event is the table\'s', () => {
  const document = page(TABLE() + '<button>after</button>');
  const table = document.querySelector('table');
  const heard = heardOf(table);
  assert.deepEqual([table.getAttribute('role'), document.querySelectorAll('[tabindex="0"]').length], ['grid', 1]);
  press(table.rows[1].cells[0]);
  key(document, 'ArrowRight');
  key(document, '7');
  assert.equal(table.nextElementSibling, editor(document));
  assert.equal(editor(document).nextElementSibling.localName, 'button');
  assert.equal(document.activeElement.value, '7');
  key(document, 'Enter');
  assert.deepEqual(heard, [['celledit', true, '1', '7', undefined]]);
  assert.deepEqual([editor(document), document.activeElement === table.rows[2].cells[1]], [null, true]);
});

test('in the table\'s own scroller the field is after the scroller, which would cut it off', () => {
  const document = page(`<div data-vera-table-scroll>${TABLE()}</div>`);
  press(document.querySelector('td'));
  key(document, 'F2');
  assert.equal(editor(document).previousElementSibling, document.querySelector('[data-vera-table-scroll]'));
});

test('its mark taken off, it is as the page wrote it; put back, it is served as the focus comes', async () => {
  const document = page(TABLE());
  const table = document.querySelector('table');
  const written = page(TABLE('data-none')).querySelector('table').outerHTML.replace(' data-none=""', '');
  table.removeAttribute('data-vera-data-grid');
  await task();
  assert.equal(table.outerHTML, written);
  table.setAttribute('data-vera-data-grid', '');
  table.rows[1].cells[0].dispatchEvent(new document.defaultView.FocusEvent('focusin', { bubbles: true }));
  assert.equal(table.getAttribute('role'), 'grid');
});

test('a table that leaves the page with a cell open takes its field along, and the page is told what was typed', () => {
  const document = page(TABLE());
  const table = document.querySelector('table');
  const heard = heardOf(table);
  press(document.querySelector('td'));
  key(document, 'F2');
  type(document.activeElement, '77');
  table.remove();
  assert.notEqual(editor(document), null, 'CONTROL: nothing said so');
  for (const told of document.defaultView.sized) told();
  assert.equal(editor(document), null);
  assert.deepEqual(heard, [['celleditcancel', true, '1', '77', 'disconnected']]);
});

test('/plain-filter: a search in a header of the table, and with the mark on an element around it a search and a note beside it (CONTROL: /plain filters nothing)', async () => {
  const SEARCH = '<input type="search" data-vera-part="search" aria-label="Search">';
  const inTable = page(TABLE(undefined, SEARCH), filter.adopt);
  type(inTable.querySelector('input'), 'bo');
  assert.deepEqual(showing(inTable), ['2']);
  const around = (adopt) => page(`<section data-vera-data-grid data-vera-count-label="{count}!">${SEARCH}${TABLE('')}<p data-vera-part="empty" hidden>None</p></section>`, adopt);
  const beside = around(filter.adopt);
  const counts = [];
  beside.querySelector('section').addEventListener('gridfilter', ({ detail }) => counts.push(detail.count));
  type(beside.querySelector('input'), 'cy');
  assert.deepEqual([showing(beside), beside.querySelector('p').hidden, counts], [['3'], true, [1]]);
  type(beside.querySelector('input'), 'x');
  assert.deepEqual([showing(beside), beside.querySelector('p').hidden], [[], false]);
  codes();
  const none = around(plain.adopt);
  type(none.querySelector('input'), 'cy');
  await task();
  assert.deepEqual(showing(none), ['1', '2', '3']);
  assert.deepEqual(codes(), isProduction ? [] : ['data-grid-no-filter']);
});

test('the mark on the table and on what is around it: served once', () => {
  const document = page(`<section data-vera-data-grid>${TABLE()}</section>`);
  press(document.querySelector('td'));
  key(document, 'ArrowDown');
  assert.equal(document.activeElement, document.querySelectorAll('td')[1], 'one row down, not two');
});

test('/plain-filter first, /plain stands down without a word; after it, it changes nothing and development says so', () => {
  codes();
  const first = page('', filter.adopt);
  plain.adopt(first);
  filter.adopt(first);
  assert.deepEqual(codes(), []);
  filter.adopt(page(''));
  assert.deepEqual(codes(), isProduction ? [] : ['data-grid-filter-too-late']);
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = TABLE();
  plain.adopt(adopted);
  plain.adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => root.firstChild.getAttribute('role')), [null, 'grid']);
});

test('development says a mark with no table, and one with spans, which stays a plain table; production says nothing', async () => {
  codes();
  page('<div data-vera-data-grid></div>');
  const spans = page(TABLE().replace('<td ', '<td rowspan="2" '));
  await task();
  assert.equal(spans.querySelector('table').hasAttribute('role'), false);
  assert.deepEqual(codes(), isProduction ? [] : ['data-grid-no-table', 'data-grid-spans']);
});
