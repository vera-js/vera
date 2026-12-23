/**
 * **The resizer's sheet**: the bar's look, and a collapsed target with no box. Zero specificity, so a page's rule wins: in a document any in no layer, in a
 * shadow root any with a weight, but for the collapsed one: `hidden="until-found"` keeps the element's place, and a page's `display` or width would too.
 */
import { BORDER, FOCUS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraResizerLook$';

const bar = (more = ''): string => `:where([data-vera-resizer]${more})`;
const look = (more = ''): string => bar(`:not([data-vera-look="none"],[data-vera-look="none"] *)${more}`);
/** A vertical line changes the width. With no `aria-orientation` a separator is a horizontal one. */
const WIDE = '[aria-orientation="vertical"]';
const TALL = `:not(${WIDE})`;

export const LOOK =
  `${look()}{box-sizing:content-box;background:${BORDER} content-box;outline:none}` +
  `${look(WIDE)}{inline-size:1px;padding:0 3px}` +
  `${look(TALL)}{block-size:1px;padding:3px 0}` +
  `${look(':focus-visible')}{background-color:${FOCUS};outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `@media (pointer:coarse){${look(WIDE)}{padding:0 11px}${look(TALL)}{padding:11px 0}}` +
  `@media (forced-colors:active){${look()}{background-color:CanvasText}${look(':focus-visible')}{background-color:Highlight;outline-color:Highlight}}` +
  /** From here on, what holds with the look off too. */
  `${bar()}{flex:none;touch-action:none;user-select:none;-webkit-user-select:none}` +
  `${bar(WIDE)}{cursor:col-resize}` +
  `${bar(TALL)}{cursor:row-resize}` +
  `${look('[aria-disabled="true"]')}{cursor:default}`;

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  /** A split view's panes carry the mark too, and are laid out by it. */
  '[data-vera-collapsed][hidden]:not([data-vera-pane]){flex:0 0 0!important;min-width:0!important;min-height:0!important;width:0!important;height:0!important;padding:0!important;border:0!important;margin:0!important;overflow:hidden!important}' +
  /**
   * Out of reach of Tab and of a reader, whatever the page says of its `display`. The first is for an engine without `until-found`: no engine we
   * test on is one, so no row reads it.
   */
  '[data-vera-collapsed][hidden]:not([data-vera-pane],[hidden="until-found"]){display:none!important}[data-vera-collapsed][hidden="until-found"]:not([data-vera-pane]){content-visibility:hidden!important}';
