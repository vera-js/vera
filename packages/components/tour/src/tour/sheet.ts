/**
 * **<vera-tour>'s look**, adopted into the host's own root, and the outline into a target's root too. Keyed on the element's own
 * marks (never the tag, so `defineAs` looks the same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any
 * with a weight.
 *
 * The target is outlined where it is, so the mark follows it through a scroll with no measuring and nothing over the page. While the
 * target is focused the outline is the engine's own ring: ours would replace it, since any author rule wins over the engine's.
 */
import { ACCENT, BORDER, FG, FOCUS, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';

/** The roots' keys for the rules (`adoptOwnSheet`), `_$…$` names the minifier leaves alone. */
export const SHEET = '_$veraTourLook$';
export const TARGET_SHEET = '_$veraTourTarget$';

const HOST = '[data-vera-tour]:not([data-vera-look="none"])';
const PANEL = `${HOST}>[data-vera-part="panel"]`;

export const TARGET_LOOK = `:where([data-vera-tour-target]:not(:focus-visible)){outline:3px solid ${ACCENT};outline-offset:3px}`;

export const LOOK =
  `:where(${HOST}){display:block}` +
  `:where(${PANEL}){box-sizing:border-box;max-inline-size:min(22rem,calc(100vi - 16px));max-block-size:calc(100vb - 16px);overflow:auto;padding:16px;` +
  `color:${FG};background:${SURFACE};border:1px solid ${BORDER};border-radius:${RADIUS};box-shadow:${SHADOW}}` +
  `:where(${PANEL} [data-vera-tour-focus]:focus-visible){outline:2px solid ${FOCUS};outline-offset:2px}` +
  /** From here on, what holds with the look off too. */
  /** The link is the way there for a reader of the list; in the step, the target is in view, with the look off too. */
  ':where([data-vera-tour]>[data-vera-part="panel"] [data-vera-part="target"]){display:none}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-tour][hidden]:not([hidden="until-found"])){display:none}';
