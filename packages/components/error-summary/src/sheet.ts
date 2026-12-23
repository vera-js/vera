/**
 * **The error summary's look, one rule set**, on the container the author writes (`data-vera-error-summary`).
 *
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. `data-vera-look="none"` on it
 *   drops the look.
 * - No rule sets `display` on the container, so its `hidden` hides it. The list keeps its bullets, and with them its role.
 * - **The ring is on `:focus`**, not `:focus-visible`: a script moves focus here after a press of the pointer too, and where
 *   it went must be seen.
 */
import { DANGER, FG, FOCUS, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraErrorSummaryLook$';

const at = (inside = ''): string => `:where([data-vera-error-summary]:not([data-vera-look="none"])${inside})`;
const LIST = ' :is(ul,ol)';

export const LOOK =
  `${at()}{box-sizing:border-box;padding:1em;border:2px solid ${DANGER};border-radius:${RADIUS};background:${SURFACE};color:${FG}}` +
  `${at(':focus')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${at('>:is(h1,h2,h3,h4,h5,h6)')}{margin:0 0 .5em;font-size:1.125em}` +
  `${at(LIST)}{margin:0;padding:0;padding-inline-start:1.25em}` +
  `${at(`${LIST}>li>a`)}{display:inline-block;box-sizing:border-box;min-block-size:24px;padding-block:.125em;color:${DANGER};font-weight:600;text-underline-offset:.2em}` +
  `${at(`${LIST}>li>a:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:1px}`;
