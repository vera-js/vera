/**
 * **<vera-lightbox>'s look**, adopted into the host's own root, keyed on the element's own marks (never the tag, so `defineAs` looks
 * the same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 *
 * - **What makes it a viewer stays under `data-vera-look="none"`**: the dialog fills the screen, the list scrolls and snaps on x with
 *   the browser's own swipe (`touch-action: pan-x`), and a zoomed list neither scrolls nor lets the browser take the fingers.
 * - **A slide's grid has definite tracks** (`100%` each way): with an auto row the picture's `max-height: 100%` resolves to
 *   nothing and a picture turned to landscape overflowed the screen (by hand, on an Android phone).
 * - **The bar** sits at the foot over the picture, with the look off too; its buttons are 44px targets in the shared tokens.
 */
import { BORDER_CONTROL, FOCUS, RADIUS } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraLightboxLook$';

/** Its own tokens: a viewer is dark whatever the page's scheme, so a picture is seen against black. */
const BG = 'var(--vera-lightbox-bg,#000)';
const FG = 'var(--vera-lightbox-fg,#fff)';
const LOOKED = ':where([data-vera-lightbox]:not([data-vera-look="none"]) [data-vera-lightbox-viewer])';

export const RULES =
  `${LOOKED}{background:${BG};color:${FG}}` +
  `${LOOKED}::backdrop{background:${BG}}` +
  /** Above the bar, over a shade of the viewer's own background, so its text reads over a light picture. */
  `${LOOKED} :where([data-vera-part="caption"]){box-sizing:border-box;inline-size:100%;padding-block-start:10px;padding-inline:16px;background:linear-gradient(transparent,color-mix(in srgb,${BG} 75%,transparent) 40%);text-align:center}` +
  `${LOOKED} :where([data-vera-part="bar"]){display:flex;flex-wrap:wrap;gap:8px;align-items:center}` +
  `${LOOKED} :where([data-vera-part="bar"]>:is(button,a)){display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-inline-size:44px;min-block-size:44px;padding:0 12px;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${BG};color:inherit;font:inherit;text-decoration:none;cursor:pointer}` +
  `${LOOKED} :where([data-vera-part="bar"]>:is(button,a)[aria-disabled="true"]){opacity:.5}` +
  `${LOOKED} :where([data-vera-part="bar"]>:is(button,a):focus-visible){outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${LOOKED} :where([data-vera-part="count"]){margin-inline-start:auto;padding:6px 10px}` +
  `@media (forced-colors:active){${LOOKED} :where([data-vera-part="bar"]>:is(button,a)){border-color:ButtonText;background:ButtonFace;color:ButtonText}}` +
  /** Last, so that a rule that hides wins over a display of the look. */
  WORKS;
