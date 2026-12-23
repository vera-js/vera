/**
 * **A column's handle in jsdom, through the real bundle**: the keys' arithmetic, the bounds, where the widths are written, the
 * events, and what is given back. jsdom lays nothing out, so each header's rect is a stub that reads the width its column
 * was given. Drags and real tables are tests/browser/table-resize.test.js's. Both builds.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
/** Alone: the entry needs nothing of the main one. */
const { adopt } = await load('vera-components/table/resize');
const { document } = dom.window;

const warned = [];
const { warn } = console;
console.warn = (...args) => warned.push(args.join(' '));
const heard = [];
for (const type of ['beforetableresize', 'tableresize']) document.addEventListener(type, (event) => heard.push(event));
afterEach(() => {
  document.body.replaceChildren();
  warned.length = heard.length = 0;
});
test.after(() => {
  console.warn = warn;
  dom.window.close();
});

const HANDLE = '<span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Width"></span>';
const WIDTHS = [200, 100, 300];
/** Three columns of 200, 100 and 300 in a table of 600, the second with the handle. */
const place = ({ style = '', cols = '', attributes = '', handle = HANDLE, rtl = false } = {}) => {
  document.body.innerHTML = `<table data-vera-table ${attributes}>${cols}<thead><tr><th>A</th><th style="padding:0;border:0;${style}">B${handle}</th><th>C</th></tr></thead><tbody><tr><td>1</td><td>2</td><td>3</td></tr></tbody></table>`;
  const table = document.querySelector('table');
  const cells = [...table.tHead.rows[0].cells];
  const holders = cols === '' ? cells : [...table.querySelectorAll('col')];
  cells[0].style.padding = cells[2].style.padding = '0';
  const width = (i) => parseFloat(holders[i].style.width) || WIDTHS[i];
  const rect = (left, wide) => ({ left, right: left + wide, width: wide });
  cells.forEach((cell, i) => (cell.getBoundingClientRect = () => rect(0, width(i))));
  table.getBoundingClientRect = () => rect(0, parseFloat(table.style.width) || 600);
  const el = table.querySelector('[data-vera-part="resize"]');
  if (el !== null) el.getBoundingClientRect = () => rect(rtl ? 0 : width(1) - 9, 9);
  return { table, cells, holders, handle: el, widths: () => holders.map((holder) => holder.style.width) };
};
const types = () => heard.map((event) => event.type);
/** Whether the key was taken, on a handle that has the focus. */
const press = (node, key, init = {}) => {
  node.focus();
  return !node.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
};

test('an arrow is 10 pixels, with Shift 50; every column is pinned and the table is as much wider', () => {
  const { table, cells, handle, widths } = place();
  handle.focus();
  assert.deepEqual([widths(), table.hasAttribute('style')], [['', '', ''], false], 'CONTROL: focus writes no width');
  assert.equal(press(handle, 'ArrowRight'), true);
  assert.deepEqual(widths(), ['200px', '110px', '300px']);
  assert.deepEqual([table.style.tableLayout, table.style.width], ['fixed', '610px']);
  press(handle, 'ArrowRight', { shiftKey: true });
  press(handle, 'ArrowLeft');
  assert.deepEqual([widths(), table.style.width], [['200px', '150px', '300px'], '650px']);
  assert.deepEqual(['aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'aria-valuetext'].map((name) => handle.getAttribute(name)), ['150', '40', null, '150 pixels']);
  assert.deepEqual(types(), Array(3).fill(['beforetableresize', 'tableresize']).flat());
  assert.equal(heard[1].target, table);
  assert.deepEqual(heard[1].detail, { header: cells[1], width: 110, widths: [200, 110, 300] });
  assert.deepEqual(warned, []);
});

test('with the handle at the left, right to left, the arrows go the other way', () => {
  const { handle, widths } = place({ rtl: true });
  press(handle, 'ArrowLeft');
  assert.equal(widths()[1], '110px');
});

test('Home and End go to the header\'s min-width and max-width; a step past one says nothing and pins nothing', () => {
  const { table, handle, widths } = place({ style: 'min-width:60px;max-width:180px' });
  press(handle, 'End');
  assert.equal(widths()[1], '180px');
  assert.equal(handle.getAttribute('aria-valuemax'), '180');
  heard.length = 0;
  press(handle, 'ArrowRight');
  assert.deepEqual([types(), widths()[1]], [[], '180px']);
  press(handle, 'Home');
  assert.equal(widths()[1], '60px');
  assert.equal(table.style.width, '560px');
  const open = place({ style: 'min-width:100px' });
  heard.length = 0;
  for (const key of ['End', 'Home', 'ArrowLeft']) press(open.handle, key);
  assert.deepEqual([types(), open.widths(), open.table.style.tableLayout], [[], ['', '', ''], ''], 'no widest, and at its narrowest');
});

test('the widths go on the <col>s where the table has them, and the cells get none', () => {
  const { cells, handle, widths } = place({ cols: '<colgroup><col><col><col></colgroup>' });
  press(handle, 'ArrowRight');
  assert.deepEqual(widths(), ['200px', '110px', '300px']);
  assert.deepEqual(cells.map((cell) => cell.style.width), ['', '', '']);
});

test('a content box leaves its padding out of the width it is given (CONTROL: a border box does not)', () => {
  const { handle, cells } = place();
  cells[0].style.padding = '0px 12px';
  press(handle, 'ArrowRight');
  assert.equal(cells[0].style.width, '176px');
  const border = place();
  border.cells[0].style.padding = '0px 12px';
  border.cells[0].style.boxSizing = 'border-box';
  press(border.handle, 'ArrowRight');
  assert.equal(border.cells[0].style.width, '200px', 'CONTROL');
});

test('canceling beforetableresize puts back every style, the page\'s own too (CONTROL: not canceled, they change)', () => {
  const { table, handle, holders } = place({ attributes: 'style="width: 600px !important"' });
  holders[2].style.width = '300px';
  const written = () => [table, ...holders].map(({ style }) => [style.getPropertyValue('table-layout'), style.getPropertyValue('width'), style.getPropertyPriority('width')]);
  const before = written();
  const cancel = (event) => event.preventDefault();
  table.addEventListener('beforetableresize', cancel);
  press(handle, 'ArrowRight');
  assert.deepEqual(written(), before);
  assert.deepEqual(before[0], ['', '600px', 'important'], 'CONTROL: the page had one of its own');
  assert.deepEqual([types(), handle.getAttribute('aria-valuenow')], [['beforetableresize'], '100']);
  table.removeEventListener('beforetableresize', cancel);
  press(handle, 'ArrowRight');
  assert.notDeepEqual(written(), before, 'CONTROL');
});

test('Enter and a double click give every column back, told with no widths; with nothing to give back they say nothing', () => {
  for (const give of [(handle) => press(handle, 'Enter'), (handle) => handle.dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true }))]) {
    const { table, handle, widths } = place();
    handle.focus();
    heard.length = 0;
    give(handle);
    assert.deepEqual(types(), []);
    press(handle, 'ArrowRight');
    assert.equal(table.style.tableLayout, 'fixed', 'CONTROL');
    give(handle);
    assert.deepEqual([widths(), table.style.tableLayout, table.style.width, table.style.getPropertyValue('overflow-wrap')], [['', '', ''], '', '', '']);
    assert.deepEqual([heard.at(-1).type, heard.at(-1).detail.widths, heard.at(-1).detail.width], ['tableresize', [], 100]);
  }
});

