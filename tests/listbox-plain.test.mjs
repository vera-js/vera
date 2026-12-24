/**
 * **The page's own list with the mark, as a listbox in jsdom, both builds**: the controls stay the value and stay required, the options under `data-vera-` names, a fieldset around it turned off and
 * on, what a blocked submit shows and when it goes, a quiet `checkValidity()`, a mark taken off, a list that left the page, a shadow root and the development lines. The keys are the tag's rows
 * (`listbox.test.mjs`), over the same `serve.ts`; the engines' own submit and the look are `tests/browser/listbox-plain.test.js`'s.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt, checkValidity, reportValidity } = await load('vera-components/listbox/plain');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const row = (type, name) => (value, more = '') => `<li><label><input type="${type}" name="${name}" value="${value}" ${more}> ${value}</label></li>`;
const box = row('checkbox', 'to');
const LIST = (more = '', rows = box('ann') + box('ben') + box('cy')) => `<ul data-vera-listbox aria-label="L" ${more}>${rows}</ul>`;
const page = (markup) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body><form>${markup}<button id="send">Send</button></form></body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  return window.document;
};
const list = (document) => document.querySelector('[data-vera-listbox]');
const inputs = (document) => [...document.querySelectorAll('input')];
const press = (node) => node.dispatchEvent(new (node.ownerDocument.defaultView.MouseEvent)('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
const key = (document, name) => document.activeElement.dispatchEvent(new document.defaultView.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true }));
const told = (document) => [...document.querySelectorAll('[role="option"][aria-selected="true"]')].map((each) => each.textContent.trim());
const line = (document) => document.querySelector('[data-vera-listbox-error]');
/** What an engine does at a submit: each invalid control is told. */
const invalid = (document) => inputs(document).filter((input) => input.willValidate && !input.validity.valid).map((input) => {
  const event = new document.defaultView.Event('invalid', { cancelable: true });
  input.dispatchEvent(event);
  return event.defaultPrevented;
});
/** The press, and in the same task what the engine then does. */
const submit = (document) => {
  document.getElementById('send').addEventListener('click', (event) => event.preventDefault(), { once: true });
  press(document.getElementById('send'));
  return invalid(document);
};

test('the list is the listbox: a press chooses by the control, an arrow moves, and nothing is written beside it', () => {
  const document = page(LIST());
  const ul = list(document);
  assert.deepEqual([ul.getAttribute('role'), ul.getAttribute('aria-multiselectable'), ul.hasAttribute('data-vera-part')], ['listbox', 'true', false]);
  assert.deepEqual(inputs(document).map((input) => input.hidden), [true, true, true]);
  press(ul.children[1]);
  assert.deepEqual([inputs(document).map((input) => input.checked), told(document)], [[false, true, false], ['ben']]);
  key(document, 'ArrowDown');
  assert.equal(document.activeElement, ul.children[2]);
  assert.equal(ul.nextElementSibling.id, 'send');
});

test('the options are read under data-vera- names (CONTROL: the tag\'s own are not); "false" is off', async () => {
  const document = page(LIST('data-vera-selection="multiple" selection="single"', '<li>a</li><li>b</li>'));
  assert.equal(list(document).getAttribute('aria-multiselectable'), 'true');
  const off = page(LIST('data-vera-disabled="false"'));
  assert.equal(inputs(off)[0].disabled, false);
  list(off).setAttribute('data-vera-disabled', '');
  await task();
  assert.deepEqual([inputs(off)[0].disabled, list(off).getAttribute('aria-disabled')], [true, 'true']);
  assert.equal(page(LIST('disabled')).querySelector('input').disabled, false);
});

test('a fieldset around it that is turned off and on is followed', async () => {
  const document = page(`<fieldset>${LIST()}</fieldset>`);
  const set = document.querySelector('fieldset');
  const stops = () => document.querySelectorAll('[role="option"][tabindex="0"]').length;
  assert.equal(stops(), 1, 'CONTROL');
  set.disabled = true;
  await task();
  assert.deepEqual([list(document).getAttribute('aria-disabled'), stops()], ['true', 0]);
  set.disabled = false;
  await task();
  assert.deepEqual([list(document).hasAttribute('aria-disabled'), stops()], [false, 1]);
});

