/**
 * **The List View plugin, in jsdom, from source**: the rows the document gives, a keystroke rewriting only its own row, the chosen row,
 * a press, Shift and a press, the keys, a move with one undo, and the nav given back. The handle's drag needs layout: the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

/** The sources name each other as the build writes them; `./live` by its package name, as the List View imports it. */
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

const { TextSelection } = await import('prosemirror-state');
const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { listView } = await import(new URL('list-view/list-view.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };
const HTML = '<h2>Title</h2><p>one</p><ul><li><p>a</p></li><li><p>b</p></li></ul><blockquote><p>said</p></blockquote>';

/** An editor over `html` with a List View in a nav that already holds the page's own heading. */
const make = (html = HTML, options) => {
  const field = win.document.createElement('textarea');
  field.value = html;
  const nav = win.document.createElement('nav');
  nav.setAttribute('aria-label', 'List View');
  nav.append(Object.assign(win.document.createElement('h2'), { textContent: 'Blocks' }));
  win.document.body.append(field, nav);
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [listView(nav, options)], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT });
  field.after(live.view.dom);
  const view = live.prose;
  const items = () => [...nav.querySelectorAll('[data-vera-part="list-view-item"]')];
  const labels = () => items().map((item) => `${item.getAttribute('aria-level')} ${item.getAttribute('aria-label')}`);
  const at = (text) => {
    let found = -1;
    view.state.doc.descendants((node, pos) => {
      if (found === -1 && node.isText && node.text.includes(text)) found = pos + node.text.indexOf(text);
    });
    assert.ok(found >= 0, `CONTROL: "${text}" is in the document`);
    return found;
  };
  const caret = (text) => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at(text))));
  const key = (item, k, more = {}) => item.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more }));
  let released = false;
  const release = () => {
    if (!released) live.release();
    released = true;
  };
  const done = () => {
    release();
    field.remove();
    nav.remove();
    live.view.dom.remove();
  };
  return { field, nav, live, view, items, labels, at, caret, key, release, done };
};

test('a row for every top block and one level in for a container: kind, words, level and place', () => {
  const { nav, labels, items, done } = make();
  assert.deepEqual(labels(), [
    '1 Heading 2: Title',
    '1 Paragraph: one',
    '1 Bulleted list: ab',
    '2 Item: a',
    '2 Item: b',
    '1 Quote: said',
    '2 Paragraph: said',
  ]);
  assert.equal(nav.getAttribute('role'), null, 'the nav keeps its own role');
  assert.equal(nav.querySelector('[role="tree"]').getAttribute('aria-label'), 'List View', 'the tree is named by the nav');
  const item = items()[3];
  assert.deepEqual([item.getAttribute('aria-setsize'), item.getAttribute('aria-posinset')], ['2', '1'], 'an item is first of two');
  assert.ok(nav.hasAttribute('data-vera-list-view'), 'the nav carries the mark the look keys on');
  done();
});

test('names: a page names a kind in its own words', () => {
  const { labels, done } = make('<p>x</p>', { names: { paragraph: 'Texte' } });
  assert.deepEqual(labels(), ['1 Texte: x']);
  done();
});

test('a div of the page\'s is a group, with a row for each block in it', () => {
  const { labels, done } = make('<div class="x"><h2>a</h2><p>b</p></div><section>c</section>');
  assert.deepEqual(labels(), ['1 Group: ab', '2 Heading 2: a', '2 Paragraph: b', '1 Group: c', '2 Paragraph: c']);
  done();
});

test('an empty block: its row says its kind alone, and is marked empty', () => {
  const { items, done } = make('<p>full</p><p></p>');
  const [full, empty] = items();
  assert.equal(full.hasAttribute('data-empty'), false, 'CONTROL: a block with text is not marked');
  assert.equal(empty.hasAttribute('data-empty'), true);
  assert.equal(empty.getAttribute('aria-label'), 'Paragraph');
  done();
});

