/**
 * **@vera-components/image's look, one rule set**, keyed on its own mark (`data-vera-image`), never a bare element, at zero
 * specificity (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"` drops it.
 *
 * - **The placeholder is the box's background**, off once the image has loaded, so it never shows through a transparent picture.
 * - **A failed image is made transparent, not hidden**, and only where there is a fallback to see: its `alt` stays its name.
 *   With no fallback it is left alone, so the browser's own alt text shows.
 */
import { FG_MUTED, HOVER } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraImageLook$';

const on = (more = ''): string => `:where([data-vera-image]:not([data-vera-look="none"])${more})`;
const FALLBACK = '[data-vera-part="fallback"]';
const GONE = '[hidden]:not([hidden="until-found"])';

export const LOOK =
  `${on()}{position:relative;display:inline-block;max-inline-size:100%;vertical-align:middle}` +
  `${on(':not([data-vera-image="loaded"])')}{background:${HOVER} var(--vera-image-placeholder,none) center/cover no-repeat}` +
  `${on(' img')}{display:block;max-inline-size:100%;block-size:auto}` +
  `${on(`[data-vera-image="failed"]:has(${FALLBACK}) img:not(${FALLBACK} img)`)}{opacity:0}` +
  `${on(` ${FALLBACK}`)}{position:absolute;inset:0;display:grid;place-items:center;padding:.5em;background:${HOVER};color:${FG_MUTED};text-align:center}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  `${on(GONE)},${on(` img${GONE}`)},${on(` ${FALLBACK}${GONE}`)}{display:none}`;
