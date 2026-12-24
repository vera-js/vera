import { waitsOf } from '@verajs/components-utils';

/** **The turning mark over a waiting button's label**, written once for the element, which draws it in a span of its own, and for the plain form, in the button's `::after`. */

/**
 * The mark is placed by the control, with no look too. The label stays in place (never swapped for a word a translator never sees), unseen, under the mark.
 * Not `visibility: hidden`, which would take a label in an element of its own out of the name.
 */
export const UNDER = '{position:relative;-webkit-text-fill-color:transparent}';
export const UNSEEN = '{opacity:0}';
export const TURNS =
  '{position:absolute;inset:0;margin:auto;' +
  'inline-size:1em;block-size:1em;box-sizing:border-box;border:.125em solid color-mix(in srgb,currentColor 25%,transparent);' +
  'border-block-start-color:currentColor;border-radius:50%;animation:vera-button-turn .8s linear infinite}';
export const FRAMES = '@keyframes vera-button-turn{to{transform:rotate(1turn)}}@keyframes vera-button-pulse{50%{opacity:.35}}';
export const PULSES = '{animation:vera-button-pulse 2s ease-in-out infinite}';
export const FORCED = '{forced-color-adjust:none;border-color:Canvas;border-block-start-color:CanvasText}';

/** A waiting button of the plain form (`./plain`). */
export const WAITS = waitsOf('[data-vera-button]');

/** By the start of one of these the plain form hears that a wait has begun, so with no mark to draw there is one that draws nothing. */
export const ANIMATION = /^vera-button-(turn|pulse|wait)$/;
