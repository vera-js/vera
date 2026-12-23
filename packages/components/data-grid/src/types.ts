/** **@vera-components/data-grid's public types.** */

/**
 * `beforecelledit`'s and `celledit`'s detail. `key` is the row's `data-key` and `column` the header's, null where there is none. `before` is what
 * the cell held (its `data-value`, else its text); `value` is what was typed, and `before` again in `beforecelledit`.
 */
export type DataGridEditDetail = { key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string };

/** `celleditcancel`'s detail: an edit that was closed and not kept, other than by Escape. */
export type DataGridCancelDetail = DataGridEditDetail & { reason: 'removed' | 'left' | 'disconnected' };

/** `gridfilter`'s detail: how many rows show, detail rows not counted. */
export type DataGridFilterDetail = { count: number };
