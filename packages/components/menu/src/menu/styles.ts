/**
 * **`<vera-menu>`'s sheet**, adopted by the element into its root (`adoptOwnSheet`, tabs' and kbd's way). Every rule is
 * keyed on the mark on the author's own container (`[data-vera-menu][popover]`, which the tag writes and the page writes for `./plain`) and is zero specificity,
 * so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"` on the host drops the look and keeps the
 * placement.
 *
 * **The placement** is `styles.structure.ts`, which this sheet ends with. Entry and exit fade under `prefers-reduced-motion: no-preference` (`@starting-style`; the exit is
 * instant where `display` cannot transition). The item under the pointer and the focused item fill with the hover token, the
 * fill fading in over 120ms under the same media query. Forced colors: the focused item is `Highlight`.
 */
import { BORDER, corner, FG, FG_MUTED, HOVER, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';
import { MENU, RULES as WORKS, SUB } from './styles.structure.js';

export const SHEET = '_$veraMenu$';

/** Each begins with the menu, which is asked for its own look, or for its host's where it is a tag's. */
const look = (selector: string): string => selector.replace(MENU, ':where([data-vera-menu][popover]:not([data-vera-look="none"],[data-vera-menu][data-vera-look="none"]>*))');
/** What the script takes for one (`serve.ts`), so an item has its look before its role. */
const ITEM = `${MENU} :where(button,a[href],[role^="menuitem"])`;
/** An item that opens a submenu: by the slot it fills in the submenu's host, or a button of the page's. */
const OPENER = `${MENU} :where([data-vera-menu] > [slot="trigger"],[popovertarget][aria-haspopup="menu"])`;

export const RULES =
  `${look(MENU)}{min-inline-size:10rem;padding:4px;border:1px solid ${BORDER};border-radius:${RADIUS};` +
  `background:${SURFACE};color:${FG};box-shadow:${SHADOW};font:inherit}` +
  `${look(MENU)}:focus{outline:none}` +
  /** The padding and the edge above: a submenu's first item is level with the item it opens from. */
  `${look(SUB)}{--_vera-menu-edge:-5px}` +
  `${look(ITEM)}{display:flex;align-items:center;gap:8px;inline-size:100%;box-sizing:border-box;padding:6px 8px;border:0;` +
  `border-radius:calc(${RADIUS} - 4px);background:none;color:inherit;font:inherit;text-align:start;text-decoration:none;cursor:default}` +
  `${look(`${ITEM}:focus`)}{outline:none;background:${HOVER}}` +
  /** The pointer's item fills too: a hover does not move focus, so without it a mouse got no answer. */
  `${look(`${ITEM}:hover:not(:disabled,[aria-disabled="true"])`)}{background:${HOVER}}` +
  `${look(`${ITEM}:is(:disabled,[aria-disabled="true"])`)}{opacity:.5}` +
  `${look(`${ITEM} :where(kbd,vera-kbd,[data-vera-keys])`)}{margin-inline-start:auto;color:${FG_MUTED};font-size:.85em}` +
  `${look(`${ITEM}[aria-checked]::before`)}{content:"";flex:none;inline-size:1em;text-align:center}` +
  `${look(`${ITEM}[aria-checked="true"]:not([role="menuitemradio"])::before`)}{margin-inline:.2em .4em;translate:0 -.1em;${corner()}}` +
  `${look(`${ITEM}[role="menuitemradio"][aria-checked="true"]::before`)}{content:"\\2022";content:"\\2022" / ""}` +
  /** The way in: a corner of the item's own color, turned toward the submenu. */
  `${look(`${OPENER}::after`)}{content:"";flex:none;box-sizing:border-box;inline-size:.45em;block-size:.45em;margin-inline-start:auto;border:solid currentColor;border-width:1.5px 1.5px 0 0;rotate:45deg}` +
  `${look(`${OPENER}:dir(rtl)::after`)}{rotate:225deg}` +
  `${look(`${MENU} :where([data-vera-menu] > [slot="trigger"][data-vera-expanded],[popovertarget][data-vera-expanded])`)}{background:${HOVER}}` +
  `${look(`${MENU} :where([data-vera-menu]:not([popover],[hidden]))`)}{display:block}` +
  `${look(`${MENU} :where(hr)`)}{margin:4px 0;border:0;border-block-start:1px solid ${BORDER}}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `${look(MENU)}{transition:opacity 120ms ease,display 120ms allow-discrete,overlay 120ms allow-discrete}` +
  `${look(ITEM)}{transition:background-color 120ms ease}` +
  `${look(`${MENU}:not(:popover-open)`)}{opacity:0}` +
  `@starting-style{${look(`${MENU}:popover-open`)}{opacity:0}}}` +
  '@media (forced-colors:active){' +
  /** Out of forcing, or the engine paints a plate of Canvas behind the text, and HighlightText is not for Canvas: black on black in one theme. */
  `${look(`${ITEM}:focus`)}{forced-color-adjust:none;background:Highlight;color:HighlightText}` +
  `${look(`${ITEM}:focus :where(kbd,vera-kbd,[data-vera-keys])`)}{color:HighlightText}}` +
  /** The display above would win over the engine's own rule for `hidden`. */
  `${look(`${ITEM}:where([hidden]:not([hidden="until-found"]))`)}{display:none}` +
  WORKS;
