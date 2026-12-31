/**
 * **Editing beside signs that are never seen** (`symbols="never"`, `./unseen`), in jsdom, from source: what a key takes out, where a letter goes, and that no sign is
 * left alone in the text. `|` is the caret, `[` and `]` in `‹›` the ends of a selection. Then seeded edits, held to what a reader sees. Real keys are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@vera-components/markdown-editor/cells') return next(new URL('../packages/components/markdown-editor/src/cells/cells.ts', import.meta.url).href, context);
    const own = /^@verajs\/([\w-]+)$/.exec(specifier)?.[1];
    if (own !== undefined) return next(new URL(`../packages/${own}/src/index.ts`, import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body><textarea></textarea><div></div></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DOMParser', 'DocumentFragment', 'ShadowRoot', 'Range', 'Window'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const { EditorState } = await import('@codemirror/state');
const { forceParsing, indentUnit, syntaxTree } = await import('@codemirror/language');
const { runScopeHandlers } = await import('@codemirror/view');
const { deleteCharBackward, deleteCharForward, insertNewline, redo, undo } = await import('@codemirror/commands');
const SRC = new URL('../packages/components/markdown-editor/src/', import.meta.url);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { unseenAt } = await import(new URL('live/styling.ts', SRC).href);
const { unseen } = await import(new URL('unseen/unseen.ts', SRC).href);
const { isGap } = await import(new URL('unseen/gaps.ts', SRC).href);
const { lineSignsOf, underlineSigns } = await import(new URL('unseen/drawn.ts', SRC).href);

/** Backspace takes one space at a line's start too, where a heading's sign stands before it or does not. */
const BY_ONE = indentUnit.of(' ');
let live;
/**
 * The whole text parsed, and the editor told. CodeMirror gives an edit 20 ms and the rest to a moment when the page is idle, so on a busy machine a key would be read
 * beside signs that are not hidden yet; `ensureSyntaxTree` finishes the parse and leaves the state with the unfinished one.
 */
const parsed = (view) => assert.equal(forceParsing(view, view.state.doc.length, 60000), true, 'CONTROL: the whole text is parsed');
/** `a|b`, or `a‹b›c`: the selection from one to the other. */
const open = (marked, symbols = 'never', maxLength = -1) => {
  live?.release();
  const field = document.querySelector('textarea');
  const from = marked.search(/[|‹]/);
  const to = marked.replace('‹', '').search(/[|›]/);
  field.value = marked.replace(/[|‹›]/g, '');
  field.removeAttribute('maxlength');
  if (maxLength >= 0) field.maxLength = maxLength;
  const no = () => false;
  live = createLive({ field, label: 'Text', symbols, rules: symbols === 'never' ? unseen : null, onKeyDown: no, onPaste: no, onDrop: no, onMove: no, extensions: BY_ONE });
  document.querySelector('div').replaceChildren(live.view.dom);
  const { view } = live;
  parsed(view);
  /** On an empty line that is a gap to a caret elsewhere, as after its last letter was taken out. */
  const filter = !(from === to && /(?:^|\n)[\s>]*$/.test(field.value.slice(0, from)) && field.value[from] === '\n');
  view.dispatch({ selection: { anchor: from, head: to }, filter });
  return view;
};
const show = ({ state }) => {
  const { from, to } = state.selection.main;
  const text = state.doc.toString();
  return from === to ? `${text.slice(0, from)}|${text.slice(from)}` : `${text.slice(0, from)}‹${text.slice(from, to)}›${text.slice(to)}`;
};
const press = (key, mods = {}) => (view) => runScopeHandlers(view, new win.KeyboardEvent('keydown', { key, ...mods }), 'editor');
const [left, right] = [press('ArrowLeft'), press('ArrowRight')];
const type = (view, text) => {
  for (const letter of text) {
    const { from, to } = view.state.selection.main;
    if (letter === '\n') insertNewline(view);
    else view.dispatch({ changes: { from, to, insert: letter }, selection: { anchor: from + 1 }, userEvent: 'input.type' });
  }
};
const hiddenIn = (state) => Array.from({ length: state.doc.lines }, (_, n) => state.doc.line(n + 1).from).flatMap((from) => unseenAt(state, from));
/** What a line begins with, one letter each: `•` a bullet, `#` a number, `▌` a quote's bar, `☐` a task's box, `―` a line across. */
const glyphOf = (state, { from, ends, drawn, isRule, to }) => (isRule ? '―' : ends < to ? '☐' : drawn === '•' ? '•' : drawn !== '' ? '#' : state.sliceDoc(from, to).includes('>') ? '▌' : '');
/** The gaps with their line break: from one paragraph to the next is one step. */
const gapsIn = (state) => Array.from({ length: state.doc.lines }, (_, i) => i + 1).filter((number) => isGap(state, number)).map((number) => ({ from: state.doc.line(number).from - 1, to: state.doc.line(number).to }));
/** The text as it is seen, and the caret's place in it. */
const seen = ({ state }) => {
  const text = state.doc.toString();
  const { head } = state.selection.main;
  const gaps = gapsIn(state);
  const own = lineSignsOf(state, 0, text.length).filter((sign) => !gaps.some(({ from, to }) => sign.from >= from && sign.to <= to));
  const signs = [...hiddenIn(state), ...underlineSigns(state), ...gaps, ...own.map((sign) => ({ ...sign, glyph: glyphOf(state, sign) }))].sort((a, b) => a.from - b.from || a.to - b.to);
  let [out, last, at] = ['', 0, -1];
  const isOpener = (glyph) => glyph !== '' && glyph !== '―';
  for (const { from, to, glyph = '' } of signs) {
    /** Behind all that the line begins with: there is one place at it. */
    if (at < 0 && head < last && !(from === last && isOpener(glyph))) at = out.length;
    if (at < 0 && head < to && !(head >= from && isOpener(glyph)) && head >= last) at = out.length + Math.max(0, Math.min(head, from) - last);
    out += text.slice(last, Math.max(last, from)) + glyph;
    last = Math.max(last, to);
  }
  return { text: out + text.slice(last), at: at < 0 ? out.length + Math.max(0, head - last) : at };
};

test('a key takes out what is seen, and signs go with the last of their words', () => {
  for (const [text, run, want] of [
    ['a **bc**| d', deleteCharBackward, 'a **b|** d'],
    ['a **bc|** d', deleteCharBackward, 'a **b|** d'],
    ['a **b|** d', deleteCharBackward, 'a | d'],
    ['a **b**| d', deleteCharBackward, 'a | d'],
    ['a |**bc** d', deleteCharForward, 'a |**c** d'],
    ['a **|b** d', deleteCharForward, 'a | d'],
    ['a **|bc** d', deleteCharBackward, 'a|**bc** d'],
    ['a ***b***| d', deleteCharBackward, 'a | d'],
    ['a **b*c***| d', deleteCharBackward, 'a **b|** d'],
    ['a [b](/c)| d', deleteCharBackward, 'a | d'],
    ['a [bb](/c)| d', deleteCharBackward, 'a [b|](/c) d'],
    ['a `b`| d', deleteCharBackward, 'a | d'],
    ['a \\*| d', deleteCharBackward, 'a | d'],
    ['**a‹b** c› d', deleteCharBackward, '**a|** d'],
    ['a ‹b **c›d**', deleteCharBackward, 'a |**d**'],
    ['‹**ab**› c', deleteCharBackward, '| c'],
    ['# |a', deleteCharBackward, '|a'],
    ['# a|', deleteCharBackward, '# |'],
    ['b|\n# a', deleteCharForward, 'b|a'],
    ['|\n# a', deleteCharForward, '# |a'],
    ['|# ab', deleteCharForward, '|# b'],
    ['# **|a**', deleteCharBackward, '|**a**'],
    ['b\n|c', deleteCharBackward, 'b|c'],
    ['**a|** **b**', deleteCharForward, '**a|b**'],
    ['**a** |**b**', deleteCharBackward, '**a|b**'],
    ['`a`| `b`', deleteCharForward, '`a|b`'],
    ['**`a`**| **`b`**', deleteCharForward, '**`a|b`**'],
    ['~~a|~~\n## b', deleteCharForward, '~~a|~~b'],
    ['**👍🏽**|', deleteCharBackward, '|'],
  ]) {
    const view = open(text);
    run(view);
    assert.equal(show(view), want, text);
    if (want.replace('|', '') !== text.replace(/[|‹›]/g, '')) {
      undo(view);
      assert.equal(view.state.doc.toString(), text.replace(/[|‹›]/g, ''), `${text}: one step back`);
    }
  }
  const plain = open('a **bc**| d', 'always');
  deleteCharBackward(plain);
  assert.equal(show(plain), 'a **bc*| d', 'CONTROL: where the signs are seen, one goes');
});

test('an arrow goes over a letter and never over nothing, and the caret stays in the look it came from', () => {
  const view = open('a|**bc**d');
  const places = [];
  for (let i = 0; i < 4; i++) places.push((right(view), show(view)));
  assert.deepEqual(places, ['a**b|c**d', 'a**bc|**d', 'a**bc**d|', 'a**bc**d|']);
  places.length = 0;
  for (let i = 0; i < 4; i++) places.push((left(view), show(view)));
  assert.deepEqual(places, ['a**bc**|d', 'a**b|c**d', 'a**|bc**d', '|a**bc**d']);
  const end = open('**b|**');
  right(end);
  assert.equal(show(end), '**b**|', 'at the end of the text the key leads out of the look');
  const chosen = open('a|**bc**d');
  press('ArrowRight', { shiftKey: true })(chosen);
  assert.equal(show(chosen), 'a‹**b›c**d');
});

