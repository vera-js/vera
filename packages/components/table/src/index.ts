/**
 * **@vera-components/table: a look, sorting, row selection and detail rows on the `<table>` you write, with no element of its own.**
 * Importing it installs the look and one listener set on the document; `adopt(root)` does the same for a shadow root, whose
 * `change` and `reset` never reach the document. Nothing is set up per table or per row, so rows a framework adds later work.
 */
import { adoptOwnSheet, optionOf } from '@verajs/components-utils';
import { sayRenamed, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { expand, isOpen, syncExpand } from './expand.js';
import { fire } from './fire.js';
import { watchTab } from './scroll.js';
import { reachable, selected, syncSelection } from './selection.js';
import { LOOK, SHEET } from './sheet.js';
import { sort } from './sort.js';
import { syncStacked } from './stacked.js';
import type { TableExpandDetail, TableSelectDetail, TableSortDetail } from './types.js';

export { expand } from './expand.js';
export { sort } from './sort.js';
export { syncSelection } from './selection.js';
export { syncStacked } from './stacked.js';
export type { TableExpandDetail, TableSelectDetail, TableSortDetail, TableSortDirection } from './types.js';

type Root = Document | ShadowRoot;

/** A root's key for "listening", holding the document it was adopted in: shared by every copy of this package, a `_$…$` name the minifier leaves alone. */
const LISTENING = '_$veraTableOn$';

/** On a table while its header's box presses the rows' own: their changes are read once, at the end. */
const PRESSING = '_$veraTablePressing$';

const ENABLED = ':not(:disabled,[aria-disabled="true"])';
/** What a press acts on: a header's sort button, and a body row's button for its detail rows. */
const PRESSED =
  `[data-vera-table]>thead>tr>th [data-vera-part="sort"]${ENABLED},` +
  `[data-vera-table]>tbody>tr:not([data-vera-part="detail"]) [data-vera-part="expand"]${ENABLED}`;

const onExpand = (event: Event, button: Element): void => {
  const row = button.closest('tr')!;
  const table = row.closest('table')!;
  /** One in a plain table inside a cell is the page's. */
  if (!table.matches('[data-vera-table]')) return;
  const detail: TableExpandDetail = { row, open: !isOpen(row) };
  const go = fire(table, 'beforetableexpand', detail, true);
  /** With nothing to open, the press is the page's: a link or a submit button still asks the server. */
  if (go && !expand(row, detail.open)) {
    if (__DEV__) warnOnce('table', '<tr>', 'table-expand-no-detail', __DEV__ && PROSE['table-expand-no-detail'](), row);
    return;
  }
  event.preventDefault();
  if (go) fire(table, 'tableexpand', detail);
};

const onClick = (event: Event): void => {
  const { ctrlKey, metaKey, shiftKey } = event as MouseEvent;
  /** A modified press is the page's, or a link's own (a new tab). */
  if (event.defaultPrevented || ctrlKey || metaKey || shiftKey) return;
  /** Along the path: a press may land in a shadow root inside the button (an icon's). */
  const button = event.composedPath().find((node) => (node as Node).nodeType === 1 && (node as Element).matches(PRESSED)) as Element | undefined;
  /** A press in a shadow root passes here too, and is that root's. */
  if (button === undefined || button.getRootNode() !== event.currentTarget) return;
  if (button.getAttribute('data-vera-part') === 'expand') return onExpand(event, button);
  const header = button.closest('th')!;
  const table = header.closest('table')!;
  const manual = optionOf(table, 'data-vera-sort') === 'manual';
  const detail: TableSortDetail = { header, direction: header.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending' };
  const go = fire(table, 'beforetablesort', detail, true);
  /** A submit button or a link sorts on the server with no script; it still does where the server is to sort, or where this cannot. */
  if (manual || (go && !sort(header, detail.direction))) return;
  event.preventDefault();
  if (go) fire(table, 'tablesort', detail);
};

const onChange = (event: Event): void => {
  const input = event.target as HTMLInputElement;
  const part = input.getAttribute('data-vera-part');
  if ((part !== 'row-check' && part !== 'all-check') || input.getRootNode() !== event.currentTarget) return;
  const table = input.closest('table');
  if (table === null || !table.matches('[data-vera-table]')) return;
  const holder = table as unknown as Record<string, unknown>;
  if (holder[PRESSING] === true) return;
  if (part === 'all-check') {
    const { checked } = input;
    holder[PRESSING] = true;
    /** Pressed, not written: the page hears each change, as for a user's press, and can cancel it. */
    for (const box of reachable(table)) if (box.checked !== checked) box.click();
    holder[PRESSING] = false;
  }
  syncSelection(table);
  fire(table, 'tableselect', { selected: selected(table) });
};

/** A header's checkbox and a row's expand button are read again as focus reaches them, so what is announced is true after rows changed unseen. */
const onFocus = (event: Event): void => {
  const control = event.target as Element;
  const part = control.getAttribute?.('data-vera-part');
  if (part !== 'all-check' && part !== 'expand') return;
  const table = control.closest('[data-vera-table]');
  if (table === null) return;
  if (part === 'all-check') return syncSelection(table);
  const row = control.closest('tr');
  if (row !== null) syncExpand(row);
};

const syncAll = (root: Root): void => {
  for (const table of root.querySelectorAll<HTMLTableElement>('[data-vera-table]')) {
    syncSelection(table);
    syncStacked(table);
  }
};

/** `reset` fires before the boxes change, so they are read a task later; the timer is one shot and nothing waits on it. */
const onReset = (event: Event): void => {
  const root = event.currentTarget as Root;
  ((root.ownerDocument ?? (root as Document)).defaultView ?? globalThis).setTimeout(() => syncAll(root), 0);
};

/** Adopts the look and listens in `root` (a document or a shadow root), once. */
export const adopt = (root: Root): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  /** `data-label` in a stacked table alone: in any other it is the page's own. */
  if (__DEV__) sayRenamed(root, 'table', [['[data-vera-table]', 'data-zebra'], ['[data-vera-table]', 'data-density'], ['[data-vera-table]', 'data-borders'], ['[data-vera-table]', 'data-sticky'], ['[data-vera-table]', 'data-stacked'], ['[data-vera-table]', 'data-sort'], ['[data-vera-table] :is(td,th)', 'data-numeric'], ['[data-vera-table] :is(td,th)', 'data-sort-value'], ['[data-vera-table][data-stacked] :is(td,th)', 'data-label', 'data-vera-cell-label'], ['[data-vera-table][data-vera-stacked] :is(td,th)', 'data-label', 'data-vera-cell-label']]);
  const doc = root.ownerDocument ?? (root as Document);
  const holder = root as unknown as Record<string, unknown>;
  if (holder[LISTENING] === doc) return;
  if (holder[LISTENING] === undefined) {
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('focusin', onFocus);
    root.addEventListener('reset', onReset);
  }
  /** A root whose host moved to another document hears that document's Tab from now on. */
  holder[LISTENING] = doc;
  watchTab(doc, root);
  /** `indeterminate` has no attribute, so a served table's header is set here: after the parser, and the browser's own restoring of the boxes. */
  const onReady = (): void => {
    if (doc.readyState !== 'complete') return;
    doc.removeEventListener('readystatechange', onReady);
    syncAll(root);
  };
  if (doc.readyState === 'complete') syncAll(root);
  else doc.addEventListener('readystatechange', onReady);
};

if (typeof document !== 'undefined') adopt(document);

declare global {
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    beforetablesort: CustomEvent<TableSortDetail>;
    tablesort: CustomEvent<TableSortDetail>;
    tableselect: CustomEvent<TableSelectDetail>;
    beforetableexpand: CustomEvent<TableExpandDetail>;
    tableexpand: CustomEvent<TableExpandDetail>;
  }
}
