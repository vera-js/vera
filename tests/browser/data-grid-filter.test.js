/**
 * **<vera-data-grid>'s search in the engines**: real letters, what is seen, the way by Tab into what is left, a header's own field among the arrows, a form's
 * reset, and the header's checkbox kept in step from the event. What a text finds is in tests/data-grid-filter.test.mjs.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '../../packages/components/data-grid/dist/development/vera-data-grid-filter.js';
import { syncSelection } from '../../packages/components/table/dist/development/vera-table.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer, styles]);

let holder;
const mount = async () => {
  holder = document.body.appendChild(document.createElement('div'));
  const row = (key, name, city) => `<tr data-key="${key}"><td><input type="checkbox" data-vera-part="row-check" aria-label="${name}"></td><td>${name}</td><td>${city}</td></tr>`;
  holder.innerHTML =
    '<form><vera-data-grid><input id="all" type="search" data-vera-part="search" aria-label="Search"><table data-vera-table aria-label="T"><thead><tr><th><input type="checkbox" data-vera-part="all-check" aria-label="All"></th><th>Name</th><th>City <input id="city" type="search" data-vera-part="search" aria-label="Search cities"></th></tr></thead>' +
    `<tbody>${row(1, 'Zoé', 'Lyon')}${row(2, 'Bo', 'Oslo')}${row(3, 'Ada', 'Lyon')}<tr data-vera-part="empty" hidden><td colspan="3">Nobody</td></tr></tbody></table></vera-data-grid></form>`;
  await until(() => holder.querySelector('table').getAttribute('role') === 'grid', `${ON}: the grid is served`, 2000);
};
afterEach(() => holder.remove());
const table = () => holder.querySelector('table');
const seen = () => [...table().tBodies[0].rows].filter((row) => row.getBoundingClientRect().height > 0).map((row) => row.cells[1]?.textContent ?? row.textContent);
const field = (id) => holder.querySelector(`#${id}`);

it('real letters leave the rows that hold them, and "nothing found" shows when none does; Tab goes on to a row that is seen', async () => {
  await mount();
  expect(seen(), `${ON}: CONTROL`).to.deep.equal(['Zoé', 'Bo', 'Ada']);
  field('all').focus();
  await sendKeys({ type: 'ada' });
  await until(() => seen().join() === 'Ada', () => `${ON}: Ada alone, not ${seen()}`, 2000);
  await until(() => table().rows[3].contains(table().querySelector('[tabindex="0"]')), `${ON}: the stop is in her row`, 2000);
  await sendKeys({ press: 'Tab' });
  expect(table().rows[3].contains(document.activeElement), ON).to.equal(true);
  field('all').focus();
  await sendKeys({ press: 'End' });
  await sendKeys({ type: 'x' });
  await until(() => seen().join() === 'Nobody', () => `${ON}: nobody, not ${seen()}`, 2000);
});

it('a header\'s field has the focus of its cell, keeps the letters and the arrows, and Escape gives them back to the grid', async () => {
  await mount();
  table().rows[0].cells[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  expect(document.activeElement === table().rows[0].cells[1], `${ON}: CONTROL`).to.equal(true);
  await sendKeys({ press: 'ArrowRight' });
  expect(document.activeElement === field('city'), `${ON}: the field`).to.equal(true);
  await sendKeys({ type: 'oslo' });
  await until(() => seen().join() === 'Bo', () => `${ON}: Oslo alone, not ${seen()}`, 2000);
  await sendKeys({ press: 'ArrowLeft' });
  expect(document.activeElement === field('city'), `${ON}: the arrow is the field's`).to.equal(true);
  await sendKeys({ press: 'Escape' });
  expect(document.activeElement === table().rows[0].cells[2], `${ON}: the cell`).to.equal(true);
  await sendKeys({ press: 'ArrowLeft' });
  expect(document.activeElement === table().rows[0].cells[1], `${ON}: the grid's again`).to.equal(true);
});

it('a form\'s reset shows every row again (CONTROL: before, one was hidden), and Enter in the search sends nothing', async () => {
  await mount();
  let sent = 0;
  const form = holder.querySelector('form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    sent++;
  });
  field('all').focus();
  await sendKeys({ type: 'bo' });
  await sendKeys({ press: 'Enter' });
  await until(() => seen().join() === 'Bo', () => `${ON}: CONTROL, Bo alone, not ${seen()}`, 2000);
  form.reset();
  await until(() => seen().length === 3, () => `${ON}: all of them, not ${seen()}`, 2000);
  expect([field('all').value, sent], ON).to.deep.equal(['', 0]);
});

it('a checked row that goes stays checked, and gridfilter keeps "select all" of the rows that show', async () => {
  await mount();
  holder.addEventListener('gridfilter', () => syncSelection(table()));
  const [zoe, bo] = table().tBodies[0].querySelectorAll('input');
  const all = table().tHead.querySelector('input');
  bo.click();
  expect(all.indeterminate, `${ON}: CONTROL, some`).to.equal(true);
  field('all').focus();
  await sendKeys({ type: 'zo' });
  await until(() => seen().join() === 'Zoé', () => `${ON}: Zoé alone, not ${seen()}`, 2000);
  expect([bo.checked, all.indeterminate, all.checked], ON).to.deep.equal([true, false, false]);
  all.click();
  expect([zoe.checked, holder.querySelectorAll('tbody input:checked').length], ON).to.deep.equal([true, 2]);
});
