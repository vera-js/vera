/** **The sheet of `input.css`**, written by the build (`scripts/component-css.mjs`): the rules `<vera-input>` adopts, and those of the page's own input. */
import { RULES as PLAIN } from './input/sheet.plain.js';
import { RULES } from './input/sheet.js';

export const layered = RULES + PLAIN;
