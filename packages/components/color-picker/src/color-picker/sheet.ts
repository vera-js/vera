/**
 * **<vera-color-picker>'s rules**, adopted into the host's own root, keyed on the element's own mark (never the tag, so `defineAs`
 * works the same). The gradients are what the picker says, so forced colors leave them. The look is at zero specificity and
 * `data-vera-look="none"` drops it.
 */
import { BORDER_CONTROL, FOCUS, RADIUS } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraColorPickerLook$';

const HOST = '[data-vera-color-picker]';
const LOOKED = `${HOST}:not([data-vera-look="none"])`;
/** Through our own panel: these names are shared, and the author's children can hold parts of something else. */
const PANEL = '>[data-vera-part="panel"]';

export const RULES =
  `:where(${LOOKED}${PANEL}:not([hidden])){display:grid;gap:8px;max-inline-size:240px;margin-block-start:8px}` +
  `:where(${LOOKED}${PANEL} [data-vera-part="area"]){block-size:160px;border-radius:${RADIUS};border:1px solid ${BORDER_CONTROL}}` +
  `:where(${LOOKED}${PANEL} [data-vera-part="thumb"]){border:2px solid #fff;outline:1px solid #000;border-radius:50%}` +
  `:where(${LOOKED}${PANEL} [data-vera-part="area"]:has(:focus-visible)){outline:2px solid ${FOCUS};outline-offset:2px}` +
  `:where(${LOOKED}${PANEL} :is([data-vera-part="hue"],[data-vera-part="alpha"])){appearance:none;inline-size:100%;block-size:24px;margin:0;border-radius:${RADIUS};border:1px solid ${BORDER_CONTROL}}` +
  `:where(${LOOKED}${PANEL} [data-vera-part="swatch"]){block-size:24px;border-radius:${RADIUS};border:1px solid ${BORDER_CONTROL}}` +
  /** Last: what holds with the look off too, so that a rule that hides wins over a display of the look. */
  WORKS;
