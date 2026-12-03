/**
 * **@vera-components/resizer: a bar you write, which resizes the element before it or one it names, with no element of its own.**
 * Importing it adopts the sheet into the document and listens there for bars (its side effects, once); `adopt(root)`
 * does both for a shadow root, once however often it is called. Nothing happens where there is no document (a server).
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { listen } from './resizer.js';
import { LOOK, SHEET } from './sheet.js';

export type { ResizerReason, ResizerResizeDetail } from './resizer.js';

/** Adopts the look into `root` (a document or a shadow root) and listens there for bars, once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  listen(root);
};

if (typeof document !== 'undefined') adopt(document);
