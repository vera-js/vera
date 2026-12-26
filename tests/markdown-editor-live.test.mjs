/**
 * **The live module over a textarea, in jsdom, from source**: what is out of sight and where, what the textarea is told and how, undo after a
 * change from outside, and the limits. Layout, the clipboard, composition and real keys are the browser suite's, not written yet.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const UTILS = new URL('../packages/components-utils/src/index.ts', import.meta.url).href;
/** The sources name each other as the build writes them, and the helpers by the name the build inlines. */
registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@vera-components/markdown-editor/cells') return next(new URL('../packages/components/markdown-editor/src/cells/cells.ts', import.meta.url).href, context);
    if (specifier === '@verajs/components-utils') return next(UTILS, context);
    if (specifier === '@verajs/field-editor') return next(new URL('../packages/field-editor/src/index.ts', import.meta.url).href, context);
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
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

const { EditorState, EditorSelection } = await import('@codemirror/state');
const { undo } = await import('@codemirror/commands');
const { runScopeHandlers } = await import('@codemirror/view');
const { ensureSyntaxTree, forceParsing } = await import('@codemirror/language');
const { markdown, markdownLanguage } = await import('@codemirror/lang-markdown');
const SRC = new URL('../packages/components/markdown-editor/src/', import.meta.url);
const { hiddenSigns, marksOf } = await import(new URL('live/styling.ts', SRC).href);
const { unseen } = await import(new URL('unseen/unseen.ts', SRC).href);
const { contentOf, tablesOf } = await import(new URL('live/tables.ts', SRC).href);
const { EditorView } = await import('@codemirror/view');
const { autoCloseTags } = await import('@codemirror/lang-html');
const { createLive } = await import(new URL('live/live.ts', SRC).href);

/** The text's state with the whole of it parsed: the state that was parsed keeps the tree it was made with, which on a busy machine is unfinished, and the next one has it all. */
const parsed = (text) => {
  const state = EditorState.create({ doc: text, extensions: [markdown({ base: markdownLanguage })] });
  assert.notEqual(ensureSyntaxTree(state, text.length, 60000), null, 'CONTROL: the whole text is parsed');
  return state.update({}).state;
};
/** What a reader sees of a text, with the caret at `at` or nowhere. */
const seen = (text, at) => {
  const state = parsed(text);
  const { signs } = marksOf(state, 0, text.length);
  const hidden = hiddenSigns(signs, at === undefined ? [] : EditorSelection.single(at).ranges);
  let out = text;
  for (const { from, to } of [...hidden].reverse()) out = out.slice(0, from) + out.slice(to);
  return out;
};

test('the signs are out of sight, and in sight where the caret is in what they belong to', () => {
  for (const [text, clean] of [
    ['a **b** *c* ~~d~~ `e`', 'a b c d e'],
    ['## Title', 'Title'],
    ['## Title ##', 'Title'],
    ['see [this](https://a.b "t") now', 'see this now'],
    ['5\\*5', '5*5'],
    ['- [ ] a', '-  a'],
    ['[a][b] and [c]', '[a][b] and [c]'],
    ['![a](p.png)', '![a](p.png)'],
    ['- a\n> b', '- a\n> b'],
    ['Title\n===', 'Title\n==='],
    ['```js\nx **y**\n```', '```js\nx **y**\n```'],
  ])
    assert.equal(seen(text), clean, text);
  assert.equal(seen('a **b** *c*', 4), 'a **b** c', 'the caret is in the bold');
  assert.equal(seen('a **b** *c*', 0), 'a b c', 'CONTROL: it is in none');
});

test('no sign that goes out of sight holds a line break (CONTROL: on one line the same link\'s tail goes)', () => {
  for (const text of ['[a](u\n"title")', '[a](u "ti\ntle")', '**a\nb**', '[a\nb](u)', '> **a\n> b**']) {
    const state = parsed(text);
    for (const { from, to } of marksOf(state, 0, text.length).signs) assert.equal(text.slice(from, to).includes('\n'), false, JSON.stringify([text, text.slice(from, to)]));
  }
  assert.equal(seen('[a](u "title")'), 'a', 'CONTROL');
});

const tables = (text) => {
  const state = parsed(text);
  return tablesOf(state).map((table) => ({ ...table, ...contentOf(state, table) }));
};
/** Each row's cells, as they are seen. */
const cells = (text) => tables(text).map(({ rows }) => rows.map((row) => row.map(({ pieces }) => pieces.map((piece) => piece.text).join('')).join('/')).join(' '));

