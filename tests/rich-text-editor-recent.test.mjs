/**
 * **The blocks used last, in the `/` list, in jsdom, from source**: a bare list opens with them, newest first, three at most; a query lists
 * by match alone; a block the page refused is not one used. They last across visits only under a name the page gives (`remember`): then they
 * are in `localStorage` beside any other preference stored there, shared by editors given the same name and not by others; without the name
 * nothing is stored, and storage that throws leaves them to the visit.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@verajs/components-utils') return next(new URL('../packages/components-utils/src/index.ts', import.meta.url).href, context);
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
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

const { TextSelection } = await import('prosemirror-state');
const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive } = await import(new URL('live/live.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };
const STORED = 'vera-rich-text-editor:notes';

/** An editor over an empty paragraph; `remember` is the name the page gives, or null; `allow` answers the page's say over a command. */
const make = ({ remember = null, allow = () => true } = {}) => {
  const field = win.document.createElement('textarea');
  field.value = '<p></p>';
  win.document.body.append(field);
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: (name) => allow(name), onMove: () => {}, lend: UNLENT, remember: () => remember });
  field.after(live.view.dom);
  const view = live.prose;
  const type = (text) => {
    for (const letter of text) {
      const { from, to } = view.state.selection;
      if (!view.someProp('handleTextInput', (handle) => handle(view, from, to, letter))) view.dispatch(view.state.tr.insertText(letter, from, to));
    }
  };
  /** This editor's own list, as its editable names it while open: several editors share the page. */
  const list = () => win.document.getElementById(view.dom.getAttribute('aria-controls') ?? '') ?? null;
  /** The bare list's first group and its labels, after a fresh slash in a fresh empty paragraph at the end. */
  const bare = () => {
    view.dispatch(view.state.tr.insert(view.state.doc.content.size, view.state.schema.nodes.paragraph.create()));
    view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc)));
    type('/');
    const group = list().querySelector('[data-vera-part="inserter-group"]')?.textContent ?? '';
    const labels = [...list().querySelectorAll('[data-vera-part="inserter-label"]')].map((label) => label.textContent);
    view.dom.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    view.dispatch(view.state.tr.delete(view.state.selection.from - 1, view.state.selection.from));
    return { group, labels };
  };
  /** A block chosen by its label from a query. */
  const choose = (query, label) => {
    view.dispatch(view.state.tr.insert(view.state.doc.content.size, view.state.schema.nodes.paragraph.create()));
    view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc)));
    type(`/${query}`);
    const option = [...list().querySelectorAll('[role="option"]')].find((row) => row.querySelector('[data-vera-part="inserter-label"]').textContent === label);
    assert.ok(option, `CONTROL: "${label}" is listed for "${query}"`);
    option.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
  };
  const done = () => {
    live.release();
    field.remove();
    live.view.dom.remove();
  };
  return { bare, choose, list, type, view, done };
};
/** The labels of a bare list's recent group, where it opens with one: what precedes the full list. */
const recentIn = (editor) => {
  const { group, labels } = editor.bare();
  return group === 'Recently used' ? labels.slice(0, labels.length - editor.everything) : [];
};

test('a bare list opens with the blocks used last, newest first, three at most; a query lists by match alone; nothing is stored', () => {
  win.localStorage.clear();
  const editor = make();
  const first = editor.bare();
  assert.notEqual(first.group, 'Recently used', 'CONTROL: nothing used yet, no recent group');
  editor.everything = first.labels.length;
  editor.choose('sub', 'Subheading');
  editor.choose('quote', 'Quote');
  assert.deepEqual(recentIn(editor), ['Quote', 'Subheading']);
  editor.choose('sub', 'Subheading');
  assert.deepEqual(recentIn(editor), ['Subheading', 'Quote'], 'used again, first again, once');
  editor.choose('code', 'Code');
  editor.choose('bul', 'Bulleted list');
  assert.deepEqual(recentIn(editor), ['Bulleted list', 'Code', 'Subheading'], 'three at most');
  editor.type('/sub');
  assert.equal(editor.list().querySelector('[data-vera-part="inserter-group"]').textContent === 'Recently used', false, 'a query lists by match alone');
  assert.equal(win.localStorage.length, 0, 'without a name, nothing is stored');
  editor.done();
});

test('a block the page refused is not one used', () => {
  win.localStorage.clear();
  const editor = make({ allow: (name) => name !== 'quote' });
  editor.everything = editor.bare().labels.length;
  editor.choose('quote', 'Quote');
  assert.deepEqual(recentIn(editor), [], 'refused: not used');
  editor.choose('sub', 'Subheading');
  assert.deepEqual(recentIn(editor), ['Subheading'], 'CONTROL: one that ran is');
  editor.done();
});

test('under a name the page gives, they are stored beside its other preferences and shared by editors given the same name', () => {
  win.localStorage.clear();
  win.localStorage.setItem(STORED, JSON.stringify({ theme: 'dark' }));
  const one = make({ remember: 'notes' });
  one.everything = one.bare().labels.length;
  one.choose('sub', 'Subheading');
  const stored = JSON.parse(win.localStorage.getItem(STORED));
  assert.equal(stored.theme, 'dark', 'the other preference kept');
  assert.equal(Array.isArray(stored.recent) && stored.recent.length, 1, 'one block used, stored');
  const two = make({ remember: 'notes' });
  two.everything = one.everything;
  assert.deepEqual(recentIn(two), ['Subheading'], 'the same name: shared, as on a later visit');
  two.choose('quote', 'Quote');
  assert.deepEqual(recentIn(one), ['Quote', 'Subheading'], 'read again as the list opens');
  const other = make({ remember: 'other' });
  other.everything = one.everything;
  assert.deepEqual(recentIn(other), [], 'another name: its own');
  for (const editor of [one, two, other]) editor.done();
});

test('storage that throws leaves the blocks used last to the visit', () => {
  win.localStorage.clear();
  const own = Object.getOwnPropertyDescriptor(win, 'localStorage');
  Object.defineProperty(win, 'localStorage', { configurable: true, get: () => { throw new win.DOMException('denied', 'SecurityError'); } });
  try {
    assert.throws(() => win.localStorage, /denied/, 'CONTROL: storage throws');
    const editor = make({ remember: 'notes' });
    editor.everything = editor.bare().labels.length;
    editor.choose('sub', 'Subheading');
    assert.deepEqual(recentIn(editor), ['Subheading']);
    editor.done();
  } finally {
    if (own) Object.defineProperty(win, 'localStorage', own);
    else delete win.localStorage;
  }
});
