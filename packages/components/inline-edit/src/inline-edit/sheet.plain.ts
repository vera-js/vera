/** **What `inline-edit.css` has for the page's own field beside the look**, which is keyed on the mark that the tag writes too. */
import { BUTTON } from './mark.js';

/** With no script these do nothing. */
export const RULES = `@media (scripting:none){${BUTTON}{display:none}}`;
