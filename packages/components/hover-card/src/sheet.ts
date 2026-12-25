/**
 * **The hover card's two rule sets**, adopted once per root, on the card the author marked `data-vera-hover-card` (no value).
 *
 * - **Placement**, kept under `data-vera-look="none"`: the link is the popover's source, so it is the implicit anchor.
 *   Below by default, `data-vera-placement` picks another side (logical), and it flips when there is no room.
 * - **The look**, zero specificity and dropped by `data-vera-look="none"` on the card or around it.
 */
import { BORDER, crossedRules, either, FG, PLACING, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraHoverCardLook$';

const CARD = '[data-vera-hover-card=""]';
const LOOKED = `:where(${CARD}:not([data-vera-look="none"],[data-vera-look="none"] *))`;

/** `inset: auto` because the UA centers a popover with `inset: 0; margin: auto`. */
export const LOOK =
  `${LOOKED}{box-sizing:border-box;max-inline-size:min(22rem,100vi - 8px);max-block-size:calc(100vb - 8px);overflow:auto;padding:1em;` +
  `border:1px solid ${BORDER};border-radius:${RADIUS};background:${SURFACE};color:${FG};box-shadow:${SHADOW};transition:opacity .12s}` +
  `@starting-style{${LOOKED}:popover-open{opacity:0}}` +
  `@media (prefers-reduced-motion:reduce){${LOOKED}{transition:none}}` +
  /* From here on, what holds with the look off too. */
  `:where(${CARD}[popover]){inset:auto;margin:4px}` +
  `:where(${CARD}${PLACING}){position-area:block-end;position-try-fallbacks:flip-block,flip-inline}` +
  ['block-start', 'inline-start', 'inline-end'].map((side) => `:where(${CARD}${either('data-vera-placement', `="${side}"`)}${PLACING}){position-area:${side}}`).join('') +
  /** It runs the other way than the page. */
  crossedRules(`${CARD}[popover]`, 'block-end', true, false, (side) => either('data-vera-placement', `="${side}"`));
