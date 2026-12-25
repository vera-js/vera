/**
 * **Columns moved in jsdom, through the real bundles**: the keys, what stays in place, the `<col>`s, the events, what is said, and a <vera-data-grid>
 * around the table. A drag needs a layout and a captured pointer, so it is tests/browser/table-move.test.js's. Both builds.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const { document } = dom.window;
const warned = [];
const { warn } = console;
/** But for the line that the data grid's tag goes away, which `data-grid.test.mjs` holds. */
console.warn = (...args) => args.join(' ').trim().endsWith('(data-grid-tag-goes)') || warned.push(args.join(' '));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/data-grid');
const { adopt, moveColumn } = await load('vera-components/table/move');

const heard = [];
for (const type of ['beforetablecolumnmove', 'tablecolumnmove']) document.addEventListener(type, (event) => heard.push([type, event.detail.from, event.detail.to]));
afterEach(() => {
  document.body.replaceChildren();
  warned.length = heard.length = 0;
});
test.after(() => {
  console.warn = warn;
  dom.window.close();
});

/** Four columns: the first stays, the others move. */
const HEADS = '<th>Id</th><th data-vera-movable><button type="button">Name</button></th><th data-vera-movable>Total <button type="button">Filter</button></th><th data-vera-movable><button type="button">Note</button></th>';
const place = ({ heads = HEADS, cols = '', attributes = '', body = '<tr><td>1</td><td>n1</td><td>t1</td><td>x1</td></tr><tr><td>2</td><td>n2</td><td>t2</td><td>x2</td></tr>' } = {}) => {
  document.body.innerHTML = `<table data-vera-table ${attributes}>${cols}<thead><tr>${heads}</tr></thead><tbody>${body}</tbody></table>`;
  return document.querySelector('table');
};
const read = (table, row) => [...table.rows[row].cells].map((cell) => cell.textContent);
const header = (table, name) => [...table.tHead.rows[0].cells].find((cell) => cell.textContent.startsWith(name));
const press = (node, key, init = { shiftKey: true }) => !node.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...init }));
/** The last thing the page's live region was given, once it is `text` or time is up. */
const announced = async (text) => {
  const read = () => [...document.querySelectorAll('[data-vera-announce] > *')].at(-1)?.textContent;
  for (let i = 0; i < 100 && read() !== text; i++) await new Promise((resolve) => setTimeout(resolve, 10));
  return read();
};

test('Shift and an arrow move the column a place in every row, keep the focus, and say it (CONTROL: the arrow alone is the page\'s)', async () => {
  const table = place();
  const button = header(table, 'Name').querySelector('button');
  button.focus();
  assert.deepEqual([press(button, 'ArrowRight', {}), press(button, 'ArrowRight', { shiftKey: true, ctrlKey: true }), heard], [false, false, []], 'CONTROL');
  assert.equal(press(button, 'ArrowRight'), true);
  assert.deepEqual([read(table, 1), read(table, 2)], [['1', 't1', 'n1', 'x1'], ['2', 't2', 'n2', 'x2']]);
  assert.equal(document.activeElement, button);
  assert.deepEqual(heard, [['beforetablecolumnmove', 1, 2], ['tablecolumnmove', 1, 2]]);
  assert.equal(await announced('Name, column 3 of 4'), 'Name, column 3 of 4');
  press(button, 'ArrowLeft');
  assert.deepEqual(read(table, 1), ['1', 'n1', 't1', 'x1']);
});

test('a column with no data-vera-movable stays where it is and is not passed; the last one goes no further', () => {
  const table = place();
  const button = header(table, 'Name').querySelector('button');
  assert.equal(press(button, 'ArrowLeft'), true, 'taken, so the page does nothing else with it');
  assert.deepEqual([heard, read(table, 1)], [[], ['1', 'n1', 't1', 'x1']]);
  press(header(table, 'Note').querySelector('button'), 'ArrowRight');
  assert.equal(press(header(table, 'Id'), 'ArrowRight'), false, 'a fixed header has no keys');
  assert.deepEqual(heard, []);
});

