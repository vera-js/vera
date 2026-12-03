/**
 * **`<vera-file-browser>` in jsdom**: what the source can do, the paths and the pairs, the order of the acts, what is followed and what is told. The keys,
 * a real drag, the menus and the dialog as an engine shows them are tests/browser/file-browser.test.js's.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { mapped, nameOf, parentOf, stepsTo, within } from '../packages/components/file-browser/src/file-browser/paths.ts';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'ShadowRoot', 'DocumentFragment', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'requestAnimationFrame', 'cancelAnimationFrame']) globalThis[key] = dom.window[key];
const doc = dom.window.document;
/** jsdom has no dialog's methods: these are what the element uses of them. */
dom.window.HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '');
};
dom.window.HTMLDialogElement.prototype.close = function (value) {
  if (value !== undefined) this.returnValue = value;
  this.removeAttribute('open');
  this.dispatchEvent(new dom.window.Event('close'));
};
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const { wire, flush } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/file-browser');

const settle = async () => {
  for (let i = 0; i < 6; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
/** A disk in memory. Every call is written down. */
const disk = (...paths) => {
  const files = new Set(paths);
  const calls = [];
  const put = (from, to) => {
    for (const path of [...files]) if (within(from, path)) files.delete(path) && files.add(to + path.slice(from.length));
    return [from, to];
  };
  const source = {
    list: async (path) => {
      calls.push(`list ${path}`);
      return [...files].filter((each) => parentOf(each) === path).map((each) => ({ path: each, name: nameOf(each), folder: each.endsWith('/') }));
    },
    create: async (folder, name, { folder: is }) => void files.add(`${folder}${name}${is ? '/' : ''}`),
    rename: async (path, name) => [put(path, `${parentOf(path)}${name}${path.endsWith('/') ? '/' : ''}`)],
    move: async (moving, to) => {
      calls.push(`move ${moving} to ${to}`);
      return moving.map((path) => put(path, `${to}${nameOf(path)}${path.endsWith('/') ? '/' : ''}`));
    },
    copy: async (copied, to) => void calls.push(`copy ${copied} to ${to}`),
    remove: async (gone) => {
      calls.push(`remove ${gone}`);
      for (const path of gone) files.delete(path);
      return gone;
    },
    restore: async (token) => void token.forEach((path) => files.add(path)),
  };
  return { files, calls, source };
};
let host;
let heard;
const mount = async (source, attributes = '') => {
  doc.body.innerHTML = `<vera-file-browser ${attributes}></vera-file-browser>`;
  host = doc.body.firstChild;
  host.source = source;
  heard = [];
  for (const type of ['filebrowserpath', 'filebrowseropen', 'beforefilebrowseraction', 'filebrowsererror']) host.addEventListener(type, ({ detail }) => heard.push([type, detail]));
  await settle();
};
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const rows = () => [...part('rows').children];
const names = () => rows().map((row) => row.children[1].textContent);
const row = (path) => rows().find((each) => each.dataset.path === path);
const branch = (path) => [...part('folders').querySelectorAll('li')].find((each) => each.dataset.path === path);
const key = (target, name, init = {}) => !target.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
const act = async (value) => {
  host.querySelector('[opener="context"]').dispatchEvent(new dom.window.CustomEvent('menuaction', { detail: { value } }));
  await settle();
};
const answer = async (name, value = 'yes') => {
  const dialog = part('dialog');
  if (name !== undefined) dialog.querySelector('input').value = name;
  dialog.close(value);
  await settle();
};
const choose = (...paths) => {
  for (const each of rows()) each.setAttribute('aria-selected', String(paths.includes(each.dataset.path)));
};
const message = () => (part('dismiss').hidden ? null : part('message').querySelector('[role="status"]').textContent);

beforeEach(() => {
  doc.body.innerHTML = '';
  said.length = 0;
});

test('the paths: what is around one, the steps to it, what is below, and where it is after the pairs', () => {
  assert.deepEqual(['a/b/', 'a/b.txt', 'a/', 'a', ''].map(parentOf), ['a/', 'a/', '', '', '']);
  assert.deepEqual(['a/b/', 'a/b.txt', ''].map(nameOf), ['b', 'b.txt', '']);
  assert.deepEqual([stepsTo('a/b/'), stepsTo('a/b'), stepsTo('')], [['a/', 'a/b/'], ['a/'], []]);
  assert.deepEqual([within('a/', 'a/b'), within('a/', 'a/'), within('a', 'ab'), within('a', 'a/b')], [true, true, false, false]);
  assert.deepEqual([mapped('a/b/c', [['a/b/', 'x/']]), mapped('a/bc', [['a/b', 'x']]), mapped('q', [])], ['x/c', 'a/bc', 'q']);
});

test('folders first and numbers in order, the folders in the tree, and one opened says so in every place', async () => {
  const { source } = disk('f 10.txt', 'f 2.txt', 'B/', 'A/', 'B/in.txt');
  await mount(source);
  assert.deepEqual(names(), ['A', 'B', 'f 2.txt', 'f 10.txt']);
  assert.deepEqual([...part('folders').querySelectorAll('li')].map((each) => each.dataset.path), ['A/', 'B/']);
  host.path = 'B/';
  await settle();
  assert.deepEqual([names(), host.getAttribute('path'), branch('B/').getAttribute('aria-selected'), branch('A/').getAttribute('aria-selected')], [['in.txt'], 'B/', 'true', 'false']);
  assert.deepEqual([...host.querySelectorAll('nav a')].map((link) => link.textContent), ['Files', 'B']);
  assert.deepEqual(heard, [['filebrowserpath', { path: 'B/' }]]);
  assert.deepEqual(said, []);
});

test('a path deep down, set at the start: the branches to it are loaded', async () => {
  const { source } = disk('a/', 'a/b/', 'a/b/c/', 'a/b/c/x.txt');
  await mount(source, 'path="a/b/c/"');
  assert.deepEqual([names(), branch('a/b/c/')?.getAttribute('aria-selected')], [['x.txt'], 'true']);
  assert.deepEqual([...host.querySelectorAll('nav a')].map((link) => link.dataset.path), ['', 'a/', 'a/b/', 'a/b/c/']);
});

test('a later source object loads nothing, and is the one that is asked from then on; refresh reads again', async () => {
  const first = disk('a.txt');
  const second = disk('b.txt');
  await mount(first.source);
  const loaded = first.calls.length;
  assert.ok(loaded > 0, 'CONTROL: the first loads');
  host.source = second.source;
  await settle();
  assert.deepEqual([first.calls.length, second.calls.length, names()], [loaded, 0, ['a.txt']]);
  await host.refresh();
  assert.deepEqual([first.calls.length, names()], [loaded, ['b.txt']]);
});

test('a name with %, # and letters from right to left is a name', async () => {
  const { source } = disk('100%/', '100%/a#b?.txt', '100%/שלום.txt');
  await mount(source, 'path="100%/"');
  assert.deepEqual(names().sort(), ['a#b?.txt', 'שלום.txt'].sort());
  assert.equal(host.querySelector('nav [aria-current]').textContent, '100%');
});

test('a source that only lists: no act, no key and no drag (CONTROL: with them there are)', async () => {
  const { source } = disk('a.txt');
  const menu = host => host.querySelector('[opener="context"] > [popover]');
  const shown = () => {
    const event = new dom.window.Event('beforetoggle');
    event.newState = 'open';
    menu(host).dispatchEvent(event);
    return [...menu(host).querySelectorAll('button')].filter((each) => !each.hidden).map((each) => each.value);
  };
  await mount({ list: source.list });
  choose('a.txt');
  assert.deepEqual([shown(), key(row('a.txt'), 'Delete'), key(row('a.txt'), 'F2'), row('a.txt').draggable, part('folders').hasAttribute('movable')], [['open'], false, false, false, false]);
  await mount(source);
  choose('a.txt');
  assert.deepEqual(shown(), ['open', 'file', 'folder', 'rename', 'cut', 'copy', 'paste', 'up', 'remove']);
  assert.deepEqual([row('a.txt').draggable, part('folders').hasAttribute('movable')], [true, true]);
});

test('can: an act it refuses is disabled in the menu and its key does nothing', async () => {
  const { source, calls } = disk('a.txt', 'b.txt');
  const asked = [];
  await mount({ ...source, can: (action, items) => asked.push([action, items.map(({ path }) => path)]) && !(action === 'remove' && items.some(({ path }) => path === 'a.txt')) });
  choose('a.txt');
  assert.equal(key(row('a.txt'), 'Delete'), false);
  await settle();
  assert.deepEqual([asked.at(-1), calls.filter((call) => call.startsWith('remove'))], [['remove', ['a.txt']], []]);
  choose('b.txt');
  assert.equal(key(row('b.txt'), 'Delete'), true, 'CONTROL');
  await settle();
  assert.deepEqual(names(), ['a.txt']);
});

test('a canceled beforefilebrowseraction: the source is not asked', async () => {
  const { source, calls } = disk('a.txt');
  await mount(source);
  host.addEventListener('beforefilebrowseraction', (event) => event.preventDefault(), { once: true });
  choose('a.txt');
  key(row('a.txt'), 'Delete');
  await settle();
  assert.deepEqual([names(), heard.at(-1)], [['a.txt'], ['beforefilebrowseraction', { action: 'remove', paths: ['a.txt'], to: null, before: null }]]);
  assert.deepEqual(calls.filter((call) => call.startsWith('remove')), []);
});

test('delete with restore asks nothing and can be taken back, until another act', async () => {
  const { source } = disk('a.txt', 'b.txt', 'c.txt');
  await mount(source);
  row('a.txt').focus();
  choose('a.txt');
  key(row('a.txt'), 'Delete');
  await settle();
  assert.deepEqual([names(), message(), part('undo').hidden, part('dialog').hasAttribute('open')], [['b.txt', 'c.txt'], '1 item deleted.', false, false]);
  assert.equal(doc.activeElement, row('b.txt'), 'the row after it');
  part('undo').click();
  await settle();
  assert.deepEqual([names(), part('undo').hidden, doc.activeElement.dataset.path], [['a.txt', 'b.txt', 'c.txt'], true, 'a.txt']);
  choose('a.txt');
  key(row('a.txt'), 'Delete');
  await settle();
  choose('b.txt');
  key(row('b.txt'), 'F2');
  await answer('z.txt');
  assert.deepEqual([names(), part('undo').hidden, message()], [['c.txt', 'z.txt'], true, null]);
});

test('delete without restore asks first, and No keeps it', async () => {
  const { source } = disk('a.txt');
  await mount({ ...source, restore: undefined });
  choose('a.txt');
  key(row('a.txt'), 'Delete');
  await settle();
  assert.deepEqual([part('dialog').getAttribute('aria-label'), doc.activeElement.textContent], ['Delete 1 item?', 'Cancel'], 'Enter deletes nothing by itself');
  await answer(undefined, '');
  assert.deepEqual(names(), ['a.txt']);
  key(row('a.txt'), 'Delete');
  await answer();
  assert.deepEqual([names(), part('undo').hidden], [[], true]);
});

test('an undo that failed is said, and can be tried again', async () => {
  const { source } = disk('a.txt');
  let broken = true;
  await mount({ ...source, restore: (token) => (broken ? Promise.reject(new Error('No network')) : source.restore(token)) });
  choose('a.txt');
  key(row('a.txt'), 'Delete');
  await settle();
  part('undo').click();
  await settle();
  assert.deepEqual([message(), part('undo').hidden, heard.at(-1)[1].action], ['No network', false, 'restore']);
  broken = false;
  part('undo').click();
  await settle();
  assert.deepEqual(names(), ['a.txt']);
});

test('a half-failed move: what moved is followed, and what did not is said', async () => {
  const { source } = disk('A/', 'B/', 'B/x.txt', 'y.txt');
  await mount({ ...source, move: async (paths, to) => ({ moved: await source.move(paths.filter((path) => path === 'B/'), to), failed: [{ path: 'y.txt', message: 'y.txt is locked' }] }) }, 'path="B/"');
  part('folders').dispatchEvent(new dom.window.CustomEvent('beforetreemove', { cancelable: true, detail: { items: [branch('B/')], to: branch('A/') } }));
  await settle();
  assert.deepEqual([host.getAttribute('path'), names(), message()], ['A/B/', ['x.txt'], 'y.txt is locked']);
  assert.equal(branch('B/'), undefined);
});

test('two acts at once keep their order', async () => {
  const { source } = disk('a.txt', 'b.txt');
  const order = [];
  let free;
  await mount({ ...source, remove: async (paths) => (order.push(`start ${paths}`), paths[0] === 'a.txt' && (await new Promise((resolve) => (free = resolve))), order.push(`end ${paths}`), source.remove(paths)) });
  choose('a.txt');
  key(row('a.txt'), 'Delete');
  choose('b.txt');
  key(row('b.txt'), 'Delete');
  await settle();
  assert.deepEqual(order, ['start a.txt'], 'CONTROL: the first is held');
  free();
  await settle();
  await settle();
  assert.deepEqual([order, names()], [['start a.txt', 'end a.txt', 'start b.txt', 'end b.txt'], []]);
});

test('cut and paste move, copy and paste copy, also into the folder they are in; nothing goes into itself', async () => {
  const { source, calls } = disk('A/', 'a.txt');
  await mount(source);
  choose('a.txt');
  key(row('a.txt'), 'c', { ctrlKey: true });
  await settle();
  key(row('a.txt'), 'v', { ctrlKey: true });
  await settle();
  choose('A/', 'a.txt');
  key(row('a.txt'), 'x', { ctrlKey: true });
  await settle();
  assert.deepEqual([row('a.txt').hasAttribute('data-vera-cut'), message()], [true, '2 items to move.']);
  host.path = 'A/';
  await settle();
  await act('paste');
  assert.deepEqual([calls.filter((call) => /^(copy|move)/.test(call)), names()], [['copy a.txt to ', 'move a.txt to A/'], ['a.txt']]);
  await act('paste');
  assert.equal(calls.filter((call) => call.startsWith('move')).length, 1, 'a cut is pasted once');
});

test('a new folder is asked for by name, made, and has the focus; a create that throws is said', async () => {
  const { source } = disk('a.txt');
  let broken = false;
  await mount({ ...source, create: (...args) => (broken ? Promise.reject(new Error('It is there already')) : source.create(...args)) });
  await act('folder');
  await answer('New');
  assert.deepEqual([names(), doc.activeElement.dataset.path, branch('New/') !== undefined], [['New', 'a.txt'], 'New/', true]);
  broken = true;
  await act('file');
  await answer('a.txt');
  assert.deepEqual([message(), heard.at(-1)[0], heard.at(-1)[1].action], ['It is there already', 'filebrowsererror', 'create']);
});

test('a layout written while a slow folder loads leaves that one be', async () => {
  const { source } = disk('A/', 'A/x.txt', 'B/');
  let free;
  await mount({ ...source, list: async (path, options) => (path === 'A/' && (await new Promise((resolve) => (free = resolve))), source.list(path, options)) });
  [...host.querySelectorAll('[data-vera-part="rows"] > li')][0].dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true }));
  await settle();
  assert.deepEqual(names(), ['A', 'B'], 'CONTROL: it is held');
  host.setAttribute('layout', 'grid');
  host.source = { ...host.source };
  await settle();
  free();
  await settle();
  assert.deepEqual([names(), host.getAttribute('path')], [['x.txt'], 'A/']);
});

