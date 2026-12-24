/**
 * **<vera-toast>'s sheet, adopted by the element into the root it renders in** (`adoptOwnSheet`).
 *
 * - **Keyed on marks the element writes** (`data-vera-toast` on the region, `data-vera-toast-state` on each toast), never
 *   the tag, at zero specificity (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. The one exception is a
 *   waiting or closed toast: it is `display:none !important`, since an author's `display:flex` would keep it on screen.
 * - **The region is a popover**: `:popover-open` alone gives it a box (an author-origin `display` beats the UA's closed
 *   rule), and it takes no pointer itself, so the page beside its toasts stays clickable.
 * - **Entry motion needs `data-vera-entering`**, which the element takes off when the motion ends: hiding and showing
 *   the region again (above a modal) renders every toast anew, and without the mark each would enter again.
 * - `data-vera-look="none"` on the region drops the look and keeps the layout and the state rules.
 */
import { BORDER, DANGER, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SHADOW, SUCCESS, SURFACE, WARNING } from '@verajs/components-utils';
import { REGION, RULES as WORKS, TOAST } from './sheet.structure.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraToastLook$';

const LOOK_ON = `${REGION}:not([data-vera-look="none"])>${TOAST}`;
/** Where the motion runs: the look on, and no `data-vera-motion="none"` on the region or around it (the look stays, the motion goes). */
const MOVES = `${REGION}:not([data-vera-look="none"]):not([data-vera-motion="none"],[data-vera-motion="none"] *)>${TOAST}`;
const CONTROL = ':where([data-vera-part="action"],[data-vera-part="close"])';

/** The motion's time and curve, each a public property: `--vera-toast-duration`, `--vera-toast-easing`. */
const TIME = 'var(--vera-toast-duration,.2s)';
const MOTION = `${TIME} var(--vera-toast-easing,ease)`;

export const RULES =
  `:where(${LOOK_ON}:not([hidden])){--_vera-toast-edge:${BORDER};display:flex;align-items:center;gap:.75em;box-sizing:border-box;` +
  `min-block-size:3rem;margin-block:.25rem;padding:.625em .75em;border:1px solid ${BORDER};` +
  `border-inline-start:4px solid var(--vera-toast-accent,var(--_vera-toast-edge));border-radius:${RADIUS};background:${SURFACE};color:${FG};` +
  `box-shadow:${SHADOW};overflow-wrap:anywhere}` +
  `:where(${LOOK_ON}[data-variant="success"]){--_vera-toast-edge:${SUCCESS}}` +
  `:where(${LOOK_ON}[data-variant="warning"]){--_vera-toast-edge:${WARNING}}` +
  `:where(${LOOK_ON}[data-variant="danger"]){--_vera-toast-edge:${DANGER}}` +
  `:where(${LOOK_ON})>:where([data-vera-part="message"]){flex:1;min-inline-size:0}` +
  `:where(${LOOK_ON}) ${CONTROL}{flex:none;box-sizing:border-box;min-inline-size:24px;min-block-size:24px;padding:.25em .5em;` +
  `border:1px solid transparent;border-radius:${RADIUS};background:none;color:inherit;font:inherit;cursor:pointer}` +
  `:where(${LOOK_ON}) :where([data-vera-part="action"]){border-color:${BORDER};font-weight:500}` +
  `:where(${LOOK_ON}) :where([data-vera-part="close"]){color:${FG_MUTED}}` +
  `:where(${LOOK_ON}) ${CONTROL}:where(:hover){background:${HOVER}}` +
  `:where(${LOOK_ON}) ${CONTROL}:where(:focus-visible){outline:2px solid ${FOCUS};outline-offset:1px}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `:where(${MOVES}){--_vera-toast-moves:1;transition:opacity ${MOTION},translate ${MOTION}}` +
  `:where(${MOVES}[data-vera-toast-state="leaving"]){opacity:0;translate:var(--_vera-toast-out);overflow:hidden;` +
  `animation:vera-toast-collapse ${MOTION} ${TIME} both}` +
  '@keyframes vera-toast-collapse{from{block-size:var(--_vera-toast-height)}' +
  'to{block-size:0;min-block-size:0;margin-block:0;padding-block:0;border-block-width:0}}' +
  `@starting-style{:where(${MOVES}[data-vera-entering]){opacity:0;translate:0 .5rem}` +
  `:where(${REGION}[placement^="top"]:not([data-vera-look="none"]):not([data-vera-motion="none"],[data-vera-motion="none"] *)>${TOAST}[data-vera-entering]){translate:0 -.5rem}}}` +
  `@media (forced-colors:active){:where(${LOOK_ON}){border-color:CanvasText}}` +
  /** Last: what holds with the look off too, so that a rule that hides wins over a display of the look. */
  WORKS;

export { IMPORTANT } from './sheet.structure.js';
