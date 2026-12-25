/**
 * **@vera-components/badge: a look on the native element you write, with no element of its own.** Importing it adopts the sheet once
 * into the document (its one side effect); `adopt(root)` adopts it into a shadow root, once however often it is
 * called. Nothing happens where there is no document (a server) or no constructable sheets.
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { sayRenamed } from '@verajs/shared-utils';
import { LOOK, SHEET } from './sheet.js';

/** Adopts the look into `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  if (__DEV__) sayRenamed(root, 'badge', [['[data-vera-badge]', 'data-vera-badge-variant', 'data-vera-appearance="filled" (or "outlined")']]);
};

if (typeof document !== 'undefined') adopt(document);
