/**
 * **<vera-repeater>'s look**, adopted into the host's own root, keyed on the element's own mark (never the tag, so `defineAs` looks
 * the same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. The rows, fields and buttons
 * keep the page's own look: only a row that is given focus shows it.
 */
import { FOCUS } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraRepeaterLook$';

const HOST = '[data-vera-repeater]:not([data-vera-look="none"])';

export const RULES =
  `:where(${HOST}){display:block}` +
  `:where(${HOST} [tabindex="-1"]:focus-visible){outline:2px solid ${FOCUS};outline-offset:2px}` +
  /** Last: what holds with the look off too, so that a rule that hides wins over a display of the look. */
  WORKS;
