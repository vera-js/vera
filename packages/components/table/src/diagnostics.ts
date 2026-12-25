/** **@vera-components/table's diagnostics: DEVELOPMENT ONLY prose.** Each is said once per element it is about. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'table-scroll-unnamed': () => [
    'scrolls and takes focus, and has no name to say what it is: its table has no <caption>, aria-label or aria-labelledby.',
    'Give the table a <caption>.',
  ],
  'table-expand-no-detail': () => [
    'was asked to open, and no detail row follows it.',
    'Write <tr data-vera-part="detail"> right after it, or add it on beforetableexpand.',
  ],
  'table-sort-rowspan': () => [
    'was not sorted: a cell in its body spans several rows, and its rows cannot be moved apart.',
    'Repeat the cell in each row, or sort it yourself on beforetablesort.',
  ],
  'table-stacked-rowspan': () => [
    'is marked data-vera-stacked and will not stack: a cell in its body spans several rows, and would stand in the first of them alone.',
    'Repeat the cell in each row, or take data-vera-stacked off.',
  ],
  'table-sort-not-numbers': () => [
    'is marked data-vera-numeric and was sorted as text: a cell in its column does not read as a plain number ("1,234", "$5").',
    'Write the value for the machine: <data value="1234">1,234</data>, or data-vera-sort-value="1234" on the cell.',
  ],
};
