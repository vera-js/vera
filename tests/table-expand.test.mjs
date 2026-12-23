/**
 * **A row's detail rows in jsdom, through the real bundle**: what a press on the author's button shows and hides, what it says,
 * the events, and what is left to the page. Whether a hidden row has a box is tests/browser/table-expand.test.js's. Both builds.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
const { adopt, expand } = await load('vera-components/table');
const { document } = dom.window;

const warned = [];
const { warn } = console;
console.warn = (...args) => warned.push(args.join(' '));
const heard = [];
for (const type of ['beforetableexpand', 'tableexpand', 'beforetablesort', 'tablesort']) document.addEventListener(type, (event) => heard.push(event));
afterEach(() => {
  document.body.replaceChildren();
  warned.length = heard.length = 0;
});
test.after(() => {
  console.warn = warn;
  dom.window.close();
});

const types = () => heard.map((event) => event.type);
const BUTTON = '<button type="button" data-vera-part="expand" aria-expanded="false">Details</button>';
const DETAIL = '<tr data-vera-part="detail" hidden><td colspan="2">more</td></tr>';
const row = (name, details = DETAIL, button = BUTTON) => `<tr><td>${button}</td><td>${name}</td></tr>${details}`;
const place = (rows, into = document.body) => {
  into.innerHTML = `<table data-vera-table><thead><tr><th></th><th><button type="button" data-vera-part="sort">Name</button></th></tr></thead><tbody>${rows}</tbody></table>`;
  const table = into.querySelector('table');
  return { table, buttons: [...table.querySelectorAll('[data-vera-part="expand"]')], details: [...table.querySelectorAll('[data-vera-part="detail"]')] };
};
const hidden = (rows) => rows.map((each) => each.hidden);

test('a press shows the detail rows of its own row and says so, another hides them; each press asks, then tells', () => {
  const { table, buttons, details } = place(row('a', DETAIL + DETAIL) + row('b'));
  assert.deepEqual(hidden(details), [true, true, true], 'CONTROL: as written');
  buttons[0].click();
  assert.deepEqual(hidden(details), [false, false, true]);
  assert.equal(buttons[0].getAttribute('aria-expanded'), 'true');
  assert.deepEqual(buttons[0].getAttribute('aria-controls').split(' ').map((id) => document.getElementById(id)), details.slice(0, 2));
  assert.equal(buttons[1].getAttribute('aria-expanded'), 'false');
  assert.deepEqual(types(), ['beforetableexpand', 'tableexpand']);
  assert.equal(heard[0].target, table);
  assert.deepEqual([heard[1].detail.row, heard[1].detail.open], [table.tBodies[0].rows[0], true]);
  buttons[0].click();
  assert.deepEqual(hidden(details), [true, true, true]);
  assert.equal(buttons[0].getAttribute('aria-expanded'), 'false');
  assert.equal(heard[3].detail.open, false);
  assert.deepEqual(warned, []);
});

test('a detail row with an id keeps it', () => {
  const { buttons } = place(row('a', DETAIL.replace('<tr', '<tr id="mine"')));
  buttons[0].click();
  assert.equal(buttons[0].getAttribute('aria-controls'), 'mine');
});

test('canceling beforetableexpand leaves the row as it is and keeps the press (CONTROL: not canceled, it opens)', () => {
  const { table, buttons, details } = place(row('a'));
  const cancel = (event) => event.preventDefault();
  table.addEventListener('beforetableexpand', cancel);
  const press = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true });
  buttons[0].dispatchEvent(press);
  assert.deepEqual([details[0].hidden, buttons[0].getAttribute('aria-expanded'), press.defaultPrevented], [true, 'false', true]);
  assert.deepEqual(types(), ['beforetableexpand']);
  table.removeEventListener('beforetableexpand', cancel);
  buttons[0].click();
  assert.equal(details[0].hidden, false, 'CONTROL');
});

test('a detail row added as beforetableexpand asks is opened by that press', () => {
  const { table, buttons } = place(row('a', ''));
  table.addEventListener('beforetableexpand', ({ detail }) => detail.row.insertAdjacentHTML('afterend', DETAIL));
  buttons[0].click();
  assert.equal(table.querySelector('[data-vera-part="detail"]').hidden, false);
  assert.deepEqual(types(), ['beforetableexpand', 'tableexpand']);
});

test('with no detail row the press is the page\'s, and development says it once (CONTROL: with one it is taken)', () => {
  for (const details of ['', DETAIL]) {
    const { buttons } = place(row('a', details, '<a href="#a" data-vera-part="expand">Details</a>'));
    const presses = [1, 2].map(() => new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    for (const press of presses) buttons[0].dispatchEvent(press);
    assert.deepEqual(presses.map((press) => press.defaultPrevented), details === '' ? [false, false] : [true, true], details || 'none');
  }
  assert.deepEqual(types().filter((type) => type === 'tableexpand').length, 2, 'CONTROL alone');
  assert.equal(warned.filter((line) => line.includes('table-expand-no-detail')).length, isProduction ? 0 : 1, warned.join('\n'));
});

test('what is not a press: a disabled button, a modified press, an unmarked table (CONTROL: marked, it is)', () => {
  const { table, buttons, details } = place(row('a'));
  buttons[0].setAttribute('aria-disabled', 'true');
  buttons[0].click();
  buttons[0].removeAttribute('aria-disabled');
  buttons[0].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
  table.removeAttribute('data-vera-table');
  buttons[0].click();
  assert.deepEqual([details[0].hidden, types()], [true, []]);
  table.setAttribute('data-vera-table', '');
  buttons[0].click();
  assert.equal(details[0].hidden, false, 'CONTROL');
});

test('a plain table in a cell is the page\'s: its button opens nothing (CONTROL: marked, it does)', () => {
  const { table } = place(row('a'));
  table.tBodies[0].rows[0].cells[1].innerHTML = `<table><tbody>${row('x')}</tbody></table>`;
  const inner = table.querySelector('table');
  const press = () => inner.querySelector('button').click();
  press();
  assert.deepEqual([inner.querySelector('[data-vera-part="detail"]').hidden, types()], [true, []]);
  inner.setAttribute('data-vera-table', '');
  press();
  assert.equal(inner.querySelector('[data-vera-part="detail"]').hidden, false, 'CONTROL');
});

test('sorting takes an open detail row with its row, still open', () => {
  const { table, buttons } = place(row('b') + row('a'));
  buttons[0].click();
  table.querySelector('[data-vera-part="sort"]').click();
  const rows = [...table.tBodies[0].rows];
  assert.deepEqual(rows.map((each) => (each.cells[1]?.textContent ?? 'detail')), ['a', 'detail', 'b', 'detail']);
  assert.deepEqual([rows[1].hidden, rows[3].hidden], [true, false]);
});

test('focus on the button reads the row again (CONTROL: nothing watches it before)', () => {
  const { buttons, details } = place(row('a'));
  details[0].hidden = false;
  assert.equal(buttons[0].getAttribute('aria-expanded'), 'false', 'CONTROL');
  buttons[0].focus();
  assert.equal(buttons[0].getAttribute('aria-expanded'), 'true');
  assert.equal(document.getElementById(buttons[0].getAttribute('aria-controls')), details[0]);
});

test('expand() opens and closes from a script, answers whether there are details, and fires nothing', () => {
  const { table, buttons, details } = place(row('a') + row('b', ''));
  const [first, , second] = table.tBodies[0].rows;
  assert.equal(expand(first, true), true);
  assert.deepEqual([details[0].hidden, buttons[0].getAttribute('aria-expanded')], [false, 'true']);
  assert.equal(expand(first, true), true, 'open already');
  assert.equal(details[0].hidden, false);
  assert.equal(expand(first, false), true);
  assert.equal(details[0].hidden, true);
  assert.equal(expand(second, true), false);
  assert.deepEqual([types(), buttons[1].getAttribute('aria-expanded')], [[], 'false']);
});

test('in a shadow root a press is heard once, though the document hears it too', () => {
  const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  adopt(root);
  const { table, buttons, details } = place(row('a'), root);
  let asked = 0;
  table.addEventListener('beforetableexpand', () => asked++);
  buttons[0].click();
  assert.deepEqual([asked, details[0].hidden], [1, false]);
});
