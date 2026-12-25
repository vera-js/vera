/**
 * **The table in jsdom, through the real bundle**: what a press sorts by and how, what moves and how often, what is refused, and
 * the header's checkbox. Layout (the wrapper's overflow, sticky cells) is the browser rows'. Both builds.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
const { adopt, sort, syncSelection } = await load('vera-components/table');
const { document } = dom.window;

const warned = [];
const { warn } = console;
console.warn = (...args) => warned.push(args.join(' '));
const heard = [];
const hear = (event) => heard.push(event);
for (const type of ['beforetablesort', 'tablesort', 'tableselect']) document.addEventListener(type, hear);

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('lang');
  warned.length = heard.length = 0;
});
test.after(() => {
  console.warn = warn;
  dom.window.close();
});

const types = () => heard.map((event) => event.type);
const head = (name, attributes = '') => `<th ${attributes}><button type="button" data-vera-part="sort">${name}</button></th>`;
/** A table of names and values: the first cell names the row, the second (given as HTML) is what is sorted. */
const place = (values, { table = '', column = '', into = document.body } = {}) => {
  const rows = values.map((value, i) => `<tr><td>${String.fromCharCode(97 + i)}</td><td>${value}</td></tr>`).join('');
  into.innerHTML = `<table data-vera-table ${table}><thead><tr>${head('Name')}${head('Value', column)}</tr></thead><tbody>${rows}</tbody></table>`;
  const at = into.querySelector('table');
  return {
    table: at,
    headers: [...at.querySelectorAll('th')],
    press: (column = 1) => at.querySelectorAll('[data-vera-part="sort"]')[column].click(),
    order: () => [...at.tBodies].flatMap((body) => [...body.rows]).map((row) => row.cells[0].textContent).join(''),
  };
};

test('a press sorts ascending, the next one descending; aria-sort moves between columns; each press asks, then says', () => {
  const { table, headers, press, order } = place(['3', '1', '2']);
  assert.equal(order(), 'abc', 'CONTROL: as written');
  press();
  assert.equal(order(), 'bca');
  assert.equal(headers[1].getAttribute('aria-sort'), 'ascending');
  assert.deepEqual(types(), ['beforetablesort', 'tablesort']);
  assert.equal(heard[0].target, table);
  assert.deepEqual([heard[1].detail.header, heard[1].detail.direction], [headers[1], 'ascending']);
  press();
  assert.equal(order(), 'acb');
  assert.equal(headers[1].getAttribute('aria-sort'), 'descending');
  press(0);
  assert.equal(order(), 'abc');
  assert.equal(headers[0].getAttribute('aria-sort'), 'ascending');
  assert.equal(headers[1].hasAttribute('aria-sort'), false, 'removed, not "none"');
  assert.deepEqual(warned, []);
});

test('canceling beforetablesort stops everything (CONTROL: the same press not canceled sorts)', () => {
  const { headers, press, order, table } = place(['2', '1']);
  const cancel = (event) => event.preventDefault();
  table.addEventListener('beforetablesort', cancel);
  press();
  assert.equal(order(), 'ab');
  assert.equal(headers[1].hasAttribute('aria-sort'), false);
  assert.deepEqual(types(), ['beforetablesort']);
  table.removeEventListener('beforetablesort', cancel);
  press();
  assert.equal(order(), 'ba', 'CONTROL');
});

test('data-vera-sort="manual": the event is all that happens, and a submit button still submits; without it the page stays (CONTROL)', () => {
  const run = (table) => {
    const { press, order, headers, table: at } = place(['2', '1'], { table });
    const form = document.createElement('form');
    document.body.append(form);
    form.append(at);
    let sent = 0;
    form.addEventListener('submit', (event) => (event.preventDefault(), sent++));
    at.querySelectorAll('button')[1].type = 'submit';
    heard.length = 0;
    press();
    return [order(), headers[1].getAttribute('aria-sort'), types().join(), sent];
  };
  assert.deepEqual(run('data-vera-sort="manual"'), ['ab', null, 'beforetablesort', 1]);
  assert.deepEqual(run(''), ['ba', 'ascending', 'beforetablesort,tablesort', 0], 'CONTROL');
});

