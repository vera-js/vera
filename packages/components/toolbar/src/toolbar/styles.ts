/**
 * **`<vera-toolbar>`'s sheet**, adopted by the element into its root (`adoptOwnSheet`). Every rule is keyed on our mark
 * on the host (`[data-vera-toolbar]`) and the roles the element writes, and is zero specificity, so a page's rule wins: in a document any in no layer, in a
 * shadow root any with a weight; `data-vera-look="none"` on the host drops the look.
 *
 * The host is a wrapping flex row (a column when vertical) with a small gap, so the author's own controls keep their
 * own look. A separator is a 1px line across the axis. A pressed toggle and a checked radio are filled with the hover
 * color, so state shows without the author styling it; forced colors use `Highlight`. No glyph is drawn: a non-ASCII
 * character in `content` costs every engine a font fallback on first render.
 *
 * The rules on `OUT` and `ROW` are how the More button works (`overflow.ts`), not its look, so they hold with the look off.
 */
import { BORDER, HOVER, SHOWN } from '@verajs/components-utils';

export const SHEET = '_$veraToolbar$';

/** On a child of the toolbar that is behind the More button, and on the button while nothing is. */
export const OUT = 'data-vera-toolbar-out';
/** On a toolbar with a More button: `closed` (one line), `open` (it wraps), or `measure`, only while it is read. */
export const ROW = 'data-vera-toolbar-row';

const HOST = ':where([data-vera-toolbar]:not([data-vera-look="none"]))';
const VERTICAL = ':where([data-vera-toolbar][aria-orientation="vertical"]:not([data-vera-look="none"]))';

export const LOOK =
  `:where([data-vera-toolbar]:not([data-vera-look="none"])${SHOWN}){display:flex;flex-wrap:wrap;align-items:center;gap:4px}` +
  `${VERTICAL}{flex-direction:column;flex-wrap:nowrap;align-items:stretch}` +
  `${HOST} :where([role="separator"]){align-self:stretch;margin:0 2px;border:none;inline-size:1px;block-size:auto;background:${BORDER}}` +
  `${VERTICAL} :where([role="separator"]){margin:2px 0;inline-size:auto;block-size:1px}` +
  `${HOST} :where(:is([role="radiogroup"],[role="group"])${SHOWN}){display:flex;gap:inherit}` +
  `${HOST} :where([aria-pressed="true"],[role="radio"][aria-checked="true"]){background:${HOVER}}` +
  '@media (forced-colors:active){' +
  /** Out of forcing, or the engine paints a plate of Canvas behind the text, and HighlightText is not for Canvas: black on black in one theme. */
  `${HOST} :where([aria-pressed="true"],[role="radio"][aria-checked="true"]){forced-color-adjust:none;background:Highlight;color:HighlightText}` +
  `${HOST} :where([role="separator"]){background:CanvasText}}` +
  /* From here on, what holds with the look off too. */
  /** With the look off the element would be inline, which has no width to fit a row in. */
  `:where([data-vera-toolbar][data-vera-look="none"][${ROW}]${SHOWN}){display:block}` +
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
