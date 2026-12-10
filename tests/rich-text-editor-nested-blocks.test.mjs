/**
 * **The block a handle stands for, in jsdom, from source** (Brian, 2026-12-10: a box dropped into a numbered list could not be dragged out,
 * the handle stayed on the list): from the caret outward, the innermost block that can leave its holder with the holder still whole. A quote
 * in a list's item beside the item's paragraph is its own block; a list item's only paragraph is the item; a quote's only paragraph is the
 * quote, and one of two is itself. A top-level paragraph is the CONTROL: it keeps the one handle it always had. A nested block a node
 * selection holds is drawn chosen, as a top one is.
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

const { NodeSelection, TextSelection } = await import('prosemirror-state');
const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { movableAt } = await import(new URL('live/marks.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };
const make = (html) => {
  const field = win.document.createElement('textarea');
  field.value = html;
  win.document.body.append(field);
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT });
  field.after(live.view.dom);
  const view = live.prose;
  /** The block the handle stands for with the caret in `text`: its node's name and its text. */
  const blockFor = (text) => {
    let at = -1;
    view.state.doc.descendants((node, pos) => {
      if (at === -1 && node.isText && node.text.includes(text)) at = pos + node.text.indexOf(text) + 1;
    });
    assert.ok(at > 0, `CONTROL: "${text}" is in the document`);
    const start = movableAt(view.state.doc.resolve(at));
    const node = view.state.doc.nodeAt(start);
    return `${node.type.name}:${node.textContent}`;
  };
  const done = () => {
    live.release();
    field.remove();
    live.view.dom.remove();
  };
  return { view, blockFor, done };
};

test('a top-level paragraph keeps its one handle (CONTROL); a quote in a list item is its own block; an item is an item', () => {
  const { blockFor, done } = make('<p>first</p><ol><li><p>soak</p><blockquote><p>ten minutes</p></blockquote></li><li><p>flatten</p></li></ol>');
  assert.equal(blockFor('first'), 'paragraph:first', 'CONTROL: a top-level paragraph');
  assert.equal(blockFor('ten minutes'), 'quote:ten minutes', 'the quote in the item, not the list');
  assert.equal(blockFor('soak'), 'list_item:soakten minutes', "the item's first paragraph cannot leave it: the item");
  assert.equal(blockFor('flatten'), 'list_item:flatten');
  done();
});

test("a quote's only paragraph is the quote; one of two is itself; a one-item list is the list", () => {
  const { blockFor, done } = make('<blockquote><p>alone</p></blockquote><blockquote><p>one</p><p>two</p></blockquote><ul><li><p>only</p></li></ul>');
  assert.equal(blockFor('alone'), 'quote:alone');
  assert.equal(blockFor('two'), 'paragraph:two');
  assert.equal(blockFor('only'), 'bullet_list:only', 'its item cannot leave a list of one');
  done();
});

test('a nested block a node selection holds is drawn chosen, as a top one is', () => {
  const { view, done } = make('<ol><li><p>soak</p><blockquote><p>ten minutes</p></blockquote></li></ol>');
  let quote = -1;
  view.state.doc.descendants((node, pos) => {
    if (quote === -1 && node.type.name === 'quote') quote = pos;
  });
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, quote)));
  assert.equal(view.dom.querySelector('blockquote').getAttribute('data-vera-block'), 'selected');
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 2)));
  assert.equal(view.dom.querySelector('[data-vera-block="selected"]'), null, 'CONTROL: a caret chooses nothing');
  done();
});

/** A node selection of the first node named `name` whose text is `text`, as the handle makes one. */
const choose = (view, name, text) => {
  let at = -1;
  view.state.doc.descendants((node, pos) => {
    if (at === -1 && node.type.name === name && node.textContent === text) at = pos;
  });
  assert.ok(at >= 0, `CONTROL: a ${name} "${text}" is in the document`);
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at)));
};

test('Alt+Up on a nested block moves it among its holder\'s children and keeps it chosen; on a top block it moves the top block (CONTROL)', () => {
  const field = win.document.createElement('textarea');
  field.value = '<p>top</p><ol><li><p>soak</p></li><li><p>flatten</p></li></ol><blockquote><p>one</p><p>two</p></blockquote>';
  win.document.body.append(field);
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT });
  field.after(live.view.dom);
  const view = live.prose;
  choose(view, 'list_item', 'flatten');
  assert.equal(live.format('move-up'), true);
  assert.equal(field.value, '<p>top</p>\n<ol><li><p>flatten</p></li><li><p>soak</p></li></ol>\n<blockquote><p>one</p><p>two</p></blockquote>', 'the item, inside its list');
  assert.equal(view.state.selection.node?.textContent, 'flatten', 'still chosen');
  choose(view, 'paragraph', 'two');
  assert.equal(live.format('move-up'), true);
  assert.ok(field.value.endsWith('<blockquote><p>two</p><p>one</p></blockquote>'), "the quote's paragraph, inside its quote");
  choose(view, 'quote', 'twoone');
  assert.equal(live.format('move-up'), true);
  assert.ok(field.value.startsWith('<p>top</p>\n<blockquote>'), 'CONTROL: a top block moves among the top blocks');
  live.release();
  field.remove();
  live.view.dom.remove();
});

test("where the holder would refuse the new order nothing moves: a quote does not go above its item's paragraph", () => {
  const field = win.document.createElement('textarea');
  field.value = '<ol><li><p>soak</p><blockquote><p>ten minutes</p></blockquote></li></ol>';
  win.document.body.append(field);
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT });
  field.after(live.view.dom);
  const view = live.prose;
  const before = view.state.doc;
  choose(view, 'quote', 'ten minutes');
  assert.equal(live.format('move-up'), false, 'refused');
  assert.equal(view.state.doc.eq(before), true, 'the document unchanged');
  assert.equal(live.format('move-down'), false, 'CONTROL: nothing below it in the item either');
  live.release();
  field.remove();
  live.view.dom.remove();
});
