/**
 * **A table typed in as a table** (`symbols="never"`, `src/cells`), in jsdom, from source: where the caret goes by the keys, and that no key takes a bar. Then seeded keys against a list
 * of cells with a caret in one of them. Up, Down and a press go by the layout, which is the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

let isMissing = true;
registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@vera-components/markdown-editor/cells' && isMissing) throw new Error('not there');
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

const { forceParsing } = await import('@codemirror/language');
const { runScopeHandlers } = await import('@codemirror/view');
const { deleteCharBackward, deleteCharForward, undo } = await import('@codemirror/commands');
const SRC = new URL('../packages/components/markdown-editor/src/', import.meta.url);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { unseen } = await import(new URL('unseen/unseen.ts', SRC).href);


let live;
/** With its table's entry there, which is loaded where the text has one. */
const open = async (text, at) => {
  live?.release();
  const field = document.querySelector('textarea');
  field.value = text;
  const no = () => false;
  live = createLive({ field, label: 'Text', symbols: 'never', rules: unseen, onKeyDown: no, onPaste: no, onDrop: no, onMove: no, extensions: [] });
  document.querySelector('div').replaceChildren(live.view.dom);
  parsed(live.view);
  for (let i = 0; i < (text.includes('- |') ? 200 : 2) && live.view.contentDOM.querySelector('[role=table]') === null; i++) await new Promise((done) => setTimeout(done, 1));
  live.view.dispatch({ selection: { anchor: at } });
  return live.view;
};
const parsed = (view) => assert.equal(forceParsing(view, view.state.doc.length, 60000), true, 'CONTROL: the whole text is parsed');
const press = (view, key, mods = {}) => {
  const isTaken = runScopeHandlers(view, new win.KeyboardEvent('keydown', { key, ...mods }), 'editor');
  if (!isTaken && key === 'Backspace') deleteCharBackward(view);
  if (!isTaken && key === 'Delete') deleteCharForward(view);
  parsed(view);
};
const type = (view, text) => {
  for (const letter of text) {
    view.dispatch(view.state.replaceSelection(letter), { userEvent: 'input.type' });
    parsed(view);
  }
};
const show = ({ state }) => {
  const [{ from, to }, text] = [state.selection.main, state.doc.toString()];
  return from === to ? `${text.slice(0, from)}^${text.slice(from)}` : `${text.slice(0, from)}<${text.slice(from, to)}>${text.slice(to)}`;
};
const warned = [];
console.warn = (...args) => warned.push(String(args[0]));
const T = 'over\n\n| ab | c |\n| - | - |\n| de |  |\n| f | gh |\n\nend';

test('where the entry is not there a table shows its signs at the caret, and development says so once', async () => {
  const view = await open(T, T.indexOf('ab') + 1);
  type(view, 'x');
  assert.deepEqual([view.contentDOM.querySelector('[role=table]'), view.contentDOM.textContent.includes('axb')], [null, true]);
  assert.deepEqual(warned.map((line) => [line.startsWith('[vera]'), line.includes('markdown-editor-no-cells')]), [[true, true]]);
  isMissing = false;
  /** CONTROL: with no table it is not asked for, and with one it comes. */
  assert.equal((await open('no table', 0)).contentDOM.querySelector('[role=table]'), null);
  assert.notEqual((await open(T, 0)).contentDOM.querySelector('[role=table]'), null);
  /** Behind the dashes of a table that was just written, when the entry came. */
  const written = await open('| a | b |', 9);
  written.dispatch({ changes: { from: 9, insert: '\n| - | - |' }, selection: { anchor: 19 } });
  parsed(written);
  for (let i = 0; i < 200 && written.contentDOM.querySelector('[role=table]') === null; i++) await new Promise((done) => setTimeout(done, 1));
  type(written, 'x');
  assert.equal(written.state.doc.toString(), '| a | bx |\n| - | - |');
});

test('its rows, cells and roles, with a look inside its cell, and none drawn by the other entry', async () => {
  const view = await open('| ab | **c** d |\n| :-: | -: |\n| 日本 |  |\n\nend', 2);
  const rows = [...view.contentDOM.querySelectorAll('[role=table] [role=row]')].map((row) => [...row.querySelectorAll('[role=columnheader],[role=cell]')]);
  assert.deepEqual(rows.map((row) => row.map((cell) => cell.textContent)), [['ab', 'c d'], ['日本', '']]);
  assert.deepEqual(rows.map((row) => row.map((cell) => [cell.style.getPropertyValue('--_vera-letters'), cell.style.textAlign].join())), [['4,center', '7,right'], ['4,center', '7,right']]);
  assert.equal(view.contentDOM.querySelector('table'), null);
});