test('a keystroke rewrites its own row only: every other row is the same element, untouched', async () => {
  const { nav, view, items, at, done } = make();
  const before = items();
  const seen = new win.MutationObserver(() => {});
  seen.observe(nav, { subtree: true, childList: true, attributes: true, characterData: true });
  view.dispatch(view.state.tr.insertText('!', at('one') + 3));
  const records = seen.takeRecords();
  seen.disconnect();
  const after = items();
  assert.equal(after.length, before.length);
  assert.ok(records.length > 0, 'CONTROL: the typed block\'s row was written');
  const touched = new Set(records.map((record) => (record.target.nodeType === 1 ? record.target : record.target.parentElement).closest('[data-vera-part="list-view-item"]')));
  assert.deepEqual([...touched].map((item) => item?.getAttribute('aria-label')), ['Paragraph: one!'], 'only the typed row is written');
  for (let i = 0; i < before.length; i++) assert.equal(after[i], before[i], `row ${i} is the same element`);
  assert.equal(records.filter((record) => record.attributeName === 'aria-selected' || record.attributeName === 'tabindex').length, 0, 'no chosen-row or Tab-stop write');
  done();
});

test('the caret moving to another block moves aria-selected by two writes, whatever the length of the document', () => {
  const { nav, caret, done } = make(`<p>first</p>${'<p>more</p>'.repeat(200)}<p>last</p>`);
  caret('first');
  const seen = new win.MutationObserver(() => {});
  seen.observe(nav, { subtree: true, attributes: true });
  caret('last');
  const records = seen.takeRecords();
  seen.disconnect();
  assert.deepEqual(records.map((record) => `${record.target.getAttribute('aria-label')} ${record.attributeName}=${record.target.getAttribute(record.attributeName)}`), [
    'Paragraph: first aria-selected=false',
    'Paragraph: last aria-selected=true',
  ]);
  done();
});

test('the chosen row is the innermost block around the caret, and it alone', () => {
  const { items, caret, done } = make();
  const chosen = () => items().filter((item) => item.getAttribute('aria-selected') === 'true').map((item) => item.getAttribute('aria-label'));
  caret('b');
  assert.deepEqual(chosen(), ['Item: b']);
  caret('one');
  assert.deepEqual(chosen(), ['Paragraph: one']);
  caret('said');
  assert.deepEqual(chosen(), ['Paragraph: said']);
  done();
});

test('a press chooses its block: the caret into a block of text, a container chosen whole; the editor has the focus', () => {
  const { view, items, done } = make();
  items()[6].click();
  assert.equal(view.state.selection.$from.parent.textContent, 'said');
  assert.equal(win.document.activeElement, view.dom);
  items()[1].click();
  assert.equal(view.state.selection.$from.parent.textContent, 'one');
  items()[5].click();
  assert.equal(view.state.selection.node?.type.name, 'quote', 'the quote row chooses the quote, as Gutenberg chooses a block');
  done();
});

test('Shift and a press: every block from the chosen row to this one; across levels, a plain press', () => {
  const { view, items, caret, done } = make();
  caret('Title');
  items()[5].dispatchEvent(new win.MouseEvent('click', { bubbles: true, shiftKey: true }));
  const { $from, $to } = view.state.selection;
  assert.deepEqual([$from.parent.textContent, $to.parent.textContent], ['Title', 'said']);
  caret('Title');
  items()[3].dispatchEvent(new win.MouseEvent('click', { bubbles: true, shiftKey: true }));
  assert.equal(view.state.selection.node?.type.name, 'list_item', 'a row one level in is chosen alone');
  assert.equal(view.state.selection.node?.textContent, 'a');
  done();
});

