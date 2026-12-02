/**
 * **<vera-transfer-list> over the author's two lists**, through its built bundle in jsdom, both builds: an entry for each ticked
 * row, what the form has and in which order, reset, a refused choice, the remove button and focus, the author's template,
 * a disabled row, rows that come and go, what is said, and what is given back. `<vera-listbox>` and
 * `<vera-sortable-list>` around the lists are the browser's rows (`tests/browser/transfer-list.test.js`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const warned = [];
console.warn = (...args) => warned.push(String(args[0]));
console.error = (...args) => warned.push(String(args[0]));
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];

const { flush } = await load('core');
await load('vera-components/transfer-list');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const settle = async () => {
  flush();
  await wait(5);
  flush();
};
const row = (value, name, more = '') => `<li><label><input type="checkbox" name="cols" value="${value}"${more}> ${name}</label></li>`;
const ROWS = row('name', 'Name', ' checked') + row('size', 'Size') + row('date', 'Date');
let host;
let form;
const mount = async (rows = ROWS, { attributes = '', more = '', chosen = '<ol data-vera-part="chosen"></ol>' } = {}) => {
  document.body.innerHTML = '';
  await settle();
  warned.length = 0;
  document.body.innerHTML = `<form><vera-transfer-list ${attributes}>${more}<ul>${rows}</ul>${chosen}</vera-transfer-list></form>`;
  form = document.querySelector('form');
  host = document.querySelector('vera-transfer-list');
  await settle();
};
const box = (value) => [...host.querySelectorAll('input[type="checkbox"]')].find((each) => each.value === value);
const entries = () => [...host.querySelectorAll('[data-vera-part="chosen"] > li')];
const data = () => new win.FormData(form).getAll('cols');
const labels = () => entries().map((entry) => entry.querySelector('[data-vera-part="label"]')?.textContent);

test('a ticked row has an entry at the end, an unticked one has none, and the form has each value once, in their order', async () => {
  await mount();
  assert.deepEqual([labels(), data()], [['Name'], ['name']]);
  box('date').click();
  box('size').click();
  assert.deepEqual([labels(), data()], [['Name', 'Date', 'Size'], ['name', 'date', 'size']]);
  /** As a sortable list moves one. */
  entries()[0].parentElement.append(entries()[0]);
  await settle();
  assert.deepEqual(data(), ['date', 'size', 'name']);
  box('size').click();
  assert.deepEqual(data(), ['date', 'name'], 'the others keep their place');
  assert.deepEqual(warned, []);
});

test('it starts in data-place order, those with none after, and a reset goes back to it (CONTROL: a canceled reset does not)', async () => {
  await mount(row('a', 'A', ' checked') + row('b', 'B', ' checked data-place="2"') + row('c', 'C', ' checked data-place="1"') + row('d', 'D'));
  assert.deepEqual(data(), ['c', 'b', 'a']);
  entries()[0].parentElement.append(entries()[0]);
  box('d').click();
  const changed = ['b', 'a', 'c', 'd'];
  assert.deepEqual(data(), changed);
  /** On the window, after every listener of the element. */
  const cancel = (event) => event.preventDefault();
  win.addEventListener('reset', cancel);
  form.reset();
  await settle();
  win.removeEventListener('reset', cancel);
  assert.deepEqual(data(), changed, 'CONTROL');
  form.reset();
  await settle();
  assert.deepEqual(data(), ['c', 'b', 'a']);
});

test('a choice the page refuses changes nothing, by the row and by the remove button (CONTROL: both do it without)', async () => {
  await mount();
  const refuse = (event) => {
    if (event.target.type === 'checkbox') event.preventDefault();
  };
  host.addEventListener('click', refuse);
  box('size').click();
  entries()[0].querySelector('[data-vera-part="remove"]').click();
  await settle();
  assert.deepEqual(data(), ['name']);
  host.removeEventListener('click', refuse);
  box('size').click();
  assert.deepEqual(data(), ['name', 'size'], 'CONTROL');
  entries()[0].querySelector('[data-vera-part="remove"]').click();
  assert.deepEqual([data(), box('name').checked], [['size'], false], 'CONTROL');
});

test('the remove button hands focus to the next entry, to the one before at the end, and to a row when none is left', async () => {
  await mount(row('a', 'A', ' checked') + row('b', 'B', ' checked') + row('c', 'C', ' checked'));
  const remove = (at) => entries()[at].querySelector('[data-vera-part="remove"]');
  const press = (at) => {
    remove(at).focus();
    remove(at).click();
  };
  press(0);
  assert.equal(document.activeElement === remove(0) && labels()[0] === 'B', true, 'the next');
  press(1);
  assert.equal(document.activeElement === remove(0) && labels()[0] === 'B', true, 'the one before');
  press(0);
  assert.equal(document.activeElement === box('a'), true, 'a row');
});

