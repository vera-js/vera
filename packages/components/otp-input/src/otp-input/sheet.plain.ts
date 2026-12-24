/**
 * **The rules of the page's own input in `otp-input.css`** (`./plain`), beside the look, which it shares with the tag's: what the tag's script writes is asked of the page's own attributes
 * here, so a code input has its boxes with no script, and one that nobody is in has nothing written on it.
 */
import { lookedUnder } from '@verajs/components-utils';
import { HOST, INPUT, LENGTH, LIT, MASKED, REVEAL, SHOWN } from './mark.js';
import { LIT_BOX } from './sheet.js';

/** Not the tag's, which has the length from its host. */
const own = (more = ''): string => `:where(${INPUT}:not(${HOST} *)${more})`;
/** Without a length, six: a field that shows. */
const USUAL = 6;
/** The longest there are boxes for, as development says (`checks.ts`). */
const LONGEST = 12;
const lengths = Array.from({ length: LONGEST }, (_, at) => at + 1).filter((length) => length !== USUAL);

export const RULES =
  `${own()}{${LENGTH}:${USUAL}}` +
  lengths.map((length) => `${own(`[maxlength="${length}"]`)}{${LENGTH}:${length}}`).join('') +
  /** Which box is the script's to say, so with none the outline stays. */
  own(`${lookedUnder(HOST)}:focus[style*="${LIT}"]`) +
  LIT_BOX +
  `${own(`${MASKED}:not([${SHOWN}])`)}{-webkit-text-security:disc}${own(MASKED)}::placeholder{-webkit-text-security:none}` +
  /** With no script it does nothing. */
  `@media (scripting:none){${REVEAL}{display:none}}`;
