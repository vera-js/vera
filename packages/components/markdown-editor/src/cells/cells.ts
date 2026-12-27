/**
 * **A table is typed in as a table**, for `symbols="never"`: its own rows, laid out by css. The words never leave the editor's text, so the caret, an input method, the clipboard
 * and undo are the editor's own. What is ours is where the caret goes, by a list of the cells, and that no key takes a bar.
 *
 * Only a table at the top level: one in a quote or a list has signs of its own at the start of each line.
 */
import { isolateHistory } from '@codemirror/commands';
import { syntaxTree } from '@codemirror/language';
import { ChangeSet, EditorSelection, EditorState, Prec, RangeSet, StateField, Transaction } from '@codemirror/state';
import type { Extension, Range, TransactionSpec } from '@codemirror/state';
import { BlockWrapper, Decoration, EditorView, keymap } from '@codemirror/view';
import type { Command, DecorationSet } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import type { Given } from '../live/live.js';

/** The words of a cell, and the whole of it with the bar before it. In an empty one the words are a place. */
type Cell = { from: number; to: number; start: number; end: number };
type Row = { from: number; to: number; cells: Cell[] };
type Grid = {
  from: number;
  to: number;
  rows: Row[];
  /** The line of dashes, with the line break before it. */
  dashes: [from: number, to: number];
  /** Of each column, in letters, and how it is aligned. */
  widths: number[];
  aligned: string[];
};
type Drawing = { grids: Grid[]; set: DecorationSet; boxes: RangeSet<BlockWrapper>; atoms: RangeSet<Decoration> };

/** Chinese, Japanese and Korean letters are two of the others wide. */
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/g;
const widthOf = (text: string): number => text.length + (text.match(WIDE)?.length ?? 0);

const rowOf = (state: EditorState, node: SyntaxNode): Row => {
  const { from, to, text } = state.doc.lineAt(node.from);
  const bars = node.getChildren('TableDelimiter').map((bar) => bar.from);
  const starts = bars[0] === from + text.search(/\S/) ? bars : [from, ...bars];
  const cells = starts.flatMap((start, i): Cell[] => {
    const end = starts[i + 1] ?? to;
    const inner = start + (bars.includes(start) ? 1 : 0);
    const words = state.sliceDoc(inner, end);
    /** Behind the bar that ends the line there is no cell. */
    if (i > 0 && i === starts.length - 1 && words.trim() === '') return [];
    const at = words.trim() === '' ? inner + Math.min(1, words.length) : inner + words.search(/\S/);
    return [{ from: at, to: words.trim() === '' ? at : inner + words.trimEnd().length, start, end }];
  });
  return { from, to, cells };
};

const gridsOf = (state: EditorState): Grid[] => {
  const grids: Grid[] = [];
  for (let node = syntaxTree(state).topNode.firstChild; node !== null; node = node.nextSibling) {
    const dashes = node.name === 'Table' ? node.getChild('TableDelimiter') : null;
    if (dashes === null) continue;
    const rows = [...node.getChildren('TableHeader'), ...node.getChildren('TableRow')].map((row) => /*@__NOINLINE__*/ rowOf(state, row));
    const widths: number[] = [];
    for (const { cells } of rows) cells.forEach(({ from, to }, i) => (widths[i] = Math.max(widths[i] ?? 3, widthOf(state.sliceDoc(from, to)))));
    const line = state.doc.lineAt(dashes.from);
    const aligned = line.text.trim().replace(/^\||\|$/g, '').split('|').map((each) => /^\s*(:)?-+(:)?\s*$/.exec(each) ?? []).map(([, left, right]) => (right === undefined ? '' : left === undefined ? 'right' : 'center'));
    grids.push({ from: rows[0].from, to: Math.max(rows[rows.length - 1].to, line.to), rows, dashes: [line.from - 1, line.to], widths, aligned });
  }
  return grids;
};

const BOX = BlockWrapper.create({ tagName: 'div', attributes: { 'data-vera-part': 'cells', role: 'table' } });
const HIDDEN = Decoration.replace({});

