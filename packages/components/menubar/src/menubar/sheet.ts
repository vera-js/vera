/**
 * **<vera-menubar>'s look**, adopted into the host's own root, keyed on the element's own mark (never the tag, so `defineAs` looks the
 * same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. The menus keep their own.
 *
 * The bar wraps: a menu out of sight is worse than a second line. An open item is told by its fill, which forced colors replace with
 * `Highlight`.
 */
import { FG, FOCUS, HOVER, RADIUS } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraMenubarLook$';

const HOST = '[data-vera-menubar]:not([data-vera-look="none"])';
/** The bar's own items: a child, before its role too, or a menu's trigger one level down. */
const item = (more = ''): string => `:where(${HOST}>:is(button,a[href],[role="menuitem"])${more},${HOST}>*>[slot="trigger"]${more})`;
/** The menu marks the button of an open one. */
const OPEN = `:where(${HOST}>*>[slot="trigger"][data-vera-expanded],${HOST}>[popovertarget][data-vera-expanded])`;

export const RULES =
  /** No least width on an item, which its padding makes wide enough: any length there lets a bar that a page keeps on one line cut into the words. */
  `:where(${HOST}){display:flex;flex-wrap:wrap;gap:2px;color:${FG}}` +
  `${item()}{box-sizing:border-box;min-block-size:24px;margin:0;padding:4px 10px;border:0;border-radius:${RADIUS};background:none;color:inherit;font:inherit;text-decoration:none;cursor:default}` +
  `${item(':hover')},${OPEN}{background:${HOVER}}` +
  `${item(':is(:disabled,[aria-disabled="true"])')}{opacity:.5;background:none}` +
  `${item(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `@media (forced-colors:active){${OPEN}{background:Highlight;color:HighlightText;forced-color-adjust:none}${item(':is(:disabled,[aria-disabled="true"])')}{opacity:1;color:GrayText}}` +
  /** Last, so that a rule that hides wins over a display of the look. */
  WORKS;
