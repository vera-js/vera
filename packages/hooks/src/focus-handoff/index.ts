/**
 * **@verajs/hooks/focus-handoff**: a list a person works through, row by row. When the row that has the focus leaves, the focus goes on to the next one, and the page
 * is told how many are left. Without it the focus falls to the page's start, and whoever uses keys or a screen reader begins again after every row.
 */
export type * from './types.js';
export { focusHandoff } from './focus-handoff.js';
