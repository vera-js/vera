/**
 * **<vera-lightbox> with no look** (the `./structure` entry): the rules it works by, which hold under `data-vera-look="none"` too: the dialog fills the
 * screen, the list scrolls and snaps, and a zoomed one keeps the fingers. `sheet.ts` is these and the look; the build of `./structure` puts this file
 * in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraLightboxStructure$';

const VIEWER = ':where([data-vera-lightbox-viewer])';
const LIST = ':where([data-vera-lightbox-slides])';

export const RULES =
  `${VIEWER}{position:fixed;inset:0;box-sizing:border-box;inline-size:100%;block-size:100%;max-inline-size:none;max-block-size:none;margin:0;padding:0;border:0;overflow:hidden}` +
  `${LIST}{display:flex;block-size:100%;margin:0;padding:0;list-style:none;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;` +
  'overscroll-behavior:contain;touch-action:pan-x;scrollbar-width:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}' +
  ':where([data-vera-lightbox-slides][data-vera-lightbox-zoomed]){overflow-x:hidden;touch-action:none}' +
  ':where([data-vera-lightbox-slides]>li){flex:0 0 100%;block-size:100%;display:grid;grid-template:100%/100%;place-items:center;overflow:hidden;scroll-snap-align:center;scroll-snap-stop:always}' +
  ':where([data-vera-lightbox-slides]>li>img){display:block;max-inline-size:100%;max-block-size:100%;grid-area:1/1}' +
  ':where([data-vera-lightbox-slides]>li>[data-vera-part="failed"]){grid-area:1/1;margin:0;padding:16px;text-align:center}' +
  ':where([data-vera-lightbox-slides]>li>[data-vera-part="caption"]){grid-area:1/1;align-self:end;margin:0;padding-block-end:84px}' +
  /** Over the list, which has the whole height: after it, the viewer would cut the bar off. A press between its buttons is the picture's. */
  ':where([data-vera-lightbox-viewer]>[data-vera-part="bar"]){position:absolute;inset:auto 12px 20px;pointer-events:none}' +
  ':where([data-vera-lightbox-viewer]>[data-vera-part="bar"]>*){pointer-events:auto}' +
  ':where([data-vera-lightbox-ease]){transition:transform 180ms ease-out}' +
  '@media (prefers-reduced-motion:reduce){:where([data-vera-lightbox-ease]){transition:none}}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-lightbox-viewer] [hidden]){display:none}';
