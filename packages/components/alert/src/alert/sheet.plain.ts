/** **The plain alert's rules** (`./plain`), in `alert.css`: the look the element adopts, with the severity under its name on the page's own element, and what it is heard by. */
import { ANIMATION, PLAIN } from './mark.js';
import { LOOK } from './sheet.js';

export const RULES = `:where(${PLAIN}){animation:${ANIMATION} 1ms}@keyframes ${ANIMATION}{}${LOOK.replace(/:is\(\[variant="\w+"\],(\[[^\]]+\])\)/g, '$1')}`;