test('what is not a key of the handle\'s: another key, one with Ctrl, a disabled handle (CONTROL: enabled, the arrow is)', () => {
  const { handle, widths } = place();
  assert.deepEqual([press(handle, 'ArrowDown'), press(handle, 'ArrowRight', { ctrlKey: true })], [false, false]);
  handle.setAttribute('aria-disabled', 'true');
  assert.equal(press(handle, 'ArrowRight'), false);
  assert.deepEqual([types(), widths()], [[], ['', '', '']]);
  handle.removeAttribute('aria-disabled');
  assert.equal(press(handle, 'ArrowRight'), true, 'CONTROL');
});

test('a header across several columns, or in a second row with no <col>s, is refused and development says it; so is a handle with no role', () => {
  const said = (code) => warned.filter((line) => line.includes(code)).length;
  place().handle.focus();
  assert.deepEqual(warned, [], 'CONTROL');
  const wide = place();
  wide.cells[1].colSpan = 2;
  press(wide.handle, 'ArrowRight');
  assert.deepEqual([types(), wide.widths()], [[], ['', '', '']]);
  assert.equal(said('table-resize-no-column'), isProduction ? 0 : 1, warned.join('\n'));
  const second = place();
  second.table.tHead.insertAdjacentHTML('afterbegin', '<tr><th colspan="3">All</th></tr>');
  press(second.handle, 'ArrowRight');
  assert.deepEqual(types(), []);
  assert.equal(said('table-resize-no-column'), isProduction ? 0 : 2);
  assert.equal(said('table-resize-not-separator'), 0, 'CONTROL');
  place({ handle: '<span data-vera-part="resize" tabindex="0"></span>' }).handle.focus();
  assert.equal(said('table-resize-not-separator'), isProduction ? 0 : 1);
});

test('focus says the width the column has; an unmarked table\'s handle is the page\'s', () => {
  const { table, handle } = place();
  assert.equal(handle.hasAttribute('aria-valuenow'), false, 'CONTROL: nothing is set up before');
  table.removeAttribute('data-vera-table');
  handle.focus();
  assert.equal(handle.hasAttribute('aria-valuenow'), false);
  handle.blur();
  table.setAttribute('data-vera-table', '');
  handle.focus();
  assert.equal(handle.getAttribute('aria-valuenow'), '100');
});

test('a shadow root is served after adopt (CONTROL: not before), and a key there acts once however often it is adopted', () => {
  const { table, handle, widths } = place();
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  root.append(table);
  let told = 0;
  table.addEventListener('tableresize', () => told++);
  press(handle, 'ArrowRight');
  assert.deepEqual([told, handle.hasAttribute('aria-valuenow')], [0, false], 'CONTROL');
  handle.blur();
  adopt(root);
  adopt(root);
  press(handle, 'ArrowRight');
  assert.deepEqual([told, widths()[1]], [1, '110px']);
});
