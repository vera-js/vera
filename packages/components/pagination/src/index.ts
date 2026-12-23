/**
 * **@vera-components/pagination: a look on the native element you write, with no element of its own.** Importing it adopts the sheet once
 * into the document (its one side effect); `adopt(root)` adopts it into a shadow root, once however often it is
 * called. Nothing happens where there is no document (a server) or no constructable sheets.
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { LOOK, SHEET, WORKS } from './sheet.js';

export { pageFrom, pageHolding, pages } from './pages.js';

/** Adopts the look into `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => adoptOwnSheet(root, SHEET, LOOK, WORKS);

if (typeof document !== 'undefined') adopt(document);
