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
const list = () => part('rows').querySelector('ul');
const rows = () => [...list().children];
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
  assert.deepEqual([names(), heard.at(-1)], [['a.txt'], ['beforefilebrowseraction', { action: 'remove', paths: ['a.txt'], to: null, before: null, files: [] }]]);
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
  [...host.querySelectorAll('[data-vera-part="rows"] li')][0].dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true }));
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

test('the open folder gets another path by a rename around it: that is told', async () => {
  await mount(disk('A/', 'A/B/').source, 'path="A/B/"');
  heard.length = 0;
  part('folders').dispatchEvent(new dom.window.CustomEvent('beforetreerename', { cancelable: true, detail: { item: branch('A/'), name: 'Z' } }));
  await settle();
  assert.deepEqual(heard.filter(([type]) => type === 'filebrowserpath'), [['filebrowserpath', { path: 'Z/B/' }]]);
});

test('by date: instants in other zones in their order, a day as its midnight, and one that is no date the least', async () => {
  const item = (name, date) => ({ path: name, name, folder: false, date });
  await mount({ list: async () => [item('a', '2026-06-01T23:00-05:00'), item('b', '2026-06-02T01:00Z'), item('c', '2026-06-02'), item('d', 'soon'), item('e')] }, 'sort="date"');
  const order = names();
  assert.deepEqual([order.slice(0, 2).sort(), order.slice(2)], [['d', 'e'], ['c', 'b', 'a']], 'by text a would be before b');
});

test('a row is drawn from the same text while its item stays, and Find makes no format (CONTROL: another language does)', async () => {
  const items = Array.from({ length: 50 }, (_, i) => ({ path: `f${i}.txt`, name: `f${i}.txt`, folder: false, size: i * 1000, date: '2026-06-02T01:00Z' }));
  await mount({ list: async () => items }, 'lang="en"');
  const { DateTimeFormat, NumberFormat } = Intl;
  let made = 0;
  Intl.DateTimeFormat = function (...args) {
    made++;
    return new DateTimeFormat(...args);
  };
  Intl.NumberFormat = function (...args) {
    made++;
    return new NumberFormat(...args);
  };
  try {
    for (const text of ['f1', 'f', '']) {
      part('search').value = text;
      part('search').dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    }
    assert.equal(made, 0);
    host.setAttribute('lang', 'de');
    part('search').dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.ok(made > 0 && made <= 3, `CONTROL: ${made}`);
  } finally {
    Intl.DateTimeFormat = DateTimeFormat;
    Intl.NumberFormat = NumberFormat;
  }
});

test('a cut whose move fails is still cut, and can be pasted again (CONTROL: one that is done is not)', async () => {
  const { source, calls } = disk('A/', 'a.txt');
  let fails = true;
  const move = source.move;
  source.move = async (...args) => {
    if (fails) throw new Error('No room.');
    return move(...args);
  };
  await mount(source);
  choose('a.txt');
  key(row('a.txt'), 'x', { ctrlKey: true });
  await settle();
  host.path = 'A/';
  await settle();
  await act('paste');
  assert.equal(message(), 'No room.');
  fails = false;
  await act('paste');
  assert.deepEqual([names(), calls.filter((call) => call.startsWith('move'))], [['a.txt'], ['move a.txt to A/']]);
  await act('paste');
  assert.equal(calls.filter((call) => call.startsWith('move')).length, 1, 'CONTROL: done, it is not cut any more');
});

test('our rows dropped on a folder row move into it; not into itself or the folder they are in (CONTROL: the drag of files is still the upload)', async () => {
  const { source, calls } = disk('A/', 'B/', 'a.txt');
  await mount(source);
  const drag = (type, node, types = ['text/plain']) => {
    const event = new dom.window.Event(type, { bubbles: true, cancelable: true });
    event.dataTransfer = { types, files: [], items: [], setData: () => {}, dropEffect: 'none', effectAllowed: 'all' };
    node.dispatchEvent(event);
    return [event.defaultPrevented, [...host.querySelectorAll('[data-vera-drop]')].map((each) => each.dataset.path)];
  };
  drag('dragstart', row('a.txt'));
  assert.deepEqual([drag('dragover', row('A/')), drag('dragover', row('a.txt'))], [[true, ['A/']], [false, []]]);
  drag('drop', row('A/'));
  drag('dragend', row('a.txt'));
  await settle();
  assert.deepEqual(calls.filter((call) => call.startsWith('move')), ['move a.txt to A/']);
  choose('B/');
  drag('dragstart', row('B/'));
  assert.deepEqual(drag('dragover', row('B/')), [false, []], 'not into itself');
  drag('dragend', row('B/'));
  assert.deepEqual(drag('dragover', row('B/'), ['Files']), [true, []], 'CONTROL: files are taken, and with no upload go nowhere');
});

