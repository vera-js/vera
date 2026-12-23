/**
 * **Find and replace in the two CodeMirror editors, in jsdom, from source**: the panel comes by a plugin, replaces through the textarea within its
 * limits, speaks the page's words, and tells the page nothing of what is typed in it. Real keys and the focus are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const at = (path) => new URL(path, import.meta.url).href;
const SOURCES = {
  '@verajs/components-utils': at('../packages/components-utils/src/index.ts'),
  '@verajs/field-editor': at('../packages/field-editor/src/index.ts'),
  '@verajs/field-editor/search': at('../packages/field-editor/src/search.ts'),
  '@verajs/shared-utils': at('../packages/shared-utils/src/index.ts'),
};
registerHooks({
  resolve: (specifier, context, next) =>
    next(SOURCES[specifier] ?? (specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier), context),
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'Window'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
/** jsdom has no layout: every text is nowhere. */
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { createFieldEditor } = await import(at('../packages/field-editor/src/index.ts'));

for (const name of ['code-editor', 'markdown-editor']) {
  const { openSearch, search } = await import(at(`../packages/components/${name}/src/search/search.ts`));

  const open = (text, options, attributes = {}, extensions = search(options)) => {
    document.body.innerHTML = '<form><div id="host"><textarea name="t"></textarea></div></form>';
    const host = document.querySelector('#host');
    const field = document.querySelector('textarea');
    field.value = text;
    for (const [key, value] of Object.entries(attributes)) field.setAttribute(key, value);
    const no = () => false;
    const live = createFieldEditor({ field, label: 'Text', language: [], onKeyDown: no, onPaste: no, onDrop: no, onMove: () => {}, extensions });
    live.view.dom.setAttribute('data-vera-part', 'editor');
    const heard = [];
    for (const type of ['input', 'change', 'submit']) document.querySelector('form').addEventListener(type, ({ target }) => heard.push([type, target]));
    field.after(live.view.dom);
    return { host, field, live, heard, part: (key) => host.querySelector(`.cm-search [name="${key}"]`) };
  };
  const type = (input, text) => {
    input.value = text;
    for (const event of ['input', 'keyup', 'change']) input.dispatchEvent(new win.Event(event, { bubbles: true }));
  };

  test(`${name}: openSearch opens the panel with the focus in it, and is false with no live editor`, () => {
    const { host, live, part } = open('one two one');
    assert.equal(part('search'), null, 'CONTROL: no panel before');
    assert.equal(openSearch(host), true);
    assert.equal(document.activeElement, part('search'));
    live.view.contentDOM.focus();
    assert.equal(openSearch(host), true);
    assert.equal(document.activeElement, part('search'), 'asked again');
    live.release();
    assert.equal(openSearch(host), false);
    /** CodeMirror would open a panel of its own, whose events the page's form hears. */
    const without = open('one', {}, {}, []);
    assert.deepEqual([openSearch(without.host), without.part('search')], [false, null], 'without the plugin');
  });

  test(`${name}: replace all writes the textarea and tells the page once; what is typed in the panel is told to nobody`, () => {
    const { host, field, heard, part } = open('one two one');
    openSearch(host);
    type(part('search'), 'one');
    type(part('replace'), '1');
    assert.deepEqual(heard, []);
    assert.deepEqual([...new win.FormData(document.querySelector('form'))], [['t', 'one two one']], 'nor sent with the form');
    part('replaceAll').click();
    assert.equal(field.value, '1 two 1');
    assert.deepEqual(heard, [['input', field]], "CONTROL: the textarea's own");
  });

  test(`${name}: a replacement keeps the maxlength, and a read-only text has none`, () => {
    const limited = open('a b', {}, { maxlength: '3' });
    openSearch(limited.host);
    type(limited.part('search'), 'a');
    type(limited.part('replace'), 'long');
    limited.part('replaceAll').click();
    assert.equal(limited.field.value, 'a b');
    type(limited.part('replace'), 'c');
    limited.part('replaceAll').click();
    assert.equal(limited.field.value, 'c b', 'CONTROL');
    const locked = open('a b', {}, { readonly: '' });
    openSearch(locked.host);
    assert.ok(locked.part('search'));
    assert.equal(locked.part('replace'), null);
  });

  test(`${name}: the panel is over the text, or under it, in the page's words`, () => {
    const first = open('a');
    openSearch(first.host);
    assert.ok(first.host.querySelector('.cm-panels-top .cm-search'));
    assert.equal(first.part('search').getAttribute('aria-label'), 'Find', 'CONTROL');
    const second = open('a', { top: false, words: { Find: 'Suchen', next: 'weiter' } });
    openSearch(second.host);
    assert.ok(second.host.querySelector('.cm-panels-bottom .cm-search'));
    assert.deepEqual([second.part('search').getAttribute('aria-label'), second.part('next').textContent], ['Suchen', 'weiter']);
  });
}
