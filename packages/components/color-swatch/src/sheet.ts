/**
 * **The color swatch's look, one rule set**, on what the author writes (`data-vera-color-swatch`): a `<button>`, or a `<label>`
 * around a radio or a checkbox, whose input is then the swatch.
 *
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. `data-vera-look="none"` on the
 *   mark drops the look.
 * - A `<span>` only shows a color, so it takes no pointer.
 * - **The color is `--vera-color-swatch-color`**, painted over a checkerboard, so a transparent one shows how much.
 * - **Selected** (`:checked`, or a button's `aria-pressed="true"`) is a ring outside the color, with a gap: text color on the
 *   page's background, so it never depends on the swatch's color. The focus ring goes outside both.
 * - **Disabled** (`:disabled`, or `aria-disabled="true"` on a button kept focusable) is a line across it, never a fade, which would
 *   show another color. A label whose input is disabled takes no pointer.
 * - **Forced colors** would replace the color, which is the whole content, so the swatch opts out and names system colors for
 *   its edge and rings. It prints its color for the same reason.
 */
import { BG, BORDER, BORDER_CONTROL, FG, FOCUS, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraColorSwatchLook$';

const MARK = '[data-vera-color-swatch]:not([data-vera-look="none"])';
/** What is painted, in `state`. */
const swatch = (state = ''): string => `:where(:is(:is(button,span)${MARK},label${MARK}>input:is([type="checkbox"],[type="radio"]))${state})`;
const SELECTED = ':is(:checked,[aria-pressed="true"])';
const DISABLED = ':is(:disabled,[aria-disabled="true"])';
const COLOR = 'var(--vera-color-swatch-color,transparent)';
const SIZE = 'max(24px,var(--vera-color-swatch-size,2em))';
/** The color over its checkerboard, with `over` on top. */
const painted = (over = ''): string => `${over}linear-gradient(${COLOR},${COLOR}),repeating-conic-gradient(${BORDER} 0 25%,${SURFACE} 0 50%) 0 0/12px 12px`;
/** A line from corner to corner, edged with the page's background so it shows on any color. */
const line = (edge: string, ink: string): string =>
  `linear-gradient(to top right,transparent calc(50% - 2px),${edge} calc(50% - 2px) calc(50% - 1px),${ink} calc(50% - 1px) calc(50% + 1px),${edge} calc(50% + 1px) calc(50% + 2px),transparent calc(50% + 2px)),`;
const ring = (gap: string, line: string): string => `box-shadow:0 0 0 2px ${gap},0 0 0 4px ${line}`;

export const LOOK =
  `:where(label${MARK}){display:inline-flex;align-items:center;gap:.5em;min-block-size:24px;cursor:pointer}` +
  `${swatch()}{appearance:none;flex:none;box-sizing:border-box;inline-size:${SIZE};block-size:${SIZE};margin:0;padding:0;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};font-size:inherit;cursor:pointer;` +
  `background:${painted()};forced-color-adjust:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
  `:where(span${MARK}){display:inline-block;cursor:auto}` +
  `:where(label${MARK}:has(>input:disabled)){cursor:default}` +
  `${swatch(SELECTED)}{${ring(BG, FG)}}` +
  `${swatch(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${swatch(`${SELECTED}:focus-visible`)}{outline-offset:6px}` +
  `${swatch(DISABLED)}{background:${painted(line(BG, FG))};cursor:default}` +
  `@media (forced-colors:active){${swatch()}{border-color:CanvasText}${swatch(SELECTED)}{${ring('Canvas', 'CanvasText')}}${swatch(DISABLED)}{background:${painted(line('Canvas', 'GrayText'))}}${swatch(':focus-visible')}{outline-color:Highlight}}` +
  /** From here on, what holds with the look off too. */
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-color-swatch][hidden]:not([hidden="until-found"])){display:none}';
