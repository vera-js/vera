/**
 * **<vera-file-input> over the author's file input**, through its real bundle in jsdom: the list and its sizes, the limits
 * through the control's validity, dropping, folders, removing and where focus goes, object URLs given back on every path,
 * disabled, reset, and its listeners gone with the element. jsdom has no `DataTransfer` and no settable `files`, so both are
 * stand-ins here: the platform's own are the engines' rows (`tests/browser/file-input.test.js`). Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error) => said.push(String(error.stack ?? error)));
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(file-input-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MouseEvent', 'MutationObserver', 'File'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
dom.window.DataTransfer = class {
  files = [];
  items = { add: (file) => this.files.push(file) };
};
/** Every object URL made and not given back. */
const urls = new Set();
let serial = 0;
Object.assign(dom.window.URL, {
  createObjectURL: () => {
    const url = `blob:${++serial}`;
    urls.add(url);
    return url;
  },
  revokeObjectURL: (url) => urls.delete(url),
});
const { flush } = await load('core');
await load('vera-components/file-input');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
};
const file = (name, size = 10, type = 'text/plain') => new File(['x'.repeat(size)], name, { type, lastModified: 1 });
const mount = async (attributes = '', input = 'multiple', rest = '') => {
  const form = doc.createElement('form');
  form.innerHTML = `<vera-file-input ${attributes}><label>Files <input type="file" name="f" ${input}></label>${rest}</vera-file-input>`;
  const control = form.querySelector('input');
  let files = [];
  Object.defineProperty(control, 'files', {
    configurable: true,
    get: () => files,
    set: (next) => {
      files = [...next];
    },
  });
  doc.body.append(form);
  await settle();
  return form.firstElementChild;
};
const input = (el) => el.querySelector('input');
const names = (el) => [...el.querySelectorAll('[data-vera-part="name"]')].map((node) => node.textContent);
const drag = (target, type, data) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  event.dataTransfer = { types: ['Files'], files: [], items: [], dropEffect: '', ...data };
  target.dispatchEvent(event);
  return event;
};
const drop = (el, files) => drag(el, 'drop', { files, items: files.map(() => ({ kind: 'file' })) });
const heard = (el) => {
  const log = [];
  for (const type of ['input', 'change', 'fileinputchange']) el.addEventListener(type, (event) => log.push(event.detail ? `${type}:${event.detail.reason}` : type));
  return log;
};
const region = () => [...doc.querySelectorAll('[data-vera-announce] div')].map((node) => node.textContent);
const reasons = (el) => [...el.querySelectorAll('[data-vera-part="reason"]:not([hidden])')].map((node) => node.textContent);

test('a drop chooses the files, fires input and change once each, lists them as text with sizes, and is announced once', async () => {
  const el = await mount();
  const log = heard(el);
  assert.equal(drop(el, [file('<b>a</b>.txt', 1500), file('b.txt')]).defaultPrevented, true);
  assert.deepEqual(log, ['fileinputchange:drop', 'input', 'change']);
  assert.equal(input(el).files.length, 2);
  assert.deepEqual(names(el), ['<b>a</b>.txt', 'b.txt']);
  assert.equal(el.querySelector('bdi b'), null);
  assert.deepEqual([...el.querySelectorAll('[data-vera-part="size"]')].map((node) => node.textContent), ['1.5 kB', '10 bytes']);
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.deepEqual(region(), ['2 files chosen']);
  assert.deepEqual(said.splice(0), []);
  el.closest('form').remove();
});

test('a drop replaces; with append it joins, each file once; a canceled one does nothing', async () => {
  const el = await mount();
  drop(el, [file('a')]);
  drop(el, [file('b')]);
  assert.deepEqual(names(el), ['b'], 'CONTROL: replaced');
  const [row] = el.querySelectorAll('li');
  el.setAttribute('append', '');
  drop(el, [file('b'), file('c')]);
  assert.deepEqual(names(el), ['b', 'c']);
  drop(el, [file('e'), file('e')]);
  assert.deepEqual(names(el), ['b', 'c', 'e'], 'the same file twice in one drop');
  drop(el, [file('b'), file('c')]);
  assert.equal(el.querySelector('li'), row, 'a file that stays keeps its row');
  el.addEventListener('beforefileinputdrop', (event) => event.preventDefault(), { once: true });
  drop(el, [file('d')]);
  assert.deepEqual(names(el), ['b', 'c', 'e']);
  el.closest('form').remove();
});

