/**
 * **What a link tells, beyond its address**, in jsdom, from source: `link-rel` toggles one `rel` word (nofollow, sponsored, ugc, noopener,
 * noreferrer) on the link at the caret or the links chosen, `link-new-tab` its `target="_blank"`, both on as Bold is (every link has it);
 * served words are kept in one order, and any other word and target after them as the page's own; a new address keeps them. A plain link writes the same `<a href>` as before:
 * the CONTROL that the new attributes cost nothing where unused.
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

/** An editor over `html`, the selection `from`–`to` (a caret where `to` is left out). */
const make = (html, from, to = from) => {
  const field = win.document.createElement('textarea');
  field.value = html;
  win.document.body.append(field);
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT });
  field.after(live.view.dom);
  const view = live.prose;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)));
  /** The written value's anchors, as their attributes. */
  const anchors = () => {
    const holder = win.document.createElement('div');
    holder.innerHTML = field.value;
    return [...holder.querySelectorAll('a')].map((a) => Object.fromEntries([...a.attributes].map((attr) => [attr.name, attr.value])));
  };
  /** A change at the end of the text, so the value is written again from the document. */
  const touch = () => view.dispatch(view.state.tr.insertText('!', view.state.doc.content.size - 1));
  const done = () => {
    live.release();
    field.remove();
    live.view.dom.remove();
  };
  return { live, anchors, touch, done };
};

/** `<p>a link b</p>`: the link's text is 3 to 7. */
const ONE = (attrs = '') => `<p>a <a href="https://x.test/"${attrs}>link</a> b</p>`;

test('control: a plain link writes its address and nothing else', () => {
  const { anchors, touch, done } = make(ONE(), 5);
  touch();
  assert.deepEqual(anchors(), [{ href: 'https://x.test/' }]);
  done();
});

test('served rel words are kept in one order with any other word after them, and any target', () => {
  const { anchors, touch, done } = make('<p><a href="https://x.test/" rel="noopener author sponsored" target="_blank">x</a> <a href="https://y.test/" target="_top">y</a></p>', 1);
  touch();
  assert.deepEqual(anchors(), [{ href: 'https://x.test/', rel: 'sponsored noopener author', target: '_blank' }, { href: 'https://y.test/', target: '_top' }]);
  done();
});

test('a word of the page\'s own stays as ours come and go beside it, and so does its target', () => {
  const { live, anchors, done } = make(ONE(' rel="me nofollow" target="_top"'), 5);
  assert.equal(live.format('link-rel', 'nofollow'), true);
  assert.deepEqual(anchors(), [{ href: 'https://x.test/', rel: 'me', target: '_top' }], 'ours, taken off, is not left in what the page wrote');
  assert.equal(live.format('link-rel', 'ugc'), true);
  assert.equal(live.format('link-new-tab'), true);
  assert.deepEqual(anchors(), [{ href: 'https://x.test/', rel: 'ugc me', target: '_blank' }]);
  assert.equal(live.format('link-new-tab'), true);
  assert.deepEqual(anchors(), [{ href: 'https://x.test/', rel: 'ugc me', target: '_top' }]);
  done();
});

test('link-rel toggles one word on the link at the caret, the whole link, and says so', () => {
  const { live, anchors, done } = make(ONE(), 5);
  assert.equal(live.isOn('link-rel', 'nofollow'), false);
  assert.equal(live.format('link-rel', 'nofollow'), true);
  assert.deepEqual(anchors(), [{ href: 'https://x.test/', rel: 'nofollow' }]);
  assert.equal(live.isOn('link-rel', 'nofollow'), true);
  assert.equal(live.isOn('link-rel', 'sponsored'), false);
  assert.equal(live.format('link-rel', 'sponsored'), true);
  assert.deepEqual(anchors(), [{ href: 'https://x.test/', rel: 'nofollow sponsored' }]);
  assert.equal(live.format('link-rel', 'nofollow'), true);
  assert.deepEqual(anchors(), [{ href: 'https://x.test/', rel: 'sponsored' }]);
  assert.equal(live.format('link-rel', 'sponsored'), true);
  assert.deepEqual(anchors(), [{ href: 'https://x.test/' }], 'the last word off: no rel at all');
  done();
});

test('link-rel refuses a word it does not know, and a caret outside any link', () => {
  const inside = make(ONE(), 5);
  assert.equal(inside.live.format('link-rel', 'author'), false);
  assert.equal(inside.live.format('link-rel'), false);
  assert.deepEqual(inside.anchors(), [{ href: 'https://x.test/' }]);
  inside.done();
  const outside = make(ONE(), 1);
  assert.equal(outside.live.format('link-rel', 'nofollow'), false);
  assert.equal(outside.live.format('link-new-tab'), false);
  assert.equal(outside.live.isOn('link-new-tab'), false);
  outside.done();
});

test('link-new-tab toggles target="_blank" and says so', () => {
  const { live, anchors, done } = make(ONE(), 5);
  assert.equal(live.format('link-new-tab'), true);
  assert.deepEqual(anchors(), [{ href: 'https://x.test/', target: '_blank' }]);
  assert.equal(live.isOn('link-new-tab'), true);
  assert.equal(live.format('link-new-tab'), true);
  assert.deepEqual(anchors(), [{ href: 'https://x.test/' }]);
  assert.equal(live.isOn('link-new-tab'), false);
  done();
});

test('across two links, one with the word: on for both, then off for both', () => {
  /** `<p>one two</p>`: one is 1 to 4, the space 4 to 5, two 5 to 8. */
  const { live, anchors, done } = make('<p><a href="https://a.test/" rel="nofollow">one</a> <a href="https://b.test/">two</a></p>', 1, 8);
  assert.equal(live.isOn('link-rel', 'nofollow'), false, 'mixed is off');
  assert.equal(live.format('link-rel', 'nofollow'), true);
  assert.deepEqual(anchors(), [{ href: 'https://a.test/', rel: 'nofollow' }, { href: 'https://b.test/', rel: 'nofollow' }]);
  assert.equal(live.isOn('link-rel', 'nofollow'), true);
  assert.equal(live.format('link-rel', 'nofollow'), true);
  assert.deepEqual(anchors(), [{ href: 'https://a.test/' }, { href: 'https://b.test/' }]);
  done();
});

test('a new address for the link keeps its rel and its new tab', () => {
  const { live, anchors, done } = make(ONE(' rel="ugc" target="_blank"'), 5);
  assert.equal(live.format('link-edit'), true);
  assert.equal(live.format('link', 'https://z.test/'), true);
  assert.deepEqual(anchors(), [{ href: 'https://z.test/', rel: 'ugc', target: '_blank' }]);
  done();
});
