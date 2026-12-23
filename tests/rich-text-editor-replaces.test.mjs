/**
 * **A page's plugin takes the place of ours** (`replaces: true`), in jsdom, from source: its command and its `active` answer by the name of
 * ours, and its `link` mark, with an attribute of its own, keeps its place and works with our link commands. The CONTROL is the same plugin
 * without `replaces`, refused as a taken name, as before; the core's `paragraph` is refused even with it.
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

const make = (html, plugins, from = 1, to = from) => {
  const field = win.document.createElement('textarea');
  field.value = html;
  win.document.body.append(field);
  let live;
  try {
    live = createLive({ field, host: win.document.body, label: 'Text', plugins, lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT });
  } catch (error) {
    field.remove();
    throw error;
  }
  field.after(live.view.dom);
  const view = live.prose;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)));
  const done = () => {
    live.release();
    field.remove();
    live.view.dom.remove();
  };
  return { field, live, view, done };
};

/** A `bold` of the page's: it records its runs and says it is always on. */
const pageBold = (replaces) => {
  const runs = [];
  return { runs, plugin: { name: 'page-bold', replaces, commands: { bold: (value) => (_state, dispatch) => { if (dispatch !== undefined) runs.push(value ?? null); return true; } }, active: { bold: () => true } } };
};

test('control: without replaces, a name of ours is refused as taken', () => {
  assert.throws(() => make('<p>a</p>', [pageBold(false).plugin]), /bold/);
});

test('with replaces, the page\'s command and its active answer by our name', () => {
  const { runs, plugin } = pageBold(true);
  const { field, live, done } = make('<p>abc</p>', [plugin], 1, 3);
  assert.equal(live.isOn('bold'), true, 'ours says off on plain text; the page\'s says on');
  assert.equal(live.format('bold'), true);
  assert.deepEqual(runs, [null]);
  assert.equal(field.value, '<p>abc</p>', 'our bold did not run');
  assert.equal(live.format('italic'), true, 'the rest of ours is still ours');
  assert.equal(field.value, '<p><em>ab</em>c</p>');
  done();
});

test('a link mark of the page\'s, with a title, keeps its place and works with our link commands', () => {
  const link = {
    attrs: { href: {}, rel: { default: null }, newTab: { default: false }, title: { default: null } },
    inclusive: false,
    parseDOM: [{ tag: 'a[href]', getAttrs: (dom) => ({ href: dom.getAttribute('href'), title: dom.getAttribute('title') }) }],
    toDOM: (mark) => ['a', { href: mark.attrs.href, title: mark.attrs.title, ...(mark.attrs.rel === null ? {} : { rel: mark.attrs.rel }) }, 0],
  };
  const plain = make('<p>a</p>', []);
  const order = Object.keys(plain.view.state.schema.marks);
  plain.done();
  const { field, live, view, done } = make('<p><a href="https://x.test/" title="X">xy</a></p>', [{ name: 'page-link', replaces: true, marks: { link } }], 2);
  assert.deepEqual(Object.keys(view.state.schema.marks), order, 'the marks in our order: link where ours was');
  assert.deepEqual(Object.keys(view.state.schema.marks.link.spec.attrs), ['href', 'rel', 'newTab', 'title', 'own'], "the page's attributes, title among them, and the place for what no plugin names");
  assert.equal(live.format('link-rel', 'nofollow'), true);
  assert.match(field.value, /<a href="https:\/\/x\.test\/" title="X" rel="nofollow">xy<\/a>/);
  done();
});

test('the core\'s paragraph is refused even with replaces', () => {
  assert.throws(() => make('<p>a</p>', [{ name: 'page-paragraph', replaces: true, nodes: { paragraph: { content: 'inline*', group: 'block', parseDOM: [{ tag: 'p' }], toDOM: () => ['p', 0] } } }]), /paragraph/);
});
