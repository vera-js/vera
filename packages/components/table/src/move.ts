/**
 * **@vera-components/table/move: columns put in another order by a drag of their header, or by Shift and an arrow.** An entry of its own, as
 * `./resize` is: the main one knows nothing of it. Importing it adopts its sheet into the document and listens there; `adopt(root)` does
 * both for a shadow root, once however often it is called. `moveColumn` moves one from a script, and `sayColumn` says where one is, for a page
 * whose framework moved it.
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { sayRenamed } from '@verajs/shared-utils';
import { listen } from './move/header.js';
import { LOOK, SHEET } from './move/sheet.js';
import type { TableColumnMoveDetail } from './types.js';

export { moveColumn, sayColumn } from './move/order.js';
export type { TableColumnMoveDetail } from './types.js';

/** Adopts the sheet into `root` (a document or a shadow root) and listens there for headers, once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  if (__DEV__) sayRenamed(root, 'table', [['[data-vera-table] th', 'data-movable'], ['[data-vera-table]', 'data-moved-message']]);
  listen(root);
};

if (typeof document !== 'undefined') adopt(document);

declare global {
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    beforetablecolumnmove: CustomEvent<TableColumnMoveDetail>;
    tablecolumnmove: CustomEvent<TableColumnMoveDetail>;
  }
}