test('numbers and dates go by value, text by the language with numbers inside it in order; one cell that is neither makes the column text', () => {
  const sorted = (values) => {
    const { press, order } = place(values);
    press();
    return order();
  };
  assert.equal(sorted(['10', '9', '-1', '1.5']), 'cdba');
  assert.equal(sorted(['10', '9', '-1', 'n/a']).length, 4, 'a mixed column is sorted too');
  assert.equal(sorted(['Room 10', 'Room 9']), 'ba');
  /** A day with an offset is another moment than its text says: as text, b (09:00) would come first. */
  assert.equal(sorted(['2026-11-28T10:00+05:00', '2026-11-28T09:00Z']), 'ab');
  assert.equal(sorted(['2026-11-28T10:00Z', '2026-11-28T09:00Z']), 'ba', 'CONTROL: with one offset the text agrees');
});

test("the table's language orders text, through a shadow host (CONTROL: another language orders it the other way)", () => {
  const order = (lang) => {
    document.documentElement.lang = lang;
    const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    adopt(root);
    const at = place(['z', 'ä'], { into: root });
    at.press();
    return at.order();
  };
  assert.equal(order('sv'), 'ab', 'Swedish: ä comes after z');
  assert.equal(order('de'), 'ba', 'CONTROL: German');
  assert.equal(order('not a language').length, 2, 'a lang that is no tag is not an error');
});

test('a cell is sorted by data-vera-sort-value, else its only <data> or <time>, else its text', () => {
  const sorted = (values) => {
    const { press, order } = place(values);
    press();
    return order();
  };
  assert.equal(sorted(['$1,000', '$20']), 'ab', 'CONTROL: as text, 1 is before 20');
  assert.equal(sorted(['<data value="1000">$1,000</data>', '<data value="20">$20</data>']), 'ba');
  assert.equal(sorted(['<time datetime="2026-11-28">28 Nov</time>', '<time datetime="2026-02-03">3 Feb</time>']), 'ba');
  const { table, press, order } = place(['1', '2']);
  table.tBodies[0].rows[0].cells[1].setAttribute('data-vera-sort-value', '9');
  press();
  assert.equal(order(), 'ba', 'data-vera-sort-value comes first');
});

test('equal rows keep their order both ways, and empty cells are last both ways', () => {
  const { press, order } = place(['2', '', '1', '2', '1']);
  press();
  assert.equal(order(), 'ceadb');
  press();
  assert.equal(order(), 'adceb');
});

test('1,000 rows reversed: each row is inserted once at most, rows in place are not touched, and a marker after them stays last', () => {
  const { table, press } = place(Array.from({ length: 1000 }, (_, i) => String(1000 - i)));
  const [body] = table.tBodies;
  const marker = body.appendChild(document.createComment('end'));
  const { insertBefore } = body;
  const moved = new Map();
  body.insertBefore = function (row, before) {
    moved.set(row, (moved.get(row) ?? 0) + 1);
    return insertBefore.call(this, row, before);
  };
  press();
  assert.equal(body.rows[0].cells[1].textContent, '1');
  assert.ok(moved.size >= 999, `CONTROL: the rows moved (${moved.size})`);
  assert.equal(Math.max(...moved.values()), 1);
  assert.equal(body.lastChild, marker);
  moved.clear();
  sort(table.querySelectorAll('th')[1], 'ascending');
  assert.equal(moved.size, 0, 'sorted already');
});