test('a space at the end of a look stands outside it, and the look goes on with the next letter', () => {
  const view = open('**a|** d');
  type(view, ' ');
  assert.equal(show(view), '**a** | d');
  type(view, 'b');
  assert.equal(show(view), '**a b|** d');
  type(view, ' ');
  deleteCharBackward(view);
  assert.equal(show(view), '**a b|** d', 'the space taken out again');
  type(view, 'c');
  assert.equal(show(view), '**a bc|** d');
  type(view, '  x');
  assert.equal(show(view), '**a bc  x|** d');
  type(view, ' ');
  left(view);
  right(view);
  type(view, 'y');
  assert.equal(show(view), '**a bc  x** y| d', 'a caret that went elsewhere has left it');
  for (const [text, words, want] of [['***a|***', ' b', '***a b|***'], ['~~a|~~', ' b', '~~a b|~~'], ['`a|`', ' ', '`a |`'], ['**a**|', ' b', '**a** b|'], ['**|a**', ' ', ' **|a**']]) {
    const each = open(text);
    type(each, words);
    assert.equal(show(each), want, text);
  }
});

test('a letter taken out beside a space leaves the look what it was', () => {
  for (const [text, run, want] of [
    ['**a b|** d', deleteCharBackward, '**a** | d'],
    ['x **|a b** d', deleteCharForward, 'x | **b** d'],
    ['***a b|***', deleteCharBackward, '***a*** |'],
  ]) {
    const view = open(text);
    run(view);
    assert.equal(show(view), want, text);
    type(view, 'z');
    if (run === deleteCharBackward) assert.equal(show(view), text.replace('b|', 'z|'), `${text}: typed over`);
  }
});

test('a letter typed against a look that Markdown would not read beside it goes in with it', () => {
  for (const [text, want] of [['|**(a)**', '**x|(a)**'], ['**(a)**|', '**(a)x|**'], ['_a_|', '_ax|_'], ['|**_a_**', '**_x|a_**'], ['**a**|', '**a**x|'], ['|**a**', 'x|**a**'], ['|**`a`**', '**x|`a`**'], ['|[a](/b)', 'x|[a](/b)']]) {
    const view = open(text);
    type(view, 'x');
    assert.equal(show(view), want, text);
  }
});

test('Enter ends a look and begins it again, and at its edge leaves it whole', () => {
  for (const [text, want] of [
    ['**a|b**', '**a**\n**|b**'],
    ['**a |b**', '**a** \n**|b**'],
    ['***a|b***', '***a***\n***|b***'],
    ['**a *b|c* d**', '**a *b***\n***|c* d**'],
    ['[a|b](/c)', '[a](/c)\n[|b](/c)'],
    ['`a|b`', '`a`\n`|b`'],
    ['**ab|**', '**ab**\n|'],
    ['**ab**|', '**ab**\n|'],
    ['**|ab**', '\n**|ab**'],
    ['**a‹b›c**', '**a**\n**|c**'],
    ['# a|b', '# a\n|b'],
    ['**a|b\nc\nd**', '**a\n|b\nc\nd**'],
    ['a|b', 'a\n|b'],
    ['|# a', '\n|# a'],
  ]) {
    const view = open(text);
    insertNewline(view);
    assert.equal(show(view), want, text);
  }
  const list = open('- **a|b**');
  live.apply(live.entered());
  assert.equal(show(list), '- **a**\n- **|b**', 'the next item of a list');
  for (const [text, want] of [
    ['- a\n- |', '- a\n\n|'],
    ['> a\n> |', '> a\n\n|'],
    ['> - a\n> - |', '> - a\n>\n> |'],
    ['1. a\n2. |\n3. b', '1. a\n\n|\n\n3. b'],
    ['> **a|b**', '> **a**\n>\n> **|b**'],
  ]) {
    const view = open(text);
    live.apply(live.entered());
    assert.equal(show(view), want, text);
    undo(view);
    assert.equal(view.state.doc.toString(), text.replace('|', ''), `${text}: one step back`);
  }
});

test('a limit counts what an edit came to: one that has no room for its signs does not happen, and no half of it', () => {
  const press = (maxLength) => {
    const view = open('**a|b**', 'never', maxLength);
    insertNewline(view);
    return show(view);
  };
  assert.deepEqual([press(6), press(7), press(10), press(11)], ['**a|b**', '**a|b**', '**a|b**', '**a**\n**|b**']);
  const plain = open('ab|', 'always', 2);
  type(plain, 'c');
  assert.equal(show(plain), 'ab|', 'CONTROL: one that nothing rewrites');
  const full = open('**ab|**', 'never', 6);
  type(full, 'c');
  deleteCharBackward(full);
  assert.equal(show(full), '**a|**', 'less is always taken');
  undo(full);
  assert.equal(show(full), '**ab|**');
});

test('an edit that was written another way is the undo step it would have been', () => {
  const steps = (text, symbols) => {
    const view = open(text, symbols);
    type(view, 'x');
    live.apply(live.entered());
    type(view, 'y');
    const found = [];
    for (let i = 0; i < 4; i++) found.push((undo(view), view.state.doc.toString()));
    return found;
  };
  assert.deepEqual(steps('- **a|b**', 'never'), ['- **ax**\n- **b**', '- **axb**', '- **ab**', '- **ab**']);
  assert.deepEqual(steps('- a|b', 'always'), ['- ax\n- b', '- axb', '- ab', '- ab'], 'CONTROL: where nothing is written another way');
});

test('what an input method writes stays where it is until it is done, and goes on in the look with the next letter', () => {
  const compose = (view, from, to, insert) => view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length }, userEvent: 'input.type.compose' });
  const view = open('**a|** d');
  type(view, ' ');
  assert.equal(show(view), '**a** | d', 'CONTROL');
  compose(view, 6, 6, '´');
  compose(view, 6, 7, 'é');
  assert.equal(show(view), '**a** é| d');
  type(view, 't');
  assert.equal(show(view), '**a ét|** d');
  const space = open('**a|** d');
  compose(space, 3, 3, ' ');
  assert.equal(show(space), '**a |** d', 'a space it writes too');
  type(space, 'b');
  assert.equal(show(space), '**a b|** d');
});

test('what is typed over words takes their look; what is not words yet is seen', () => {
  const view = open('**‹ab›** c');
  type(view, 'x');
  assert.equal(show(view), '**x|** c');
  for (const [text, want] of [['#|', '#'], ['# |', ''], ['**|**', '****'], ['****|', '―'], ['[](/a)|', '[](/a)'], ['[a](/|b)', '[a](/b)'], ['[**a**](/|b)', '[a](/b)'], ['[a](/b)|', 'a'], ['**a**|', 'a'], ['## a|', 'a'], ['- [ ] a|', '☐a'], ['> 1. a|', '▌#a'], ['a|\n===', 'a'], ['---|', '―'], ['-|', '-'], ['- |', '•']])
    assert.equal(seen(open(text)).text, want, text);
});

test("a task's box is drawn, also at the caret, and a press ticks it; half a sign is text", () => {
  const view = open('- [ ] |');
  const box = () => view.dom.querySelector('input[type="checkbox"]');
  type(view, 'a');
  assert.equal(show(view), '- [ ] a|');
  assert.notEqual(box(), null);
  box().click();
  assert.equal(show(view), '- [x] a|');
  assert.equal(box().checked, true);
});

test('what a line begins with is one thing: Backspace takes it whole, a letter goes behind it, and a line across is never the sign of a heading', () => {
  const x = (view) => type(view, 'x');
  for (const [text, run, want] of [
    ['- one\n\n- |two', deleteCharBackward, '- one\n\n|two'],
    ['12. |a', deleteCharBackward, '|a'],
    ['- [ ] |a', deleteCharBackward, '|a'],
    ['- # |a', deleteCharBackward, '- |a'],
    ['> |a', deleteCharBackward, '|a'],
    ['> a\n> |b', deleteCharBackward, '> a|b'],
    ['> a\n> **|b**', deleteCharBackward, '> a|**b**'],
    ['> a\n\n> > |b', deleteCharBackward, '> a\n\n> |b'],
    ['- a|\n- b', deleteCharForward, '- a|b'],
    ['|\n> - b', deleteCharForward, '> - |b'],
    ['|- a', x, '- x|a'],
    ['> 1. |a', x, '> 1. x|a'],
    ['a\n\n---|', deleteCharBackward, 'a\n\n|'],
    ['a\n\n---\n|b', deleteCharBackward, 'a\n\n|b'],
    ['a|\n\n---\n\nb', deleteCharForward, 'a|\n\nb'],
    ['a\n|\n---', deleteCharForward, 'a\n|'],
    ['a **b|**\n\n---', deleteCharForward, 'a **b|**'],
    ['---|', x, '---\nx|'],
    ['|---', x, 'x|\n\n---'],
    ['a\n\n|\n---', x, 'a\n\nx|\n\n---'],
    ['---|', (view) => type(view, '-'), '----|'],
    ['ab\n===\n|c', deleteCharBackward, 'ab|c\n==='],
    ['ab|\n===\n- c', deleteCharForward, 'ab|c\n==='],
    ['a|\n===', deleteCharBackward, '|'],
  ]) {
    const view = open(text);
    run(view);
    assert.equal(show(view), want, text);
    undo(view);
    assert.equal(view.state.doc.toString(), text.replace('|', ''), `${text}: one step back`);
  }
  const end = open('ab|\n===');
  right(end);
  assert.equal(show(end), 'ab|\n===', 'an underline at the end of the text is never gone into');
  assert.equal(show(open('|- a')), '- |a', 'nor is there a place before a bullet');
});

