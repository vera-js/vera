/**
 * **The chip's look, one rule set**, on what the author writes (`data-vera-chip`): a `<span>` or `<li>` with a `<button>` that
 * removes it, or a `<label>` around a checkbox or a radio.
 *
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; a sign's rule weighs its one
 *   pseudo-element. `data-vera-look="none"` on the chip drops the look.
 * - **In a filter chip the input is the pill**: it covers the label, under its text, and draws the selected edge, the check and
 *   the focus ring itself, so those need no `:has()`. `isolation` keeps its `z-index` inside the chip.
 * - **Selected is a check and a thicker edge**, never color alone; the check's room is always there, so nothing moves.
 * - The one `:has()` fades a disabled chip's text, which is the label's own: no selector reaches back from the input.
 * - The `×` is drawn in a button left empty, with empty alternative text: the button's name is the author's. The declaration
 *   without the text comes first, for an engine that refuses the other whole.
 */
import { ACCENT, BORDER_CONTROL, FG, FOCUS, HOVER, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraChipLook$';

const CHIP = '[data-vera-chip]:not([data-vera-look="none"])';
const at = (inside = ''): string => `:where(${CHIP}${inside})`;
/** A filter chip's input, in `state`. */
const input = (state = ''): string => `:where(label${CHIP}>input:is([type="checkbox"],[type="radio"])${state})`;
const FADED = `:where(label${CHIP}:has(>input:disabled))`;

export const LOOK =
  `${at()}{position:relative;isolation:isolate;display:inline-flex;align-items:center;gap:.375em;box-sizing:border-box;max-inline-size:100%;min-block-size:max(26px,2em);` +
  `padding-inline:.75em;border:1px solid ${BORDER_CONTROL};border-radius:999px;background:${SURFACE};color:${FG};font-size:.875em;line-height:1.25;overflow-wrap:anywhere}` +
  `${at('>[data-vera-part="start"]')}{flex:none;display:inline-grid;place-items:center;inline-size:1.5em;block-size:1.5em;margin-inline-start:-.375em;border-radius:50%;object-fit:cover}` +
  `${at('>button')}{flex:none;display:inline-grid;place-items:center;box-sizing:border-box;inline-size:24px;block-size:24px;margin-inline-end:-.5em;padding:0;` +
  'border:0;border-radius:50%;background:none;color:inherit;font:inherit;cursor:pointer}' +
  `${at('>button:empty')}::before{content:"×";content:"×" / "";font-size:1.25em;line-height:1}` +
  `${at('>button:enabled:hover')}{background:${HOVER}}` +
  `${at('>button:focus-visible')}{outline:2px solid ${FOCUS};outline-offset:0}` +
  `:where(label${CHIP}){padding-inline-start:1.875em;cursor:pointer}` +
  `${input()}{appearance:none;position:absolute;z-index:-1;inset:-1px;box-sizing:border-box;inline-size:calc(100% + 2px);block-size:calc(100% + 2px);margin:0;border:2px solid transparent;border-radius:inherit;font-size:inherit;cursor:inherit}` +
  `:where(label${CHIP}:hover>input:enabled){background:${HOVER}}` +
  `${input(':checked')}{border-color:${ACCENT};background:${HOVER}}` +
  `${input(':checked')}::before{content:"";position:absolute;inset-block-start:calc(50% - .3em);inset-inline-start:.625em;box-sizing:border-box;inline-size:.75em;block-size:.4em;` +
  `border:solid ${ACCENT};border-width:0 0 .15em .15em;transform:rotate(-45deg)}` +
  `${input(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${FADED}{opacity:.5;cursor:default}` +
  /** A transparent border is drawn in forced colors (by the specification; not measured here), so the unselected edge is the thin one. */
  `@media (forced-colors:active){${input()}{border:1px solid ButtonText}${input(':disabled')}{border-color:GrayText}${input(':checked')}{border:2px solid Highlight}${input(':checked')}::before{border-color:CanvasText}${FADED}{opacity:1;color:GrayText;border-color:GrayText}}` +
  /** From here on, what holds with the look off too. */
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-chip][hidden]:not([hidden="until-found"]),[data-vera-chip]>[hidden]:not([hidden="until-found"])){display:none}';
