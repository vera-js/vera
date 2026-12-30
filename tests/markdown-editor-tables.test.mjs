/**
 * **The commands for a table** (`./tables`), from source: what each makes of a text, held against the editor's own parser over random tables; and, in jsdom, the page's
 * buttons and one undo step. Focus and a real press are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';

const SOURCES = { '@verajs/components-utils': 'components-utils', '@verajs/field-editor': 'field-editor', '@verajs/shared-utils': 'shared-utils' };
registerHooks({
  resolve: (specifier, context, next) => {
    if (Object.hasOwn(SOURCES, specifier)) return next(new URL(`../packages/${SOURCES[specifier]}/src/index.ts`, import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;
const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'Window'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const SRC = new URL('../packages/components/markdown-editor/src/', import.meta.url);
const { editedTable, TABLE_COMMANDS } = await import(new URL('tables/table-edits.ts', SRC).href);
const { tableTools } = await import(new URL('tables/tables.ts', SRC).href);
const { NAMES } = await import(new URL('markdown-editor/names.ts', SRC).href);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { undo } = await import('@codemirror/commands');
const { markdownLanguage } = await import('@codemirror/lang-markdown');

const run = (text, from, to, name) => editedTable({ text, from, to }, name, (upto) => markdownLanguage.parser.parse(text.slice(0, upto)));
const applied = (text, { from, to, insert }) => text.slice(0, from) + insert + text.slice(to);
/** `^` stands for the caret, or for both ends of a selection. */
const does = (name, given) => {
  const [head, middle, tail] = given.split('^');
  const text = head + middle + (tail ?? '');
  const from = head.length;
  const to = tail === undefined ? from : from + middle.length;
  const change = run(text, from, to, name);
  if (change === null) return null;
  const out = applied(text, change);
  const [a, b] = change.select;
  return a === b ? `${out.slice(0, a)}^${out.slice(a)}` : `${out.slice(0, a)}^${out.slice(a, b)}^${out.slice(b)}`;
};
const rows = (name, list) => {
  for (const [before, after] of list) assert.equal(does(name, before), after, `${name}: ${JSON.stringify(before)}`);
};

test('every command has a name of its own, and does nothing out of a table, in code, or with a selection that leaves the table', () => {
  assert.equal(TABLE_COMMANDS.length, 15);
  assert.deepEqual(TABLE_COMMANDS.filter((name) => NAMES.includes(name)), []);
  for (const name of TABLE_COMMANDS)
    rows(name, [
      ['wo^rds\n\n| a |\n| - |', null],
      ['```\n| a^ | b |\n| - | - |\n| c | d |\n| e | f |\n```', null],
      ['    | a^ | b |\n    | - | - |\n    | c | d |', null],
      ['| a^ | b |\n| - |', null],
      ['| a | b |\n| - | - |\n| c^ | d |\n\nwords^', null],
      ['^', null],
    ]);
  assert.notEqual(does('table-delete', '| a^ | b |\n| - | - |'), null, 'CONTROL');
});

test('a row: before, after, away, with the caret in its first cell; the header stays the first', () => {
  rows('row-after', [
    ['| a | b |\n| --- | --- |\n| c | d^ |\n| e | f |', '| a | b |\n| --- | --- |\n| c | d |\n| ^    |     |\n| e | f |'],
    ['| a^ | b |\n| --- | --- |\n| c | d |', '| a | b |\n| --- | --- |\n| ^    |     |\n| c | d |'],
    ['| a | b |\n| --- | -^-- |', '| a | b |\n| --- | --- |\n| ^    |     |'],
    ['a | b\n--- | :--\nc^ | d', 'a | b\n--- | :--\nc | d\n| ^   |    |'],
    ['> | a |\n> | - |\n> | b^ |\n\nend', '> | a |\n> | - |\n> | b |\n> | ^  |\n\nend'],
    ['- x\n- | a |\n  | - |\n  | b^ |\n- y', '- x\n- | a |\n  | - |\n  | b |\n  | ^  |\n- y'],
    ['| a |\n| - |\n| b^ |\n| c^ |\n| d |', '| a |\n| - |\n| b |\n| c |\n| ^  |\n| d |'],
  ]);
  rows('row-before', [
    ['| a |\n| - |\n| b^ |', '| a |\n| - |\n| ^  |\n| b |'],
    ['| a^ |\n| - |\n| b |', null],
    ['| a |\n| -^ |\n| b |', null],
  ]);
  rows('row-delete', [
    ['| a | b |\n| - | - |\n| c | d^ |\n| e | f |', '| a | b |\n| - | - |\n| e | ^f |'],
    ['| a | b |\n| - | - |\n| c | d |\n| e | f^ |', '| a | b |\n| - | - |\n| c | ^d |'],
    ['| a | b |\n| - | - |\n| c | d^ |', '| a | ^b |\n| - | - |'],
    ['| a |\n| - |\n| b^ |\n| c^ |\n| d |', '| a |\n| - |\n| ^d |'],
    ['| a |\n| - |\n^| b |\n^| c |', '| a |\n| - |\n| ^c |'],
    ['| a^ |\n| - |\n| c |', null],
    ['| a |\n| -^ |\n| c |', null],
  ]);
});

