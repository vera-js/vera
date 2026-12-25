/**
 * **@vera-components/table/resize: columns resized by a handle you write in their header.** An entry of its own: the main one
 * knows nothing of it, so a page without it has no byte, listener or rule for it. Importing it adopts its sheet into the document
 * and listens there for handles; `adopt(root)` does both for a shadow root, once however often it is called. It needs nothing of
 * the main entry but the look, which that one adopts. Nothing happens where there is no document (a server).
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { sayRenamed } from '@verajs/shared-utils';
import { listen } from './resize/handle.js';
import { LOOK, SHEET } from './resize/sheet.js';
import type { TableResizeDetail } from './types.js';

export type { TableResizeDetail } from './types.js';

/** Adopts the handle's sheet into `root` (a document or a shadow root) and listens there for handles, once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  if (__DEV__) sayRenamed(root, 'table', [['[data-vera-part="resize"]', 'data-value-text']]);
  listen(root);
};

if (typeof document !== 'undefined') adopt(document);

declare global {
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    beforetableresize: CustomEvent<TableResizeDetail>;
    tableresize: CustomEvent<TableResizeDetail>;
  }
}
