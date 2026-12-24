/**
 * **<vera-data-grid>, through its real bundle in jsdom**: the keys, the one tab stop, the editor and rows rendered away. jsdom has no layout, so
 * where the editor lies, a page's height and the browser's own Tab are the browser suite's. Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
const said = [];
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(data-grid-tag-goes)') ? goes : said).push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/data-grid');

const settle = async () => {
  for (let i = 0; i < 4; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
const row = (key, name, total) => `<tr data-key="${key}"><th scope="row">${name}</th><td data-value="${total}">$${total}</td><td><input type="checkbox" aria-label="${name}"></td><td>n${key}</td></tr>`;
const ROWS = row(1, 'Ada', 10) + row(2, 'Bo', 20) + row(3, 'Cy', 30);
const HEAD = '<tr><th data-key="name">Name</th><th data-key="total" data-editable="number">Total</th><th>Pick</th><th data-key="note" data-editable>Note</th></tr>';
let el;
let log;
const mount = async (head = HEAD, rows = ROWS) => {
  doc.body.innerHTML = `<button id="out">out</button><vera-data-grid><table aria-label="T"><thead>${head}</thead><tbody>${rows}</tbody></table></vera-data-grid>`;
  el = doc.querySelector('vera-data-grid');
  log = [];
  for (const type of ['beforecelledit', 'celledit', 'celleditcancel'])
    el.addEventListener(type, ({ detail }) => type !== 'beforecelledit' && log.push([type, detail.key, detail.column, detail.before, detail.value, ...(detail.reason ? [detail.reason] : [])]));
  said.length = 0;
  await settle();
};
const table = () => el.querySelector('table');
const cell = (r, c) => table().rows[r].cells[c];
/** To a cell as a person goes: one that was not reached yet has no tabindex, and focus() does nothing there. */
const to = (r, c) => cell(r, c).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const active = () => doc.activeElement;
const key = (name, init = {}) => !active().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true, ...init }));
const field = () => el.querySelector('[data-vera-part="editor"] > :is(input,select,textarea)');
const type = (value) => {
  field().value = value;
  field().dispatchEvent(new Event('input', { bubbles: true }));
};
const stops = () => [...table().querySelectorAll('[tabindex="0"]')];

test('one tab stop: the first body cell, and no control of a row is one; everything is given back when the element goes', async () => {
  await mount();
  assert.deepEqual(stops(), [cell(1, 0)]);
  const boxes = [...el.querySelectorAll('input[type=checkbox]')];
  assert.deepEqual(boxes.map((box) => box.getAttribute('tabindex')), ['-1', '-1', '-1']);
  assert.deepEqual([table().getAttribute('role'), table().getAttribute('aria-readonly'), cell(1, 1).getAttribute('aria-readonly'), cell(1, 0).getAttribute('aria-readonly')], ['grid', 'true', 'false', null]);
  const kept = table();
  el.remove();
  await settle();
  assert.deepEqual([kept.getAttribute('role'), kept.querySelectorAll('[tabindex],[aria-readonly]').length], [null, 0]);
});

test('arrows, Home and End go through the cells and nothing wraps; a cell with one control gives it the focus; a hidden row is passed over', async () => {
  await mount();
  table().rows[2].hidden = true;
  to(1, 0);
  assert.equal(key('ArrowLeft'), true);
  assert.equal(active(), cell(1, 0), 'no wrap');
  key('ArrowRight');
  key('ArrowRight');
  assert.equal(active(), cell(1, 2).firstChild, 'the checkbox');
  key('ArrowDown');
  assert.equal(active(), cell(3, 2).firstChild, 'over the hidden row');
  key('ArrowDown');
  assert.equal(active(), cell(3, 2).firstChild, 'the last');
  key('End');
  assert.equal(active(), cell(3, 3));
  key('Home', { ctrlKey: true });
  assert.equal(active(), cell(0, 0));
  key('End', { ctrlKey: true });
  assert.equal(active(), cell(3, 3));
  assert.deepEqual(stops(), [cell(3, 3)]);
  assert.equal(key('Tab'), false, "Tab is the browser's");
});

