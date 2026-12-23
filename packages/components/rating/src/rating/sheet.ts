/**
 * **<vera-rating>'s look**, adopted into the host's own root, every selector `:where()` so a page's rule wins: in a document any in no layer, in a shadow
 * root any with a weight, and keyed on marks the element writes, so `defineAs('my-rating')` looks the same. `data-vera-look="none"` on the host drops all of
 * it.
 *
 * - **A star is a CSS shape** (`clip-path`), not an image, which a strict CSP may refuse; the page can give another.
 * - **Filled by tenths, a rule each**, not an inline style, which a strict CSP refuses too.
 * - **An empty star is an outline**, the shape smaller inside itself, so the state is never color alone. The inside is cut
 *   where the edge is: it spans the middle 70%, so a share of the whole is moved to a share of it.
 * - The stars come first whatever the markup's order, and are as tall as the text, so `font-size` is their size.
 */
import { ACCENT, FG_MUTED, STAR, SURFACE } from '@verajs/components-utils';

export const SHEET = '_$veraRating$';

const HOST = ':where([data-vera-rating]:not([data-vera-look="none"]))';
const STARS = `${HOST} :where([data-vera-rating-stars])`;
const ONE = `${HOST} :where([data-vera-rating-stars]>i)`;
const FILL = 'var(--_vera-rating-fill)';
/** Filled from the line's start, up to `stop`. */
const cut = (stop: string, rest: string): string =>
  `linear-gradient(to var(--_vera-rating-to,right),var(--_vera-rating-on) ${stop},${rest} 0)`;

export const LOOK =
  `${HOST}{display:inline-flex;align-items:center;gap:.4em}` +
  `${STARS}{order:-1;flex:none;display:inline-flex;--_vera-rating-on:${ACCENT};--_vera-rating-edge:${FG_MUTED};--_vera-rating-off:${SURFACE}}` +
  `${HOST} :where([data-vera-rating-stars]:dir(rtl)){--_vera-rating-to:left}` +
  `${ONE}{position:relative;inline-size:1.2em;block-size:1.2em;--_vera-rating-fill:0%;-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
  Array.from({ length: 10 }, (_, tenth) => `${HOST} :where([data-vera-rating-stars]>i[data-fill="${tenth + 1}"]){--_vera-rating-fill:${(tenth + 1) * 10}%}`).join('') +
  `${ONE}::before,${ONE}::after{content:"";position:absolute;inset:6%;clip-path:var(--vera-rating-glyph,${STAR});background:${cut(FILL, 'var(--_vera-rating-edge)')}}` +
  `${ONE}::after{scale:.7;background:${cut(`calc((${FILL} - 15%)/.7)`, 'var(--_vera-rating-off)')}}` +
  /** The stars are backgrounds, which forced colors replace: system colors by name. */
  `@media (forced-colors:active){${STARS}{forced-color-adjust:none;--_vera-rating-on:Highlight;--_vera-rating-edge:CanvasText;--_vera-rating-off:Canvas}}` +
  /** From here on, what holds with the look off too. */
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-rating][hidden]:not([hidden="until-found"])){display:none}';
