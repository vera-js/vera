/**
 * **@vera-components/copy-button's look, one rule set**, keyed on its own mark (`data-vera-copy-button`), never a bare
 * element, at zero specificity (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"`
 * drops it.
 *
 * The button's own shape is the author's (a plain button, or one inside `<vera-button>`): this draws only the two seconds
 * of feedback, a mark over the label, which stays in place unseen, so the width never changes. The mark's alt text is
 * empty: what happened is announced, and the button's name never changes: a label in an element of its own is made
 * transparent, not `visibility: hidden`, which would take it out of the name. An engine without alt text for `content` drops
 * that declaration, so the plain one is before it.
 */
import { corner, DANGER, SUCCESS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraCopyButtonLook$';

const ON = '[data-vera-copy-button]:not([data-vera-look="none"])[data-copied]';

export const LOOK =
  `:where(${ON}){position:relative;-webkit-text-fill-color:transparent}` +
  `:where(${ON})>:where(*){opacity:0}` +
  `:where(${ON})::after{position:absolute;inset:0;margin:auto;${corner(SUCCESS)}}` +
  `:where(${ON}[data-copied="false"])::after{content:"!";content:"!" / "";inline-size:auto;block-size:auto;display:grid;place-items:center;border:0;rotate:none;-webkit-text-fill-color:${DANGER}}` +
  /** Out of forcing, which would show the label under the mark; a color of ours on the button would take its native look away. */
  `@media (forced-colors:active){:where(${ON}){forced-color-adjust:none}:where(${ON})::after{border-color:currentColor;-webkit-text-fill-color:currentColor}}`;
