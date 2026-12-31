/**
 * **@vera-components/image: a placeholder and a fallback for the image you write, with no element of its own.** Importing it
 * adopts the sheet into the document and listens there once for `load` and `error`, which do not bubble but are captured
 * (its one side effect): nothing is set up per image, so images can be added, swapped and served. `adopt(root)` does the same
 * in a shadow root, and called again reads its images again. Nothing happens where there is no document (a server).
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { listen, read } from './settle.js';
import { LOOK, SHEET } from './sheet.js';

/** Adopts the look into `root` (a document or a shadow root) and listens there, once, then reads the images already there. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  listen(root);
  read(root);
};

if (typeof document !== 'undefined') adopt(document);
