/**
 * **<vera-carousel>'s look**, adopted into the host's own root, keyed on the element's own marks (never the tag, so `defineAs` looks
 * the same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 *
 * - **The list scrolls and snaps, kept under `data-vera-look="none"`**: without it there is no carousel. A slide is as wide as
 *   `--vera-carousel-slide`, the whole view without it. Its scrollbar is the engine's own, and stays.
 * - **The page dots are 24px targets** with a mark drawn inside; the current one is longer as well as another color.
 */
import { ACCENT, BORDER_CONTROL, FOCUS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraCarouselLook$';

const LIST = ':where([data-vera-carousel-slides])';
const GONE = '[hidden]:not([hidden="until-found"])';
const page = (more = ''): string => `:where([data-vera-carousel]:not([data-vera-look="none"]) [data-vera-part="pages"]>[data-vera-part="page"]${more})`;

export const LOOK =
  ':where([data-vera-carousel]:not([data-vera-look="none"]) [data-vera-part="pages"]){display:flex;flex-wrap:wrap;justify-content:center}' +
  `${page()}{display:grid;place-items:center;box-sizing:border-box;min-inline-size:24px;min-block-size:24px;margin:0;padding:0;border:0;background:none;cursor:pointer}` +
  `${page()}::before{content:"";box-sizing:border-box;inline-size:8px;block-size:8px;border:4px solid ${BORDER_CONTROL};border-radius:4px}` +
  `${page('[aria-current="true"]')}::before{inline-size:20px;border-color:${ACCENT}}` +
  `${page(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:-2px;border-radius:4px}` +
  `@media (forced-colors:active){${page()}::before{border-color:ButtonText}${page('[aria-current="true"]')}::before{border-color:Highlight}}` +
  /** From here on, what holds with the look off too. */
  `${LIST}{display:flex;gap:var(--vera-carousel-gap,0px);margin:0;padding:0;list-style:none;overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-x:contain}` +
  ':where([data-vera-carousel-slides]>*){flex:none;box-sizing:border-box;inline-size:var(--vera-carousel-slide,100%);scroll-snap-align:start}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([data-vera-carousel-slides]${GONE},[data-vera-carousel-slides]>${GONE},[data-vera-carousel] [data-vera-part="pages"]${GONE}){display:none}`;
