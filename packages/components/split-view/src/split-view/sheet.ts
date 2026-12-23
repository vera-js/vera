/**
 * **The sheet of `<vera-split-view>`**, zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight, in a
 * media query too. Each pane's own `flex` is inline, and does nothing where the page makes the view a block. The layout stays under `data-vera-look="none"`;
 * the look is the bars'.
 */
import { BORDER, FOCUS, SHOWN } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraSplitView$';

const STACKED = ':where([data-vera-split-view][orientation="vertical"])';
/** The bars are the host's children, and so is a nested view's own host. */
const bar = (more = ''): string => `:where([data-vera-split-view]>[data-vera-part="divider"]${more})`;
const look = (more = ''): string => `:where([data-vera-split-view]:not([data-vera-look="none"])>[data-vera-part="divider"]${more})`;
const WIDE = '[aria-orientation="vertical"]';
const TALL = '[aria-orientation="horizontal"]';

export const LOOK =
  `${look()}{box-sizing:content-box;background:${BORDER} content-box;outline:none}` +
  `${look(WIDE)}{inline-size:1px;padding:0 3px}` +
  `${look(TALL)}{block-size:1px;padding:3px 0}` +
  `${look(':focus-visible')}{background-color:${FOCUS};outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `@media (pointer:coarse){${look(WIDE)}{padding:0 11px}${look(TALL)}{padding:11px 0}}` +
  `@media (forced-colors:active){${look()}{background-color:CanvasText}${look(':focus-visible')}{background-color:Highlight;outline-color:Highlight}}` +
  /** From here on, what holds with the look off too. */
  /** Not a grid: in a drag one pane's size is written and the next takes what is left, and a grid has no such pane. The numbers are at `follow`. */
  `:where([data-vera-split-view]${SHOWN}){display:flex;min-inline-size:0;min-block-size:0}` +
  `${STACKED}{flex-direction:column}` +
  ':where([data-vera-pane]){min-inline-size:0;min-block-size:0;overflow:auto}' +
  /** Every size here is the whole box's. */
  '[data-vera-pane]{box-sizing:border-box}' +
  `${bar()}{flex:none;touch-action:none;user-select:none;-webkit-user-select:none}` +
  `${bar(WIDE)}{cursor:col-resize}` +
  `${bar(TALL)}{cursor:row-resize}` +
  `${bar('[hidden]')}{display:none}` +
  `${look('[aria-disabled="true"]')}{cursor:default}`;

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  '[data-vera-pane][data-vera-shut]{min-width:0!important;min-height:0!important}' +
  `[data-vera-pane][data-vera-shut="all"]:where(${SHOWN}){display:block!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important}` +
  /** Out of reach of Tab and of a reader. Find-in-page does not look in what is `visibility: hidden`, so that is only where it is not asked. */
  '[data-vera-shut="all"][hidden="until-found"]{content-visibility:hidden!important}[data-vera-shut="all"]:not([hidden="until-found"]){visibility:hidden!important}';
