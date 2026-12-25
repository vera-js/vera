/**
 * **<vera-data-grid>'s rows filtered, through the built `./filter` bundle in jsdom**: what a text finds, a column's own field, detail and heading rows, what
 * the page hid, "nothing found", rows that come, the grid's stop and an open edit, what is said, and what is given back. Real keys and a real reset
 * are tests/browser/data-grid-filter.test.js's. Both builds. The entries' order is tests/data-grid-package.test.mjs's.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
const said = [];
/** But for the line that the tag goes away, which `data-grid.test.mjs` holds. */
console.warn = (...args) => String(args[0]).trim().endsWith('(data-grid-tag-goes)') || said.push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/data-grid/filter');

const settle = async () => {
  for (let i = 0; i < 4; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
const SEARCH = '<input id="all" type="search" data-vera-part="search">';
const row = (key, name, city, more = '') => `<tr id="r${key}" data-key="${key}"${more}><td>${name}</td><td>${city}</td></tr>`;
const ROWS = row(1, 'Zoé Martin', 'Lyon') + row(2, 'Bo Lind', 'Oslo') + row(3, 'Ada Lyons', 'London');
const HEAD = '<tr><th data-key="name" data-editable>Name</th><th data-key="city">City</th></tr>';
let el;
let counts;
const mount = async ({ rows = `<tbody>${ROWS}</tbody>`, head = HEAD, before = SEARCH, after = '', attributes = '' } = {}) => {
  doc.body.innerHTML = `<vera-data-grid ${attributes}>${before}<table aria-label="T"><thead>${head}</thead>${rows}</table>${after}</vera-data-grid>`;
  el = doc.querySelector('vera-data-grid');
  counts = [];
  el.addEventListener('gridfilter', ({ detail }) => counts.push(detail.count));
  said.length = 0;
  await settle();
};
const type = (text, field = doc.querySelector('#all')) => {
  field.value = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
};
const showing = () => [...el.querySelectorAll('tbody > tr')].filter((each) => !each.hidden).map((each) => each.id);

test('each word, in any order, capitals and accents aside, over all the cells of a row; emptied, all show (CONTROL)', async () => {
  await mount();
  assert.deepEqual(showing(), ['r1', 'r2', 'r3'], 'CONTROL');
  for (const [text, ids] of [['lyon', ['r1', 'r3']], ['LYON zoe', ['r1']], ['o', ['r1', 'r2', 'r3']], ['  ', ['r1', 'r2', 'r3']], ['martinlyon', []], ['x', []], ['', ['r1', 'r2', 'r3']]]) {
    type(text);
    assert.deepEqual([text, ...showing()], [text, ...ids]);
  }
  assert.deepEqual(counts, [2, 1, 3, 3, 0, 0, 3]);
  assert.deepEqual([...el.querySelectorAll('tr')].filter((each) => each.hasAttribute('hidden')), [], 'nothing is left on them');
  assert.deepEqual(said, []);
});

test('the letters are folded in the field\'s language: a Turkish "I" is not an "i" (CONTROL: in English it is)', async () => {
  const rows = `<tbody>${row(1, 'Isparta', 'a')}${row(2, 'izmir', 'b')}</tbody>`;
  await mount({ rows });
  type('IZ');
  assert.deepEqual(showing(), ['r2'], 'CONTROL');
  await mount({ rows, before: SEARCH.replace('<input', '<input lang="tr"') });
  type('IZ');
  assert.deepEqual(showing(), []);
  type('İZ');
  assert.deepEqual(showing(), ['r2']);
});

test('a field in a header is of its column alone, and narrows with the other', async () => {
  await mount({ head: '<tr><th>Name</th><th>City <input id="city" data-vera-part="search"></th></tr>' });
  const city = doc.querySelector('#city');
  type('lyon', city);
  assert.deepEqual(showing(), ['r1'], 'not Ada Lyons');
  type('ada');
  assert.deepEqual(showing(), []);
  type('', city);
  assert.deepEqual(showing(), ['r3']);
});

test('a row the page hid stays hidden and is not counted; a hidden column is not searched', async () => {
  await mount({ rows: `<tbody>${row(1, 'Ada', 'Lyon', ' hidden')}${row(2, 'Ada', 'Oslo')}</tbody>` });
  type('ada');
  assert.deepEqual([showing(), counts], [['r2'], [1]]);
  type('');
  assert.deepEqual(showing(), ['r2']);
  for (const each of el.querySelectorAll('tr')) each.cells[1].hidden = true;
  type('oslo');
  assert.deepEqual(showing(), []);
});

test('detail rows go and come with their row, a closed one still closed; a group\'s heading goes with the last of its rows', async () => {
  const detail = (id, more = '') => `<tr id="${id}" data-vera-part="detail"${more}><td colspan="2">secret</td></tr>`;
  await mount({
    rows: `<tbody><tr id="g1"><th scope="rowgroup" colspan="2">First</th></tr>${row(1, 'Ada', 'Lyon')}${detail('d1')}${row(2, 'Bo', 'Oslo')}${detail('d2', ' hidden')}</tbody><tbody><tr id="g2"><th scope="rowgroup" colspan="2">Second</th></tr>${row(3, 'Cy', 'Rome')}</tbody>`,
  });
  type('bo');
  assert.deepEqual(showing(), ['g1', 'r2']);
  type('ada');
  assert.deepEqual([showing(), counts.at(-1)], [['g1', 'r1', 'd1'], 1]);
  type('secret');
  assert.deepEqual(showing(), [], 'details are not searched');
  type('');
  assert.deepEqual(showing(), ['g1', 'r1', 'd1', 'r2', 'g2', 'r3']);
});

test('"nothing found" is the page\'s own, a row or not, and shows only then', async () => {
  await mount({ rows: `<tbody>${ROWS}<tr id="none" data-vera-part="empty" hidden><td colspan="2">Nobody</td></tr></tbody>`, after: '<p data-vera-part="empty" hidden>Nobody</p>' });
  const note = el.querySelector('p');
  type('nobody');
  assert.deepEqual([showing(), note.hidden, counts], [['none'], false, [0]], 'its own words are not searched');
  type('ada');
  assert.deepEqual([showing(), note.hidden], [['r3'], true]);
});

test('rows that come while something is typed are searched, and what goes is given back; a changed cell is left until the next letter', async () => {
  await mount();
  type('lyon');
  el.querySelector('tbody').insertAdjacentHTML('beforeend', row(4, 'Eve', 'Rome') + row(5, 'Flo', 'Lyon'));
  const gone = doc.querySelector('#r2');
  gone.remove();
  assert.equal(gone.hidden, true, 'CONTROL');
  await settle();
  assert.deepEqual([showing(), gone.hidden], [['r1', 'r3', 'r5'], false]);
  doc.querySelector('#r5').cells[1].textContent = 'Paris';
  await settle();
  assert.deepEqual(showing(), ['r1', 'r3', 'r5']);
  type('lyo');
  assert.deepEqual(showing(), ['r1', 'r3']);
});

test('the tab stop goes on to a row that shows; an open edit whose row goes is told, never kept in another', async () => {
  await mount();
  const cell = (id) => doc.querySelector(`#${id}`).cells[0];
  cell('r2').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(cell('r2').getAttribute('tabindex'), '0', 'CONTROL');
  type('lyon');
  await settle();
  assert.deepEqual([...el.querySelectorAll('table [tabindex="0"]')], [cell('r3')]);
  const log = [];
  for (const kind of ['celledit', 'celleditcancel']) el.addEventListener(kind, ({ detail }) => log.push([kind, detail.key, detail.value]));
  cell('r1').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
  el.querySelector('[data-vera-part="editor"] > input').value = 'Zed';
  /** With no focus moved, as a script types. */
  type('ada');
  await settle();
  assert.deepEqual(log, [['celleditcancel', '1', 'Zed']]);
});

test('the count is said once typing rests, once, in the page\'s words (CONTROL: not while it goes on)', async () => {
  await mount({ attributes: 'count-label-one="{count} Person" count-label="{count} Personen" empty-label="Niemand"' });
  const heard = () => [...doc.querySelectorAll('[data-vera-announce] > *')].map((each) => each.textContent);
  const wait = async (text) => {
    for (let i = 0; i < 300 && heard().at(-1) !== text; i++) await new Promise((resolve) => setTimeout(resolve, 10));
    return heard();
  };
  type('l');
  type('ly');
  await settle();
  assert.deepEqual(heard(), [], 'CONTROL');
  assert.deepEqual(await wait('2 Personen'), ['2 Personen']);
  type('zoe');
  assert.deepEqual(await wait('1 Person'), ['1 Person'], 'one message at a time');
  type('zzz');
  assert.deepEqual(await wait('Niemand'), ['Niemand']);
});

test('a served value filters at once; the element taken out, every row is as it was; no field, no work', async () => {
  await mount({ before: SEARCH.replace('<input', '<input value="ada"') });
  assert.deepEqual(showing(), ['r3']);
  const rows = [...el.querySelectorAll('tbody > tr')];
  el.remove();
  await settle();
  assert.deepEqual(rows.map((each) => each.hasAttribute('hidden')), [false, false, false]);
  await mount({ before: '<input id="all">' });
  type('ada');
  assert.deepEqual([showing(), counts], [['r1', 'r2', 'r3'], []]);
});

test('Enter in a search sends no form (CONTROL: another key is the field\'s)', async () => {
  await mount();
  const press = (key) => !doc.querySelector('#all').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  assert.deepEqual([press('Enter'), press('a')], [true, false]);
});

test('a filtered grid sorts by value, and its "nothing found" row stays last and shows only then', async () => {
  await load('vera-components/table');
  await mount({
    head: '<tr><th data-key="name">Name</th><th data-key="size" data-vera-numeric><button type="button" data-vera-part="sort">Size</button></th></tr>',
    rows: `<tbody>${row(1, 'Ada', '1.5')}${row(2, 'Bo', '1.25')}${row(3, 'Cy', '-5')}<tr id="none" data-vera-part="empty" hidden><td colspan="2">Nobody</td></tr></tbody>`,
  });
  el.querySelector('table').setAttribute('data-vera-table', '');
  const ids = () => [...el.querySelectorAll('tbody > tr')].map((each) => each.id);
  const sort = async () => {
    el.querySelector('[data-vera-part="sort"]').click();
    await settle();
  };
  assert.deepEqual(ids(), ['r1', 'r2', 'r3', 'none'], 'CONTROL: as written');
  await sort();
  assert.deepEqual([ids(), showing()], [['r3', 'r2', 'r1', 'none'], ['r3', 'r2', 'r1']]);
  type('zzz');
  await sort();
  assert.deepEqual([ids(), showing()], [['r1', 'r2', 'r3', 'none'], ['none']]);
  type('');
  assert.deepEqual([showing(), said], [['r1', 'r2', 'r3'], []]);
});
