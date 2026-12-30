/**
 * **The page's own box around a `<textarea>` of HTML and its toolbar, in jsdom, both builds**: served at its mark, its commands by `data-vera-command`, its functions, plugins given before it
 * is served, a text it would lose part of, a mark taken off, one box in another, a shadow root, and the development lines.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const { window } = dom;
for (const key of ['window', 'document', 'HTMLElement', 'Window', 'Text', 'Range', 'ShadowRoot', 'getComputedStyle', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver', 'DOMParser', 'getSelection', 'KeyboardEvent']) globalThis[key] = window[key];
/** This DOM has no layout, and CodeMirror measures. */
window.Range.prototype.getClientRects = () => [];
window.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });
const { document } = window;
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const codes = () => said.splice(0).map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]);
const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const plain = await load('vera-components/rich-text-editor/plain');
const { adopt, format, ready, setPlugins, setUpload } = plain;
const box = (more = '', text = '<p>one</p>') => {
  document.body.innerHTML = `<form><div data-vera-rich-text-editor ${more}><div role="toolbar" aria-label="Formatting"><button type="button" data-vera-command="heading" value="2" aria-pressed="false">H</button><button type="button" id="old" data-format="heading" value="3">I</button></div><textarea aria-label="T" name="t">${text}</textarea></div></form>`;
  return document.querySelector('[data-vera-rich-text-editor]');
};
const editorIn = (host) => host.querySelector('[data-vera-part="editor"]');
const sent = () => new window.FormData(document.querySelector('form')).get('t');

test('a box with the mark has its textarea edited in place, says live, names its toolbar, and defines nothing', async () => {
  const host = box();
  const own = Object.getOwnPropertyNames(host);
  assert.equal(await ready(host), true);
  assert.ok(editorIn(host), 'the live editor');
  assert.equal(host.querySelector('textarea').getAttribute('aria-hidden'), 'true');
  assert.deepEqual(Object.getOwnPropertyNames(host).filter((name) => !own.includes(name) && !name.startsWith('_$')), [], 'no method of ours on an element of the page');
  assert.deepEqual([...host.attributes].map(({ name, value }) => [name, value]), [['data-vera-rich-text-editor', ''], ['data-vera-state', 'live']]);
  assert.equal(host.querySelector('[role="toolbar"]').getAttribute('data-vera-part'), 'toolbar');
});

test('a press on a button runs its data-vera-command, the page may refuse it, and the button says whether it is on (CONTROL: the tag\'s data-format does nothing)', async () => {
  const host = box();
  await ready(host);
  document.getElementById('old').click();
  await task();
  assert.equal(sent(), '<p>one</p>');
  const refuse = (event) => event.preventDefault();
  host.addEventListener('beforeformat', refuse);
  const button = host.querySelector('[data-vera-command]');
  button.click();
  await task();
  assert.equal(sent(), '<p>one</p>');
  host.removeEventListener('beforeformat', refuse);
  button.click();
  await task();
  assert.match(sent(), /^<h2[^>]*>one<\/h2>$/);
  for (let i = 0; i < 50 && button.getAttribute('aria-pressed') !== 'true'; i++) await task(10);
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  assert.equal(format(host, 'heading', '3'), true);
  assert.match(sent(), /^<h3[^>]*>one<\/h3>$/);
});

test('plugins given to a box that is not in the page yet hold once it is served', async () => {
  const host = document.createElement('div');
  host.setAttribute('data-vera-rich-text-editor', '');
  host.innerHTML = '<textarea aria-label="T"><p>a</p></textarea>';
  const ran = [];
  setPlugins(host, [{ name: 'stamps', commands: { stamp: () => () => ran.push('stamp') > 0 } }]);
  setUpload(host, () => Promise.resolve('/a.png'));
  document.body.replaceChildren(host);
  adopt(document);
  assert.equal(await ready(host), true);
  assert.equal(format(host, 'stamp'), true);
  assert.ok(ran.length > 0);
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

test('a text it would lose part of stays in the textarea with the page\'s own note, and data-vera-lossy opens it ("false" is off)', async () => {
  const frame = '<p>one</p><iframe></iframe>';
  const kept = box('data-vera-kept-note="As it is"', frame);
  assert.equal(await ready(kept), false);
  assert.deepEqual([kept.getAttribute('data-vera-state'), kept.querySelector('textarea').getAttribute('aria-description'), kept.querySelector('[data-vera-command]').hidden], ['kept', 'As it is', true]);
  const ours = box('data-vera-lossy="false"', frame);
  assert.equal(await ready(ours), false);
  assert.match(ours.getAttribute('data-vera-kept-note'), /Shown as HTML/);
  assert.equal(await ready(box('data-vera-lossy', frame)), true);
  codes();
});

test('with its mark taken off the textarea is the page\'s again, and marked again it is served again', async () => {
  const host = box();
  await ready(host);
  host.removeAttribute('data-vera-rich-text-editor');
  await task();
  assert.equal(editorIn(host), null);
  assert.equal(host.querySelector('textarea').hasAttribute('aria-hidden'), false);
  assert.equal(await ready(host), false, 'not one of ours');
  host.setAttribute('data-vera-rich-text-editor', '');
  assert.equal(await ready(host), true);
});

test('a box in another has its own textarea and buttons, and the outer one its own', async () => {
  document.body.innerHTML = '<div data-vera-rich-text-editor id="outer"><div data-vera-rich-text-editor id="inner"><button type="button" data-vera-command="bold" aria-pressed="false">B</button><textarea aria-label="I">INNER</textarea></div><textarea aria-label="O">OUTER</textarea></div>';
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

test('a shadow root is served once it is adopted', async () => {
  const outside = document.body.appendChild(document.createElement('div'));
  const root = outside.attachShadow({ mode: 'open' });
  root.innerHTML = '<div data-vera-rich-text-editor data-vera-load="eager"><textarea aria-label="T"></textarea></div>';
  await task(100);
  assert.equal(editorIn(root), null, 'CONTROL');
  adopt(root);
  for (let i = 0; i < 200 && !editorIn(root); i++) await task(10);
  assert.ok(editorIn(root));
});

test('development says what is missing, and nothing of a tag with its field', { skip: isProduction }, async () => {
  document.body.innerHTML = '';
  codes();
  document.body.innerHTML = '<div data-vera-rich-text-editor></div>';
  adopt(document);
  for (let i = 0; i < 100 && said.length === 0; i++) await task(10);
  assert.match(said[0], /\[data-vera-rich-text-editor\]/);
  assert.deepEqual(codes(), ['rich-text-editor-no-textarea']);
  globalThis.customElements = window.customElements;
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  await load('vera-components/rich-text-editor');
  document.body.innerHTML = '<vera-rich-text-editor load="eager"><textarea aria-label="T"></textarea></vera-rich-text-editor>';
  flush();
  for (let i = 0; i < 100 && !editorIn(document); i++) await task(10);
  assert.ok(editorIn(document), 'CONTROL: served');
  await task(50);
  assert.deepEqual(codes(), []);
});
