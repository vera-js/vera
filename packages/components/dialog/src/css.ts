/** **The sheet of `dialog.css`**, written by the build (`scripts/component-css.mjs`): the rules `<vera-dialog>` adopts, the page's lock among them. */
import { GUTTER, RULES } from './dialog/styles.js';

export { LOCK as unlayered } from './dialog/styles.js';
export const layered = RULES + GUTTER;
