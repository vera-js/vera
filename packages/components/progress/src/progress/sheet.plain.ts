/** **The plain progress's rules** (`./plain`), in `progress.css`: the look the element adopts, and an animation of nothing by which the script hears of a bar. */
import { RULES as LOOK } from './sheet.js';

/** The page's own bar. The tag marks its bar too, and serves it itself. */
export const PLAIN = 'progress[data-vera-progress]';
/** On the bar, the id of the element whose text is kept as its value. */
export const VALUE_IN = 'data-vera-value-in';
/** One a script has something to do for. A plain bar has none, and is CSS alone. */
export const SERVED = `${PLAIN}:is([data-vera-shape="circle"],[data-vera-buffer],[${VALUE_IN}],[data-vera-done])`;
export const ANIMATION = 'vera-progress-heard';

/** Beside the look's own motion where it has one, by a list: an `animation` is one property. */
const HEARD = '--_vera-progress-heard';
export const RULES =
  `:where(${SERVED}){${HEARD}:${ANIMATION} 1ms;animation:var(${HEARD})}@keyframes ${ANIMATION}{}` +
  LOOK.replaceAll(/animation:(vera-progress-[^;}]+)/g, `animation:$1,var(${HEARD},none)`);