test("the author's template makes the entries; one that holds no <li> is warned about and not used", async () => {
  const own = (inner) => `<template data-vera-part="entry">${inner}</template>`;
  await mount(ROWS, { more: own('<li class="mine"><b data-vera-part="label"></b><button type="button" data-vera-part="remove" aria-label="Drop {item}">x</button></li>') });
  assert.deepEqual([entries()[0].className, labels(), entries()[0].querySelector('button').getAttribute('aria-label')], ['mine', ['Name'], 'Drop Name']);
  assert.deepEqual(warned, []);
  await mount(ROWS, { more: own('<p>no</p>') });
  assert.equal(labels()[0], 'Name');
  assert.equal(warned.filter((text) => text.includes('transfer-list-entry')).length, isProduction ? 0 : 1);
});

test("an entry's name is the row's label without its description, or its data-vera-label", async () => {
  await mount(
    '<li><label><input type="checkbox" name="cols" value="a" checked> Size <small data-vera-part="description">in bytes</small></label></li>' +
      '<li data-vera-label="Short"><label><input type="checkbox" name="cols" value="b" checked> A long one</label></li>',
  );
  assert.deepEqual(labels(), ['Size', 'Short']);
  assert.deepEqual([...entries()[0].querySelectorAll('button')].map((button) => button.getAttribute('aria-label')), ['Move Size', 'Remove Size']);
});

test('a ticked row that is disabled keeps its entry, submits nothing and cannot be taken away; enabled again it does both', async () => {
  await mount(row('a', 'A', ' checked disabled') + row('b', 'B', ' checked'));
  assert.deepEqual([labels(), data(), entries()[0].querySelector('[data-vera-part="remove"]').disabled], [['A', 'B'], ['b'], true]);
  box('a').disabled = false;
  await settle();
  assert.deepEqual([data(), entries()[0].querySelector('[data-vera-part="remove"]').disabled], [['a', 'b'], false]);
});

test('rows that come, go and change are followed; a checked a script writes is read when focus enters', async () => {
  await mount();
  const list = host.querySelector('ul');
  list.insertAdjacentHTML('beforeend', row('new', 'New', ' checked'));
  await settle();
  assert.deepEqual(data(), ['name', 'new']);
  const gone = box('name').closest('li');
  gone.remove();
  await settle();
  assert.deepEqual(data(), ['new']);
  assert.equal(gone.querySelector('input').getAttribute('name'), 'cols', 'one taken out has its name back');
  box('new').setAttribute('value', 'newer');
  box('newer').setAttribute('name', 'other');
  await settle();
  assert.deepEqual([data(), new win.FormData(form).getAll('other')], [[], ['newer']]);
  box('size').checked = true;
  box('size').dispatchEvent(new win.Event('focusin', { bubbles: true }));
  assert.equal(labels().at(-1), 'Size');
});

test('a checkbox outside a row is the page\'s, and the note is hidden while something is chosen', async () => {
  await mount(ROWS, { more: '<input type="checkbox" name="all" checked>', chosen: '<ol data-vera-part="chosen"></ol><p data-vera-part="empty">None</p>' });
  const note = host.querySelector('p');
  assert.deepEqual([entries().length, host.querySelector('input').name, note.hidden], [1, 'all', true]);
  box('name').click();
  assert.deepEqual([entries().length, note.hidden], [0, false]);
});

test('the count is said when a row is ticked and when it is taken away; a reset and an empty message say nothing', async () => {
  await mount();
  /** The region is made at the first message and filled a moment later. */
  const said = () => [...document.querySelectorAll('[aria-live]')].map((region) => region.textContent).join(' ');
  const heard = async (text) => {
    for (let i = 0; i < 100 && !said().includes(text); i++) await wait(20);
    return said().includes(text);
  };
  box('size').click();
  assert.equal(await heard('Size added, 2 chosen'), true, said());
  box('name').click();
  assert.equal(await heard('Name removed, 1 chosen'), true, said());
  host.setAttribute('added-message', '');
  box('date').click();
  await wait(300);
  assert.equal(said().includes('Date added'), false);
});

test('when the element goes, the names are back, the entries are gone and the form has the checkboxes again', async () => {
  await mount(ROWS, { chosen: '<ol data-vera-part="chosen"></ol><p data-vera-part="empty">None</p>' });
  assert.equal(box('name').hasAttribute('name'), false, 'CONTROL: off while served');
  const inside = host;
  inside.remove();
  await settle();
  assert.equal(inside.hasAttribute('data-vera-transfer-list'), false);
  assert.deepEqual([...inside.querySelectorAll('input')].map((input) => [input.type, input.name]), [['checkbox', 'cols'], ['checkbox', 'cols'], ['checkbox', 'cols']]);
  assert.deepEqual([inside.querySelectorAll('ol > li').length, inside.querySelector('p').hidden], [0, false]);
  form.append(inside);
  await settle();
  assert.deepEqual(data(), ['name'], 'and served again');
});

test('development says what is missing (production is silent)', async () => {
  await mount(ROWS, { chosen: '' });
  assert.equal(warned.filter((text) => text.includes('transfer-list-no-list')).length, isProduction ? 0 : 1);
  await mount('<li>None</li>');
  assert.equal(warned.filter((text) => text.includes('transfer-list-no-rows')).length, isProduction ? 0 : 1);
});