const draw = (state: EditorState, grids: Grid[]): Drawing => {
  const [set, boxes, atoms]: [Range<Decoration>[], Range<BlockWrapper>[], Range<Decoration>[]] = [[], [], []];
  const { head } = state.selection.main;
  const hide = (from: number, to: number): void => void (to > from && set.push(HIDDEN.range(from, to)));
  for (const { from, to, rows, dashes, widths, aligned } of grids) {
    boxes.push(BOX.range(from, to));
    hide(...dashes);
    /** With the gap beside the table: without it the words there would be the table's, or it theirs. */
    const [over, under] = [/(?:\n[ \t]*)?\n?$/.exec(state.sliceDoc(Math.max(0, from - 80), from))![0].length, /^\n?(?:[ \t]*\n)?/.exec(state.sliceDoc(to, to + 80))![0].length];
    let before = from - over;
    rows.forEach((row, i) => {
      set.push(Decoration.line({ attributes: { 'data-vera-part': 'row', role: 'row' } }).range(row.from));
      row.cells.forEach((cell, column) => {
        const style = `--_vera-letters:${widths[column]}${aligned[column] ? `;text-align:${aligned[column]}` : ''}`;
        if (cell.end > cell.start) set.push(Decoration.mark({ inclusive: true, attributes: { 'data-vera-part': 'cell', role: i === 0 ? 'columnheader' : 'cell', style } }).range(cell.start, cell.end));
        /** A space that was just typed is seen while the caret is behind it. */
        const isHere = head >= cell.start && head <= cell.end;
        hide(cell.start, isHere ? Math.max(cell.start, Math.min(cell.from, Math.max(head, cell.start + 1))) : cell.from);
        hide(isHere ? Math.max(cell.to, head) : cell.to, cell.end);
        if (cell.from > before) atoms.push(HIDDEN.range(before, cell.from));
        before = cell.to;
      });
      /** The bar that ends the line. */
      hide(row.cells[row.cells.length - 1]?.end ?? row.from, row.to);
    });
    if (to + under > before) atoms.push(HIDDEN.range(before, to + under));
  }
  return { grids, set: Decoration.set(set, true), boxes: RangeSet.of(boxes, true), atoms: RangeSet.of(atoms, true) };
};

const drawing = StateField.define<Drawing>({
  create: (state) => draw(state, gridsOf(state)),
  update: (was, { state, startState, docChanged, selection }) => {
    const isRead = docChanged || syntaxTree(state) !== syntaxTree(startState);
    if (!isRead && (selection === undefined || was.grids.length === 0)) return was;
    return draw(state, isRead ? gridsOf(state) : was.grids);
  },
  provide: (field) => [
    /** Of marks in one another the lowest is the outermost: a bold word is in its cell, and not the cell in it. */
    Prec.lowest(EditorView.decorations.from(field, ({ set }) => set)),
    EditorView.blockWrappers.of((view) => view.state.field(field).boxes),
    EditorView.atomicRanges.of((view) => view.state.field(field).atoms),
  ],
});

const gridAt = (state: EditorState, at: number): Grid | undefined => state.field(drawing).grids.find(({ from, to }) => at >= from && at <= to);
type Place = { grid: Grid; row: number; column: number; cell: Cell };
/** The cell a place is in, or the nearest one before it. */
const placeOf = (state: EditorState, at: number): Place | null => {
  const grid = gridAt(state, at);
  if (grid === undefined) return null;
  const row = Math.max(0, grid.rows.filter(({ from }) => from <= at).length - 1);
  const { cells } = grid.rows[row];
  const column = Math.max(0, cells.filter(({ start }) => start < at).length - 1);
  return cells.length === 0 ? null : { grid, row, column, cell: cells[column] };
};
const within = (at: number, { from, to }: Cell): number => Math.min(Math.max(at, from), to);

