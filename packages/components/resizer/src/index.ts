/**
 * **@vera-components/resizer: a bar you write, which resizes the element before it or one it names, with no element of its own.**
 * Importing it adopts the sheet into the document and listens there for bars (its side effects, once); `adopt(root)`
 * does both for a shadow root, once however often it is called. Nothing happens where there is no document (a server).
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { sayRenamed } from '@verajs/shared-utils';
import { listen } from './resizer.js';
import { IMPORTANT, LOOK, SHEET } from './sheet.js';
import type { ResizerResizeDetail } from './types.js';
export type { ResizerReason, ResizerResizeDetail } from './types.js';

/** Adopts the look into `root` (a document or a shadow root) and listens there for bars, once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK, IMPORTANT);
  if (__DEV__) sayRenamed(root, 'resizer', [['[data-vera-resizer]', 'data-collapsed-text'], ['[data-vera-resizer]', 'data-value-text']]);
  listen(root);
};

if (typeof document !== 'undefined') adopt(document);

declare global {
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    resizerresize: CustomEvent<ResizerResizeDetail>;
  }
}
