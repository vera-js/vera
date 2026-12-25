/**
 * **The page's own nested list with the mark, as a tree in jsdom, both builds**: the options under `data-vera-` names and changed later, the functions, a mark taken off, a shadow root, the
 * development line; and with `./plain-form` what a form reads, resets, asks for and locks. The keys and the drags are the tag's rows (`tree*.test.mjs`), over the same `serve.ts`; the
 * engines' own submit and the look are `tests/browser/tree-plain.test.js`'s.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { adopt, allowMoves, expand, filter, moveInto, rename } = await load('vera-components/tree/plain');
const { adopt: adoptForm } = await load('vera-components/tree/plain-form');
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const ITEMS = '<li id="src"><span>src</span><ul><li id="a" data-vera-value="a"><span>a.ts</span></li><li id="b" data-vera-value="b"><span>b.ts</span></li></ul></li><li id="lib" aria-expanded="false"><span>lib</span><ul><li id="c" data-vera-value="c"><span>c.ts</span></li></ul></li><li id="top" data-vera-value="top"><span>top</span></li>';
const LIST = (more = '', items = ITEMS) => `<ul data-vera-tree aria-label="Files" ${more}>${items}</ul>`;
const page = (markup, form = false) => {
  const { window } = new JSDOM(`<!doctype html><html lang="en"><body><form>${markup}<button id="send">Send</button></form></body></html>`, { url: 'https://app.example/', pretendToBeVisual: true });
  globalThis.MutationObserver = window.MutationObserver;
  adopt(window.document);
  if (form) adoptForm(window.document);
  return window.document;
};
const list = (document) => document.querySelector('[data-vera-tree]');
const at = (document, id) => document.getElementById(id);
const press = (node) => node.dispatchEvent(new (node.ownerDocument.defaultView.MouseEvent)('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
/** What a form reads. jsdom's constructor fires no `formdata`, so it is sent here. */
const sent = (document) => {
  const [form] = document.forms;
  const formData = new document.defaultView.FormData(form);
  form.dispatchEvent(Object.assign(new document.defaultView.Event('formdata', { bubbles: true }), { formData }));
  return [...formData].map((pair) => pair.join('='));
};
const chosen = (document, name = 'aria-selected') => [...document.querySelectorAll(`[${name}="true"]`)].map(({ id }) => id);

test('the list is the tree: the roles, the positions, one tab stop, a closed branch, and nothing written beside it', () => {
  const document = page(LIST());
  const ul = list(document);
  assert.deepEqual([ul.getAttribute('role'), ul.hasAttribute('data-vera-part'), ul.nextElementSibling.id], ['tree', false, 'send']);
  assert.deepEqual(['src', 'b', 'lib'].map((id) => ['aria-level', 'aria-posinset', 'aria-setsize', 'aria-expanded'].map((name) => at(document, id).getAttribute(name))), [['1', '1', '3', 'true'], ['2', '2', '2', null], ['1', '2', '3', 'false']]);
  assert.equal(document.querySelectorAll('[role="treeitem"][tabindex="0"]').length, 1);
  assert.deepEqual([at(document, 'c').parentElement.hasAttribute('hidden'), at(document, 'a').parentElement.hasAttribute('hidden')], [true, false]);
  press(at(document, 'lib').firstElementChild);
  assert.equal(at(document, 'lib').getAttribute('aria-expanded'), 'true');
});

test('the options are read under data-vera- names, and followed (CONTROL: the tag\'s own are not); "false" is none', async () => {
  const document = page(LIST('selection="multiple"'));
  assert.equal(at(document, 'a').hasAttribute('aria-selected'), false, 'CONTROL');
  list(document).setAttribute('data-vera-selection', 'multiple');
  await task();
  assert.deepEqual([at(document, 'a').getAttribute('aria-selected'), list(document).getAttribute('aria-multiselectable')], ['false', 'true']);
  press(at(document, 'a').firstElementChild);
  assert.deepEqual(chosen(document), ['a']);
  list(document).setAttribute('data-vera-selection', 'checkbox');
  await task();
  assert.deepEqual([at(document, 'a').hasAttribute('aria-selected'), at(document, 'a').getAttribute('aria-checked')], [false, 'false']);
  press(at(document, 'src').firstElementChild);
  assert.deepEqual(chosen(document, 'aria-checked'), ['src', 'a', 'b']);
  list(document).setAttribute('data-vera-selection', 'false');
  await task();
  assert.equal(document.querySelectorAll('[aria-checked],[aria-selected]').length, 0);
});

