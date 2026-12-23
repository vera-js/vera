/**
 * **<vera-color-picker>'s rules**, adopted into the host's own root, keyed on the element's own mark (never the tag, so `defineAs`
 * works the same). The gradients are what the picker says, so forced colors leave them. The look is at zero specificity and
 * `data-vera-look="none"` drops it.
 */
import { BORDER_CONTROL, FOCUS, RADIUS } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraColorPickerLook$';

const HOST = '[data-vera-color-picker]';
const LOOKED = `${HOST}:not([data-vera-look="none"])`;
/** Through our own panel: these names are shared, and the author's children can hold parts of something else. */
const PANEL = '>[data-vera-part="panel"]';
const part = (name: string): string => `${HOST}${PANEL} [data-vera-part="${name}"]`;
const CHECKS = 'repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px';

export const LOOK =
  `:where(${LOOKED}${PANEL}:not([hidden])){display:grid;gap:8px;max-inline-size:240px;margin-block-start:8px}` +
  `:where(${LOOKED}${PANEL} [data-vera-part="area"]){block-size:160px;border-radius:${RADIUS};border:1px solid ${BORDER_CONTROL}}` +
  `:where(${LOOKED}${PANEL} [data-vera-part="thumb"]){border:2px solid #fff;outline:1px solid #000;border-radius:50%}` +
  `:where(${LOOKED}${PANEL} [data-vera-part="area"]:has(:focus-visible)){outline:2px solid ${FOCUS};outline-offset:2px}` +
  `:where(${LOOKED}${PANEL} :is([data-vera-part="hue"],[data-vera-part="alpha"])){appearance:none;inline-size:100%;block-size:24px;margin:0;border-radius:${RADIUS};border:1px solid ${BORDER_CONTROL}}` +
  `:where(${LOOKED}${PANEL} [data-vera-part="swatch"]){block-size:24px;border-radius:${RADIUS};border:1px solid ${BORDER_CONTROL}}`;

/** What holds with the look off too, outside the layer (`adoptOwnSheet`). */
export const WORKS =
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