/** Beside the words there is nothing to stand on. Asked last, over where any other rule puts the caret. */
const stands = Prec.highest(
  EditorState.transactionFilter.of((transaction): TransactionSpec | readonly TransactionSpec[] => {
    const { startState: state, docChanged, selection } = transaction;
    if (docChanged || selection === undefined || selection.ranges.length > 1 || state.field(drawing).grids.length === 0) return transaction;
    const { anchor, head, from, to } = selection.main;
    const [start, end] = [anchor, head].map((at) => {
      const place = placeOf(state, at);
      return place === null ? at : within(at, place.cell);
    });
    /** The whole table is chosen as it is. */
    const grid = gridAt(state, from);
    if ((start === anchor && end === head) || (grid !== undefined && from <= grid.from && to >= grid.to)) return transaction;
    return [transaction, { selection: EditorSelection.single(start, end), sequential: true }];
  }),
);
/** What a person's change takes out is the words of the cells it goes over; with the whole table in it, the table. */
const takes = EditorState.transactionFilter.of((transaction): TransactionSpec | readonly TransactionSpec[] => {
  const { startState: state, docChanged, changes } = transaction;
  if (!docChanged || state.field(drawing).grids.length === 0) return transaction;
  if (!/^(?:delete|input\.(?:type|paste|drop)|move)/.test(transaction.annotation(Transaction.userEvent) ?? '')) return transaction;
  const pieces: { from: number; to: number; insert: string }[] = [];
  let isOurs = false;
  changes.iterChanges((from, to, _start, _end, inserted) => {
    const place = placeOf(state, from);
    const insert = place === null ? inserted.toString() : inserted.toString().replace(/\s*\n\s*/g, ' ');
    const cut: [number, number][] = [[from, to]];
    if (to > from)
      state.field(drawing).atoms.between(from, to, (start, end) => {
        const grid = state.field(drawing).grids.find((each) => start <= each.to && end >= each.from);
        if (end <= from || start >= to || (grid !== undefined && from <= grid.from && to >= grid.to)) return;
        const [low, high] = cut.pop()!;
        cut.push([low, Math.max(low, Math.min(high, start))], [Math.min(high, Math.max(low, end)), high]);
      });
    if (cut.length > 1 || insert !== inserted.toString()) isOurs = true;
    const kept = cut.filter(([low, high], i) => high > low || i === 0);
    kept.forEach(([low, high], i) => pieces.push({ from: low, to: high, insert: i === 0 ? insert : '' }));
  });
  if (!isOurs) return transaction;
  const made = ChangeSet.of(pieces, state.doc.length);
  const caret = made.mapPos(pieces[0].from, -1) + pieces[0].insert.length;
  return { changes: made, selection: { anchor: caret }, effects: transaction.effects, scrollIntoView: true, userEvent: transaction.annotation(Transaction.userEvent) };
});

const goes = (view: EditorView, at: number, isExtended: boolean): true => {
  const { anchor } = view.state.selection.main;
  view.dispatch({ selection: isExtended ? EditorSelection.single(anchor, at) : { anchor: at }, scrollIntoView: true, userEvent: 'select' });
  return true;
};
/**
 * The place nearest to `x` in a line of these cells: the first one under `over`, or the last one over `under`. By the letters' own places, as the editor's step by a line goes past
 * the lines of a cell. Null where no line is there.
 */
const nearest = (view: EditorView, among: readonly Cell[], x: number, forward: boolean, edge: number): number | null => {
  let found: { at: number; top: number; far: number } | null = null;
  for (const { from, to } of among)
    for (let at = from; at <= to; at++) {
      const box = view.coordsAtPos(at, at === to ? -1 : 1);
      if (box === null || (forward ? box.top <= edge + 2 : box.top >= edge - 2)) continue;
      const far = Math.abs(box.left - x);
      const closer = found === null ? 1 : (forward ? found.top - box.top : box.top - found.top);
      if (found === null || closer > 2 || (closer > -2 && far < found.far)) found = { at, top: box.top, far };
    }
  return found?.at ?? null;
};
/** Up and down go by the lines of a cell first, then to the cell over or under it, and out at the table's edge. */
const byLine =
  (forward: boolean, isExtended: boolean): Command =>
  (view) => {
    const { state } = view;
    const { head } = state.selection.main;
    const here = view.coordsAtPos(head);
    if (here === null) return false;
    const place = placeOf(state, head);
    const any = forward ? -Infinity : Infinity;
    if (place === null) {
      /** Into a table from the line beside it, a gap between them or none. */
      const line = state.doc.lineAt(head);
      const grid = state.field(drawing).grids.find(({ from, to }) => (forward ? from > line.to && /^\n(?:[ \t]*\n)?$/.test(state.sliceDoc(line.to, from)) : to < line.from && /^\n(?:[ \t]*\n)?$/.test(state.sliceDoc(to, line.from))));
      const next = view.moveVertically(state.selection.main, forward).head;
      if (grid === undefined || (next !== head && next >= line.from && next <= line.to)) return false;
      const at = nearest(view, grid.rows[forward ? 0 : grid.rows.length - 1].cells, here.left, forward, any);
      return at === null ? false : goes(view, at, isExtended);
    }
    const { grid, row, column, cell } = place;
    const inside = nearest(view, [cell], here.left, forward, here.top);
    if (inside !== null) return goes(view, inside, isExtended);
    const other = grid.rows[row + (forward ? 1 : -1)]?.cells;
    if (other === undefined) {
      const out = forward ? grid.to + 1 : grid.from - 1;
      /** Over a table that begins the text there is no line, and no other key would write one: Enter in the last row writes the one under it. */
      if (out < 0 && !isExtended && !state.readOnly) {
        view.dispatch({ changes: { from: 0, insert: '\n\n' }, selection: { anchor: 0 }, scrollIntoView: true, userEvent: 'input' });
        return true;
      }
      return out < 0 || out > state.doc.length ? true : goes(view, out, isExtended);
    }
    const next = other[column] ?? other[other.length - 1];
    return next === undefined || goes(view, nearest(view, [next], here.left, forward, any) ?? next.from, isExtended);
  };
