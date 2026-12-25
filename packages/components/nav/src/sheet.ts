/**
 * **The navigation list's look, one rule set**, on the `<nav>` the author writes (`data-vera-nav`): links in a list, with
 * native `<details>` for groups, so nothing here needs a script.
 *
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; the chevron's rule weighs its
 *   one pseudo-element. `data-vera-look="none"` on the `<nav>` drops the look.
 * - **What is served**: the `<nav>`'s own lists, and one directly in an item's `<details>`, at any depth. A list in anything else
 *   inside an item (a menu's panel) is the author's, but for one in a `<details>` that is itself in a list item there.
 * - **The current page** is the author's `aria-current`: an edge and a weight, never color alone. A closed group that holds it
 *   carries the same on its summary.
 * - `data-vera-orientation="horizontal"` is a top bar of links.
 */
import { ACCENT, either, FG, FG_MUTED, FOCUS, HOVER, RADIUS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraNavLook$';

const NAV = '[data-vera-nav]:not([data-vera-look="none"])';
/** The lists served, and something inside one. `more` is an attribute of the `<nav>`. */
const at = (inside = '', more = ''): string => `:where(:is(${NAV}${more}>:is(ul,ol),${NAV}${more} li>details>:is(ul,ol))${inside})`;
const CURRENT = '[aria-current]:not([aria-current="false"])';
/** A row is a link, or a group's summary: two selectors, since `:is(a,details>summary)` after `li>` asks for a summary that is the item's own child. */
const rows = (more = ''): string => `${at(`>li>a${more}`)},${at(`>li>details>summary${more}`)}`;
const GONE = '[hidden]:not([hidden="until-found"])';
const HORIZONTAL = either('data-vera-orientation', '="horizontal"');

export const LOOK =
  `${at()}{display:flex;flex-direction:column;gap:2px;margin:0;padding:0;list-style:none}` +
  `${at('>li>details>:is(ul,ol)')}{padding-inline-start:1em}` +
  `${rows()}{display:flex;align-items:center;justify-content:space-between;gap:.5em;box-sizing:border-box;min-block-size:max(24px,2.25em);padding:.375em .75em;` +
  `border-inline-start:3px solid transparent;border-radius:${RADIUS};color:${FG_MUTED};text-decoration:none;cursor:pointer;list-style:none;overflow-wrap:anywhere}` +
  `${at('>li>details>summary')}::-webkit-details-marker{display:none}` +
  `${at('>li>details>summary')}::after{content:"";flex:none;box-sizing:border-box;inline-size:.4em;block-size:.4em;border:solid currentColor;` +
  'border-width:0 .125em .125em 0;transform:translateY(-25%) rotate(45deg)}' +
  `${at('>li>details[open]>summary')}::after{transform:translateY(25%) rotate(225deg)}` +
  `${rows(':hover')}{background:${HOVER};color:${FG}}` +
  `${rows(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `${at(`>li>a${CURRENT}`)},${at(`>li>details:not([open]):has(${CURRENT})>summary`)}{border-color:${ACCENT};color:${FG};font-weight:600}` +
  `${at('', HORIZONTAL)}{flex-flow:row wrap}` +
  `${at('>li>a', HORIZONTAL)}{border-inline-start:0;border-block-end:3px solid transparent}` +
  `${at(`>li>a${CURRENT}`, HORIZONTAL)}{border-color:${ACCENT}}` +
  /** A transparent border is painted there, so a plain row's edge is the page's own color. */
  `@media (forced-colors:active){${rows()}{border-color:Canvas}${at(`>li>a${CURRENT}`)},${at(`>li>details:not([open]):has(${CURRENT})>summary`)}{border-color:Highlight}}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  `${at(GONE)},${rows(GONE)}{display:none}`;
