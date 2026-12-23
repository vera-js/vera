/**
 * **<vera-signature-pad>'s look**, adopted into the host's own root, keyed on the element's own marks (never the tag, so `defineAs`
 * looks the same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 *
 * - **What drawing needs is kept under `data-vera-look="none"`**: the pad's box, and `touch-action`, on the pad only, so the rest of
 *   the page still scrolls under a finger.
 * - **The ink is the text's color** (`currentColor`), so it follows the scheme, forced colors and a print.
 */
import { BORDER_CONTROL, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraSignaturePadLook$';

const PAD = '[data-vera-part="pad"]';

export const LOOK =
  `:where([data-vera-signature-pad]:not([data-vera-look="none"]) ${PAD}){margin-block:8px;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE}}` +
  /** From here on, what holds with the look off too. */
  `:where([data-vera-signature-pad] ${PAD}){display:block;box-sizing:border-box;inline-size:100%;max-inline-size:500px;touch-action:none;user-select:none;-webkit-user-select:none;cursor:crosshair}` +
  `:where([data-vera-signature-pad] ${PAD}>svg){display:block;inline-size:100%;aspect-ratio:5/2;fill:currentColor;overflow:hidden}` +
  `:where([data-vera-signature-pad]:disabled ${PAD}){cursor:default;opacity:.5}` +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([data-vera-signature-pad] ${PAD}[hidden]:not([hidden="until-found"])){display:none}`;
