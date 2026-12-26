/**
 * **A table drawn as a table while the caret is not in it**, and its own text while it is. The text is never changed: a drawn one is a
 * decoration over its lines, made from the parser's tree, and a press in a cell puts the caret there, which shows the text.
 *
 * Only a table at the top level: one in a quote or a list has signs of its own at the start of each line.
 */
import { syntaxTree } from '@codemirror/language';
import { EditorSelection, Facet, Prec, StateEffect, StateField } from '@codemirror/state';
import type { EditorState, Extension, Range } from '@codemirror/state';
import { Decoration, EditorView, keymap, WidgetType } from '@codemirror/view';
import type { Command, DecorationSet } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import { marksOf, partOf, symbolsShown } from './styling.js';

/** Places count from the start of the table, so an edit above it changes nothing here. */
type Piece = {
  text: string;
  parts: readonly string[];
};
type Cell = {
  at: number;
  to: number;
  pieces: Piece[];
};
type Content = {
  aligned: string[];
  rows: Cell[][];
};
type Table = {
  from: number;
  to: number;
  /** Its own text: two tables with the same one are drawn alike. */
  text: string;
  /** Read when it is first drawn: never at a letter typed in it, while its text is in sight. */
  content: Content | null;
};

/** The words of a cell as they are seen: its signs left out, each run with the looks around it. */
const piecesOf = (state: EditorState, from: number, to: number, looks: Range<Decoration>[], signs: { from: number; to: number }[]): Piece[] => {
  const edges = new Set([from, to]);
  for (const each of [...looks, ...signs]) for (const at of [each.from, each.to]) if (at > from && at < to) edges.add(at);
  const places = [...edges].sort((a, b) => a - b);
  const pieces: Piece[] = [];
  for (let i = 0; i + 1 < places.length; i++) {
    const [start, end] = [places[i], places[i + 1]];
    if (signs.some((sign) => sign.from <= start && sign.to >= end)) continue;
    pieces.push({ text: state.sliceDoc(start, end), parts: looks.filter((look) => look.from <= start && look.to >= end).map(({ value }) => partOf(value)) });
  }
  return pieces;
};

/** One line's cells, by its bars: an empty cell has no node of its own in the tree. */
const cellsOf = (state: EditorState, row: SyntaxNode, start: number): Cell[] => {
  const bars = row.getChildren('TableDelimiter');
  const ends = [row.from, ...bars.map(({ to }) => to)].map((from, i) => [from, bars[i]?.from ?? row.to]);
  /** What stands before a bar that opens the line, and after one that ends it, is no cell. */
  if (bars[0]?.from === row.from) ends.shift();
  if (ends.length > 1 && state.sliceDoc(...(ends[ends.length - 1] as [number, number])).trim() === '') ends.pop();
  const { looks, signs } = marksOf(state, row.from, row.to);
  return ends.map(([from, to]) => {
    const text = state.sliceDoc(from, to);
    const words = text.trim();
    const at = words === '' ? Math.min(from + 1, to) : from + text.indexOf(words);
    return { at: at - start, to: at + words.length - start, pieces: piecesOf(state, at, at + words.length, looks, signs) };
  });
};

/** The tables at the top level, as far as the text is parsed. One whose text stood in `before` is that one at its place now: its cells are not read again. */
export const tablesOf = (state: EditorState, before: readonly Table[] = []): Table[] => {
  const known = new Map(before.map((table) => [table.text, table]));
  const tables: Table[] = [];
  const { topNode } = syntaxTree(state);
  for (let node = topNode.firstChild; node !== null; node = node.nextSibling) {
    if (node.name !== 'Table') continue;
    const { from } = state.doc.lineAt(node.from);
    const { to } = state.doc.lineAt(node.to);
    const text = state.sliceDoc(from, to);
    const same = known.get(text);
    if (same !== undefined) {
      tables.push({ ...same, from, to });
      continue;
    }
    tables.push({ from, to, text, content: null });
  }
  return tables;
};

