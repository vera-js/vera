/**
 * **The look of `<vera-switch>`**, drawn on the author's own input (`appearance: none`) and keyed on the mark the
 * element writes onto it (`data-vera-switch`), never on the tag or on a bare `input`; every selector is `:where()`, so a page's rule wins: in a document any
 * in no layer, in a shadow root any with a weight. The selector, the 24px target ring, print and the failed-check state are shared with the checkbox's look
 * (`checkable-look.ts` in components-utils), which is its own package's.
 *
 * **States come from the platform's own pseudo-classes** (`:checked`, `:disabled`, `:focus-visible`), so the look
 * follows the input whatever changed it: a click, a script, a form reset, back/forward restore.
 *
 * **The thumb is a `currentColor` gradient** on the track, never generated text: text glyphs measured 10.6 ms per 200
 * on the input stepper. It slides by `background-position`, and jumps under reduced motion. Forced colors erase a
 * gradient background, so there the input takes `forced-color-adjust: none` and every color is a system color.
 */
import { ACCENT, ACCENT_FG, BORDER_CONTROL, CHECKABLE_PRINTED, CHECKABLE_WRONG, checkableOn, checkableRing, DANGER, FOCUS, SURFACE } from '@verajs/components-utils';

/** The adoption key: the look is adopted once per root, and only where a switch is used. */
export const SWITCH_SHEET = '_$veraSwitch$';

const TRACK_W = '2.25em';
const TRACK_H = '1.25em';
const THUMB = '.875em';
const S = 'data-vera-switch';
const on = (state?: string): string => checkableOn(S, state);
const RING = checkableRing(TRACK_H);
/** The thumb: a disc in `currentColor`, at the track's inline start; checked, at its end. Mirrored under rtl. */
const DISC = `radial-gradient(circle closest-side,currentColor 92%,transparent) no-repeat`;
const START = `.1875em center/${THUMB} ${THUMB}`;
const END = `calc(100% - .1875em) center/${THUMB} ${THUMB}`;

export const SWITCH_LOOK =
  `${on()}{appearance:none;font-size:inherit;box-sizing:content-box;inline-size:${TRACK_W};block-size:${TRACK_H};margin:0;vertical-align:middle;` +
  `border:${RING} solid transparent;border-radius:999px;background:${DISC} ${START},${BORDER_CONTROL} padding-box;` +
  `color:${SURFACE};transition:background-position .15s,background-color .15s;flex:none;${CHECKABLE_PRINTED}}` +
  `${on(':dir(rtl)')}{background-position:${END.split('/')[0]}}` +
  `${on(':checked')}{background:${DISC} ${END},${ACCENT} padding-box;color:${ACCENT_FG}}` +
  `${on(':checked:dir(rtl)')}{background-position:${START.split('/')[0]}}` +
  /** The edge is thicker as well as red. */
  `${on(CHECKABLE_WRONG)}{box-shadow:inset 0 0 0 2px ${DANGER}}` +
  `${on(':disabled')}{opacity:.5}` +
  `${on(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:calc(2px - ${RING})}` +
  `@media (prefers-reduced-motion:reduce){${on()}{transition:none}}` +
  `@media (forced-colors:active){` +
  `${on()}{forced-color-adjust:none;background-color:Canvas;box-shadow:inset 0 0 0 1px ButtonText;color:ButtonText}` +
  `${on(':checked')}{background-color:Highlight;box-shadow:none;color:HighlightText}` +
  `${on(CHECKABLE_WRONG)}{box-shadow:inset 0 0 0 2px CanvasText}` +
  /** Canvas here too: a disabled switch that is on would keep `:checked`'s Highlight track and read as enabled. */
  `${on(':disabled')}{opacity:1;background-color:Canvas;box-shadow:inset 0 0 0 1px GrayText;color:GrayText}` +
  `${on(':focus-visible')}{outline-color:Highlight}}`;