test('F2 opens an editor outside the table; Enter keeps and goes down, Escape gives back, and the table is not written', async () => {
  await mount();
  to(1, 1);
  key('F2');
  assert.deepEqual([field().type, field().value, table().contains(field()), field().getAttribute('aria-label')], ['number', '10', false, 'Total, Ada']);
  type('11');
  key('Enter');
  assert.deepEqual([log, active() === cell(2, 1), field(), cell(1, 1).textContent], [[['celledit', '1', 'total', '10', '11']], true, null, '$10']);
  key('Enter');
  type('99');
  key('Escape');
  assert.deepEqual([log.length, active() === cell(2, 1), field()], [1, true, null]);
  el.addEventListener('beforecelledit', (event) => event.preventDefault(), { once: true });
  key('Enter');
  assert.equal(field(), null, 'canceled');
});

test('a letter opens the cell with it, Backspace emptied, Delete empties and keeps; the page can refuse each (CONTROL: a letter on a cell not edited moves nothing)', async () => {
  await mount();
  const asked = [];
  el.addEventListener('beforecelledit', ({ detail }) => asked.push(detail.value));
  to(1, 3);
  assert.equal(key('x'), true, 'the letter is taken');
  assert.deepEqual([field().value, field().selectionStart, asked], ['x', 1, ['x']]);
  key('Enter');
  assert.deepEqual(log, [['celledit', '1', 'note', 'n1', 'x']]);
  to(2, 3);
  key('Backspace');
  assert.deepEqual([field().value, asked], ['', ['x', '']]);
  key('Escape');
  key('Delete');
  assert.deepEqual([field(), active() === cell(2, 3), log.at(-1)], [null, true, ['celledit', '2', 'note', 'n2', '']]);
  /** A number column: a letter is typed in as it is, and is not valid there. */
  to(1, 1);
  key('7');
  assert.equal(field().value, '7');
  key('Escape');
  el.addEventListener('beforecelledit', (event) => event.preventDefault(), { once: true });
  key('y');
  assert.equal(field(), null, 'refused');
  key(' ');
  assert.equal(field(), null, 'Space is not a letter here');
  to(1, 0);
  assert.deepEqual([key('z'), field(), active() === cell(1, 0)], [false, null, true], 'CONTROL');
  to(1, 3);
  key('a', { ctrlKey: true });
  assert.equal(field(), null, 'Ctrl+A is no letter');
});

test('Delete on a required field keeps it open with its message; a date column opens with its value on a letter', async () => {
  await mount(HEAD.replace('Note</th>', 'Note<template data-vera-part="editor"><input required></template></th>').replace('data-editable="number"', 'data-editable="date"'), ROWS.replaceAll('data-value="10"', 'data-value="2026-12-03"'));
  to(1, 3);
  key('Delete');
  assert.deepEqual([field()?.value, field()?.getAttribute('aria-invalid')], ['', 'true']);
  key('Escape');
  to(1, 1);
  key('q');
  assert.equal(field().value, '2026-12-03');
});

test('Tab in an open cell keeps it and opens the next editable one over the row\'s end; past the last one Tab is the browser\'s', async () => {
  await mount();
  to(2, 1);
  key('F2');
  type('21');
  key('Tab');
  assert.equal(field().value, 'n2');
  key('Tab');
  assert.equal(field().value, '30', 'the next row');
  key('Tab', { shiftKey: true });
  assert.equal(field().value, 'n2', 'and back');
  key('Tab');
  key('Tab');
  assert.equal(field().value, 'n3');
  assert.equal(key('Tab'), false);
  assert.deepEqual(log, [['celledit', '2', 'total', '20', '21']]);
});

test('an invalid value keeps the cell open, Escape is the way out, and another cell opened gives it back and says so', async () => {
  const head = HEAD.replace('Total</th>', 'Total<template data-vera-part="editor"><input type="number" max="50"></template></th>');
  await mount(head);
  to(1, 1);
  key('F2');
  type('60');
  assert.equal(key('Enter'), true);
  assert.deepEqual([field().getAttribute('aria-invalid'), log, el.querySelector('[data-vera-part="message"]').hidden], ['true', [], false]);
  assert.equal(key('Tab'), true, 'it stays');
  type('50');
  assert.equal(field().getAttribute('aria-invalid'), null);
  type('70');
  cell(2, 1).dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  assert.deepEqual([log, field().value], [[['celleditcancel', '1', 'total', '10', '70', 'left']], '20']);
  key('Escape');
  assert.equal(active(), cell(2, 1));
});

