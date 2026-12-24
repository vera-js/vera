/**
 * **The `./plain` entry: your own `<table data-vera-data-grid>` gone through by the arrow keys and edited in place, with no element of ours and no core.** The look is `data-grid.css`,
 * which the page links. Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptGrids } from './data-grid/mark.js';

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => void adoptGrids(root);

if (typeof document !== 'undefined') adopt(document);
