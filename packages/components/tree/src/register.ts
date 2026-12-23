/**
 * **The `.` entry: registers <vera-tree>.** The guard runs before core's `define`: a tag another copy already holds
 * is left to it, with a development warning, so two copies on one page never throw the app down.
 */
import { define } from '@verajs/core';
import { diagnostic, SHARED } from '@verajs/shared-utils';
import { options, setup } from './element.js';
import type { TreeToggleDetail } from './element.js';
import type { TreeSelectDetail, TreeLoadDetail, TreeRenameDetail, TreeRenameEndDetail, TreeMoveDetail, TreeFilesDetail, TreeDropDetail } from './types.js';

/** A tag the `./form` entry holds is the same tree, as a field: standing down to it is the order its README asks for, not a second copy. */
if (!customElements.get(options.tag) || (__DEV__ && (customElements.get(options.tag) as unknown as Record<symbol, unknown>)[Symbol.for('vera.hot')] === true)) define(options, setup);
else if (__DEV__ && typeof console !== 'undefined' && !(customElements.get(options.tag) as { formAssociated?: boolean }).formAssociated)
  console.warn(diagnostic('tree', `<${options.tag}>`, 'defined-twice', __DEV__ && SHARED.definedTwice('@vera-components/tree', 'element')));

/** The class that serves the tag: the registered one, so `instanceof` tells the truth under a stand-down and under hot. */
export const element = customElements.get(options.tag);

declare global {
  /**
   * Types `document.createElement('vera-tree')`, `querySelector` and a TSX element's handlers (`e.currentTarget`).
   * Under a stand-down (another copy already holds the tag) the type is still this copy's; the two can differ by a version.
   */
  // eslint-disable-next-line no-restricted-syntax -- HTMLElementTagNameMap is the DOM library's interface; only an interface merges into it
  interface HTMLElementTagNameMap {
    'vera-tree': Parameters<typeof setup>[0];
  }
  /** Types these events for `addEventListener` on an element, the document or the window, and for a TSX handler. */
  // eslint-disable-next-line no-restricted-syntax -- GlobalEventHandlersEventMap is the DOM library's interface; only an interface merges into it
  interface GlobalEventHandlersEventMap {
    treetoggle: CustomEvent<TreeToggleDetail>;
    beforetreeselect: CustomEvent<TreeSelectDetail>;
    treeselect: CustomEvent<TreeSelectDetail>;
    treeload: CustomEvent<TreeLoadDetail>;
    beforetreerename: CustomEvent<TreeRenameDetail>;
    treerename: CustomEvent<TreeRenameDetail>;
    treerenameend: CustomEvent<TreeRenameEndDetail>;
    beforetreemove: CustomEvent<TreeMoveDetail>;
    treemove: CustomEvent<TreeMoveDetail>;
    treefiles: CustomEvent<TreeFilesDetail>;
    treedrop: CustomEvent<TreeDropDetail>;
  }
}