test('a row goes up and down among the rows under the header, with the caret where it was in it', () => {
  rows('row-up', [
    ['| a |\n| - |\n| b |\n| `c\\|d^` x |\n', '| a |\n| - |\n| `c\\|d^` x |\n| b |\n'],
    ['| a |\n| - |\n| b |\n| ^c |\n| dd^ |', '| a |\n| - |\n| ^c |\n| dd^ |\n| b |'],
    ['| a |\n| - |\n| b^ |', null],
    ['| a |\n| -^ |\n| b |', null],
  ]);
  rows('row-down', [
    ['| a |\n| - |\n| b^ |\n| ccc |', '| a |\n| - |\n| ccc |\n| b^ |'],
    ['> 1. a|b\n>    -|-\n>    c^|d\n>    long|e', '> 1. a|b\n>    -|-\n>    long|e\n>    c^|d'],
    ['| a^ |\n| - |\n| b |', null],
    ['| a |\n| - |\n| b^ |\n\nwords', null],
  ]);
});

test('a column: before, after, away; a table with no bars at its sides gets one only where it needs it', () => {
  rows('column-after', [
    ['| a | b |\n| --- | :-: |\n| c^ | d |', '| a |     | b |\n| --- | --- | :-: |\n| c | ^    | d |'],
    ['|a|\n|-|\n|b^|', '|a|   |\n|-|---|\n|b| ^  |'],
    ['a | b^\n--- | ---\nc | d', 'a | b | ^    |\n--- | --- | ---\nc | d |     |'],
    ['| a^ | b |\n| - | - |\n| c |\n| d | e | extra |', '| a | ^    | b |\n| - | --- | - |\n| c |     |\n| d |     | e | extra |'],
    ['| a | b |\n| - | -^ |', '| a | b | ^    |\n| - | - | --- |'],
    ['| a | b^ |\n| - | - |\n| c |', '| a | b | ^    |\n| - | - | --- |\n| c |'],
  ]);
  rows('column-before', [
    ['| a^ | b |\n| - | - |', '| ^    | a | b |\n| --- | - | - |'],
    ['a^ | b\n--- | ---', '| ^    | a | b\n--- | --- | ---'],
    ['| ^a | b^ |\n| - | - |', '| ^    | a | b |\n| --- | - | - |'],
  ]);
  rows('column-delete', [
    ['| a | b |\n| - | :- |\n| c^ | d \\| e |', '| b |\n| :- |\n| ^d \\| e |'],
    ['| a | b |\n| - | - |\n| c | d^ |\n| e |', '| a |\n| - |\n| ^c |\n| e |'],
    ['a | b\n--- | ---\nc | d^', 'a |\n--- |\n^c |'],
    ['a | b | - c\n--- | --- | ---\n^d | e^ | f', '| - c |\n--- |\n^f |'],
    ['| a | b | c |\n| - | - | - |\n| d^ | e | f |\n| g | h^ | i |', '| c |\n| - |\n| ^f |\n| i |'],
    ['| a^ |\n| - |', null],
    ['| a | b |\n| - | - |\n| c | d | x^ |', null],
  ]);
});

test('a column goes left and right with its alignment, its words as they are written, and the caret in them', () => {
  rows('column-right', [
    ['| Tea  | n  |\n| :--- | -: |\n| Mi^lk | 12 |', '| n  | Tea  |\n| -: | :--- |\n| 12 | Mi^lk |'],
    ['a^ | b\n--- | :--\nc | d', 'b | a^\n:-- | ---\nd | c'],
    ['| ^a | b^ | c |\n| - | - | - |', '| c | ^a | b^ |\n| - | - | - |'],
    ['| a^ | b |\n| - | - |\n| c |\n', '| b | a^ |\n| - | - |\n|     | c |\n'],
    ['| a | b^ |\n| - | - |', null],
  ]);
  rows('column-left', [
    ['a | # b^\n--- | ---\nc | d', '| # b^ | a\n--- | ---\nd | c'],
    ['a|b^\n-|-\nc|d\\', 'b^|a\n-|-\nd\\ |c'],
    ['a | -^\n--- | ---', '| -^ | a\n--- | ---'],
    ['| a^ | b |\n| - | - |', null],
    ['| a | b |\n| - | - |\n| c | d | x^ |', null],
  ]);
});

