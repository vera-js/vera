/**
 * **The `./look` entry: <vera-checkbox>'s look on a plain input, with no element.** The look keys on the input's own mark,
 * so `<input type="checkbox" data-vera-checkbox>` takes it wherever the sheet is adopted. `adopt(root)` adopts it into a
 * document or a shadow root, once however often it is called (the root holds its sheet, under the key the element
 * uses, so a page with both adopts it once). Nothing happens where there is no document (a server) or no
 * constructable sheets.
 *
 * Importing adopts nothing: a component's `sideEffects` lists only its registering entry, so a bundler would drop a
 * bare import of this one, and the look with it. Call `adopt(document)` for the page.
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { CHECKBOX_LOOK, CHECKBOX_SHEET } from './checkbox/sheet.js';

/** Adopts the look into `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => adoptOwnSheet(root, CHECKBOX_SHEET, CHECKBOX_LOOK);