test('a bar typed in a cell of a table is a letter of it, and stays one where a row is written by hand', () => {
  /** `¦` is the caret: the bars are the table's here. */
  const typed = (marked, symbols, insert = '|') => {
    const view = open('|', symbols);
    view.dispatch({ changes: { from: 0, insert: marked.replace('¦', '') }, selection: { anchor: marked.indexOf('¦') } });
    parsed(view);
    if (insert === '|') type(view, insert);
    else view.dispatch({ ...view.state.replaceSelection(insert), userEvent: 'input.paste' });
    const { head } = view.state.selection.main;
    return `${view.state.sliceDoc(0, head)}¦${view.state.sliceDoc(head)}`;
  };
  const table = (cell) => `| a | b |\n| - | - |\n| ${cell} | d |`;
  for (const [text, want] of [
    [table('c¦'), table('c\\|¦')],
    [table('¦c'), table('\\|¦c')],
    [table('**c¦**'), table('**c\\|¦**')],
    [table('`c¦`'), table('`c\\|¦`')],
    [table('c').replace('a', 'a¦'), table('c').replace('a', 'a\\|¦')],
    [`${table('c')}\n¦`, `${table('c')}\n|¦`],
    /** In sight as it was typed: rows come by the table's own keys. */
    [`${table('c')}\n| e¦`, `${table('c')}\n| e\\|¦`],
    ['a¦', 'a|¦'],
    /** A \\ that was typed stays in sight before it. */
    [table('c\\¦'), table('c\\\\\\|¦')],
    [table('c\\\\¦'), table('c\\\\\\|¦')],
  ])
    assert.equal(typed(text), want, text);
  assert.equal(typed(table('c¦'), 'never', 'x|y\\|z'), table('cx\\|y\\|z¦'), 'pasted');
  assert.equal(typed('c¦', 'never', 'x|y'), 'cx|y¦', 'CONTROL: pasted in no table');
  assert.equal(typed(table('c¦'), 'always'), table('c|¦'), 'CONTROL: where the signs are seen, a bar is what was typed');
});

test('Enter begins a paragraph, with an empty line the caret never stands in; Shift+Enter is one line break', () => {
  const [enter, soft, down, up] = [press('Enter'), press('Enter', { shiftKey: true }), press('ArrowRight'), press('ArrowLeft')];
  const next = (view) => (live.entered() === null ? enter(view) : live.apply(live.entered()));
  const x = (view) => type(view, 'x');
  for (const [text, run, want, isStep = true] of [
    ['one|', next, 'one\n\n|'],
    ['on|e', next, 'on\n\n|e'],
    ['**a|b**', next, '**a**\n\n**|b**'],
    ['# a|', next, '# a\n\n|'],
    ['ab|\n===\n\nc', next, 'ab\n===\n\n|\n\nc'],
    ['one|\n\ntwo', next, 'one\n\n|\n\ntwo'],
    ['one\n\n|two', next, 'one\n\n\n\n|two'],
    ['one\n\n|', next, 'one\n\n\n|'],
    ['> a|', next, '> a\n>\n> |'],
    ['> a|b', next, '> a\n>\n> |b'],
    ['> a\n>\n> |', next, '> a\n\n|'],
    ['- a|', next, '- a\n- |'],
    ['```\na|\n```', next, '```\na\n|\n```'],
    ['---\na: b|\n---\n', next, '---\na: b\n|\n---\n'],
    ['one|', soft, 'one\n|'],
    ['> a|', soft, '> a\n> |'],
    /** One press joins, and the caret is where the words met. */
    ['one\n\n|two', deleteCharBackward, 'one|two'],
    ['one|\n\ntwo', deleteCharForward, 'one|two'],
    ['one\n|two', deleteCharBackward, 'one|two'],
    ['> a\n>\n> |b', deleteCharBackward, '> a|b'],
    ['> a|\n>\n> b', deleteCharForward, '> a|b'],
    ['one\n\n|\n\ntwo', deleteCharBackward, 'one|\n\ntwo'],
    ['one\n\n\n\n|two', deleteCharBackward, 'one\n\n|two'],
    ['one\n\n\n\n\n|two', deleteCharBackward, 'one\n\n\n\n|two'],
    ['a\n\n---\n\n|b', deleteCharBackward, 'a\n\n|b'],
    ['a\n\n---\n\n|', deleteCharBackward, 'a\n\n---|'],
    ['one|\n\n# two', deleteCharForward, 'one|two'],
    ['one|\n\n- two', deleteCharForward, 'one|two'],
    ['ab\n===\n\n|c', deleteCharBackward, 'ab|c\n==='],
    /** Words that would come into code or a table's row do not: the caret goes there, and the table is chosen. */
    ['```\na\n```\n\n|b', deleteCharBackward, '```\na\n```|\n\nb', false],
    ['b|\n\n```\na\n```', deleteCharForward, 'b\n\n|```\na\n```', false],
    /** The caret passes a gap, and stands on any other empty line. */
    ['one|\n\ntwo', down, 'one\n\n|two', false],
    ['one\n\n|two', up, 'one|\n\ntwo', false],
    ['one|\n\n\n\ntwo', down, 'one\n\n|\n\ntwo', false],
    ['one\n\n|\n\ntwo', down, 'one\n\n\n\n|two', false],
    ['one\n\n|\n\ntwo', up, 'one|\n\n\n\ntwo', false],
    /** Words on an empty line right over others are a paragraph of their own, where it is not one line of theirs. */
    ['one\n\n|\ntwo', x, 'one\n\nx|\n\ntwo'],
    ['|\ntwo', x, 'x|\n\ntwo'],
    ['> a\n>\n> |\n> b', x, '> a\n>\n> x|\n>\n> b'],
    ['one\n|\ntwo', x, 'one\nx|\ntwo'],
    ['one\nt|\ntwo', deleteCharBackward, 'one\n|\ntwo'],
  ]) {
    const view = open(text);
    run(view);
    parsed(view);
    assert.equal(show(view), want, JSON.stringify(text));
    if (isStep) {
      undo(view);
      assert.equal(view.state.doc.toString(), text.replace('|', ''), `${JSON.stringify(text)}: one step back`);
    }
  }
  const table = '| a |\n| - |\n| 1 |';
  const view = open('x|');
  for (const [text, at, run] of [[`${table}\n\nb`, table.length + 2, deleteCharBackward], [`b\n\n${table}`, 1, deleteCharForward]]) {
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, selection: { anchor: at } });
    parsed(view);
    run(view);
    const { from, to } = view.state.selection.main;
    assert.deepEqual([view.state.doc.toString(), view.state.sliceDoc(from, to)], [text, table], 'the table is chosen');
    run(view);
    assert.equal(view.state.doc.toString().includes('|'), false, 'and then taken');
  }
});

test('what an input method wrote is looked at once, when it is done: its signs stay as typed, or turn', async () => {
  const composed = async (marked, words, isFirst = () => {}) => {
    const view = open(marked);
    isFirst(view);
    const { head } = view.state.selection.main;
    for (let i = 1; i <= words.length; i++) view.dispatch({ changes: { from: head, to: head + i - 1, insert: words.slice(0, i) }, selection: { anchor: head + i }, userEvent: 'input.type.compose' });
    const before = view.state.doc.toString();
    view.contentDOM.dispatchEvent(new win.Event('compositionend'));
    await new Promise((resolve) => setTimeout(resolve, 150));
    return [before, show(view)];
  };
  for (const [marked, words, want] of [
    ['|', '2*3*4', '2\\*3*4|'],
    ['|', '**bold**', '**bold**|'],
    ['|', '<b>', '\\<b>|'],
    ['2 |', '日本', '2 日本|'],
    ['`a|b`', '*c*', '`a*c*|b`'],
  ]) {
    const [before, now] = await composed(marked, words);
    assert.ok(before.includes(words), 'CONTROL: nothing is touched while it writes');
    assert.equal(now, want, words);
  }
  /** Bold was asked for before the word: the signs that come with it are no letters of it. */
  const [, now] = await composed('a |', 'b', () => live.waits('bold')());
  assert.equal(now, 'a **b|**');
});

/** Typed as a person does, Enter by its own keys. */
const written = (keys, isSoft = false) => {
  const view = open('|');
  for (const letter of keys) {
    if (letter === '\n') press('Enter', isSoft ? { shiftKey: true } : {})(view) || insertNewline(view);
    else type(view, letter);
    parsed(view);
  }
  return view;
};

test('a table written by hand is one with its line of dashes, and each row under it joins it', () => {
  for (const isSoft of [false, true]) {
    const by = (keys) => show(written(keys, isSoft));
    assert.equal(by('| a | b |\n| - | - |'), '| a | b |\n| - | - |\n| | |  |', 'with a row to write in');
    assert.equal(by('| a | b |\n| - | - |\n| c | d |'), '| a | b |\n| - | - |\n| c | d| |', 'which the first row takes');
    assert.equal(by('| a | b |\n| :- | --: |\n| c | 2*3*4 |\n| *e* | |\nx'), '| a | b |\n| :- | --: |\n| c | 2*3\\*4 |\n| *e* | |\n\nx|');
    assert.equal(by('x\n\n| a | b |\n| - | - |').replace(/^x\n+/, ''), '| a | b |\n| - | - |\n| | |  |', 'under words');
    /** Letters: other cells than the header has, no header, a line in between. */
    for (const keys of ['| a | b |\n| - |', '| - | - |', 'a\n| - |', '| a | b |\nx\n| - | - |', '| a |\n| b |']) {
      const view = written(keys, isSoft);
      assert.equal(syntaxTree(view.state).topNode.getChild('Table'), null, keys);
      assert.equal(seen(view).text.replace(/\n+/g, '\n'), keys);
    }
    const view = written('| a | b |\n| - | - |\n| c | d |\n| e |', isSoft);
    assert.ok(view.state.doc.toString().startsWith('| a | b |\n| - | - |\n| c | d |\n\n'), 'a row with other cells stays under it');
  }
  /** Each row is a step of its own. */
  const view = written('| a | b |\n| - | - |\n| c | d |');
  undo(view);
  parsed(view);
  assert.equal(seen(view).text, '| a | b |\n| - | - |\n|  |  |\n| c | d |');
});

