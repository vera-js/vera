/**
 * **The place in a text, kept as JSON and laid on the textarea before its next editor, in both CodeMirror editors, in jsdom, from source**: the caret, undo and
 * redo; what is not of this text or cannot be read is not used.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const at = (path) => new URL(path, import.meta.url).href;
const SOURCES = {
  '@verajs/components-utils': at('../packages/components-utils/src/index.ts'),
  '@verajs/field-editor': at('../packages/field-editor/src/index.ts'),
  '@verajs/field-editor/place': at('../packages/field-editor/src/place.ts'),
  '@verajs/shared-utils': at('../packages/shared-utils/src/index.ts'),
};
registerHooks({
  resolve: (specifier, context, next) =>
    next(SOURCES[specifier] ?? (specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier), context),
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'Window'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
/** jsdom has no layout: every text is nowhere. */
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { isolateHistory, redo, undo } = await import('@codemirror/commands');
const LIVES = {
  markdown: (await import(at('../packages/components/markdown-editor/src/live/live.ts'))).createLive,
  code: (await import(at('../packages/components/code-editor/src/live/live.ts'))).createLive,
};
const ENTRIES = {
  markdown: await import(at('../packages/components/markdown-editor/src/place/place.ts')),
  code: await import(at('../packages/components/code-editor/src/place/place.ts')),
};

let live;
let host;
/** A page of its own, as after a reload: a new textarea, and nothing of ours in it yet. */
const page = (text) => {
  live?.release();
  live = undefined;
  document.body.innerHTML = '<div id="host"><textarea></textarea></div>';
  host = document.getElementById('host');
  host.firstChild.value = text;
};
const load = (kind) => {
  const no = () => false;
  const field = host.firstChild;
  live = LIVES[kind]({ field, label: 'Text', symbols: 'caret', rules: null, shown: { numbers: false, folding: false, wrap: false }, onKeyDown: no, onPaste: no, onDrop: no, onMove: () => {} });
  live.view.dom.setAttribute('data-vera-part', 'editor');
  field.after(live.view.dom);
};
const type = (from, insert, to = from) => live.view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length }, userEvent: 'input.type', annotations: isolateHistory.of('full') });
const doc = () => live.view.state.doc.toString();
const kept = (place) => JSON.parse(JSON.stringify(place));

for (const kind of ['markdown', 'code']) {
  const { placeOf, restorePlace } = ENTRIES[kind];
  const saved = (options) => {
    page('one');
    load(kind);
    type(3, ' two');
    type(0, 'zero ', 3);
    undo(live.view);
    live.view.dispatch({ selection: { anchor: 1, head: 5 } });
    return kept(placeOf(host, options));
  };

  test(`${kind}: the caret, undo and redo go on in the same text on a new page`, () => {
    const place = saved();
    assert.equal(JSON.stringify(place).includes('one two'), false, 'the text itself is not in it');
    page('one two');
    assert.equal(restorePlace(host, place), true);
    load(kind);
    assert.deepEqual([live.state.from, live.state.to], [1, 5]);
    redo(live.view);
    assert.equal(doc(), 'zero  two');
    undo(live.view);
    undo(live.view);
    assert.deepEqual([doc(), undo(live.view)], ['one', false]);
  });

  test(`${kind}: in another text only the caret is put, within it; and without undo, or with one that cannot be read, too`, () => {
    const place = saved();
    /** It can be read, and throws only once it is taken back: it is of a text of 90 letters. */
    const bad = { changes: [[90, 'x']], selectionsAfter: [] };
    for (const [text, given, want] of [
      ['one tw!', place, [1, 5]],
      ['on', place, [1, 2]],
      ['one two', saved({ undo: false }), [1, 5]],
      ['one two', { ...place, undone: { done: [bad], undone: [] } }, [1, 5]],
      ['one two', { ...place, undone: { ...place.undone, done: [bad, ...place.undone.done] } }, [1, 5]],
      ['one two', { ...place, undone: { ...place.undone, undone: [bad, ...place.undone.undone] } }, [1, 5]],
      ['one two', { ...place, undone: 'x' }, [1, 5]],
    ]) {
      page(text);
      assert.equal(restorePlace(host, given), true, text);
      load(kind);
      assert.deepEqual([live.state.from, live.state.to, undo(live.view), doc()], [...want, false, text], JSON.stringify(given));
    }
  });

  test(`${kind}: a place without undo, over what a released editor left on the textarea: its caret, and that editor's undo`, () => {
    page('one');
    load(kind);
    type(3, ' two');
    live.view.dispatch({ selection: { anchor: 6 } });
    live.release();
    live.view.dom.remove();
    const place = { ...kept(placeOf(host, { undo: false })), from: 2, to: 4 };
    assert.equal(restorePlace(host, place), true);
    load(kind);
    assert.deepEqual([live.state.from, live.state.to], [2, 4]);
    undo(live.view);
    assert.equal(doc(), 'one');
  });

  test(`${kind}: no place, one of another version, or an editor that is there already: false, and nothing is done`, () => {
    const place = saved();
    page('one two');
    const { selectionStart: before } = host.firstChild;
    for (const given of [null, undefined, 'x', {}, { ...place, version: 2 }, { ...place, from: '1' }]) assert.equal(restorePlace(host, given), false, JSON.stringify(given));
    assert.equal(host.firstChild.selectionStart, before);
    load(kind);
    assert.equal(restorePlace(host, place), false);
    assert.equal(undo(live.view), false);
    document.body.innerHTML = '<div id="host"></div>';
    assert.deepEqual([placeOf(document.getElementById('host')), restorePlace(document.getElementById('host'), place)], [null, false]);
  });

  test(`${kind}: with no editor there the textarea's own selection is the place, and a script's value not taken in yet has no undo of another text`, () => {
    page('one two');
    host.firstChild.setSelectionRange(2, 3);
    const { from, to, undone } = placeOf(host);
    assert.deepEqual([from, to, undone], [2, 3, undefined]);
    load(kind);
    type(3, '!');
    assert.notEqual(placeOf(host).undone, undefined, 'CONTROL');
    host.firstChild.value = 'other';
    assert.equal(placeOf(host).undone, undefined);
  });
}
