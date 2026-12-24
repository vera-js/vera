/**
 * **What a wait of the plain form is drawn by**: its mark is a `::after`, so nothing is put in the page's button. In `button.css` alone: the script of `./plain`
 * adopts nothing, so a button a server sends waiting turns before any script.
 */
import { FORCED, FRAMES, PULSES, TURNS, UNDER, UNSEEN, WAITS } from './mark.js';

/** By the start of one of these the plain form hears that a wait has begun, so with no mark to draw there is one that draws nothing. */
export const ANIMATION = /^vera-button-(turn|pulse|wait)$/;

const NONE = '[data-vera-wait-mark="none"]';
const DRAWN = `${WAITS}:not(${NONE})`;

export const RULES =
  `:where(${WAITS})::after{content:"";position:absolute;animation:vera-button-wait 99999s}` +
  `:where(${DRAWN})${UNDER}` +
  `:where(${DRAWN}) > *${UNSEEN}` +
  `:where(${DRAWN})::after${TURNS}` +
  `@keyframes vera-button-wait{}${FRAMES}` +
  `@media (prefers-reduced-motion:reduce){:where(${DRAWN})::after${PULSES}}` +
  `@media (forced-colors:active){:where(${DRAWN})::after${FORCED}}`;