test('a row rendered anew with its key keeps the focus and the open edit; one gone for good gives focus to the row in its place and says what was typed', async () => {
  await mount();
  const anew = (at, html) => {
    const body = table().tBodies[0];
    body.rows[at].remove();
    if (html !== '') {
      const holder = doc.createElement('tbody');
      holder.innerHTML = html;
      body.insertBefore(holder.firstChild, body.rows[at] ?? null);
    }
  };
  to(2, 1);
  anew(1, row(2, 'Bo', 20));
  await settle();
  assert.equal(active(), cell(2, 1), 'the same cell');
  key('F2');
  type('25');
  anew(1, row(2, 'Bo', 20));
  await settle();
  assert.equal(field()?.value, '25', 'the edit goes on');
  anew(1, '');
  await settle();
  assert.deepEqual([log, field(), active() === cell(2, 1), stops().length], [[['celleditcancel', '2', 'total', '20', '25', 'removed']], null, true, 1]);
  doc.getElementById('out').focus();
  await settle();
  anew(1, '');
  await settle();
  assert.deepEqual([active().id, stops().length], ['out', 1], 'focus is not taken back, and there is a stop');
});

test('several controls in a cell: Enter goes in, Tab stays, Escape is the way out', async () => {
  await mount('<tr><th>Do</th></tr>', '<tr><td><button>a</button><button>b</button></td></tr>');
  const [a, b] = cell(1, 0).children;
  to(1, 0);
  key('Enter');
  assert.equal(active(), a);
  assert.equal(key('Tab'), true);
  assert.equal(active(), b);
  key('Tab');
  assert.equal(active(), a);
  key('Escape');
  assert.deepEqual([active(), stops()], [cell(1, 0), [cell(1, 0)]]);
});

test('a press on a cell visited before ends the open edit: kept, or given back where it is not valid', async () => {
  await mount(HEAD.replace('Total</th>', 'Total<template data-vera-part="editor"><input type="number" max="50"></template></th>'));
  for (const [value, wanted] of [['12', ['celledit', '1', 'total', '10', '12']], ['70', ['celleditcancel', '1', 'total', '10', '70', 'left']]]) {
    to(3, 3);
    to(1, 1);
    key('F2');
    type(value);
    /** As a press does on a cell that has its tabindex: the focus, before any click. */
    cell(3, 3).focus();
    await settle();
    assert.deepEqual([log.pop(), field(), active() === cell(3, 3)], [wanted, null, true]);
  }
});

test('rows put in another order keep the focus; a removed stop has the tabindex the author wrote', async () => {
  await mount();
  to(1, 1);
  const body = table().tBodies[0];
  body.append(body.rows[0]);
  await settle();
  assert.deepEqual([active(), stops()], [cell(3, 1), [cell(3, 1)]]);
  cell(3, 2).firstChild.setAttribute('tabindex', '0');
  await mount(HEAD, ROWS.replace('type="checkbox"', 'type="checkbox" tabindex="0"'));
  const box = cell(1, 2).firstChild;
  box.focus();
  assert.deepEqual(stops(), [box], 'CONTROL');
  box.closest('tr').remove();
  await settle();
  assert.equal(box.getAttribute('tabindex'), '0');
  const visited = cell(1, 0);
  to(1, 0);
  visited.parentElement.remove();
  await settle();
  assert.equal(visited.getAttribute('tabindex'), null);
});

test('the field is in no form, and a cell that comes alone says that it can be edited', async () => {
  await mount();
  const form = doc.createElement('form');
  el.replaceWith(form);
  form.append(el);
  await settle();
  to(1, 1);
  key('F2');
  assert.deepEqual([field().form, form.elements.length > 0], [null, true], 'CONTROL: the checkboxes are in it');
  key('Escape');
  const made = doc.createElement('td');
  cell(1, 1).replaceWith(made);
  await settle();
  assert.equal(made.getAttribute('aria-readonly'), 'false');
});

