/** **What `sortable-list.css` adds for a list that has the mark itself** (`./plain`). The buttons' rules are the tag's, and hold for both. */
import { listRules } from './sheet.js';

const HOST = '[data-vera-sortable-list]:not([data-vera-look="none"])';

export const RULES =
  listRules(
    (name) => `:where(${name}${HOST})`,
    (state = '', more = '') => `:where(:is(ul,ol)${HOST}${state}>li${more})`,
  ) +
  /** With no script a handle does nothing. */
  '@media (scripting:none){:where([data-vera-sortable-list] button[data-vera-part="handle"]){visibility:hidden}}';
