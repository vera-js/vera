/**
 * **<vera-image-cropper>'s rules**, adopted into the host's own root, keyed on the element's own mark (never the tag, so `defineAs`
 * works the same). Where the frame and the preview lie is arithmetic on four numbers the element writes, so a resize, a zoom or a
 * print needs no script. The look is at zero specificity and `data-vera-look="none"` drops it.
 */
import { ACCENT } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraImageCropperLook$';

const HOST = '[data-vera-image-cropper]';
const LOOKED = `${HOST}:not([data-vera-look="none"])`;
const FRAME = '[data-vera-part="frame"]';

export const RULES =
  `:where(${LOOKED} ${FRAME}){border:2px solid ${ACCENT};box-shadow:0 0 0 100vmax var(--vera-image-cropper-shade,rgb(0 0 0/.5))}` +
  `:where(${LOOKED} [data-handle])::after{content:"";position:absolute;inset:6px;background:${ACCENT};border:2px solid var(--vera-image-cropper-edge,#fff);box-sizing:border-box}` +
  /** Forced colors drop the shade and the backgrounds: a border stays. */
  `@media (forced-colors:active){:where(${LOOKED} [data-handle])::after{border-color:Highlight;background:Canvas}}` +
  /** Last: what holds with the look off too, so that a rule that hides wins over a display of the look. */
  WORKS;

export { ACROSS, UPRIGHT } from './sheet.structure.js';