test('a table is read by its bars: empty cells, no bar at the ends, a bar with a backslash, signs out of sight', () => {
  assert.deepEqual(cells('| a | b |\n| - | - |\n| | 2 |\n| 3 | |'), ['a/b /2 3/']);
  assert.deepEqual(cells('a | b\n-- | --\n1 | 2'), ['a/b 1/2']);
  assert.deepEqual(cells('| a\\|b | **c** |\n| - | - |'), ['a|b/c']);
  const [{ rows, aligned, from, to }] = tables('x\n\n| a | b | c | d |\n| :-- | :-: | --: | --- |\n| **e** *f* | | | |\n\ny');
  assert.deepEqual([aligned, from, to], [['left', 'center', 'right', ''], 3, 66]);
  assert.deepEqual(rows[1][0].pieces, [{ text: 'e', parts: ['bold'] }, { text: ' ', parts: [] }, { text: 'f', parts: ['italic'] }]);
});

test('a table in a quote or a list stays text (CONTROL: at the top level it is one)', () => {
  for (const [text, count] of [['> | a |\n> | - |', 0], ['- | a |\n  | - |', 0], ['| a |\n| - |', 1]]) assert.equal(tables(text).length, count, text);
});

let field;
let live;
let moves;
const open = (text = '', attributes = {}, prepare = () => {}, extensions = []) => {
  live?.release();
  document.body.innerHTML = '<form><textarea></textarea><div></div></form>';
  field = document.querySelector('textarea');
  field.defaultValue = text;
  for (const [name, value] of Object.entries(attributes)) field.setAttribute(name, value);
  prepare(field);
  moves = 0;
  const no = () => false;
  live = createLive({ field, label: 'Text', symbols: 'caret', rules: null, onKeyDown: no, onPaste: no, onDrop: no, onMove: () => moves++, extensions });
  document.querySelector('div').append(live.view.dom);
  whole();
  return live;
};
const doc = () => live.view.state.doc.toString();
/** The rest of a parse that CodeMirror leaves for later on a busy machine: an edit gives it 20 ms. */
const whole = (view = live.view) => assert.equal(forceParsing(view, view.state.doc.length, 60000), true, 'CONTROL: the whole text is parsed');

test('a table is drawn while the caret is not in it, its place is the cell\'s after an edit above, and the text is never changed', () => {
  const text = 'x\n\n| a | b |\n| - | - |\n| 1 | **2** |\n\ny';
  open(text);
  const drawn = () => live.view.dom.querySelector('table');
  assert.deepEqual([...drawn().querySelectorAll('th,td')].map((cell) => cell.textContent), ['a', 'b', '1', '2']);
  assert.equal(drawn().querySelector('td [data-vera-part="bold"]').textContent, '2');
  live.view.dispatch({ changes: { from: 0, insert: 'more ' } });
  whole();
  drawn().querySelectorAll('td')[1].dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
  /** Without the focus this DOM has no word of, the caret draws nothing back: the browser suite has that. */
  assert.equal(live.state.from, doc().indexOf('**2**'));
  assert.equal(field.value, `more ${text}`);
  live.showSymbols('always', null);
  assert.equal(drawn(), null, 'symbols: all is text');
});