test('the caret goes from cell to cell, and no key takes a bar', async () => {
  for (const [from, keys, want] of [
    ['ab', ['ArrowRight', 'ArrowRight', 'ArrowRight', 't1'], '| ab | 1c |'],
    ['gh', ['ArrowLeft', 't1'], '| f1 | gh |'],
    ['de', ['End', 't1', 'Home', 't2'], '| 2de1 |  |'],
    ['gh', ['Backspace', 'Backspace', 't1'], '| f | 1gh |'],
    ['de', ['End', 'Delete', 'Delete', 't1'], '| de1 |  |'],
    ['de', ['End', 't x'], '| de x |  |'],
    ['de', ['End', 't|'], '| de\\| |  |'],
    ['f |', ['End', 'Backspace', 'Backspace', 't1'], '| 1 | gh |'],
  ]) {
    const view = await open(T, T.indexOf(from));
    for (const key of keys) key[0] === 't' ? type(view, key.slice(1)) : press(view, key);
    const text = view.state.doc.toString();
    assert.equal(text.split('\n').includes(want), true, JSON.stringify([from, keys, text]));
    assert.equal(text.split('\n').length, T.split('\n').length, 'CONTROL: no line more or less');
  }
});

test('Tab in the last cell writes a row and goes in it, one step to undo; anywhere else it goes to the next cell', async () => {
  for (const [text, want] of [
    ['| a | b |\n| - | - |\n| c | d |', '| a | b |\n| - | - |\n| c | d |\n| ¦ |  |'],
    ['a\n\n| a | b |\n| - | - |\n| c | d |\n\nafter', 'a\n\n| a | b |\n| - | - |\n| c | d |\n| ¦ |  |\n\nafter'],
    /** Without bars at the sides, with the header alone, with a cell less in the last row, and one column. */
    ['a | b\n-- | --\nc | d', 'a | b\n-- | --\nc | d\n| ¦ |  |'],
    ['| a | d |\n| - | - |', '| a | d |\n| - | - |\n| ¦ |  |'],
    ['| a | b |\n| - | - |\n| d |', '| a | b |\n| - | - |\n| d |\n| ¦ |  |'],
    ['| a |\n| - |\n| d |', '| a |\n| - |\n| d |\n| ¦ |'],
  ]) {
    const view = await open(text, text.lastIndexOf('d'));
    assert.equal(live.stepCell(false), true, text);
    parsed(view);
    const { head } = view.state.selection.main;
    const all = view.state.doc.toString();
    assert.equal(`${all.slice(0, head)}¦${all.slice(head)}`, want);
    view.dispatch({ changes: { from: head, insert: 'x' }, selection: { anchor: head + 1 }, userEvent: 'input.type' });
    assert.equal(view.state.doc.toString(), want.replace('¦', 'x'), 'and one types in it');
    undo(view);
    undo(view);
    assert.equal(view.state.doc.toString(), text, 'one step for the letter, one for the row');
  }
  const TEXT = '| a | b |\n| - | - |\n| c | d |';
  const view = await open(TEXT, TEXT.indexOf('b'));
  assert.equal(live.stepCell(false), true);
  assert.deepEqual([view.state.doc.toString(), view.state.selection.main.from], [TEXT, TEXT.indexOf('c')], 'CONTROL: the next cell');
  view.dispatch({ selection: { anchor: TEXT.indexOf('a') } });
  assert.equal(live.stepCell(true), false, 'back from the first the key moves on');
  assert.equal(view.state.doc.toString(), TEXT);
});

test('over several cells their words go and the bars stay; with the whole table chosen it goes', async () => {
  const over = async (from, to, act) => {
    const view = await open(T, 0);
    view.dispatch({ selection: { anchor: from, head: to } });
    act(view);
    return view;
  };
  const [ab, gh] = [T.indexOf('ab') + 1, T.indexOf('gh') + 1];
  assert.equal(show(await over(ab, gh, (view) => type(view, 'Z'))), 'over\n\n| aZ^ |  |\n| - | - |\n|  |  |\n|  | h |\n\nend');
  const view = await over(ab, gh, (its) => press(its, 'Delete'));
  assert.equal(show(view), 'over\n\n| a^ |  |\n| - | - |\n|  |  |\n|  | h |\n\nend');
  undo(view);
  assert.equal(view.state.doc.toString(), T);
  const table = T.slice(6, T.indexOf('\n\nend'));
  assert.equal((await over(6, 6 + table.length, (its) => press(its, 'Delete'))).state.doc.toString().includes('|'), false);
  /** From the words over it into it: those go, and what lies between stays. */
  assert.equal((await over(2, ab, (its) => press(its, 'Delete'))).state.doc.toString(), T.replace('over', 'ov').replace('ab', 'b'));
  assert.equal((await over(gh, T.length - 1, (its) => press(its, 'Delete'))).state.doc.toString(), T.replace('gh', 'g').replace('end', 'd'));
});

