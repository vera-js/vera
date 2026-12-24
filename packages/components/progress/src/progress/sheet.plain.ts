/** **The plain progress's rules** (`./plain`), in `progress.css`: the look the element adopts, and an animation of nothing by which the script hears of a bar. */
import { ANIMATION, SERVED } from './mark.js';
import { RULES as LOOK } from './sheet.js';

/** Beside the look's own motion where it has one, by a list: an `animation` is one property. */
const HEARD = '--_vera-progress-heard';
export const RULES =
  `:where(${SERVED}){${HEARD}:${ANIMATION} 1ms;animation:var(${HEARD})}@keyframes ${ANIMATION}{}` +
  LOOK.replaceAll(/animation:(vera-progress-[^;}]+)/g, `animation:$1,var(${HEARD},none)`);
