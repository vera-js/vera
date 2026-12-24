/** **The sheet of `tree.css`**, written by the build (`scripts/component-css.mjs`): the rules `<vera-tree>` adopts, its checkboxes' among them, and those of the page's own list. */
import { CHECKS_LOOK } from './tree/checks-styles.js';
import { RULES as PLAIN } from './tree/styles.plain.js';
import { LOOK } from './tree/styles.js';

export const layered = LOOK + CHECKS_LOOK + PLAIN;