test('a hidden column is passed over, and the places said are of those that show', async () => {
  const table = place();
  for (const row of table.rows) row.cells[2].hidden = true;
  press(header(table, 'Name').querySelector('button'), 'ArrowRight');
  assert.deepEqual(read(table, 1), ['1', 't1', 'x1', 'n1']);
  assert.deepEqual(heard[0], ['beforetablecolumnmove', 1, 3]);
  assert.equal(await announced('Name, column 3 of 3'), 'Name, column 3 of 3');
});

test('the <col>s go with their columns where there is one for each (CONTROL: fewer are left alone); a row of one cell across stays', () => {
  const of = (table) => [...table.querySelectorAll('col')].map((col) => col.id);
  const body = '<tr><td>1</td><td>n1</td><td>t1</td><td>x1</td></tr><tr data-vera-part="detail"><td colspan="4">more</td></tr>';
  const table = place({ cols: '<colgroup><col id="a"><col id="b"><col id="c"><col id="d"></colgroup>', body });
  assert.equal(moveColumn(header(table, 'Note'), 1), true);
  assert.deepEqual([of(table), read(table, 1), read(table, 2)], [['a', 'd', 'b', 'c'], ['1', 'x1', 'n1', 't1'], ['more']]);
  const few = place({ cols: '<colgroup><col id="a"><col id="b"></colgroup>' });
  moveColumn(header(few, 'Note'), 1);
  assert.deepEqual([of(few), read(few, 1)], [['a', 'b'], ['1', 'x1', 'n1', 't1']], 'CONTROL');
});

test('moveColumn fires nothing, and refuses a place there is not, the place it has, and a table with spans, which development says', () => {
  const table = place();
  const head = header(table, 'Name');
  assert.deepEqual([4, -1, 1.5, 1].map((to) => moveColumn(head, to)), [false, false, false, false]);
  assert.equal(moveColumn(head, 3), true, 'CONTROL');
  assert.deepEqual([heard, warned], [[], []]);
  const spans = place({ body: '<tr><td>1</td><td colspan="2">wide</td><td>x1</td></tr>' });
  const before = spans.innerHTML;
  assert.equal(moveColumn(header(spans, 'Name'), 2), false);
  assert.equal(spans.innerHTML, before);
  assert.equal(warned.filter((line) => line.includes('table-move-spans')).length, isProduction ? 0 : 1, warned.join('\n'));
});

test('a canceled move changes nothing and says nothing (CONTROL: not canceled, it moves)', () => {
  const table = place();
  const button = header(table, 'Name').querySelector('button');
  const cancel = (event) => event.preventDefault();
  table.addEventListener('beforetablecolumnmove', cancel);
  press(button, 'ArrowRight');
  assert.deepEqual([heard, read(table, 1)], [[['beforetablecolumnmove', 1, 2]], ['1', 'n1', 't1', 'x1']]);
  table.removeEventListener('beforetablecolumnmove', cancel);
  press(button, 'ArrowRight');
  assert.deepEqual(read(table, 1), ['1', 't1', 'n1', 'x1'], 'CONTROL');
});

test('the words are the page\'s, and a column\'s name is its abbr, else its text without its controls\'', async () => {
  const table = place({ attributes: 'data-vera-moved-message="{column} ist jetzt Spalte {place} von {count}"' });
  press(header(table, 'Total').querySelector('button'), 'ArrowRight');
  assert.equal(await announced('Total ist jetzt Spalte 4 von 4'), 'Total ist jetzt Spalte 4 von 4');
  header(table, 'Name').abbr = 'Kunde';
  press(header(table, 'Name').querySelector('button'), 'ArrowRight');
  assert.equal(await announced('Kunde ist jetzt Spalte 3 von 4'), 'Kunde ist jetzt Spalte 3 von 4');
});

test('the keys of a field in a header are the field\'s (CONTROL: a button\'s are not)', () => {
  const table = place({ heads: '<th data-vera-movable><input aria-label="Find"><button type="button">A</button></th><th data-vera-movable>B</th><th>C</th><th>D</th>' });
  assert.equal(press(table.querySelector('input'), 'ArrowRight'), false);
  assert.deepEqual(heard, []);
  assert.equal(press(table.querySelector('button'), 'ArrowRight'), true, 'CONTROL');
  assert.equal(heard.length, 2);
});