test('a row of one cell across all is gone through and not edited, there at connect or come later; another span that comes takes the grid off', async () => {
  const none = '<tr><td colspan="4">No orders</td></tr>';
  await mount(HEAD, none);
  assert.deepEqual([table().getAttribute('role'), said.length], ['grid', 0]);
  to(1, 0);
  key('F2');
  assert.equal(field(), null);
  await mount();
  table().tBodies[0].insertAdjacentHTML('beforeend', none);
  await settle();
  assert.equal(table().getAttribute('role'), 'grid');
  table().tBodies[0].insertAdjacentHTML('beforeend', '<tr><td colspan="2">a</td><td>b</td><td>c</td></tr>');
  await settle();
  assert.equal(table().getAttribute('role'), null);
});

test('a row that a filter hides gives its tab stop to the next one, and its focus; hidden with an open edit it says what was typed; none left, the header has it', async () => {
  await mount();
  const { rows } = table();
  rows[1].hidden = true;
  await settle();
  assert.deepEqual([stops(), active()], [[cell(2, 0)], doc.body], 'the stop, and no focus taken');
  to(2, 1);
  rows[2].hidden = true;
  await settle();
  assert.deepEqual([active(), stops()], [cell(3, 1), [cell(3, 1)]], 'the focus too');
  key('F2');
  type('31');
  rows[2].hidden = false;
  rows[3].hidden = true;
  await settle();
  assert.deepEqual([log, field(), active()], [[['celleditcancel', '3', 'total', '30', '31', 'removed']], null, cell(2, 1)]);
  table().tBodies[0].hidden = true;
  await settle();
  assert.deepEqual([stops(), active()], [[active()], cell(0, 0)]);
});

test('an open edit never moves into another column: its column hidden, or its row rendered with fewer cells, it is given back and says so', async () => {
  const head = '<tr><th data-key="n">N</th><th data-key="price" data-editable>Price</th><th data-key="cost" data-editable>Cost</th></tr>';
  const line = (cells) => `<tr data-key="1"><th>a</th>${cells}</tr>`;
  for (const change of [
    () => [...table().rows].forEach((row) => (row.cells[1].hidden = true)),
    () => (table().tBodies[0].innerHTML = line('')),
  ]) {
    await mount(head, line('<td>5</td><td>7</td>'));
    to(1, 1);
    key('F2');
    type('6');
    change();
    await settle();
    assert.deepEqual([log, field()], [[['celleditcancel', '1', 'price', '5', '6', 'removed']], null]);
    assert.equal(cell(1, 2)?.textContent ?? '7', '7');
  }
  await mount(head, line('<td>5</td><td>7</td>'));
  to(1, 2);
  key('F2');
  type('8');
  table().tBodies[0].innerHTML = line('<td>5</td>');
  await settle();
  assert.deepEqual([log, field()], [[['celleditcancel', '1', 'cost', '7', '8', 'removed']], null], 'the last cell of a shorter row is another column, and editable');
});

test('a hidden column is passed over by the arrows, Home and End and Tab in an open cell, and gives its stop away', async () => {
  await mount();
  const hide = (column) => [...table().rows].forEach((row) => (row.cells[column].hidden = true));
  to(1, 0);
  hide(1);
  await settle();
  assert.deepEqual([key('ArrowRight'), active()], [true, cell(1, 2).firstChild]);
  key('ArrowLeft');
  assert.equal(active(), cell(1, 0));
  hide(0);
  await settle();
  assert.deepEqual([active(), stops()], [cell(1, 2).firstChild, [cell(1, 2).firstChild]]);
  key('End');
  key('F2');
  assert.equal(field().value, 'n1');
  key('Tab');
  assert.equal(field().value, 'n2', 'not the hidden total of the next row');
  key('Escape');
  hide(3);
  await settle();
  key('Home');
  assert.equal(active(), cell(2, 2).firstChild);
});

test('rows that come are taken in; a table with spans is left plain, and development says so', async () => {
  await mount();
  table().tBodies[0].insertAdjacentHTML('beforeend', row(4, 'Di', 40));
  await settle();
  assert.deepEqual([cell(4, 2).firstChild.getAttribute('tabindex'), cell(4, 1).getAttribute('aria-readonly'), stops().length], ['-1', 'false', 1]);
  await mount(HEAD, '<tr><td colspan="3">x</td><td>y</td></tr>');
  assert.equal(table().getAttribute('role'), null);
  assert.equal(said.some((line) => line.includes('data-grid-spans')), !isProduction);
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<table data-vera-data-grid>/);
});
