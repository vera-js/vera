/**
 * **<vera-toolbar> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too:
 * the row folded behind the More button, with the one display that gives it a width.
 * `styles.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
import { SHOWN } from '@verajs/components-utils';

export const SHEET = '_$veraToolbarStructure$';

/** On a child of the toolbar that is behind the More button, and on the button while nothing is. */
export const OUT = 'data-vera-toolbar-out';
/** On a toolbar with a More button: `closed` (one line), `open` (it wraps), or `measure`, only while it is read. */
export const ROW = 'data-vera-toolbar-row';

export const RULES =
  /**
   * With no look the element would be inline, which has no width to fit a row in. In a layer inside ours, so the look's flex wins wherever this
   * stands: beside a linked `toolbar.css`, `./structure` adopts it after the look. Named inside `vera`, because a sheet adopted in a shadow root
   * has no `vera` around it: a layer of its own would be declared after the linked file's, and win.
   */
  `@layer vera.vera-works{:where([data-vera-toolbar][${ROW}]${SHOWN}){display:block}}` +
  /** Closed is one line even where a fraction of a pixel would wrap it. */
  `:where([data-vera-toolbar][${ROW}="closed"]){flex-wrap:nowrap}`;

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  /**
   * Everything on one line at its own size, in the width the toolbar is given. Two levels, since a child may be a wrapper with no box.
   * No transition: a page's `transition: all` would answer with the old value.
   */
  `[${ROW}="measure"]{flex-wrap:nowrap!important;white-space:nowrap!important;min-inline-size:0!important;transition:none!important}` +
  `[${ROW}="measure"]>*,[${ROW}="measure"]>*>*{flex-shrink:0!important;transition:none!important}` +
  /** `!important`: a page's own `display` on a control would keep it in the row. A child moved out of the toolbar shows at once. */
  `[data-vera-toolbar]>[${OUT}]{display:none!important}`;