/** What stands in the cells of one of the state's tables. */
export const contentOf = (state: EditorState, table: Table): Content => {
  if (table.content !== null) return table.content;
  const node = syntaxTree(state).topNode.childAfter(table.from);
  const line = node?.getChild('TableDelimiter');
  const header = node?.getChild('TableHeader');
  if (!node || !line || !header) return { aligned: [], rows: [] };
  const aligned = state
    .sliceDoc(line.from, line.to)
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((each) => each.trim())
    .map((each) => (each.endsWith(':') ? (each.startsWith(':') ? 'center' : 'right') : each.startsWith(':') ? 'left' : ''));
  return (table.content = { aligned, rows: [header, ...node.getChildren('TableRow')].map((row) => /*@__NOINLINE__*/ cellsOf(state, row, table.from)) });
};

class Drawn extends WidgetType {
  readonly text: string;
  readonly content: Content;
  constructor(text: string, content: Content) {
    super();
    this.text = text;
    this.content = content;
  }
  override eq({ text }: Drawn): boolean {
    return text === this.text;
  }
  override get estimatedHeight(): number {
    return this.content.rows.length * 24;
  }
  override toDOM(view: EditorView): HTMLElement {
    const doc = view.dom.ownerDocument;
    const { aligned, rows } = this.content;
    /** The margins of a table are not measured: a box around it is. */
    const box = doc.createElement('div');
    const table = box.appendChild(doc.createElement('table'));
    table.setAttribute('data-vera-part', 'table');
    table.className = 'vera-markdown-table';
    const places = new Map<Node, number>();
    rows.forEach((cells, i) => {
      const line = table.appendChild(doc.createElement('tr'));
      /** As many as the header has: more are left out by Markdown too, and fewer are empty. */
      aligned.forEach((align, column) => {
        const cell = line.appendChild(doc.createElement(i === 0 ? 'th' : 'td'));
        if (i === 0) cell.setAttribute('scope', 'col');
        if (align !== '') cell.style.textAlign = align;
        places.set(cell, (cells[column] ?? cells[cells.length - 1])?.at ?? 0);
        for (const { text, parts } of cells[column]?.pieces ?? []) {
          let into: Node = cell;
          for (const part of parts) {
            const span = doc.createElement('span');
            span.className = `vera-markdown-${part}`;
            span.setAttribute('data-vera-part', part);
            into = into.appendChild(span);
          }
          into.appendChild(doc.createTextNode(text));
        }
      });
    });
    /** Where it stands is asked at the press: an edit above it has moved it since it was drawn. */
    box.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      const cell = (event.target as Element).closest('th,td');
      event.preventDefault();
      view.dispatch({ selection: { anchor: Math.min(view.posAtDOM(box) + ((cell && places.get(cell)) ?? 0), view.state.doc.length) } });
      view.focus();
    });
    return box;
  }
  override ignoreEvent(): boolean {
    return true;
  }
}

/** Without focus there is no caret, and every table is drawn. */
const focused = StateEffect.define<boolean>();

/** Where tables are typed in as tables none is drawn here, and what is given writes a row under the last one. */
export const typedIn = Facet.define<Command, Command | undefined>({ combine: ([addRow]) => addRow });

type Drawing = {
  tables: Table[];
  focus: boolean;
  set: DecorationSet;
};
const draw = (state: EditorState, tables: Table[], focus: boolean): DecorationSet =>
  state.facet(symbolsShown) === 'always' || state.facet(typedIn) !== undefined
    ? Decoration.none
    : Decoration.set(
        tables
          .filter(({ from, to }) => !focus || !state.selection.ranges.some((range) => range.from <= to && range.to >= from))
          .map((table) => Decoration.replace({ widget: new Drawn(table.text, contentOf(state, table)), block: true }).range(table.from, table.to)),
      );

/** A state field: a decoration over whole lines may not come from a view plugin. */
const drawing = StateField.define<Drawing>({
  create: (state) => {
    const tables = tablesOf(state);
    return { tables, focus: false, set: draw(state, tables, false) };
  },
  update: (was, transaction) => {
    const { state, startState, docChanged, effects } = transaction;
    let { focus } = was;
    for (const effect of effects) if (effect.is(focused)) focus = effect.value;
    const read = docChanged || syntaxTree(state) !== syntaxTree(startState);
    const tables = read ? tablesOf(state, was.tables) : was.tables;
    if (!read && focus === was.focus && transaction.selection === undefined && state.facet(symbolsShown) === startState.facet(symbolsShown)) return was;
    /** Most texts have none, and most caret moves are in none. */
    return { tables, focus, set: tables.length === 0 ? Decoration.none : draw(state, tables, focus) };
  },
  provide: (field) => EditorView.decorations.from(field, ({ set }) => set),
});

