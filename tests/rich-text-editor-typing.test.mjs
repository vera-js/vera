/**
 * **Markdown as you type (`./typing`), in jsdom, from source**: each block rule at the start of a paragraph, each mark rule as its closing
 * character is typed, the text that must stay text (inside a word, inside code, with text after the caret), a numbered list that joins the
 * one above only where its number continues it, and Backspace giving back what was typed. The editor without the plugin is the CONTROL that a
 * row reads the rule, not the editor.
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
const { DOMSerializer } = await import('prosemirror-model');
const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { typing } = await import(new URL('typing/typing.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };

/** An editor over `html`, with the typing plugin or (`plain`) without it; the caret at the end of the last textblock. */
const make = (html, plain = false) => {
  const field = win.document.createElement('textarea');
  field.value = html;
  win.document.body.append(field);
  const live = createLive({ field, host: win.document.body, label: 'Text', plugins: plain ? [] : [typing()], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT });
  field.after(live.view.dom);
  const view = live.prose;
  view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc)));
  /** Each character as the browser gives it: to the input rules first, else written. */
  const type = (text) => {
    for (const character of text) {
      const { from, to } = view.state.selection;
      const taken = view.someProp('handleTextInput', (handle) => handle(view, from, to, character, () => view.state.tr.insertText(character, from, to)));
      if (!taken) view.dispatch(view.state.tr.insertText(character, from, to));
    }
  };
  const backspace = () => view.dom.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
  const done = () => {
    live.release();
    field.remove();
    live.view.dom.remove();
  };
  return { field, view, type, backspace, done };
};
/** The document as its schema writes it: not the view's DOM, which carries the editor's own decorations. */
const htmlOf = (view) => {
  const out = win.document.createElement('div');
  out.append(DOMSerializer.fromSchema(view.state.schema).serializeFragment(view.state.doc.content, { document: win.document }));
  return out.innerHTML;
};

test('block rules at the start of a paragraph; without the plugin each is typed text (CONTROL)', () => {
  for (const [typed, made] of [
    ['# ', /^<h1>/],
    ['### ', /^<h3>/],
    ['###### ', /^<h6>/],
    ['> ', /^<blockquote><p>/],
    ['- ', /^<ul><li><p>/],
    ['* ', /^<ul><li><p>/],
    ['3. ', /^<ol start="3"><li><p>/],
    ['```', /^<pre><code>/],
  ]) {
    const control = make('<p></p>', true);
    control.type(typed);
    assert.match(htmlOf(control.view), /^<p>/, `CONTROL: "${typed}" without the plugin stays a paragraph`);
    control.done();
    const { view, type, done } = make('<p></p>');
    type(typed);
    assert.match(htmlOf(view), made, `"${typed}"`);
    assert.equal(view.state.doc.textContent, '', `"${typed}": the characters go`);
    done();
  }
});

test('--- makes a divider and a paragraph after it, where the caret goes; with text after the caret it stays dashes', () => {
  const { view, type, done } = make('<p></p>');
  type('---');
  assert.equal(htmlOf(view), '<hr><p></p>');
  type('next');
  assert.equal(view.state.doc.lastChild.textContent, 'next', 'the caret is in the paragraph after it');
  done();
  const after = make('<p>tail</p>');
  after.view.dispatch(after.view.state.tr.setSelection(TextSelection.create(after.view.state.doc, 1)));
  after.type('---');
  assert.equal(after.view.state.doc.textContent, '---tail', 'the paragraph and its text stay');
  after.done();
});

test('mark rules as the closing character is typed; what is typed next is plain', () => {
  for (const [typed, tag, text] of [
    ['**bold**', 'strong', 'bold'],
    ['*it*', 'em', 'it'],
    ['_it_', 'em', 'it'],
    ['~~gone~~', 's', 'gone'],
    ['`x = 1`', 'code', 'x = 1'],
  ]) {
    /** The space typed, not written in the HTML: a paragraph's trailing space does not survive the parse. */
    const { view, type, done } = make('<p>a</p>');
    type(` ${typed}`);
    type('z');
    assert.equal(htmlOf(view), `<p>a <${tag}>${text}</${tag}>z</p>`, typed);
    done();
  }
});

test('text that stays text: inside a word, around a space, a lone run, and anything inside a code block', () => {
  for (const typed of ['2*3*4', 'snake_case_name', '** x**', '*', 'a**b**', 'x~~y~~']) {
    const { view, type, done } = make('<p></p>');
    type(typed);
    assert.equal(view.state.doc.textContent, typed, typed);
    assert.equal(htmlOf(view), `<p>${typed}</p>`, `${typed}: no mark`);
    done();
  }
  const { view, type, done } = make('<pre><code></code></pre>');
  type('# **b** ');
  assert.equal(htmlOf(view), '<pre><code># **b** </code></pre>', 'a code block keeps its characters');
  done();
});

test('a numbered list joins the one above only where its number continues it', () => {
  const continues = make('<ol><li><p>one</p></li><li><p>two</p></li></ol><p></p>');
  continues.type('3. ');
  assert.equal(continues.view.state.doc.childCount, 1, 'one list');
  assert.equal(continues.view.state.doc.firstChild.childCount, 3, 'three items');
  continues.done();
  const restarts = make('<ol><li><p>one</p></li><li><p>two</p></li></ol><p></p>');
  restarts.type('7. ');
  assert.equal(restarts.view.state.doc.childCount, 2, 'a list of its own');
  assert.equal(restarts.view.state.doc.lastChild.attrs.start, 7);
  restarts.done();
});

test('Backspace right after a rule gives back the characters as typed; after more typing it is a plain Backspace', () => {
  const { view, type, backspace, done } = make('<p></p>');
  type('# ');
  assert.match(htmlOf(view), /^<h1>/, 'CONTROL: the rule fired');
  backspace();
  assert.equal(htmlOf(view), '<p># </p>', 'the heading is a paragraph again, with "# "');
  done();
  /** After more typing the rule's undo is not taken: the heading stays (the letter Backspace deletes is the browser's, which jsdom has not; the browser rows press it). */
  const later = make('<p></p>');
  later.type('# ab');
  later.backspace();
  assert.equal(htmlOf(later.view), '<h1>ab</h1>', 'not given back after more typing');
  later.done();
});