test('typed signs stay as typed, and what is finished turns, in a step of its own', () => {
  for (const [marked, keys, want] of [
    ['|', '2*3*4', '2*3\\*4|'],
    ['|', 'my_file a_b_c', 'my_file a_b_c|'],
    ['|', '5 * 3', '5 * 3|'],
    ['|', 'C:\\*.txt', 'C:\\\\*.txt|'],
    ['|', 'a**b**', 'a**b*\\*|'],
    /** A number and its point are a sign where a line begins, and nowhere else. */
    ['|', '2024. A', '2024\\. A|'],
    ['The year is |', '2024. A', 'The year is 2024. A|'],
    /** No sign once a letter follows: the \ goes again. */
    ['|', '#1', '#1|'],
    ['|', '-5 a', '-5 a|'],
    ['|', '3.14', '3.14|'],
    /** But never one that was in the text. */
    ['\\#|', '1', '\\#1|'],
    ['\\-| a', '5', '\\-5| a'],
    ['|', 'a <b> c', 'a \\<b> c|'],
    ['|', '&amp;', '&amp\\;|'],
    ['ab\n|', '===', 'ab\n\\===|'],
    ['ab\n|', '---', 'ab\n\\---|'],
    ['|', 'a\\\nb', 'a\\\\\nb|'],
    ['a\n\n|', '    b', 'a\n\n   b|'],
    /** Signs pair over the end of a line, and a letter between two can pair them. */
    ['2*3\n4|', '*5', '2*3\n4\\*5|'],
    ['2|*4*', '*3', '2\\*3|*4*'],
    /** Never in an address, never in code. */
    ['|', 'https://a.b/x_y_z_', 'https://a.b/x_y_z_|'],
    ['|', 'https://a.b/*x* b', 'https://a.b/*x* b|'],
    ['|', 'www.a.b/_x_ b', 'www.a.b/_x_ b|'],
    /** What Markdown takes for no address is words. */
    ['|', 'ftp://h/*x* b', 'ftp://h/*x\\* b|'],
    /** Each item by itself, and a number that begins none is in its paragraph. */
    ['- a*b\n- c|', '*d', '- a*b\n- c*d|'],
    ['1. a*b\n2. c|', '*d', '1. a*b\n2. c*d|'],
    ['w*a\n2. c|', '*d', 'w*a\n2. c\\*d|'],
    ['`a|b`', '*_*', '`a*_*|b`'],
    ['`a|b`', '`', '``a`|b``'],
    ['`ab|`', '`', '`ab`\\`|'],
    ['`|ab`', '`', '\\`|`ab`'],
    ['```\n|\n```', '2*3*4 <b>', '```\n2*3*4 <b>|\n```'],
    /** Finished. */
    ['|', 'a **bold** b', 'a **bold** b|'],
    ['|', '**two words** b', '**two words** b|'],
    ['|', '(*it*) _it_ b', '(*it*) _it_ b|'],
    ['|', '~~st~~ b', '~~st~~ b|'],
    ['|', 'a `x*y` b', 'a `x*y` b|'],
    ['|', '- a', '- a|'],
    ['|', '* a', '* a|'],
    ['|', '1. a', '1. a|'],
    ['|', '## a', '## a|'],
    ['|', '---', '---|'],
    ['> |', '- a', '> - a|'],
    /** In a later paragraph too. */
    ['ab\n\n|', '+ 1', 'ab\n\n+ 1|'],
    ['a \\|*b*', 'x', 'a x|\\*b*'],
    ['a*b \\|', '*', 'a\\*b \\\\*|'],
    /** In an item it is how the words begin. */
    ['- |', '- a', '- \\- a|'],
  ])
    assert.equal((type(open(marked), keys), show(live.view)), want, `${marked} + ${keys}`);
  for (const [keys, sight] of [['**bold**', '**bold**'], ['- ', '- '], ['# ', '# '], ['1. ', '1. ']]) {
    const view = open('|');
    type(view, keys);
    assert.notEqual(seen(view).text, sight, `CONTROL: ${keys} turned`);
    assert.equal(document.querySelector('textarea').value, view.state.doc.toString(), 'the field has what was turned');
    undo(view);
    assert.equal(seen(view).text, sight, `one undo brings ${keys} back`);
    type(view, 'x');
    assert.equal(seen(view).text, `${sight}x`, 'and they stay');
  }
});

test('each sign people write by hand turns when it is finished, and one undo brings it back', () => {
  const doc = (keys) => show(written(keys));
  for (const [keys, want] of [
    ['> said', '> said|'],
    ['> 5', '> 5|'],
    ['+ a', '+ a|'],
    ['3. a', '3. a|'],
    ['12) a', '12) a|'],
    ['- [ ] do', '- [ ] do|'],
    ['- [x] done', '- [x] done|'],
    ['1. [X] done', '1. [X] done|'],
    ['***', '***|'],
    ['****', '****|'],
    ['__b__ c', '__b__ c|'],
    ['***b*** c', '***b*** c|'],
    ['a ***b*** c', 'a ***b*** c|'],
    ['___b___ c', '___b___ c|'],
    ['__init__ a', '__init__ a|'],
    ['**a _b_** c', '**a _b_** c|'],
    ['**_a_** c', '**_a_** c|'],
    ['**`a`** c', '**`a`** c|'],
    ['**[a](/b)** c', '**[a](/b)** c|'],
    ['[`a`](/b) c', '[`a`](/b) c|'],
    ['*a **b** c* d', '*a **b** c* d|'],
    ['``b`c`` d', '``b`c`` d|'],
    ['`` `a` `` d', '`` `a` `` d|'],
    ['a ```b``c``` d', 'a ```b``c``` d|'],
    ['[a](https://b.example/c) d', '[a](https://b.example/c) d|'],
    ['[a](/c "the title") d', '[a](/c "the title") d|'],
    ['[a](/x_(y)) d', '[a](/x_(y)) d|'],
    ['([a **b**](c.html)) d', '([a **b**](c.html)) d|'],
    ['![a](/x.png) d', '![a](/x.png) d|'],
    ['![](/x.png) d', '![](/x.png) d|'],
    ['```\na *b*\n<c>', '```\na *b*\n<c>|\n```'],
    ['```js\na', '```js\na|\n```'],
    ['~~~\na', '~~~\na|\n~~~'],
    ['x\n```c++\na', 'x\n\n```c++\na|\n```'],
  ])
    assert.equal(doc(keys), want, keys);
  /** What stays letters, as it was typed. */
  for (const keys of ['2*3*4', '2024. A year', '123. a', '#1', '-5', '<b>', 'a.__init__ b', 'my__init__x b', 'a__b__ c', '``b`c', 'a``b`c`` d', 'arr[0](x) y', '[](x) y', '[a](b c) y', '[a](javascript:x) y', '[a] (b) y', '- - [ ] a', 'a > b', '3 + 4', '[ ] a', 'Name: ____ b', '***b', '<!-- note --> a', '```js x', 'https://a.b/[x](y)'])
    assert.equal(seen(written(keys)).text.replace(/^• ?/, '- '), keys, keys);
  for (const [keys, sight, isInSight = false] of [['> '], ['+ '], ['3. '], ['- [ ] ', '•[ ] '], ['***'], ['__b__'], ['***b***'], ['``b`c``'], ['[a](/c)'], ['![a](/c)', '![a](/c)', true], ['```js\n', '```js'], ['| a | b |\n| - | - |', '| a | b |\n| - | - |', true]]) {
    const view = written(keys);
    if (!isInSight) assert.notEqual(seen(view).text, sight ?? keys, `CONTROL: ${keys} turned`);
    undo(view);
    parsed(view);
    assert.equal(seen(view).text.replace(/\n+/g, '\n'), sight ?? keys, `one undo brings ${keys} back`);
    type(view, 'x');
    parsed(view);
    assert.equal(seen(view).text.replace(/\n+/g, '\n'), `${sight ?? keys}x`, 'and they stay');
  }
});

/** As a keyboard corrects a word: the caret stays by the letters it was at. */
const corrected = (from, to, insert, marked) => {
  const view = open(marked);
  const { head } = view.state.selection.main;
  view.dispatch({ changes: { from, to, insert }, selection: { anchor: head < from ? head : head + insert.length - (to - from) }, userEvent: 'input.type' });
  return show(view);
};
test('a word that a keyboard corrects away from the caret leaves the caret where it is', () => {
  for (const [from, to, insert, marked, want] of [
    [0, 3, 'the', 'teh |', 'the |'],
    [1, 3, 'he', 'teh |', 'the |'],
    [0, 2, 'its', 'it |', 'its |'],
    [0, 4, 'the', 'thee |', 'the |'],
    [2, 5, 'the', '**teh** a|', '**the** a|'],
    [2, 5, 'the', '|a teh', '|a the'],
    /** CONTROL: at the caret, the caret goes behind it. */
    [0, 3, 'the', 'teh|', 'the|'],
    [0, 3, 'the ', 'teh|', 'the |'],
  ])
    assert.equal(corrected(from, to, insert, marked), want, marked);
});
test('behind the end of a code block only what is typed at the caret goes under it: a word a keyboard corrects further up stays where it is', () => {
  assert.equal(corrected(0, 3, 'the', 'teh\n\n~~~\na\n~~~|'), 'the\n\n~~~\na\n~~~|');
  assert.equal(corrected(0, 2, 'its', 'it\n\n~~~\na\n~~~|'), 'its\n\n~~~\na\n~~~|');
  assert.equal(corrected(4, 5, 'abc', '~~~\na\n~~~|'), '~~~\nabc\n~~~|');
  /** CONTROL: at the caret it goes under the block. */
  assert.equal(corrected(9, 9, 'x', '~~~\na\n~~~|'), '~~~\na\n~~~\nx|');
});

