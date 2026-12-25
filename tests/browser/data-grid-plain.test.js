/**
 * **The page's own table as a grid, in the three engines**: one added later served by the start of an animation, the open field over its cell with the tag's look, the browser's own Tab from the
 * field on to what follows the table, and a table that leaves the page with a cell open. The rest is the tag's rows (`data-grid.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/data-grid';
import '@vera-components/data-grid/plain';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/data-grid/dist/vera-data-grid.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let holder;
const TABLE = (mark) =>
  `<table ${mark} aria-label="T"><thead><tr><th data-vera-key="name">Name</th><th data-vera-key="total" data-vera-editable="number" style="width:120px">Total</th></tr></thead><tbody>${['Ada', 'Bo'].map((name, i) => `<tr data-vera-key="${i}"><th scope="row">${name}</th><td>${i}</td></tr>`).join('')}</tbody></table>`;
const mount = async (markup) => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = markup;
  await until(() => [...holder.querySelectorAll('table')].every((table) => table.getAttribute('role') === 'grid'), `${ON}: served`, 4000);
  return holder.querySelector('table');
};
afterEach(() => holder?.remove());
const box = () => holder.querySelector('[data-vera-part="editor"]');
const look = (node, names) => names.map((name) => `${name}:${getComputedStyle(node)[name]}`).join(';');

describe('the page\'s own data grid', () => {
  it('the open field lies over its cell and looks as the tag\'s does; so does the cell\'s ring', async () => {
    const read = async (markup) => {
      const table = await mount(markup);
      const cell = table.rows[1].cells[1];
      cell.click();
      /** By a key, so the ring shows. */
      await sendKeys({ press: 'ArrowDown' });
      await sendKeys({ press: 'ArrowUp' });
      const ring = look(cell, ['outlineStyle', 'outlineWidth', 'outlineColor', 'outlineOffset']);
      await sendKeys({ press: 'F2' });
      const [over, under] = [box(), cell].map((node) => node.getBoundingClientRect());
      const apart = ['left', 'top', 'width', 'height'].map((side) => Math.round(over[side] - under[side]));
      const out = [ring, apart.join(), look(box(), ['position', 'zIndex', 'boxSizing']), look(box().firstChild, ['borderTopWidth', 'borderTopColor', 'backgroundColor', 'paddingLeft', 'width'])];
      holder.remove();
      return out;
    };
    const tag = await read(`<vera-data-grid>${TABLE('').replaceAll('data-vera-', 'data-')}</vera-data-grid>`);
    expect(tag[1], `${ON}: CONTROL, over its cell`).to.equal('0,0,0,0');
    expect(tag[0], `${ON}: CONTROL, a ring`).to.match(/outlineStyle:solid/);
    expect(await read(TABLE('data-vera-data-grid')), ON).to.deep.equal(tag);
  });

  it('Tab in the last editable cell keeps the edit and goes on to what follows the table', async () => {
    const table = await mount(`${TABLE('data-vera-data-grid')}<button id="after">after</button><button id="last">last</button>`);
    const kept = [];
    table.addEventListener('celledit', ({ detail }) => kept.push([detail.key, detail.value]));
    table.rows[2].cells[1].click();
    await sendKeys({ type: '42' });
    expect(box()?.firstChild.value, `${ON}: every key in the field`).to.equal('42');
    await sendKeys({ press: 'Tab' });
    expect(document.activeElement.id, ON).to.equal('after');
    await until(() => box() === null, `${ON}: closed`, 2000);
    expect(kept, ON).to.deep.equal([['1', '42']]);
  });

  it('a table taken out with a cell open takes the field along', async () => {
    const table = await mount(TABLE('data-vera-data-grid'));
    const told = [];
    table.addEventListener('celleditcancel', ({ detail }) => told.push([detail.value, detail.reason]));
    table.rows[1].cells[1].click();
    await sendKeys({ type: '9' });
    expect(box() !== null, `${ON}: CONTROL, open`).to.equal(true);
    table.remove();
    await until(() => box() === null, `${ON}: the field went`, 2000);
    expect(told, ON).to.deep.equal([['9', 'disconnected']]);
  });
});
