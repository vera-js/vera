/**
 * **<vera-data-grid> in real engines**: the browser's own Tab, where the editor lies, a page's height, and real presses. The rest is in
 * `tests/data-grid.test.mjs`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/data-grid';
import { until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);

let holder;
let log;
const rows = (n) => Array.from({ length: n }, (_, i) => `<tr data-key="${i}"><th scope="row">r${i}</th><td data-value="${i}">${i}</td><td><input type="checkbox" aria-label="Pick ${i}"></td></tr>`).join('');
const mount = async (n = 4, style = '') => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = `<button id="before">before</button><vera-data-grid><div data-vera-table-scroll style="${style}"><table aria-label="T" style="border-spacing:0"><thead><tr><th data-key="name">Name</th><th data-key="total" data-editable="number" style="width:120px">Total</th><th>Pick</th></tr></thead><tbody>${rows(n)}</tbody></table></div></vera-data-grid><button id="after">after</button>`;
  log = [];
  for (const type of ['celledit', 'celleditcancel']) holder.addEventListener(type, ({ detail }) => log.push([type, detail.key, detail.value]));
  await until(() => holder.querySelector('table').getAttribute('role') === 'grid', `${ON}: the grid is served`, 2000);
};
afterEach(() => {
  getSelection().removeAllRanges();
  holder.remove();
});
const cell = (r, c) => holder.querySelector('table').rows[r].cells[c];
const field = () => holder.querySelector('[data-vera-part="editor"] > input');
const middle = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
};

it('Tab goes into the grid and out of it in two presses, though each row has a checkbox', async () => {
  await mount();
  holder.querySelector('#before').focus();
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement === cell(1, 0), `${ON}: into the first cell`).to.equal(true);
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement?.id, `${ON}: out`).to.equal('after');
});

it('real keys typed on a cell go into its field, the first among them, and Enter keeps them', async () => {
  await mount();
  cell(1, 0).focus();
  await sendKeys({ press: 'ArrowRight' });
  expect(document.activeElement === cell(1, 1), `${ON}: CONTROL: on the cell`).to.equal(true);
  await sendKeys({ type: '42' });
  expect(field()?.value, `${ON}: every key in the field`).to.equal('42');
  await sendKeys({ press: 'Enter' });
  expect(log, ON).to.deep.equal([['celledit', '0', '42']]);
});

it('the editor lies over its cell and follows it on a scroll; Tab past the last cell keeps the edit and goes on', async () => {
  /** In a scroller of its own: with the page's scroll a box placed in the page moves by itself. */
  await mount(4, 'block-size:70px;overflow:auto');
  const scroller = holder.querySelector('[data-vera-table-scroll]');
  scroller.scrollTop = 1000;
  await sendMouse({ type: 'click', position: middle(cell(4, 1)) });
  expect(document.activeElement === cell(4, 1), `${ON}: CONTROL, at the cell`).to.equal(true);
  await sendKeys({ press: 'F2' });
  const over = () => {
    const a = field().parentElement.getBoundingClientRect();
    const b = cell(4, 1).getBoundingClientRect();
    return [a.left - b.left, a.top - b.top, a.width - b.width, a.height - b.height].every((off) => Math.abs(off) < 1);
  };
  expect(over(), `${ON}: over it`).to.equal(true);
  /** The editor's ResizeObserver says once where it begins, and would put the box right after the scroll. */
  for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  const top = cell(4, 1).getBoundingClientRect().top;
  scroller.scrollTop -= 15;
  await until(() => Math.abs(cell(4, 1).getBoundingClientRect().top - top) > 10, `${ON}: CONTROL, it scrolled`, 2000);
  await until(over, `${ON}: still over it`, 2000);
  await sendKeys({ type: '42' });
  await sendKeys({ press: 'Tab' });
  await until(() => field() === null, `${ON}: closed`, 2000);
  expect([log, document.activeElement?.id], ON).to.deep.equal([[['celledit', '3', '42']], 'after']);
});

it('real presses: one takes a cell, two open it, a press on another cell keeps it, and a press on the checkbox checks it', async () => {
  await mount();
  await sendMouse({ type: 'click', position: middle(cell(2, 0)) });
  expect(document.activeElement === cell(2, 0), `${ON}: a cell`).to.equal(true);
  cell(1, 1).dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  await sendKeys({ type: '7' });
  await sendMouse({ type: 'click', position: middle(cell(2, 0)) });
  await until(() => field() === null, `${ON}: closed`, 2000);
  expect([log, document.activeElement === cell(2, 0)], `${ON}: kept, and the focus where it was pressed`).to.deep.equal([[['celledit', '0', '7']], true]);
  await sendMouse({ type: 'click', position: middle(cell(3, 2).firstChild) });
  expect(cell(3, 2).firstChild.checked, `${ON}: the checkbox`).to.equal(true);
});

it('Page Down goes by what fits the scroller, stays in the body, and the focused cell is in view', async () => {
  await mount(60, 'block-size:200px;overflow:auto');
  const scroller = holder.querySelector('[data-vera-table-scroll]');
  expect(scroller.scrollHeight > scroller.clientHeight, `${ON}: CONTROL, it scrolls`).to.equal(true);
  const fit = Math.max(1, Math.floor(scroller.clientHeight / cell(1, 0).parentElement.getBoundingClientRect().height) - 1);
  cell(1, 0).focus();
  await sendKeys({ press: 'PageDown' });
  expect(document.activeElement === cell(1 + fit, 0), `${ON}: ${fit} rows on`).to.equal(true);
  await sendKeys({ press: 'PageUp' });
  await sendKeys({ press: 'PageUp' });
  expect(document.activeElement === cell(1, 0), `${ON}: not into the header`).to.equal(true);
  for (let i = 0; i < 60; i++) await sendKeys({ press: 'PageDown' });
  expect(document.activeElement === cell(60, 0), `${ON}: the last row`).to.equal(true);
  const box = cell(60, 0).getBoundingClientRect();
  const view = scroller.getBoundingClientRect();
  expect(box.top >= view.top - 1 && box.bottom <= view.bottom + 1, `${ON}: in view`).to.equal(true);
});

it('a filter that hides the row of the tab stop leaves the grid in the tab order; one that hides the focused row moves the focus', async () => {
  await mount();
  holder.querySelector('#before').focus();
  cell(1, 0).parentElement.hidden = true;
  await until(() => cell(2, 0).getAttribute('tabindex') === '0', `${ON}: the stop moved`, 2000);
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement === cell(2, 0), `${ON}: into the next row`).to.equal(true);
  cell(2, 0).parentElement.hidden = true;
  await until(() => document.activeElement === cell(3, 0), `${ON}: the focus moved`, 2000);
  for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  expect(document.activeElement === cell(3, 0), `${ON}: and stays`).to.equal(true);
});
