/**
 * **A column's handle in a <vera-data-grid>, both through their real bundles in jsdom**: whose keys Left, Right, Home, End and Enter are, the one tab
 * stop, and the way in and out. jsdom lays nothing out, so each header's rect is a stub that reads the width its column was given; a real drag is
 * tests/browser/data-grid-resize.test.js's. Both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
const said = [];
/** But for the line that the tag goes away, which `data-grid.test.mjs` holds. */
console.warn = (...args) => String(args[0]).trim().endsWith('(data-grid-tag-goes)') || said.push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/data-grid');
await load('vera-components/table/resize');

const settle = async () => {
  for (let i = 0; i < 4; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
const HANDLE = '<span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Width"></span>';
let el;
let heard;
/** Three columns of 100: the first with a handle alone, the second with a sort button and one, the third with a button alone. */
const mount = async () => {
  doc.body.innerHTML =
    `<vera-data-grid><table data-vera-table aria-label="T"><thead><tr><th>A${HANDLE}</th><th><button type="button">B</button>${HANDLE}</th><th><button type="button">C</button></th></tr></thead>` +
    '<tbody><tr data-key="1"><td>1</td><td>2</td><td>3</td></tr></tbody></table></vera-data-grid>';
  el = doc.querySelector('vera-data-grid');
  const table = el.querySelector('table');
  for (const cell of table.tHead.rows[0].cells) {
    cell.style.cssText = 'padding:0;border:0';
    cell.getBoundingClientRect = () => ({ left: 0, right: parseFloat(cell.style.width) || 100, width: parseFloat(cell.style.width) || 100 });
  }
  table.getBoundingClientRect = () => ({ left: 0, right: 300, width: 300 });
  for (const handle of el.querySelectorAll('[role="separator"]')) handle.getBoundingClientRect = () => ({ left: 91, right: 100, width: 9 });
  heard = [];
  el.addEventListener('tableresize', ({ detail }) => heard.push(detail.width));
  said.length = 0;
  await settle();
};
const header = (at) => el.querySelector('table').tHead.rows[0].cells[at];
const handleOf = (at) => header(at).querySelector('[role="separator"]');
const to = (node) => node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const key = (name, init = {}) => !doc.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true, ...init }));
const stops = () => [...el.querySelectorAll('table [tabindex="0"]')];

test('a header with a handle alone has the focus itself, and the arrows go through it (CONTROL: a button alone has its cell\'s)', async () => {
  await mount();
  assert.deepEqual(stops(), [el.querySelector('td')], 'no handle is a tab stop');
  to(header(0));
  assert.equal(doc.activeElement, header(0));
  key('ArrowRight');
  assert.equal(doc.activeElement, header(1));
  key('ArrowRight');
  assert.equal(doc.activeElement, header(2).firstChild, 'CONTROL');
  key('Home');
  assert.equal(doc.activeElement, header(0));
  assert.deepEqual([heard, header(0).style.width], [[], ''], 'no width changed');
});

test('Enter goes in to the handle, whose keys are then its own; Escape goes back, and the arrows are the grid\'s again', async () => {
  await mount();
  to(header(0));
  assert.equal(key('Enter'), true);
  assert.equal(doc.activeElement, handleOf(0));
  assert.deepEqual(stops(), [handleOf(0)]);
  key('ArrowRight');
  key('ArrowRight', { shiftKey: true });
  assert.deepEqual([heard, doc.activeElement === handleOf(0)], [[110, 160], true]);
  key('Home');
  assert.equal(heard.at(-1), 40);
  key('ArrowDown');
  assert.equal(doc.activeElement, handleOf(0), 'Up and Down do not leave it');
  key('Enter');
  assert.equal(header(0).style.width, '', 'Enter gives the columns back');
  assert.equal(key('Escape'), true);
  assert.equal(doc.activeElement, header(0));
  const told = heard.length;
  key('ArrowRight');
  assert.deepEqual([heard.length, doc.activeElement === header(1)], [told, true]);
});

test('beside a sort button, Enter goes to the button, Tab to the handle and round, Escape out', async () => {
  await mount();
  to(header(1));
  key('F2');
  assert.equal(doc.activeElement, header(1).firstChild);
  assert.equal(key('Tab'), true);
  assert.equal(doc.activeElement, handleOf(1));
  key('ArrowLeft');
  assert.deepEqual(heard, [90]);
  key('Tab');
  assert.equal(doc.activeElement, header(1).firstChild);
  key('Escape');
  assert.equal(doc.activeElement, header(1));
});

test('left by the handle, the grid\'s tab stop is the header cell; taken out, each handle has its own tabindex again', async () => {
  await mount();
  to(header(0));
  key('Enter');
  doc.activeElement.blur();
  await settle();
  assert.deepEqual(stops(), [header(0)]);
  const handles = [handleOf(0), handleOf(1)];
  assert.deepEqual(handles.map((handle) => handle.getAttribute('tabindex')), ['-1', '-1'], 'CONTROL');
  el.remove();
  await settle();
  assert.deepEqual(handles.map((handle) => handle.getAttribute('tabindex')), ['0', '0']);
  assert.deepEqual(said, []);
});
