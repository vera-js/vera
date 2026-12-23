/** **A table's own spans.** With one, a cell's index in its row is no longer its column. */

/** What `hasSpans` looks for, anywhere: cheap to ask of a row that comes. */
export const SPANS = '[colspan]:not([colspan="1"]),[rowspan]:not([rowspan="1"])';

/** A body row of one cell across all ("No orders", a row's details) is none: every column of it is that cell. */
export const hasSpans = (table: HTMLTableElement): boolean =>
  [...table.querySelectorAll<HTMLTableCellElement>(SPANS)].some(
    (cell) => cell.closest('table') === table && (cell.rowSpan !== 1 || cell.parentElement!.childElementCount > 1 || cell.closest('thead') !== null),
  );
