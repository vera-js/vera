/**
 * **@vera-components/button-group's look, one rule set**, keyed on its own mark (`data-vera-button-group`), at zero
 * specificity (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"` drops it.
 *
 * It attaches the buttons, and shows which one of the page's own is pressed. Else each button's look is its own (`<vera-button>`'s, or the page's). A
 * button of the group is a direct child, or the direct child of one (`<vera-button>`, a `<vera-menu>`'s trigger), never
 * deeper, so a menu's items keep their corners. Corners are squared and borders overlapped rather than clipped, since
 * `overflow: hidden` would cut the focus ring; the button in use is raised so its ring and border are whole.
 */

import { CHOSEN, CHOSEN_FORCED, either } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraButtonGroupLook$';

const GROUP = '[data-vera-button-group]:not([data-vera-look="none"])';

/** The group's buttons whose place among its children is `place`, each written both ways (direct, and one level in). */
const buttons = (direction: string, place: string, more = ''): string =>
  `:where(${GROUP}${direction}>${place}:is(button,a,[role="button"])${more},${GROUP}${direction}>${place}>:is(button,a,[role="button"])${more})`;

/**
 * Corners squared twice: the property, for the page's own buttons, and the private one `<vera-button>`'s sheet reads. That
 * sheet sets the same properties at the same weight, so on them the sheet adopted later would win, and either can be.
 */
const square = (...corners: string[]): string => corners.map((at) => `border-${at}-radius:0;--_vera-group-${at}:0;`).join('');

const GONE = '[hidden]:not([hidden="until-found"])';
/** Counted among the buttons that are there: a hidden first one leaves the edge to the next. */
const LATER = `:nth-child(n+2 of :not(${GONE}))`;
const EARLIER = `:nth-last-child(n+2 of :not(${GONE}))`;
/** The page's own button: a `<vera-button>` draws its own pressed state. */
const ON = '[aria-pressed="true"]:not([data-vera-button])';
const COLUMN = either('data-vera-orientation', '="vertical"');
const ROW = `:not(${COLUMN})`;

export const LOOK =
  `:where(${GROUP}){display:inline-flex;align-items:stretch;isolation:isolate}` +
  `:where(${GROUP}${COLUMN}){flex-direction:column}` +
  `${buttons('', '*')}{position:relative}` +
  `${buttons(ROW, LATER)}{${square('start-start', 'end-start')}margin-inline-start:-1px;--_vera-group-before:-1px}` +
  `${buttons(ROW, EARLIER)}{${square('start-end', 'end-end')}}` +
  `${buttons(COLUMN, LATER)}{${square('start-start', 'start-end')}margin-block-start:-1px;--_vera-group-above:-1px}` +
  `${buttons(COLUMN, EARLIER)}{${square('end-start', 'end-end')}}` +
  `${buttons('', '*', ':hover')}{z-index:1}` +
  `${buttons('', '*', '[aria-pressed="true"]')}{z-index:2}` +
  `${buttons('', '*', ':focus-visible')}{z-index:3}` +
  `${buttons('', '*', ON)}{${CHOSEN}}` +
  `@media (forced-colors:active){${buttons('', '*', `${ON}:not(:focus-visible)`)}{${CHOSEN_FORCED}}}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  `:where(${GROUP}${GONE}){display:none}`;
