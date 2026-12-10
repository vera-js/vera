/**
 * **`./outline`, in jsdom, from source**: the headings written into the page's nav, nested by level with no item for a skipped one, the
 * heading the caret is under marked, a press that puts the caret there, nothing written while typing leaves the headings alike, and the
 * nav given back. Layout and real presses are the browser suite's.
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
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'DOMParser', 'getSelection'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { TextSelection } = await import('prosemirror-state');
const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { outline } = await import(new URL('outline/outline.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow'), borrowStyle: () => assert.fail('borrowStyle') };
/** An editor over `html` with the outline drawn into a fresh nav that holds a heading of the page's own. */
const make = (html, options) => {
  const nav = win.document.createElement('nav');
  nav.innerHTML = '<h2>Contents</h2>';
  const field = win.document.createElement('textarea');
  field.value = html;
  win.document.body.append(nav, field);
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [outline(nav, options)], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT });
  field.after(live.view.dom);
  /** The engine's view, which the live module keeps for tests. */
  return { nav, field, live, view: live.prose };
};
/** The list as words: each item's level and text, indented by how deep its list is. */
const shape = (nav) =>
  [...nav.querySelectorAll('[data-vera-part="outline-item"]')].map((button) => {
    let depth = 0;
    for (let list = button.closest('ol'); list !== null; list = list.parentElement.closest('ol')) depth++;
    return `${'  '.repeat(depth - 1)}${button.getAttribute('data-level')} ${button.textContent}`;
  });
const caretIn = (view, text) => {
  let found = -1;
  view.state.doc.descendants((node, at) => {
    if (found === -1 && node.isText && node.text.includes(text)) found = at + node.text.indexOf(text);
  });
  assert.ok(found >= 0, `CONTROL: "${text}" is in the document`);
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, found)));
};

test('the headings are written nested by level, a skipped level makes no item, and an earlier deeper heading is at the top', () => {
  const { nav, live } = make('<h3>pre</h3><h1>a</h1><h3>b</h3><h2>c</h2><h3>d</h3><h1>e</h1><p>text</p>');
  assert.equal(nav.firstElementChild.textContent, 'Contents', "CONTROL: the page's own heading stays first");
  assert.ok(nav.hasAttribute('data-vera-outline'), 'the nav is marked ours while live');
  assert.deepEqual(shape(nav), ['3 pre', '1 a', '  3 b', '  2 c', '    3 d', '1 e'], 'nested by level: an h3 after an h2 goes under it, one after an h1 under that');
  assert.equal(nav.querySelectorAll('li:empty').length, 0, 'no empty item for a skipped level');
  live.release();
});

test('an empty heading has the words for one and data-empty; the words are the page\'s to give', () => {
  const { nav, live } = make('<h2>one</h2><h2></h2>', { empty: 'Leere Überschrift' });
  const [, blank] = nav.querySelectorAll('[data-vera-part="outline-item"]');
  assert.equal(blank.textContent, 'Leere Überschrift');
  assert.ok(blank.hasAttribute('data-empty'));
  live.release();
});

test('the heading the caret is under is aria-current="location", and only it; none before the first heading', () => {
  const { nav, view, live } = make('<p>intro</p><h2>one</h2><p>under one</p><h2>two</h2><p>under two</p>');
  const current = () => [...nav.querySelectorAll('[aria-current]')].map((item) => `${item.textContent}=${item.getAttribute('aria-current')}`);
  caretIn(view, 'intro');
  assert.deepEqual(current(), [], 'before any heading: none');
  caretIn(view, 'under one');
  assert.deepEqual(current(), ['one=location']);
  caretIn(view, 'two');
  assert.deepEqual(current(), ['two=location'], 'in the heading itself');
  caretIn(view, 'under two');
  assert.deepEqual(current(), ['two=location']);
  live.release();
});

test('a press on an item puts the caret at its heading\'s start and focus in the editor', () => {
  const { nav, view, live } = make('<h2>one</h2><p>x</p><h2>two</h2>');
  caretIn(view, 'x');
  const [, second] = nav.querySelectorAll('[data-vera-part="outline-item"]');
  second.click();
  const { $from } = view.state.selection;
  assert.equal($from.parent.textContent, 'two');
  assert.equal($from.parentOffset, 0);
  assert.equal(win.document.activeElement, view.dom);
  live.release();
});

test('typing in a paragraph writes nothing in the nav; typing in a heading rewrites the list once (CONTROL)', () => {
  const { nav, view, live } = make('<h2>one</h2><p>body</p><h2>two</h2>');
  caretIn(view, 'body');
  const records = [];
  const watch = new win.MutationObserver((found) => records.push(...found));
  watch.observe(nav, { subtree: true, childList: true, attributes: true, characterData: true });
  for (const letter of 'abc') view.dispatch(view.state.tr.insertText(letter));
  assert.equal(watch.takeRecords().length + records.length, 0, 'three letters in a paragraph: no mutation');
  caretIn(view, 'one');
  watch.takeRecords();
  view.dispatch(view.state.tr.insertText('X'));
  assert.ok(watch.takeRecords().length > 0, 'CONTROL: a letter in a heading rewrites the list');
  assert.deepEqual(shape(nav), ['2 Xone', '2 two'], 'the new words, and two headings of one level side by side');
  watch.disconnect();
  live.release();
});

test('the nav is given back as it was found: its own heading, no list, no mark', () => {
  const { nav, live } = make('<h2>one</h2>');
  live.release();
  assert.equal(nav.innerHTML, '<h2>Contents</h2>');
  assert.equal(nav.hasAttribute('data-vera-outline'), false);
});
