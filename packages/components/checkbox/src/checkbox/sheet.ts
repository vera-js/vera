/**
 * **The look of `<vera-checkbox>`**, drawn on the author's own input (`appearance: none`) and keyed on the mark the
 * element writes onto it (`data-vera-checkbox`), never on the tag or on a bare `input`; every selector is `:where()`,
 * so any rule of the page wins. The selector, the 24px target ring, print and the failed-check state are shared with
 * the switch's look (`checkable-look.ts` in components-utils), which is its own package's.
 *
 * **States come from the platform's own pseudo-classes** (`:checked`, `:indeterminate`, `:disabled`, `:focus-visible`),
 * so the look follows the input whatever changed it: a click, a script, a form reset, back/forward restore.
 *
 * **Glyphs are `currentColor` gradients** (a check as two diagonal strokes, the dash as one shape), never generated
 * text: text glyphs measured 10.6 ms per 200 on the input stepper. Forced colors erase a gradient background, so there
 * the input takes `forced-color-adjust: none` and every color is a system color: the box edge `ButtonText`, the glyph
 * `CanvasText`, the ring `Highlight`, disabled `GrayText`.
 */
import { ACCENT, ACCENT_FG, BORDER_CONTROL, CHECKABLE_PRINTED, CHECKABLE_WRONG, checkableOn, checkableRing, DANGER, FOCUS, HOVER, SURFACE } from '@verajs/components-utils';

/** The adoption key: the look is adopted once per root, and only where a checkbox is used. */
export const CHECKBOX_SHEET = '_$veraCheckbox$';

/** A stroke from one corner of its own box to the other: `angle` picks the diagonal, `from`/`to` its thickness. */
const stroke = (angle: string, from: string, to: string): string =>
  `linear-gradient(${angle},transparent ${from},currentColor ${from} ${to},transparent ${to})`;

const BOX = '1.125em';
const C = 'data-vera-checkbox';
const on = (state?: string): string => checkableOn(C, state);
const RING = checkableRing(BOX);
/** The check: a short stroke down to the right, then a long one up to the right, meeting at the bottom. */
const CHECK =
  `${stroke('45deg', '35%', '65%')} .2em .5em/.3em .3em no-repeat,` + `${stroke('-45deg', '41%', '59%')} .44em .3em/.5em .5em no-repeat`;
const DASH = 'linear-gradient(currentColor,currentColor) center/.625em .125em no-repeat';

export const CHECKBOX_LOOK =
  `${on()}{appearance:none;font-size:inherit;box-sizing:content-box;inline-size:${BOX};block-size:${BOX};margin:0;vertical-align:middle;` +
  `border:${RING} solid transparent;border-radius:calc(4px + ${RING});background:${SURFACE} padding-box;` +
  `box-shadow:inset 0 0 0 1px ${BORDER_CONTROL};color:${ACCENT_FG};flex:none;${CHECKABLE_PRINTED}}` +
  `${on(':hover:not(:disabled,:checked,:indeterminate)')}{background-color:${HOVER}}` +
  `${on(':checked')}{background:${CHECK},${ACCENT} padding-box;box-shadow:none}` +
  `${on(':indeterminate')}{background:${DASH},${ACCENT} padding-box;box-shadow:none}` +
  /** The edge is thicker as well as red. */
  `${on(CHECKABLE_WRONG)}{box-shadow:inset 0 0 0 2px ${DANGER}}` +
  `${on(':disabled')}{opacity:.5}` +
  `${on(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:calc(2px - ${RING})}` +
  `@media (forced-colors:active){` +
  `${on()}{forced-color-adjust:none;background-color:Canvas;box-shadow:inset 0 0 0 1px ButtonText;color:CanvasText}` +
  `${on(':checked')},${on(':indeterminate')}{background-color:Canvas;box-shadow:inset 0 0 0 1px ButtonText}` +
  `${on(CHECKABLE_WRONG)}{box-shadow:inset 0 0 0 2px CanvasText}` +
  `${on(':disabled')}{opacity:1;box-shadow:inset 0 0 0 1px GrayText;color:GrayText}` +
  `${on(':focus-visible')}{outline-color:Highlight}}`;
