/**
 * **@vera-components/table: a look, sorting and row selection on the `<table>` you write, with no element of its own.**
 * Importing it installs the look and one listener set on the document; `adopt(root)` does the same for a shadow root, whose
 * `change` and `reset` never reach the document. Nothing is set up per table or per row, so rows a framework adds later work.
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { watchTab } from './scroll.js';
import { reachable, selected, syncSelection } from './selection.js';
import { LOOK, SHEET } from './sheet.js';
import { sort } from './sort.js';
import type { TableSelectDetail, TableSortDetail } from './types.js';

export { sort } from './sort.js';
export { syncSelection } from './selection.js';
export type { TableSelectDetail, TableSortDetail, TableSortDirection } from './types.js';

type Root = Document | ShadowRoot;

/** A root's key for "listening", holding the document it was adopted in: shared by every copy of this package, a `_$…$` name the minifier leaves alone. */
const LISTENING = '_$veraTableOn$';

/** On a table while its header's box presses the rows' own: their changes are read once, at the end. */
const PRESSING = '_$veraTablePressing$';

const SORT = '[data-vera-table]>thead>tr>th [data-vera-part="sort"]:not(:disabled,[aria-disabled="true"])';

/** An event of the table's own window, which is not always this module's. */
const fire = <K extends 'beforetablesort' | 'tablesort' | 'tableselect'>(table: Element, type: K, detail: GlobalEventHandlersEventMap[K]['detail'], cancelable = false): boolean => {
  const view = (table.ownerDocument.defaultView ?? globalThis) as typeof globalThis;
  return table.dispatchEvent(new view.CustomEvent(type, { detail, bubbles: true, cancelable }));
};

const onClick = (event: Event): void => {
  const { ctrlKey, metaKey, shiftKey } = event as MouseEvent;
  /** A modified press is the page's, or a link's own (a new tab). */
  if (event.defaultPrevented || ctrlKey || metaKey || shiftKey) return;
  /** Along the path: a press may land in a shadow root inside the button (an icon's). */
  const button = event.composedPath().find((node) => (node as Node).nodeType === 1 && (node as Element).matches(SORT)) as Element | undefined;
  /** A press in a shadow root passes here too, and is that root's. */
  if (button === undefined || button.getRootNode() !== event.currentTarget) return;
  const header = button.closest('th')!;
  const table = header.closest('table')!;
  const manual = table.getAttribute('data-sort') === 'manual';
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

/** A header's checkbox is read again as focus reaches it, so what is announced is true after rows changed unseen. */
const onFocus = (event: Event): void => {
  const input = event.target as Element;
  const table = input.getAttribute?.('data-vera-part') === 'all-check' ? input.closest('[data-vera-table]') : null;
  if (table !== null) syncSelection(table);
};

const syncAll = (root: Root): void => {
  for (const table of root.querySelectorAll('[data-vera-table]')) syncSelection(table);
};

/** `reset` fires before the boxes change, so they are read a task later; the timer is one shot and nothing waits on it. */
const onReset = (event: Event): void => {
  const root = event.currentTarget as Root;
  ((root.ownerDocument ?? (root as Document)).defaultView ?? globalThis).setTimeout(() => syncAll(root), 0);
};

/** Adopts the look and listens in `root` (a document or a shadow root), once. */
export const adopt = (root: Root): void => {
  adoptOwnSheet(root, SHEET, LOOK);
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
  }
}
