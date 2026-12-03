/**
 * **<vera-tree>'s `moveInto` and its `movable` keys and drag, in jsdom, through the built bundle, both builds**: what moves, what is refused, the events, focus, the
 * words, a lazy branch, and what is taken off at the end. jsdom has no drag and drop: its events are imitated here, and the engines' own drag is
 * `tests/browser/tree-move.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { load } from './dist.mjs';

const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error) => said.push(String(error.stack ?? error)));
console.warn = (...args) => said.push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));
const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/files', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
const { flush } = await load('core');
await load('vera-components/tree');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
const FILES =
  '<ul>' +
  '<li id="src"><span>src</span><ul><li id="index"><span>index.ts</span></li><li id="lib" aria-expanded="false"><span>lib</span><ul><li id="deep"><span>deep.ts</span></li></ul></li></ul></li>' +
  '<li id="docs" aria-expanded="false"><span>docs</span><ul data-vera-lazy></ul></li>' +
  '<li id="readme"><span>README.md</span></li>' +
  '<li id="license"><span>LICENSE</span></li>' +
  '</ul>';
const byId = (id) => doc.getElementById(id);
let el;
let log;
const mount = async (attributes = 'movable') => {
  for (const old of doc.querySelectorAll('.holder')) old.remove();
  await settle();
  said.length = 0;
  const holder = doc.createElement('div');
  holder.className = 'holder';
  holder.innerHTML = `<vera-tree aria-label="Files" ${attributes}>${FILES}</vera-tree>`;
  doc.body.append(holder);
  await settle();
  el = holder.firstElementChild;
  log = [];
  for (const type of ['beforetreemove', 'treemove'])
    el.addEventListener(type, ({ detail: { items, to, before, reason } }) => log.push([type, items.map(({ id }) => id).join('+'), to?.id ?? to, before, reason].join(' ')));
};
/** The whole tree as ids, a branch's items in brackets. */
const shape = (list = el.firstElementChild) =>
  [...list.children].map((item) => item.id + (item.querySelector(':scope > ul') ? `[${shape(item.querySelector(':scope > ul'))}]` : '')).join(' ');
const key = (id, name, init = {}) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
  byId(id).focus();
  byId(id).dispatchEvent(event);
  return event.defaultPrevented;
};
const cut = (id) => key(id, 'x', { ctrlKey: true });
const put = (id) => key(id, 'v', { ctrlKey: true });
const marked = () => [...doc.querySelectorAll('[data-vera-cut]')].map(({ id }) => id);
const START = 'src[index lib[deep]] docs[] readme license';

test('moveInto: to the end of a branch and to the top, with both events, the positions and the words', async () => {
  await mount('');
  assert.equal(shape(), START, 'CONTROL');
  assert.equal(el.moveInto([byId('readme'), byId('license')], byId('src')), true);
  assert.equal(shape(), 'src[index lib[deep] readme license] docs[]');
  assert.deepEqual(log.splice(0), ['beforetreemove readme+license src  script', 'treemove readme+license src  script']);
  assert.deepEqual(['aria-level', 'aria-posinset', 'aria-setsize'].map((name) => byId('readme').getAttribute(name)), ['2', '3', '4'], 'at once');
  assert.equal(el.moveInto([byId('deep')], null), true);
  assert.equal(shape(), 'src[index lib[] readme license] docs[] deep');
  await settle();
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.match([...doc.querySelectorAll('[data-vera-announce]')].map((each) => each.textContent).join('|'), /1 moved to Files/);
  assert.deepEqual(said, []);
});

test('refused, with no event: into itself, below itself, where it is, into no branch, and what is not of the tree', async () => {
  await mount('');
  const other = doc.createElement('li');
  for (const [items, to] of [[['src'], 'src'], [['src'], 'lib'], [['index'], 'src'], [['readme'], 'license'], [['readme'], null], [[], 'src']])
    assert.equal(el.moveInto(items.map(byId), to && byId(to)), false, `${items} to ${to}`);
  assert.equal(el.moveInto([other], byId('src')), false, 'not of the tree');
  assert.equal(el.moveInto([byId('readme')], other), false, 'nor is the branch');
  assert.deepEqual([shape(), log], [START, []]);
  assert.equal(el.moveInto([byId('index'), byId('readme')], byId('src')), true, 'CONTROL, the one that is not there yet');
  assert.deepEqual(log[0], 'beforetreemove readme src  script');
});

test('an item inside another that moves goes with it; canceled, or changed by the page in the event, nothing moves', async () => {
  await mount('');
  assert.equal(el.moveInto([byId('lib'), byId('deep')], null), true);
  assert.equal(shape(), 'src[index] docs[] readme license lib[deep]');
  el.addEventListener('beforetreemove', (event) => event.preventDefault(), { once: true });
  assert.equal(el.moveInto([byId('readme')], byId('src')), false);
  el.addEventListener('beforetreemove', () => byId('license').remove(), { once: true });
  assert.equal(el.moveInto([byId('license')], byId('src')), false);
  assert.equal(shape(), 'src[index] docs[] readme lib[deep]');
  assert.equal(log.filter((each) => each.startsWith('treemove')).length, 1);
});