test('a row moved by a drop is gone with its dragend: a file after it is still kept from opening, and a pointer that moves ends the drag', async () => {
  const { source } = disk('A/', 'B/', 'a.txt');
  await mount(source);
  const drag = (type, node, types) => {
    const event = new dom.window.Event(type, { bubbles: true, cancelable: true });
    event.dataTransfer = { types, files: [], items: [], setData: () => {}, dropEffect: 'none', effectAllowed: 'all' };
    node.dispatchEvent(event);
    return event.defaultPrevented;
  };
  drag('dragstart', row('a.txt'), ['text/plain']);
  drag('drop', row('A/'), ['text/plain']);
  await settle();
  assert.deepEqual(names(), ['A', 'B'], 'CONTROL: moved, and its row gone without a dragend');
  assert.equal(drag('dragover', list(), ['Files']), true, 'a file is not opened by the browser');
  assert.equal(drag('dragover', row('B/'), ['text/plain']), true, 'still dragging: no pointer has moved');
  dom.window.dispatchEvent(new dom.window.MouseEvent('pointermove', { bubbles: true }));
  assert.equal(drag('dragover', row('B/'), ['text/plain']), false, 'a pointer moved: the drag is over');
});

test('a name with a "/" in the tree is refused in words (CONTROL: another is taken)', async () => {
  await mount(disk('A/').source);
  const rename = async (name) => {
    part('folders').dispatchEvent(new dom.window.CustomEvent('beforetreerename', { cancelable: true, detail: { item: branch('A/') ?? branch('B/'), name } }));
    await settle();
  };
  await rename('x/y');
  assert.deepEqual([names(), message()], [['A'], 'A name has no "/", and is not "." or "..".']);
  for (const name of ['.', '..']) {
    await rename(name);
    assert.deepEqual(names(), ['A'], name);
  }
  await rename('B');
  assert.deepEqual(names(), ['B']);
});

