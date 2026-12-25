/**
 * **The plain inline edit's script in jsdom, both builds**: what saves, what Escape puts back, a save that waits, the page's buttons, a reset, a mark taken off, a shadow root, the tag beside
 * it and the development lines. jsdom has no `execCommand`, so a value here comes back by the setter; undo, the caret and real presses are `tests/browser/inline-edit-plain.test.js`'s.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt } = await load('vera-components/inline-edit/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body>${markup}</body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const FIELD = '<input id="t" aria-label="T" value="old" data-vera-inline-edit>';
const saves = (document, listen = () => {}) => {
  const log = [];
  document.addEventListener('inlineeditsave', (event) => {
    log.push([event.target.id, event.detail.previous, event.detail.value]);
    listen(event);
  });
  return log;
};
const type = (field, value) => {
  field.focus();
  field.value = value;
  field.dispatchEvent(new field.ownerDocument.defaultView.InputEvent('input', { bubbles: true, composed: true }));
};
const key = (field, name, init = {}) => {
  const event = new field.ownerDocument.defaultView.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true, ...init });
  field.dispatchEvent(event);
  return event.defaultPrevented;
};

test('nothing is on a field at rest or after; Enter saves what the user changed, once, and leaving saves it too, unless the page said not', () => {
  const document = page(`${FIELD}<input id="off" aria-label="O" value="old" data-vera-inline-edit data-vera-save-on-blur="false"><textarea id="area" aria-label="A" data-vera-inline-edit>old</textarea>`);
  const [field, off] = document.querySelectorAll('input'), area = document.querySelector('textarea');
  const written = field.outerHTML;
  const log = saves(document);
  field.focus();
  assert.deepEqual([key(field, 'Enter'), log.length], [true, 0], 'nothing changed');
  type(field, 'one');
  key(field, 'Enter');
  key(field, 'Enter');
  assert.deepEqual(log.splice(0), [['t', 'old', 'one']]);
  type(field, 'two');
  field.blur();
  assert.deepEqual([log.splice(0), field.outerHTML], [[['t', 'one', 'two']], written]);
  type(off, 'three');
  off.blur();
  assert.deepEqual(log.splice(0), []);
  type(area, 'x');
  assert.equal(key(area, 'Enter'), false, 'a line');
  assert.equal(key(area, 'Enter', { ctrlKey: true }), true);
  assert.deepEqual(log, [['area', 'old', 'x']]);
});

test('Escape puts the last saved value back, and is left alone with nothing to put back; an invalid value is not saved', () => {
  const document = page(FIELD.replace('data-', 'required data-'));
  const field = document.querySelector('input');
  const log = saves(document);
  field.focus();
  assert.equal(key(field, 'Escape'), false, 'the dialog\'s');
  type(field, 'one');
  assert.deepEqual([key(field, 'Escape'), field.value], [true, 'old']);
  type(field, '');
  let invalid = 0;
  field.addEventListener('invalid', () => invalid++);
  key(field, 'Enter');
  assert.deepEqual([log, invalid, field.value], [[], 1, '']);
});

test('a save that waits is busy until then, one that fails says so until the next save or Escape, and one refused stays unsaved', async () => {
  let ends;
  const document = page(FIELD.replace('data-', 'data-vera-failed-label="Nope" data-'));
  const field = document.querySelector('input');
  let plan = (event) => event.detail.waitUntil(new Promise((...both) => { ends = both; }));
  const log = saves(document, (event) => plan(event));
  const state = () => [field.readOnly, field.getAttribute('aria-busy'), field.hasAttribute('data-vera-failed')];
  type(field, 'one');
  key(field, 'Enter');
  assert.deepEqual(state(), [true, 'true', false]);
  ends[1](new Error('no'));
  await task(400);
  assert.deepEqual(state(), [false, null, true]);
  assert.ok([...document.querySelectorAll('[data-vera-announce] > *')].some((line) => line.textContent === 'Nope'));
  assert.deepEqual([key(field, 'Escape'), field.value, state()], [true, 'old', [false, null, false]]);
  type(field, 'two');
  key(field, 'Enter');
  ends[0]();
  await task();
  assert.deepEqual(state(), [false, null, false]);
  plan = (event) => event.preventDefault();
  type(field, 'three');
  key(field, 'Enter');
  key(field, 'Escape');
  assert.deepEqual([field.value, log.length], ['two', 3]);
});

test('the page\'s buttons name the field: focus going to one is not leaving, a press that ends elsewhere is, and one the page refused does nothing', async () => {
  const button = (part) => `<button type="button" data-vera-part="${part}" aria-controls="t">${part}</button>`;
  const document = page(`${FIELD}${button('save')}${button('cancel')}<button type="button">other</button>`);
  const field = document.querySelector('input'), [save, cancel, other] = document.querySelectorAll('button');
  const log = saves(document);
  type(field, 'one');
  save.focus();
  assert.deepEqual(log, [], 'still in it');
  save.click();
  assert.deepEqual(log.splice(0), [['t', 'old', 'one']]);
  type(field, 'two');
  cancel.click();
  assert.deepEqual([field.value, log.length], ['one', 0]);
  type(field, 'three');
  save.addEventListener('click', (event) => event.preventDefault(), { once: true });
  save.click();
  assert.equal(log.length, 0);
  const { MouseEvent } = document.defaultView;
  save.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  field.blur();
  assert.equal(log.length, 0, 'the press is down');
  document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  await task();
  assert.deepEqual(log.splice(0), [['t', 'one', 'three']], 'let go elsewhere');
  type(field, 'four');
  other.focus();
  assert.deepEqual(log, [['t', 'three', 'four']], 'CONTROL');
});

test('whatever of the page\'s names the field by aria-controls belongs to it: focus or a press there saves nothing, leaving it for the rest of the page does (CONTROL: one that names nothing)', async () => {
  const document = page(`${FIELD}<button type="button" id="date" aria-controls="other t">Date</button><button type="button" id="none">N</button>`);
  const field = document.querySelector('input'), date = document.getElementById('date'), none = document.getElementById('none');
  const { MouseEvent } = document.defaultView;
  const log = saves(document);
  type(field, 'one');
  date.focus();
  assert.deepEqual(log, [], 'tabbed to');
  field.focus();
  assert.deepEqual(log, [], 'and back');
  date.focus();
  none.focus();
  assert.deepEqual(log.splice(0), [['t', 'old', 'one']], 'left from there');
  /** As Safari: a pressed button takes no focus. One that changes the text gives it back. */
  type(field, 'two');
  date.addEventListener('click', () => field.focus());
  const pressed = async (button) => {
    button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    field.blur();
    button.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    button.click();
    await task();
  };
  await pressed(date);
  assert.deepEqual([log, field.value], [[], 'two']);
  await pressed(none);
  assert.deepEqual(log.splice(0), [['t', 'one', 'two']], 'CONTROL');
});

