/** **@vera-components/table's public types.** */

/** The two directions a column is sorted in, as `aria-sort` names them. */
export type TableSortDirection = 'ascending' | 'descending';

/** `beforetablesort`'s and `tablesort`'s `detail`: the pressed button's header cell, and the direction asked for. */
export type TableSortDetail = { header: HTMLTableCellElement; direction: TableSortDirection };

/** `tableselect`'s `detail`: every checked row control of the table, those in hidden rows included (a form sends them too). */
export type TableSelectDetail = { selected: HTMLInputElement[] };

/** `beforetableexpand`'s and `tableexpand`'s `detail`: the pressed button's row, and whether its detail rows are to show. */
export type TableExpandDetail = { row: HTMLTableRowElement; open: boolean };

/**
 * `beforetableresize`'s and `tableresize`'s `detail`: the handle's header cell, the width it has now, and the width of each column
 * that shows, first to last, to save and serve; none where the columns went back to the page's own CSS. In whole pixels.
 */
export type TableResizeDetail = { header: HTMLTableCellElement; width: number; widths: number[] };

/** `beforetablecolumnmove`'s and `tablecolumnmove`'s `detail`: the column's header cell, where it stood among the cells of its row, and where it goes. */
export type TableColumnMoveDetail = { header: HTMLTableCellElement; from: number; to: number };
