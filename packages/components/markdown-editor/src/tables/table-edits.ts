/**
 * **The commands of a table: its rows, its columns, their alignment.** Pure: a text, what is selected in it and the parser's tree in, one replacement out. Only the
 * table's own lines change. A cell that is moved takes its spaces with it, so a table that was lined up stays so, and one that was not is left as it was written.
 *
 * Each command makes a new list of rows. A row is written in the place of the line it lands on, so the signs of a quote or a list in front of each line stay.
 */
import type { SyntaxNode, Tree } from '@lezer/common';
import type { MarkdownChange, MarkdownState } from '../markdown-editor/commands.js';
import { BLOCK, SEGMENTER } from '../markdown-editor/emphasis.js';

/** What is written of a line: `lead`, the cells with a bar between, `tail`. A table with no bars at its sides has '' and spaces there. */
type Cells = { lead: string; cells: string[]; tail: string };
type Row = Cells & { from: number; to: number };
/** A place in a table: `at` is how far it is in the cell's words. */
type Spot = { row: number; column: number; at: number };
/** A table with the two ends of the selection. The second row is the one of dashes. */
type TableAt = { rows: Row[]; first: Spot; last: Spot };
/** The rows a command makes, and where the selection's ends are in them. */
type Made = [rows: Cells[], first: Spot, last?: Spot];

/** The tree of the text, read at least as far as `upto`; null where that is not known yet. */
export type TreeOf = (upto: number) => Tree | null;

const rowOf = (text: string, { from, to }: SyntaxNode): Row => {
  /** A bar after a backslash is the cell's own, in code too. */
  const cells = text.slice(from, to).replace(/\\.|\|/g, (sign) => (sign === '|' ? '\n' : sign)).split('\n');
  const lead = cells.length > 1 && cells[0] === '' ? '|' : '';
  if (lead !== '') cells.shift();
  const last = cells.pop()!;
  const space = /[ \t]*$/.exec(last)![0];
  if (cells.length > 0 && space === last) return { from, to, lead, cells, tail: `|${space}` };
  return { from, to, lead, cells: [...cells, last.slice(0, last.length - space.length)], tail: space };
};

/** Where a cell's words begin; in an empty one the caret is past its first space. */
const wordsAt = (cell: string): number => (cell.trim() === '' ? Math.min(1, cell.length) : cell.length - cell.trimStart().length);

const spotOf = (rows: readonly Row[], place: number): Spot => {
  const row = Math.max(0, rows.filter(({ from }) => from <= place).length - 1);
  const { from, lead, cells } = rows[row];
  let start = from + lead.length;
  let column = 0;
  while (column < cells.length - 1 && place > start + cells[column].length) start += cells[column++].length + 1;
  return { row, column, at: Math.max(0, Math.min(place - start - wordsAt(cells[column]), cells[column].trim().length)) };
};

/** The table that holds the whole selection, or null. */
export const tableAt = ({ text, from, to }: MarkdownState, treeOf: TreeOf): TableAt | null => {
  /** A line it only reaches the start of is not selected. */
  const end = to > from && text[to - 1] === '\n' ? to - 1 : to;
  /** No table goes over an empty line. */
  const blank = /\n[ \t]*\n/g;
  blank.lastIndex = end;
  const tree = treeOf(blank.test(text) ? blank.lastIndex : text.length);
  for (const side of [1, -1] as const)
    for (let node = tree?.resolve(from, side) ?? null; node !== null; node = node.parent) {
      if (node.name !== 'Table' || node.to < end) continue;
      const rows = ['TableHeader', 'TableDelimiter', 'TableRow'].flatMap((name) => node!.getChildren(name)).map((row) => rowOf(text, row));
      return { rows, first: spotOf(rows, from), last: spotOf(rows, end) };
    }
  return null;
};

/** The cells of `order`, by the places they had; one that was not there is `fresh`. */
const arranged = ({ lead, cells: was, tail }: Cells, order: number[], fresh: string): Cells => {
  const cells = order.length === 0 ? [fresh] : order.map((index) => was[index] ?? fresh);
  const end = cells.length - 1;
  /** With no bar at a side, the cell there has no space at it: the one that comes there gives its own to the one that was. An empty cell is one only beside a bar. */
  if (tail[0] !== '|' && order[end] !== was.length - 1) {
    const last = cells[end];
    const words = last.trimEnd();
    const old = order.indexOf(was.length - 1);
    if (old >= 0) cells[old] += words === '' ? ' ' : last.slice(words.length);
    if (words === '') tail = '|';
    else cells[end] = words;
  }
  /** A single column is a table by its bar alone. */
  if (end === 0 && tail[0] !== '|') tail = was.join('').includes(' ') ? ' |' : '|';
  if (lead === '' && order[0] !== 0) {
    const [first] = cells;
    const words = first.trimStart();
    const space = first.slice(0, first.length - words.length);
    const old = order.indexOf(0);
    if (old > 0) cells[old] = (words === '' ? ' ' : space) + cells[old];
    /** `-` or `#` there would begin a list or a heading, by what comes after it too: so this side is the last. */
    if (words === '' || BLOCK.test(words + (end === 0 ? tail : '|'))) lead = '|';
    else cells[0] = words;
  }
  /** A backslash that ended the line would take the bar that now comes after it. */
  return { lead, cells: cells.map((cell) => (/(?:^|[^\\])(?:\\\\)*\\$/.test(cell) ? `${cell} ` : cell)), tail };
};