test('a place beside the words is the words, also where another rule puts the caret; pasted lines are one', async () => {
  for (const [at, want] of [[T.indexOf('| ab'), 'ab'], [T.indexOf(' |\n| -') + 2, 'c'], [T.indexOf('| - |'), 'c']]) {
    const { head } = (await open(T, at)).state.selection.main;
    const start = T.indexOf(want);
    assert.ok(head >= start && head <= start + want.length, `${at} is ${head}`);
  }
  const view = await open(T, T.indexOf('gh') + 1);
  view.dispatch(view.state.replaceSelection('1\n\n2'), { userEvent: 'input.paste' });
  assert.equal(view.state.doc.toString(), T.replace('gh', 'g1 2h'));
});

const seeds = extendSeeds(Array.from({ length: 60 }, (_, i) => i + 1));
test('seeded keys: the cells are those of a list with a caret in one of them', async () => {
  let keys = 0;
  for (const seed of seeds) {
    let state = seed;
    const next = (below) => {
      state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
      return Math.floor((state / 0x80000000) * below);
    };
    const [rows, columns] = [2 + next(3), 1 + next(3)];
    const words = Array.from({ length: rows * columns }, () => ['', 'a', 'bc', 'def gh', '日本'][next(5)]);
    /** With one column an empty cell and its bars are no row to Markdown everywhere. */
    if (columns === 1) words.forEach((word, i) => (words[i] = word === '' ? 'z' : word));
    const line = (i) => `|${words.slice(i * columns, (i + 1) * columns).map((word) => (next(2) === 0 ? ` ${word} ` : ` ${word}  `)).join('|')}|`;
    const table = [line(0), `|${' - |'.repeat(columns)}`, ...Array.from({ length: rows - 1 }, (_, i) => line(i + 1))].join('\n');
    const view = await open(`over\n\n${table}\n\nend`, 0);
    let [cell, at] = [next(words.length), 0];
    const placeOf = () => {
      const boxes = [...view.contentDOM.querySelectorAll('[role=columnheader],[role=cell]')];
      return view.posAtDOM(boxes[cell]) + /^\|?\s?/.exec(view.state.sliceDoc(view.posAtDOM(boxes[cell]), view.posAtDOM(boxes[cell]) + 2))[0].length;
    };
    view.dispatch({ selection: { anchor: placeOf() } });
    for (let step = 0; step < 25; step++) {
      const was = `${JSON.stringify(words)} at ${cell}:${at}`;
      const key = ['x', 'x', 'Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End'][next(8)];
      const word = words[cell];
      if (key === 'x') [words[cell], at] = [`${word.slice(0, at)}x${word.slice(at)}`, at + 1];
      else if (key === 'Backspace' && at > 0) [words[cell], at] = [word.slice(0, at - 1) + word.slice(at), at - 1];
      else if (key === 'Delete') words[cell] = word.slice(0, at) + word.slice(at + 1);
      else if (key === 'Home') at = 0;
      else if (key === 'End') at = word.length;
      else if (key === 'ArrowLeft') {
        if (at > 0) at--;
        else if (cell > 0) [cell, at] = [cell - 1, words[cell - 1].length];
        else break;
      } else if (key === 'ArrowRight') {
        if (at < word.length) at++;
        else if (cell < words.length - 1) [cell, at] = [cell + 1, 0];
        else break;
      }
      /** A space at a word's edge is a cell's own margin: what stands there is the browser suite's. */
      if (/^\s|\s$/.test(words[cell])) break;
      if (columns === 1 && words[cell] === '') break;
      if (key === 'x') type(view, 'x');
      else press(view, key);
      keys++;
      const seen = view.state.doc.toString().split('\n').slice(2, -2).filter((_, i) => i !== 1).flatMap((row) => row.slice(1, -1).split('|').map((each) => each.trim()));
      const message = `seed ${seed}, step ${step}: ${key} in ${was} made ${JSON.stringify(show(view))}`;
      assert.deepEqual(seen, words, message);
      assert.equal(view.state.selection.main.head, placeOf() + at, message);
    }
  }
  assert.ok(keys > seeds.length * 8, `CONTROL: ${keys} keys`);
});