test('the folder around the open one is renamed, and a sort meanwhile asks for no old path', async () => {
  const { source, calls } = disk('A/', 'A/B/', 'A/B/x.txt');
  await mount(source, 'path="A/B/"');
  calls.length = 0;
  part('folders').dispatchEvent(new dom.window.CustomEvent('beforetreerename', { cancelable: true, detail: { item: branch('A/'), name: 'Z' } }));
  await Promise.resolve();
  host.setAttribute('sort', '-name');
  await settle();
  assert.deepEqual([host.getAttribute('path'), names(), calls.filter((call) => call.startsWith('list A/')), heard.filter(([type]) => type === 'filebrowsererror')], ['Z/B/', ['x.txt'], [], []]);
});

test('the branches down to the open folder are open and seen', async () => {
  await mount(disk('a/', 'a/b/', 'a/b/c/').source, 'path="a/b/c/"');
  for (const path of ['a/', 'a/b/']) assert.deepEqual([branch(path).getAttribute('aria-expanded'), branch(path).querySelector('ul').hasAttribute('hidden')], ['true', false], path);
});

test('in an <li> of the page: a press beside the rows is no row of it', async () => {
  const { source } = disk('a.txt');
  await mount(source);
  const item = doc.createElement('li');
  doc.body.append(item);
  item.append(host);
  await settle();
  heard.length = 0;
  let clicks = 0;
  item.addEventListener('click', () => clicks++);
  for (const type of ['dblclick', 'contextmenu']) part('rows').dispatchEvent(new dom.window.MouseEvent(type, { bubbles: true, cancelable: true }));
  assert.deepEqual([heard, clicks], [[], 0]);
  row('a.txt').dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true }));
  assert.equal(heard[0]?.[0], 'filebrowseropen', 'CONTROL');
});