/** Selects what stands in the next cell, or the one before. False with the caret in no table, or in the last cell that way where no row is written. */
export const stepCell = (view: EditorView, back: boolean): boolean => {
  const { state } = view;
  const { from, to } = state.selection.main;
  const table = state.field(drawing).tables.find((each) => each.from <= from && each.to >= to);
  if (table === undefined) return false;
  const cells = contentOf(state, table).rows.flat();
  /** The one the selection begins in, or the last one before it: its bar is not told from its end. */
  const now = cells.filter(({ at }) => table.from + at <= from).length - 1;
  const next = cells[now + (back ? -1 : 1)];
  if (next === undefined) return !back && state.facet(typedIn)?.(view) === true;
  view.dispatch({ selection: EditorSelection.single(table.from + next.at, table.from + next.to), scrollIntoView: true, userEvent: 'select' });
  return true;
};

/** Enter with the caret in a table: to the end of the cell below, and from the last row to a line of its own under the table, which an empty one ends. Its row would be cut in two. */
const enterCell = (view: EditorView): boolean => {
  const { state } = view;
  const { from, to, empty } = state.selection.main;
  const table = state.field(drawing).tables.find((each) => each.from <= from && each.to >= to);
  /** Right before the table there is room for a line. */
  if (table === undefined || state.readOnly || (empty && from === table.from)) return false;
  const { rows } = contentOf(state, table);
  /** At the end of a row that is in sight as text the next one is written, and so is the first, under the line of a table's dashes. */
  const line = state.doc.lineAt(from);
  if (empty && line.text.slice(from - line.from).trim() === '' && (state.facet(symbolsShown) !== 'never' || (rows.length < 2 && line.to === table.to))) return false;
  const now = rows.filter(([first]) => first !== undefined && state.doc.lineAt(table.from + first.at).from <= from).pop() ?? [];
  const below = rows[rows.indexOf(now) + 1];
  const cell = below?.[Math.max(0, now.filter(({ at }) => table.from + at <= from).length - 1)] ?? below?.[below.length - 1];
  const at = cell === undefined ? table.to + 2 : table.from + cell.to;
  const isThere = cell !== undefined || /^\n\n(?:\n|$)/.test(state.sliceDoc(table.to, table.to + 3));
  view.dispatch({ ...(!isThere && { changes: { from: table.to, insert: '\n\n' } }), selection: { anchor: at }, scrollIntoView: true, userEvent: isThere ? 'select' : 'input' });
  return true;
};

/** The editor's own step by a line goes over a block that is drawn: it ends at the table's near edge, which shows its text. */
const into = (forward: boolean, extend: boolean) => (view: EditorView): boolean => {
  const { main } = view.state.selection;
  if (view.state.selection.ranges.length > 1 || (!extend && !main.empty)) return false;
  const { head } = view.moveVertically(main, forward);
  const { tables } = view.state.field(drawing);
  const met = forward ? tables.find(({ from, to }) => from > main.head && to < head) : tables.filter(({ from, to }) => to < main.head && from > head).pop();
  if (met === undefined) return false;
  const at = forward ? met.from : met.to;
  view.dispatch({ selection: EditorSelection.single(extend ? main.anchor : at, at), scrollIntoView: true, userEvent: 'select' });
  return true;
};
/** Before the editor's own keys. */
const keys = Prec.high(
  keymap.of([
    { key: 'ArrowDown', run: into(true, false), shift: into(true, true) },
    { key: 'ArrowUp', run: into(false, false), shift: into(false, true) },
    { key: 'Enter', run: enterCell, shift: enterCell },
  ]),
);

export const drawnTables = (): Extension => [keys, drawing, EditorView.focusChangeEffect.of((_state, focusing) => focused.of(focusing))];
