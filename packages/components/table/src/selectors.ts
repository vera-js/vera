/** **What the table's sheet and the resize entry's both write**: the switch, the table's own parts, and when a table is stacked. */

import { either } from '@verajs/components-utils';

/**
 * The switch, read on the table itself by every selector and from an ancestor by a style query: `data-vera-look="none"`
 * sets this property, inheritance carries it down, and the query reverts this layer on exactly the look's own selectors,
 * so what shows is the engine's own table, as with no sheet. A query asks an element's parent, which is why the table's own
 * rules test the table as well. An engine without style queries drops only that block: it keeps the look, and the switch on
 * the table still works. No selector tests an ancestor.
 */
export const OFF = '--_vera-look';
export const at = (inside = '', more = ''): string => `:where([data-vera-table]:not([data-vera-look="none"])${more}${inside})`;
/** A table that may stack: every row and every cell says its role. */
export const STACKED = `${either('data-vera-stacked')}[role="table"]:not(:has(>*>tr:not([role]),>*>tr>:not([role])))`;
/** Where it does: in a wrapper this narrow. */
export const NARROW = '@container vera-table (inline-size<30em)';
