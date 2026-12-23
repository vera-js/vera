/**
 * **The skeleton's look, one rule set**, on what the author writes (`data-vera-skeleton`): a placeholder the shape of what is
 * loading. Keyed on our mark, at zero specificity (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight;
 * `data-vera-look="none"` drops it.
 *
 * - **The fill** is the shared border token, one step from the surface (every library read: a neutral a step darker), at half
 *   the shared radius. `"text"` is a line of text (a bar the height of the letters, inline, as wide as the author says);
 *   `"circle"` is round and square, for an avatar.
 * - **What is inside keeps the box's size and is not seen**, so a skeleton around the real content's shape is exactly its size.
 * - **It pulses only where the reader allows motion** (`prefers-reduced-motion: no-preference`, Primer's way: no motion unless
 *   allowed, rather than shortened), on `opacity`, which the compositor runs without a repaint each frame.
 * - **Forced colors** would paint the fill away (a background becomes the canvas there), so it is GrayText, kept.
 * - **Hiding it from assistive technology is the author's** (`aria-hidden="true"` on it, `aria-busy="true"` on the region that
 *   loads): an attribute look writes no attribute.
 */
import { BORDER, RADIUS, SHOWN } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraSkeletonLook$';

const MARK = '[data-vera-skeleton]:not([data-vera-look="none"],[data-vera-look="none"] *)';
const at = (more = ''): string => `:where(${MARK}${more})`;

export const LOOK =
  `${at(SHOWN)}{display:block;box-sizing:border-box;min-block-size:1em;border-radius:calc(${RADIUS} * .5);background:${BORDER};color:transparent;user-select:none;pointer-events:none}` +
  `${at(`[data-vera-skeleton="text"]${SHOWN}`)}{display:inline-block;block-size:.8em;min-block-size:0;inline-size:var(--vera-skeleton-width,10em);max-inline-size:100%;vertical-align:-.05em}` +
  `${at('[data-vera-skeleton="circle"]')}{inline-size:var(--vera-skeleton-size,2.5em);block-size:auto;aspect-ratio:1;border-radius:50%}` +
  `${at()}>*{visibility:hidden}` +
  '@keyframes vera-skeleton-pulse{to{opacity:.45}}' +
  `@media (prefers-reduced-motion:no-preference){${at()}{animation:vera-skeleton-pulse .8s ease-in-out infinite alternate}}` +
  `@media (forced-colors:active){${at()}{forced-color-adjust:none;background:GrayText}}`;
