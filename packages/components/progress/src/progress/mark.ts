/** **What the plain progress is found and heard by**, apart from the look, so `./plain` carries none of it. */

/** The page's own bar. The tag marks its bar too, and serves it itself. */
export const PLAIN = 'progress[data-vera-progress]';
/** On the bar, the id of the element whose text is kept as its value. */
export const VALUE_IN = 'data-vera-value-in';
/** One a script has something to do for. A plain bar has none, and is CSS alone. */
export const SERVED = `${PLAIN}:is([data-vera-shape="circle"],[data-vera-buffer],[${VALUE_IN}],[data-vera-done])`;
export const ANIMATION = 'vera-progress-heard';
