/**
 * **The page's own box around a `<textarea>` and its buttons, in jsdom, both builds**: served at its mark, its commands by `data-vera-command`, its functions, a list of plugins given before
 * it is served, the words of an entry that works on it, a mark taken off, one box in another, a shadow root, and the development lines.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const { window } = dom;
for (const key of ['window', 'document', 'HTMLElement', 'Window', 'Text', 'Range', 'ShadowRoot', 'getComputedStyle', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = window[key];
/** This DOM has no layout, and CodeMirror measures. */
window.Range.prototype.getClientRects = () => [];
window.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });
const { document } = window;
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const plain = await load('vera-components/markdown-editor/plain');
const { adopt, commands, format, insert, ready, receive, reveal, select, selectionOf, setPlugins } = plain;
const box = (more = '', text = 'one two', button = '') => {
  document.body.innerHTML = `<form><div data-vera-markdown-editor ${more}><button type="button" data-vera-command="bold" aria-pressed="false">B</button><button type="button" id="old" data-format="italic">I</button>${button}<textarea aria-label="T" name="t">${text}</textarea></div></form>`;
  return document.querySelector('[data-vera-markdown-editor]');
};
const editorIn = (host) => host.querySelector('[data-vera-part="editor"]');
const sent = () => new window.FormData(document.querySelector('form')).get('t');

test('a box with the mark has its textarea edited in place, and the form sends it; nothing is defined on it', async () => {
  const host = box();
  const own = Object.getOwnPropertyNames(host);
  assert.equal(await ready(host), true);
  assert.ok(editorIn(host), 'the live editor');
  assert.equal(host.querySelector('textarea').getAttribute('aria-hidden'), 'true');
  assert.deepEqual(Object.getOwnPropertyNames(host).filter((name) => !own.includes(name) && !name.startsWith('_$')), [], 'no method of ours on an element of the page');
  assert.deepEqual([...host.attributes].map(({ name }) => name), ['data-vera-markdown-editor'], 'nothing is written on it');
  assert.deepEqual(await receive(host, 'three'), { taken: true });
  assert.equal(sent(), 'three');
});

test('a press on a button runs its data-vera-command, the page may refuse it, and the button says whether it is on (CONTROL: the tag\'s data-format does nothing)', async () => {
  const host = box();
  await ready(host);
  select(host, 0, 3);
  document.getElementById('old').click();
  await task();
  assert.equal(sent(), 'one two');
  const refuse = (event) => event.preventDefault();
  host.addEventListener('beforeformat', refuse);
  const bold = host.querySelector('[data-vera-command]');
  bold.click();
  await task();
  assert.equal(sent(), 'one two');
  host.removeEventListener('beforeformat', refuse);
  editorIn(host).querySelector('.cm-content').focus();
  bold.click();
  await task();
  assert.equal(sent(), '**one** two');
  for (let i = 0; i < 50 && bold.getAttribute('aria-pressed') !== 'true'; i++) await task(10);
  assert.equal(bold.getAttribute('aria-pressed'), 'true');
});

test('bold for what is typed next tells the page at the press, which may refuse it; a plugin with a command of that name keeps it (CONTROL: with neither it waits)', async () => {
  const host = box('data-vera-symbols="never"', 'a ');
  await ready(host);
  select(host, 2);
  const isOn = () => commands(host).find(({ name }) => name === 'bold').on;
  const heard = [];
  const refuse = (event) => {
    heard.push([event.detail.name, event.detail.change]);
    event.preventDefault();
  };
  host.addEventListener('beforeformat', refuse);
  assert.deepEqual([format(host, 'bold'), isOn()], [false, false], 'refused, so nothing waits');
  assert.deepEqual(heard, [['bold', { from: 2, to: 2, insert: '', select: [2, 2] }]], 'told once, with a change that changes nothing');
  host.removeEventListener('beforeformat', refuse);
  assert.deepEqual([format(host, 'bold'), isOn(), sent()], [true, true, 'a '], 'CONTROL');
  format(host, 'bold');
  let asked = 0;
  setPlugins(host, [{ commands: { bold: () => (asked++, null) } }]);
  assert.deepEqual([format(host, 'bold'), asked], [false, 1]);
  setPlugins(host, []);
  assert.equal(isOn(), false, "the plugin's own answer stood: ours did not go in its place");
});

test('its functions: format, insert, commands and places; before the live editor is there they say so', async () => {
  const host = box();
  assert.deepEqual([selectionOf(host), select(host, 1), reveal(host, 1)], [null, false, false]);
  await ready(host);
  assert.deepEqual([select(host, 4, 7), reveal(host, 1)], [true, true]);
  assert.deepEqual(selectionOf(host), { from: 4, to: 7 });
  assert.equal(format(host, 'italic'), true);
  assert.equal(sent(), 'one *two*');
  assert.equal(commands(host).find(({ name }) => name === 'italic').on, true);
  assert.equal(insert(host, 'zero ', 0), true);
  assert.equal(sent(), 'zero one *two*');
});