const toEdge =
  (forward: boolean, isExtended: boolean): Command =>
  (view) => {
    const place = placeOf(view.state, view.state.selection.main.head);
    return place === null ? false : goes(view, forward ? place.cell.to : place.cell.from, isExtended);
  };
/** At a cell's edge there is nothing to take out: the bar is not seen. */
const stays =
  (forward: boolean): Command =>
  ({ state }) => {
    const { main, ranges } = state.selection;
    const place = main.empty && ranges.length === 1 ? placeOf(state, main.head) : null;
    return place !== null && (forward ? main.head >= place.cell.to : main.head <= place.cell.from);
  };

const keys = keymap.of([
  { key: 'ArrowDown', run: byLine(true, false), shift: byLine(true, true) },
  { key: 'ArrowUp', run: byLine(false, false), shift: byLine(false, true) },
  { key: 'Home', run: toEdge(false, false), shift: toEdge(false, true) },
  { key: 'End', run: toEdge(true, false), shift: toEdge(true, true) },
  { key: 'Backspace', run: stays(false) },
  { key: 'Mod-Backspace', run: stays(false) },
  { key: 'Delete', run: stays(true) },
  { key: 'Mod-Delete', run: stays(true) },
]);

/** An empty cell has no letter for the browser to find. */
const press = EditorView.domEventHandlers({
  mousedown: (event, view) => {
    const box = event.button === 0 && !event.shiftKey ? (event.target as Element).closest('[data-vera-part="cell"]') : null;
    if (box === null) return false;
    const place = placeOf(view.state, view.posAtDOM(box) + 1);
    if (place === null || place.cell.to > place.cell.from) return false;
    event.preventDefault();
    view.focus();
    return goes(view, place.cell.from, false);
  },
});

const LOOK = EditorView.baseTheme({
  /** The room over and under it is padding: the editor measures boxes, and a margin would put every place under the table off by it. */
  '[data-vera-part=cells]': { overflowX: 'auto', contain: 'inline-size', padding: '4px 0' },
  '.cm-line[data-vera-part=row]': { display: 'table-row', padding: '0' },
  '[data-vera-part=cell]': {
    display: 'table-cell',
    border: '1px solid color-mix(in srgb, currentColor 30%, transparent)',
    padding: '4px 8px',
    boxSizing: 'content-box',
    width: 'min(20em, var(--_vera-letters) * 1ch)',
    minWidth: 'min(20em, var(--_vera-letters) * 1ch)',
    maxWidth: 'min(20em, var(--_vera-letters) * 1ch)',
    overflowWrap: 'anywhere',
  },
  '[role=columnheader]': { fontWeight: 'bold' },
});

/** Tab in the last cell: with bars at its sides, as an empty cell needs them. */
const addRow: Command = (view) => {
  const { state } = view;
  const grid = gridAt(state, state.selection.main.head);
  if (grid === undefined || state.readOnly) return false;
  view.dispatch({ changes: { from: grid.to, insert: `\n|${'  |'.repeat(grid.rows[0].cells.length)}` }, selection: { anchor: grid.to + 3 }, annotations: isolateHistory.of('full'), scrollIntoView: true, userEvent: 'input.format' });
  return true;
};

export const cells = ({ typedIn }: Given): Extension => [typedIn.of(addRow), drawing, stands, takes, Prec.highest(keys), press, LOOK];
