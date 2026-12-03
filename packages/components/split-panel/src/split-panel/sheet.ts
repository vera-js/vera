/**
 * **The sheet of `<vera-split-panel>`**, zero specificity, so a page's own rule wins, in a media query too. Each pane's own `flex` is
 * inline, and does nothing where the page makes the panel a block. The layout stays under `data-vera-look="none"`; the look is the bars'.
 */
import { BORDER, FOCUS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraSplitPanel$';

const HOST = ':where([data-vera-split-panel])';
const STACKED = ':where([data-vera-split-panel][orientation="vertical"])';
/** The bars are the host's children, and so is a nested panel's own host. */
const bar = (more = ''): string => `:where([data-vera-split-panel]>[data-vera-part="divider"]${more})`;
const look = (more = ''): string => `:where([data-vera-split-panel]:not([data-vera-look="none"])>[data-vera-part="divider"]${more})`;
const WIDE = '[aria-orientation="vertical"]';
const TALL = '[aria-orientation="horizontal"]';

export const LOOK =
  /** Not a grid: Firefox lays a pane whose own size was not written out for less, which a grid cannot have (13.1 ms against 9.4 beside 5,000 nodes, 2026-12-03, Windows, headless). */
  `${HOST}{display:flex;min-inline-size:0;min-block-size:0}` +
  `${STACKED}{flex-direction:column}` +
  ':where([data-vera-pane]){min-inline-size:0;min-block-size:0;overflow:auto}' +
  /** Every size here is the whole box's, whatever the page has for boxes. */
  '[data-vera-pane]{box-sizing:border-box!important}' +
  '[data-vera-pane][data-vera-shut]{min-width:0!important;min-height:0!important}' +
  '[data-vera-pane][data-vera-shut="all"]{display:block!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important}' +
  /** Out of reach of Tab and of a reader. Find-in-page does not look in what is `visibility: hidden`, so that is only where it is not asked. */
  '[data-vera-shut="all"][hidden="until-found"]{content-visibility:hidden!important}[data-vera-shut="all"]:not([hidden="until-found"]){visibility:hidden!important}' +
  `${bar()}{flex:none;touch-action:none;user-select:none;-webkit-user-select:none}` +
  `${bar(WIDE)}{cursor:col-resize}` +
  `${bar(TALL)}{cursor:row-resize}` +
  `${bar('[hidden]')}{display:none}` +
  `${look()}{box-sizing:content-box;background:${BORDER} content-box;outline:none}` +
  `${look(WIDE)}{inline-size:1px;padding:0 3px}` +
  `${look(TALL)}{block-size:1px;padding:3px 0}` +
  `${look(':focus-visible')}{background-color:${FOCUS};outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `${look('[aria-disabled="true"]')}{cursor:default}` +
  `@media (pointer:coarse){${look(WIDE)}{padding:0 11px}${look(TALL)}{padding:11px 0}}` +
  `@media (forced-colors:active){${look()}{background-color:CanvasText}${look(':focus-visible')}{background-color:Highlight;outline-color:Highlight}}`;
