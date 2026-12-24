/**
 * **<vera-split-view> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: the panes in a row or a column, each scrolling in itself, the bars that take a finger and say so by the pointer, and what hides what is `hidden` or collapsed.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
import { SHOWN } from '@verajs/components-utils';

export const SHEET = '_$veraSplitViewStructure$';

const STACKED = ':where([data-vera-split-view][orientation="vertical"])';
/** The bars are the host's children, and so is a nested view's own host. */
const bar = (more = ''): string => `:where([data-vera-split-view]>[data-vera-part="divider"]${more})`;
const WIDE = '[aria-orientation="vertical"]';
const TALL = '[aria-orientation="horizontal"]';

export const RULES =
  /** Not a grid: in a drag one pane's size is written and the next takes what is left, and a grid has no such pane. The numbers are at `follow`. */
  `:where([data-vera-split-view]${SHOWN}){display:flex;min-inline-size:0;min-block-size:0}` +
  `${STACKED}{flex-direction:column}` +
  ':where([data-vera-pane]){min-inline-size:0;min-block-size:0;overflow:auto}' +
  /** Every size here is the whole box's. */
  '[data-vera-pane]{box-sizing:border-box}' +
  `${bar()}{flex:none;touch-action:none;user-select:none;-webkit-user-select:none}` +
  `${bar(`${WIDE}:not([aria-disabled="true"])`)}{cursor:col-resize}` +
  `${bar(`${TALL}:not([aria-disabled="true"])`)}{cursor:row-resize}` +
  `${bar('[hidden]')}{display:none}`;

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  '[data-vera-pane][data-vera-shut]{min-width:0!important;min-height:0!important}' +
  `[data-vera-pane][data-vera-shut="all"]:where(${SHOWN}){display:block!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important}` +
  /** Out of reach of Tab and of a reader. Find-in-page does not look in what is `visibility: hidden`, so that is only where it is not asked. */
  '[data-vera-shut="all"][hidden="until-found"]{content-visibility:hidden!important}[data-vera-shut="all"]:not([hidden="until-found"]){visibility:hidden!important}';
