/**
 * **<vera-color-picker> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: the area's colors and its thumb's place, the ranges' own strips, and what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraColorPickerStructure$';

const HOST = '[data-vera-color-picker]';
/** Through our own panel: these names are shared, and the author's children can hold parts of something else. */
const PANEL = '>[data-vera-part="panel"]';
const part = (name: string): string => `${HOST}${PANEL} [data-vera-part="${name}"]`;
const CHECKS = 'repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px';

export const RULES =
  `:where(${HOST}){display:block}` +
  `${part('area')}{position:relative;touch-action:none;forced-color-adjust:none;-webkit-print-color-adjust:exact;print-color-adjust:exact;background:linear-gradient(#0000,#000),linear-gradient(to right,#fff,hsl(var(--_vera-color-picker-hue) 100% 50%))}` +
  /** The two ranges are there for keys and screen readers; the pointer is the area's. */
  `${part('area')} input{position:absolute;inset:0;inline-size:100%;block-size:100%;margin:0;opacity:0;pointer-events:none}` +
  `${part('thumb')}{position:absolute;box-sizing:border-box;inline-size:20px;block-size:20px;translate:-50% -50%;pointer-events:none;left:var(--_vera-color-picker-x);top:var(--_vera-color-picker-y)}` +
  `${part('hue')},${part('alpha')}{forced-color-adjust:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
  `${part('hue')}{background:linear-gradient(to right,red,#ff0,lime,cyan,blue,#f0f,red)}` +
  `${part('alpha')}{background:linear-gradient(to right,#0000,var(--_vera-color-picker-opaque)),${CHECKS}}` +
  `${part('swatch')}{forced-color-adjust:none;-webkit-print-color-adjust:exact;print-color-adjust:exact;background:linear-gradient(var(--vera-color-picker-color),var(--vera-color-picker-color)),${CHECKS}}` +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where(${HOST}[hidden]:not([hidden="until-found"])){display:none}`;
