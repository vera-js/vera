/**
 * **The rules of the page's own input in `input.css`** (`./plain`): the look the tag adopts, on the page's box and on what the page wrote in it, and an input alone, which is its own
 * box. None of them needs the script: what there is to clear, a busy input and a size are asked of the page's own attributes.
 */
import { DANGER, FG_MUTED, FOCUS, lookedUnder } from '@verajs/components-utils';
import { EDGE, lookOf, turning } from './look.js';
import { stepLook } from '../stepper/sheet.js';
import { BOX, INPUT } from './mark.js';
import type { Names } from '../types.js';

const LOOKED = ':not([data-vera-look="none"])';
const box = (more = ''): string => `:where(${BOX}${LOOKED}${more})`;
const part = (name: string, more = ''): string => `:where(${BOX}${LOOKED}>[data-vera-part="${name}"]${LOOKED}${more})`;
const NAMES: Names = {
  box,
  part,
  inner: `${box()} ${INPUT}${LOOKED}`,
  served: (value, more = '') => `:where(input[data-vera-input${value}]${lookedUnder(BOX)}${more})`,
  size: 'data-vera-input-box',
  mark: '',
  /** What the page wrote in its button is its glyph. */
  glyph: ':empty',
};

/** An input with no box around it, the page's or the tag's. */
const alone = (more = ''): string => `:where(${INPUT}:not([data-vera-look="none"],${BOX} *,[data-vera-input-host] *)${more})`;
const BUSY = `>${INPUT}[aria-busy="true"]`;

const stepPart = (name: string, more = ''): string => `${part('stepper')}>:where([data-vera-part="${name}"]${LOOKED}${more})`;
const STEPS = stepLook({
  stepped: `${box(':has(>[data-vera-part="stepper"])')}>${INPUT}${LOOKED}[type="number"]`,
  stepper: part('stepper'),
  stepPart,
  stepOff: (name) => `:where(${INPUT}${LOOKED}:is(:disabled,:read-only)~[data-vera-part="stepper"]>[data-vera-part="${name}"])`,
});

export const RULES =
  lookOf(NAMES) +
  /** With no script the browser's own spinner stays, and the page's does not show. */
  `@media (scripting:enabled){${STEPS}}` +
  turning(`${box(`:has(${BUSY})`)}::after`, `${box()}::after`).replace(/^([^{]+)\{/, '$1{content:"";flex:none;') +
  `${alone()}{box-sizing:border-box;min-block-size:2.25em;margin:0;padding-block:0;padding-inline:.75em;font:inherit;${EDGE}}` +
  `${alone('[data-vera-input="sm"]')}{font-size:.875em}${alone('[data-vera-input="lg"]')}{font-size:1.125em}` +
  `${alone()}::placeholder{color:${FG_MUTED};opacity:1}` +
  `${alone(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${alone(':is([aria-invalid="true"],:user-invalid)')}{border-color:${DANGER}}` +
  `${alone(':disabled')}{opacity:.5;cursor:not-allowed}` +
  `@media (prefers-reduced-motion:reduce){${alone()}{transition:none}}` +
  `@media (forced-colors:active){${alone(':focus-visible')}{outline-color:Highlight}}` +
  /** Last: what it works by, with no look too. Nothing to clear is asked of the input, so a value a script writes is followed with no event. */
  `${BOX}>${INPUT}:is(:placeholder-shown,:disabled,[readonly],[aria-expanded="true"])~[data-vera-part="clear"]{display:none}` +
  /** With no script these do nothing. */
  `@media (scripting:none){${BOX}>:is([data-vera-part="clear"],[data-vera-part="reveal"],[data-vera-part="stepper"]){display:none}}`;