test('each tbody is sorted on its own under its rowgroup header, and a detail row follows its row', () => {
  const { table, press, order } = place(['2', '1']);
  table.tBodies[0].rows[0].insertAdjacentHTML('afterend', '<tr data-vera-part="detail"><td colspan="2">+</td></tr>');
  table.insertAdjacentHTML('beforeend', '<tbody><tr><th scope="rowgroup" colspan="2">G</th></tr><tr><td>y</td><td>9</td></tr><tr><td>x</td><td>0</td></tr></tbody>');
  assert.equal(order(), 'a+bGyx', 'CONTROL');
  press();
  assert.equal(order(), 'ba+Gxy');
});

test('the column is the grid\'s: under a two-row header with spans, and past a colspan in a row', () => {
  document.body.innerHTML = `<table data-vera-table><thead>
    <tr><th rowspan="2">N</th><th colspan="2">Pair</th><th rowspan="2">Z</th></tr><tr>${head('One')}${head('Two')}</tr></thead>
    <tbody><tr><td>a</td><td>1</td><td>9</td><td></td></tr><tr><td>b</td><td>2</td><td>3</td><td></td></tr><tr><td colspan="2">c</td><td>5</td><td></td></tr></tbody></table>`;
  const order = () => [...document.querySelectorAll('tbody tr')].map((row) => row.cells[0].textContent).join('');
  document.querySelectorAll('button')[1].click();
  assert.equal(order(), 'bca', 'the third column: 3, 5, 9');
  document.querySelectorAll('button')[0].click();
  assert.equal(order()[0], 'a', 'CONTROL: the second column: 1, 2');
});

test('a rowspan in the body is refused, said once in development, and answered false (CONTROL: without it, sorted)', () => {
  const { table, headers, press, order } = place(['2', '1']);
  const cell = table.tBodies[0].rows[0].cells[0];
  cell.rowSpan = 2;
  press();
  press();
  assert.equal(order(), 'ab');
  assert.equal(sort(headers[1], 'ascending'), false);
  assert.equal(headers[1].hasAttribute('aria-sort'), false);
  assert.deepEqual([...new Set(types())], ['beforetablesort']);
  assert.equal(warned.filter((line) => line.includes('table-sort-rowspan')).length, isProduction ? 0 : 1, warned.join('\n'));
  cell.rowSpan = 1;
  heard.length = 0;
  assert.equal(sort(headers[1], 'ascending'), true);
  assert.equal(order(), 'ba', 'CONTROL');
  assert.deepEqual(types(), [], 'a script\'s own sort fires nothing');
});

test('a link in a header keeps its press where a rowspan refuses the sort (CONTROL: without the rowspan the press is taken)', () => {
  for (const span of ['', ' rowspan="2"']) {
    document.body.innerHTML = `<table data-vera-table><thead><tr><th><a href="#sorted" data-vera-part="sort">N</a></th></tr></thead><tbody><tr><td${span}>2</td></tr><tr><td>1</td></tr></tbody></table>`;
    const event = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true });
    document.querySelector('a').dispatchEvent(event);
    assert.equal(event.defaultPrevented, span === '', span || 'CONTROL');
  }
});

test('a page that sorts a rowspan table itself, by canceling beforetablesort, keeps the press', () => {
  document.body.innerHTML = '<table data-vera-table><thead><tr><th><a href="#sorted" data-vera-part="sort">N</a></th></tr></thead><tbody><tr><td rowspan="2">2</td></tr><tr><td>1</td></tr></tbody></table>';
  document.querySelector('table').addEventListener('beforetablesort', (event) => event.preventDefault());
  const event = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true });
  document.querySelector('a').dispatchEvent(event);
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(warned, []);
});

