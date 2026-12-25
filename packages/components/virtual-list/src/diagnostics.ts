/** **@vera-components/virtual-list's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'virtual-list-tag-goes': () => [
    'does nothing that marks on your own element do not, and goes away in the next minor version.',
    `Import '@vera-components/virtual-list/plain', link virtual-list.css, and write <div data-vera-virtual-list data-vera-count="10000"> with data-vera-estimate, data-vera-overscan, data-vera-orientation and data-vera-columns for the attributes without data-vera-, and data-vera-index on a row for data-index. scrollToIndex, splice and rangeOf are functions of that import.`,
  ],
  'virtual-list-no-list': () => ['has no <ul> or <ol> as a direct child, so there is nowhere for the rows.', 'Put your own empty list directly inside it.'],
  'virtual-list-no-rows': (named) => [
    `asked for rows, and no <li ${named}> is in its list.`,
    `On virtualrange, render the rows from start to end, each with its ${named}, and the one at keep.`,
  ],
  'virtual-list-too-high': (height) => [
    `is ${height} px high with all its rows, and Firefox holds no box of 20,000,000.`,
    'Show the rows by pages, or let a search narrow them.',
  ],
  'virtual-list-no-height': () => [
    'has no limit to its height, so every row is seen and nothing is left out.',
    'Give the element a height: block-size, max-block-size, or a place in a layout that has one.',
  ],
};
