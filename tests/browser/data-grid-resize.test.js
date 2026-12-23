/**
 * **A column's handle in a <vera-data-grid>, in the engines**: the browser's own Tab, a real drag, and an open cell while a column changes. The keys are
 * read in tests/data-grid-resize.test.mjs, the handle itself in tests/browser/table-resize.test.js.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/data-grid';
import '../../packages/components/table/dist/development/vera-table.js';
import '../../packages/components/table/dist/development/vera-table-resize.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer, styles]);

let holder;
let resized;
let edits;
const HANDLE = '<span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="0" aria-label="Width"></span>';
const mount = async () => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML =
    `<button id="before">before</button><vera-data-grid><table data-vera-table aria-label="T" style="inline-size:400px"><thead><tr><th data-key="name">Name${HANDLE}</th><th data-key="total" data-editable>Total${HANDLE}</th></tr></thead>` +
    '<tbody><tr data-key="1"><td>Ada</td><td>10</td></tr><tr data-key="2"><td>Bo</td><td>20</td></tr></tbody></table></vera-data-grid><button id="after">after</button>';
  resized = [];
  edits = [];
  holder.addEventListener('tableresize', ({ detail }) => resized.push(detail.width));
  holder.addEventListener('beforecelledit', () => edits.push('open'));
  holder.addEventListener('celledit', ({ detail }) => edits.push(detail.value));
  await until(() => holder.querySelector('table').getAttribute('role') === 'grid', `${ON}: the grid is served`, 2000);
};
afterEach(async () => {
  await sendMouse({ type: 'up' });
  holder.remove();
});
const cell = (r, c) => holder.querySelector('table').rows[r].cells[c];
const handle = (c) => cell(0, c).querySelector('[role="separator"]');
const drag = async (node, dx) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  const [x, y] = [Math.round(left + width / 2), Math.round(top + height / 2)];
  await sendMouse({ type: 'move', position: [x, y] });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: [x + Math.round(dx / 2), y] });
  await sendMouse({ type: 'move', position: [x + dx, y] });
  await sendMouse({ type: 'up' });
};

it('Tab goes into the grid and out of it in two presses, though each header has a handle', async () => {
  await mount();
  holder.querySelector('#before').focus();
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement === cell(1, 0), `${ON}: into the first cell`).to.equal(true);
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement?.id, `${ON}: out`).to.equal('after');
});

it('real keys: over a header with a handle, in to it, a step, and out', async () => {
  await mount();
  cell(1, 0).focus();
  await sendKeys({ press: 'ArrowUp' });
  expect(document.activeElement === cell(0, 0), `${ON}: the header`).to.equal(true);
  await sendKeys({ press: 'Enter' });
  expect(document.activeElement === handle(0), `${ON}: in`).to.equal(true);
  const before = cell(0, 0).getBoundingClientRect().width;
  await sendKeys({ press: 'ArrowRight' });
  await until(() => resized.length === 1, `${ON}: the key`, 2000);
  expect(Math.abs(cell(0, 0).getBoundingClientRect().width - before - 10), ON).to.be.at.most(1);
  await sendKeys({ press: 'Escape' });
  await sendKeys({ press: 'ArrowRight' });
  expect([document.activeElement === cell(0, 1), resized.length], `${ON}: the grid's again`).to.deep.equal([true, 1]);
});

it('a drag on a handle keeps the open cell first, opens none and selects no text (CONTROL: the cell was open)', async () => {
  await mount();
  cell(1, 0).focus();
  await sendKeys({ press: 'ArrowRight' });
  await sendKeys({ type: '42' });
  expect(edits, `${ON}: CONTROL`).to.deep.equal(['open']);
  await drag(handle(0), 40);
  await until(() => resized.length === 1, `${ON}: the drag`, 2000);
  await until(() => edits.length === 2, `${ON}: kept`, 2000);
  expect([edits, holder.querySelector('[data-vera-part="editor"]'), getSelection().toString()], ON).to.deep.equal([['open', '42'], null, '']);
});

it('a double press on a handle gives the columns back and opens nothing', async () => {
  await mount();
  const before = cell(0, 1).getBoundingClientRect().width;
  await drag(handle(1), -30);
  await until(() => resized.length === 1, `${ON}: the drag`, 2000);
  expect(Math.abs(cell(0, 1).getBoundingClientRect().width - before), `${ON}: CONTROL`).to.be.above(20);
  handle(1).dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  await until(() => resized.length === 2, `${ON}: given back`, 2000);
  expect(Math.abs(cell(0, 1).getBoundingClientRect().width - before), ON).to.be.at.most(1);
  expect(edits, ON).to.deep.equal([]);
});