test('a top without folders is asked for once', async () => {
  const { source, calls } = disk('a.txt');
  await mount(source);
  assert.deepEqual(calls, ['list ']);
});

test('a branch that failed to load stops waiting and is closed', async () => {
  const { source } = disk('A/', 'A/B/');
  await mount({ ...source, list: (path, options) => (path === 'A/' ? Promise.reject(new Error('Not now')) : source.list(path, options)) });
  part('folders').expand(branch('A/'), true);
  await settle();
  assert.deepEqual([branch('A/').hasAttribute('aria-busy'), branch('A/').getAttribute('aria-expanded'), message()], [false, 'false', 'Not now']);
});

test('a branch that is moved keeps that it is open', async () => {
  const { source } = disk('A/', 'B/', 'B/in/');
  await mount(source);
  for (const path of ['A/', 'B/']) part('folders').expand(branch(path), true);
  await settle();
  const moving = branch('B/');
  part('folders').dispatchEvent(new dom.window.CustomEvent('beforetreemove', { cancelable: true, detail: { items: [moving], to: branch('A/') } }));
  await settle();
  assert.deepEqual([branch('A/B/') === moving, moving.getAttribute('aria-expanded')], [true, 'true']);
});

test('can is asked at a drag, and for a move and a rename in the tree', async () => {
  const { source, calls } = disk('A/', 'B/', 'a.txt');
  const asked = [];
  await mount({ ...source, can: (action, items) => void asked.push([action, items.map(({ name }) => name)]) });
  const drag = new dom.window.Event('dragstart', { bubbles: true, cancelable: true });
  drag.dataTransfer = { setData() {} };
  row('a.txt').dispatchEvent(drag);
  assert.equal(drag.defaultPrevented, true);
  for (const [type, detail] of [['beforetreemove', { items: [branch('B/')], to: branch('A/') }], ['beforetreerename', { item: branch('B/'), name: 'C' }]]) part('folders').dispatchEvent(new dom.window.CustomEvent(type, { cancelable: true, detail }));
  await settle();
  assert.deepEqual([asked, calls.filter((call) => call.startsWith('move')), names()], [[['move', ['a.txt']], ['move', ['B']], ['rename', ['B']]], [], ['A', 'B', 'a.txt']]);
});

