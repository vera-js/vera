/** **The plain spinner's rules** (`./plain`), in `spinner.css`: the arc is the page's own element. */
import { SHOWN } from '@verajs/components-utils';
import { ANIMATION, PLAIN, WAITS } from './mark.js';
import { KEYFRAMES, ring } from './sheet.js';

const wait = (drawn: string): string => `:where(${WAITS}){animation-name:${drawn},${ANIMATION};animation-duration:${drawn === 'vera-spinner-turn' ? 'var(--vera-spinner-speed,.8s)' : '2s'},1ms;animation-iteration-count:infinite,1}`;

export const RULES =
  `${ring(`:where(${PLAIN}:not([data-vera-look="none"])${SHOWN})`)}${wait('vera-spinner-turn')}@media (prefers-reduced-motion:reduce){${wait('vera-spinner-pulse')}}` +
  `:where(${WAITS}[data-vera-look="none"]){animation:${ANIMATION} 99999s}@keyframes ${ANIMATION}{}${KEYFRAMES}`;
