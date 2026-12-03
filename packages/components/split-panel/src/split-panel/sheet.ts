/**
 * **The sheet of `<vera-split-panel>`**, zero specificity, so a page's own rule wins, in a media query too: the tracks are read here and
 * not written inline. The layout stays under `data-vera-look="none"`; the look is the bars'.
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
  `${HOST}{display:grid;grid-template-columns:var(--vera-split-panel-tracks);grid-template-rows:minmax(0,1fr);min-inline-size:0;min-block-size:0}` +
  `${STACKED}{grid-template-columns:minmax(0,1fr);grid-template-rows:var(--vera-split-panel-tracks)}` +
  /** Not inherited further: a move would restyle all that is in the panes. */
  ':where([data-vera-pane]){--vera-split-panel-tracks:initial;min-inline-size:0;min-block-size:0;overflow:auto}' +
  /** A collapsed pane keeps its place in the grid, so nothing else changes track. */
  '[data-vera-pane][data-vera-shut]{min-width:0!important;min-height:0!important}' +
  '[data-vera-pane][data-vera-shut="all"]{display:block!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important}' +
  /** Out of reach of Tab and of a reader. Find-in-page does not look in what is `visibility: hidden`, so that is only where it is not asked. */
  '[data-vera-shut="all"][hidden="until-found"]{content-visibility:hidden!important}[data-vera-shut="all"]:not([hidden="until-found"]){visibility:hidden!important}' +
  `${bar()}{touch-action:none;user-select:none;-webkit-user-select:none}` +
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
