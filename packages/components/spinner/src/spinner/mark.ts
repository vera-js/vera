/** **What the plain spinner is found and heard by**, apart from the look, so `./plain` carries none of it. */
import { waitsOf } from '@verajs/components-utils';

/** Not a part of ours: the tag's arc and label carry the mark too. */
export const PLAIN = '[data-vera-spinner]:not([data-vera-part])';
export const WAITS = waitsOf(PLAIN);
/**
 * By the start of this one, which draws nothing, the script hears that a spinner has words. It is beside the turn and not the turn itself, which began long ago on
 * a spinner that gets its words later. Beside the turn it is over at once, so nothing is asked of a frame; with no look it lasts, and its end tells of the spinner's going.
 */
export const ANIMATION = 'vera-spinner-wait';