test('the functions, at once for a list just added: filter, expand, rename and moveInto, and allowMoves is asked of a person alone', async () => {
  const document = page('');
  document.forms[0].insertAdjacentHTML('afterbegin', LIST('data-vera-movable data-vera-renamable'));
  const ul = list(document);
  assert.equal(filter(ul, 'c.ts'), 1);
  assert.deepEqual([at(document, 'src').hidden, at(document, 'lib').hidden], [true, false]);
  filter(ul);
  assert.equal(at(document, 'src').hidden, false);
  assert.deepEqual([expand(ul, at(document, 'src'), false), expand(ul, at(document, 'src')), expand(ul, at(document, 'top'))], [true, true, false]);
  assert.equal(rename(ul, at(document, 'top')), true);
  assert.equal(ul.querySelector('[data-vera-part="rename"]').value, 'top');
  at(document, 'top').querySelector('input').dispatchEvent(new document.defaultView.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(ul.querySelector('[data-vera-part="rename"]'), null);
  const asked = [];
  allowMoves(ul, (to) => asked.push(to) < 0);
  assert.equal(moveInto(ul, [at(document, 'a')], at(document, 'lib')), true);
  await task();
  assert.deepEqual([at(document, 'a').parentElement === at(document, 'c').parentElement, at(document, 'a').getAttribute('aria-posinset'), asked.length], [true, '2', 0]);
});

test('its mark taken off, it is as the page wrote it but for what was chosen and closed since', async () => {
  const document = page(LIST('data-vera-selection="single" data-vera-movable'));
  const written = page(LIST('data-vera-selection="single" data-vera-movable').replace(' data-vera-tree', '')).querySelector('ul').outerHTML;
  list(document).removeAttribute('data-vera-tree');
  await task();
  assert.equal(document.querySelector('ul').outerHTML, written);
  const used = page(LIST('data-vera-selection="single"'));
  press(at(used, 'b').firstElementChild);
  expand(list(used), at(used, 'src'), false);
  list(used).removeAttribute('data-vera-tree');
  await task();
  assert.deepEqual([chosen(used), at(used, 'src').getAttribute('aria-expanded'), at(used, 'a').parentElement.hasAttribute('hidden')], [['b'], 'false', false]);
});

test('a shadow root is served by adopt(root) (CONTROL: with no adopt, not)', () => {
  const document = page('<p></p><p></p>');
  const [bare, adopted] = [...document.querySelectorAll('p')].map((host) => host.attachShadow({ mode: 'open' }));
  for (const root of [bare, adopted]) root.innerHTML = LIST();
  adopt(adopted);
  adopt(adopted);
  assert.deepEqual([bare, adopted].map((root) => root.firstChild.getAttribute('role')), [null, 'tree']);
});

test('a named one is a field: each chosen item by its value, the choice reset, and with no ./plain-form nothing (CONTROL)', async () => {
  const FIELD = LIST('data-vera-selection="multiple" data-vera-name="file"').replace('id="b"', 'id="b" aria-selected="true"');
  assert.deepEqual(sent(page(FIELD)), [], 'CONTROL');
  const document = page(FIELD, true);
  await task();
  assert.deepEqual(sent(document), ['file=b']);
  press(at(document, 'top').firstElementChild);
  assert.deepEqual(sent(document), ['file=top']);
  document.forms[0].reset();
  await task(20);
  assert.deepEqual([chosen(document), sent(document)], [['b'], ['file=b']]);
});

test('a required one holds the form until something is chosen, and says so after a press', async () => {
  const document = page(LIST('data-vera-selection="single" data-vera-name="file" data-vera-required data-vera-required-message="Pick a file"'), true);
  const [form] = document.forms;
  const control = () => document.querySelector('[data-vera-tree-required]');
  const line = () => document.querySelector('[data-vera-tree-error]');
  assert.deepEqual([form.checkValidity(), control().validationMessage, line()], [false, 'Pick a file', null]);
  at(document, 'send').addEventListener('click', (event) => event.preventDefault());
  press(at(document, 'send'));
  control().dispatchEvent(new document.defaultView.Event('invalid', { cancelable: true }));
  assert.deepEqual([line().textContent, list(document).getAttribute('aria-invalid')], ['Pick a file', 'true']);
  await task();
  assert.equal(document.activeElement.id, 'src');
  press(at(document, 'a').firstElementChild);
  assert.deepEqual([line(), form.checkValidity(), sent(document)], [null, true, ['file=a']]);
  list(document).removeAttribute('data-vera-required');
  await task();
  assert.equal(control(), null, 'our control goes with the rule');
});

test('in a fieldset turned off it sends nothing and lets nothing be chosen; turned on it does again', async () => {
  const document = page(`<fieldset disabled>${LIST('data-vera-selection="single" data-vera-name="file"').replace('id="b"', 'id="b" aria-selected="true"')}</fieldset>`, true);
  await task();
  press(at(document, 'a').firstElementChild);
  assert.deepEqual([sent(document), chosen(document), list(document).getAttribute('aria-disabled')], [[], ['b'], 'true']);
  document.querySelector('fieldset').disabled = false;
  await task();
  press(at(document, 'a').firstElementChild);
  assert.deepEqual([sent(document), list(document).hasAttribute('aria-disabled')], [['file=a'], false]);
});

test('development says a mark on what is no list, a list with no name and a value two items share; production says nothing', async () => {
  codes();
  page('<div data-vera-tree></div>');
  page(LIST().replace('aria-label="Files"', ''));
  const document = page(LIST('data-vera-selection="multiple" data-vera-name="file"').replace('data-vera-value="b"', 'data-vera-value="a"'), true);
  await task();
  sent(document);
  assert.deepEqual(codes(), isProduction ? [] : ['tree-no-list', 'tree-no-label', 'tree-value-twice']);
});