test('plugins given to a box that is not in the page yet hold once it is served, their commands by a button too', async () => {
  const host = document.createElement('div');
  host.setAttribute('data-vera-markdown-editor', '');
  host.innerHTML = '<button type="button" data-vera-command="stamp">S</button><textarea aria-label="T">abc</textarea>';
  const { EditorView } = await import('@codemirror/view');
  setPlugins(host, [{ name: 'stamps', commands: { stamp: ({ text }) => ({ from: text.length, to: text.length, insert: '!', select: [text.length + 1, text.length + 1] }) }, extensions: () => EditorView.editorAttributes.of({ 'data-early': '' }) }]);
  document.body.replaceChildren(host);
  adopt(document);
  assert.equal(await ready(host), true);
  assert.ok(editorIn(host).hasAttribute('data-early'));
  host.querySelector('button').click();
  await task();
  assert.equal(host.querySelector('textarea').value, 'abc!');
});

test('data-vera-load="eager" loads it with nobody near (CONTROL: with none it waits)', async () => {
  const host = box('data-vera-load="eager"');
  adopt(document);
  for (let i = 0; i < 200 && !editorIn(host); i++) await task(10);
  assert.ok(editorIn(host));
  const waits = box();
  adopt(document);
  await task(200);
  assert.equal(editorIn(waits), null);
});

test('an entry that works on the editor reads its words from the box: a file on its way is shown in the page\'s own', async () => {
  const { uploads, uploadFiles } = await load('vera-components/markdown-editor/uploads');
  const host = box('data-vera-upload-label="Sending {name}"', '');
  setPlugins(host, [uploads({ upload: () => new Promise(() => {}) })]);
  await ready(host);
  uploadFiles(host, [new window.File(['x'], 'a.png', { type: 'image/png' })]);
  await task();
  assert.match(editorIn(host).textContent, /Sending a\.png/);
});

test('with its mark taken off the textarea is the page\'s again, and marked again it is served again', async () => {
  const host = box();
  await ready(host);
  host.removeAttribute('data-vera-markdown-editor');
  await task();
  assert.equal(editorIn(host), null);
  assert.equal(host.querySelector('textarea').hasAttribute('aria-hidden'), false);
  assert.equal(await ready(host), false, 'not one of ours');
  host.setAttribute('data-vera-markdown-editor', '');
  assert.equal(await ready(host), true);
});

test('a box in another has its own textarea and buttons, and the outer one its own', async () => {
  document.body.innerHTML = '<div data-vera-markdown-editor id="outer"><div data-vera-markdown-editor id="inner"><button type="button" data-vera-command="bold" aria-pressed="false">B</button><textarea aria-label="I">INNER</textarea></div><textarea aria-label="O">OUTER</textarea></div>';
  const [outer, inner] = ['outer', 'inner'].map((id) => document.getElementById(id));
  assert.deepEqual([await ready(outer), await ready(inner)], [true, true]);
  assert.equal(document.querySelectorAll('[data-vera-part="editor"]').length, 2);
  assert.equal(inner.querySelectorAll('[data-vera-part="editor"]').length, 1);
  const heard = [];
  outer.addEventListener('beforeformat', ({ target }) => heard.push(target.id));
  inner.querySelector('button').click();
  await task();
  assert.deepEqual(heard, ['inner']);
});

test('a tag of the same kind in the box keeps its own textarea', async () => {
  document.body.innerHTML = '<div data-vera-markdown-editor><vera-markdown-editor><textarea aria-label="I"></textarea></vera-markdown-editor><textarea aria-label="O"></textarea></div>';
  assert.equal(await ready(document.body.firstChild), true);
  assert.deepEqual([...document.querySelectorAll('textarea')].map((field) => field.hasAttribute('aria-hidden')), [false, true]);
});

test('a shadow root is served once it is adopted', async () => {
  const outside = document.body.appendChild(document.createElement('div'));
  const root = outside.attachShadow({ mode: 'open' });
  root.innerHTML = '<div data-vera-markdown-editor data-vera-load="eager"><textarea aria-label="T"></textarea></div>';
  await task(100);
  assert.equal(editorIn(root), null, 'CONTROL');
  adopt(root);
  for (let i = 0; i < 200 && !editorIn(root); i++) await task(10);
  assert.ok(editorIn(root));
});

test('development says what is missing, and nothing of a tag with its field', { skip: isProduction }, async () => {
  document.body.innerHTML = '';
  codes();
  document.body.innerHTML = '<div data-vera-markdown-editor></div>';
  adopt(document);
  for (let i = 0; i < 100 && said.length === 0; i++) await task(10);
  assert.match(said[0], /\[data-vera-markdown-editor\]/);
  assert.deepEqual(codes(), ['markdown-editor-no-textarea']);
  globalThis.customElements = window.customElements;
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  await load('vera-components/markdown-editor');
  document.body.innerHTML = '<vera-markdown-editor load="eager"><textarea aria-label="T"></textarea></vera-markdown-editor>';
  flush();
  for (let i = 0; i < 100 && !editorIn(document); i++) await task(10);
  assert.ok(editorIn(document), 'CONTROL: served');
  await task(50);
  assert.deepEqual(codes(), []);
});
