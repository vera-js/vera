/**
 * **<vera-otp-input>'s look**, adopted into the host's own root, keyed on the element's own marks (never the tag, so
 * `defineAs` looks the same) and `:where()`, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 * `data-vera-look="none"` drops all of it.
 *
 * - **The boxes are the input's own background**, behind its visible text, so the caret, the selection and a press on a
 *   digit stay the platform's. Every length comes from the text: a step is `1ch` plus the letter-spacing, equal to the
 *   digits' pitch on Chromium, Firefox and WebKit. A width read by script was not.
 * - **Half the letter-spacing leads the text**, which puts each character in the middle of its step. The inline end
 *   holds the spacing after the last character, and leaves room for a password manager's badge, less of it in a narrow
 *   window: eight boxes still fit 320px.
 * - **2px of the end's room is inside the content box**, so the caret after the last character scrolls nothing: WebKit
 *   on macOS reserves 2px for its caret past the text, inside the content box (measured with Playwright's WebKit 27 on
 *   macOS: a plain field of six `ch` overflowed by 2px there, and by none on Chromium and Firefox), and scrolled the
 *   digits 1px off their boxes while focused. The box's outer width is unchanged: the 2px come out of the end padding,
 *   which in a 320px window is 23.6px from 10.24px text up, and 2.5em less 2px below that (23px at 10px).
 * - The spacing is at least 24px, so a box is at least 24px wide at any text size.
 * - **The lit box is the focus mark**, 2px on its four sides. The outline goes only while a box is lit.
 * - **A masked code is masked by `-webkit-text-security`**, look or no look. The input stays a text field: a password manager
 *   may offer to save or fill a `type="password"`. Chromium, Firefox (from 114) and WebKit have the property, and it changes only what is drawn.
 * - **Forced colors** drop a gradient, so there the input opts out and every color is a system color. An
 *   invalid one has a thicker line, since no system color says it.
 */
import { BORDER_CONTROL, DANGER, FG, FG_MUTED, FOCUS, MONO, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraOtpInputLook$';

/** Written on the host by the element, read here through inheritance: how many boxes, and which one is lit. */
export const LENGTH = '--_vera-otp-length';
export const LIT = '--_vera-otp-lit';
/** On the host while the user has a masked code shown. */
export const SHOWN = 'data-vera-otp-shown';

const LOOKED = ':not([data-vera-look="none"],[data-vera-look="none"] *)';
const input = (more = ''): string => `:where(input[data-vera-otp-input]${LOOKED}${more})`;
const lit = (more = ''): string => `:where([data-vera-otp-input-host="lit"]) ${input(more)}`;

const SPACING = 'max(1.5em,24px)';
/** The room WebKit on macOS keeps for its caret past the text: see the list above. */
const CARET = '2px';
const STEP = 'var(--_vera-otp-step)';
const ALL = `calc(var(${LENGTH}) * ${STEP})`;
const AT = `calc(var(${LIT}) * ${STEP})`;

/** A color across every step but a gap between two boxes, `inset` further in on both sides. */
const bars = (color: string, inset: string): string =>
  `repeating-linear-gradient(90deg,transparent 0 calc(.1875em + ${inset}),var(--_vera-otp-${color}) 0 calc(${STEP} - .1875em - ${inset}),transparent 0 ${STEP})`;
/** A box is its line with its fill over all but the edge. */
const boxes = (line: string, edge: string, at: string, width: string): string =>
  `${bars('fill', edge)} ${at} ${edge} / ${width} calc(100% - 2 * ${edge}) no-repeat,${bars(line, '0px')} ${at} 0 / ${width} 100% no-repeat`;

const BOXES = boxes('line', 'var(--_vera-otp-edge)', '0', ALL);

export const LOOK =
  `:where([data-vera-otp-input-host]${LOOKED}){display:inline-block}` +
  `${input()}{--_vera-otp-step:calc(1ch + ${SPACING});--_vera-otp-edge:1px;--_vera-otp-line:${BORDER_CONTROL};--_vera-otp-fill:${SURFACE};--_vera-otp-ring:${FOCUS};` +
  `appearance:none;box-sizing:content-box;inline-size:calc(${ALL} + ${CARET});block-size:max(2.5em,24px);margin:0;border:0;border-radius:0;` +
  `padding-block:0;padding-inline:calc(${SPACING} / 2) calc(min(2.5em,8vi) - ${CARET});background:${BOXES};color:${FG};` +
  `font:inherit;font-family:${MONO};font-variant-numeric:tabular-nums;letter-spacing:${SPACING};` +
  /** A code reads left to right on every page. */
  'direction:ltr;text-align:left;text-indent:0}' +
  `${input()}::placeholder{color:${FG_MUTED};opacity:1}` +
  `${input(':is([aria-invalid="true"],:user-invalid)')}{--_vera-otp-line:${DANGER}}` +
  `${input(':disabled')}{opacity:.5;cursor:not-allowed}` +
  `${input(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${lit()}{background:${boxes('ring', '2px', AT, STEP)},${BOXES};outline:0}` +
  /** An engine may replace an autofilled input's background with its own, the boxes with it: one frame around the characters is left. */
  `${input(':autofill')}{box-shadow:0 0 0 1px ${BORDER_CONTROL}}` +
  `@media (forced-colors:active){${input()}{forced-color-adjust:none;--_vera-otp-line:CanvasText;--_vera-otp-fill:Canvas;--_vera-otp-ring:Highlight;color:CanvasText}` +
  `${input()}::placeholder{color:GrayText}${input(':is([aria-invalid="true"],:user-invalid)')}{--_vera-otp-edge:2px}${input(':focus-visible')}{outline-color:Highlight}${input(':disabled')}{--_vera-otp-line:GrayText;color:GrayText;opacity:1}}` +
  /** From here on, what holds with the look off too. */
  `:where([data-vera-otp-input-host][masked]:not([${SHOWN}])) :where(input){-webkit-text-security:disc}` +
  /** The placeholder is no code. */
  ':where([data-vera-otp-input-host][masked]) :where(input)::placeholder{-webkit-text-security:none}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-otp-input-host][hidden]:not([hidden="until-found"])){display:none}';
