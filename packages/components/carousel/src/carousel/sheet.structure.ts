/**
 * **<vera-carousel> with no look** (the `./structure` entry): the rules it works by, which hold under `data-vera-look="none"` too: the list scrolls and
 * snaps, and a slide has its width. `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`),
 * so it exports the same names.
 */
export const SHEET = '_$veraCarouselStructure$';

const LIST = ':where([data-vera-carousel-slides])';
const GONE = '[hidden]:not([hidden="until-found"])';

export const RULES =
  `${LIST}{display:flex;gap:var(--vera-carousel-gap,0px);margin:0;padding:0;list-style:none;overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-x:contain}` +
  ':where([data-vera-carousel-slides]>*){flex:none;box-sizing:border-box;inline-size:var(--vera-carousel-slide,100%);scroll-snap-align:start}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([data-vera-carousel-slides]${GONE},[data-vera-carousel-slides]>${GONE},[data-vera-carousel] [data-vera-part="pages"]${GONE}){display:none}`;