test('a source whose move waits for refresh() ends', async () => {
  const { source } = disk('A/', 'a.txt');
  await mount({ ...source, move: async (paths, to) => (await host.refresh(), source.move(paths, to)) });
  choose('a.txt');
  key(row('a.txt'), 'x', { ctrlKey: true });
  host.path = 'A/';
  await settle();
  await act('paste');
  await settle();
  assert.deepEqual(names(), ['a.txt']);
});

test('the last one deleted: the focus is on Undo. A folder opened by Enter: on its first row, and on its name in the path where it is empty', async () => {
  await mount(disk('A/', 'A/B/').source);
  row('A/').focus();
  key(row('A/'), 'Enter');
  await settle();
  assert.equal(doc.activeElement, row('A/B/'));
  key(row('A/B/'), 'Enter');
  await settle();
  assert.equal(doc.activeElement, host.querySelector('nav [aria-current]'));
  await mount(disk('a.txt').source);
  row('a.txt').focus();
  choose('a.txt');
  key(row('a.txt'), 'Delete');
  await settle();
  assert.equal(doc.activeElement, part('undo'));
});

test('a list that throws is said, and what was shown stays', async () => {
  const { source } = disk('A/', 'a.txt');
  await mount({ ...source, list: (path, options) => (path === 'A/' ? Promise.reject(new Error('Not yours')) : source.list(path, options)) });
  host.path = 'A/';
  await settle();
  assert.deepEqual([names(), message(), heard.at(-1)[1].action, host.getAttribute('path')], [['A', 'a.txt'], 'Not yours', 'list', '']);
});

