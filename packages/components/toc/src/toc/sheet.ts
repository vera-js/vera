/**
 * **The look of the author's list of links**, adopted by the element into the root it renders in (`adoptOwnSheet`), keyed on the
 * mark the element writes (`data-vera-toc`), never the tag, at zero specificity (`:where`), so a page's rule wins: in a document any in no layer, in a shadow
 * root any with a weight. `data-vera-look="none"` on the element drops it. The current link has an edge as well as a color; the edge is always there and
 * transparent, so nothing moves. The bullets go only inside a `<nav>`, where Safari still says that it is a list.
 */
import { ACCENT, FG, FG_MUTED, FOCUS, RADIUS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraTocLook$';

const on = (inside: string): string => `:where([data-vera-toc]:not([data-vera-look="none"]) ${inside})`;
/** The page's own `<nav>` with the mark on itself. */
const NAV = ':where(nav[data-vera-toc]:not([data-vera-look="none"])';
const LINK = 'a[href*="#"]';

export const RULES =
  `${on('nav :is(ol,ul)')},${NAV} :is(ol,ul)){margin:0;padding:0;list-style:none}` +
  `${on('nav li :is(ol,ul)')},${NAV} li :is(ol,ul)){padding-inline-start:1em}` +
  `${on(LINK)}{display:block;box-sizing:border-box;min-block-size:24px;padding:.25em .75em;border-inline-start:2px solid transparent;color:${FG_MUTED};text-decoration:none;overflow-wrap:anywhere}` +
  `${on(`${LINK}:hover`)}{color:${FG}}` +
  `${on(`${LINK}[aria-current="true"]`)}{border-color:${ACCENT};color:${FG}}` +
  `${on(`${LINK}:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:-2px;border-radius:calc(${RADIUS} * .5)}` +
  /** A transparent edge is painted there, so the others take the page's own color. */
  `@media (forced-colors:active){${on(LINK)}{border-color:Canvas}${on(`${LINK}[aria-current="true"]`)}{border-color:Highlight}}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  `${on(`${LINK}[hidden]:not([hidden="until-found"])`)}{display:none}`;