test('the keys walk the rows with one Tab stop; Enter chooses', () => {
  const { view, items, key, done } = make();
  assert.equal(items().filter((item) => item.tabIndex === 0).length, 1, 'one Tab stop');
  items()[0].focus();
  key(items()[0], 'ArrowDown');
  assert.equal(win.document.activeElement, items()[1]);
  key(items()[1], 'End');
  assert.equal(win.document.activeElement, items()[6]);
  key(items()[6], 'Home');
  assert.equal(win.document.activeElement, items()[0]);
  assert.equal(items().filter((item) => item.tabIndex === 0).length, 1, 'still one Tab stop');
  key(items()[0], 'Enter');
  assert.equal(view.state.selection.$from.parent.textContent, 'Title');
  done();
});

test('Alt+↓ moves a block among its own, its row keeps the focus, and one undo puts it back', () => {
  const { field, live, items, labels, key, done } = make();
  const flat = () => field.value.replace(/\n/g, '');
  const before = flat();
  items()[1].focus();
  key(items()[1], 'ArrowDown', { altKey: true });
  assert.deepEqual(labels().slice(0, 3), ['1 Heading 2: Title', '1 Bulleted list: ab', '2 Item: a']);
  assert.equal(win.document.activeElement?.getAttribute('aria-label'), 'Paragraph: one', 'the moved block\'s row has the focus');
  assert.notEqual(flat(), before);
  live.format('undo');
  assert.equal(flat(), before, 'one undo');
  done();
});

test('Alt+↑ moves an item among its list\'s items; the first block goes nowhere', () => {
  const { labels, items, key, done } = make();
  const first = labels();
  key(items()[0], 'ArrowUp', { altKey: true });
  assert.deepEqual(labels(), first, 'the first block has nowhere up to go');
  key(items()[4], 'ArrowUp', { altKey: true });
  assert.deepEqual(labels().slice(2, 5), ['1 Bulleted list: ba', '2 Item: b', '2 Item: a']);
  done();
});

/** A handle held, slid over the last row and let go, with `change` dispatched while it is held. jsdom has no layout: every row is at 0. */
const holdAndDrop = ({ nav, view, items }, change) => {
  const handleOf = (item) => item.querySelector('[data-vera-part="list-view-handle"]');
  win.Element.prototype.setPointerCapture ??= () => {};
  const last = () => items().at(-1);
  win.document.elementFromPoint = () => last();
  handleOf(items()[1]).dispatchEvent(new win.MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
  assert.ok(nav.hasAttribute('data-moving'), 'CONTROL: the row is held');
  nav.querySelector('[role="tree"]').dispatchEvent(new win.MouseEvent('pointermove', { bubbles: true, clientX: 5, clientY: 10 }));
  change?.(view);
  nav.querySelector('[role="tree"]').dispatchEvent(new win.MouseEvent('pointerup', { bubbles: true, clientX: 5, clientY: 10 }));
};

test('a document change while a row is held lets it go: nothing moves, and the change stands', () => {
  const control = make('<p>one</p><p>two</p><p>three</p>');
  holdAndDrop(control);
  assert.deepEqual(control.labels(), ['1 Paragraph: one', '1 Paragraph: three', '1 Paragraph: two'], 'CONTROL: held and let go over the last row, the block moves');
  control.done();

  const changed = make('<p>one</p><p>two</p><p>three</p>');
  holdAndDrop(changed, (view) => view.dispatch(view.state.tr.insert(0, view.state.schema.nodes.paragraph.create(null, view.state.schema.text('new')))));
  assert.deepEqual(changed.labels(), ['1 Paragraph: new', '1 Paragraph: one', '1 Paragraph: two', '1 Paragraph: three']);
  assert.equal(changed.nav.hasAttribute('data-moving'), false, 'the hold is over');
  changed.done();
});

test('the nav is given back as the page wrote it when the editor goes', () => {
  const { nav, release, done } = make();
  assert.ok(nav.querySelector('[role="tree"]'), 'CONTROL: the tree is in the nav while live');
  release();
  assert.equal(nav.innerHTML, '<h2>Blocks</h2>');
  assert.equal(nav.hasAttribute('data-vera-list-view'), false);
  done();
});