test('three stars are a line across, and stars again for a letter behind them, with no step of its own', () => {
  const view = written('***');
  assert.equal(seen(view).text, '―');
  type(view, 'b');
  parsed(view);
  assert.equal(show(view), '***b|');
  const steps = [];
  for (let i = 0; i < 3; i++) steps.push((undo(view), parsed(view), seen(view).text));
  assert.deepEqual(steps, ['―', '***', '']);
  assert.equal(show(written('***\nab')), '***\n\nab|');
  /** One that was there, or that the caret left, is a line across. */
  const old = open('***|');
  type(old, 'b');
  assert.equal(show(old), '***\nb|');
  const left = written('a\n***');
  left.dispatch({ selection: { anchor: 0 } });
  left.dispatch({ selection: { anchor: left.state.doc.length } });
  type(left, 'b');
  assert.equal(left.state.doc.toString(), 'a\n\n***\nb');
});

test('signs that stay letters are written as every reader takes them, and are the same after they are read again', () => {
  for (const [keys, want] of [
    ['<!-- note --> a', '\\<!-- note --> a'],
    ['a <!-- b', 'a <!-- b'],
    ['a <b> c', 'a \\<b> c'],
    ['</p>', '\\</p>'],
    ['a`b`c', 'a\\`b`c'],
    ['a``b`c`` d', 'a``b\\`c\\`\\` d'],
    ['a```b```c', 'a```b\\`\\`\\`c'],
    ['`x` a``b``c', '`x` a``b\\`\\`c'],
  ]) {
    const text = written(keys).state.doc.toString();
    assert.equal(text, want, keys);
    const sight = seen(live.view).text;
    for (let i = 0; i < 2; i++) {
      const again = open(`${document.querySelector('textarea').value}|`);
      assert.equal(seen(again).text, sight);
      type(again, 'x');
      deleteCharBackward(again);
      assert.equal(document.querySelector('textarea').value, text, 'the same after a letter that came and went');
    }
  }
});

test('a letter right before a look, inside one that three stars open, takes nothing from the outer one', () => {
  for (const [text, want] of [
    ['a ***ek** |**ah** bi* ci', 'a ***ek** **x|ah** bi* ci'],
    ['a ***x*fh ak |*x***', 'a ***x*fh ak *x|x***'],
    /** CONTROL: with fewer stars the letter stays outside. */
    ['a *ek |**ah** bi* ci', 'a *ek x|**ah** bi* ci'],
  ]) {
    const view = open(text);
    type(view, 'x');
    parsed(view);
    assert.equal(show(view), want);
  }
});

test('bold, italic and strikethrough for what is typed next, on and off, with the caret in no word', () => {
  /** Letters are typed; `B`, `I` and `S` press, `<` is Backspace, `>` the right arrow. */
  const KEYS = { B: 'bold', I: 'italic', S: 'strike' };
  const go = (text, keys) => {
    const view = open(text);
    for (const key of keys) {
      if (KEYS[key] !== undefined) {
        const change = live.format(KEYS[key]);
        if (change !== null) live.apply(change);
        else live.waits(KEYS[key])();
      } else if (key === '\n') press('Enter')(view);
      else if (key === '<') deleteCharBackward(view);
      else if (key === '>') right(view);
      else type(view, key);
      parsed(view);
    }
    return view;
  };
  for (const [text, keys, want] of [
    ['a |', 'Bbo ld', 'a **bo ld|**'],
    ['a |', 'BboB no', 'a **bo** no|'],
    ['a |', 'Bbo Bno', 'a **bo** no|'],
    ['a |', 'BB no', 'a  no|'],
    ['a|', 'B bo', 'a **bo|**'],
    ['|', 'Bbo', '**bo|**'],
    ['a |', 'BIbo', 'a ***bo|***'],
    ['a |', 'IxIy', 'a *x*y|'],
    ['a |', 'SxS y', 'a ~~x~~ y|'],
    ['a |', 'BxIy', 'a **x*y|***'],
    ['**one|**', 'B two', '**one** two|'],
    ['**one**|', 'B two', '**one** **two|**'],
    ['**one |two**', 'Bx ', '**one** x |**two**'],
    ['one|', 'B\nx', 'one\n\n**x|**'],
    /** In a word the word is meant, and the caret stays where it was: nothing is left chosen. */
    ['a wo|rd', 'Bx', 'a **wox|rd**'],
    ['a **wo|rd**', 'B', 'a wo|rd'],
    /** What goes elsewhere has left it. */
    ['a |b', 'B>x', 'a bx|'],
    ['ab |', 'B<x', 'abx|'],
    ['- |', 'Bx', '- **x|**'],
  ])
    assert.equal(show(go(text, keys)), want, JSON.stringify([text, keys]));
  const on = (view) => (parsed(view), [...live.marks().on]);
  assert.deepEqual([on(go('a |', '')), on(go('a |', 'B')), on(go('a |', 'BI')), on(go('a |', 'BB')), on(go('**one|**', '')), on(go('**one|**', 'B')), on(go('**one**|', '')), on(go('**one|**', ' '))], [[], ['bold'], ['bold', 'italic'], [], ['bold'], [], [], ['bold']], 'what the buttons say');
  const view = go('a |', 'Bx');
  undo(view);
  assert.equal(view.state.doc.toString(), 'a ', 'the letter and its look are one step');
  open('a |', 'always');
  assert.deepEqual([live.format('bold'), live.waits('bold')], [null, null], 'CONTROL: where the signs are seen');
});

/** What a copy, or a cut, puts on the clipboard; null where it leaves it to the editor. */
const copyFrom = (view, kind = 'copy') => {
  const held = {};
  const event = new win.Event(kind, { bubbles: true, cancelable: true });
  event.clipboardData = { clearData: () => {}, setData: (type, value) => void (held[type] = value), getData: (type) => held[type] ?? '', types: [] };
  view.contentDOM.dispatchEvent(event);
  if (held['text/html'] === undefined) return null;
  const outer = new win.DOMParser().parseFromString(held['text/html'], 'text/html').body.firstChild;
  /** `page`: the clipboard's own. */
  return { html: outer.innerHTML, plain: held['text/plain'], markdown: outer.getAttribute('data-vera-markdown'), page: { getData: (type) => held[type] ?? '' } };
};

test('a copy has the looks as HTML, the words as they are seen, and the choice as Markdown of its own', () => {
  for (const [text, html, plain, markdown] of [
    ['a ‹b› c', 'b', 'b', 'b'],
    ['a **‹bold›** c', '<strong>bold</strong>', 'bold', '**bold**'],
    ['a ‹**bold**› c', '<strong>bold</strong>', 'bold', '**bold**'],
    ['a **bo‹ld** c›', '<strong>ld</strong> c', 'ld c', '**ld** c'],
    ['a **bold‹** c›', ' c', ' c', ' c'],
    ['a **one‹ two› three**', '<strong> two</strong>', ' two', ' **two**'],
    ['‹_a **b** c_ ~~d~~ `e<f`›', '<em>a <strong>b</strong> c</em> <s>d</s> <code>e&lt;f</code>', 'a b c d e<f', '_a **b** c_ ~~d~~ `e<f`'],
    ['a _b **c‹d** e_ f›', '<em><strong>d</strong> e</em> f', 'd e f', '_**d** e_ f'],
    ['‹see [the page](https://a.b/?c=1&d=2 "t") now›', 'see <a href="https://a.b/?c=1&amp;d=2">the page</a> now', 'see the page now', 'see [the page](https://a.b/?c=1&d=2 "t") now'],
    ['see [the ‹page›](/p) now', '<a href="/p">page</a>', 'page', '[page](/p)'],
    ['‹[x](javascript:alert) y›', 'x y', 'x y', '[x](javascript:alert) y'],
    ['‹2 \\* 3 <b>›', '2 * 3 &lt;b&gt;', '2 * 3 <b>', '2 \\* 3 <b>'],
    ['‹# A title›', 'A title', 'A title', 'A title'],
    ['# ‹A title\n\nand *words*›', '<h1>A title</h1><p>and <em>words</em></p>', 'A title\n\nand words', '# A title\n\nand *words*'],
    ['# A ‹title\n\nand› words', '<h1>title</h1><p>and</p>', 'title\n\nand', 'title\n\nand'],
    ['‹one\ntwo›', 'one<br>two', 'one\ntwo', 'one\ntwo'],
    ['‹- one\n- **two**\n  - three\n- [x] four›', '<ul><li>one</li><li><strong>two</strong><ul><li>three</li></ul></li><li>☑ four</li></ul>', '- one\n- two\n  - three\n- ☑ four', '- one\n- **two**\n  - three\n- [x] four'],
    ['1. one\n2. ‹two\n3. three›', '<ol start="2"><li>two</li><li>three</li></ol>', '2. two\n3. three', '2. two\n3. three'],
    ['> a\n> ‹b\n\nc›', '<blockquote><p>b</p></blockquote><p>c</p>', 'b\n\nc', '> b\n\nc'],
    ['‹a\n\n---\n\nb›', '<p>a</p><hr><p>b</p>', 'a\n\n---\n\nb', 'a\n\n---\n\nb'],
    ['‹a\n\n```js\nlet x;\n```\n\nb›', '<p>a</p><pre><code>let x;</code></pre><p>b</p>', 'a\n\nlet x;\n\nb', 'a\n\n```js\nlet x;\n```\n\nb'],
    ['‹![a cat](/c.png) x›', '<img src="/c.png" alt="a cat"> x', 'a cat x', '![a cat](/c.png) x'],
    ['‹at www.a.b and c@d.e›', 'at <a href="http://www.a.b">www.a.b</a> and <a href="mailto:c@d.e">c@d.e</a>', 'at www.a.b and c@d.e', 'at www.a.b and c@d.e'],
  ])
    assert.deepEqual({ ...copyFrom(open(text)), page: 0 }, { html, plain, markdown, page: 0 }, text);
  const TABLE = 'a\n\n| h | *i* |\n| - | - |\n| 1 |  |\n\nb';
  const table = open('|');
  table.dispatch({ changes: { from: 0, insert: TABLE } });
  parsed(table);
  table.dispatch({ selection: { anchor: 0, head: TABLE.length } });
  assert.deepEqual(
    { ...copyFrom(table), page: 0 },
    { html: '<p>a</p><table><tbody><tr><th>h</th><th><em>i</em></th></tr><tr><td>1</td><td></td></tr></tbody></table><p>b</p>', plain: 'a\n\nh\ti\n1\t\n\nb', markdown: TABLE, page: 0 },
    'an empty cell is one too',
  );
  assert.equal(copyFrom(open('a |b')), null, 'with nothing chosen the line is the editor\'s to copy');
  assert.equal(copyFrom(open('```\n‹let x;›\n```')), null, 'code is plain text');
  assert.equal(copyFrom(open('a **‹b›**', 'always')), null, 'CONTROL: where the signs are seen they are copied');
  const view = open('a **b‹o›ld** c');
  assert.equal(copyFrom(view, 'cut').markdown, '**o**');
  assert.equal(show(view), 'a **b|ld** c');
});