test('the sort: by size, a missing one is the least, and "-" turns it; the folders stay first', async () => {
  const item = (name, size, folder = false) => ({ path: folder ? `${name}/` : name, name, folder, size });
  await mount({ list: async (path) => (path === '' ? [item('b', 10), item('a', 200), item('c'), item('F', undefined, true)] : []) }, 'sort="size"');
  assert.deepEqual(names(), ['F', 'c', 'b', 'a']);
  const kept = row('a');
  host.setAttribute('sort', '-size');
  await settle();
  assert.deepEqual([names(), row('a') === kept, host.querySelector('[data-vera-part="sort"] > button').textContent], [['F', 'a', 'b', 'c'], true, 'Sort: Size, descending']);
});

test('finding leaves the rows that match and says when none does', async () => {
  await mount(disk('Apple.txt', 'pear.txt').source);
  const field = part('search');
  for (const [text, left, empty] of [['APP', ['Apple.txt'], ''], ['zz', [], 'Nothing found.'], ['', ['Apple.txt', 'pear.txt'], '']]) {
    field.value = text;
    field.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.deepEqual([names(), part('empty').textContent], [left, empty], text);
  }
});

test('taken out and put in again it is made once, and its source still serves', async () => {
  await mount(disk('a.txt').source);
  host.remove();
  await settle();
  assert.equal(host.childElementCount, 0, 'it gives back what it made');
  doc.body.append(host);
  await settle();
  assert.deepEqual([names(), host.querySelectorAll('[data-vera-part="body"]').length], [['a.txt'], 1]);
});

test('development says that a folder has no "/" at its end', { skip: isProduction && 'development only' }, async () => {
  await mount({ list: async () => [{ path: 'A', name: 'A', folder: true }] });
  assert.ok(said.some((line) => line.startsWith('[vera] ') && line.includes('file-browser-folder')), said.join(' | '));
});
