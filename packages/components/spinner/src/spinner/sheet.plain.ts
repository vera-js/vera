/** **The plain spinner's rules** (`./plain`), in `spinner.css`: the arc is the page's own element. */
import { SHOWN, waitsOf } from '@verajs/components-utils';
import { KEYFRAMES, ring } from './sheet.js';

/** Not a part of ours: the tag's arc and label carry the mark too. */
export const PLAIN = '[data-vera-spinner]:not([data-vera-part])';
export const WAITS = waitsOf(PLAIN);
/**
 * By the start of this one, which draws nothing, the script hears that a spinner has words. It is beside the turn and not the turn itself, which began long ago on
 * a spinner that gets its words later. Beside the turn it is over at once, so nothing is asked of a frame; with no look it lasts, and its end tells of the spinner's going.
 */
export const ANIMATION = 'vera-spinner-wait';
const wait = (drawn: string): string => `:where(${WAITS}){animation-name:${drawn},${ANIMATION};animation-duration:${drawn === 'vera-spinner-turn' ? 'var(--vera-spinner-speed,.8s)' : '2s'},1ms;animation-iteration-count:infinite,1}`;

export const RULES =
  `${ring(`:where(${PLAIN}:not([data-vera-look="none"])${SHOWN})`)}${wait('vera-spinner-turn')}@media (prefers-reduced-motion:reduce){${wait('vera-spinner-pulse')}}` +
  `:where(${WAITS}[data-vera-look="none"]){animation:${ANIMATION} 99999s}@keyframes ${ANIMATION}{}${KEYFRAMES}`;
