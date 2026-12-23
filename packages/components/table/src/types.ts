/** **@vera-components/table's public types.** */

/** The two directions a column is sorted in, as `aria-sort` names them. */
export type TableSortDirection = 'ascending' | 'descending';

/** `beforetablesort`'s and `tablesort`'s `detail`: the pressed button's header cell, and the direction asked for. */
export type TableSortDetail = { header: HTMLTableCellElement; direction: TableSortDirection };

/** `tableselect`'s `detail`: every checked row control of the table, those in hidden rows included (a form sends them too). */
export type TableSelectDetail = { selected: HTMLInputElement[] };

/** `beforetableexpand`'s and `tableexpand`'s `detail`: the pressed button's row, and whether its detail rows are to show. */
export type TableExpandDetail = { row: HTMLTableRowElement; open: boolean };
