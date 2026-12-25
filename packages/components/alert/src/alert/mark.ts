/** **What the plain alert is found and heard by**, apart from the look, so `./plain` carries none of it. */

/** The look is on. */
export const ON = '[data-vera-alert]:not([data-vera-look="none"])';
/** Where the motion runs: the look on, and no `data-vera-motion="none"` on it or around it (the look stays, the motion goes). */
export const MOVES = `${ON}:not([data-vera-motion="none"],[data-vera-motion="none"] *)`;

export const PLAIN = '[data-vera-alert]';
export const ANIMATION = 'vera-alert-heard';
/** On one that is there: it was heard, so it comes in no more but by being shown again. */
export const IN = 'data-vera-alert-in';
/** Adopted by the script, once those that stand in the page are marked: in the file they would all come in as the page loads. */
export const COMES = `@media (prefers-reduced-motion:no-preference){@starting-style{:where(${MOVES}:not([${IN}])){opacity:0;translate:0 .5rem}}}`;