test('type, size and count go through the control\'s validity and the rows, and clear; a message of the page\'s is left', async () => {
  const el = await mount('max-size="1kB" max-files="2"', 'multiple accept=".txt,image/*"');
  drop(el, [file('a.txt'), file('b.pdf', 10, 'application/pdf')]);
  assert.equal(input(el).validationMessage, 'b.pdf is not an accepted type');
  assert.deepEqual(reasons(el), ['b.pdf is not an accepted type']);
  drop(el, [file('{max}.txt', 1001)]);
  assert.equal(input(el).validationMessage, '{max}.txt is larger than 1 kB', 'a name is not a pattern');
  drop(el, [file('a.txt'), file('b.txt'), file('c.txt')]);
  assert.equal(input(el).validationMessage, 'Too many files: the most is 2');
  drop(el, [file('a.txt')]);
  assert.equal(input(el).validity.valid, true);
  input(el).setCustomValidity('mine');
  drop(el, [file('b.pdf', 10, 'application/pdf')]);
  assert.equal(input(el).validationMessage, 'mine');
  el.closest('form').remove();
});

test('refused with a reason, changing nothing: several where one is taken, a folder where none is (CONTROL: one is taken)', async () => {
  const el = await mount('', '');
  drop(el, [file('a')]);
  assert.deepEqual(names(el), ['a'], 'CONTROL');
  drop(el, [file('b'), file('c')]);
  const refusal = el.querySelector('[data-vera-part="refusal"]');
  assert.equal(refusal.textContent, 'Only one file can be chosen');
  drag(el, 'drop', { items: [{ kind: 'file', webkitGetAsEntry: () => ({ isDirectory: true }) }] });
  assert.equal(refusal.textContent, 'A folder cannot be dropped here');
  assert.deepEqual(names(el), ['a']);
  drop(el, [file('d')]);
  assert.equal(refusal.hidden, true);
  el.closest('form').remove();
});

test('with webkitdirectory a dropped folder is read to its end; on the input itself the drop is the platform\'s', async () => {
  const el = await mount();
  input(el).webkitdirectory = true;
  const leaf = (name) => ({ isFile: true, isDirectory: false, file: (done) => done(file(name)) });
  const folder = (...batches) => ({ isFile: false, isDirectory: true, createReader: () => ({ readEntries: (done) => done(batches.shift() ?? []) }) });
  drag(el, 'drop', { items: [{ kind: 'file', webkitGetAsEntry: () => folder([leaf('a')], [folder([leaf('b')]), leaf('c')]) }] });
  await settle();
  assert.deepEqual(names(el), ['a', 'b', 'c']);
  assert.equal(drag(input(el), 'drop', {}).defaultPrevented, false);
  el.closest('form').remove();
});

test('remove takes one out, moves focus next, then back, then to the input; it can be canceled', async () => {
  const el = await mount();
  drop(el, [file('a'), file('b'), file('c')]);
  const buttons = () => [...el.querySelectorAll('[data-vera-part="remove"]')];
  assert.equal(buttons()[1].getAttribute('aria-label'), 'Remove b');
  el.addEventListener('beforefileinputremove', (event) => event.preventDefault(), { once: true });
  buttons()[1].click();
  assert.deepEqual(names(el), ['a', 'b', 'c'], 'canceled');
  const log = heard(el);
  buttons()[1].click();
  assert.deepEqual([names(el), doc.activeElement.getAttribute('aria-label')], [['a', 'c'], 'Remove c']);
  assert.deepEqual(log, ['fileinputchange:remove', 'input', 'change']);
  buttons()[1].click();
  assert.equal(doc.activeElement.getAttribute('aria-label'), 'Remove a');
  buttons()[0].click();
  assert.equal(doc.activeElement, input(el));
  assert.equal(input(el).files.length, 0);
  el.closest('form').remove();
});

test("an author's list that is swapped for another is given back as written, and the new one is served (CONTROL: the first was served)", async () => {
  const el = await mount('', 'multiple', '<ul data-vera-part="list" id="one"></ul>');
  drop(el, [file('a')]);
  const one = el.querySelector('#one');
  assert.deepEqual([one.getAttribute('role'), one.hasAttribute('data-vera-file-input-part')], ['list', true], 'CONTROL');
  const two = doc.createElement('ul');
  two.setAttribute('data-vera-part', 'list');
  one.replaceWith(two);
  await settle();
  assert.deepEqual([one.hasAttribute('role'), one.hasAttribute('data-vera-file-input-part')], [false, false]);
  assert.deepEqual([two.getAttribute('role'), two.children.length], ['list', 1]);
  el.closest('form').remove();
});

test("the author's list says it is one while its bullets are gone, and is as written after (CONTROL: a role of the author's is kept)", async () => {
  for (const [attributes, during] of [['', 'list'], [' role="group"', 'group']]) {
    const el = await mount('', 'multiple', `<ul data-vera-part="list"${attributes}></ul>`);
    const form = el.closest('form');
    const list = el.querySelector('ul');
    const before = list.getAttribute('role');
    assert.equal(list.getAttribute('role') ?? 'none', during);
    el.remove();
    await settle();
    assert.equal(list.getAttribute('role'), attributes === '' ? null : before);
    form.remove();
  }
});

