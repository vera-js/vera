/**
 * **The live code editor over a textarea, in jsdom, from source**: what the textarea is told, indenting, the limits, what is shown and the problems
 * marked. What is the same for any language is held by `tests/markdown-editor-live.test.mjs`, on the same field editor. Layout and real keys are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const at = (path) => new URL(path, import.meta.url).href;
const SOURCES = {
  '@verajs/components-utils': at('../packages/components-utils/src/index.ts'),
  '@verajs/field-editor': at('../packages/field-editor/src/index.ts'),
  '@verajs/shared-utils': at('../packages/shared-utils/src/index.ts'),
};
registerHooks({
  resolve: (specifier, context, next) =>
    next(SOURCES[specifier] ?? (specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier), context),
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
/** jsdom has no layout: every text is nowhere. */
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { undo } = await import('@codemirror/commands');
const { forEachDiagnostic } = await import('@codemirror/lint');
const { createLive } = await import(at('../packages/components/code-editor/src/live/live.ts'));

const SHOWN = { numbers: true, folding: false, wrap: false };
const open = (text, attributes = {}, shown = SHOWN) => {
  document.body.innerHTML = '<textarea></textarea>';
  const field = document.querySelector('textarea');
  field.value = text;
  for (const [name, value] of Object.entries(attributes)) field.setAttribute(name, value);
  const no = () => false;
  const live = createLive({ field, label: 'Code', shown, onKeyDown: no, onPaste: no, onDrop: no, onMove: () => {} });
  field.after(live.view.dom);
  return { field, live };
};

test('indenting writes the textarea, tells it once and is one undo; less takes it off', () => {
  const { field, live } = open('a\nb');
  let told = 0;
  field.addEventListener('input', () => told++);
  live.view.dispatch({ selection: { anchor: 0, head: 3 } });
  assert.deepEqual([live.indent(false), field.value, told], [true, '  a\n  b', 1]);
  undo(live.view);
  assert.equal(field.value, 'a\nb');
  live.indent(false);
  assert.deepEqual([live.indent(true), field.value], [true, 'a\nb']);
});

test('a read-only text is not indented (CONTROL: the same text without it is)', () => {
  const locked = open('a', { readonly: '' });
  assert.deepEqual([locked.live.indent(false), locked.field.value], [false, 'a']);
  const free = open('a');
  assert.deepEqual([free.live.indent(false), free.field.value], [true, '  a']);
});

test('code is not corrected or capitalized and runs left to right, and the textarea\'s own attributes win', () => {
  const read = ({ live }) => ['spellcheck', 'autocapitalize', 'autocorrect', 'dir'].map((name) => live.view.contentDOM.getAttribute(name));
  assert.deepEqual(read(open('a')), ['false', 'off', 'off', 'ltr']);
  const field = open('a', { spellcheck: 'true', autocapitalize: 'words', autocorrect: 'on', dir: 'rtl' });
  const asked = read(field);
  /** jsdom has no `spellcheck` property, so that one is the browser suite's. */
  assert.deepEqual(asked.slice(1), ['words', 'on', 'rtl']);
});

test('line numbers, folding and wrapping follow what is shown, and the text and its undo stay', () => {
  const { live } = open('a');
  const parts = () => ['.cm-lineNumbers', '.cm-foldGutter', '.cm-lineWrapping'].map((name) => live.view.dom.querySelector(name) !== null);
  assert.deepEqual(parts(), [true, false, false]);
  live.indent(false);
  live.show({ numbers: false, folding: true, wrap: true });
  assert.deepEqual(parts(), [false, true, true]);
  undo(live.view);
  assert.equal(live.state.text, 'a');
});

test('problems are marked in place of those before, and one past the end is at the end', () => {
  const { live } = open('abcd');
  const marked = () => {
    const found = [];
    forEachDiagnostic(live.view.state, ({ message }, from, to) => found.push([message, from, to]));
    return found;
  };
  live.problems([{ from: 1, to: 3, severity: 'error', message: 'one' }]);
  assert.deepEqual(marked(), [['one', 1, 3]]);
  live.problems([{ from: 2, to: 99, severity: 'warning', message: 'two' }]);
  assert.deepEqual(marked(), [['two', 2, 4]]);
  live.problems([]);
  assert.deepEqual(marked(), []);
});
