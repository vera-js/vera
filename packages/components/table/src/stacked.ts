/**
 * **What a stacked table needs in its markup** (`data-vera-stacked`): its roles, and each cell's column name.
 *
 * The sheet changes the `display` of a stacked table's parts, and an engine may tie their roles to it (WebKit did until
 * Safari 17), so each part says its role itself. The sheet asks for them all and stacks no table that lacks one: a table or
 * a row a page adds without a call here stays a table in its wrapper, never one with its columns lost.
 */
import { flatText, optionOf } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { columnOf, spansRows } from './columns.js';
import { PROSE } from './diagnostics.js';
import { idOf } from './ids.js';

const give = (node: Element, role: string): void => {
  if (!node.hasAttribute('role')) node.setAttribute('role', role);
};

/** A header cell's role, as HTML reads its `scope`; with none, one in the `<thead>` heads a column. */
const roleOf = (cell: HTMLTableCellElement, inHead: boolean): string =>
  cell.localName === 'td' ? 'cell' : cell.scope.startsWith('col') || (cell.scope === '' && inHead) ? 'columnheader' : 'rowheader';

/** Each column's name: its header's `abbr`, else its text. Under a header of two rows, the lower one's. */
const namesOf = (table: HTMLTableElement): string[] => {
  const names: string[] = [];
  for (const row of table.tHead?.rows ?? [])
    for (const cell of row.cells) {
      const name = flatText(cell.getAttribute('abbr') || cell.textContent || '');
      const from = columnOf(cell);
      for (let i = 0; i < cell.colSpan; i++) names[from + i] = name;
    }
  return names;
};

/**
 * Writes what a `data-vera-stacked` table needs to stack: the ARIA role of each part, and each cell's column name in `data-vera-cell-label`.
 * For a table that came late, and after rows or a header changed. A table with another role, or without `data-vera-stacked`, is left as it is.
 */
export const syncStacked = (table: HTMLTableElement): void => {
  if (optionOf(table, 'data-vera-stacked') === null || (table.getAttribute('role') ?? 'table') !== 'table') return;
  if (spansRows(table)) {
    if (__DEV__) warnOnce('table', '<table>', 'table-stacked-rowspan', __DEV__ && PROSE['table-stacked-rowspan'](), table);
    return;
  }
  const { caption, tHead } = table;
  /** An engine may read the name off a `<caption>` only while it is laid out as one. */
  if (caption !== null && !table.hasAttribute('aria-label') && !table.hasAttribute('aria-labelledby')) table.setAttribute('aria-labelledby', idOf(caption));
  const names = namesOf(table);
  for (const row of table.rows) {
    const inHead = row.parentElement === tHead;
    give(row.parentElement!, 'rowgroup');
    give(row, 'row');
    let at = 0;
    for (const cell of row.cells) {
      give(cell, roleOf(cell, inHead));
      const name = names[at];
      /** A cell across several columns has no one name, and a column of checkboxes none. */
      if (!inHead && cell.colSpan === 1 && name && cell.getAttribute('data-vera-cell-label') !== name) cell.setAttribute('data-vera-cell-label', name);
      at += cell.colSpan;
    }
  }
  give(table, 'table');
};
