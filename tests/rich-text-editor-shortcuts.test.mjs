/**
 * **The keyboard shortcuts panel and the key table, in jsdom, from source**: the table holds the commands with words and every key each
 * answers to; a page's plugin that takes one of our keys is shown as the page's command; the panel draws it in the page's dialog with the
 * keys as the platform writes them; Shift+Alt+H opens it; the dialog is given back as it was.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@verajs/components-utils') return next(new URL('../packages/components-utils/src/index.ts', import.meta.url).href, context);
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
    if (specifier === '@vera-components/rich-text-editor/live')
      return next(new URL('../packages/components/rich-text-editor/src/live/live.ts', import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'DOMParser', 'getSelection'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive, keysOf } = await import(new URL('live/live.ts', SRC).href);
const { shortcuts, keyWords } = await import(new URL('shortcuts/shortcuts.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };
const make = (plugins = []) => {
  const field = win.document.createElement('textarea');
  field.value = '<p>one</p>';
  win.document.body.append(field);
  const asked = [];
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins, lossy: () => false, prompt: () => '', before: (name) => (asked.push(name), true), onMove: () => {}, lend: UNLENT });
  field.after(live.view.dom);
  const done = () => {
    live.release();
    field.remove();
    live.view.dom.remove();
  };
  return { live, view: live.prose, field, asked, done };
};
const rows = (view) => keysOf(view.state).map(({ name, words, keys }) => `${name} ${words}: ${keys.join(' ')}`);

test('the key table: each command with words, every key it answers to; the editor\'s own typing keys are not in it', () => {
  const { view, done } = make();
  assert.deepEqual(rows(view), [
    'bold Bold: Mod-b',
    'italic Italic: Mod-i',
    'strike Strikethrough: Mod-Shift-x',
    'code Inline code: Mod-e',
    'line-break Line break: Shift-Enter',
    'leave-code Leave a code block: Mod-Enter',
    'undo Undo: Mod-z',
    'redo Redo: Mod-Shift-z Mod-y',
    'move-up Move the block up: Alt-ArrowUp',
    'move-down Move the block down: Alt-ArrowDown',
  ]);
  done();
});

test('a page\'s plugin that takes one of our keys is shown as the command the key runs, not the one it shadows', () => {
  const mine = { name: 'mine', commands: { mark: () => () => true }, keys: { 'Mod-b': 'mark' }, labels: { mark: 'Mark it' } };
  const control = make();
  assert.ok(rows(control.view).includes('bold Bold: Mod-b'), 'CONTROL: without the page\'s plugin, Mod-b is Bold');
  control.done();
  const { view, done } = make([mine]);
  const table = rows(view);
  assert.equal(table.some((row) => row.startsWith('bold ')), false, 'Bold has no key left, so no row');
  assert.ok(table.includes('mark Mark it: Mod-b'));
  done();
});

test('keys as the platform writes them, its modifiers in its own order (Apple\'s menus: ⌃⌥⇧⌘; elsewhere Ctrl+Alt+Shift)', () => {
  const keys = ['Mod-Shift-z', 'Shift-Alt-h', 'Alt-ArrowUp', 'Shift-Enter', 'Mod-b'];
  assert.deepEqual(keys.map((key) => keyWords(key, false)), ['Ctrl+Shift+Z', 'Alt+Shift+H', 'Alt+↑', 'Shift+Enter', 'Ctrl+B']);
  assert.deepEqual(keys.map((key) => keyWords(key, true)), ['⇧⌘Z', '⌥⇧H', '⌥↑', '⇧Enter', '⌘B']);
});

test('a key that is itself "-" or a space is named, not split away', () => {
  const keys = ['Mod--', 'Mod-Shift--', 'Mod- ', '-'];
  assert.deepEqual(keys.map((key) => keyWords(key, false)), ['Ctrl+-', 'Ctrl+Shift+-', 'Ctrl+Space', '-']);
  assert.deepEqual(keys.map((key) => keyWords(key, true)), ['⌘-', '⇧⌘-', '⌘Space', '-']);
});

test('the panel: a table in the page\'s dialog, a row per command, its own key among them; Shift+Alt+H opens it; given back when the editor goes', () => {
  const dialog = win.document.body.appendChild(win.document.createElement('dialog'));
  dialog.append(Object.assign(win.document.createElement('h2'), { textContent: 'Keys' }));
  let opened = 0;
  /** jsdom has no modal dialogs: the opening is counted. */
  dialog.showModal = () => {
    opened++;
    dialog.setAttribute('open', '');
  };
  const { live, field, asked, done } = make([shortcuts(dialog, { columns: ['Action', 'Keys'], or: 'oder' })]);
  let inputs = 0;
  field.addEventListener('input', () => inputs++);
  const table = dialog.querySelector('[data-vera-part="shortcuts-table"]');
  assert.ok(table, 'the table is in the dialog');
  assert.deepEqual([...table.tHead.rows[0].cells].map((cell) => cell.textContent), ['Action', 'Keys']);
  const said = [...table.tBodies[0].rows].map((row) => `${row.cells[0].textContent}: ${row.cells[1].textContent}`);
  assert.ok(said.includes('Redo: Ctrl+Shift+Z oder Ctrl+Y'), `the page's word between two keys: ${said.join(' | ')}`);
  assert.ok(said.includes('Keyboard shortcuts: Alt+Shift+H'), 'the panel\'s own key is in it');
  assert.equal(table.querySelectorAll('tbody th[scope="row"]').length, said.length, 'each row is headed by its command');
  assert.equal(dialog.hasAttribute('data-vera-shortcuts'), true);
  assert.equal(live.format('shortcuts'), true);
  assert.equal(opened, 1);
  assert.deepEqual([asked, inputs], [['shortcuts'], 0], 'the page is asked, as for any command, so it may show its own help; nothing is written');
  assert.equal(live.format('shortcuts'), true, 'open already, it stays open');
  assert.equal(opened, 1);
  done();
  assert.equal(dialog.innerHTML, '<h2>Keys</h2>', 'the dialog as the page wrote it');
  assert.equal(dialog.hasAttribute('data-vera-shortcuts'), false);
  dialog.remove();
});