test('a day and a moment in one column are in order east and west of UTC, a day being its first moment', () => {
  const before = process.env.TZ;
  try {
    for (const [zone, offset] of [['Asia/Tokyo', -540], ['America/New_York', 300]]) {
      process.env.TZ = zone;
      assert.equal(new Date(2026, 10, 28).getTimezoneOffset(), offset, `CONTROL: ${zone} is in force`);
      const { press, order } = place(['2026-11-28', '2026-11-28T08:00', '2026-11-27T20:00', '2026-11']);
      press();
      assert.equal(order(), 'dcab', zone);
    }
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
});

test('sort() from a script keeps focus on a control in a row it moved', () => {
  const { table, headers, order } = place(['<button id="x" data-n>2</button>', '1']);
  const button = table.querySelector('#x');
  button.focus();
  assert.equal(document.activeElement, button, 'CONTROL');
  assert.equal(sort(headers[1], 'ascending'), true);
  assert.equal(order(), 'ba', 'CONTROL: the row moved');
  assert.equal(document.activeElement, button);
});

test('development says when a data-vera-numeric column was sorted as text (CONTROL: a column of plain numbers is not)', () => {
  const said = () => warned.filter((line) => line.includes('table-sort-not-numbers')).length;
  place(['1', '2'], { column: 'data-vera-numeric' }).press();
  assert.equal(said(), 0, 'CONTROL');
  place(['1,000', '2'], { column: 'data-vera-numeric' }).press();
  assert.equal(said(), isProduction ? 0 : 1);
});

test('what is not a sort press: another button, a disabled one, a modified press, an unmarked table (CONTROL: an icon in the button is)', () => {
  const { table, headers, press, order } = place(['2', '1']);
  const { MouseEvent } = dom.window;
  const button = headers[1].querySelector('button');
  headers[1].insertAdjacentHTML('beforeend', '<button type="button" id="filter">Filter</button>');
  headers[1].querySelector('#filter').click();
  button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, shiftKey: true }));
  button.setAttribute('aria-disabled', 'true');
  press();
  button.removeAttribute('aria-disabled');
  table.removeAttribute('data-vera-table');
  press();
  assert.equal(order(), 'ab');
  assert.deepEqual(types(), []);
  table.setAttribute('data-vera-table', '');
  const icon = button.appendChild(document.createElement('span')).attachShadow({ mode: 'open' }).appendChild(document.createElement('i'));
  icon.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
  assert.equal(order(), 'ba', 'CONTROL');
});

test('in a shadow root a press is heard once, though the document hears it too; a manual table asks once', () => {
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  adopt(root);
  adopt(root);
  const { press, table } = place(['2', '1'], { table: 'data-vera-sort="manual"', into: root });
  let asked = 0;
  table.addEventListener('beforetablesort', () => asked++);
  press();
  assert.equal(asked, 1);
});

const BOXES = (rows) =>
  `<table data-vera-table><thead><tr><th><input type="checkbox" data-vera-part="all-check"></th></tr></thead><tbody>${rows.map((attributes, i) => `<tr ${attributes.includes('hidden') ? 'hidden' : ''}><td><input type="checkbox" data-vera-part="row-check" value="${i}" ${attributes.replace('hidden', '')}></td></tr>`).join('')}</tbody></table>`;
const placeBoxes = (rows) => {
  document.body.innerHTML = `<form>${BOXES(rows)}</form>`;
  const all = document.querySelector('thead input');
  return { all, table: document.querySelector('table'), boxes: () => [...document.querySelectorAll('tbody input')], state: () => (all.indeterminate ? 'mixed' : all.checked ? 'all' : 'none') };
};

test("the header's checkbox is none, mixed and all as rows are pressed, and from mixed a press selects the rest", () => {
  const { all, boxes, state } = placeBoxes(['', '', '']);
  assert.equal(state(), 'none', 'CONTROL');
  boxes()[0].click();
  assert.equal(state(), 'mixed');
  assert.equal(all.checked, false);
  all.click();
  assert.deepEqual([state(), boxes().every((box) => box.checked)], ['all', true]);
  boxes()[1].click();
  assert.equal(state(), 'mixed');
  boxes()[1].click();
  assert.equal(state(), 'all');
  all.click();
  assert.deepEqual([state(), boxes().some((box) => box.checked)], ['none', false]);
  assert.deepEqual([...new Set(types())], ['tableselect']);
  assert.equal(heard.length, 5, 'one for each press');
});