test('what was copied comes back with its looks in every mode, and as words where words were asked for', () => {
  for (const symbols of ['never', 'caret', 'always']) {
    const held = copyFrom(open('a **bo‹ld** c›'));
    const view = open('x |y', symbols);
    assert.equal(live.kept(held.page), true);
    assert.equal(show(view), 'x **ld** c|y', symbols);
    open('```\nx|\n```', symbols);
    assert.equal(live.kept(held.page), false, 'code takes the plain words');
    /** Bold taken into a rich text of a page, which keeps the element around the words, and changed there. */
    const changed = { getData: (type) => held.page.getData(type).replace(/(^|>)ld/, '$1lt') };
    open('x|', symbols);
    assert.equal(live.kept(changed), false, 'the Markdown is of other words');
    /** A clipboard may write the copy anew, its outermost element among it. */
    const [mark] = / data-vera-markdown="[^"]*"/.exec(held.page.getData('text/html'));
    const onBody = { getData: (type) => (type === 'text/html' ? `<html><body${mark}>${held.page.getData(type).replace(mark, '')}</body></html>` : held.page.getData(type)) };
    const again = open('x |y', symbols);
    assert.equal(live.kept(onBody), true, 'the mark on the body');
    assert.equal(show(again), 'x **ld** c|y', symbols);
    open('x|', symbols);
    assert.equal(live.kept({ getData: (type) => (type === 'text/plain' ? 'ld c' : '<span><b>ld</b> c</span>') }), false, 'CONTROL: with no Markdown beside them');
  }
});

test('a copy keeps its looks where it comes back, and what is around it keeps its own', () => {
  for (const [copy, place, want] of [
    ['a **bo‹ld** c›', '**a|b**', '**ald** c|**b**'],
    ['‹one **two**›', '**a|b**', '**a**one **two|b**'],
    ['‹**two** ›x', '**one|** b', '**onetwo** | b'],
    ['‹one›', '**a|b**', '**a**one|**b**'],
    ['‹_one_›', 'a|b', 'a*one|*b'],
    ['‹**one**›', '_a|b_', '*a***one|***b*'],
    ['‹**one**›', '_a |b_', '*a* **one|***b*'],
    ['‹**one**›', '[a |b](/c)', '[a **one|**b](/c)'],
    ['‹[one](/x)›', '[a |b](/c)', '[a one|b](/c)'],
    ['‹[one](/x)›', 'a **b |c**', 'a **b** [one](/x)|**c**'],
    ['‹**one**›', '`a |b`', '`a one|b`'],
    ['‹- one\n- **two**›', '`a |b`', '`a one two|b`'],
    ['> a‹\n> one **two**›', '`a|b`', '`a one two|b`'],
    ['‹**one**›', '# a |b', '# a **one|**b'],
    ['‹one\n\n**two**›', '# a|b', '# aone\n\n**two|**b'],
    ['‹**one**›', '- a |b', '- a **one|**b'],
    ['‹one\n\n**two**›', '- a|b\n- c', '- aone\n\n  **two|**b\n- c'],
    ['‹**one**›', '> a |b', '> a **one|**b'],
    ['‹one\n\n**two**›', '> a|b', '> aone\n>\n> **two|**b'],
    ['‹- one\n- **two**›', 'a|', 'a\n\n- one\n- **two|**'],
    ['‹- one\n- two›', '- a\n- |', '- a\n- one\n- two|'],
    ['‹one\n\n**two**›', '**a|b**', '**a**one\n\n**two|b**'],
    ['‹# one\n\ntwo›', 'x |y', 'x \n\n# one\n\ntwo|y'],
  ]) {
    const held = copyFrom(open(copy));
    const view = open(place);
    const taken = live.kept(held.page);
    parsed(view);
    assert.equal(taken ? show(view) : null, want, JSON.stringify([copy, place]));
  }
  /** A cell takes no line break and no bar of its own. */
  const TABLE = '| a | b |\n| - | - |\n| cd | e |';
  for (const [copy, want] of [
    ['‹**one**›', 'c**one**d'],
    ['‹one\n\n**two**›', 'cone **two**d'],
    ['‹- one\n- two›', 'cone twod'],
  ]) {
    const held = copyFrom(open(copy));
    const view = open('|');
    view.dispatch({ changes: { from: 0, insert: TABLE } });
    parsed(view);
    view.dispatch({ selection: { anchor: TABLE.indexOf('cd') + 1 } });
    assert.equal(live.kept(held.page), true);
    assert.equal(view.state.doc.toString(), TABLE.replace('cd', want), copy);
  }
});

test('a page can plant the attribute: Markdown whose words nobody saw does not go in', () => {
  const taken = (markdown, plain) => {
    const view = open('|', 'always');
    const outer = document.createElement('span');
    outer.setAttribute('data-vera-markdown', markdown);
    outer.textContent = plain;
    return live.kept({ getData: (type) => (type === 'text/html' ? outer.outerHTML : plain) }) ? view.state.doc.toString() : null;
  };
  for (const [markdown, plain = 'hello'] of [
    ['hello<script>alert(1)</script>'],
    ['<script>alert(1)</script>', 'scriptalert1script'],
    ['hello <img src=x onerror=alert(1)>'],
    ['<b>hello</b>'],
    ['hello <!-- more -->'],
    ['hello\n\n<!-- more -->'],
    ['    hello <b>', 'hello b'],
    ['[hello](javascript:alert(1))'],
    ['[hello](JAVA\tSCRIPT:alert)'.replace('\t', '&#9;')],
    ['[hello](java&#115;cript:alert)'],
    ['[hello](javascript&#x3a;alert)'],
    ['[hello](javascript&colon;alert)'],
    ['[hello](javascript\\:alert)'],
    ['[hello](data:text/html,x)'],
    ['![hello](data:image/svg+xml,x)'],
    ['![hello](javascript:alert)'],
    ['[hello][a]\n\n[a]: javascript:alert', 'hello [a]: javascript:alert'],
    ['[hello][a]\n\n[a]: https://a.b/'],
    ['<javascript:alert>', 'javascript:alert'],
    ['[hello](</a> "<img src=x>")'],
    ['[hello](/a "<img src=x>")'],
    ['[hello](<img src=x onerror=alert>)'],
    ['```<script>\nhello\n```'],
    ['**other**'],
    ['hello there'],
    ['hello', 'hello there'],
  ])
    assert.equal(taken(markdown, plain), null, markdown);
  /** CONTROL */
  for (const [markdown, plain] of [
    ['**hello** <b>', 'hello <b>'],
    ['[hello](https://a.b/?c=1&d=2 "t")', 'hello'],
    ['[hello](mailto:a@b.c)', 'hello'],
    ['![hello](/a.png)', 'hello'],
    ['[hello][a]\n\n[a]: https://a.b/', 'hello\r\n\r\n[a]: https://a.b/'],
    ['<https://a.b/>', 'https://a.b/'],
    ['2 \\* 3', '2 * 3'],
  ])
    assert.equal(taken(markdown, plain), markdown, markdown);
});

test('which empty lines are gaps', () => {
  /** `g` a gap, `.` an empty line to stand on, `w` words. */
  const kinds = (text) => {
    const view = open(`|${text}`);
    return Array.from({ length: view.state.doc.lines }, (_, i) => (isGap(view.state, i + 1) ? 'g' : /^[\s>]*$/.test(view.state.doc.line(i + 1).text) ? '.' : 'w')).join('');
  };
  for (const [text, want] of [
    ['a\nb', 'ww'],
    ['a\n\nb', 'wgw'],
    ['a\n\n\nb', 'wg.w'],
    ['a\n\n\n\nb', 'wg.gw'],
    ['a\n\n\n\n\nb', 'wg..gw'],
    ['a\n', 'w.'],
    ['a\n\n', 'wg.'],
    ['> a\n>\n> b\n\nc', 'wgwgw'],
    ['- a\n\n- b', 'wgw'],
    ['```\na\n\nb\n```\n\nc', 'ww.wwgw'],
    ['<div>\n\nb', 'wgw'],
    ['<pre>\na\n\nb\n</pre>', 'ww.ww'],
    ['a\n\n    b\n\n    c', 'wgw.w'],
    ['---\na: b\n\nc: d\n---\n\ne', 'ww.wwgw'],
    ['---\na: b\n\nc: d\n...\n\ne', 'ww.wwgw'],
    ['---\na: b\n\nc', 'wwgw'],
    ['---\nab\n\nc: d\n---\n\ne', 'wwgwwgw'],
  ])
    assert.equal(kinds(text), want, JSON.stringify(text));
  const view = open('a\n\n|\nb');
  assert.deepEqual([...view.contentDOM.querySelectorAll('.cm-line')].map((line) => line.hasAttribute('data-vera-gap')), [false, true, false, false]);
});

