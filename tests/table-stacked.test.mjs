/**
 * **What `data-vera-stacked` writes, in jsdom, through the real bundle**: the roles, each cell's column name, what is written again
 * after a change, and the tables that are left alone. The layout is tests/browser/table-stacked.test.js's. Both builds.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
const { adopt, syncStacked } = await load('vera-components/table');
const { document } = dom.window;

const warned = [];
const { warn } = console;
console.warn = (...args) => warned.push(args.join(' '));
afterEach(() => {
  document.body.replaceChildren();
  warned.length = 0;
});
test.after(() => {
  console.warn = warn;
  dom.window.close();
});

const HEAD = '<thead><tr><th><input type="checkbox" data-vera-part="all-check" aria-label="All"></th><th scope="col"><button type="button" data-vera-part="sort">\n  Customer </button></th><th abbr="Total">Total, with tax</th></tr></thead>';
const BODY = '<tbody><tr><td>x</td><th scope="row">Ada</th><td>5</td></tr><tr data-vera-part="detail" hidden><td colspan="3">more</td></tr></tbody>';
const markup = ({ attributes = 'data-vera-stacked', head = HEAD, body = BODY, more = '<caption>Orders</caption>' } = {}) => `<table data-vera-table ${attributes}>${more}${head}${body}<tfoot><tr><td></td><th scope="row">All</th><td>5</td></tr></tfoot></table>`;
const place = (options) => {
  document.body.innerHTML = markup(options);
  return document.querySelector('table');
};
const roles = (row) => [row, ...row.cells].map((node) => node.getAttribute('role')).join(' ');
const labels = (row) => [...row.cells].map((cell) => cell.getAttribute('data-vera-cell-label'));
const written = (table) => table.querySelectorAll('[role],[data-vera-cell-label]').length + Number(table.hasAttribute('role'));

test('every part gets its role, and each cell its column\'s name: the header\'s abbr, else its text; a wide cell and a column with no text get none', () => {
  const table = place();
  assert.equal(written(table), 0, 'CONTROL: nothing is watched, so a late table has none');
  syncStacked(table);
  assert.equal(table.getAttribute('role'), 'table');
  assert.deepEqual([table.tHead, table.tBodies[0], table.tFoot].map((node) => node.getAttribute('role')), Array(3).fill('rowgroup'));
  assert.deepEqual([...table.rows].map(roles), ['row columnheader columnheader columnheader', 'row cell rowheader cell', 'row cell', 'row cell rowheader cell']);
  assert.deepEqual([...table.rows].map(labels), [[null, null, null], [null, 'Customer', 'Total'], [null], [null, 'Customer', 'Total']]);
  assert.equal(document.getElementById(table.getAttribute('aria-labelledby')), table.caption);
  assert.deepEqual(warned, []);
});

test('a table without data-vera-stacked, or with a role of its own, is left as it is (CONTROL: with it, written)', () => {
  for (const [attributes, count] of [['', 0], ['data-vera-stacked role="grid"', 1], ['data-vera-stacked role="presentation"', 1]]) {
    const table = place({ attributes });
    syncStacked(table);
    assert.equal(written(table), count, attributes);
  }
  const table = place();
  syncStacked(table);
  assert.ok(written(table) > 10, 'CONTROL');
});

test('a rowspan in the body is refused, said once in development (CONTROL: a rowspan of 1 is none)', () => {
  const table = place();
  const cell = table.tBodies[0].rows[0].cells[0];
  cell.setAttribute('rowspan', '2');
  syncStacked(table);
  syncStacked(table);
  assert.equal(written(table), 0);
  assert.equal(warned.filter((line) => line.includes('table-stacked-rowspan')).length, isProduction ? 0 : 1, warned.join('\n'));
  cell.setAttribute('rowspan', '1');
  syncStacked(table);
  assert.equal(table.getAttribute('role'), 'table', 'CONTROL');
});

test('called again it writes a changed header and a new row, and nothing else; a role and a name the page gave stay', async () => {
  const table = place({ attributes: 'data-vera-stacked aria-label="Mine"', body: BODY.replace('<td>5', '<td role="gridcell">5') });
  syncStacked(table);
  assert.deepEqual([table.getAttribute('aria-label'), table.hasAttribute('aria-labelledby')], ['Mine', false]);
  assert.equal(table.tBodies[0].rows[0].cells[2].getAttribute('role'), 'gridcell');
  const records = [];
  const observer = new dom.window.MutationObserver((list) => records.push(...list));
  observer.observe(table, { attributes: true, subtree: true });
  syncStacked(table);
  await Promise.resolve();
  assert.equal(records.length, 0, 'in step already');
  table.tHead.rows[0].cells[1].firstElementChild.textContent = 'Buyer';
  table.tBodies[0].insertAdjacentHTML('beforeend', '<tr><td></td><td>Grace</td><td>9</td></tr>');
  syncStacked(table);
  await Promise.resolve();
  assert.ok(records.length > 0, 'CONTROL: the observer sees a write');
  observer.disconnect();
  assert.deepEqual(labels(table.tBodies[0].rows[0]), [null, 'Buyer', 'Total']);
  assert.deepEqual([roles(table.tBodies[0].rows[2]), labels(table.tBodies[0].rows[2])], ['row cell cell cell', [null, 'Buyer', 'Total']]);
});

test('under a header of two rows a cell has the lower one\'s name, by the grid\'s columns', () => {
  const table = place({
    head: '<thead><tr><th rowspan="2">Name</th><th colspan="2" scope="colgroup">Size</th></tr><tr><th>Wide</th><th>High</th></tr></thead>',
    body: '<tbody><tr><td>a</td><td>1</td><td>2</td></tr></tbody>',
  });
  syncStacked(table);
  assert.deepEqual(labels(table.tBodies[0].rows[0]), ['Name', 'Wide', 'High']);
  assert.equal(roles(table.tHead.rows[0]), 'row columnheader columnheader');
});

test('a table that is there as its root is adopted is written by itself, one without data-vera-stacked is not', () => {
  assert.equal(document.readyState, 'complete', 'CONTROL: the page has loaded');
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  root.innerHTML = markup() + markup({ attributes: '' });
  adopt(root);
  const [stacked, plain] = root.querySelectorAll('table');
  assert.equal(stacked.getAttribute('role'), 'table');
  assert.equal(root.getElementById(stacked.getAttribute('aria-labelledby')), stacked.caption);
  assert.equal(written(plain), 0);
});
