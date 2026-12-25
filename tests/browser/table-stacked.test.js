/**
 * **`data-vera-stacked` in the engines**: which width stacks a table, what a cell shows, the headers that stay and the ones that are
 * clipped, sorting while stacked, and each table that must stay a table. No row reads the engine's accessibility tree: the
 * roles are read as written, and axe's rules. Headless: never time with it.
 */
import { expect } from '@esm-bundle/chai';
import { syncStacked } from '../../packages/components/table/dist/development/vera-table.js';
import { ON } from './engine.js';

const made = [];
afterEach(() => {
  for (const node of made.splice(0)) node.remove();
});
const HEAD = '<caption>Orders</caption><thead><tr><th scope="col"><button type="button" data-vera-part="sort">Name</button></th><th scope="col">Note</th><th scope="col" data-vera-numeric><button type="button" data-vera-part="sort">Total</button></th></tr></thead>';
const BODY = '<tbody><tr><th scope="row">Ada</th><td>first</td><td data-vera-numeric>9</td></tr><tr><th scope="row">Grace</th><td>second</td><td data-vera-numeric>1</td></tr></tbody>';
const table = (attributes = 'data-vera-stacked', body = BODY) => `<table data-vera-table ${attributes}>${HEAD}${body}</table>`;
const place = (markup, width = 320, wrapper = 'data-vera-table-scroll') => {
  const box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = `inline-size:${width}px;font:16px/1.25 sans-serif`;
  box.innerHTML = `<div ${wrapper}>${markup}</div>`;
  made.push(box);
  const at = box.querySelector('table');
  syncStacked(at);
  return { box, wrapper: box.firstElementChild, table: at, cells: () => [...at.tBodies[0].rows[0].cells] };
};
const style = (node, pseudo) => getComputedStyle(node, pseudo);
const rect = (node) => node.getBoundingClientRect();
const isStacked = (at) => style(at).display === 'block';

it('it is stacked below 30em of its wrapper and a table at 30em, whatever the screen', () => {
  const { box, table: at, cells } = place(table());
  expect(isStacked(at), `${ON}: at 320`).to.equal(true);
  const [first, second, third] = cells().map(rect);
  expect([second.top >= first.bottom, third.top >= second.bottom], `${ON}: a line each`).to.deep.equal([true, true]);
  expect([first.left, first.width], `${ON}: as wide as the wrapper`).to.deep.equal([rect(box).left, 320]);
  box.style.inlineSize = '479px';
  expect(isStacked(at), `${ON}: at 479`).to.equal(true);
  box.style.inlineSize = '480px';
  expect([at, at.tHead, at.tBodies[0], at.rows[0], cells()[0]].map((node) => style(node).display), `${ON}: at 480`).to.deep.equal(['table', 'table-header-group', 'table-row-group', 'table-row', 'table-cell']);
  expect(rect(cells()[1]).top, `${ON}: one line again`).to.equal(rect(cells()[0]).top);
});

it('a cell shows its column\'s name above its value, with empty alternative text; wide, none shows (CONTROL)', () => {
  const { box, cells } = place(table());
  const names = () => cells().map((cell) => style(cell, '::before').content);
  /** A computed `content` may be the text or still the attr() it comes from. */
  for (const [i, name] of ['Name', 'Note', 'Total'].entries()) {
    expect(cells()[i].getAttribute('data-vera-cell-label'), ON).to.equal(name);
    expect(names()[i], ON).to.match(new RegExp(`^(?:"${name}"|attr\\(data-vera-cell-label\\))`));
  }
  expect(names()[0], `${ON}: not read a second time`).to.match(/\/ ""$/);
  expect(style(cells()[2]).textAlign, `${ON}: a number lines up with its name`).to.equal('start');
  box.style.inlineSize = '600px';
  expect(names(), `${ON}: CONTROL`).to.deep.equal(['none', 'none', 'none']);
});

