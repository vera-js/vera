/**
 * **Columns moved in the engines**: a real drag by a header and by its button, the press that is no drag, the line, right to left, Escape, a stuck first
 * column, real keys, and a grid with an open edit. What the keys and the events do is in tests/table-move.test.mjs. Headless: never time with it.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/data-grid';
import { syncStacked } from '../../packages/components/table/dist/development/vera-table.js';
import { moveColumn } from '../../packages/components/table/dist/development/vera-table-move.js';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer, styles]);

let box;
let heard;
afterEach(async () => {
  await sendMouse({ type: 'up' });
  box?.remove();
});
const table = () => box.querySelector('table');
const place = ({ attributes = '', dir = 'ltr', grid = false } = {}) => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'inline-size:600px;font:16px/1.25 sans-serif';
  const inner =
    `<table data-vera-table aria-label="T" style="table-layout:fixed" ${attributes}><thead><tr><th>Id</th><th data-vera-movable>Name</th>` +
    '<th data-vera-movable data-editable data-key="total"><button type="button" data-vera-part="sort">Total</button></th><th data-vera-movable>Note</th></tr></thead>' +
    '<tbody><tr data-key="1"><td>2</td><td>n1</td><td>t2</td><td>x1</td></tr><tr data-key="2"><td>1</td><td>n2</td><td>t1</td><td>x2</td></tr></tbody></table>';
  box.innerHTML = `<div data-vera-table-scroll dir="${dir}">${grid ? `<vera-data-grid>${inner}</vera-data-grid>` : inner}</div>`;
  heard = [];
  box.addEventListener('tablecolumnmove', ({ detail }) => heard.push([detail.from, detail.to]));
};
const header = (name) => [...table().tHead.rows[0].cells].find((cell) => cell.textContent === name);
const order = (row = 0) => [...table().rows[row].cells].map((cell) => cell.textContent).join(' ');
const middle = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return [Math.round(left + width / 2), Math.round(top + height / 2)];
};
/** Presses on `node` and goes to `x`, in two moves; the button is still down. */
const hold = async (node, x) => {
  const [from, y] = middle(node);
  await sendMouse({ type: 'move', position: [from, y] });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: [Math.round((from + x) / 2), y] });
  await sendMouse({ type: 'move', position: [Math.round(x), y] });
};
const drop = () => sendMouse({ type: 'up' });

it('a header dragged past the middle of another takes its place in every row, with a line there meanwhile, and nothing of it stays', async () => {
  place();
  const name = header('Name');
  const note = header('Note');
  await hold(name, middle(note)[0] + 8);
  expect([note.getAttribute('data-vera-drop'), name.hasAttribute('data-vera-lifted'), order()], `${ON}: while it is held`).to.deep.equal(['right', true, 'Id Name Total Note']);
  expect(getComputedStyle(note).boxShadow, `${ON}: the line`).to.contain('inset');
  expect(getComputedStyle(header('Total')).boxShadow, `${ON}: CONTROL`).to.equal('none');
  await drop();
  await until(() => heard.length === 1, `${ON}: tablecolumnmove`, 2000);
  expect([heard, order(), order(1)], ON).to.deep.equal([[[1, 3]], 'Id Total Note Name', '2 t2 x1 n1']);
  expect(table().querySelectorAll('[data-vera-drop],[data-vera-lifted]').length, ON).to.equal(0);
});

it('dragged to the left as far as it goes, it stops after the header that does not move', async () => {
  place();
  await hold(header('Note'), box.getBoundingClientRect().left + 4);
  expect(header('Name').getAttribute('data-vera-drop'), ON).to.equal('left');
  await drop();
  await until(() => heard.length === 1, `${ON}: tablecolumnmove`, 2000);
  expect(order(), ON).to.equal('Id Note Name Total');
});

it('a drag by the sort button moves the column and sorts nothing; a press on it sorts and moves nothing', async () => {
  place();
  const button = header('Total').querySelector('button');
  await hold(button, middle(header('Note'))[0] + 8);
  await drop();
  await until(() => heard.length === 1, `${ON}: tablecolumnmove`, 2000);
  await frames(2);
  expect([order(), header('Total').getAttribute('aria-sort')], ON).to.deep.equal(['Id Name Note Total', null]);
  await sendMouse({ type: 'click', position: middle(button) });
  await until(() => header('Total').getAttribute('aria-sort') === 'ascending', `${ON}: the press reaches the button`, 2000);
  expect([heard.length, order(1)], ON).to.deep.equal([1, '1 n2 x2 t1']);
});

it('Escape puts it back, and a move of less than 5 pixels is a press', async () => {
  place();
  const name = header('Name');
  await hold(name, middle(header('Note'))[0] + 8);
  expect(name.hasAttribute('data-vera-lifted'), `${ON}: CONTROL`).to.equal(true);
  await sendKeys({ press: 'Escape' });
  expect([name.hasAttribute('data-vera-lifted'), table().querySelector('[data-vera-drop]')], ON).to.deep.equal([false, null]);
  await drop();
  await hold(name, middle(name)[0] + 3);
  expect(name.hasAttribute('data-vera-lifted'), ON).to.equal(false);
  await drop();
  await frames(2);
  expect([heard, order()], ON).to.deep.equal([[], 'Id Name Total Note']);
});