test('select all leaves hidden rows and disabled boxes alone; tableselect names every checked box, a hidden one too (CONTROL: the others change)', () => {
  const { all, boxes, state } = placeBoxes(['', 'hidden', 'disabled', 'hidden checked', '']);
  all.click();
  assert.deepEqual(boxes().map((box) => box.checked), [true, false, false, true, true]);
  assert.equal(state(), 'all');
  assert.deepEqual(heard[0].detail.selected.map((box) => box.value), ['0', '3', '4']);
});

test("select all presses each box that differs, so the page hears a change for each and can cancel one; tableselect fires once", () => {
  document.body.innerHTML = BOXES(['', 'checked', '']);
  const table = document.querySelector('table');
  const boxes = [...table.querySelectorAll('[data-vera-part="row-check"]')];
  const changed = [];
  table.addEventListener('change', (event) => changed.push(event.target.value));
  boxes[2].addEventListener('click', (event) => event.preventDefault());
  const all = table.querySelector('[data-vera-part="all-check"]');
  all.click();
  assert.deepEqual(changed, ['on', '0'], 'the header box, then the one row box that was pressed and not canceled');
  assert.deepEqual(boxes.map((box) => box.checked), [true, true, false]);
  assert.deepEqual([all.checked, all.indeterminate], [false, true]);
  assert.deepEqual(types(), ['tableselect']);
});

test("a table in a cell has its own boxes: the outer header's box does not touch them (CONTROL: its own does)", () => {
  const { all, boxes } = placeBoxes(['', '']);
  boxes()[0].parentElement.insertAdjacentHTML('beforeend', BOXES(['']));
  const inner = document.querySelector('td table');
  all.click();
  assert.equal(inner.querySelector('tbody input').checked, false);
  inner.querySelector('thead input').click();
  assert.equal(inner.querySelector('tbody input').checked, true, 'CONTROL');
});

test('rows added by a script: a press on one counts, syncSelection reads them, and so does focus on the header\'s box', () => {
  const { all, table, boxes, state } = placeBoxes(['checked']);
  syncSelection(table);
  assert.equal(state(), 'all', 'CONTROL');
  const add = () => table.tBodies[0].insertAdjacentHTML('beforeend', '<tr><td><input type="checkbox" data-vera-part="row-check"></td></tr>');
  add();
  assert.equal(state(), 'all', 'CONTROL: nothing watches the rows');
  all.focus();
  assert.equal(state(), 'mixed');
  boxes()[1].click();
  assert.equal(state(), 'all');
  add();
  syncSelection(table);
  assert.equal(state(), 'mixed');
});

test("a form reset puts the header's box back in step", async () => {
  const { table, boxes, state } = placeBoxes(['checked', '']);
  syncSelection(table);
  boxes()[1].click();
  assert.equal(state(), 'all', 'CONTROL');
  document.querySelector('form').reset();
  await new Promise((resolve) => dom.window.setTimeout(resolve, 20));
  assert.equal(state(), 'mixed');
});