/** Lines of words with looks in one another. */
const textOf = (next) => {
  const inside = (depth) => {
    let out = '';
    for (let count = 1 + next(3); count > 0; count--) {
      const word = 'abcdefg'[next(7)] + 'hijk'[next(4)];
      const look = depth < 2 ? next(9) : 9;
      const its = look < 5 ? inside(depth + 1) : '';
      out += (out === '' ? '' : ' ') + (look === 0 && !its.includes('**') ? `**${its}**` : look === 1 && !its.includes('_') ? `_${its}_` : look === 2 && !its.includes('~') ? `~~${its}~~` : look === 3 && !its.includes('[') ? `[${its}](/${word})` : look === 4 ? `\`${word}\`` : word);
    }
    return out;
  };
  const block = () => {
    const kind = next(14);
    if (kind === 9) return `- ${inside(0)}\n- ${inside(0)}`;
    if (kind === 10) return `> ${inside(0)}\n> ${inside(0)}`;
    if (kind === 11) return '---';
    if (kind === 12) return `${inside(0)}\n===`;
    if (kind === 13) return `- ${inside(0)}\n  - ${inside(0)}`;
    return ['', '', '# ', '## ', '- ', '1. ', '> ', '- [ ] ', '> - '][kind] + inside(0);
  };
  return Array.from({ length: 1 + next(3) }, block).join('\n\n');
};
const GLYPHS = '•#▌☐―';
/** The spaces behind a sign are its own, as on a page. The same key in an editor that knows no Markdown, over what was seen: what a line begins with is one letter there. */
const plainly = (a, at, isBack, isApart, isUnderGap) => {
  /** Backspace at a line of a quote after its first brings the two lines together. */
  if (isBack && !isApart && a[at - 1] === '▌') {
    const start = a.lastIndexOf('\n', at - 1);
    const bars = (line) => /^▌*/.exec(line)[0].length;
    if (start >= 0 && bars(a.slice(a.lastIndexOf('\n', start - 1) + 1, start)) >= at - start - 1) return a.slice(0, start) + a.slice(at);
  }
  let state = EditorState.create({ doc: a, selection: { anchor: at }, extensions: BY_ONE });
  (isBack ? deleteCharBackward : deleteCharForward)({ state, dispatch: (transaction) => (state = transaction.state) });
  const out = state.doc.toString();
  const met = state.selection.main.head;
  if (a[met] !== '\n' || out.length !== a.length - 1) return out;
  const [before, after] = [out.slice(0, met), out.slice(met)];
  /** A line across goes itself where words would come to stand at it. */
  if (before.endsWith('―') && /^[^\n]/.test(after)) return before.slice(0, -1) + after;
  if (!isUnderGap && after.startsWith('―') && /[^\n]\n?$/.test(before)) return before + after.slice(1);
  if (!isUnderGap && after.startsWith('\n―') && /[^\n―]$/.test(before)) return before + after.slice(2);
  /** What a line began with goes where the line goes on from the one before. */
  return /[^\n]$/.test(before) ? before + after.replace(new RegExp(`^[${GLYPHS}]+`), '') : out;
};
const seeds = extendSeeds(Array.from({ length: 150 }, (_, i) => i + 1));
const nextSeeds = seeds;
const copySeeds = seeds;
/** A caret in the middle of a sign shows it: a person cannot put one there. */
const outOfSigns = (view) => {
  const { head } = view.state.selection.main;
  const away = view.state.update({ selection: { anchor: 0 } }).state;
  const isIn = ({ from, to, isRule, isUnder }) => (isRule && head > from && head < to) || (isUnder && head > from && head <= to);
  if (hiddenIn(view.state).length !== hiddenIn(away).length || [...lineSignsOf(away, 0, away.doc.length), ...underlineSigns(away)].some(isIn)) view.dispatch({ selection: { anchor: 0 } });
};

/** Each letter that is seen, with its looks. */
const lookedAt = (view, end = view.state.doc.length) => {
  const tree = syntaxTree(view.state);
  const hidden = hiddenIn(view.state);
  return [...view.state.doc.toString()].flatMap((letter, at) => {
    if (at >= end || !/[\p{L}\p{N}]/u.test(letter) || hidden.some(({ from, to }) => at >= from && at < to)) return [];
    const looks = [];
    for (let node = tree.resolveInner(at + 1, -1); node !== null; node = node.parent) if (LOOKS[node.name] !== undefined) looks.push(LOOKS[node.name]);
    return [`${letter} ${[...new Set(looks)].sort().join(' ')}`];
  });
};
const LOOKS = { StrongEmphasis: 'bold', Emphasis: 'italic', Strikethrough: 'strike' };

test('seeded copies: pasted into an empty text they are the same letters with the same looks, and the HTML and the plain text have them too', () => {
  let copies = 0;
  /** Outside of code, where only words go in: Markdown has no way to write every look against every letter. */
  let lost = 0;
  for (const seed of copySeeds) {
    let state = seed;
    const next = (below) => {
      state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
      return Math.floor((state / 0x80000000) * below);
    };
    const view = open(`|${textOf(next)}`);
    for (let step = 0; step < 8; step++) {
      const [from, to] = [next(view.state.doc.length + 1), next(view.state.doc.length + 1)].sort((a, b) => a - b);
      /** Nobody ends a choice in the middle of a sign. */
      const away = view.state.update({ selection: { anchor: 0 } }).state;
      const signs = [...hiddenIn(away), ...lineSignsOf(away, 0, away.doc.length), ...underlineSigns(away)];
      if (signs.some((sign) => [from, to].some((at) => at > sign.from && at < sign.to))) continue;
      view.dispatch({ selection: { anchor: from, head: to } });
      const held = copyFrom(view);
      if (held === null) continue;
      const { main } = view.state.selection;
      const isLetter = (each) => /^\p{L}/u.test(each);
      const want = lookedAt(view, main.to).slice(lookedAt(view, main.from).length).filter(isLetter);
      const was = show(view);
      const message = `seed ${seed}, step ${step}: ${JSON.stringify(was)} gave ${JSON.stringify(held)}`;
      const letters = want.map((each) => each[0]).join('');
      const only = (text) => text.replace(/\P{L}/gu, '');
      const page = new win.DOMParser().parseFromString(held.html, 'text/html').body;
      assert.equal(only(held.plain), letters, message);
      assert.equal(only(page.textContent), letters, message);
      const looks = [];
      const walk = page.ownerDocument.createTreeWalker(page, 4);
      for (let text = walk.nextNode(); text !== null; text = walk.nextNode())
        for (const letter of only(text.data)) looks.push(`${letter} ${['strong bold', 'em italic', 's strike'].map((each) => each.split(' ')).filter(([tag]) => text.parentElement.closest(tag) !== null).map(([, look]) => look).join(' ')}`);
      assert.deepEqual(looks, want, message);
      const back = open('|');
      if (want.length === 0) continue;
      assert.equal(live.kept(held.page), true, message);
      parsed(back);
      assert.equal(back.state.doc.toString(), held.markdown, message);
      assert.deepEqual(lookedAt(back).filter(isLetter), want, message);
      /** And at any place of another text: no letter that was there loses or gains a look. */
      const into = open(`|${textOf(next)}`);
      into.dispatch({ selection: { anchor: next(into.state.doc.length + 1) } });
      outOfSigns(into);
      const place = show(into);
      const { head } = into.state.selection.main;
      const [all, over] = [lookedAt(into).filter(isLetter), lookedAt(into, head).filter(isLetter)];
      let inCode = false;
      for (let node = syntaxTree(into.state).resolveInner(head, 0); node !== null; node = node.parent) inCode ||= node.name === 'InlineCode';
      assert.equal(live.kept(held.page), true, 'nothing goes on to a plugin, which knows nothing of the signs around it');
      parsed(into);
      copies++;
      const now = lookedAt(into).filter(isLetter);
      const where = `seed ${seed}: ${JSON.stringify(held.markdown)} into ${JSON.stringify(place)} made ${JSON.stringify(show(into))}`;
      assert.deepEqual([...now.slice(0, over.length), ...now.slice(over.length + want.length)], all, where);
      const pasted = now.slice(over.length, over.length + want.length);
      assert.equal(pasted.map((each) => each[0]).join(''), letters, where);
      if (!inCode && pasted.join() !== want.join()) lost++;
      break;
    }
  }
  assert.ok(copies > copySeeds.length / 2 && lost < copies / 10, `CONTROL: ${copies} copies, ${lost} with a look less`);
});

