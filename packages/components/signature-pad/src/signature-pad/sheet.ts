/**
 * **<vera-signature-pad>'s look**, adopted into the host's own root, keyed on the element's own marks (never the tag, so `defineAs`
 * looks the same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 *
 * - **What drawing needs is kept under `data-vera-look="none"`**: the pad's box, and `touch-action`, on the pad only, so the rest of
 *   the page still scrolls under a finger.
 * - **The ink is the text's color** (`currentColor`), so it follows the scheme, forced colors and a print.
 */
import { BORDER_CONTROL, RADIUS, SURFACE } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraSignaturePadLook$';

const PAD = '[data-vera-part="pad"]';

export const RULES =
  `:where([data-vera-signature-pad]:not([data-vera-look="none"]) ${PAD}){margin-block:8px;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE}}` +
  /** Last: what holds with the look off too, so that a rule that hides wins over a display of the look. */
  WORKS;