test('a button that names its own menu, in a toolbar that names the field, belongs to the field (CONTROL: with no toolbar around it, not)', () => {
  const document = page(`${FIELD}<div role="toolbar" aria-controls="t"><button type="button" id="in" aria-controls="m" aria-haspopup="menu">Size</button></div><button type="button" id="out" aria-controls="m">Size</button><div id="m"></div>`);
  const field = document.querySelector('input');
  const log = saves(document);
  type(field, 'one');
  document.getElementById('in').focus();
  assert.deepEqual(log, []);
  document.getElementById('out').focus();
  assert.deepEqual(log.splice(0), [['t', 'old', 'one']]);
  type(field, 'two');
  document.getElementById('out').focus();
  assert.deepEqual(log, [['t', 'one', 'two']], 'CONTROL');
});

test('a reset makes its value the saved one, unless the page cancels it; a mark taken off is the end of it', async () => {
  const document = page(`<form>${FIELD}</form>`);
  const form = document.querySelector('form'), field = document.querySelector('input');
  const log = saves(document);
  type(field, 'one');
  key(field, 'Enter');
  form.reset();
  await task();
  type(field, 'two');
  key(field, 'Escape');
  assert.equal(field.value, 'old');
  type(field, 'three');
  form.addEventListener('reset', (event) => event.preventDefault(), { once: true });
  form.reset();
  await task();
  key(field, 'Escape');
  assert.equal(field.value, 'old', 'canceled, there was still something to put back');
  type(field, 'four');
  field.removeAttribute('data-vera-inline-edit');
  assert.deepEqual([key(field, 'Enter'), key(field, 'Escape')], [false, false]);
  field.blur();
  assert.equal(log.length, 1);
});

test('one that has the focus already is served, and a shadow root by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = FIELD;
  const [other, field] = [bare, adopted].map((root) => root.querySelector('input'));
  field.focus();
  adopt(adopted);
  adopt(adopted);
  const log = [];
  adopted.addEventListener('inlineeditsave', (event) => log.push(event.detail.value));
  field.value = 'one';
  field.dispatchEvent(new document.defaultView.InputEvent('input', { bubbles: true }));
  assert.deepEqual([key(field, 'Enter'), log], [true, ['one']]);
  type(other, 'one');
  assert.equal(key(other, 'Enter'), false);
});

test('development names what is wrong, once; production says nothing', async () => {
  codes();
  page(`<input data-vera-inline-edit><input type="date" aria-label="D" data-vera-inline-edit><p data-vera-inline-edit></p><form><input id="f" aria-label="F" data-vera-inline-edit><button data-vera-part="save" aria-controls="f">Save</button></form>${FIELD}`);
  await task();
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['inline-edit-no-name', 'inline-edit-wrong-element', 'inline-edit-wrong-element', 'inline-edit-submits']);
});

test('the tag serves its own field, and says once that it goes, with the markup to write in its place; production says nothing', async () => {
  const { window } = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true });
  for (const name of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[name] = window[name];
  const { flush } = await load('core');
  await load('vera-components/inline-edit');
  adopt(window.document);
  codes();
  window.document.body.innerHTML = '<vera-inline-edit save-on-blur="false"><input id="t" aria-label="T" value="old"></vera-inline-edit><vera-inline-edit><input aria-label="U"></vera-inline-edit>';
  flush();
  await task();
  const goes = said.splice(0);
  assert.equal(goes.length, isProduction ? 0 : 1, goes.join(' | '));
  if (!isProduction) assert.match(goes[0], /data-vera-inline-edit data-vera-save-on-blur="false"[^]*\(inline-edit-tag-goes\)/);
  const log = saves(window.document);
  const field = window.document.querySelector('input');
  type(field, 'one');
  key(field, 'Enter');
  assert.deepEqual(log, [['', 'old', 'one']], 'by the tag, once');
});
