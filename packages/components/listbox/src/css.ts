/** **The sheet of `listbox.css`**, written by the build (`scripts/component-css.mjs`): the rules `<vera-listbox>` adopts, and those of the page's own list. */
import { RULES as PLAIN } from './listbox/sheet.plain.js';
import { RULES } from './listbox/sheet.js';

export { IMPORTANT as unlayered } from './listbox/sheet.js';
/** The tag's last, since what hides wins over a display of either. */
export const layered = PLAIN + RULES;