it('the headers that sort stay in one line and sort; the one that does not is clipped, still in the page', () => {
  const { table: at } = place(table());
  const [name, note, total] = at.tHead.rows[0].cells;
  expect(rect(total).top, `${ON}: one line`).to.equal(rect(name).top);
  expect(rect(name).width, `${ON}: CONTROL, shown`).to.be.above(20);
  expect([rect(note).width, style(note).display === 'none', style(note).visibility], ON).to.deep.equal([1, false, 'visible']);
  total.querySelector('button').click();
  expect([...at.tBodies[0].rows].map((row) => row.cells[0].textContent), ON).to.deep.equal(['Grace', 'Ada']);
  expect(style(total.querySelector('button'), '::after').backgroundImage, `${ON}: one triangle, up`).to.match(/^linear-gradient\(rgb.* 50%, rgba?\(0, 0, 0, 0\)/);
  expect(at.tBodies[0].rows[0].cells[2].getAttribute('data-vera-cell-label'), ON).to.equal('Total');
});

it('what stays a table: no data-vera-stacked, no wrapper, the look off, a grid, and a row that was not written yet (CONTROL: written, it stacks)', () => {
  const stays = {
    'no data-vera-stacked': place(table('')),
    'no wrapper': place(table(), 320, ''),
    'its own look off': place(table('data-vera-stacked data-vera-look="none"')),
    'a grid': place(table('data-vera-stacked role="grid"')),
  };
  for (const [what, { table: at }] of Object.entries(stays)) expect(style(at).display, `${ON}: ${what}`).to.equal('table');
  const { table: at } = place(table());
  expect(isStacked(at), `${ON}: CONTROL`).to.equal(true);
  at.tBodies[0].insertAdjacentHTML('beforeend', '<tr><th scope="row">Alan</th><td>third</td><td>4</td></tr>');
  expect(isStacked(at), `${ON}: a new row`).to.equal(false);
  syncStacked(at);
  expect(isStacked(at), `${ON}: CONTROL, written`).to.equal(true);
});

it('under an ancestor with the look off nothing is stacked (CONTROL: without it, it is)', () => {
  const { box, table: at, cells } = place(table());
  expect(isStacked(at), `${ON}: CONTROL`).to.equal(true);
  box.setAttribute('data-vera-look', 'none');
  expect([at, at.tHead, at.tBodies[0], at.rows[1], cells()[1]].map((node) => style(node).display), ON).to.deep.equal(['table', 'table-header-group', 'table-row-group', 'table-row', 'table-cell']);
  expect(style(cells()[1], '::before').content, ON).to.equal('none');
});

it('a hidden row, a hidden cell and a hidden table stay hidden while stacked (CONTROL: shown before)', () => {
  const { table: at, cells } = place(table());
  for (const node of [cells()[1], at.tBodies[0].rows[1], at.tBodies[0], at]) {
    expect(style(node).display, `${ON}: CONTROL, ${node.localName}`).to.equal('block');
    node.hidden = true;
    expect(style(node).display, `${ON}: ${node.localName}`).to.equal('none');
    node.hidden = false;
  }
});

it('nothing overflows a stacked table, so its wrapper is no stop for Tab; a sticky column does not stick (CONTROL: wide, it does)', () => {
  const { box, wrapper, table: at, cells } = place(table('data-vera-stacked data-vera-sticky="column" data-vera-borders="all"'));
  expect(wrapper.scrollWidth, ON).to.equal(wrapper.clientWidth);
  expect([style(cells()[0]).position, style(cells()[0]).borderInlineEndWidth, style(at).borderInlineStartWidth], ON).to.deep.equal(['static', '0px', '0px']);
  box.style.inlineSize = '600px';
  expect(style(cells()[0]).position, `${ON}: CONTROL`).to.equal('sticky');
});

it('axe finds nothing in a stacked table (CONTROL: it sees a row whose table is gone)', async () => {
  if (window.axe === undefined)
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/node_modules/axe-core/axe.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  const { box, table: at } = place(table());
  expect(isStacked(at), `${ON}: CONTROL, stacked`).to.equal(true);
  const found = async () => (await window.axe.run(box)).violations.map((violation) => violation.id);
  expect(await found(), ON).to.deep.equal([]);
  at.setAttribute('role', 'list');
  for (const section of [at.tHead, at.tBodies[0]]) section.setAttribute('role', 'listitem');
  expect(await found(), `${ON}: CONTROL`).to.include('aria-required-parent');
});
