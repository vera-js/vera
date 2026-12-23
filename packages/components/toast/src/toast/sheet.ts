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

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraToastLook$';

const REGION = '[data-vera-toast]';
const TOAST = '[data-vera-toast-state]';
const LOOK_ON = `${REGION}:not([data-vera-look="none"])>${TOAST}`;
/** Where the motion runs: the look on, and no `data-vera-motion="none"` on the region or around it (the look stays, the motion goes). */
const MOVES = `${REGION}:not([data-vera-look="none"]):not([data-vera-motion="none"],[data-vera-motion="none"] *)>${TOAST}`;
const CONTROL = ':where([data-vera-part="action"],[data-vera-part="close"])';

/** The motion's time and curve, each a public property: `--vera-toast-duration`, `--vera-toast-easing`. */
const TIME = 'var(--vera-toast-duration,.2s)';
const MOTION = `${TIME} var(--vera-toast-easing,ease)`;
/** How far a leaving toast travels toward its stack's own edge: its own width (or height) by default. */
const FAR = 'var(--vera-toast-distance,100%)';

/** The distance from one edge of the screen, outside its unsafe area. */
const edge = (side: 'top' | 'bottom' | 'left' | 'right'): string => `max(1rem,env(safe-area-inset-${side},0px))`;

export const LOOK =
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
  /** From here on, what holds with the look off too. */
  `:where(${REGION}:popover-open){display:flex;flex-direction:column;position:fixed;inset:auto;margin:0;padding:0;border:0;` +
  'background:none;color:inherit;overflow:visible;box-sizing:border-box;pointer-events:none;outline-offset:4px;' +
  `inline-size:min(24rem,calc(100vw - 2rem));inset-block-end:${edge('bottom')};inset-inline-end:${edge('right')}}` +
  `:where(${REGION}:focus-visible){outline:2px solid ${FOCUS}}` +
  `:where(${REGION}[placement^="top"]:popover-open){inset-block:${edge('top')} auto;flex-direction:column-reverse}` +
  `:where(${REGION}[placement$="start"]:popover-open){inset-inline:${edge('left')} auto}` +
  `:where(${REGION}:is([placement="top"],[placement="bottom"]):popover-open){inset-inline:0;margin-inline:auto}` +
  `:where(${REGION}>${TOAST}){pointer-events:auto;flex:none;touch-action:pan-y}` +
  /**
   * A leaving toast goes out toward its stack's own edge, then gives back its height, so the toasts beside it close the
   * gap by layout: a bottom stack drops down, a top stack falls up. The end corner goes right (left right to left), the
   * start corner the other way, a centered stack off its own edge. The height is the element's one measurement, at close
   * (`--_vera-toast-height`): a height of auto is not animated by every engine served.
   */
  `:where(${REGION}){--_vera-toast-out:${FAR} 0}` +
  `:where(${REGION}:dir(rtl)),:where(${REGION}[placement$="start"]){--_vera-toast-out:calc(-1*${FAR}) 0}` +
  `:where(${REGION}[placement$="start"]:dir(rtl)){--_vera-toast-out:${FAR} 0}` +
  `:where(${REGION}[placement="bottom"]){--_vera-toast-out:0 ${FAR}}` +
  `:where(${REGION}[placement="top"]){--_vera-toast-out:0 calc(-1*${FAR})}`;

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  `${REGION}>${TOAST}:is([data-vera-toast-state="waiting"],[data-vera-toast-state="closed"]){display:none!important}`;
