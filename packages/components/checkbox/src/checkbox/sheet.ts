/**
 * **The look of `<vera-checkbox>`**, drawn on the author's own input (`appearance: none`) and keyed on the mark the
 * element writes onto it (`data-vera-checkbox`), never on the tag or on a bare `input`; every selector is `:where()`,
 * so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. The selector, the 24px target ring, print and the failed-check
 * state are shared with the switch's look (`checkable-look.ts` in components-utils), which is its own package's.
 *
 * **States come from the platform's own pseudo-classes** (`:checked`, `:indeterminate`, `:disabled`, `:focus-visible`),
 * so the look follows the input whatever changed it: a click, a script, a form reset, back/forward restore.
 *
 * **Glyphs are `currentColor` gradients** (a check as two diagonal strokes, the dash as one shape), never generated
 * text: text glyphs measured 10.6 ms per 200 on the input stepper. Forced colors erase a gradient background, so there
 * the input takes `forced-color-adjust: none` and every color is a system color: the box edge `ButtonText`, the glyph
 * `CanvasText`, the ring `Highlight`, disabled `GrayText`.
 *
 * **The check draws itself in.** Each stroke is a gradient corner to corner of its own box, so a box grown from zero
 * about the corner the stroke starts at is the stroke drawn from that end: the short one from its top left, the long
 * one from its bottom left. The strokes are on the box at rest, at no size (a layer of no size is not painted), and
 * `:checked` grows them; the transition is on `:checked` alone, so checking draws and unchecking clears at once, and a
 * box checked at load paints drawn (a transition never runs on the first style). None under reduced motion.
 *
 * **`shape="circle"`** on the element (or on the input, for the look alone) rounds the box to a circle, read by CSS
 * alone: the ring is part of the border box, so 50% of it is a circle at the visible box too.
 */
import { ACCENT, ACCENT_FG, BORDER_CONTROL, CHECKABLE_PRINTED, CHECKABLE_WRONG, checkableOn, checkableRing, DANGER, FOCUS, HOVER, SURFACE } from '@verajs/components-utils';

/** The adoption key: the look is adopted once per root, and only where a checkbox is used. */
export const SHEET = '_$veraCheckbox$';

/** A stroke from one corner of its own box to the other: `angle` picks the diagonal, `from`/`to` its thickness. */
const stroke = (angle: string, from: string, to: string): string =>
  `linear-gradient(${angle},transparent ${from},currentColor ${from} ${to},transparent ${to})`;

const BOX = '1.125em';
const C = 'data-vera-checkbox';
const on = (state?: string): string => checkableOn(C, state);
const RING = checkableRing(BOX);
/** The check: a short stroke down to the right, then a long one up to the right, meeting at the bottom. */
const CHECK = `${stroke('45deg', '35%', '65%')},${stroke('-45deg', '41%', '59%')}`;
/**
 * Where each stroke starts: the short one's box at its top left (.2em, .5em), the long one's at its bottom left (.44em
 * in, .325em up from the bottom of the 1.125em box: its top at .3em once drawn).
 */
const CHECK_AT = 'left .2em top .5em,left .44em bottom .325em';
const CHECK_DRAWN = '.3em .3em,.5em .5em';
/**
 * The box rounded to a circle: by the host's `shape`, or `data-vera-shape` on the input (a bare `shape` there too, until the next minor version). The host is the input's parent
 * or its label's (the two forms the README serves), never any ancestor: an avatar's own `shape="circle"` around a
 * checkbox does not round it.
 */
const CIRCLE = `:where([shape="circle"]>input[${C}]:not([data-vera-look="none"]),[shape="circle"]>label>input[${C}]:not([data-vera-look="none"]),input[${C}]:is([data-vera-shape="circle"],[shape="circle"]):not([data-vera-look="none"]))`;
const DASH = 'linear-gradient(currentColor,currentColor) center/.625em .125em no-repeat';

export const RULES =
  `${on()}{appearance:none;font-size:inherit;box-sizing:content-box;inline-size:${BOX};block-size:${BOX};margin:0;vertical-align:middle;` +
  `border:${RING} solid transparent;border-radius:calc(4px + ${RING});background:${SURFACE} padding-box;` +
  `background-image:${CHECK};background-position:${CHECK_AT};background-size:0 0,0 0;background-repeat:no-repeat;` +
  `box-shadow:inset 0 0 0 1px ${BORDER_CONTROL};color:${ACCENT_FG};flex:none;${CHECKABLE_PRINTED}}` +
  `${CIRCLE}{border-radius:50%}` +
  `${on(':hover:not(:disabled,:checked,:indeterminate)')}{background-color:${HOVER}}` +
  `${on(':checked')}{background-color:${ACCENT};background-size:${CHECK_DRAWN};box-shadow:none;transition:background-size .2s ease-out}` +
  `${on(':indeterminate')}{background:${DASH},${ACCENT} padding-box;box-shadow:none}` +
  /** The edge is thicker as well as red. */
  `${on(CHECKABLE_WRONG)}{box-shadow:inset 0 0 0 2px ${DANGER}}` +
  `${on(':disabled')}{opacity:.5}` +
  `${on(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:calc(2px - ${RING})}` +
  `@media (prefers-reduced-motion:reduce){${on(':checked')}{transition:none}}` +
  `@media (forced-colors:active){` +
  `${on()}{forced-color-adjust:none;background-color:Canvas;box-shadow:inset 0 0 0 1px ButtonText;color:CanvasText}` +
  `${on(':checked')},${on(':indeterminate')}{background-color:Canvas;box-shadow:inset 0 0 0 1px ButtonText}` +
  `${on(CHECKABLE_WRONG)}{box-shadow:inset 0 0 0 2px CanvasText}` +
  `${on(':disabled')}{opacity:1;box-shadow:inset 0 0 0 1px GrayText;color:GrayText}` +
  `${on(':focus-visible')}{outline-color:Highlight}}`;