test('a branch on the way that fails is asked for once, and stays closed', async () => {
  const { source } = disk('a/', 'a/b/', 'a/b/c/');
  let asked = 0;
  await mount({ ...source, list: (path, options) => (path === 'a/' ? (asked++, Promise.reject(new Error('Not now'))) : source.list(path, options)) }, 'path="a/b/c/"');
  assert.deepEqual([asked, branch('a/').getAttribute('aria-expanded')], [1, 'false']);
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
  for (const type of ['dblclick', 'contextmenu']) list().dispatchEvent(new dom.window.MouseEvent(type, { bubbles: true, cancelable: true }));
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

test('a folder with no folder in it is a leaf in the tree, and refresh() finds the one it has got since', async () => {
  const { source, files } = disk('A/');
  await mount(source);
  part('folders').expand(branch('A/'), true);
  await settle();
  assert.deepEqual([branch('A/').hasAttribute('aria-expanded'), branch('A/').hasAttribute('aria-busy')], [false, false], 'CONTROL, read and empty');
  files.add('A/B/');
  await host.refresh();
  await settle();
  assert.deepEqual([branch('A/B/') !== undefined, branch('A/').getAttribute('aria-expanded')], [true, 'true']);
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
  assert.deepEqual([names(), message(), heard.at(-1)[1].action, host.path], [['A', 'a.txt'], 'Not yours', 'list', '']);
});

test('the property and the attribute are one: each written alone is followed, and the user step is in both', async () => {
  const { source } = disk('A/', 'B/');
  await mount(source);
  const seen = [];
  for (const write of [() => (host.path = 'A/'), () => host.setAttribute('path', 'B/'), () => (host.path = 'A/'), () => host.querySelector('nav a').click()]) {
    write();
    await settle();
    seen.push([host.path, host.getAttribute('path')]);
  }
  assert.deepEqual(seen, [['A/', 'A/'], ['B/', 'B/'], ['A/', 'A/'], ['', '']]);
  for (const write of [() => (host.layout = 'grid'), () => part('layout').click()]) {
    write();
    await settle();
    seen.push(host.querySelector('vera-listbox').getAttribute('layout'));
  }
  assert.deepEqual(seen.slice(4), ['grid', 'list']);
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

const file = (name) => new dom.window.File(['x'], name);
const drop = async (target, files, entries = []) => {
  const event = new dom.window.Event('drop', { bubbles: true, cancelable: true });
  event.dataTransfer = { types: ['Files'], files, items: entries.map((entry) => ({ kind: 'file', webkitGetAsEntry: () => entry })) };
  target.dispatchEvent(event);
  await settle();
  return event;
};
/** A source whose uploads end when the test says so. */
const held = (disked) => {
  const sent = [];
  const source = { ...disked.source, upload: (each, to, options) => new Promise((resolve, reject) => sent.push({ name: each.name, to, options, end: () => (disked.files.add(to + each.name), resolve()), fail: (text) => reject(new Error(text)) })) };
  return { source, sent };
};
const going = () => [...part('uploads').querySelectorAll('li')].map((each) => each.querySelector('bdi').textContent);

test('no upload, no button, and a drop of files is refused (CONTROL: with it the button is there)', async () => {
  const one = disk('a.txt');
  await mount(one.source);
  assert.deepEqual([part('upload').hidden, (await drop(list(), [file('b.txt')])).defaultPrevented, going()], [true, true, []]);
  await mount(held(one).source);
  assert.equal(part('upload').hidden, false);
});

test('two at a time, the bar follows, and the folder is read when the last has come', async () => {
  const one = disk('a.txt');
  const { source, sent } = held(one);
  await mount(source);
  await drop(list(), ['1', '2', '3'].map(file));
  assert.deepEqual([sent.map(({ name }) => name), going()], [['1', '2'], ['1', '2', '3']]);
  assert.equal(part('uploads').querySelector('[role="status"]').textContent, '3 files are uploading.');
  sent[0].options.onprogress(0.5);
  assert.equal(part('uploads').querySelector('progress').value, 0.5);
  one.calls.length = 0;
  sent[0].end();
  await settle();
  assert.deepEqual([sent.length, going(), one.calls], [3, ['2', '3'], []], 'the third begins; nothing is read yet');
  sent[1].end();
  sent[2].end();
  await settle();
  assert.deepEqual([going(), names(), part('uploads').querySelector('[role="status"]').textContent], [[], ['1', '2', '3', 'a.txt'], '3 files uploaded.']);
});

test('the folder is read once for all its files, also where one is alone under way and others wait', async () => {
  const one = disk();
  const { source, sent } = held(one);
  await mount(source);
  await drop(list(), ['1', '2', '3', '4'].map(file));
  one.calls.length = 0;
  for (let at = 0; at < 4; at++) {
    assert.deepEqual(one.calls, [], `before ${at}`);
    /** Both under way end in one task, so none is when the first is dealt with. */
    sent[at].end();
    if (at % 2 === 1) await settle();
  }
  assert.deepEqual([one.calls, names()], [['list '], ['1', '2', '3', '4']]);
});

test('two drops at once that both have a name that is there: each asks, and no file goes without a word', async () => {
  const { source, sent } = held(disk('a', 'b'));
  await mount(source);
  drop(list(), [file('a')]);
  await drop(list(), [file('b')]);
  assert.deepEqual([part('conflict').hasAttribute('open'), sent.length], [true, 0]);
  part('conflict').close('replace');
  await settle();
  assert.deepEqual([part('conflict').hasAttribute('open'), sent.map(({ name }) => name)], [true, ['a']], 'the second asks');
  part('conflict').close('keep');
  await settle();
  assert.deepEqual(sent.map(({ name, options }) => [name, options.conflict]), [['a', 'replace'], ['b', 'keep']]);
});

test('a name that is still on its way is a clash, and so is the second of two in one drop; they go one after the other', async () => {
  const { source, sent } = held(disk());
  await mount(source);
  await drop(list(), [file('a')]);
  await drop(list(), [file('a')]);
  assert.equal(part('conflict').hasAttribute('open'), true, 'on its way');
  part('conflict').close('keep');
  await settle();
  assert.deepEqual([sent.length, going()], [1, ['a', 'a']], 'not at the same time');
  sent[0].end();
  await settle();
  assert.deepEqual(sent.map(({ options }) => options.conflict), [null, 'keep']);
  sent[1].end();
  await settle();
  await drop(list(), [file('z'), file('z')]);
  part('conflict').close('');
  await settle();
  assert.deepEqual(going(), ['z'], 'the first of the two goes');
});

test('the focus after Cancel: the next row, and the Upload button after the last, in a shadow root too; the status says nothing is uploading', async () => {
  for (const shadow of [false, true]) {
    const { source } = held(disk());
    await mount(source);
    if (shadow) {
      const outer = doc.createElement('div');
      doc.body.append(outer);
      outer.attachShadow({ mode: 'open' }).append(host);
      await settle();
    }
    const focus = () => host.getRootNode().activeElement;
    await drop(list(), ['1', '2'].map(file));
    const cancels = [...part('uploads').querySelectorAll('li > button:last-child')];
    cancels[0].focus();
    cancels[0].click();
    await settle();
    assert.equal(focus(), cancels[1], `shadow ${shadow}`);
    cancels[1].click();
    await settle();
    assert.deepEqual([focus() === part('upload'), part('uploads').querySelector('[role="status"]').textContent], [true, ''], `shadow ${shadow}`);
  }
});

test('a source replaced in the middle: what waits goes to the new one, and where that takes none the rows go', async () => {
  const one = held(disk());
  const two = held(disk());
  await mount(one.source);
  await drop(list(), ['1', '2', '3'].map(file));
  host.source = two.source;
  one.sent[0].end();
  await settle();
  assert.deepEqual([one.sent.length, two.sent.map(({ name }) => name)], [2, ['3']]);
  two.sent[0].end();
  one.sent[1].end();
  await settle();
  host.source = one.source;
  await settle();
  await drop(list(), ['4', '5', '6'].map(file));
  host.source = disk().source;
  one.sent[2].end();
  one.sent[3].end();
  await settle();
  assert.deepEqual(going(), []);
});

test('a source whose upload throws at once, for 5,000 files: each is told, and no stack runs out', async () => {
  await mount({ ...disk().source, upload: () => { throw new Error('Closed'); } });
  heard.length = 0;
  await drop(list(), Array.from({ length: 5000 }, (_, at) => file(String(at))));
  const errors = () => heard.filter(([type]) => type === 'filebrowsererror');
  for (let i = 0; i < 200 && errors().length < 5000; i++) await settle();
  assert.deepEqual([errors().length, new Set(errors().map(([, detail]) => detail.error.message)).size, part('uploads').querySelector('[role="status"]').textContent], [5000, 1, '5,000 files failed.']);
});

test('a dropped folder of folders: the open folder is read once, at the end', async () => {
  const entry = (name) => ({ isFile: true, name, file: (done) => done(file(name)) });
  const folderOf = (name, ...inside) => ({ isFile: false, name, createReader: () => ({ readEntries: (done) => done(inside.splice(0)) }) });
  const one = disk();
  const { source, sent } = held(one);
  await mount(source);
  await drop(list(), [], [folderOf('T', ...['a', 'b', 'c'].map((name) => folderOf(name, entry('x'))))]);
  one.calls.length = 0;
  for (let at = 0; at < 3; at++) {
    sent[at].end();
    await settle();
  }
  assert.deepEqual([sent.map(({ to }) => to), one.calls], [['T/a/', 'T/b/', 'T/c/'], ['list ']]);
});

test('a file a dropped folder cannot give is said and skipped, and the rest go up (CONTROL: all of them read go)', async () => {
  const entry = (name) => ({ isFile: true, name, file: (done) => done(file(name)) });
  const gone = (name) => ({ isFile: true, name, file: (_, fail) => fail(new Error('NotFoundError')) });
  const folderOf = (name, ...inside) => ({ isFile: false, name, createReader: () => ({ readEntries: (done) => done(inside.splice(0)) }) });
  const { source, sent } = held(disk());
  await mount(source);
  await drop(list(), [], [folderOf('T', entry('a'), gone('b'), entry('c'))]);
  assert.deepEqual([sent.map(({ name }) => name), message()], [['a', 'c'], '1 could not be read.']);
});

test('a total stands beside the uploads, shown and not said, and goes when all have ended', async () => {
  const { source, sent } = held(disk());
  await mount(source);
  const total = () => [part('upload-total').hidden, part('upload-total').textContent, part('upload-total').closest('[role="status"],[aria-live]')];
  await drop(list(), ['1', '2', '3'].map(file));
  assert.deepEqual(total(), [false, '0 of 3', null]);
  sent[0].end();
  await settle();
  assert.deepEqual(total(), [false, '1 of 3', null]);
  sent[1].end();
  sent[2].end();
  await settle();
  assert.deepEqual(total(), [true, '', null]);
});

test('files over a folder that takes them mark it; over one that does not, the drag says so', async () => {
  const { source } = held(disk('A/', 'B/', 'a.txt'));
  await mount({ ...source, can: (action, items) => action !== 'upload' || items[0].path !== 'B/' });
  const over = (node) => {
    const event = new dom.window.Event('dragover', { bubbles: true, cancelable: true });
    event.dataTransfer = { types: ['Files'], files: [], items: [] };
    node.dispatchEvent(event);
    return [event.dataTransfer.dropEffect, [...host.querySelectorAll('[data-vera-drop]')].map((each) => each.dataset.path ?? each.dataset.veraPart)];
  };
  assert.deepEqual([over(row('A/')), over(row('a.txt')), over(row('B/'))], [['copy', ['A/']], ['copy', ['contents']], ['none', []]]);
});

test('one that failed says why and can be tried again; one canceled is aborted and makes room', async () => {
  const { source, sent } = held(disk());
  await mount(source);
  await drop(list(), ['1', '2', '3'].map(file));
  sent[0].fail('Too large');
  await settle();
  const [first, second] = part('uploads').querySelectorAll('li');
  assert.deepEqual([first.textContent.includes('Too large'), first.querySelector('progress').hidden, heard.at(-1)[1].action, sent.length], [true, true, 'upload', 3]);
  second.querySelector('button:last-child').click();
  await settle();
  assert.deepEqual([sent[1].options.signal.aborted, going()], [true, ['1', '3']]);
  first.querySelector('button').click();
  await settle();
  assert.deepEqual([sent.length, sent[3].name], [4, '1']);
  sent[3].end();
  sent[2].end();
  await settle();
  assert.deepEqual([going(), names()], [[], ['1', '3']]);
});

test('a name that is there is asked about once for all: skip, replace, keep', async () => {
  for (const [choice, expected] of [['', [['new', null]]], ['replace', [['a', 'replace'], ['b', 'replace'], ['new', null]]], ['keep', [['a', 'keep'], ['b', 'keep'], ['new', null]]]]) {
    const { source, sent } = held(disk('a', 'b'));
    await mount(source);
    await drop(list(), ['a', 'b', 'new'].map(file));
    assert.deepEqual([part('conflict').hasAttribute('open'), part('conflict').getAttribute('aria-label'), sent], [true, '2 names are there already.', []]);
    part('conflict').close(choice);
    await settle();
    for (let at = 0; at < expected.length; at++) {
      sent[at].end();
      await settle();
    }
    assert.deepEqual(sent.map(({ name, options }) => [name, options.conflict]), expected, choice);
  }
});

test('a dropped folder is sent with its folders, on a folder of the contents or the tree it goes there, and the element going aborts', async () => {
  const entry = (name) => ({ isFile: true, name, file: (done) => done(file(name)) });
  const folderOf = (name, ...inside) => ({ isFile: false, name, createReader: () => ({ readEntries: (done) => done(inside.splice(0)) }) });
  const { source, sent } = held(disk('A/', 'a.txt'));
  await mount(source);
  await drop(row('A/'), [], [folderOf('Trip', entry('1.jpg'), folderOf('Day', entry('2.jpg')))]);
  assert.deepEqual(sent.map(({ name, to }) => to + name), ['A/Trip/1.jpg', 'A/Trip/Day/2.jpg']);
  host.remove();
  await settle();
  assert.deepEqual(sent.map(({ options }) => options.signal.aborted), [true, true]);
});

test('a canceled beforefilebrowseraction and a can that says no: nothing is sent (CONTROL: else it is)', async () => {
  for (const [setup, count] of [[(source) => host.addEventListener('beforefilebrowseraction', (event) => event.preventDefault()) ?? source, 0], [() => (host.source.can = (action) => action !== 'upload'), 0], [() => {}, 1]]) {
    const { source, sent } = held(disk());
    await mount(source);
    setup(source);
    await drop(list(), [file('x')]);
    assert.equal(sent.length, count);
  }
});

test('development says that a folder has no "/" at its end', { skip: isProduction && 'development only' }, async () => {
  await mount({ list: async () => [{ path: 'A', name: 'A', folder: true }] });
  assert.ok(said.some((line) => line.startsWith('[vera] ') && line.includes('file-browser-folder')), said.join(' | '));
});
