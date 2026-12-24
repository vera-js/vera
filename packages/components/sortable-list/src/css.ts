/** **The sheet of `sortable-list.css`**, written by the build (`scripts/component-css.mjs`): the rules `<vera-sortable-list>` adopts, and those of the page's own list. */
import { RULES as PLAIN } from './sortable-list/sheet.plain.js';
import { RULES } from './sortable-list/sheet.js';

export { IMPORTANT as unlayered } from './sortable-list/sheet.js';
export const layered = RULES + PLAIN;