test("at a Tab a wrapper that scrolls gets its focus stop, role and name, and loses them when it no longer does; the author's own stay", () => {
  const wrapper = '<div data-vera-table-scroll><table data-vera-table><caption>Orders</caption></table></div>';
  document.body.innerHTML = `${wrapper}${wrapper.replace('scroll>', 'scroll tabindex="0" role="group">')}${wrapper}`;
  const boxes = [...document.querySelectorAll('[data-vera-table-scroll]')];
  /** jsdom lays nothing out: the widths are given. */
  let wide = true;
  for (const box of boxes.slice(0, 2)) Object.defineProperty(box, 'scrollWidth', { get: () => (wide ? 500 : 0) });
  const key = (name) => document.body.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true }));
  const attributes = (box) => box.getAttributeNames().sort().join(' ');
  key('a');
  assert.equal(attributes(boxes[0]), 'data-vera-table-scroll', 'CONTROL: another key reads nothing');
  key('Tab');
  assert.equal(attributes(boxes[0]), 'aria-labelledby data-vera-scrolls data-vera-table-scroll role tabindex');
  assert.equal(document.getElementById(boxes[0].getAttribute('aria-labelledby')).textContent, 'Orders');
  assert.equal(attributes(boxes[1]), 'data-vera-table-scroll role tabindex', "the author's");
  assert.equal(attributes(boxes[2]), 'data-vera-table-scroll', 'CONTROL: one that does not scroll');
  wide = false;
  boxes[0].focus();
  key('Tab');
  assert.equal(document.activeElement, boxes[0], 'never taken from under focus');
  boxes[0].blur();
  key('Tab');
  assert.equal(attributes(boxes[0]), 'data-vera-table-scroll');
  assert.equal(attributes(boxes[1]), 'data-vera-table-scroll role tabindex', "the author's stay");
});

test('in a shadow root the wrapper is read at a Tab pressed outside it, and one with no name gets no role and a warning', () => {
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  adopt(root);
  root.innerHTML = '<div data-vera-table-scroll><table data-vera-table></table></div>';
  const box = root.firstElementChild;
  Object.defineProperty(box, 'scrollWidth', { value: 500 });
  assert.equal(box.hasAttribute('tabindex'), false, 'CONTROL');
  for (let i = 0; i < 2; i++) document.body.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  assert.equal(box.getAttribute('tabindex'), '0');
  assert.equal(box.hasAttribute('role'), false);
  assert.equal(warned.filter((line) => line.includes('table-scroll-unnamed')).length, isProduction ? 0 : 1, warned.join('\n'));
});

/** Last: it imports the other entry, which listens in this document from then on. */
test("a column's handle is untouched by this entry alone: a focus, a press and a key write nothing (CONTROL: with the resize entry they do)", async () => {
  document.body.innerHTML =
    '<table data-vera-table><thead><tr><th>A<span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Width"></span></th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>';
  const table = document.querySelector('table');
  const handle = table.querySelector('span');
  /** jsdom lays nothing out: the width is given. */
  table.querySelector('th').getBoundingClientRect = () => ({ left: 0, right: 100, width: 100 });
  const written = table.outerHTML;
  const use = () => {
    handle.focus();
    handle.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, cancelable: true }));
    handle.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    handle.blur();
  };
  use();
  assert.equal(table.outerHTML, written);
  await load('vera-components/table/resize');
  use();
  assert.equal(handle.getAttribute('aria-valuenow'), '100', 'CONTROL');
});

test('a row marked empty is no data: a column of numbers stays one, and the row keeps its place, last or first (CONTROL: unmarked, it makes the column text)', () => {
  const EMPTY = '<tr data-vera-part="empty" hidden><td colspan="2">No orders</td></tr>';
  const ids = (table) => [...table.tBodies[0].rows].map((row) => (row.cells.length === 1 ? '-' : row.cells[0].textContent)).join('');
  for (const [where, ascending, descending] of [['beforeend', 'cba-', 'abc-'], ['afterbegin', '-cba', '-abc']]) {
    const { table, press } = place(['1.5', '1.25', '-5'], { column: 'data-vera-numeric' });
    table.tBodies[0].insertAdjacentHTML(where, EMPTY);
    press();
    assert.equal(ids(table), ascending, where);
    press();
    assert.equal(ids(table), descending, where);
    assert.deepEqual(warned, [], 'and the column is not blamed');
  }
  const { table, press } = place(['1.5', '1.25', '-5'], { column: 'data-vera-numeric' });
  table.tBodies[0].insertAdjacentHTML('beforeend', EMPTY.replace(' data-vera-part="empty"', ''));
  press();
  assert.notEqual(ids(table), 'cba-', 'CONTROL');
  assert.equal(warned.length, isProduction ? 0 : 1, 'CONTROL');
});