it('right to left, a drag to the left and the left arrow both go to the later place', async () => {
  place({ dir: 'rtl' });
  await hold(header('Name'), middle(header('Total'))[0] - 8);
  expect(header('Total').getAttribute('data-vera-drop'), ON).to.equal('left');
  await drop();
  await until(() => heard.length === 1, `${ON}: tablecolumnmove`, 2000);
  expect(order(), ON).to.equal('Id Total Name Note');
  header('Total').querySelector('button').focus();
  await sendKeys({ down: 'Shift' });
  await sendKeys({ press: 'ArrowLeft' });
  await sendKeys({ up: 'Shift' });
  await until(() => heard.length === 2, `${ON}: the key`, 2000);
  expect(order(), ON).to.equal('Id Name Total Note');
});

it('real keys keep the focus on the button, so the next step is from there', async () => {
  place();
  const button = header('Total').querySelector('button');
  button.focus();
  await sendKeys({ down: 'Shift' });
  await sendKeys({ press: 'ArrowLeft' });
  await sendKeys({ press: 'ArrowRight' });
  await sendKeys({ press: 'ArrowRight' });
  await sendKeys({ up: 'Shift' });
  await until(() => heard.length === 3, `${ON}: three steps`, 2000);
  expect([order(), document.activeElement === button], ON).to.deep.equal(['Id Name Note Total', true]);
});

it('a stuck first column stays stuck and first (CONTROL: the others are not stuck)', async () => {
  place({ attributes: 'data-vera-sticky="column"' });
  await hold(header('Note'), middle(header('Name'))[0] - 8);
  await drop();
  await until(() => heard.length === 1, `${ON}: tablecolumnmove`, 2000);
  expect([...table().rows[1].cells].map((cell) => getComputedStyle(cell).position), ON).to.deep.equal(['sticky', 'static', 'static', 'static']);
  expect(order(), ON).to.equal('Id Note Name Total');
});

it('in a grid, an open edit stays open over its cell when the column moves; a press on a movable header still takes the cell', async () => {
  place({ grid: true });
  await until(() => table().getAttribute('role') === 'grid', `${ON}: the grid is served`, 2000);
  const cell = table().rows[1].cells[2];
  cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  const editor = box.querySelector('[data-vera-part="editor"]');
  const off = () => Math.abs(editor.getBoundingClientRect().left - cell.getBoundingClientRect().left);
  const before = cell.getBoundingClientRect().left;
  expect(off(), `${ON}: CONTROL, over it`).to.be.at.most(1);
  expect(moveColumn(header('Total'), 1), ON).to.equal(true);
  expect(Math.abs(cell.getBoundingClientRect().left - before), `${ON}: CONTROL, it moved`).to.be.above(50);
  await until(() => off() <= 1, `${ON}: over it again`, 2000);
  await sendMouse({ type: 'click', position: middle(header('Name')) });
  await until(() => document.activeElement === header('Name'), `${ON}: the header has the focus`, 2000);
  expect(box.querySelector('[data-vera-part="editor"]'), `${ON}: the edit is over`).to.equal(null);
});

it('stacked, with its headers on two lines, a slip of the pointer moves nothing and is a press, and the keys still move (CONTROL: in one line the drag does)', async () => {
  place();
  box.style.inlineSize = '240px';
  const head = (name) => `<th data-vera-movable><button type="button" data-vera-part="sort">${name}</button></th>`;
  box.firstElementChild.innerHTML = `<table data-vera-table data-vera-stacked aria-label="T"><thead><tr>${['A', 'B', 'C', 'Delivery address'].map(head).join('')}</tr></thead><tbody><tr><td>a</td><td>b</td><td>c</td><td>d</td></tr></tbody></table>`;
  syncStacked(table());
  const [c, d] = [header('C'), header('Delivery address')];
  const button = c.querySelector('button');
  const lines = () => (d.getBoundingClientRect().top + 1 < c.getBoundingClientRect().bottom ? 1 : 2);
  expect([getComputedStyle(table()).display, lines()], `${ON}: CONTROL, stacked and wrapped`).to.deep.equal(['block', 2]);
  expect(middle(d)[0], `${ON}: CONTROL, the wrapped one is farther to the left`).to.be.below(middle(c)[0]);
  await hold(button, middle(button)[0] + 6);
  expect([c.hasAttribute('data-vera-lifted'), table().querySelector('[data-vera-drop]')], ON).to.deep.equal([false, null]);
  await drop();
  await until(() => c.getAttribute('aria-sort') === 'ascending', `${ON}: it was a press`, 2000);
  expect([heard, order(1)], ON).to.deep.equal([[], 'a b c d']);
  button.focus();
  await sendKeys({ down: 'Shift' });
  await sendKeys({ press: 'ArrowRight' });
  await sendKeys({ up: 'Shift' });
  await until(() => heard.length === 1, `${ON}: a key moves it`, 2000);
  expect(order(1), ON).to.equal('a b d c');
  box.style.inlineSize = '440px';
  expect([getComputedStyle(table()).display, lines()], `${ON}: CONTROL, stacked in one line`).to.deep.equal(['block', 1]);
  await hold(button, middle(d)[0] - 4);
  await drop();
  await until(() => heard.length === 2, `${ON}: CONTROL, the drag moves it`, 2000);
  expect(order(1), `${ON}: CONTROL`).to.equal('a b c d');
});
