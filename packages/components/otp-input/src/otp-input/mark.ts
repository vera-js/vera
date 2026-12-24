/** **What a code input is found by and what is written on it**, apart from the look, so the script carries none of it. */

/** The tag, and the page's own input (`./plain`). */
export const HOST = '[data-vera-otp-input-host]';
export const INPUT = 'input[data-vera-otp-input]';
const on = (name: string): string => `[${name}]:not([${name}="false"])`;
export const MASKED = on('data-vera-masked');
export const AUTOSUBMIT = on('data-vera-autosubmit');
/** The page's button for it: `aria-controls` is the input's id. */
export const REVEAL = 'button[data-vera-part="reveal"][aria-controls]';

/** How many boxes, and which one is lit: on the tag, read by its input through inheritance. The page's own input has the second alone, and only while it has the focus. */
export const LENGTH = '--_vera-otp-length';
export const LIT = '--_vera-otp-lit';
/** On either while the user has a masked code shown. */
export const SHOWN = 'data-vera-otp-shown';
