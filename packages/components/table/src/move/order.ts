/** **The order of the columns, which is the order of the cells in each row**: the DOM is the only state, and nothing remembers an earlier one. */
import { announce } from '@verajs/hooks/announce';
import { hasSpans, nameOf, words, writtenAs } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { fire } from '../fire.js';
import { PROSE } from './diagnostics.js';

/**
 * Moves `header`'s column to the place `to`, counted among the cells of its row, hidden ones too: its cell in every row, and its `<col>` where there is
 * one for each column. A row with another number of cells (a row's details, "No orders") stays as it is. Fires no event and says nothing: the caller
 * knows.
 *
 * @return Whether it moved: a table with a `colspan` or a `rowspan` is left as it is, and so is one where `to` is no other place
 */
export const moveColumn = (header: HTMLTableCellElement, to: number): boolean => {
  const table = header.closest('table');
  const from = header.cellIndex;
  if (table === null || from < 0) return false;
  const count = (header.parentElement as HTMLTableRowElement).cells.length;
  if (to === from || !Number.isInteger(to) || to < 0 || to >= count) return false;
  if (hasSpans(table)) {
    if (__DEV__) warnOnce('table', '<table>', 'table-move-spans', __DEV__ && PROSE['table-move-spans'](), table);
    return false;
  }
  const root = table.getRootNode() as Document | ShadowRoot;
  const active = root.activeElement as HTMLElement | null;
  const held = active !== null && table.contains(active);
  const move = (cells: ArrayLike<Element>): void => {
    if (cells.length !== count) return;
    const beside = cells[to];
    beside.parentElement!.insertBefore(cells[from], to > from ? beside.nextSibling : beside);
  };
  move(table.querySelectorAll(':scope>colgroup>col'));
  /** A list made first: the table's own is counted anew after each change. */
  for (const row of [...table.rows]) move(row.cells);
  /** A moved cell loses the focus in it. */
  if (held && root.activeElement !== active) active.focus({ preventScroll: true });
  return true;
};

/** A header's own words, with its sort button's where they stand: `nameOf` leaves every button out. */
const nameIn = (header: HTMLTableCellElement): string => {
  const copy = header.cloneNode(true) as Element;
  const sort = copy.querySelector('[data-vera-part="sort"]');
  sort?.replaceWith(nameOf(sort, sort));
  return nameOf(copy, header);
};

/** Says the column's name and its place among those that show, in the words of the table's `data-vera-moved-message`. */
export const sayColumn = (header: HTMLTableCellElement): void => {
  const table = header.closest('table');
  if (table === null) return;
  const cells = [...(header.parentElement as HTMLTableRowElement).cells].filter((cell) => !cell.hidden);
  const text = words(table, writtenAs(table, 'data-vera-moved-message'), '{column}, column {place} of {count}', { column: header.abbr || /*@__NOINLINE__*/ nameIn(header), place: cells.indexOf(header) + 1, count: cells.length });
  /** One key: of a run of steps the last is heard. */
  if (text !== '') announce(table, text, { key: 'vera-table-move' });
};

/** A drag's end or a key: the page may refuse it, or move the column in its own data. */
export const change = (header: HTMLTableCellElement, to: number): void => {
  const table = header.closest('table');
  if (table === null) return;
  const detail = { header, from: header.cellIndex, to };
  if (!fire(table, 'beforetablecolumnmove', detail, true) || !moveColumn(header, to)) return;
  header.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  sayColumn(header);
  fire(table, 'tablecolumnmove', detail);
};