test('a lazy branch that is not loaded takes the items off the page and stays lazy', async () => {
  await mount();
  byId('readme').focus();
  assert.equal(el.moveInto([byId('readme')], byId('docs')), true);
  await settle();
  assert.deepEqual([byId('readme'), byId('docs').querySelector('ul').hasAttribute('data-vera-lazy'), doc.activeElement.id], [null, true, 'docs']);
});

test('the keys: cut and put down, a leaf means the branch around it, focus, and nothing without movable', async () => {
  await mount();
  assert.equal(put('src'), false, 'nothing is cut: the page has the key');
  assert.equal(cut('readme'), true);
  assert.deepEqual(marked(), ['readme']);
  assert.equal(put('index'), true);
  assert.deepEqual([shape(), marked(), doc.activeElement.id], ['src[index lib[deep] readme] docs[] license', [], 'readme']);
  assert.equal(log[1], 'treemove readme src  keyboard');
  cut('license');
  put('lib');
  assert.deepEqual([byId('license').parentElement.parentElement.id, doc.activeElement.id], ['lib', 'lib'], 'into a closed branch: focus is on it');
  await mount('');
  assert.deepEqual([cut('readme'), marked()], [false, []]);
  el.setAttribute('movable', '');
  await settle();
  assert.deepEqual([cut('readme'), marked()], [true, ['readme']], 'CONTROL, written later');
  el.removeAttribute('movable');
  await settle();
  assert.deepEqual([cut('readme'), marked()], [false, []], 'and taken off, with its mark');
});

test('the keys: Escape is taken only while something is marked; a refused put down keeps the marks; selected items go together', async () => {
  await mount('movable selection="multiple"');
  let heard = 0;
  const listen = (event) => (heard += event.key === 'Escape' ? 1 : 0);
  doc.addEventListener('keydown', listen);
  assert.deepEqual([key('readme', 'Escape'), heard], [false, 1], 'the page has it');
  for (const id of ['readme', 'license']) byId(id).setAttribute('aria-selected', 'true');
  cut('license');
  assert.deepEqual(marked(), ['readme', 'license']);
  assert.deepEqual([put('readme'), marked(), shape()], [true, ['readme', 'license'], START], 'they are at the top already');
  assert.deepEqual([key('readme', 'Escape'), heard, marked()], [true, 1, []]);
  cut('index');
  assert.deepEqual(marked(), ['index'], 'one that is not selected goes alone');
  doc.removeEventListener('keydown', listen);
});

const fire = (id, type, more = {}) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, { dataTransfer: { setData() {} }, relatedTarget: null, ...more });
  (id.nodeType ? id : byId(id).firstElementChild).dispatchEvent(event);
  return event.defaultPrevented;
};
test('a drag: only the pressed item is draggable, the branch is marked, a drop moves, and nothing is left', async () => {
  await mount();
  fire('readme', 'pointerdown');
  assert.deepEqual([...doc.querySelectorAll('[draggable]')].map(({ id }) => id), ['readme']);
  assert.equal(fire('src', 'dragover'), false, 'CONTROL, a drag that is not ours');
  fire('readme', 'dragstart');
  assert.equal(fire('license', 'dragover'), false, 'it is at the top already');
  assert.equal(fire('index', 'dragover'), true);
  assert.deepEqual([...doc.querySelectorAll('[data-vera-drop]')].map(({ id }) => id), ['src']);
  assert.equal(fire('index', 'drop'), true);
  assert.equal(shape(), 'src[index lib[deep] readme] docs[] license');
  assert.equal(log[1], 'treemove readme src  pointer');
  assert.equal(doc.querySelectorAll('[data-vera-drop],[draggable]').length, 0);
  assert.equal(fire('lib', 'dragover'), false, 'and the drag is over');
});

test('a drag that stays on a closed branch opens it, and closes it again where nothing was put in', async () => {
  await mount();
  const open = () => byId('lib').getAttribute('aria-expanded');
  fire('readme', 'dragstart');
  fire('lib', 'dragover');
  assert.equal(open(), 'false');
  await new Promise((resolve) => setTimeout(resolve, 900));
  assert.equal(open(), 'true');
  fire('readme', 'dragend');
  assert.equal(open(), 'false');
  fire('readme', 'dragstart');
  fire('lib', 'dragover');
  await new Promise((resolve) => setTimeout(resolve, 900));
  fire('deep', 'drop');
  assert.deepEqual([open(), byId('readme').parentElement.parentElement.id], ['true', 'lib'], 'CONTROL, put in, it stays open');
  assert.deepEqual(said, []);
});
