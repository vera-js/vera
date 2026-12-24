/**
 * **The sheet of `<vera-split-view>`**, zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight, in a
 * media query too. Each pane's own `flex` is inline, and does nothing where the page makes the view a block. The layout stays under `data-vera-look="none"`;
 * the look is the bars'.
 */
import { BORDER, FOCUS } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraSplitView$';

const look = (more = ''): string => `:where([data-vera-split-view]:not([data-vera-look="none"])>[data-vera-part="divider"]${more})`;
const WIDE = '[aria-orientation="vertical"]';
const TALL = '[aria-orientation="horizontal"]';

export const RULES =
  `${look()}{box-sizing:content-box;background:${BORDER} content-box;outline:none}` +
  `${look(WIDE)}{inline-size:1px;padding:0 3px}` +
  `${look(TALL)}{block-size:1px;padding:3px 0}` +
  `${look(':focus-visible')}{background-color:${FOCUS};outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `@media (pointer:coarse){${look(WIDE)}{padding:0 11px}${look(TALL)}{padding:11px 0}}` +
  `@media (forced-colors:active){${look()}{background-color:CanvasText}${look(':focus-visible')}{background-color:Highlight;outline-color:Highlight}}` +
  /** Last: what holds with the look off too, so that a rule that hides wins over a display of the look. */
  WORKS;

export { IMPORTANT } from './sheet.structure.js';
