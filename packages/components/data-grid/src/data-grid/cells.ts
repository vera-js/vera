/**
 * **The cells of the author's `<table>`, gone through by the DOM itself**: no list of them is kept, so a key reads the row it is in and the rows
 * it passes, however many there are. A table with spans is refused before any of this runs, so a column is a cell's index in its row.
 */
import { flatText } from '@verajs/components-utils';

export type Cell = HTMLTableCellElement;

/** The table's own cell around `node`, never one of a table inside a cell. */
export const cellOf = (table: HTMLTableElement, node: EventTarget | null): Cell | null => {
  let at = (node as Element | null)?.closest?.('td,th') ?? null;
  while (at !== null && at.closest('table') !== table) at = at.closest('table')?.parentElement?.closest('td,th') ?? null;
  return at as Cell | null;
};

/** By `hidden`, the row's or its section's: what a class hides is not asked. */
export const shown = (row: HTMLTableRowElement): boolean => !row.hidden && !(row.parentElement as HTMLElement).hidden && row.cells.length > 0;

/** Whether focus can go to `cell`: it is in the table, and neither it nor its row is hidden. */
export const inSight = (table: HTMLTableElement, cell: Cell): boolean => table.contains(cell) && !cell.hidden && shown(cell.parentElement as HTMLTableRowElement);

/** The header, each body and the footer, in the order they are drawn. */
const sectionsOf = (table: HTMLTableElement): HTMLTableSectionElement[] => [table.tHead, ...table.tBodies, table.tFoot].filter((each) => each !== null);

/** The next row that shows, `step` 1 or -1, over the sections' ends; null past the table's. */
export const nextRow = (table: HTMLTableElement, row: HTMLTableRowElement, step: 1 | -1): HTMLTableRowElement | null => {
  const sections = sectionsOf(table);
  let section = sections.indexOf(row.parentElement as HTMLTableSectionElement);
  let at: Element | null = row;
  for (;;) {
    at = step === 1 ? at.nextElementSibling : at.previousElementSibling;
    while (at === null) {
      section += step;
      if (section < 0 || section >= sections.length) return null;
      at = step === 1 ? sections[section].firstElementChild : sections[section].lastElementChild;
    }
    if (at.localName === 'tr' && shown(at as HTMLTableRowElement)) return at as HTMLTableRowElement;
  }
};

/** The table's first or last row that shows. */
export const endRow = (table: HTMLTableElement, step: 1 | -1): HTMLTableRowElement | null => {
  const sections = sectionsOf(table);
  const rows = (step === -1 ? sections : sections.reverse()).flatMap((section) => {
    for (let at = step === -1 ? section.firstElementChild : section.lastElementChild; at !== null; at = step === -1 ? at.nextElementSibling : at.previousElementSibling)
      if (at.localName === 'tr' && shown(at as HTMLTableRowElement)) return [at as HTMLTableRowElement];
    return [];
  });
  return rows[0] ?? null;
};

/** The next cell of `row` that shows, from `column` on (it too) by `step`; null past the end. */
export const along = (row: HTMLTableRowElement, column: number, step: 1 | -1): Cell | null => {
  let at = column;
  while (row.cells[at]?.hidden) at += step;
  return row.cells[at] ?? null;
};

/** The cell of `row` in `column`, its last one where it has fewer; of a hidden column the nearest that shows, after it first. */
export const cellIn = (row: HTMLTableRowElement, column: number): Cell => {
  const at = Math.min(column, row.cells.length - 1);
  return along(row, at, 1) ?? along(row, at, -1) ?? row.cells[at];
};

/** The header cell over `cell`: of the last row of the `<thead>`. */
export const headerOf = (table: HTMLTableElement, cell: Cell): Cell | null => {
  const rows = table.tHead?.rows;
  return rows === undefined || rows.length === 0 ? null : (rows[rows.length - 1].cells[cell.cellIndex] ?? null);
};

/** What is edited: the cell's `data-value`, else its text. */
export const valueOf = (cell: Cell): string => cell.getAttribute('data-value') ?? flatText(cell.textContent ?? '');

/** Whether `cell` is in a column that is edited. */
export const isEditable = (table: HTMLTableElement, cell: Cell): boolean =>
  (cell.parentElement as Element).parentElement!.localName === 'tbody' &&
  cell.getAttribute('data-editable') !== 'false' &&
  !cell.hasAttribute('colspan') &&
  headerOf(table, cell)?.hasAttribute('data-editable') === true;

/** What `hasSpans` looks for, anywhere: cheap to ask of a row that comes. */
export const SPANS = '[colspan]:not([colspan="1"]),[rowspan]:not([rowspan="1"])';

/**
 * The table's own spans: with one, a cell's index in its row is no longer its column. A body row of one cell across all ("No orders") is none:
 * every column of it is that cell.
 */
export const hasSpans = (table: HTMLTableElement): boolean =>
  [...table.querySelectorAll<Cell>(SPANS)].some(
    (cell) => cell.closest('table') === table && (cell.rowSpan !== 1 || cell.parentElement!.childElementCount > 1 || cell.closest('thead') !== null),
  );