test('Enter in a cell goes to the cell below, and from the last row to a line under the table; the row is never cut', () => {
  const press = (more = {}) => runScopeHandlers(live.view, new win.KeyboardEvent('keydown', { key: 'Enter', ...more }), 'editor');
  /** `¦` is the caret. */
  const at = (marked) => {
    open(marked.replace('¦', ''));
    live.view.dispatch({ selection: { anchor: marked.indexOf('¦') } });
  };
  const shown = () => `${doc().slice(0, live.state.from)}¦${doc().slice(live.state.from)}`;
  const table = (a, b, c, d, line = ' - | -- ') => `| ${a} | ${b} |\n|${line}|\n| ${c} | ${d} |`;
  const plain = table('a', 'bc', '1', '**2**');
  for (const symbols of ['caret', 'always', 'never'])
    for (const [text, soft, hard = soft] of [
      [table('a¦', 'bc', '1', '**2**'), table('a', 'bc', '1¦', '**2**')],
      [table('a', '¦bc', '1', '**2**'), table('a', 'bc', '1', '**2**¦')],
      [table('a', 'b¦c', '1', ''), table('a', 'bc', '1', '¦')],
      [table('a', 'bc', '1', '2', ' -¦ | -- '), table('a', 'bc', '1', '2¦')],
      [table('a', 'bc', '1', '2').replace('| a', '|¦ a'), table('a', 'bc', '1¦', '2')],
      [table('a', 'bc', '1', '2').replace('| 1', '¦| 1'), `${table('a', 'bc', '1', '2')}\n\n¦`],
      [table('a', 'bc', '1', '**2¦**'), `${plain}\n\n¦`],
      /** At the end of a row's line the text that is in sight has its line break: the next row is written there. */
      [`${plain}¦`, symbols === 'never' ? `${plain}\n\n¦` : `${plain}\n¦`],
      [`${plain} ¦`, symbols === 'never' ? `${plain} \n\n¦` : `${plain} \n¦`],
      ['a | b\n-- | --\n1 | 2¦', symbols === 'never' ? 'a | b\n-- | --\n1 | 2\n\n¦' : 'a | b\n-- | --\n1 | 2\n¦'],
      [table('a', 'bc¦', '1', '2').replace(' |\n| -', '\n| -'), symbols === 'never' ? table('a', 'bc', '1', '2¦').replace(' |\n| -', '\n| -') : table('a', 'bc\n¦', '1', '2').replace(' |\n| -', '\n| -')],
      ['| a | b |\n| - | - |¦', '| a | b |\n| - | - |\n¦', symbols === 'never' ? '| a | b |\n| - | - |\n\n¦' : undefined],
      [`${table('a', 'bc', '¦1', '2')}\n\nafter`, `${table('a', 'bc', '1', '2')}\n\n¦\n\nafter`],
      [`${table('a', 'bc', '¦1', '2')}\n# b`, `${table('a', 'bc', '1', '2')}\n\n¦\n# b`],
      [`${table('a', 'bc', '¦1', '2')}\n\n\nafter`, `${table('a', 'bc', '1', '2')}\n\n¦\nafter`],
      [`${plain}\n\naf¦ter`, `${plain}\n\naf\n¦ter`, symbols === 'never' ? `${plain}\n\naf\n\n¦ter` : undefined],
      [`¦${plain}`, `\n¦${plain}`, symbols === 'never' ? `\n\n¦${plain}` : undefined],
    ])
      for (const more of [{}, { shiftKey: true }]) {
        at(text);
        live.showSymbols(symbols, symbols === 'never' ? unseen : null);
        whole();
        assert.equal(press(more), true, 'CONTROL: the key is taken');
        assert.equal(shown(), more.shiftKey ? soft : hard, `${symbols}, ${JSON.stringify(text)}`);
        if (doc() !== text.replace('¦', '')) undo(live.view);
        assert.equal(doc(), text.replace('¦', ''), 'one step back');
      }
  /** A whole table by hand. In `never` it is words, as typed: a table is a command's there. */
  const written = (symbols, more) => {
    open('');
    live.showSymbols(symbols, symbols === 'never' ? unseen : null);
    for (const letter of '| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |') {
      const { head } = live.view.state.selection.main;
      if (letter === '\n') press(more);
      else live.view.dispatch({ changes: { from: head, insert: letter }, selection: { anchor: head + 1 }, userEvent: 'input.type' });
      whole();
    }
    return doc();
  };
  for (const more of [{}, { shiftKey: true }])
    assert.deepEqual(['caret', 'always', 'never'].map((symbols) => written(symbols, more)), ['| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |', '| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |', more.shiftKey ? '| a | b |\n| - | \\- |\n| 1 | 2 |\n| 3 | 4 |' : '| a | b |\n\n| - | - |\n\n| 1 | 2 |\n\n| 3 | 4 |']);
  const [from, to] = [plain.indexOf('a'), plain.indexOf('1')];
  open(plain);
  live.view.dispatch({ selection: { anchor: from, head: to } });
  press();
  assert.equal(doc(), plain, 'cells that are chosen stay');
});