test('seeded presses with nothing chosen: the next letter has the looks the buttons say, and no other letter loses or gains one', () => {
  let typed = 0;
  let limits = 0;
  for (const seed of nextSeeds) {
    let state = seed;
    const next = (below) => {
      state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
      return Math.floor((state / 0x80000000) * below);
    };
    const view = open(`|${textOf(next)}`);
    for (let step = 0; step < 8; step++) {
      view.dispatch({ selection: { anchor: next(view.state.doc.length + 1) } });
      outOfSigns(view);
      const was = show(view);
      const before = lookedAt(view);
      const kinds = Array.from({ length: 1 + next(2) }, () => ['bold', 'italic', 'strike'][next(3)]);
      if (live.format(kinds[0]) !== null) continue;
      if (live.waits(kinds[0]) === null) continue;
      for (const kind of kinds) live.waits(kind)();
      const isSpaced = next(3) === 0;
      if (isSpaced) type(view, ' ');
      parsed(view);
      const on = [...live.marks().on].filter((name) => Object.values(LOOKS).includes(name)).sort().join(' ');
      type(view, 'x');
      parsed(view);
      const now = lookedAt(view);
      const text = view.state.doc.toString();
      const { head } = view.state.selection.main;
      /** Four signs side by side, and code by its spaces, are read otherwise with any letter beside them. */
      if (/[*_]{4}|^[\s>]*(?:-|\d+\.) {5}/m.test(text)) break;
      const message = `seed ${seed}, step ${step}, ${kinds} ${isSpaced ? 'space ' : ''}x in ${JSON.stringify(was)} made ${JSON.stringify(show(view))}`;
      const nth = [...lookedAt(view, head)].length - 1;
      assert.match(now[nth], /^x /, message);
      assert.deepEqual(now.toSpliced(nth, 1), before, message);
      typed++;
      if (now[nth] === `x ${on}`) continue;
      /** Against a letter two signs that differ, and against code, a link or a sign any, may have no way to be written: then a look is left off. */
      assert.match(`${text.slice(0, head)}|${text.slice(head)}`, /[^\s*_~][*_~]*x\||x\|[*_~]*[^\s*_~]/, `${message}: x is not ${on}`);
      limits++;
    }
  }
  assert.ok(typed > nextSeeds.length * 2 && limits < typed / 8, `CONTROL: ${typed} letters, and ${limits} at Markdown's own limit`);
});

test('seeded signs: typed and taken out anywhere in a paragraph of some lines, each is seen as it was done, or something was finished, and one undo brings that back', () => {
  let [typed, taken, turned] = [0, 0, 0];
  /** Signs nested as nobody writes them, for which no `\` was found: 5 of 900 texts of 40 steps. */
  const limits = [];
  /** `¦` is the caret: `|` is typed here. An empty line may be a gap, or be none any more, and the space behind a bullet is its own. */
  const marked = ({ state }) => `${state.sliceDoc(0, state.selection.main.head)}¦${state.sliceDoc(state.selection.main.head)}`;
  const lines = (text) => text.replace(/\n\s*/g, '\n').replace(/([•#▌☐]) +/g, '$1');
  const LETTERS = [...'**__~~``##--++==>>||[]()<>&;!11..\\\\ab ab ab  '];
  for (const seed of seeds) {
    let state = seed;
    const next = (below) => {
      state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
      return Math.floor((state / 0x80000000) * below);
    };
    const view = open('|');
    for (let step = 0; step < 40; step++) {
      if (next(4) === 0) view.dispatch({ selection: { anchor: next(view.state.doc.length + 1) } });
      outOfSigns(view);
      /** Before a sign that is set in there is a place, and a letter there makes words of it, as in a text with no signs hidden. */
      const { head } = view.state.selection.main;
      const line = view.state.doc.lineAt(head);
      if (/^\s*$/.test(line.text.slice(0, head - line.from)) && /^\s+(?:[-+*]|#+|\d+[.)]|>)/.test(line.text)) continue;
      const { text, at } = seen(view);
      const was = marked(view);
      /** Taking out a line's end or what it begins with has rows and seeds of its own. */
      const isTaken = next(4) === 0 && /[^\s•#▌☐―]/.test(text[at - 1] ?? '');
      const letter = !isTaken && next(12) === 0 && !/(?:^|\n)[^\n]*$/.exec(text.slice(0, at))[0].match(/[•#▌☐―]/) ? '\n' : LETTERS[next(LETTERS.length)];
      const isFourth = letter === ' ' && /^ {3}/.test(line.text);
      if (isTaken) deleteCharBackward(view);
      else type(view, letter);
      parsed(view);
      if (isTaken) taken++;
      else typed++;
      const want = isTaken ? text.slice(0, at - 1) + text.slice(at) : text.slice(0, at) + letter + text.slice(at);
      if (lines(seen(view).text) === lines(want) || (isFourth && seen(view).text === text)) continue;
      const made = marked(view);
      const message = `seed ${seed}, step ${step}, ${isTaken ? 'Backspace' : JSON.stringify(letter)} in ${JSON.stringify(was)} made ${JSON.stringify(made)}`;
      if (!isTaken) undo(view);
      parsed(view);
      if (lines(seen(view).text) !== lines(want)) {
        limits.push(message);
        break;
      }
      redo(view);
      parsed(view);
      turned++;
    }
  }
  assert.ok(limits.length <= Math.max(2, seeds.length / 50), limits.join('\n'));
  assert.ok(typed > seeds.length * 20 && taken > seeds.length && turned > seeds.length / 20, `CONTROL: ${typed} typed, ${taken} taken out, ${turned} finished`);
});

test('seeded keys: what is seen loses and gains what the key says and nothing else, and no sign comes in sight', () => {
  let edits = 0;
  let limits = 0;
  for (const seed of seeds) {
    let state = seed;
    const next = (below) => {
      state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
      return Math.floor((state / 0x80000000) * below);
    };
    const view = open(`|${textOf(next)}`);
    for (let step = 0; step < 25; step++) {
      const text = view.state.doc.toString();
      if (next(4) === 0) view.dispatch({ selection: { anchor: next(text.length + 1) } });
      outOfSigns(view);
      const before = seen(view);
      const was = show(view);
      let key = next(5);
      /** Four spaces at a line's start are a code block, whose signs are its text. */
      if (key === 3 && /(?:^|\n)[\s•#▌☐―]*$/.test(before.text.slice(0, before.at))) key = 2;
      /** An empty line with no `>` ends a quote, and what is under it is another. */
      const { number } = view.state.doc.lineAt(view.state.selection.main.head);
      const isApart = number > 1 && view.state.doc.line(number - 1).text === '';
      const wasUnderGap = isGap(view.state, number - 1);
      /** A heading with no words yet takes those of the next line, which leave their own sign. */
      if (key === 1 && /^#+ *$/.test(view.state.doc.line(number).text)) key = 2;
      const said = `seed ${seed}, step ${step}, ${['Backspace', 'Delete', 'x', 'space', 'ArrowRight'][key]} in ${JSON.stringify(was)} made ${'{now}'}`;
      if (key === 0) deleteCharBackward(view);
      else if (key === 1) deleteCharForward(view);
      else if (key === 2) type(view, 'x');
      else if (key === 3) type(view, ' ');
      else right(view);
      parsed(view);
      const now = seen(view);
      const message = said.replace('{now}', JSON.stringify(show(view)));
      edits++;
      /** A letter brought against such a look by taking out what stood between: Markdown has no way to write that. */
      if (key < 2 && /[*_~`\]]/.test(now.text) && /[\p{L}\p{N}](?:[*~_]*_|[*~]+[^\p{L}\p{N}\s*~])|(?:_[*~_]*|[^\p{L}\p{N}\s*~][*~]+)[\p{L}\p{N}]|~\*|\*~|^(?: {4}|\t)|^[\s>]*(?:-|\d+\.) {5}|^(?:> ?)+ {4}/mu.test(view.state.doc.toString())) {
        limits++;
        break;
      }
      /** Blocks with no empty line between them, which one more line of words, or an item with none left, brings together. */
      if (/^(?:==+|-|\d+\.) *$/m.test(now.text)) {
        limits++;
        break;
      }
      assert.match(now.text, /^[a-kx\s•#▌☐―]*$/, message);
      const { text: a, at } = before;
      const trim = (shown) => shown.replace(key === 2 ? /([•#☐]x?) +/g : /([•#☐]) +/g, '$1');
      /** Words beside a line across are a line of their own. */
      if (key === 2 && a[at - 1] === '―') assert.equal(now.text, `${a.slice(0, at)}\nx${a.slice(at)}`, message);
      else if (key === 2 && a[at] === '―') assert.equal(now.text, `${a.slice(0, at)}x\n${a.slice(at)}`, message);
      else if (key === 2 || key === 3) assert.equal(trim(now.text), trim(a.slice(0, at) + (key === 2 ? 'x' : ' ') + a.slice(at)), message);
      /** The empty line the caret goes from may be a gap now. */
      else if (key === 4) assert.equal(now.text.replace(/\n+/g, '\n'), a.replace(/\n+/g, '\n'), message);
      else {
        /** With a gap over it a line across stays. */
        const { doc, selection } = view.state;
        const isUnderGap = wasUnderGap || /^\n[ >]*\n[ >]*---/.test(doc.sliceString(selection.main.head));
        /** At the start of a heading Backspace takes the heading. */
        const isHeading = key === 0 && /(?:^|\n)[\s>]*(?:(?:-|\d+\.) )?#+ [*_~`[]*\|/.test(was);
        /** Words made of an item or a quote are a paragraph of their own: the empty lines that takes are `freed`'s, whose rows are the commands'. */
        const lines = (all) => ((shown) => (key === 0 && /[•#▌☐]/.test(a[at - 1] ?? '') ? shown.replace(/(?:\n▌*(?=\n))+/g, '') : shown))(all.replace(/\n+$/, ''));
        assert.equal(lines(trim(now.text)), lines(trim(isHeading ? a : plainly(a, at, key === 0, isApart, isUnderGap))), message);
      }
    }
  }
  assert.ok(edits > seeds.length * 15 && limits < seeds.length / 2, `CONTROL: ${edits} edits, and ${limits} texts at Markdown's own limit`);
});