test('a header that only a pointer can move is named in development (CONTROL: with a button it is not)', () => {
  const down = (node) => node.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 2 }));
  const said = () => warned.filter((line) => line.includes('table-move-no-key')).length;
  const table = place({ heads: '<th data-vera-movable>A</th><th data-vera-movable><button type="button">B</button></th><th>C</th><th>D</th>' });
  down(table.querySelector('button'));
  assert.equal(said(), 0, 'CONTROL');
  down(header(table, 'A'));
  assert.equal(said(), isProduction ? 0 : 1);
});

test('in a <vera-data-grid>: the header cell is stepped with its focus and tab stop, and an open edit stays with its cell', async () => {
  document.body.innerHTML =
    '<vera-data-grid><table data-vera-table aria-label="T"><thead><tr><th data-key="a" data-vera-movable>A</th><th data-key="b" data-vera-movable data-editable>B</th><th data-key="c" data-vera-movable>C</th></tr></thead><tbody><tr data-key="1"><td>1</td><td>2</td><td>3</td></tr></tbody></table></vera-data-grid>';
  const el = document.querySelector('vera-data-grid');
  const table = el.querySelector('table');
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      flush();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  };
  await settle();
  const head = header(table, 'A');
  head.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(document.activeElement, head, 'CONTROL');
  press(head, 'ArrowRight');
  await settle();
  assert.deepEqual([read(table, 0), read(table, 1), document.activeElement === head], [['B', 'A', 'C'], ['2', '1', '3'], true]);
  assert.deepEqual([...table.querySelectorAll('[tabindex="0"]')], [head]);
  press(head, 'ArrowRight', {});
  assert.equal(document.activeElement, header(table, 'C'), 'the arrow alone goes on from its new place');
  const cell = table.tBodies[0].rows[0].cells[0];
  cell.dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  const field = el.querySelector('[data-vera-part="editor"] > input');
  field.value = '20';
  const edits = [];
  el.addEventListener('celledit', ({ detail }) => edits.push([detail.column, detail.value, detail.cell === cell]));
  el.addEventListener('celleditcancel', () => edits.push('lost'));
  assert.equal(moveColumn(header(table, 'B'), 2), true);
  await settle();
  assert.equal(el.querySelector('[data-vera-part="editor"] > input'), field, 'still open');
  press(field, 'Enter', {});
  assert.deepEqual(edits, [['b', '20', true]]);
  assert.deepEqual(warned, []);
});

test('a shadow root is served after adopt (CONTROL: not before), and a key there acts once however often it is adopted', () => {
  const table = place();
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  root.append(table);
  let told = 0;
  table.addEventListener('tablecolumnmove', () => told++);
  const button = header(table, 'Name').querySelector('button');
  press(button, 'ArrowRight');
  assert.equal(told, 0, 'CONTROL');
  adopt(root);
  adopt(root);
  press(button, 'ArrowRight');
  assert.deepEqual([told, read(table, 1)], [1, ['1', 't1', 'n1', 'x1']]);
});

test('the name said holds the sort button\'s words where they stand, and no other button\'s (CONTROL: a header of text alone)', async () => {
  const heads =
    '<th data-vera-movable><button type="button" data-vera-part="sort">Total</button> (USD) <button type="button">Filter</button></th><th data-vera-movable>Net <button type="button" data-vera-part="sort" aria-label="price">▲</button></th><th data-vera-movable tabindex="0">Note</th><th>Id</th>';
  const table = place({ heads });
  const [total, net, note] = table.tHead.rows[0].cells;
  press(total.querySelector('button'), 'ArrowRight');
  assert.equal(await announced('Total (USD), column 2 of 4'), 'Total (USD), column 2 of 4');
  assert.equal(total.querySelectorAll('button').length, 2, 'the header itself is left as it was');
  press(net.querySelector('button'), 'ArrowRight');
  assert.equal(await announced('Net price, column 2 of 4'), 'Net price, column 2 of 4');
  press(note, 'ArrowLeft');
  assert.equal(await announced('Note, column 2 of 4'), 'Note, column 2 of 4', 'CONTROL');
});