/** Every row with its columns in another order. One with fewer cells than `least` has none of those meant; the others are filled up to `most`. */
const reordered = (rows: readonly Row[], order: (columns: number[]) => void, least: number, most = 0): Cells[] => {
  const pad = /\s/.test(rows[1].cells.join('')) ? ' ' : '';
  const line = `${pad}---${pad}`;
  return rows.map((row, index) => {
    if (row.cells.length < least) return row;
    const columns = Array.from({ length: Math.max(row.cells.length, most) }, (_, i) => i);
    order(columns);
    return arranged(row, columns, index === 1 ? line : ' '.repeat(line.length));
  });
};

/** `edit` for the selected columns, from the one end's to the other's; null with a cell past the header's last, which is of no column. */
const onColumns = <Result>(edit: (table: TableAt, from: number, to: number) => Result) => (table: TableAt): Result | null => {
  const [one, other] = [table.first.column, table.last.column];
  const to = Math.max(one, other);
  return to < table.rows[1].cells.length ? edit(table, Math.min(one, other), to) : null;
};

const addRow = ({ rows }: TableAt, at: number): Made => {
  const { cells, tail } = rows[1];
  /** As wide as the line of dashes, so in a table that is lined up it is too. */
  const row = { lead: '|', cells: cells.map((cell) => cell.replace(/[:-]/g, ' ')), tail: tail[0] === '|' ? tail : '|' };
  return [[...rows.slice(0, at), row, ...rows.slice(at)], { row: at, column: 0, at: 0 }];
};
const addColumn = ({ rows, first: { row } }: TableAt, at: number): Made => [reordered(rows, (order) => order.splice(at, 0, -1), at), { row: row === 1 ? 0 : row, column: at, at: 0 }];

const deleteRow = ({ rows, first, last }: TableAt): Made | null => {
  const from = Math.max(2, first.row);
  if (last.row < from) return null;
  const left = rows.filter((_, index) => index < from || index > last.row);
  const row = Math.min(from, left.length - 1);
  return [left, { row: row === 1 ? 0 : row, column: first.column, at: 0 }];
};
const deleteColumn = onColumns(({ rows, first }, from, to): Made | null => {
  const gone = to - from + 1;
  const left = rows[1].cells.length - gone;
  return left < 1 ? null : [reordered(rows, (order) => order.splice(from, gone), from + 1), { row: first.row, column: Math.min(from, left - 1), at: 0 }];
});

/** The neighbor goes to the other side of what is selected, and the selection stays on its words. */
const moveRow = ({ rows, first, last }: TableAt, by: -1 | 1): Made | null => {
  const [from, to] = by < 0 ? [first.row - 1, last.row] : [last.row + 1, first.row];
  if (Math.min(from, to) < 2 || from >= rows.length) return null;
  const next = [...rows];
  next.splice(to, 0, ...next.splice(from, 1));
  return [next, { ...first, row: first.row + by }, { ...last, row: last.row + by }];
};
const moveColumn = (by: -1 | 1) => onColumns(({ rows, first, last }, left, right): Made | null => {
  const [from, to] = by < 0 ? [left - 1, right] : [right + 1, left];
  if (from < 0 || from >= rows[1].cells.length) return null;
  const next = reordered(rows, (order) => order.splice(to, 0, ...order.splice(from, 1)), Math.min(from, to) + 1, Math.max(from, to) + 1);
  return [next, { ...first, column: first.column + by }, { ...last, column: last.column + by }];
});

/** An alignment as its shortest sign: `-`, `:-`, `:-:`, `-:`. */
const sideOf = (cell: string): string => cell.trim().replace(/-+/, '-');
/** `side` written `width` wide, with one dash at the least. */
const dashes = (side: string, width: number): string => side.replace('-', '-'.repeat(Math.max(1, width - side.length + 1)));
const isAligned = (side: string) => onColumns(({ rows }, from, to) => rows[1].cells.slice(from, to + 1).every((cell) => sideOf(cell) === side));
/** As wide as it was, so a table that was lined up still is. */
const align = (side: string) => onColumns((table, from, to): Made => {
  const { rows, first, last } = table;
  const next = isAligned(side)(table) ? '-' : side;
  const cells = rows[1].cells.map((cell, index) => (index < from || index > to ? cell : cell.replace(/:?-+:?/, (was) => dashes(next, was.length))));
  return [rows.map((row, index) => (index === 1 ? { ...row, cells } : row)), first, last];
});