test('the README\'s focus mode, as it is written there: the line of the caret alone has its class', async () => {
  const code = /```js\n {2}(const extensions = async[^]*?\n {2}\};)\n/.exec(readFileSync(new URL('../packages/components/markdown-editor/README.md', import.meta.url), 'utf8'))[1];
  const extensions = await new Function('load', `${code.replace('import(', 'load(')} return extensions;`)((name) => import(name))();
  open('one\n\ntwo', {}, undefined, extensions);
  const lines = () => [...live.view.dom.querySelectorAll('.cm-line')].map((each) => each.classList.contains('now'));
  assert.deepEqual(lines(), [true, false, false]);
  live.view.dispatch({ selection: { anchor: 6 } });
  assert.deepEqual(lines(), [false, false, true]);
});

test('a line goes the way of its own first letter; one with none goes the text\'s way, and a dir on the textarea decides for all (CONTROL: auto)', () => {
  const ways = () => [...live.view.dom.querySelectorAll('.cm-line')].map((line) => line.getAttribute('dir'));
  open('# Title\n\n\u0645\u0631\u062d\u0628\u0627\n---');
  assert.deepEqual([ways(), live.view.contentDOM.getAttribute('dir')], [['auto', null, 'auto', null], 'auto'], 'CONTROL');
  live.view.dispatch({ changes: { from: 8, insert: 'x' } });
  assert.deepEqual(ways(), ['auto', 'auto', 'auto', null]);
  field.dir = 'rtl';
  live.follow();
  assert.deepEqual([ways(), live.view.contentDOM.getAttribute('dir')], [[null, null, null, null], 'rtl']);
});

test("a task's box is a checkbox over its [ ], named by its words; a press ticks it in the text, once told and once undone", () => {
  const text = 'x\n\n- [ ] milk *and* tea\n- [X] bread\n\n```\n- [ ] code\n```';
  const heard = [];
  open(text, {}, (each) => each.form.addEventListener('input', ({ target }) => heard.push([target === each, each.value])));
  const boxes = () => [...live.view.dom.querySelectorAll('input')];
  assert.deepEqual(boxes().map((box) => [box.type, box.checked, box.getAttribute('aria-label'), box.tabIndex, box.disabled]), [['checkbox', false, 'milk *and* tea', -1, false], ['checkbox', true, 'bread', -1, false]]);
  assert.equal(field.form.elements.length, 1, 'the form has the textarea alone');
  live.view.dispatch({ changes: { from: 0, insert: 'more ' } });
  whole();
  heard.length = 0;
  const first = boxes()[0];
  first.click();
  assert.deepEqual([heard, first.isConnected, first.checked], [[[true, `more ${text.replace('[ ]', '[x]')}`]], true, true], 'told once, by the textarea, at the box where it is now');
  undo(live.view);
  assert.deepEqual([field.value, boxes()[0].checked], [`more ${text}`, false]);
  boxes()[1].click();
  assert.equal(field.value, `more ${text.replace('[X]', '[ ]')}`);
  live.showSymbols('always', null);
  assert.equal(boxes().length, 0, 'symbols: all is text');
});

test("a box in a read-only text is disabled, also where it comes to be so; a plugin's refusal leaves the box as the text is (CONTROL: with neither it ticks)", () => {
  open('- [ ] a', { readonly: '' });
  const box = () => live.view.dom.querySelector('input');
  assert.equal(box().disabled, true);
  field.readOnly = false;
  live.follow();
  assert.equal(box().disabled, false);
  box().click();
  assert.equal(field.value, '- [x] a', 'CONTROL');
  open('- [ ] a', {}, undefined, [EditorState.changeFilter.of(() => false)]);
  box().click();
  assert.deepEqual([field.value, box().checked], ['- [ ] a', false]);
});

test('a change is on the textarea before the page hears of it, once, and opening tells it nothing', () => {
  const heard = [];
  open('one', {}, (each) => each.addEventListener('input', () => heard.push(each.value)));
  assert.deepEqual([heard, doc()], [[], 'one'], 'CONTROL');
  assert.equal(live.apply({ from: 3, to: 3, insert: ' two', select: [7, 7] }), true);
  assert.deepEqual([heard, field.value, live.state], [['one two'], 'one two', { text: 'one two', from: 7, to: 7 }]);
  assert.ok(moves > 0);
});

test("the write goes past a setter of the field's own, as React's is (CONTROL: a plain write is seen by it)", () => {
  const through = [];
  open('one', {}, (each) => {
    const { get, set } = Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype, 'value');
    Object.defineProperty(each, 'value', { configurable: true, get, set(value) { through.push(value); set.call(this, value); } });
  });
  live.apply({ from: 0, to: 0, insert: 'x', select: [1, 1] });
  assert.deepEqual([through, field.value], [[], 'xone']);
  field.value = 'plain';
  assert.deepEqual(through, ['plain'], 'CONTROL');
});

test('a text from outside is one undo step, an arrival is none, and neither is told as input', () => {
  let heard = 0;
  open('one', {}, (each) => each.addEventListener('input', () => heard++));
  live.set('one two');
  assert.deepEqual([doc(), field.value, heard], ['one two', 'one two', 0]);
  undo(live.view);
  assert.deepEqual([doc(), field.value], ['one', 'one']);
  live.set('another', true);
  undo(live.view);
  assert.equal(doc(), 'another', 'CONTROL: nothing to take back');
});

test("a value the page wrote on the textarea is taken in by adopt(), and one it did not is left", () => {
  open('one');
  live.adopt();
  assert.equal(doc(), 'one', 'CONTROL');
  field.value = 'by the page';
  live.adopt();
  assert.equal(doc(), 'by the page');
});

test('maxlength, readonly and disabled refuse; follow() reads them again', () => {
  open('12345', { maxlength: '6' });
  assert.equal(live.apply({ from: 5, to: 5, insert: '67', select: [7, 7] }), false);
  assert.equal(doc(), '12345');
  assert.equal(live.apply({ from: 5, to: 5, insert: '6', select: [6, 6] }), true, 'CONTROL');
  for (const name of ['readonly', 'disabled']) {
    open('a');
    field.toggleAttribute(name, true);
    live.follow();
    assert.equal(live.apply({ from: 0, to: 0, insert: 'x', select: [1, 1] }), false, name);
    field.toggleAttribute(name, false);
    live.follow();
    assert.equal(live.apply({ from: 0, to: 0, insert: 'x', select: [1, 1] }), true, `CONTROL: ${name} off`);
  }
});

test('bold by the editor\'s own tree, and back in one undo', () => {
  open('a word b');
  live.view.dispatch({ selection: EditorSelection.single(2, 6) });
  live.apply(live.format('bold'));
  assert.deepEqual([doc(), live.state.from, live.state.to], ['a **word** b', 4, 8]);
  undo(live.view);
  assert.equal(doc(), 'a word b');
});

test('a block moved is one undo step, and places are brought inside the text', () => {
  open('- a\n- b');
  live.select(99, NaN);
  assert.deepEqual([live.state.from, live.state.to], [7, 7]);
  assert.equal(live.format('move-down'), null, 'CONTROL: it is the last');
  assert.equal(live.apply(live.format('move-up')), true);
  assert.deepEqual([field.value, live.state.from], ['- b\n- a', 3]);
  live.reveal(-1);
  assert.equal(live.state.from, 3);
  undo(live.view);
  assert.equal(field.value, '- a\n- b');
});

test('release gives the textarea the selection, and the view is gone', () => {
  open('a word b');
  live.view.dispatch({ selection: EditorSelection.single(2, 6) });
  const { view } = live;
  live.release();
  live = undefined;
  assert.deepEqual([field.selectionStart, field.selectionEnd, view.dom.isConnected], [2, 6, false]);
});

test('a tag is not closed for the writer, and a page that wants it, or another reading of >, gives a plugin (CONTROL)', () => {
  /** As the editor does with a letter: each handler is asked, in order, and with none the letter goes in. */
  const letter = (view, text) => {
    const { from, to } = view.state.selection.main;
    const insert = () => view.state.update({ changes: { from, to, insert: text }, selection: { anchor: from + text.length }, userEvent: 'input.type' });
    if (!view.state.facet(EditorView.inputHandler).some((handler) => handler(view, from, to, text, insert))) view.dispatch(insert());
    whole(view);
  };
  const typed = (text, extensions) => {
    open('', {}, undefined, extensions);
    for (const each of text) letter(live.view, each);
    return field.value;
  };
  assert.equal(typed('<div>'), '<div>');
  assert.equal(typed('<div>a</'), '<div>a</');
  assert.equal(typed('<div>', autoCloseTags), '<div></div>', 'CONTROL');
  const arrow = EditorView.inputHandler.of((view, from, to, text) => {
    if (text !== '>' || view.state.sliceDoc(from - 1, from) !== '-') return false;
    view.dispatch({ changes: { from: from - 1, to, insert: '→' }, selection: { anchor: from } });
    return true;
  });
  assert.equal(typed('a ->', arrow), 'a →');
});