test('an alignment is as wide as the line of dashes was, and the same once more takes it away', () => {
  rows('align-center', [
    ['| a^ | b |\n| --- | --- |', '| a^ | b |\n| :-: | --- |'],
    ['| a^ | b |\n| :-: | --- |', '| a^ | b |\n| --- | --- |'],
    ['a | b\n-|-\nc | d^', 'a | b\n-|:-:\nc | d^'],
  ]);
  rows('align-right', [['| ^a | b^ |\n| :--- | ---: |', '| ^a | b^ |\n| ---: | ---: |']]);
  rows('align-left', [['> | a | b |\n> |-----|:---:|\n> | c^ |', '> | a | b |\n> |:----|:---:|\n> | c^ |']]);
});

test('table-tidy lines the columns up by the width that is seen, and table-delete leaves the empty line', () => {
  rows('table-tidy', [
    ['a | b\n-|-:\nlong^er | 1\n日本 |', '| a      |   b |\n| ------ | --: |\n| long^er |   1 |\n| 日本   |     |'],
    ['- |a|b|c|\n  |-|:-:|-|\n  | 1 | 2^ | 3 | 4 |', '- | a   |  b  | c   |\n  | --- | :-: | --- |\n  | 1   |  2^  | 3   | 4 |'],
    ['| a^   |\n| --- |', null],
  ]);
  rows('table-delete', [
    ['one\n\n| a |\n| - |\n| b^ |\n\ntwo', 'one\n\n^\n\ntwo'],
    ['> | a^ |\n> | - |\n> words', '> ^'],
  ]);
});