/** What takes two places in a font of one width: Chinese, Japanese, Korean and emoji. */
const WIDE = /\p{Emoji_Presentation}|[\uFE0F\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6F\uFF01-\uFF60\uFFE0-\uFFE6\u{20000}-\u{3FFFD}]/u;
const widthOf = (words: string): number => {
  if (/^[ -~]*$/.test(words)) return words.length;
  let width = 0;
  for (const { segment } of SEGMENTER.segment(words)) width += WIDE.test(segment) ? 2 : 1;
  return width;
};
/** Every column as wide as its widest cell, with a bar at both sides. */
const tidy = ({ rows, first, last }: TableAt): Made => {
  const sides = rows[1].cells.map(sideOf);
  const widths = sides.map(() => 3);
  const table = rows.map(({ cells }, index) =>
    Array.from({ length: Math.max(cells.length, sides.length) }, (_, column) => {
      const words = cells[column]?.trim() ?? '';
      const width = index === 1 ? 0 : widthOf(words);
      if (width > widths[column]) widths[column] = width;
      return { words, width };
    }),
  );
  const next = table.map((cells, index) => ({
    lead: '|',
    cells: cells.map(({ words, width }, column) => {
      const side = sides[column];
      if (index === 1) return ` ${dashes(side, widths[column])} `;
      /** One past the last column has no width. */
      const room = side === undefined ? 0 : widths[column] - width;
      const before = side === '-:' ? room : side === ':-:' ? Math.floor(room / 2) : 0;
      return ` ${' '.repeat(before)}${words}${' '.repeat(room - before)} `;
    }),
    tail: '|',
  }));
  return [next, first, last];
};

const SIDES = { 'align-left': ':-', 'align-center': ':-:', 'align-right': '-:' } as const;

const COMMANDS = {
  /** Over the header there is no place for a row. */
  'row-before': (table) => (table.first.row < 2 ? null : addRow(table, table.first.row)),
  'row-after': (table) => addRow(table, Math.max(2, table.last.row + 1)),
  'row-delete': deleteRow,
  'row-up': (table) => moveRow(table, -1),
  'row-down': (table) => moveRow(table, 1),
  'column-before': onColumns((table, from) => addColumn(table, from)),
  'column-after': onColumns((table, _from, to) => addColumn(table, to + 1)),
  'column-delete': deleteColumn,
  'column-left': moveColumn(-1),
  'column-right': moveColumn(1),
  'align-left': align(SIDES['align-left']),
  'align-center': align(SIDES['align-center']),
  'align-right': align(SIDES['align-right']),
  'table-tidy': tidy,
  'table-delete': () => [[], { row: 0, column: 0, at: 0 }],
} satisfies Record<string, (table: TableAt) => Made | null>;

/** A command on the table the caret is in, by its name. */
export type TableCommand = keyof typeof COMMANDS;
export const TABLE_COMMANDS = Object.keys(COMMANDS) as TableCommand[];

/** Whether the command has something to do there. */
export const canEdit = (table: TableAt | null, name: TableCommand): boolean => table !== null && COMMANDS[name](table) !== null;
/** Whether every selected column has the alignment that `name` gives: once more takes it away. */
export const isOn = (table: TableAt | null, name: TableCommand): boolean => table !== null && Object.hasOwn(SIDES, name) && isAligned(SIDES[name as keyof typeof SIDES])(table) === true;

/** The new rows on the lines of the old ones; those past the last get the signs in front of the line of dashes. The replacement is no longer than what differs. */
const written = (text: string, rows: readonly Row[], [next, first, last = first]: Made): MarkdownChange | null => {
  const [begins, stops] = [rows[0].from, rows[rows.length - 1].to];
  const starts: number[] = [];
  let made = '';
  next.forEach(({ lead, cells, tail }, index) => {
    if (index > 0) made += index < rows.length ? text.slice(rows[index - 1].to, rows[index].from) : text.slice(rows[0].to, rows[1].from);
    starts.push(begins + made.length);
    made += lead + cells.join('|') + tail;
  });
  const place = ({ row, column, at }: Spot): number => {
    if (next.length === 0) return begins;
    const { lead, cells } = next[row];
    const index = Math.min(column, cells.length - 1);
    const cell = cells[index];
    return starts[row] + lead.length + cells.slice(0, index).reduce((sum, each) => sum + each.length + 1, 0) + wordsAt(cell) + Math.min(at, cell.trim().length);
  };
  const was = text.slice(begins, stops);
  if (made === was) return null;
  const most = Math.min(was.length, made.length);
  let start = 0;
  while (start < most && was[start] === made[start]) start++;
  let end = 0;
  while (end < most - start && was[was.length - 1 - end] === made[made.length - 1 - end]) end++;
  return { from: begins + start, to: stops - end, insert: made.slice(start, made.length - end), select: [place(first), place(last)] };
};

/** What `name` makes of the state, or null: in no table, or with nothing to do. */
export const editedTable = (state: MarkdownState, name: TableCommand, treeOf: TreeOf): MarkdownChange | null => {
  const table = tableAt(state, treeOf);
  const made = table && COMMANDS[name](table);
  return made && written(state.text, table.rows, made);
};