test('a blocked submit: the control\'s own message in a line after the list, linked, and the focus on the list; the first choice takes all of it away', async () => {
  const document = page(LIST('data-vera-required data-vera-required-message="Pick one" aria-describedby="hint"'));
  const ul = list(document);
  assert.equal(inputs(document)[0].validationMessage, 'Pick one');
  assert.deepEqual(submit(document), [true], 'answered');
  assert.deepEqual([line(document).textContent, line(document).getAttribute('role'), ul.nextElementSibling === line(document)], ['Pick one', 'alert', true]);
  assert.deepEqual([ul.getAttribute('aria-describedby'), ul.getAttribute('aria-invalid')], [`hint ${line(document).id}`, 'true']);
  await task();
  assert.equal(document.activeElement, ul.children[0]);
  press(ul.children[1]);
  assert.deepEqual([line(document), ul.getAttribute('aria-describedby'), ul.hasAttribute('aria-invalid'), document.forms[0].checkValidity()], [null, 'hint', false, true]);
});

test('a quiet check is quiet: nothing is shown and nothing answered; reportValidity(list) shows it', async () => {
  const document = page(LIST('data-vera-required'));
  assert.equal(document.forms[0].checkValidity(), false);
  assert.deepEqual([line(document), invalid(document)], [null, [false]]);
  assert.equal(checkValidity(list(document)), false);
  assert.equal(line(document), null);
  assert.equal(reportValidity(list(document)), false);
  assert.equal(line(document).textContent, inputs(document)[0].validationMessage);
  /** A value a script wrote raises no event: the functions read it. */
  inputs(document)[1].checked = true;
  assert.deepEqual([checkValidity(list(document)), reportValidity(list(document)), line(document)], [true, true, null]);
});

test('something else first in the form keeps the focus; what the page answered before is left to it; two lists each have their line', async () => {
  const document = page(`<input id="name" required>${LIST('data-vera-required')}${LIST('data-vera-required')}`);
  document.getElementById('name').focus();
  submit(document);
  await task();
  assert.deepEqual([document.activeElement.id, document.querySelectorAll('[data-vera-listbox-error]').length], ['name', 2]);
  const answered = page(LIST('data-vera-required'));
  answered.addEventListener('invalid', (event) => event.preventDefault(), true);
  submit(answered);
  await task();
  assert.deepEqual([line(answered), answered.activeElement === answered.body], [null, true]);
});

test('the controls\' own required stays on them and is the browser\'s: each checkbox, and one radio of a name', () => {
  const document = page(LIST('', box('ann', 'required') + box('ben')));
  assert.deepEqual([inputs(document)[0].required, inputs(document)[0].validity.valueMissing, inputs(document)[0].validity.customError], [true, true, false]);
  submit(document);
  assert.equal(line(document).textContent, inputs(document)[0].validationMessage);
  const radios = page(LIST('', ['a', 'b'].map((value) => row('radio', 'one')(value, 'required')).join('')));
  assert.equal(list(radios).getAttribute('aria-required'), 'true');
  press(list(radios).children[1]);
  assert.equal(radios.forms[0].checkValidity(), true);
});

test('a reset takes the line away', async () => {
  const document = page(LIST('data-vera-required'));
  submit(document);
  assert.notEqual(line(document), null, 'CONTROL');
  document.forms[0].reset();
  await task(20);
  assert.deepEqual([line(document), list(document).hasAttribute('aria-invalid')], [null, false]);
});

test('its mark taken off while the line stands, it is as the page wrote it, and the form asks nothing of ours', async () => {
  const document = page(LIST('data-vera-required'));
  const written = page(LIST('data-vera-required').replace(' data-vera-listbox', '')).querySelector('ul').outerHTML;
  submit(document);
  list(document).removeAttribute('data-vera-listbox');
  await task();
  assert.equal(document.querySelector('ul').outerHTML, written);
  assert.deepEqual([line(document), document.forms[0].checkValidity()], [null, true]);
});

test('one that left the page lets the page go at the next thing it hears, and is served anew if it comes back', () => {
  const document = page(LIST());
  const ul = list(document);
  ul.remove();
  assert.equal(ul.getAttribute('role'), 'listbox', 'CONTROL: nothing said so');
  document.defaultView.dispatchEvent(new document.defaultView.Event('pageshow'));
  assert.equal(ul.hasAttribute('role'), false);
  document.forms[0].prepend(ul);
  ul.dispatchEvent(new document.defaultView.Event('pointerdown', { bubbles: true }));
  assert.equal(ul.getAttribute('role'), 'listbox');
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = LIST();
  adopt(adopted);
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => root.firstChild.getAttribute('role')), [null, 'listbox']);
});

test('development says a mark on what is no list and a list with no name; production says nothing', async () => {
  codes();
  page(LIST());
  page('<div data-vera-listbox></div>');
  page(LIST().replace('aria-label="L"', ''));
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['listbox-no-list', 'listbox-no-label']);
});
