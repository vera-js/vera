/**
 * **The tooltip's two rule sets**, adopted once per root, on the node the author marked `data-vera-tooltip`.
 *
 * - **Placement**, kept under `data-vera-look="none"`: the trigger is the popover's source, so it is the implicit anchor
 *   and no `anchor-name` is written. Above by default, `data-vera-placement` picks another side (logical, so RTL is right),
 *   and it flips when there is no room.
 * - **The look**, zero specificity and dropped by `data-vera-look="none"` on the tooltip or around it: the page's text
 *   and background colors swapped, so it stands out in both themes with no token of its own.
 */
import { BG, crossedRules, either, FG, PLACING, RADIUS, SHADOW } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraTooltipLook$';

const LOOKED = ':where([data-vera-tooltip]:not([data-vera-look="none"],[data-vera-look="none"] *))';

/** `inset: auto` because the UA centers a popover with `inset: 0; margin: auto`. */
const place = (side: string, area: string): string => `:where([data-vera-tooltip]${either('data-vera-placement', `="${side}"`)}${PLACING}){position-area:${area}}`;

export const LOOK =
  `${LOOKED}{box-sizing:border-box;max-inline-size:min(20rem,100vi - 8px);padding:.375em .625em;border:1px solid transparent;` +
  `border-radius:${RADIUS};background:${FG};color:${BG};box-shadow:${SHADOW};font-size:.8125rem;line-height:1.4;` +
  'overflow-wrap:break-word;transition:opacity .12s}' +
  `@starting-style{${LOOKED}:popover-open{opacity:0}}` +
  `@media (prefers-reduced-motion:reduce){${LOOKED}{transition:none}}` +
  `@media (forced-colors:active){${LOOKED}{border-color:CanvasText}}` +
  /* From here on, what holds with the look off too. */
  ':where([data-vera-tooltip][popover]){inset:auto;margin:4px}' +
  `:where([data-vera-tooltip]${PLACING}){position-area:block-start;position-try-fallbacks:flip-block,flip-inline}` +
  ['block-end', 'inline-start', 'inline-end'].map((side) => place(side, side)).join('') +
  /** It runs the other way than the page. */
  crossedRules('[data-vera-tooltip][popover]', 'block-start', true, false, (side) => either('data-vera-placement', `="${side}"`));