/** Seeded, so a red one can be run again. */
const random = (seed) => () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff), seed / 2147483648);
const WORDS = ['', '', 'a', 'bb', 'long words', '**b**', '`x \\| y`', '\\|', '# h', '- i', '> q', '12. n', '1', 'e\\\\', '日本', '[l](/x)', '```', '-', ':-:'];
const PLACES = [['', ''], ['> ', '> '], ['- ', '  '], ['> 1. ', '>    ']];
/** A table and the text around it: with bars at its sides or not, padded or not, with rows too short and too long. */
const madeBy = (next) => {
  const pick = (list) => list[Math.floor(next() * list.length)];
  const columns = 1 + Math.floor(next() * 4);
  const [open, close] = [next() < 0.6, columns === 1 || next() < 0.6];
  const pad = pick([' ', ' ', '']);
  const line = (cells) => {
    const lead = open || cells[0] === '' || /^(?:[-#>`:]|\d+\.)/.test(cells[0]) ? `|${pad}` : '';
    return `${lead}${cells.join(`${pad}|${pad}`)}${close || cells.at(-1) === '' ? `${pad}|` : ''}`;
  };
  const cells = (count) => Array.from({ length: count }, () => pick(WORDS));
  const dashes = Array.from({ length: columns }, () => pick(['---', ':--', '--:', ':-:', '-----']));
  const body = Array.from({ length: Math.floor(next() * 5) }, () => line(cells(next() < 0.75 ? columns : 1 + Math.floor(next() * 5))));
  const [first, more] = pick(PLACES);
  const table = [line(cells(columns)), `${open ? `|${pad}` : ''}${dashes.join(`${pad}|${pad}`)}${close ? `${pad}|` : ''}`, ...body].join(`\n${more}`);
  const [before, after] = [`${pick(['', 'words\n\n', '```\n| a |\n| - |\n```\n\n'])}${first}`, pick(['', '\n\nwords', '\n\n| z |\n| - |\n'])];
  return { before, table, after, isClosed: open && close };
};
/** What the parser says of the table at `at`: the alignments, and each row's cells by their words. A cell with nothing in it has no node, so they are counted by their bars. */
const read = (text, at) => {
  const tree = markdownLanguage.parser.parse(text);
  let node = tree.resolve(at, 1);
  while (node !== null && node.name !== 'Table') node = node.parent;
  if (node === null || node.from !== at) return null;
  const line = node.getChild('TableDelimiter');
  const sides = text.slice(line.from, line.to).split('|').map((each) => each.trim().replace(/-+/, '-')).filter((each) => each !== '');
  const matrix = [node.getChild('TableHeader'), ...node.getChildren('TableRow')].map((row) => {
    const cells = [];
    let words = null;
    let isFirst = true;
    for (let child = row.firstChild; child !== null; child = child.nextSibling) {
      if (child.name === 'TableCell') words = text.slice(child.from, child.to);
      if (child.name !== 'TableDelimiter') continue;
      if (!isFirst || words !== null) cells.push(words ?? '');
      isFirst = false;
      words = null;
    }
    if (words !== null) cells.push(words);
    return cells;
  });
  return { to: node.to, sides, matrix };
};
/** A row with a cell left out and one with an empty cell are the same table. */
const same = ({ sides, matrix }) => ({
  sides: [...sides],
  matrix: matrix.map((cells) => {
    const all = Array.from({ length: Math.max(cells.length, sides.length) }, (_, i) => cells[i] ?? '');
    while (all.length > sides.length && all.at(-1) === '') all.pop();
    return all;
  }),
});
/** What the command should make of the table, on cells alone. `row` counts the header as 0 and the first row under the dashes as 1. */
const expected = (name, table, row, column) => {
  const { sides, matrix } = same(table);
  const lines = [sides, ...matrix];
  const each = (change) => lines.forEach(change);
  const swap = (list, a, b) => ([list[a], list[b]] = [list[b], list[a]]);
  const last = sides.length - 1;
  if (/^column|^align/.test(name) && column > last) return null;
  const out = {
    'row-before': () => row > 0 && matrix.splice(row, 0, sides.map(() => '')),
    'row-after': () => matrix.splice(row + 1, 0, sides.map(() => '')),
    'row-delete': () => row > 0 && matrix.splice(row, 1),
    'row-up': () => row > 1 && swap(matrix, row, row - 1),
    'row-down': () => row > 0 && row < matrix.length - 1 && swap(matrix, row, row + 1),
    'column-before': () => each((cells) => cells.splice(column, 0, cells === sides ? '-' : '')) ?? true,
    'column-after': () => each((cells) => cells.splice(column + 1, 0, cells === sides ? '-' : '')) ?? true,
    'column-delete': () => last > 0 && (each((cells) => cells.splice(column, 1)) ?? true),
    'column-left': () => column > 0 && (each((cells) => swap(cells, column, column - 1)) ?? true),
    'column-right': () => column < last && (each((cells) => swap(cells, column, column + 1)) ?? true),
    'align-left': () => (sides[column] = sides[column] === ':-' ? '-' : ':-'),
    'align-center': () => (sides[column] = sides[column] === ':-:' ? '-' : ':-:'),
    'align-right': () => (sides[column] = sides[column] === '-:' ? '-' : '-:'),
    'table-tidy': () => true,
  }[name]();
  return out === false ? null : same({ sides, matrix });
};

test('over random tables the parser reads the table that is meant, nothing else changes, and a step back is the text as it was', () => {
  const done = Object.fromEntries(TABLE_COMMANDS.map((name) => [name, 0]));
  let [back, exact] = [0, 0];
  for (const seed of extendSeeds(Array.from({ length: 1500 }, (_, i) => i + 1))) {
    const next = random(seed);
    const { before, table, after, isClosed } = madeBy(next);
    const text = before + table + after;
    const was = read(text, before.length);
    assert.ok(was !== null && was.to === before.length + table.length, `seed ${seed}: CONTROL: it is a table: ${JSON.stringify(text)}`);
    const lines = table.split('\n');
    const line = Math.floor(next() * lines.length);
    const row = Math.max(0, line - 1);
    /** Past the signs of a quote or a list. */
    const signs = line === 0 ? 0 : before.split('\n').at(-1).length;
    const start = before.length + lines.slice(0, line).join('\n').length + (line > 0 ? 1 : 0) + signs;
    const at = start + Math.floor(next() * (lines[line].length - signs + 1));
    /** The bars before it, but one that opens the line. */
    const left = text.slice(start, at).replace(/\\./g, '');
    const count = (line === 1 ? was.sides : was.matrix[row]).length;
    const column = Math.min(Math.max(0, left.split('|').length - (text[start] === '|' ? 2 : 1)), count - 1);
    if (/\\$/.test(left)) continue;
    for (const name of TABLE_COMMANDS) {
      const say = `seed ${seed}: ${name} at ${row}, ${column}: ${JSON.stringify(text)}`;
      const change = run(text, at, at, name);
      if (name === 'table-delete') {
        assert.equal(applied(text, change), before + after, say);
        done[name]++;
        continue;
      }
      const meant = expected(name, was, name.startsWith('row') && line === 1 ? 0 : row, column);
      if (meant === null || change === null) {
        /** Two rows or columns that are alike change places and the text is the same. */
        assert.ok(change === null && (meant === null || isDeepStrictEqual(meant, same(was))), `${say}: ${JSON.stringify([change, meant])}`);
        continue;
      }
      done[name]++;
      const now = applied(text, change);
      const [gone, come] = [text.slice(change.from, change.to), change.insert];
      assert.ok(gone === '' || come === '' || (gone[0] !== come[0] && gone.at(-1) !== come.at(-1)), `${say}: no more than what differs: ${JSON.stringify([gone, come])}`);
      assert.ok(now.startsWith(before) && now.endsWith(after), `${say}: around it: ${JSON.stringify(now)}`);
      const is = read(now, before.length);
      assert.ok(is !== null && is.to === now.length - after.length, `${say}: one table: ${JSON.stringify(now)}`);
      assert.deepEqual(same(is), meant, `${say}: ${JSON.stringify(now)}`);
      assert.ok(change.select.every((place) => place >= before.length && place <= is.to), `${say}: the caret is in the table`);
      if (name === 'table-tidy') assert.equal(run(now, ...change.select, name), null, `${say}: tidy once is tidy`);
      const undoes = { 'row-after': 'row-delete', 'row-down': 'row-up', 'column-right': 'column-left' }[name];
      if (undoes === undefined) continue;
      const again = applied(now, run(now, ...change.select, undoes));
      back++;
      assert.deepEqual(same(read(again, before.length)), same(was), `${say}: back`);
      /** A row that was filled up keeps its cells, and a bar that was needed stays. */
      if (name !== 'column-right' || (isClosed && was.matrix.every((cells) => cells.length >= was.sides.length))) {
        exact++;
        assert.equal(again, text, `${say}: as it was`);
      }
    }
  }
  assert.ok(Object.values(done).every((count) => count > 200) && back > 1500 && exact > 1200, `CONTROL: ${JSON.stringify(done)}, ${back} back, ${exact} exact`);
});

const frames = async () => {
  for (let i = 0; i < 2; i++) await new Promise((resolve) => win.requestAnimationFrame(resolve));
};

test('in the editor: one undo step, and the page\'s buttons say what is on and what has nothing to do, and are given back', async () => {
  const host = win.document.body.appendChild(win.document.createElement('div'));
  /** As the element serves it, for the entry that finds it there. */
  host._$veraMarkdown$ = { prefix: '', command: 'data-format', around: 'div' };
  host.innerHTML =
    '<button data-format="align-left" aria-pressed="mixed"></button><button data-format="row-up" aria-disabled="true"></button><button data-format="row-down"></button><button data-format="bold" aria-pressed="mixed" aria-disabled="mixed"></button><textarea></textarea>';
  const was = host.innerHTML;
  const field = host.querySelector('textarea');
  field.value = 'words\n\n| a | b |\n| :-- | --- |\n| c | d |\n| e | f |';
  const { value } = field;
  const no = () => false;
  const plugin = tableTools();
  const state = { text: value, from: value.indexOf('f'), to: value.indexOf('f') };
  assert.equal(plugin.commands['row-up'](state), null, 'before the editor is there');
  const live = createLive({ field, label: 'Text', symbols: 'caret', rules: null, onKeyDown: no, onPaste: no, onDrop: no, onMove: no, extensions: await plugin.extensions() });
  host.append(live.view.dom);
  const [left, up, down, bold] = host.querySelectorAll('button');
  const said = async (place) => {
    live.view.dispatch({ selection: { anchor: place } });
    await frames();
    return [left.getAttribute('aria-pressed'), up.getAttribute('aria-disabled')];
  };
  assert.deepEqual(await said(0), ['false', 'true'], 'in no table');
  assert.deepEqual(await said(value.indexOf('c')), ['true', 'true'], 'the first row under the header');
  assert.deepEqual(await said(value.indexOf('f')), ['false', 'false']);
  assert.deepEqual([down.getAttributeNames(), bold.getAttribute('aria-pressed'), bold.getAttribute('aria-disabled')], [['data-format'], 'mixed', 'mixed'], 'only what is there, and only ours');
  assert.ok(live.apply(plugin.commands['row-up'](live.state)));
  assert.equal(field.value, 'words\n\n| a | b |\n| :-- | --- |\n| e | f |\n| c | d |');
  assert.equal(live.state.from, field.value.indexOf('f'));
  await frames();
  assert.equal(up.getAttribute('aria-disabled'), 'true', 'it is the first now');
  undo(live.view);
  assert.equal(field.value, value, 'one undo step');
  live.release();
  live.view.dom.remove();
  field.value = '';
  assert.equal(host.innerHTML.replace(/<textarea[^>]*>/, '<textarea>'), was);
  host.remove();
});