test('a reset and then a disconnect leave no list behind (CONTROL: the list was there)', async () => {
  const el = await mount();
  const form = el.closest('form');
  drop(el, [file('a.txt')]);
  assert.equal(el.querySelectorAll('[data-vera-part="list"]').length, 1, 'CONTROL');
  form.dispatchEvent(new Event('reset', { bubbles: true }));
  form.dispatchEvent(new Event('reset', { bubbles: true }));
  el.remove();
  await settle();
  assert.equal(el.querySelectorAll('[data-vera-part="list"]').length, 0);
  form.remove();
});

test("a size follows the host's lang when it changes (CONTROL: it was the page's)", async () => {
  const el = await mount();
  drop(el, [file('a.txt', 1500)]);
  const size = () => el.querySelector('[data-vera-part="size"]').textContent;
  assert.match(size(), /1\.5/, 'CONTROL');
  el.lang = 'de';
  await settle();
  assert.match(size(), /1,5/);
  el.closest('form').remove();
});

test('object URLs are given back when a file goes, previews end, a reset comes, and the element leaves (CONTROL: they were made)', async () => {
  const el = await mount('previews');
  const images = () => drop(el, [file('a.png', 1, 'image/png'), file('b.png', 1, 'image/png'), file('c.txt')]);
  images();
  assert.equal(urls.size, 2, 'CONTROL');
  el.querySelector('[data-vera-part="remove"]').click();
  assert.equal(urls.size, 1, 'removed');
  el.removeAttribute('previews');
  await settle();
  assert.equal(urls.size, 0, 'previews off');
  el.setAttribute('previews', '');
  images();
  assert.equal(urls.size, 2, 'CONTROL, again');
  input(el).files = [];
  el.closest('form').dispatchEvent(new Event('reset', { bubbles: true }));
  await settle();
  assert.deepEqual([urls.size, names(el)], [0, []], 'reset');
  images();
  assert.equal(urls.size, 2, 'CONTROL, once more');
  el.closest('form').remove();
  await settle();
  assert.equal(urls.size, 0, 'the element left');
});

test('disabled, by itself or its fieldset: a drop is taken from the browser and does nothing', async () => {
  const el = await mount();
  const fieldset = doc.createElement('fieldset');
  el.closest('form').append(fieldset);
  input(el).disabled = true;
  assert.equal(drag(el, 'dragover').dataTransfer.dropEffect, 'none');
  assert.equal(drop(el, [file('a')]).defaultPrevented, true);
  assert.deepEqual(names(el), []);
  input(el).disabled = false;
  fieldset.disabled = true;
  fieldset.append(el);
  await settle();
  drop(el, [file('a')]);
  assert.deepEqual(names(el), []);
  fieldset.disabled = false;
  drop(el, [file('a')]);
  assert.deepEqual(names(el), ['a'], 'CONTROL');
  el.closest('form').remove();
});

test('dragging: entering a child and leaving the parent keeps the mark; leaving the last place drops it; text is no file', async () => {
  const el = await mount();
  const label = el.querySelector('label');
  drag(el, 'dragenter');
  drag(label, 'dragenter');
  drag(el, 'dragleave');
  assert.equal(el.hasAttribute('data-dragging'), true);
  drag(label, 'dragleave');
  assert.equal(el.hasAttribute('data-dragging'), false);
  assert.equal(drag(el, 'dragenter', { types: ['text/plain'] }).defaultPrevented, false);
  assert.equal(el.hasAttribute('data-dragging'), false);
  el.closest('form').remove();
});

test('the author\'s list is filled and left; a nested component\'s input is not served', async () => {
  const el = await mount('', 'multiple', '<ul data-vera-part="list" id="mine"></ul><x-other><input type="file" id="other"></x-other>');
  drop(el, [file('a')]);
  assert.equal(el.querySelector('li').parentElement.id, 'mine');
  assert.equal(el.querySelector('#other').hasAttribute('data-vera-file-input-part'), false);
  el.closest('form').remove();
});

test('development says what is missing; production says nothing', async () => {
  for (const [markup, code] of [
    ['<vera-file-input></vera-file-input>', 'file-input-no-input'],
    ['<vera-file-input><input type="file"></vera-file-input>', 'file-input-unnamed'],
    ['<vera-file-input max-size="big"><label>F <input type="file"></label></vera-file-input>', 'file-input-bad-size'],
  ]) {
    said.length = 0;
    const holder = doc.createElement('div');
    holder.innerHTML = markup;
    doc.body.append(holder);
    await settle();
    assert.equal(said.length, isProduction ? 0 : 1, said.join(' | '));
    if (!isProduction) assert.ok(said[0].startsWith('[vera] ') && said[0].includes(code), said[0]);
    holder.remove();
  }
  said.length = 0;
});

test('its listeners and marks go with the element (CONTROL: before, a drop is taken)', async () => {
  const el = await mount();
  assert.equal(drop(el, [file('a')]).defaultPrevented, true, 'CONTROL');
  el.remove();
  await settle();
  assert.equal(drop(el, [file('b')]).defaultPrevented, false);
  assert.equal(el.querySelector('[data-vera-file-input-part]'), null);
  dom.window.close();
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<div data-vera-file-input>/);
});
