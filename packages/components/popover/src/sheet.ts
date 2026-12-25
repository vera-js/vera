/**
 * **The popover's two rule sets**, adopted once per root, on the `popover` the author marked `data-vera-popover`.
 *
 * - **Placement**, kept under `data-vera-look="none"`: the button that opens it is its anchor. Below, starting at the
 *   button's start, by default; `data-vera-placement` picks another side (logical), and it flips when there is no room.
 *   Its height is capped to the viewport and it scrolls, since taller content could not be reached.
 * - **The look**, zero specificity and dropped by `data-vera-look="none"` on the popover or around it.
 */
import { BORDER, crossedRules, either, FG, PLACING, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraPopoverLook$';

const LOOKED = ':where([data-vera-popover]:not([data-vera-look="none"],[data-vera-look="none"] *))';
const place = (side: string, area: string): string => `:where([data-vera-popover]${either('data-vera-placement', `="${side}"`)}${PLACING}){position-area:${area}}`;

/** An engine without anchor positioning keeps the UA's centered box, so `inset: auto` waits for the engine's support. */
export const LOOK =
  `${LOOKED}{inline-size:max-content;max-inline-size:min(24rem,100vi - 8px);padding:1em;border:1px solid ${BORDER};border-radius:${RADIUS};background:${SURFACE};color:${FG};box-shadow:${SHADOW};transition:opacity .12s}` +
  `@starting-style{${LOOKED}:popover-open{opacity:0}}` +
  `@media (prefers-reduced-motion:reduce){${LOOKED}{transition:none}}` +
  /* From here on, what holds with the look off too. */
  '@supports (position-area:block-end){[data-vera-popover][popover]{inset:auto;margin:4px}' +
  `[data-vera-popover][popover]:where(${PLACING}){position-try-fallbacks:flip-block,flip-inline,flip-block flip-inline}` +
  `:where([data-vera-popover]${PLACING}){position-area:block-end span-inline-end}` +
  `${place('block-start', 'block-start span-inline-end')}${place('inline-start', 'inline-start span-block-end')}${place('inline-end', 'inline-end span-block-end')}` +
  /** It runs the other way than the page. */
  `${crossedRules('[data-vera-popover][popover]', 'block-end', false, false, (side) => either('data-vera-placement', `="${side}"`))}}` +
  ':where([data-vera-popover][popover]){box-sizing:border-box;max-block-size:calc(100vb - 8px);overflow:auto}' +
  /** The look has a width of its own, which an app may change. */
  ':where([data-vera-popover][popover]:is([data-vera-look="none"],[data-vera-look="none"] *)){max-inline-size:calc(100vi - 8px)}';
