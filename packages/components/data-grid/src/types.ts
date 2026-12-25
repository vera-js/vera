/** **@vera-components/data-grid's public types.** */

/**
 * `beforecelledit`'s and `celledit`'s detail. `key` is the row's `data-key` and `column` the header's, null where there is none. `before` is what
 * the cell held (its `data-value`, else its text); `value` is what was typed, and `before` again in `beforecelledit`.
 */
export type DataGridEditDetail = { key: string | null; column: string | null; cell: HTMLTableCellElement; before: string; value: string };

/** `celleditcancel`'s detail: an edit that was closed and not kept, other than by Escape. */
export interface DataGridCancelDetail extends DataGridEditDetail { reason: 'removed' | 'left' | 'disconnected' }

/** `gridfilter`'s detail: how many rows show, detail rows not counted. */
export type DataGridFilterDetail = { count: number };

/** A cell of the page's own table. */
export type Cell = HTMLTableCellElement;

/** What the names on a row, a header and a cell start with: under the tag, and in a table of the page's own. */
export type Data = 'data-' | 'data-vera-';

/** How a host is served. */
export type Way = {
  /** How development names the host. */
  subject: string;
  /** What the names of its words start with. */
  prefix: '' | 'data-vera-';
  /** Called where a host that has left the page is found out by what the page around it hears: nothing tells the page's own element. */
  gone: () => void;
};

/** What an entry adds to a table while it is served. Answers its release. */
export type Extra = (host: HTMLElement, table: HTMLTableElement, way: Way) => () => void;
